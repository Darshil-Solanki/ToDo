# 0003. Soft-delete tasks, and enforce ownership in the query layer

- Status: Accepted

## Context

People delete the wrong task sometimes, so deletes should be recoverable. Every task belongs to exactly one user, and one missed filter in one view would expose another user's data.

## Decision

- Deleting a task sets `deleted_at` and keeps the row. The default manager hides soft-deleted rows, so every query skips them, including lookups such as `user.tasks`.
- Every task and project query starts from the signed-in user, in `api/selectors.py`. Serializers check that a project belongs to that user. A request for someone else's object gets a 404 or a validation error, and never the data.
- Tests cover cross-user access on each endpoint.

## Consequences

- Deleted rows stay in the database. A cleanup job that purges them after a retention period is still to be written.
- Code that reads tasks has to go through the default manager, which already hides soft-deleted rows.
- All scoping lives in one place, which makes it easy to review. The cost is that new queries have to go through the selectors, and the tests check that they do.
