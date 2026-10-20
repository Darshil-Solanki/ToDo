from django.db import transaction

from .models import Task


@transaction.atomic
def soft_delete_task(task: Task) -> None:
    """Soft-delete a task. Tasks are never removed from the database."""
    task.soft_delete()
