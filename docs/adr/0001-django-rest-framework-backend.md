# 0001. Use Django and DRF for the API

- Status: Accepted

## Context

The app needs a relational database, user accounts with password reset, an admin screen for support work, filtering and pagination, and an API description that tools can read. I know Python better than any other backend language, so I'd rather learn the framework than the language.

## Decision

Use Django 6 with Django REST Framework. Routes go through viewsets under `/api/v1/`. Filters use `django-filter`, the OpenAPI schema comes from `drf-spectacular`, and tokens come from `djangorestframework-simplejwt`.

## Consequences

- Django already handles password hashing and reset tokens, and those are well tested.
- The version in the URL means a `v2` can later run next to `v1`.
- Serializers do most of the input validation, and one error handler gives the client a single error shape.
- Django's ORM ties the project to a relational database, which suits this data. Postgres is the database the project supports. SQLite works for quick local runs, but CI uses Postgres.
