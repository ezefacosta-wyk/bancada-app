import { defineConfig } from 'vite';

// El simulador corre dentro de un AudioWorklet. Si más adelante se usa
// SharedArrayBuffer, hacen falta estos encabezados (Firebase Hosting los
// permite; GitHub Pages no).
export default defineConfig({
  // Rutas relativas: el juego funciona servido desde cualquier carpeta.
  base: './',
  build: {
    // Three.js va en su propio archivo: cambia poco y el navegador lo guarda en caché.
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
    chunkSizeWarningLimit: 700,
  },
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
});
