# DESIGN.md — Easy DUT Clone

## 1. Visual Architecture & Aesthetic Preset
- **Domain Preset:** Academic Utility / Student Productivity (Dark-first `#090d16` Slate-Navy with toggleable Clean Editorial Light `#f8fafc`).
- **Source of Truth:** `tokens.json` maps directly to CSS custom properties in `src/app/globals.css`.
- **Forbidden Patterns:** Zero hardcoded hex colors inside `.tsx` components, zero decorative emoji, zero rainbow/neon gradients, zero glassmorphism (`backdrop-blur`) over primary reading/table content, zero fake KPIs.

## 2. Typography & Spacing
- **Fonts:** `Geist` (`--font-geist-sans`) for UI & headings, `Geist Mono` (`--font-geist-mono`) for course codes, period numbers, GPA scores, and JSON/TSV blocks.
- **Container:** Sticky header `h-14`, `max-w-7xl mx-auto px-4`, consistent `rounded-lg` / `rounded-xl` cards with `1px solid var(--border)`.

## 3. Component Primitives & Accessibility (WCAG 2.1 AA)
- **Modals:** `@radix-ui/react-dialog` (`role="dialog"`, `aria-modal="true"`, `Esc` to close, focus trap).
- **Tabs:** `@radix-ui/react-tabs` (keyboard arrow navigation, `aria-selected`).
- **Icons:** `lucide-react` 1.5px stroke icons (`w-4 h-4` / `w-5 h-5`).
- **4 Boundary States:** Every dynamic panel (OCR/PDF scanner, Schedule grid, Exam list, GPA table & charts) provides:
  1. `Loading Skeleton` (hydration & OCR progress bar)
  2. `Empty + CTA` (clear next step + `Dùng dữ liệu mẫu`)
  3. `Error + Retry` (explicit parse/OCR/import error banner + retry/reset action)
  4. `Overflow` (`break-words`, `truncate`, `overflow-x-auto` for wide tables and timetables on `390x844`).
