import django_filters

from .models import Task


class TaskFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=Task.Status.choices)
    priority = django_filters.ChoiceFilter(choices=Task.Priority.choices)
    project = django_filters.NumberFilter(field_name='project_id')

    class Meta:
        model = Task
        fields = ['status', 'priority', 'project']
