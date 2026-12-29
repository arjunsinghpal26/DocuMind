import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The embedding worker uses ES module imports.
  worker: { format: 'es' },
  // Pre-bundling breaks the way this library finds its WebAssembly files.
  optimizeDeps: { exclude: ['@huggingface/transformers'] },
});
