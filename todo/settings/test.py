"""Settings for the test suite. Fast password hashing and quiet logs; everything else matches dev."""

from .base import LOGGING as BASE_LOGGING
from .dev import *  # noqa: F403

# The default hasher is deliberately slow. Tests create many users, so use a fast one.
PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']

EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'

LOGGING = {**BASE_LOGGING, 'root': {'handlers': ['console'], 'level': 'ERROR'}}
