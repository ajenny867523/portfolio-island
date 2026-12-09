import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    watch: {
      // Avoid Windows EBUSY crashes when the user copies binary assets (PDF/MP4/images) into public/islands or workspace root
      ignored: (filePath: string) => {
        const normalized = filePath.replace(/\\/g, '/');
        if (normalized.includes('/public/islands/')) {
          return true;
        }
        if (
          normalized.includes('/src/') ||
          normalized.endsWith('/index.html') ||
          normalized.endsWith('/vite.config.ts') ||
          normalized.endsWith('/package.json') ||
          normalized.endsWith('/src')
        ) {
          return false;
        }
        // Ignore arbitrary user asset folders outside src/
        const rootMatch = normalized.match(/\/互動式作品集\/([^/]+)/);
        if (rootMatch && !['src', 'node_modules', 'dist'].includes(rootMatch[1])) {
          return true;
        }
        return false;
      },
    },
  },
});

