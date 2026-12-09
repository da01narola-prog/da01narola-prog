from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Organization

User = get_user_model()


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = ["id", "name", "slug", "industry_focus", "data_retention_days", "created_at"]


class UserSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source="organization.name", read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "phone",
            "department",
            "receive_whatsapp_alerts",
            "organization",
            "organization_name",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class RegisterUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["username", "email", "password", "first_name", "last_name", "role", "phone", "department"]

    def create(self, validated_data):
        password = validated_data.pop("password")
        org = Organization.objects.first()
        user = User(**validated_data, organization=org)
        user.set_password(password)
        user.save()
        return user
