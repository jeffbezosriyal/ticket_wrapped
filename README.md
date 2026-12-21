# TicketWrapped 2026

A local-first, Spotify Wrapped–style movie ticket recap built with **React**, **Vite**, **Tailwind CSS v4**, **Gemini Vision**, and **TMDB / Wikipedia Poster Enrichment**.

## Quick Start in VS Code

1. Open this folder (`ticketwrapped/`) in VS Code.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env`:
   - **macOS / Linux / Git Bash:** `cp .env.example .env`
   - **Windows CMD:** `copy .env.example .env`
4. Add your Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) into `.env`:
   ```env
   VITE_GEMINI_API_KEY=your_actual_key_here
   VITE_TMDB_API_KEY=optional_tmdb_key_for_hd_posters
   ```
5. Start the dev server:
   ```bash
   npm run dev
   ```
6. Run unit tests anytime (zero extra dependencies):
   ```bash
   npm test
   ```

## Production Build & Publishing (Cloudflare Pages)

- Build locally to test production output: `npm run build && npm run preview`
- Deploy to **Cloudflare Pages** (Build command: `npm run build`, Output directory: `dist`) and add `GEMINI_API_KEY` as a server-side Environment Variable. `functions/api/extract.js` automatically handles OCR so your key never touches the browser.
