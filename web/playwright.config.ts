import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// The E2E run starts its own Django API and Vite dev server, so it needs no manual setup.
// CI sets E2E_DATABASE_URL to its Postgres service. Locally it defaults to a SQLite file.
const repoRoot = path.resolve(import.meta.dirname, '..');
const python = process.env.E2E_PYTHON ?? path.join(repoRoot, '.venv', 'bin', 'python');
const databaseUrl =
  process.env.E2E_DATABASE_URL ?? `sqlite:///${path.join(repoRoot, '.e2e', 'db.sqlite3')}`;
// The default SQLite file lives in .e2e/, which must exist before Django opens it.
mkdirSync(path.join(repoRoot, '.e2e'), { recursive: true });

const API_PORT = 8010;
const WEB_PORT = 5173;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // The tests share one database, so run them in order.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${String(WEB_PORT)}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `${python} manage.py migrate --noinput && ${python} manage.py runserver ${String(API_PORT)} --noreload`,
      cwd: repoRoot,
      url: `http://localhost:${String(API_PORT)}/api/docs/`,
      reuseExistingServer: false, // Never reuse a server we did not start: its environment (for example the API proxy target) may differ.
      timeout: 120_000,
      env: {
        DATABASE_URL: databaseUrl,
        DJANGO_SETTINGS_MODULE: 'todo.settings.dev',
        // Every test signs up and logs in, so the production limits would throttle the run.
        DJANGO_ANON_THROTTLE_RATE: '1000/minute',
        DJANGO_AUTH_THROTTLE_RATE: '1000/minute',
      },
    },
    {
      command: `npm run dev -- --port ${String(WEB_PORT)} --strictPort`,
      url: `http://localhost:${String(WEB_PORT)}`,
      reuseExistingServer: false, // Never reuse a server we did not start: its environment (for example the API proxy target) may differ.
      timeout: 120_000,
      env: { API_PROXY_TARGET: `http://localhost:${String(API_PORT)}` },
    },
  ],
});
