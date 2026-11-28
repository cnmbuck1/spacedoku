import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // Relative asset paths so the bundle loads from Capacitor's capacitor://localhost origin.
  base: './',
  build: {
    target: 'es2022',
    outDir: mode === 'preview' ? 'preview' : 'dist',
    rollupOptions: mode === 'preview' ? { output: { inlineDynamicImports: true } } : undefined,
  },
  server: { host: true },
  test: { globals: false, include: ['tests/**/*.test.ts', 'tools/**/*.spec.ts'] },
}));
