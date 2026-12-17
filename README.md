# Easy DUT Clone — Student Portal, Focus Studio & IT Workspace

A 100% client-side web application built with Next.js 16, React 19, and TypeScript for Da Nang University of Science and Technology (DUT) students. Combines academic utilities (OCR/PDF schedule & exam extraction, GPA & grade simulator, `.ics` calendar export) with a Pomodoro Focus Studio, Multi-Source Music Player, and IT Workspace.

## Key Features
- **Academic Timetable & Exam Parser:** Import or scan DUT schedule/exam PDFs and screenshots client-side (`pdfjs-dist` + `tesseract.js`), export directly to `.ics` calendar or PNG image (`html-to-image`).
- **GPA & Credit Simulator:** Interactive semester/cumulative GPA calculator with target-grade simulation and credit tracking.
- **Pomodoro Focus Studio:** Customizable focus/break timers synced with session study logs and ambient/playlist playback.
- **Multi-Source Music Player:** Built-in Web Audio ambient mixer, local audio file playlist, and privacy-enhanced `youtube-nocookie.com` embeds.
- **IT Workspace:** Quick developer utilities, snippet/note storage, and keyboard-accessible dialogs (`@radix-ui/react-dialog`, `@radix-ui/react-tabs`).

## Tech Stack
- **Framework:** Next.js 16 (`--webpack`), React 19, TypeScript 5.8
- **Styling & UI:** Tailwind CSS v3, CSS custom-property tokens (`DESIGN.md` & `tokens.json`), `lucide-react`, Radix UI primitives
- **Client Processing:** `pdfjs-dist`, `tesseract.js`, `html-to-image`, `ics`
- **Testing:** Vitest (`vitest run`) & `tsc --noEmit`

## Local Development
```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

## Verification Summary
- **TypeScript:** `npm run typecheck` (`tsc --noEmit`) — exit `0`
- **Unit & Integration Tests:** `npm test` (`vitest run`) — `407` passed (`1` skipped), exit `0`
- **Production Build:** `npm run build` (`next build --webpack`) — exit `0`
- **Visual & Responsive QA:** Verified at `1440x900` (Desktop) and `390x844` (Mobile) in Dark & Light modes with `0` console errors.
