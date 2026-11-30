# Manga Gift — Keepsake Manga Storybook Studio

Turn everyday photos and favorite memories into a consistent, illustrated manga storybook guided by an interactive **Manga Director** chatbot.

## Key Features

- **Guided Conversational Manga Director + Live Studio Canvas:** Follow preselected step-by-step inline cards (*Style → Cast → Settings → Story & Panels → Generate → Storybook*) or type freeform instructions at any time (e.g. *"Retry Maya with glasses"*, *"Switch to full-color anime and 8 panels"*, *"Change panel 2 bubble to say 'Wait for me!'"*).
- **Auto-Animated Character References with Retry:** Upload character photos and label them. Non-animated photos are automatically detected and converted into consistent animated manga character references via Gemini, complete with a **Retry** button, version history strip, and **Keep Original** toggle.
- **Labeled Settings & Optional Background Stylization:** Upload and label location photos, with one-click manga background stylization and retry.
- **Configurable Story & Panels:** Encourage choosing a panel count (`4 / 6 / 8 / 12` or custom) or let AI decide; draft an editable panel-by-panel storyboard with AI or author every panel manually.
- **Character Consistency & Editable Vector SVG Speech Bubbles:** Multi-reference panel generation backed by character visual bibles and Cast Reference Sheet compositing, paired with crisp draggable/editable vector SVG speech, thought, shout, and narration bubbles.
- **Interactive Keepsake Storybook Reader (`/book/[projectId]`):** Toggle between **Storybook Mode** (1 large panel per page / 2-page desktop spreads) and **Manga Grid Mode** (2–4 panels per printed page), switch **L→R** vs **R→L (Classic Manga)** reading directions, share a gift URL, or export a print-ready PDF.

## Getting Started

1. **Install dependencies** (requires Node.js 22+):
   ```bash
   npm install
   ```
2. **Configure environment variables** (optional — works out of the box in Interactive Demo Mode without an API key):
   ```bash
   cp .env.example .env.local
   # Add GEMINI_API_KEY to enable live Google Gemini generation & function calling
   ```
3. **Run the development server**:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start local development server
- `npm run build` — Build production bundle
- `npm run test` — Run unit & end-to-end mocked workflow tests (Vitest)
- `npm run typecheck` — Run strict TypeScript checking
- `npm run lint` — Run ESLint