import { toPng } from 'html-to-image';

export async function exportElementAsPng(
  element: HTMLElement,
  filename: string,
): Promise<void> {
  await document.fonts.ready;

  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
  });

  const anchor = document.createElement('a');

  try {
    anchor.href = dataUrl;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
  }
}
