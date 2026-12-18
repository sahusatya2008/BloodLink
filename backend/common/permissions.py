"""Reusable DRF permission classes implementing capability-based access."""
from rest_framework.permissions import BasePermission


class IsOwner(BasePermission):
    """Object-level: the requesting user owns the object."""

    message = "You do not own this resource."

    def has_object_permission(self, request, view, obj):
        owner = getattr(obj, "user", None) or getattr(obj, "owner", None)
        return owner is not None and owner.pk == request.user.pk


class HasRole(BasePermission):
    """Requires any of the roles listed by the view (`required_roles`)."""

    message = "Your account does not have the required role."

    def has_permission(self, request, view):
        roles = getattr(view, "required_roles", None)
        if not roles:
            return True
        user_roles = set(request.user.roles.values_list("code", flat=True))
        return bool(user_roles.intersection(set(roles)))
