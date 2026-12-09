from django.contrib import admin
from .models import IndustryEmployer, ScoringConfig, SkillTaxonomy


@admin.register(SkillTaxonomy)
class SkillTaxonomyAdmin(admin.ModelAdmin):
    list_display = ["name", "category", "sub_category", "weight", "is_certification", "is_active"]
    list_filter = ["category", "is_active", "is_certification"]
    search_fields = ["name"]


@admin.register(IndustryEmployer)
class IndustryEmployerAdmin(admin.ModelAdmin):
    list_display = ["name", "industry", "is_active"]
    list_filter = ["industry", "is_active"]


@admin.register(ScoringConfig)
class ScoringConfigAdmin(admin.ModelAdmin):
    list_display = ["name", "experience_weight", "skills_weight", "responsibilities_weight", "certifications_weight", "achievements_weight", "openai_model", "is_active"]
