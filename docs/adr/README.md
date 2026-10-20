# Architecture decisions

An ADR (architecture decision record) explains one significant choice: what I knew at the time, what I decided, and what that decision costs.

If a later decision replaces one of these, don't rewrite the old record. Add a new one, and change the old record's status to "Superseded by ADR NNNN".

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-django-rest-framework-backend.md) | Use Django and DRF for the API | Accepted |
| [0002](0002-jwt-with-httponly-refresh-cookie.md) | Short-lived JWT access tokens, with the refresh token in an HttpOnly cookie | Accepted |
| [0003](0003-soft-delete-and-ownership-scoping.md) | Soft-delete tasks, and enforce ownership in the query layer | Accepted |
| [0004](0004-spa-same-origin-reverse-proxy.md) | Serve the React app as static files, on the same origin as the API | Accepted |
