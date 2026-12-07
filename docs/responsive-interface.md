# Responsive interface — December 2026

The interface uses a consistent university field-guide direction: warm ivory and deep pine surfaces, an emerald/citron palette, editorial Fraunces headings, a compass identity and restrained contour linework. The actual University of Limerick logo is preserved as an official-source link, separate from the independent product identity.

## Changes

- An asymmetric homepage puts question entry and useful next steps first. Its illustrative tool panel contains real navigation links, without fabricated answers or student data. Repetitive marketing sections are replaced by concise source guidance. Live statistics have a 15-second timeout and retry state.
- Shared navigation uses a compact mobile/tablet disclosure menu and a desktop navigation row at 1280px. Footer links are grouped by purpose. Light/dark palettes, visible focus, input sizing and mobile touch targets apply across pages.
- My semester uses a guided starting point, a compact programme summary, a confidence indicator and separated deadline actions. Existing personal data, backup/restore and edit behavior are preserved.
- Chat has a source-aware empty state, clearer starter cards, direct semester navigation and a mobile-safe composer. Its official UL mark remains visible. The drawer supports Escape, focus cycling/restoration and automatic closing on the desktop breakpoint.
- QCA calculator rows become labelled module cards on narrow screens. The grade planner's implicit grid sizing is corrected. Dialog and answer content wrap unbroken source text.
- Reduced-motion preferences remain respected. No new dependencies, remote media, paid resources or tracking are introduced.

## Verification

The final local production build passed type checking and all 18 existing frontend unit tests passed. Browser checks covered 50 page/width combinations: home, courses, curriculum, grade planner, tools, exams, My semester, chat, source explorer and coverage at 320, 390, 768, 1024 and 1440 CSS pixels. No page-wide horizontal overflow was observed. Additional checks covered both themes, mobile navigation with Escape, chat drawer focus restoration, mobile-to-desktop drawer resizing, landscape composer visibility, preserved semester data, and homepage question submission through a completed greeting response from the existing backend.

Viewport emulation does not constitute certification on every browser/device. Real iOS/Android keyboards and assistive-technology testing remain useful follow-up work. Wide comparison tables and tool tabs retain their intentional internal horizontal scrolling.
