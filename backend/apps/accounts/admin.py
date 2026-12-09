from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import Organization, User


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "industry_focus", "data_retention_days", "created_at"]


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    fieldsets = BaseUserAdmin.fieldsets + (
        ("HR Platform", {"fields": ("organization", "role", "phone", "department", "receive_whatsapp_alerts")}),
    )
    list_display = ["username", "email", "role", "organization", "is_active"]
