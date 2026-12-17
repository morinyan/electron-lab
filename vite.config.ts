import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { rendererCsp } from './build/csp';
export default defineConfig({
  plugins: [rendererCsp(), react()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  build: { outDir: 'dist' },
});
