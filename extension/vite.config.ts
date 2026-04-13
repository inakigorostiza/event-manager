import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, rmSync, existsSync } from 'fs';

function copyManifestAndClean(): Plugin {
  return {
    name: 'copy-manifest-clean',
    closeBundle() {
      copyFileSync(resolve(__dirname, 'manifest.json'), resolve(__dirname, 'dist/manifest.json'));
      // Remove any chunk files — content scripts can't use them
      const assetsDir = resolve(__dirname, 'dist/assets');
      if (existsSync(assetsDir)) rmSync(assetsDir, { recursive: true, force: true });
      const chunksDir = resolve(__dirname, 'dist/chunks');
      if (existsSync(chunksDir)) rmSync(chunksDir, { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), copyManifestAndClean()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        'content-script': resolve(__dirname, 'src/content/content-script.ts'),
        'service-worker': resolve(__dirname, 'src/background/service-worker.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        // Force all code into entry files — no shared chunks
        manualChunks: {},
      },
    },
  },
});
