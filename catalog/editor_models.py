"""Private deliberations. Public revisions are written only after authorisation."""

from typing import ClassVar
from uuid import uuid4

from django.conf import settings
from django.db import models
from django.db.models import F, Q


class Proposal(models.Model):
    class Action(models.TextChoices):
        CREATE = "create", "New record"
        EDIT = "edit", "Description"
        CLAIM = "claim", "Sourced statement"
        TRANSLATE = "translate", "Name translation"
        RELATE = "relate", "Relationship"
        MEDIA = "media", "Photograph"
        REPORT = "report", "Report an inaccuracy"
        RESTRICT = "restrict", "Request restriction"
        REMOVE = "remove", "Request removal"

    class Status(models.TextChoices):
        PENDING = "pending", "Awaiting review"
        APPROVED = "approved", "Approved"
        DECLINED = "declined", "Declined"
        WITHDRAWN = "withdrawn", "Withdrawn"

    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    action = models.CharField(max_length=12, choices=Action.choices)
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    entity = models.ForeignKey(
        "Entity", on_delete=models.PROTECT, null=True, related_name="proposals"
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="submissions",
    )
    payload = models.JSONField()
    base_version = models.CharField(max_length=64, blank=True)
    consent_version = models.CharField(max_length=24, blank=True)
    original = models.FileField(blank=True, upload_to="originals/")
    derivative = models.FileField(blank=True, upload_to="derivatives/")
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="decisions",
    )

    class Meta:
        ordering: ClassVar = ["-created_at"]
        constraints: ClassVar = [
            models.CheckConstraint(
                condition=~Q(author=F("decided_by")), name="no_self_review"
            ),
            models.CheckConstraint(
                condition=(
                    Q(status="pending", decided_at=None)
                    | Q(
                        status__in=["approved", "declined", "withdrawn"],
                        decided_at__isnull=False,
                    )
                ),
                name="valid_decision_time",
            ),
        ]


class EditorialEvent(models.Model):
    """Private audit trail and discussion. Never included in public history."""

    proposal = models.ForeignKey(
        Proposal, on_delete=models.PROTECT, related_name="events"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True
    )
    event = models.CharField(max_length=24)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering: ClassVar = ["created_at", "id"]
