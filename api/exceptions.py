from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.http import Http404
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.views import exception_handler as drf_exception_handler


def custom_exception_handler(exc, context):
    """Every API error has the same shape: {"error": {"code", "message", "details"}}."""
    # get_object_or_404 raises Django's Http404; map it so it gets DRF's code and message.
    if isinstance(exc, Http404):
        exc = NotFound()
    elif isinstance(exc, DjangoPermissionDenied):
        exc = PermissionDenied()

    response = drf_exception_handler(exc, context)
    if response is None:
        # Unhandled errors become a 500 from Django, which is logged there.
        return None

    if isinstance(exc, ValidationError):
        code = 'validation_error'
        message = 'The request data is invalid.'
        details = response.data
    else:
        code = getattr(exc, 'default_code', 'error')
        detail = response.data.get('detail') if isinstance(response.data, dict) else None
        message = str(detail) if detail is not None else str(exc)
        details = None

    response.data = {'error': {'code': code, 'message': message, 'details': details}}
    return response
