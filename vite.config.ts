import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const apiProxy = {
  '/api/audio': {
    target: 'http://127.0.0.1:5102',
    changeOrigin: true,
    rewrite: (path: string) => path.slice(4),
  },
  '/api': {
    target: 'http://127.0.0.1:5101',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api(?=\/|$)/, ''),
  },
};

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  server: {
    port: 5173,
    strictPort: true,
    proxy: apiProxy,
  },

  preview: {
    port: 4273,
    proxy: apiProxy,
    strictPort: true,
  },

  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 30,
            },
            {
              name: 'mui-vendor',
              test: /node_modules[\\/](@mui|@emotion)[\\/]/,
              priority: 20,
            },
            {
              name: 'i18n-vendor',
              test: /node_modules[\\/](i18next|react-i18next|i18next-browser-languagedetector)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },

  test: {
    environment: 'jsdom',

    setupFiles: ['./src/tests/setup.ts'],

    css: true,

    env: {
      VITE_API_URL: 'http://localhost:8000/api',
    },

    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: './coverage',

      include: ['src/**/*.{ts,tsx}'],

      exclude: [
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        'src/**/*.spec.ts',
        'src/**/*.spec.tsx',
        'src/**/*.d.ts',
        'src/tests/**',
      ],
    },
  },
});
