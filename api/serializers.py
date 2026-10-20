from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers

from .models import Project, Task

User = get_user_model()


def _completed_at_for(status):
    return timezone.now() if status == Task.Status.DONE else None


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email']


class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'password']

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value

    def validate(self, attrs):
        user = User(username=attrs['username'], email=attrs['email'])
        try:
            validate_password(attrs['password'], user=user)
        except DjangoValidationError as err:
            raise serializers.ValidationError({'password': err.messages}) from err
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        try:
            user_pk = force_str(urlsafe_base64_decode(attrs['uid']))
            user = User.objects.get(pk=user_pk)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError) as err:
            raise serializers.ValidationError('This reset link is invalid or has expired.') from err

        if not default_token_generator.check_token(user, attrs['token']):
            raise serializers.ValidationError('This reset link is invalid or has expired.')

        try:
            validate_password(attrs['new_password'], user=user)
        except DjangoValidationError as err:
            raise serializers.ValidationError({'new_password': err.messages}) from err
        attrs['user'] = user
        return attrs


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = ['id', 'name', 'created_at']
        read_only_fields = ['created_at']

    def validate_name(self, value):
        user = self.context['request'].user
        qs = Project.objects.filter(owner=user, name=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('You already have a project with this name.')
        return value


class TaskSerializer(serializers.ModelSerializer):
    project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.all(),
        allow_null=True,
        required=False,
    )

    class Meta:
        model = Task
        fields = [
            'id',
            'title',
            'description',
            'status',
            'priority',
            'due_date',
            'project',
            'completed_at',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['completed_at', 'created_at', 'updated_at']

    def validate(self, attrs):
        user = self.context['request'].user

        project = attrs.get('project')
        if project is not None and project.owner_id != user.id:
            raise serializers.ValidationError({'project': 'Project not found.'})

        return attrs

    def create(self, validated_data):
        validated_data['completed_at'] = _completed_at_for(validated_data.get('status', Task.Status.TODO))
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if 'status' in validated_data:
            validated_data['completed_at'] = _completed_at_for(validated_data['status'])
        return super().update(instance, validated_data)
