---
name: ui-mockup
description: Turn a sketch, screenshot or description into a clickable HTML mockup at phone and desktop widths before implementation.
---

# Making a UI mockup

Mockups are for deciding a design before implementation. They are not shipped.

1. Look at the current screen (`index.html`, the CSS) and any screenshots in the issue or PR that asked for the mockup. Keep the app's existing colours and fonts unless asked to change them.
2. Put the mockup in `docs/design/<topic>/`: one self-contained `index.html` (inline CSS and JS, no CDN, no build step). Use obviously sample data, never real personal data.
3. Show the phone (360 and 390 px) and desktop (1280 px) layouts. Touch targets at least 44 px.
4. Save screenshots next to it: `phone-390.png`, `desktop-1280.png` (each under 300 KB).
5. Open a PR from a `codex/...` branch against `main`. In Finnish, describe the design choices and open questions, and note the sketch or prompt it came from. Claude arranges independent review and assigns implementation of the chosen design.
