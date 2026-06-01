import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  // viteSingleFile inlines all JS/CSS into a single dist/index.html, so the backend can
  // embed exactly one asset in the packaged exe and serve it from memory.
  plugins: [react(), viteSingleFile()],
  build: { target: 'es2022' },
  server: {
    port: 5178,
    // The browser never calls DATEV directly — it calls our backend, which holds
    // the OAuth2/mTLS credentials. Proxy /api to the server during development.
    proxy: {
      '/api': 'http://localhost:5179',
    },
  },
});
