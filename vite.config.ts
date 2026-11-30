import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('./src/client', import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: { '@shared': fileURLToPath(new URL('./src/shared', import.meta.url)) },
  },
  build: {
    outDir: fileURLToPath(new URL('./dist/client', import.meta.url)),
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    host: true,
    // Telefonról a Mac Bonjour-nevén (<gépnév>.local) is elérhető legyen, ne csak IP-címen; bármilyen gépnévvel működik
    allowedHosts: ['.local'],
    // Az API portja a szerverével azonos környezeti változóból jön (homokozóhoz)
    // Az eredeti Host fejléc megmarad, így a szerver kérésvédelme (Host és Origin egyezése) fejlesztéskor is átengedi
    proxy: { '/api': { target: `http://localhost:${process.env.KERT_PORT ?? 4321}`, changeOrigin: false } },
  },
});
