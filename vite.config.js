import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `npm run dev` forwards API calls to `npm start` running on port 3000.
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
