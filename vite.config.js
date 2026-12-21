import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Vite configuration for TicketWrapped.
 * Uses Tailwind CSS v4's native Vite plugin (no tailwind.config.js or PostCSS needed).
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
});
