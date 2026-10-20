"""Read-side queries. Every function takes the user, so ownership is enforced in one place."""

from .models import Project, Task


def tasks_for_user(user):
    return Task.objects.filter(owner=user).select_related('project')


def projects_for_user(user):
    return Project.objects.filter(owner=user)
