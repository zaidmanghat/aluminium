from rest_framework.permissions import BasePermission, SAFE_METHODS

ROLE_ADMIN = 'ADMIN'
ROLE_ACCOUNTANT = 'ACCOUNTANT'
ROLE_STORE_MANAGER = 'STORE_MANAGER'
ROLE_STAFF = 'STAFF'

# Module -> allowed roles mapping
MODULE_ROLE_PERMISSIONS = {
    'dashboard': {ROLE_ADMIN, ROLE_ACCOUNTANT, ROLE_STORE_MANAGER, ROLE_STAFF},
    'clients': {ROLE_ADMIN, ROLE_ACCOUNTANT, ROLE_STAFF},
    'vendors': {ROLE_ADMIN, ROLE_ACCOUNTANT, ROLE_STORE_MANAGER},
    'inventory': {ROLE_ADMIN, ROLE_STORE_MANAGER, ROLE_ACCOUNTANT},
    'purchases': {ROLE_ADMIN, ROLE_STORE_MANAGER, ROLE_ACCOUNTANT},
    'projects': {ROLE_ADMIN, ROLE_STORE_MANAGER, ROLE_ACCOUNTANT, ROLE_STAFF},
    'quotations': {ROLE_ADMIN, ROLE_ACCOUNTANT, ROLE_STAFF},
    'challans': {ROLE_ADMIN, ROLE_STORE_MANAGER, ROLE_STAFF},
    'invoices': {ROLE_ADMIN, ROLE_ACCOUNTANT},
    'payments': {ROLE_ADMIN, ROLE_ACCOUNTANT},
    'ledgers': {ROLE_ADMIN, ROLE_ACCOUNTANT},
    'income': {ROLE_ADMIN, ROLE_ACCOUNTANT},
    'expenses': {ROLE_ADMIN, ROLE_ACCOUNTANT},
    'accounts': {ROLE_ADMIN, ROLE_ACCOUNTANT},
    'workers': {ROLE_ADMIN, ROLE_ACCOUNTANT},
    'reports': {ROLE_ADMIN, ROLE_ACCOUNTANT},
    'settings': {ROLE_ADMIN},
    'users': {ROLE_ADMIN},
    'audit': {ROLE_ADMIN},
}


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.is_superuser or request.user.role == ROLE_ADMIN)
        )


class RoleModulePermission(BasePermission):
    """
    Enforces role-based module access on views that define `module_name`.
    STAFF users can also be granted per-module permissions via `user.custom_permissions`.
    """

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False
        if user.is_superuser or user.role == ROLE_ADMIN:
            return True

        module = getattr(view, 'module_name', None)
        if not module:
            return True

        allowed_roles = MODULE_ROLE_PERMISSIONS.get(module, {ROLE_ADMIN})
        if user.role in allowed_roles:
            # For STAFF, enforce read/write check from custom_permissions if present
            if user.role == ROLE_STAFF:
                perms = user.custom_permissions or {}
                if module in perms:
                    mod_perm = perms[module]
                    if request.method in SAFE_METHODS:
                        return bool(mod_perm.get('view', True))
                    return bool(mod_perm.get('write', False))
                # Default for staff on allowed modules: read-only unless explicitly allowed
                return request.method in SAFE_METHODS
            return True

        # Check explicit custom_permissions override for STAFF
        if user.role == ROLE_STAFF:
            perms = user.custom_permissions or {}
            if module in perms:
                mod_perm = perms[module]
                if request.method in SAFE_METHODS:
                    return bool(mod_perm.get('view', False))
                return bool(mod_perm.get('write', False))

        return False


def has_role_permission(module_name):
    class _ModulePerm(RoleModulePermission):
        def has_permission(self, request, view):
            view.module_name = module_name
            return super().has_permission(request, view)
    return _ModulePerm
