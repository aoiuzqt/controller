import { defineConfig } from 'vite';

// Phase 1: local static preview only. No proxy or WebSocket config yet.
export default defineConfig({
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
