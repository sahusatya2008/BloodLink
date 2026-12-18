from django.urls import path

from .views import RecipientPreferenceView

urlpatterns = [path("preferences/", RecipientPreferenceView.as_view(), name="recipient-preferences")]
