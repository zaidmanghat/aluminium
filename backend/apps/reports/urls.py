from django.urls import path
from .views import DashboardView, ReportCentreView

urlpatterns = [
    path('dashboard/', DashboardView.as_view(), name='dashboard'),
    path('<str:report_type>/', ReportCentreView.as_view(), name='report-centre'),
]
