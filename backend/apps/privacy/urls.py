from django.urls import path

from .views import ConsentView, DataExportView, PrivacyView

urlpatterns = [
    path("", PrivacyView.as_view(), name="privacy-preferences"),
    path("consents/", ConsentView.as_view(), name="consents"),
    path("data-export/", DataExportView.as_view(), name="data-export"),
]
