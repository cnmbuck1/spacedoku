import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // Relative asset paths so the bundle loads from Capacitor's capacitor://localhost origin.
  base: './',
  build: {
    target: 'es2022',
    outDir: mode === 'preview' ? 'preview' : mode === 'lab' ? 'preview-lab' : 'dist',
    rollupOptions: mode === 'preview' || mode === 'lab' ? { output: { inlineDynamicImports: true } } : undefined,
  },
  server: { host: true },
  test: { globals: false, include: ['tests/**/*.test.ts', 'tools/**/*.spec.ts'] },
}));
