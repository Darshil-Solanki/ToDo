"""Local development. Run with DJANGO_SETTINGS_MODULE=todo.settings.dev (the default in manage.py)."""

from .base import *  # noqa: F403
from .base import env

DEBUG = True
SECRET_KEY = env('DJANGO_SECRET_KEY', default='dev-only-insecure-key-do-not-use-in-production-weroslsfdhdier23kdk32lws')
ALLOWED_HOSTS = env.list('DJANGO_ALLOWED_HOSTS', default=['localhost', '127.0.0.1'])
