# Todo

A task manager with accounts, projects, and filters. The backend is a Django REST API with JWT auth. The frontend is a React and TypeScript app.

I built this as a learning project, so the code, the tests, and the setup are meant to be read as much as used.

![Sign-in screen](docs/screenshots/login.png)

![Tasks screen](docs/screenshots/tasks.png)

[![CI](https://github.com/Darshil-Solanki/ToDo/actions/workflows/ci.yml/badge.svg)](https://github.com/Darshil-Solanki/ToDo/actions/workflows/ci.yml)

## What it does

- **Accounts:** sign up, log in, log out, and reset a forgotten password by email. Logging in is rate-limited, so brute-force attempts slow down.
- **Tasks:** each task has a title, a description, a status (to do, in progress, or done), a priority, and an optional due date.
- **Projects:** group tasks into projects.
- **Finding things:** search by text, filter by status, priority, or project, sort by several fields (including due date), and page through results.
- **Privacy:** every query is limited to the signed-in user. Deleting a task marks it as deleted rather than removing it.
- **API docs:** the OpenAPI schema is served, with Swagger UI on top.

Not built yet: live sync between tabs, reminders, shared lists, offline mode, and drag-and-drop ordering.

## How it fits together

```mermaid
flowchart LR
    Browser[React app] -->|/api/v1, Bearer token| Proxy
    Browser -->|refresh cookie, auth routes only| Proxy
    Proxy[Reverse proxy] -->|/api, /admin| Django[Django + DRF on gunicorn]
    Proxy -->|everything else| Static[Built React files]
    Django --> Postgres[(PostgreSQL 18)]
    Django --> Redis[(Redis, for rate limits)]
```

- **API.** Django REST Framework viewsets sit under `/api/v1/`. The views stay thin. Rules that change data live in `api/services.py`, and the queries that scope data to a user live in `api/selectors.py`.
- **Login.** The access token lasts 15 minutes and is kept in memory. The refresh token lives in an HttpOnly cookie, so page scripts can't read it. Each refresh rotates the token, and logout blacklists it. See [ADR 0002](docs/adr/0002-jwt-with-httponly-refresh-cookie.md).
- **Errors.** Every API error has the same shape: `{"error": {"code", "message", "details"}}`. The client reads one format, not many.
- **Frontend.** React 19 with TypeScript in strict mode. TanStack Query handles server data, React Hook Form with Zod handles forms, and Tailwind handles styling.

The reasons behind these choices are in [`docs/adr/`](docs/adr/).

## Running it

You need Python 3.14 and Node.js 24. SQLite works out of the box, so you can start without a database server.

```bash
# API
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000

# Frontend, in a second terminal
cd web
npm ci
npm run dev
```

The frontend runs at http://localhost:5173 and sends `/api` requests to port 8000. If your API runs somewhere else, set `API_PROXY_TARGET` before `npm run dev`.

To use PostgreSQL instead of SQLite, set `DATABASE_URL`:

```bash
export DATABASE_URL=postgres://todo:todo@localhost:5432/todo
```

## Configuration

Settings come from environment variables. [`.env.example`](.env.example) lists them and says what each one does. A few are worth knowing about:

- `DATABASE_URL`: unset means SQLite in `db.sqlite3`. A `postgres://` URL means PostgreSQL.
- `REDIS_URL`: optional. Without it, rate limits are kept in memory for each process.
- `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, and `FRONTEND_URL`: required in production.

The settings modules:

| Module | When it's used |
| --- | --- |
| `todo.settings.dev` | Default for `manage.py` |
| `todo.settings.prod` | Production, served by gunicorn. It refuses to start without the required variables. |
| `todo.settings.test` | The test suite. It uses a fast password hasher so tests run quickly. |

## Tests

| What | Command | Covers |
| --- | --- | --- |
| API | `pytest --cov` | Sign-up and login, cross-user access on every endpoint, validation, filters, soft delete, rate limits, and the database constraint on titles. |
| Frontend units | `cd web && npm run test:coverage` | Form schemas, the form-to-API mapping, token refresh and retry, and components. 28 tests. |
| End to end | `cd web && npm run test:e2e` | Nine flows in Chromium against a real API: sign-up, task CRUD, projects, search, XSS safety, sign-out and sign-in, wrong passwords, and password reset. |

Install the browser once before running the end-to-end tests:

```bash
cd web
npx playwright install chromium
```

Playwright starts its own API and frontend, so you don't need to run them first. CI runs all three suites on every pull request, using Postgres. The workflow is in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

Code style is checked with ruff and mypy in Python, and with ESLint, `tsc` in strict mode, and Prettier in the frontend. `pre-commit install` runs the same checks before each commit.

## Project layout

```
api/                 Django app: models, serializers, views, services, selectors, tests
todo/                Settings (base, dev, prod, test) and root URLs
web/                 React app: source, unit tests, and Playwright tests in web/e2e
docs/adr/            Architecture decision records
docs/screenshots/    Screenshots used in this README
.github/workflows/   CI pipeline
```

## Known gaps

- Errors aren't sent to a monitoring service, and logs are plain text.
- Checkboxes wait for the server before they change, so there's a short pause.

## More

- [Contributing](CONTRIBUTING.md): setup, checks, commit style
- [Architecture decisions](docs/adr/README.md)
- API docs at http://localhost:8000/api/docs/ when the API is running locally
