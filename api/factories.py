"""Test data builders. Use these instead of creating rows by hand, so tests stay short and readable."""

import factory
from django.contrib.auth import get_user_model

from .models import Project, Task

PASSWORD = 'correct-horse-battery-staple'


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = get_user_model()
        django_get_or_create = ('username',)
        # The password hook below saves the user itself, so factory_boy should not save again.
        skip_postgeneration_save = True

    username = factory.Sequence(lambda n: f'user{n}')
    email = factory.LazyAttribute(lambda obj: f'{obj.username}@example.com')

    @factory.post_generation
    def password(self, create, extracted, **kwargs):
        # Hash the known password so tests can log in with it.
        self.set_password(extracted or PASSWORD)
        if create:
            self.save(update_fields=['password'])


class ProjectFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Project

    owner = factory.SubFactory(UserFactory)
    name = factory.Sequence(lambda n: f'Project {n}')


class TaskFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Task

    owner = factory.SubFactory(UserFactory)
    title = factory.Sequence(lambda n: f'Task {n}')
