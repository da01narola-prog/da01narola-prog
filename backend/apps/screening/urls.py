from django.urls import path
from .views import ScreeningStatusView

urlpatterns = [
    path("status/", ScreeningStatusView.as_view(), name="screening-status"),
]
