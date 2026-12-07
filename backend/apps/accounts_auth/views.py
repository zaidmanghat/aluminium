from django.contrib.auth import get_user_model
from rest_framework import generics, status, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from common.permissions import IsAdminRole, MODULE_ROLE_PERMISSIONS
from common.utilities import log_audit
from .serializers import (
    ChangePasswordSerializer,
    CustomTokenObtainPairSerializer,
    UserCreateUpdateSerializer,
    UserSerializer,
)

User = get_user_model()


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer


class RefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_200_OK)


class ProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user

    def update(self, request, *args, **kwargs):
        user = self.request.user
        # Users can only update their own name & phone via profile
        user.full_name = request.data.get('full_name', user.full_name)
        user.phone = request.data.get('phone', user.phone)
        user.save(update_fields=['full_name', 'phone', 'updated_at'])
        return Response(UserSerializer(user).data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data['old_password']):
            return Response({'detail': 'Current password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        log_audit(user, 'CHANGE_PASSWORD', 'User', user.id, description='User changed password')
        return Response({'detail': 'Password changed successfully.'})


class RolesPermissionsSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        roles = [{'code': code, 'label': label} for code, label in User.ROLE_CHOICES]
        modules = {mod: sorted(list(rset)) for mod, rset in MODULE_ROLE_PERMISSIONS.items()}
        return Response({'roles': roles, 'modules': modules})


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().order_by('-created_at')
    permission_classes = [IsAdminRole]
    search_fields = ['email', 'full_name', 'phone']
    filterset_fields = ['role', 'is_active']
    ordering_fields = ['created_at', 'full_name', 'email']

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return UserCreateUpdateSerializer
        return UserSerializer

    def perform_create(self, serializer):
        user = serializer.save()
        log_audit(self.request.user, 'CREATE', 'User', user.id, after_data=UserSerializer(user).data)

    def perform_update(self, serializer):
        before = UserSerializer(self.get_object()).data
        user = serializer.save()
        log_audit(self.request.user, 'UPDATE', 'User', user.id, before_data=before, after_data=UserSerializer(user).data)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.id == request.user.id:
            return Response({'detail': 'You cannot deactivate your own account.'}, status=status.HTTP_400_BAD_REQUEST)
        instance.is_active = False
        instance.save(update_fields=['is_active', 'updated_at'])
        log_audit(request.user, 'DEACTIVATE', 'User', instance.id, description='User deactivated')
        return Response({'detail': 'User deactivated.'}, status=status.HTTP_200_OK)
