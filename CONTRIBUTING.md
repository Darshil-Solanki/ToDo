# Contributing

Thanks for looking at the code. This guide covers how to set up, what to check before you send a change, and how to write commits.

## Getting set up

Follow the steps in the [README](README.md#locally) to get the API and the frontend running. Then install the git hooks:

```bash
source .venv/bin/activate
pre-commit install -t pre-commit -t pre-push
```

On every commit the hooks run everything CI runs except the build and the end-to-end tests: ruff, mypy, the migrations and OpenAPI checks, pytest with its coverage threshold, and the frontend typecheck, lint, Prettier, and unit tests. The frontend build and the Playwright tests run on `git push`, because they are slower. The Python hooks need the venv active, so `ruff` and `mypy` are on your `PATH`. The frontend hooks need `npm` on your `PATH` and `web/node_modules`, so run `npm ci` in `web/` first. If a commit fails with "command not found", check those two things.

## Before you open a pull request

Run the same checks CI runs. If one fails, CI will too.

```bash
# API
ruff check . && ruff format --check .
mypy api todo
pytest --cov

# Frontend
cd web
npm run lint && npm run typecheck && npx prettier --check .
npm run test:coverage
npx playwright install chromium   # once per machine
npm run test:e2e
```

CI runs these on every pull request.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/). The type and scope say what kind of change it is:

```
feat(tasks): add status filter
fix(auth): clear refresh cookie on logout
test(api): cover cross-user access on projects
docs: explain token rotation in ADR 0002
```

Keep each commit to one change. If the reason isn't obvious from the diff, say why in the body.

## Guidelines

- **Scope every query to the user.** Put new queries in `api/selectors.py`, so the rule lives in one place. Add a test that shows another user can't see or change the data.
- **Keep views thin.** Validation goes in serializers. Multi-step changes go in `api/services.py`. Views only connect the two.
- **Run migrations with your model changes.** After changing a model, run `python manage.py makemigrations`, and commit the migration with the model change. CI fails if they don't match.
- **No hard-coded secrets, hosts, or URLs.** Add a setting to `todo/settings/base.py` with a safe default, and document it in `.env.example`.
- **Record architectural decisions.** If a change alters a design choice, add an ADR in `docs/adr/` in the same pull request.

## Tests

- Backend tests are in `api/tests.py`. Build test data with the factories in `api/factories.py` rather than creating rows by hand.
- Frontend unit tests sit next to the code as `*.test.ts` or `*.test.tsx`.
- End-to-end tests are in `web/e2e/`.
- When you fix a bug, add a test that fails without the fix.
