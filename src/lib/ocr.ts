export type OcrProgress = {
  fileIndex: number;
  totalFiles: number;
  fileName: string;
  status: string;
  progress: number;
};

type TesseractWorker = Awaited<
  ReturnType<typeof import('tesseract.js').createWorker>
>;

type PdfJs = typeof import('pdfjs-dist');

const PDF_TEXT_THRESHOLD = 20;
const PDF_RENDER_SCALE = 2;

// Copy the following assets into public/ocr/ for fully offline operation:
// worker.min.js from tesseract.js/dist/
// core/ containing the tesseract.js-core WASM binaries and JS loaders
// lang/vie.traineddata.gz and lang/eng.traineddata.gz
const OCR_ASSET_PATH = '/ocr';

let pdfJsPromise: Promise<PdfJs> | undefined;

async function loadPdfJs(): Promise<PdfJs> {
  if (!pdfJsPromise) {
    pdfJsPromise = import('pdfjs-dist')
      .then((pdfjsLib) => {
        try {
          pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
            'pdfjs-dist/build/pdf.worker.min.mjs',
            import.meta.url,
          ).toString();
        } catch {
          // Local fallback: copy pdf.worker.min.mjs into public/ocr/.
          pdfjsLib.GlobalWorkerOptions.workerSrc = `${OCR_ASSET_PATH}/pdf.worker.min.mjs`;
        }

        return pdfjsLib;
      })
      .catch((error: unknown) => {
        pdfJsPromise = undefined;
        throw error;
      });
  }

  return pdfJsPromise;
}

function normalizeLine(line: string): string {
  return line
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi-VN');
}

export function dedupeLines(chunks: string[]): string {
  const result: string[] = [];
  const normalized: string[] = [];

  for (const chunk of chunks) {
    const lines = chunk
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) continue;

    const keys = lines.map(normalizeLine);
    const maxOverlap = Math.min(normalized.length, keys.length);
    let overlap = 0;

    // Match the longest suffix of the previous text against the new prefix.
    // Preserve legitimate repeated lines elsewhere in the document.
    for (let size = maxOverlap; size > 0; size -= 1) {
      const offset = normalized.length - size;
      let matches = true;

      for (let index = 0; index < size; index += 1) {
        if (normalized[offset + index] !== keys[index]) {
          matches = false;
          break;
        }
      }

      if (matches) {
        overlap = size;
        break;
      }
    }

    for (let index = overlap; index < lines.length; index += 1) {
      const line = lines[index];
      const key = keys[index];

      if (line !== undefined && key !== undefined) {
        result.push(line);
        normalized.push(key);
      }
    }
  }

  return result.join('\n').trim();
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Lỗi không xác định';
}

function getOcrStatus(status: string): string {
  switch (status) {
    case 'loading tesseract core':
      return 'Đang tải bộ xử lý OCR';
    case 'initializing tesseract':
      return 'Đang khởi tạo OCR';
    case 'loading language traineddata':
      return 'Đang tải dữ liệu ngôn ngữ';
    case 'initializing api':
      return 'Đang khởi tạo nhận dạng văn bản';
    case 'recognizing text':
      return 'Đang nhận dạng văn bản';
    default:
      return 'Đang xử lý OCR';
  }
}

export async function extractTextFromFiles(
  files: File[],
  onProgress?: (p: OcrProgress) => void,
): Promise<string> {
  if (files.length === 0) {
    throw new Error('Vui lòng chọn ít nhất một tệp ảnh hoặc PDF.');
  }

  const chunks: string[] = [];
  let worker: TesseractWorker | undefined;
  let fileIndex = 0;
  let fileName = '';
  let pageIndex = 0;
  let pageCount = 1;
  let processingPdf = false;

  function report(status: string, progress: number): void {
    onProgress?.({
      fileIndex,
      totalFiles: files.length,
      fileName,
      status,
      progress: Math.max(0, Math.min(1, progress)),
    });
  }

  async function getWorker(): Promise<TesseractWorker> {
    if (worker) return worker;

    const { createWorker, OEM } = await import('tesseract.js');

    worker = await createWorker('vie+eng', OEM.LSTM_ONLY, {
      workerPath: `${OCR_ASSET_PATH}/worker.min.js`,
      corePath: `${OCR_ASSET_PATH}/core`,
      langPath: `${OCR_ASSET_PATH}/lang`,
      gzip: true,
      logger: (message) => {
        const status = getOcrStatus(message.status);
        const recognitionProgress =
          message.status === 'recognizing text' ? message.progress : 0;

        if (processingPdf) {
          report(
            `${status} (trang ${pageIndex + 1}/${pageCount})`,
            (pageIndex + recognitionProgress) / pageCount,
          );
        } else {
          report(status, recognitionProgress);
        }
      },
    });

    return worker;
  }

  async function recognize(
    source: File | HTMLCanvasElement,
  ): Promise<string> {
    const activeWorker = await getWorker();
    const { data } = await activeWorker.recognize(source);
    return data.text.trim();
  }

  async function extractPdf(file: File): Promise<string[]> {
    report('Đang mở tệp PDF', 0);

    const pdfjsLib = await loadPdfJs();
    const data = new Uint8Array(await file.arrayBuffer());
    const loadingTask = pdfjsLib.getDocument({ data });
    const pages: string[] = [];

    try {
      const pdf = await loadingTask.promise;
      pageCount = pdf.numPages;

      for (pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        const pageNumber = pageIndex + 1;

        report(
          `Đang đọc trang ${pageNumber}/${pageCount}`,
          pageIndex / pageCount,
        );

        const page = await pdf.getPage(pageNumber);

        try {
          const content = await page.getTextContent();
          const lines: string[] = [];
          let currentLine = '';
          let previousY: number | undefined;

          for (const item of content.items) {
            if (!('str' in item)) continue;

            const y: number = item.transform[5];

            if (
              previousY !== undefined &&
              Math.abs(y - previousY) > 3 &&
              currentLine.trim()
            ) {
              lines.push(currentLine.trim());
              currentLine = '';
            }

            if (item.str.length > 0) {
              if (
                currentLine.length > 0 &&
                !/\s$/.test(currentLine) &&
                !/^\s/.test(item.str)
              ) {
                currentLine += ' ';
              }

              currentLine += item.str;
            }

            previousY = y;

            if (item.hasEOL) {
              if (currentLine.trim()) lines.push(currentLine.trim());
              currentLine = '';
              previousY = undefined;
            }
          }

          if (currentLine.trim()) lines.push(currentLine.trim());

          let pageText = lines.join('\n').trim();

          if (pageText.length < PDF_TEXT_THRESHOLD) {
            report(
              `Đang chuyển trang ${pageNumber}/${pageCount} thành ảnh`,
              pageIndex / pageCount,
            );

            const viewport = page.getViewport({ scale: PDF_RENDER_SCALE });
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);

            try {
              const context = canvas.getContext('2d');

              if (!context) {
                throw new Error(
                  `Không thể tạo vùng vẽ cho trang PDF ${pageNumber}.`,
                );
              }

              const renderOptions = {
                canvas,
                canvasContext: context,
                viewport,
                background: '#ffffff',
              };

              await page.render(renderOptions).promise;

              const ocrText = await recognize(canvas);
              if (ocrText) pageText = ocrText;
            } finally {
              canvas.width = 0;
              canvas.height = 0;
            }
          }

          if (pageText) pages.push(pageText);

          report(
            `Đã xử lý trang ${pageNumber}/${pageCount}`,
            pageNumber / pageCount,
          );
        } finally {
          page.cleanup();
        }
      }

      return pages;
    } finally {
      await loadingTask.destroy();
    }
  }

  try {
    for (const [index, file] of files.entries()) {
      fileIndex = index;
      fileName = file.name;
      pageIndex = 0;
      pageCount = 1;
      processingPdf =
        file.type.toLowerCase() === 'application/pdf' ||
        /\.pdf$/i.test(file.name);

      report('Đang chuẩn bị xử lý tệp', 0);

      if (processingPdf) {
        const pages = await extractPdf(file);
        chunks.push(...pages);
      } else if (file.type.toLowerCase().startsWith('image/')) {
        const text = await recognize(file);
        if (text) chunks.push(text);
      } else {
        throw new Error(
          'Định dạng tệp không được hỗ trợ. Vui lòng chọn ảnh hoặc PDF.',
        );
      }

      report('Đã xử lý xong tệp', 1);
    }

    const result = dedupeLines(chunks);

    if (!result) {
      throw new Error(
        'Không nhận dạng được văn bản. Vui lòng kiểm tra độ rõ của ảnh hoặc nội dung PDF.',
      );
    }

    return result;
  } catch (error: unknown) {
    throw new Error(
      `Không thể trích xuất văn bản từ tệp "${fileName}": ${getErrorMessage(error)}`,
    );
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}
