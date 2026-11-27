# StudyBuddy

A categorized study reviewer hub featuring flashcards, multi-format practice quizzes, and an SM-2 spaced repetition tracker.

## Running in VS Code

### Prerequisites
- Node.js 20+ and npm (or Bun)

### Quick Start
1. Open this folder in **VS Code** (`File -> Open Folder...`).
2. Install dependencies in the VS Code integrated terminal:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   Then open `http://localhost:3000` in your browser—or press **F5** in VS Code to launch Chrome/Edge attached to the dev server automatically.

### Useful Scripts
- `npm run dev` — Start Vite dev server on port 3000
- `npm run build` — Build production bundle into `dist/`
- `npm run preview` — Preview the production build locally on port 3000
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run clean` — Remove the `dist/` build folder
