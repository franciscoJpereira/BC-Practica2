import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Proxy hacia Kubo: el navegador llama a /kubo en el mismo origen que la app, así que no
// hace falta CORS. Se quitan las cabeceras de navegador porque Kubo rechaza esas peticiones.
const kuboProxy = {
  '/kubo': {
    target: 'http://127.0.0.1:5001',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/kubo/, ''),
    configure: (proxy: any) => {
      proxy.on('proxyReq', (req: any) => {
        // Kubo trata como navegador (y rechaza con 403) cualquier petición con estas cabeceras
        for (const h of ['origin', 'referer', 'user-agent', 'sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest']) {
          req.removeHeader(h);
        }
        req.setHeader('user-agent', 'delayed-payment-dev-proxy');
      });
    },
  },
};

export default defineConfig({
  plugins: [react()],
  define: {
    global: 'globalThis',
  },
  resolve: {
    alias: {
      buffer: 'buffer',
      'node:buffer': 'buffer',
    },
  },
  server: {
    port: 5173,
    open: false,
    proxy: kuboProxy,
  },
  preview: {
    proxy: kuboProxy,
  },
});
