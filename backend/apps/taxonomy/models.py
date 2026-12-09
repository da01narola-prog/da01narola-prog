from django.conf import settings
from django.db import models


class SkillTaxonomy(models.Model):
    class Category(models.TextChoices):
        DIAMOND = "DIAMOND", "Diamond Industry"
        JEWELLERY = "JEWELLERY", "Jewellery Industry"
        BOTH = "BOTH", "Both Industries"
        GENERAL = "GENERAL", "Transferable / General"

    name = models.CharField(max_length=120, unique=True)
    normalized_name = models.CharField(max_length=120, db_index=True)
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.DIAMOND)
    sub_category = models.CharField(max_length=80, blank=True, default="Technical")
    aliases = models.JSONField(default=list, blank=True)
    weight = models.FloatField(default=1.0, help_text="Relative relevance multiplier (0.5 - 3.0)")
    is_certification = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    description = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category", "name"]
        verbose_name_plural = "Skill Taxonomies"

    def save(self, *args, **kwargs):
        self.normalized_name = self.name.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.name} ({self.category})"


class IndustryEmployer(models.Model):
    class Industry(models.TextChoices):
        DIAMOND = "DIAMOND", "Diamond"
        JEWELLERY = "JEWELLERY", "Jewellery"
        BOTH = "BOTH", "Both Diamond & Jewellery"

    name = models.CharField(max_length=200, unique=True)
    normalized_name = models.CharField(max_length=200, db_index=True)
    industry = models.CharField(max_length=20, choices=Industry.choices, default=Industry.DIAMOND)
    aliases = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def save(self, *args, **kwargs):
        self.normalized_name = self.name.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.name} [{self.industry}]"


class ScoringConfig(models.Model):
    name = models.CharField(max_length=120, default="Default Diamond & Jewellery Scoring")
    experience_weight = models.PositiveIntegerField(default=40)
    skills_weight = models.PositiveIntegerField(default=25)
    responsibilities_weight = models.PositiveIntegerField(default=20)
    certifications_weight = models.PositiveIntegerField(default=10)
    achievements_weight = models.PositiveIntegerField(default=5)
    openai_model = models.CharField(max_length=80, default="gpt-4o-mini")
    min_shortlist_score = models.PositiveIntegerField(default=70)
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_active", "-updated_at"]

    def total_weight(self) -> int:
        return (
            self.experience_weight
            + self.skills_weight
            + self.responsibilities_weight
            + self.certifications_weight
            + self.achievements_weight
        )

    def __str__(self) -> str:
        return f"{self.name} (Total={self.total_weight()})"
