from rest_framework import permissions


class IsHRAdmin(permissions.BasePermission):
    """Only HR accounts that an admin has approved."""

    message = 'This needs an approved HR account.'

    def has_permission(self, request, view):
        return getattr(request.user, 'role', None) == 'hr' and request.user.is_hr_approved
