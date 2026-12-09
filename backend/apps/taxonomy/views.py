from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.accounts.permissions import IsAdminOrHRManager
from .models import IndustryEmployer, ScoringConfig, SkillTaxonomy
from .serializers import (
    IndustryEmployerSerializer,
    ScoringConfigSerializer,
    SkillTaxonomySerializer,
)


class SkillTaxonomyViewSet(viewsets.ModelViewSet):
    queryset = SkillTaxonomy.objects.all()
    serializer_class = SkillTaxonomySerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ["category", "is_active", "is_certification"]
    search_fields = ["name", "sub_category", "description"]
    ordering_fields = ["name", "category", "weight", "updated_at"]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [IsAdminOrHRManager()]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class IndustryEmployerViewSet(viewsets.ModelViewSet):
    queryset = IndustryEmployer.objects.all()
    serializer_class = IndustryEmployerSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["industry", "is_active"]
    search_fields = ["name"]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [IsAdminOrHRManager()]


class ScoringConfigViewSet(viewsets.ModelViewSet):
    queryset = ScoringConfig.objects.all()
    serializer_class = ScoringConfigSerializer

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [IsAdminOrHRManager()]

    @action(detail=False, methods=["get"])
    def active(self, request):
        cfg = ScoringConfig.objects.filter(is_active=True).first()
        if not cfg:
            cfg = ScoringConfig.objects.create()
        return Response(self.get_serializer(cfg).data)
