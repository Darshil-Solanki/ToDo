# 0004. Serve the React app as static files, on the same origin as the API

- Status: Accepted

## Context

The API and the UI could be one Django app that renders pages, or two separate deployments. The React app needs client-side routing, a fast build, and tests that run in their own toolchain.

Splitting them raises a question about origins. If the browser sees two origins, the refresh cookie needs cross-site settings and CORS (see ADR 0002).

## Decision

- The frontend builds to static files, which can be hosted anywhere that serves files.
- A reverse proxy sits in front of both. It sends `/api`, `/admin`, and `/static` to Django, and every other path to the static files. Unknown paths fall back to `index.html`, so deep links such as `/reset-password` load the app.
- In development, Vite serves the app and proxies `/api` to Django. The browser sees one origin either way.

## Consequences

- The API and the UI deploy independently. A UI-only release only changes the build output.
- With one origin, the `SameSite=Lax` refresh cookie works without CORS.
- Django no longer serves an HTML page. Its root URL returns 404, which is expected.
- Production needs a reverse proxy in front of Django. Choosing and configuring one is still an open task.
- Developing the app needs both Python and Node. The README covers both.
