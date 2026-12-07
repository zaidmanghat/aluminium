from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status
from django.core.exceptions import ValidationError as DjangoValidationError


def custom_exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        detail = exc.message_dict if hasattr(exc, 'message_dict') else exc.messages
        return Response({'error': True, 'detail': detail}, status=status.HTTP_400_BAD_REQUEST)

    response = exception_handler(exc, context)
    if response is not None:
        if isinstance(response.data, dict):
            message = response.data.get('detail') or response.data
        else:
            message = response.data
        response.data = {
            'error': True,
            'status_code': response.status_code,
            'detail': message,
        }
    return response
