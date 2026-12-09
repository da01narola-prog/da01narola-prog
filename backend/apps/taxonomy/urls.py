from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import IndustryEmployerViewSet, ScoringConfigViewSet, SkillTaxonomyViewSet

router = DefaultRouter()
router.register("skills", SkillTaxonomyViewSet, basename="skill-taxonomy")
router.register("employers", IndustryEmployerViewSet, basename="industry-employer")
router.register("scoring-config", ScoringConfigViewSet, basename="scoring-config")

urlpatterns = [
    path("", include(router.urls)),
]
