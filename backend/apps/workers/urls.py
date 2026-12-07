from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import AttendanceViewSet, SalarySheetViewSet, WorkerAdvanceViewSet, WorkerViewSet

router = DefaultRouter()
router.register(r'attendance', AttendanceViewSet, basename='worker-attendance')
router.register(r'advances', WorkerAdvanceViewSet, basename='worker-advances')
router.register(r'salaries', SalarySheetViewSet, basename='worker-salaries')
router.register(r'', WorkerViewSet, basename='workers')

urlpatterns = [path('', include(router.urls))]
