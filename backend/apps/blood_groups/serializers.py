from rest_framework import serializers

from .models import BloodGroup


class BloodGroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = BloodGroup
        fields = ["id", "code", "abo", "rh_factor", "display_name"]
