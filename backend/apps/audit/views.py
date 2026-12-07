from rest_framework import serializers, viewsets
from common.permissions import IsAdminRole
from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.full_name', read_only=True, default='System')
    user_email = serializers.CharField(source='user.email', read_only=True, default='')

    class Meta:
        model = AuditLog
        fields = [
            'id', 'user', 'user_name', 'user_email', 'action',
            'entity_type', 'entity_id', 'before_data', 'after_data',
            'description', 'timestamp',
        ]


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related('user').all()
    serializer_class = AuditLogSerializer
    permission_classes = [IsAdminRole]
    filterset_fields = ['action', 'entity_type', 'user']
    search_fields = ['entity_type', 'entity_id', 'description', 'user__full_name', 'user__email']
    ordering_fields = ['timestamp', 'action', 'entity_type']
