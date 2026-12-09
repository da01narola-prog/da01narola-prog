from rest_framework import permissions


class IsAdminOrHRManager(permissions.BasePermission):
    """Allows write/config access only to ADMIN and HR_MANAGER roles."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        return request.user.role in ("ADMIN", "HR_MANAGER")


class IsRecruiterOrAbove(permissions.BasePermission):
    """Allows recruiters, HR managers, and admins to mutate candidate records; viewers are read-only."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        if request.user.is_superuser:
            return True
        return request.user.role in ("ADMIN", "HR_MANAGER", "RECRUITER")
