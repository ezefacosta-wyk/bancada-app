import { defineConfig } from 'vite';

// El simulador corre dentro de un AudioWorklet. Si más adelante se usa
// SharedArrayBuffer, hacen falta estos encabezados (Firebase Hosting los
// permite; GitHub Pages no).
export default defineConfig({
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
});
