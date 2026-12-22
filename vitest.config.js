import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // penjual punya node_modules sendiri; pakai satu salinan React untuk semua test.
  resolve: { dedupe: ['react', 'react-dom', 'express'] },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.js',
    css: false,
    // Suite paralel + jsdom berat; 5 detik bawaan mudah terlampaui di mesin lambat.
    testTimeout: 20000,
    hookTimeout: 20000,
    include: ['tests/**/*.test.{js,jsx}'],
  },
});
