import { defineConfig } from 'vite';
export default defineConfig(({ command, mode, isPreview }) => ({
  base: './',
  define: {
    __EXPRESS_LOCAL__: JSON.stringify(command === 'serve' && mode === 'expresso' && !isPreview),
  },
  server: mode === 'expresso' ? { host: '127.0.0.1', strictPort: true } : undefined,
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react/') ||
            id.includes('node_modules/scheduler/')
          )
            return 'react';
        },
      },
    },
  },
}));
