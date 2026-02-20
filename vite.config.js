import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3002,  // frontend sur 3002
    host: true,
    open: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4000', // backend
        changeOrigin: true,
        secure: false,
      },
    }, 
  },
});
