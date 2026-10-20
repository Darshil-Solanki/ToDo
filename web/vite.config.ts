import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The Django API the dev server proxies to. Override with API_PROXY_TARGET if the API runs elsewhere.
// The proxy keeps API calls same-origin, so the refresh-token cookie works without CORS.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    // Only unit tests. The Playwright specs in e2e/ run under `npm run test:e2e`.
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      // Unit tests cover the logic. The page components are covered end to end by Playwright,
      // so these floors are for unit tests alone. Raise them as unit coverage grows.
      thresholds: { lines: 40, functions: 35, branches: 35, statements: 40 },
    },
  },
});
