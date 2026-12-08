from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.db import connection
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView


def health_check(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        db_status = 'connected'
    except Exception as exc:
        return JsonResponse({'status': 'error', 'database': str(exc)}, status=500)
    return JsonResponse({'status': 'ok', 'service': 'AluWorks Manager API', 'database': db_status})


urlpatterns = [
    path('', health_check, name='root-health'),
    path('api/v1/health/', health_check, name='api-health'),
    path('admin/', admin.site.urls),
    path('api/v1/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/v1/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/v1/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
    path('api/v1/auth/', include('apps.accounts_auth.urls')),
    path('api/v1/settings/', include('apps.settings_app.urls')),
    path('api/v1/audit-logs/', include('apps.audit.urls')),
    path('api/v1/accounts/', include('apps.cash_accounts.urls')),
    path('api/v1/clients/', include('apps.clients.urls')),
    path('api/v1/vendors/', include('apps.vendors.urls')),
    path('api/v1/inventory/', include('apps.inventory.urls')),
    path('api/v1/purchases/', include('apps.purchases.urls')),
    path('api/v1/', include('apps.projects.urls')),
    path('api/v1/challans/', include('apps.challans.urls')),
    path('api/v1/invoices/', include('apps.invoices.urls')),
    path('api/v1/finance/', include('apps.finance.urls')),
    path('api/v1/payments/', include('apps.payments.urls')),
    path('api/v1/workers/', include('apps.workers.urls')),
    path('api/v1/reports/', include('apps.reports.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
