"""Production. Every value below must be supplied as an environment variable; nothing is guessed."""

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403
from .base import env

DEBUG = False
SECRET_KEY = env('DJANGO_SECRET_KEY')
if SECRET_KEY == 'change-me':  # The placeholder from .env.example. Never run production with it.
    raise ImproperlyConfigured('DJANGO_SECRET_KEY is still the placeholder from .env.example. Generate a real key.')
ALLOWED_HOSTS = env.list('DJANGO_ALLOWED_HOSTS')

# Behind a reverse proxy the request arrives over plain HTTP, so trust the forwarded protocol header.
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = env.bool('DJANGO_SECURE_SSL_REDIRECT', default=True)
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = env.int('DJANGO_HSTS_SECONDS', default=31536000)
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
# The preload directive does nothing until a domain is submitted to the browser preload list.
SECURE_HSTS_PRELOAD = env.bool('DJANGO_HSTS_PRELOAD', default=True)
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'same-origin'
X_FRAME_OPTIONS = 'DENY'

EMAIL_BACKEND = env('DJANGO_EMAIL_BACKEND', default='django.core.mail.backends.smtp.EmailBackend')
EMAIL_HOST = env('EMAIL_HOST', default='localhost')
EMAIL_PORT = env.int('EMAIL_PORT', default=25)
EMAIL_HOST_USER = env('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = env('EMAIL_HOST_PASSWORD', default='')
EMAIL_USE_TLS = env.bool('EMAIL_USE_TLS', default=True)
FRONTEND_URL = env('FRONTEND_URL')
