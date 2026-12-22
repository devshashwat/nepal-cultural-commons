"""Public selection is always explicit. Pending submissions live outside the catalogue."""

from django.conf import settings
from django.contrib.auth.models import User
from django.db import models
from django.db.models import Q
from django.utils import timezone

KINDS = {
    "place": ("Places", "स्थानहरू"),
    "heritage": ("Built heritage", "स्थापत्य सम्पदा"),
    "community": ("Communities", "समुदायहरू"),
    "language": ("Languages & scripts", "भाषा र लिपि"),
    "music": ("Music & instruments", "सङ्गीत र वाद्ययन्त्र"),
    "festival": ("Festivals & rituals", "पर्व र अनुष्ठान"),
    "practice": ("Practices", "परम्परा"),
    "object": ("Material culture", "भौतिक संस्कृति"),
    "person": ("People", "व्यक्तित्व"),
    "event": ("History", "इतिहास"),
    "institution": ("Institutions", "संस्थाहरू"),
    "publication": ("Publications", "प्रकाशन"),
    "archive": ("Archives", "अभिलेख"),
}
ACCESS = [(x, x) for x in ("public", "restricted", "private")]
USER = settings.AUTH_USER_MODEL


class Source(models.Model):
    id = models.SlugField(primary_key=True, max_length=90)
    name = models.CharField(max_length=300)
    url = models.URLField(max_length=1000)
    coverage = models.TextField(blank=True)
    license = models.TextField()
    strategy = models.TextField(blank=True)
    details = models.JSONField(default=dict)

    def __str__(self):
        return self.name


class EntityQuerySet(models.QuerySet):
    def public(self):
        return self.filter(access="public", status="published")


class Entity(models.Model):
    id = models.SlugField(primary_key=True, max_length=90)
    name = models.CharField(max_length=300)
    name_ne = models.CharField(max_length=300, blank=True)
    kind = models.CharField(max_length=60, db_index=True)
    description = models.TextField(blank=True)
    description_ne = models.TextField(blank=True)
    source = models.ForeignKey(Source, on_delete=models.PROTECT)
    url = models.URLField(max_length=1000)
    license = models.CharField(max_length=180, default="CC0-1.0")
    year = models.IntegerField(null=True, blank=True)
    period = models.CharField(max_length=180, blank=True)
    lat = models.FloatField(null=True, blank=True)
    lon = models.FloatField(null=True, blank=True)
    province = models.CharField(max_length=100, blank=True)
    district = models.CharField(max_length=100, blank=True)
    municipality = models.CharField(max_length=100, blank=True)
    access = models.CharField(max_length=16, choices=ACCESS, default="public")
    status = models.CharField(max_length=20, default="published")
    community_credit = models.TextField(blank=True)
    tk_label = models.URLField(max_length=500, blank=True)
    contributor = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True
    )
    stewards: "models.ManyToManyField[User, models.Model]" = models.ManyToManyField(
        USER, blank=True, related_name="stewarded"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    objects = EntityQuerySet.as_manager()

    class Meta:
        ordering = ["name", "id"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(lat=None, lon=None)
                    | Q(
                        lat__isnull=False,
                        lon__isnull=False,
                        lat__range=(-90, 90),
                        lon__range=(-180, 180),
                    )
                ),
                name="coordinate_pair",
            )
        ]

    def __str__(self):
        return self.name

    def get_absolute_url(self):
        return f"/entity/{self.pk}/"


class Name(models.Model):
    entity = models.ForeignKey(Entity, on_delete=models.CASCADE, related_name="names")
    language = models.CharField(max_length=35, default="und")
    value = models.CharField(max_length=400)
    url = models.URLField(max_length=1000, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["entity", "language", "value"], name="unique_name"
            )
        ]
        ordering = ["language", "value"]


class Evidence(models.Model):
    predicate = models.CharField(max_length=240)
    url = models.URLField(max_length=1000)
    scope = models.TextField(blank=True)
    uncertainty = models.TextField(blank=True)
    date = models.CharField(max_length=120, blank=True)
    verification = models.CharField(max_length=60, default="source-checked")
    access = models.CharField(max_length=16, choices=ACCESS, default="public")
    recorded_at = models.DateTimeField(default=timezone.now)

    class Meta:
        abstract = True


class AttachedQuerySet(models.QuerySet):
    def public(self):
        return self.filter(access="public", entity__in=Entity.objects.public())


class Claim(Evidence):
    entity = models.ForeignKey(Entity, on_delete=models.CASCADE, related_name="claims")
    value = models.TextField()
    objects = AttachedQuerySet.as_manager()


class RelationshipQuerySet(models.QuerySet):
    def public(self):
        public = Entity.objects.public()
        return self.filter(access="public", subject__in=public, target__in=public)


class Relationship(Evidence):
    subject = models.ForeignKey(
        Entity, on_delete=models.CASCADE, related_name="outgoing"
    )
    target = models.ForeignKey(
        Entity, on_delete=models.CASCADE, related_name="incoming"
    )
    objects = RelationshipQuerySet.as_manager()


class Citation(models.Model):
    claim = models.ForeignKey(
        Claim, null=True, on_delete=models.CASCADE, related_name="citations"
    )
    relationship = models.ForeignKey(
        Relationship, null=True, on_delete=models.CASCADE, related_name="citations"
    )
    source = models.ForeignKey(Source, null=True, on_delete=models.PROTECT)
    url = models.URLField(max_length=1000)
    locator = models.TextField(blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(claim=None, relationship__isnull=False)
                | Q(claim__isnull=False, relationship=None),
                name="citation_one_subject",
            )
        ]


class MediaQuerySet(models.QuerySet):
    def public(self):
        return self.filter(
            Q(entity=None) | Q(entity__in=Entity.objects.public()), access="public"
        )


class Media(models.Model):
    id = models.SlugField(primary_key=True, max_length=90)
    entity = models.ForeignKey(
        Entity, on_delete=models.CASCADE, null=True, related_name="media"
    )
    title = models.CharField(max_length=500)
    title_ne = models.CharField(max_length=500, blank=True)
    kind = models.CharField(max_length=20, default="image")
    creator = models.CharField(max_length=500)
    credit = models.TextField()
    license = models.CharField(max_length=180)
    license_url = models.URLField(max_length=1000)
    url = models.URLField(max_length=1000)
    file = models.CharField(max_length=1000, blank=True)
    access = models.CharField(max_length=16, choices=ACCESS, default="public")
    objects = MediaQuerySet.as_manager()

    class Meta:
        ordering = ["title", "id"]


class RevisionQuerySet(models.QuerySet):
    def visible(self):
        return self.filter(public=True, entity__in=Entity.objects.public())


class Revision(models.Model):
    entity = models.ForeignKey(
        Entity, on_delete=models.CASCADE, related_name="revisions"
    )
    contributor = models.ForeignKey(USER, on_delete=models.SET_NULL, null=True)
    summary = models.TextField()
    public = models.BooleanField(default=True)
    url = models.URLField(max_length=1000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    objects = RevisionQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "-id"]


class ImportBatch(models.Model):
    digest = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    counts = models.JSONField()


from .editor_models import EditorialEvent, Proposal  # noqa: E402,F401
