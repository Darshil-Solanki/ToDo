from django.apps import AppConfig
from django.db.backends.signals import connection_created


def enable_wal(sender, connection, **kwargs):
    """Let readers run while one writer commits. WAL is stored in the database file, so it only needs setting once."""
    if connection.vendor == 'sqlite':
        cursor = connection.cursor()
        try:
            cursor.execute('PRAGMA journal_mode=WAL')
        finally:
            cursor.close()


class ApiConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'api'

    def ready(self):
        connection_created.connect(enable_wal, dispatch_uid='api-enable-wal')
