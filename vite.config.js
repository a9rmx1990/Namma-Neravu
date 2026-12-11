import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.{js,jsx}', 'functions/src/lib/**/*.test.js', 'scripts/**/*.test.js'],
          environment: 'jsdom',
          setupFiles: ['src/test/setup.js'],
        },
      },
      {
        test: {
          name: 'integration',
          include: ['tests/**/*.test.js'],
          environment: 'node',
          fileParallelism: false,
          testTimeout: 20000,
        },
      },
    ],
  },
});
