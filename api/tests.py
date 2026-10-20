import os
import sqlite3
import subprocess
import sys
import tempfile
from datetime import date

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from .factories import ProjectFactory, TaskFactory, UserFactory
from .models import Project, Task

User = get_user_model()
PASSWORD = 'correct-horse-battery-staple'


class ApiTestCase(TestCase):
    def setUp(self):
        cache.clear()  # rate-limit counters must not leak between tests change
        self.alice = UserFactory(username='alice')
        self.bob = UserFactory(username='bob')
        self.client = APIClient()
        self.authenticate(self.alice)

    def authenticate(self, user):
        token = RefreshToken.for_user(user).access_token
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def make_task(self, owner, **kwargs):
        return TaskFactory(owner=owner, **kwargs)


class AuthTests(ApiTestCase):
    def test_register_creates_user_and_returns_201(self):
        self.client.credentials()
        resp = self.client.post(
            '/api/v1/auth/register/',
            {'username': 'carol', 'email': 'carol@example.com', 'password': PASSWORD},
            format='json',
        )
        self.assertEqual(resp.status_code, 201)
        self.assertTrue(User.objects.filter(username='carol').exists())
        self.assertNotIn('password', resp.json())

    def test_register_rejects_duplicate_email(self):
        self.client.credentials()
        resp = self.client.post(
            '/api/v1/auth/register/',
            {'username': 'other', 'email': 'ALICE@example.com', 'password': PASSWORD},
            format='json',
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn('email', resp.json()['error']['details'])

    def test_register_rejects_weak_password(self):
        self.client.credentials()
        resp = self.client.post(
            '/api/v1/auth/register/',
            {'username': 'weak', 'email': 'weak@example.com', 'password': '123'},
            format='json',
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn('password', resp.json()['error']['details'])

    def test_login_returns_access_token_and_sets_refresh_cookie(self):
        self.client.credentials()
        resp = self.client.post('/api/v1/auth/login/', {'username': 'alice', 'password': PASSWORD}, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('access', resp.json())
        self.assertNotIn('refresh', resp.json())
        cookie = resp.cookies['refresh_token']
        self.assertTrue(cookie['httponly'])
        self.assertEqual(cookie['samesite'], 'Lax')
        self.assertEqual(cookie['path'], '/api/v1/auth/')

    def test_refresh_uses_cookie_and_rotates_it(self):
        self.client.credentials()
        self.client.cookies['refresh_token'] = str(RefreshToken.for_user(self.alice))
        resp = self.client.post('/api/v1/auth/refresh/')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('access', resp.json())
        self.assertIn('refresh_token', resp.cookies)

    def test_refresh_without_cookie_is_rejected(self):
        self.client.credentials()
        resp = self.client.post('/api/v1/auth/refresh/')
        self.assertEqual(resp.status_code, 401)

    def test_refresh_with_invalid_cookie_is_rejected(self):
        self.client.credentials()
        self.client.cookies['refresh_token'] = 'not-a-token'
        resp = self.client.post('/api/v1/auth/refresh/')
        self.assertEqual(resp.status_code, 401)

    def test_refresh_rejects_access_token_in_cookie(self):
        self.client.credentials()
        self.client.cookies['refresh_token'] = str(RefreshToken.for_user(self.alice).access_token)
        resp = self.client.post('/api/v1/auth/refresh/')
        self.assertEqual(resp.status_code, 401)

    def test_logout_without_session_changes_nothing(self):
        self.client.credentials()
        resp = self.client.post('/api/v1/auth/logout/')
        self.assertEqual(resp.status_code, 204)

    def test_protected_endpoint_requires_auth(self):
        self.client.credentials()
        resp = self.client.get('/api/v1/tasks/')
        self.assertEqual(resp.status_code, 401)

    def test_me_returns_current_user(self):
        resp = self.client.get('/api/v1/auth/me/')
        self.assertEqual(resp.json()['username'], 'alice')

    def test_logout_blacklists_refresh_cookie_and_clears_it(self):
        self.client.cookies['refresh_token'] = str(RefreshToken.for_user(self.alice))
        resp = self.client.post('/api/v1/auth/logout/')
        self.assertEqual(resp.status_code, 204)
        self.assertEqual(resp.cookies['refresh_token'].value, '')

        self.client.credentials()
        resp = self.client.post('/api/v1/auth/refresh/')
        self.assertEqual(resp.status_code, 401)

    def test_password_reset_sends_email_and_confirm_changes_password(self):
        self.client.credentials()
        resp = self.client.post('/api/v1/auth/password-reset/', {'email': 'alice@example.com'}, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)

        uid = urlsafe_base64_encode(force_bytes(self.alice.pk))
        token = default_token_generator.make_token(self.alice)
        resp = self.client.post(
            '/api/v1/auth/password-reset/confirm/',
            {'uid': uid, 'token': token, 'new_password': 'brand-new-passphrase-42'},
            format='json',
        )
        self.assertEqual(resp.status_code, 200)
        self.alice.refresh_from_db()
        self.assertTrue(self.alice.check_password('brand-new-passphrase-42'))

    def test_password_reset_for_unknown_email_reveals_nothing(self):
        self.client.credentials()
        resp = self.client.post('/api/v1/auth/password-reset/', {'email': 'nobody@example.com'}, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

    def test_password_reset_rejects_bad_token(self):
        self.client.credentials()
        uid = urlsafe_base64_encode(force_bytes(self.alice.pk))
        resp = self.client.post(
            '/api/v1/auth/password-reset/confirm/',
            {'uid': uid, 'token': 'bad', 'new_password': 'brand-new-passphrase-42'},
            format='json',
        )
        self.assertEqual(resp.status_code, 400)


class TaskOwnershipTests(ApiTestCase):
    def test_user_only_sees_own_tasks(self):
        self.make_task(self.alice, title='mine')
        self.make_task(self.bob, title='theirs')
        resp = self.client.get('/api/v1/tasks/')
        titles = [t['title'] for t in resp.json()['results']]
        self.assertEqual(titles, ['mine'])

    def test_other_users_task_is_not_found(self):
        task = self.make_task(self.bob)
        self.assertEqual(self.client.get(f'/api/v1/tasks/{task.id}/').status_code, 404)
        self.assertEqual(self.client.patch(f'/api/v1/tasks/{task.id}/', {'title': 'x'}, format='json').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/v1/tasks/{task.id}/').status_code, 404)

    def test_create_sets_owner_from_request(self):
        resp = self.client.post('/api/v1/tasks/', {'title': 'Buy milk'}, format='json')
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(Task.objects.get(id=resp.json()['id']).owner, self.alice)

    def test_cannot_attach_another_users_project(self):
        bobs_project = Project.objects.create(owner=self.bob, name='Bob work')
        resp = self.client.post(
            '/api/v1/tasks/',
            {'title': 'x', 'project': bobs_project.id},
            format='json',
        )
        self.assertEqual(resp.status_code, 400)


class TaskCrudTests(ApiTestCase):
    def test_patch_title_keeps_status(self):
        task = self.make_task(self.alice, status=Task.Status.DONE)
        resp = self.client.patch(f'/api/v1/tasks/{task.id}/', {'title': 'Renamed'}, format='json')
        self.assertEqual(resp.status_code, 200)
        task.refresh_from_db()
        self.assertEqual(task.title, 'Renamed')
        self.assertEqual(task.status, Task.Status.DONE)

    def test_completing_sets_and_reopening_clears_completed_at(self):
        task = self.make_task(self.alice)
        self.client.patch(f'/api/v1/tasks/{task.id}/', {'status': 'done'}, format='json')
        task.refresh_from_db()
        self.assertIsNotNone(task.completed_at)

        self.client.patch(f'/api/v1/tasks/{task.id}/', {'status': 'todo'}, format='json')
        task.refresh_from_db()
        self.assertIsNone(task.completed_at)

    def test_blank_title_is_rejected(self):
        resp = self.client.post('/api/v1/tasks/', {'title': '   '}, format='json')
        self.assertEqual(resp.status_code, 400)

    def test_delete_is_soft(self):
        task = self.make_task(self.alice)
        resp = self.client.delete(f'/api/v1/tasks/{task.id}/')
        self.assertEqual(resp.status_code, 204)
        task.refresh_from_db()
        self.assertIsNotNone(task.deleted_at)
        self.assertEqual(self.client.get(f'/api/v1/tasks/{task.id}/').status_code, 404)

    def test_list_is_oldest_first_by_default(self):
        self.make_task(self.alice, title='first')
        self.make_task(self.alice, title='second')
        resp = self.client.get('/api/v1/tasks/')
        self.assertEqual([t['title'] for t in resp.json()['results']], ['first', 'second'])


class FilterSearchOrderingTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.work = Project.objects.create(owner=self.alice, name='Work')
        self.high_done = self.make_task(
            self.alice,
            title='Write report',
            status=Task.Status.DONE,
            priority=Task.Priority.HIGH,
            project=self.work,
            due_date=date(2026, 1, 5),
        )
        self.low_todo = self.make_task(
            self.alice,
            title='Water plants',
            description='balcony',
            priority=Task.Priority.LOW,
            due_date=date(2026, 3, 1),
        )

    def titles(self, query):
        resp = self.client.get('/api/v1/tasks/', query)
        return [t['title'] for t in resp.json()['results']]

    def test_filter_by_status(self):
        self.assertEqual(self.titles({'status': 'done'}), ['Write report'])

    def test_filter_by_priority_and_project(self):
        self.assertEqual(self.titles({'priority': 'high', 'project': self.work.id}), ['Write report'])

    def test_search_matches_title_and_description(self):
        self.assertEqual(self.titles({'search': 'balcony'}), ['Water plants'])
        self.assertEqual(self.titles({'search': 'report'}), ['Write report'])

    def test_ordering_by_due_date_ascending_puts_earliest_first(self):
        self.assertEqual(self.titles({'ordering': 'due_date'}), ['Write report', 'Water plants'])

    def test_ordering_by_due_date(self):
        self.assertEqual(self.titles({'ordering': '-due_date'}), ['Water plants', 'Write report'])

    def test_list_is_paginated(self):
        resp = self.client.get('/api/v1/tasks/')
        self.assertIn('count', resp.json())
        self.assertIn('results', resp.json())


class ProjectTests(ApiTestCase):
    def test_project_names_are_unique_per_user(self):
        self.client.post('/api/v1/projects/', {'name': 'Work'}, format='json')
        resp = self.client.post('/api/v1/projects/', {'name': 'Work'}, format='json')
        self.assertEqual(resp.status_code, 400)

    def test_same_project_name_allowed_for_different_users(self):
        Project.objects.create(owner=self.bob, name='Work')
        resp = self.client.post('/api/v1/projects/', {'name': 'Work'}, format='json')
        self.assertEqual(resp.status_code, 201)

    def test_deleting_project_keeps_its_tasks(self):
        project = Project.objects.create(owner=self.alice, name='Temp')
        task = self.make_task(self.alice, project=project)
        self.client.delete(f'/api/v1/projects/{project.id}/')
        task.refresh_from_db()
        self.assertIsNone(task.project)


class ErrorFormatTests(ApiTestCase):
    def test_not_found_uses_standard_error_shape(self):
        resp = self.client.get('/api/v1/tasks/9999/')
        self.assertEqual(resp.status_code, 404)
        self.assertEqual(resp.json()['error']['code'], 'not_found')
        self.assertIsNone(resp.json()['error']['details'])

    def test_validation_error_lists_field_details(self):
        resp = self.client.post('/api/v1/tasks/', {'title': ''}, format='json')
        self.assertEqual(resp.json()['error']['code'], 'validation_error')
        self.assertIn('title', resp.json()['error']['details'])


class SecurityTests(ApiTestCase):
    def test_login_is_rate_limited(self):
        self.client.credentials()
        statuses = [
            self.client.post(
                '/api/v1/auth/login/', {'username': 'alice', 'password': 'wrong'}, format='json'
            ).status_code
            for _ in range(11)
        ]
        self.assertEqual(statuses[-1], 429)

    def test_title_constraint_blocks_empty_title_at_database_level(self):
        from django.db import IntegrityError, transaction

        with self.assertRaises(IntegrityError), transaction.atomic():
            Task(owner=self.alice, title='').save()


class SchemaTests(TestCase):
    def test_openapi_schema_is_served(self):
        resp = self.client.get('/api/schema/')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('/api/v1/tasks/', resp.content.decode())


class ProjectListTests(ApiTestCase):
    def test_project_list_is_not_paginated(self):
        ProjectFactory.create_batch(25, owner=self.alice)
        resp = self.client.get('/api/v1/projects/')
        self.assertEqual(resp.status_code, 200)
        self.assertIsInstance(resp.json(), list)
        self.assertEqual(len(resp.json()), 25)


class CrossUserAccessTests(ApiTestCase):
    """Each user must be unable to read, change or delete the other user's tasks and projects.

    Every check runs in both directions (Alice against Bob, and Bob against Alice).
    """

    def pairs(self):
        return [(self.alice, self.bob), (self.bob, self.alice)]

    def test_tasks_detail_update_and_delete_return_404(self):
        for me, them in self.pairs():
            with self.subTest(user=me.username):
                theirs = TaskFactory(owner=them, title=f'{them.username} task')
                self.authenticate(me)

                self.assertEqual(self.client.get(f'/api/v1/tasks/{theirs.id}/').status_code, 404)
                resp = self.client.patch(f'/api/v1/tasks/{theirs.id}/', {'title': 'hacked'}, format='json')
                self.assertEqual(resp.status_code, 404)
                self.assertEqual(self.client.delete(f'/api/v1/tasks/{theirs.id}/').status_code, 404)

                theirs.refresh_from_db()
                self.assertEqual(theirs.title, f'{them.username} task')
                self.assertIsNone(theirs.deleted_at)

    def test_task_list_and_project_filter_never_include_other_users_tasks(self):
        for me, them in self.pairs():
            with self.subTest(user=me.username):
                their_project = ProjectFactory(owner=them, name=f'{them.username} project')
                theirs = TaskFactory(owner=them, title=f'{them.username} task', project=their_project)
                TaskFactory(owner=me, title=f'{me.username} task')
                self.authenticate(me)

                titles = [t['title'] for t in self.client.get('/api/v1/tasks/').json()['results']]
                self.assertNotIn(theirs.title, titles)

                filtered = self.client.get('/api/v1/tasks/', {'project': their_project.id}).json()
                self.assertEqual(filtered['results'], [])

    def test_tasks_cannot_be_moved_into_another_users_project(self):
        for me, them in self.pairs():
            with self.subTest(user=me.username):
                their_project = ProjectFactory(owner=them, name=f'{them.username} project')
                mine = TaskFactory(owner=me, title=f'{me.username} task')
                self.authenticate(me)

                resp = self.client.patch(f'/api/v1/tasks/{mine.id}/', {'project': their_project.id}, format='json')
                self.assertEqual(resp.status_code, 400)
                mine.refresh_from_db()
                self.assertIsNone(mine.project)

                resp = self.client.post(
                    '/api/v1/tasks/', {'title': 'sneaky', 'project': their_project.id}, format='json'
                )
                self.assertEqual(resp.status_code, 400)
                self.assertFalse(Task.objects.filter(title='sneaky').exists())

    def test_project_detail_update_and_delete_return_404(self):
        for me, them in self.pairs():
            with self.subTest(user=me.username):
                theirs = ProjectFactory(owner=them, name=f'{them.username} project')
                self.authenticate(me)

                self.assertEqual(self.client.get(f'/api/v1/projects/{theirs.id}/').status_code, 404)
                resp = self.client.patch(f'/api/v1/projects/{theirs.id}/', {'name': 'hacked'}, format='json')
                self.assertEqual(resp.status_code, 404)
                self.assertEqual(self.client.delete(f'/api/v1/projects/{theirs.id}/').status_code, 404)

                theirs.refresh_from_db()
                self.assertEqual(theirs.name, f'{them.username} project')

    def test_project_list_never_includes_other_users_projects(self):
        for me, them in self.pairs():
            with self.subTest(user=me.username):
                theirs = ProjectFactory(owner=them, name=f'{them.username} project')
                self.authenticate(me)

                names = [p['name'] for p in self.client.get('/api/v1/projects/').json()]
                self.assertNotIn(theirs.name, names)

    def test_user_profile_endpoint_returns_only_the_signed_in_user(self):
        for me, _them in self.pairs():
            with self.subTest(user=me.username):
                self.authenticate(me)
                self.assertEqual(self.client.get('/api/v1/auth/me/').json()['username'], me.username)

    def test_every_data_endpoint_requires_sign_in(self):
        self.client.credentials()
        task = TaskFactory(owner=self.alice)
        project = ProjectFactory(owner=self.alice)
        requests = [
            ('get', '/api/v1/tasks/'),
            ('get', f'/api/v1/tasks/{task.id}/'),
            ('patch', f'/api/v1/tasks/{task.id}/'),
            ('delete', f'/api/v1/tasks/{task.id}/'),
            ('get', '/api/v1/projects/'),
            ('get', f'/api/v1/projects/{project.id}/'),
            ('patch', f'/api/v1/projects/{project.id}/'),
            ('delete', f'/api/v1/projects/{project.id}/'),
            ('get', '/api/v1/auth/me/'),
        ]
        for method, path in requests:
            with self.subTest(method=method, path=path):
                resp = getattr(self.client, method)(path)
                self.assertEqual(resp.status_code, 401)


class ConfigurationTests(TestCase):
    def test_production_refuses_to_start_with_the_example_secret_key(self):
        env = {
            **os.environ,
            'DJANGO_SETTINGS_MODULE': 'todo.settings.prod',
            'DJANGO_SECRET_KEY': 'change-me',
            'DJANGO_ALLOWED_HOSTS': 'localhost',
            'FRONTEND_URL': 'https://example.com',
        }
        result = subprocess.run(
            [sys.executable, '-c', 'import django; django.setup()'],
            env=env,
            capture_output=True,
            text=True,
            cwd=settings.BASE_DIR,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('placeholder', result.stderr)

    def test_sqlite_connections_wait_for_locks_and_take_write_locks_up_front(self):
        from django.db import connection

        if connection.vendor != 'sqlite':
            self.skipTest('SQLite-only settings')
        self.assertEqual(connection.settings_dict['OPTIONS']['timeout'], 20)
        self.assertEqual(connection.settings_dict['OPTIONS']['transaction_mode'], 'IMMEDIATE')

    def test_wal_mode_is_enabled_on_new_sqlite_connections(self):
        from api.apps import enable_wal

        class FakeConnection:
            vendor = 'sqlite'

            def __init__(self, raw):
                self.raw = raw

            def cursor(self):
                return self.raw.cursor()

        with tempfile.TemporaryDirectory() as folder:
            raw = sqlite3.connect(os.path.join(folder, 'wal.sqlite3'))
            enable_wal(sender=None, connection=FakeConnection(raw))
            mode = raw.execute('PRAGMA journal_mode').fetchone()[0]
            raw.close()
        self.assertEqual(mode, 'wal')

    def test_owner_is_required_at_database_level(self):
        from django.db import IntegrityError, transaction

        with self.assertRaises(IntegrityError), transaction.atomic():
            Task(owner=None, title='orphan').save()
