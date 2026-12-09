from rest_framework import serializers
from .models import IndustryEmployer, ScoringConfig, SkillTaxonomy


class SkillTaxonomySerializer(serializers.ModelSerializer):
    class Meta:
        model = SkillTaxonomy
        fields = [
            "id",
            "name",
            "normalized_name",
            "category",
            "sub_category",
            "aliases",
            "weight",
            "is_certification",
            "is_active",
            "description",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "normalized_name", "created_at", "updated_at"]


class IndustryEmployerSerializer(serializers.ModelSerializer):
    class Meta:
        model = IndustryEmployer
        fields = ["id", "name", "normalized_name", "industry", "aliases", "is_active"]
        read_only_fields = ["id", "normalized_name"]


class ScoringConfigSerializer(serializers.ModelSerializer):
    total_weight = serializers.SerializerMethodField()

    class Meta:
        model = ScoringConfig
        fields = [
            "id",
            "name",
            "experience_weight",
            "skills_weight",
            "responsibilities_weight",
            "certifications_weight",
            "achievements_weight",
            "openai_model",
            "min_shortlist_score",
            "is_active",
            "total_weight",
            "updated_at",
        ]

    def get_total_weight(self, obj):
        return obj.total_weight()

    def validate(self, attrs):
        exp = attrs.get("experience_weight", getattr(self.instance, "experience_weight", 40))
        sk = attrs.get("skills_weight", getattr(self.instance, "skills_weight", 25))
        resp = attrs.get("responsibilities_weight", getattr(self.instance, "responsibilities_weight", 20))
        cert = attrs.get("certifications_weight", getattr(self.instance, "certifications_weight", 10))
        ach = attrs.get("achievements_weight", getattr(self.instance, "achievements_weight", 5))
        if exp + sk + resp + cert + ach != 100:
            raise serializers.ValidationError("Scoring weights must sum to exactly 100 points.")
        return attrs
