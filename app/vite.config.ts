import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5178,
    // The browser never calls DATEV directly — it calls our backend, which holds
    // the OAuth2/mTLS credentials. Proxy /api to the server during development.
    proxy: {
      '/api': 'http://localhost:5179',
    },
  },
});
