# 0002. Short-lived JWT access tokens, with the refresh token in an HttpOnly cookie

- Status: Accepted

## Context

The React app calls the API from the browser, and users expect to stay signed in after a reload. A long-lived token stored in `localStorage` or `sessionStorage` can be read by any script on the page. One XSS bug would then expose every account that token belongs to.

## Decision

- Login returns an access token that lasts 15 minutes. The client keeps it in memory and sends it as a `Bearer` header.
- The refresh token lasts 7 days. It's set as an `HttpOnly`, `SameSite=Lax` cookie with `Path=/api/v1/auth/`. Page scripts can't read it, and the browser only sends it to the auth routes.
- Every refresh issues a new refresh token and blacklists the old one. Logout blacklists the current one and clears the cookie.
- In production the cookie is also `Secure`.

## Consequences

- A stolen access token is only useful for up to 15 minutes. A stolen refresh token can be blacklisted at logout.
- On page load, the client calls `/auth/refresh/` to restore the session. The user doesn't have to sign in again.
- `SameSite=Lax` stops browsers from sending the cookie on cross-site requests. The refresh endpoint doesn't need a CSRF token, because a forged request can't read the response.
- The API and the client need to share a site, either through the dev proxy or a reverse proxy in production. A cross-site setup would need `SameSite=None` and CORS with credentials.
