from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status, viewsets
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .filters import TaskFilter
from .models import Project, Task
from .selectors import (
    projects_for_user,
    tasks_for_user,
)
from .serializers import (
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ProjectSerializer,
    RegisterSerializer,
    TaskSerializer,
    UserSerializer,
)
from .services import soft_delete_task

User = get_user_model()

NOT_FOUND_MESSAGE = 'One or more tasks were not found.'


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    filterset_class = TaskFilter
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'updated_at', 'due_date', 'title', 'status']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):  # schema generation has no real user
            return Task.objects.none()
        return tasks_for_user(self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def perform_destroy(self, instance):
        soft_delete_task(instance)


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    # A user has a short list of projects, and the client needs all of them for its dropdown and filter.
    pagination_class = None

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Project.objects.none()
        return projects_for_user(self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class RegisterView(generics.CreateAPIView):
    # Stricter rate limit for endpoints that take credentials or send email.
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


REFRESH_COOKIE = 'refresh_token'
# Limits the cookie to the auth endpoints, so the browser only sends it there.
REFRESH_COOKIE_PATH = '/api/v1/auth/'


def _set_refresh_cookie(response, token):
    """Store the refresh token where JavaScript cannot read it."""
    lifetime = settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME']
    response.set_cookie(
        REFRESH_COOKIE,
        token,
        max_age=int(lifetime.total_seconds()),
        httponly=True,
        secure=not settings.DEBUG,
        samesite='Lax',
        path=REFRESH_COOKIE_PATH,
    )


def _clear_refresh_cookie(response):
    response.delete_cookie(REFRESH_COOKIE, path=REFRESH_COOKIE_PATH, samesite='Lax')


class LoginView(TokenObtainPairView):
    """Returns the access token in the body. The refresh token goes into an HttpOnly cookie."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == status.HTTP_200_OK:
            _set_refresh_cookie(response, response.data.pop('refresh'))
        return response


class RefreshView(generics.GenericAPIView):
    """Exchanges the refresh cookie for a new access token, rotating the refresh cookie too."""

    serializer_class = TokenRefreshSerializer
    permission_classes = [AllowAny]

    @extend_schema(request=None, responses={200: TokenRefreshSerializer})
    def post(self, request):
        token = request.COOKIES.get(REFRESH_COOKIE)
        if not token:
            raise AuthenticationFailed('No refresh token. Log in again.')

        serializer = self.get_serializer(data={'refresh': token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as err:
            raise InvalidToken(err.args[0]) from err

        response = Response({'access': serializer.validated_data['access']})
        if 'refresh' in serializer.validated_data:
            _set_refresh_cookie(response, serializer.validated_data['refresh'])
        return response


class MeView(generics.RetrieveAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class LogoutView(APIView):
    """Blacklists the refresh cookie and clears it. Works even when the access token has expired."""

    permission_classes = [AllowAny]

    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        token = request.COOKIES.get(REFRESH_COOKIE)
        if token:
            try:
                RefreshToken(token).blacklist()
            except TokenError:
                pass  # Already invalid or expired. Still clear the cookie below.
        response = Response(status=status.HTTP_204_NO_CONTENT)
        _clear_refresh_cookie(response)
        return response


class PasswordResetRequestView(generics.GenericAPIView):
    """Always returns 200 so the response does not reveal which emails have accounts."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'

    serializer_class = PasswordResetRequestSerializer
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = User.objects.filter(email__iexact=serializer.validated_data['email']).first()
        if user is not None:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f'{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}'
            send_mail(
                subject='Reset your Todo password',
                message=(
                    f'Use this link to choose a new password:\n\n{link}\n\n'
                    'If you did not ask for this, ignore this email.'
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
            )
        return Response({'detail': 'If that email has an account, a reset link is on its way.'})


class PasswordResetConfirmView(generics.GenericAPIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'
    serializer_class = PasswordResetConfirmSerializer
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data['user']
        user.set_password(serializer.validated_data['new_password'])
        user.save(update_fields=['password'])
        return Response({'detail': 'Password updated. You can log in now.'})
