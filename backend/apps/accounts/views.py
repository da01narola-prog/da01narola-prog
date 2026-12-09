from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from .models import Organization
from .permissions import IsAdminOrHRManager
from .serializers import OrganizationSerializer, RegisterUserSerializer, UserSerializer

User = get_user_model()


class CustomTokenObtainPairView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            user = User.objects.filter(username=request.data.get("username")).first()
            if user:
                response.data["user"] = UserSerializer(user).data
        return response


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        # Prevent non-admins from escalating their own role
        if "role" in serializer.validated_data and request.user.role != "ADMIN" and not request.user.is_superuser:
            return Response({"detail": "Only administrators can change roles."}, status=status.HTTP_403_FORBIDDEN)
        serializer.save()
        return Response(serializer.data)


class UserListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAdminOrHRManager]

    def get_queryset(self):
        if self.request.user.organization:
            return User.objects.filter(organization=self.request.user.organization).order_by("id")
        return User.objects.all().order_by("id")

    def get_serializer_class(self):
        if self.request.method == "POST":
            return RegisterUserSerializer
        return UserSerializer


class OrganizationSettingsView(APIView):
    permission_classes = [IsAdminOrHRManager]

    def get(self, request):
        org = request.user.organization or Organization.objects.first()
        if not org:
            return Response({}, status=status.HTTP_404_NOT_FOUND)
        return Response(OrganizationSerializer(org).data)

    def patch(self, request):
        org = request.user.organization or Organization.objects.first()
        serializer = OrganizationSerializer(org, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
