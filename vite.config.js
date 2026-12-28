import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { api } from './server/api.js';
const web = !!process.env.VITE_WEB;           // npm run web: the version for the public link
const phone = web || !!process.env.VITE_PHONE;       // npm run phone: the version for the private page on your Claude account
export default defineConfig({
  base: phone ? './' : '/',
  plugins: [react(), api(process.env.ASCEND_DATA || undefined)],
  server: { port: +(process.env.PORT || 5173), strictPort: true, watch: { ignored: [path.resolve('data') + '/**', path.resolve('gym') + '/**'] }, fs: { deny: ['.env', '.env.*', '**/data/photos/**', '**/data/removed/**', '**/data/state.json'] } },
  preview: { port: +(process.env.PORT || 5173), strictPort: true },
  build: { outDir: web ? 'dist-web' : phone ? 'dist-phone' : 'dist', target: 'esnext', chunkSizeWarningLimit: 1500 },
});
