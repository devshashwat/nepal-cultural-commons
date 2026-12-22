"""One public selection for HTML, downloads and programmatic clients."""

import unicodedata

from django.db import connection
from django.db.models import Case, Q, Value, When

from .models import Claim, Entity, Name


def search(params):
    records = Entity.objects.public()
    for field in ("kind", "source", "district", "province", "municipality"):
        value = params.get(field)
        if value:
            records = records.filter(**{field: value})
    for key, op in [("from", "gte"), ("to", "lte")]:
        if params.get(key):
            try:
                year = int(params[key])
                if not -100000 <= year <= 100000:
                    return records.none()
            except (ValueError, TypeError):
                return records.none()
            records = records.filter(**{"year__" + op: year})
    term = unicodedata.normalize("NFC", params.get("q", "").strip())[:180]
    if not term:
        return records
    match = Q()
    for word in term.split()[:10]:
        alias = Name.objects.filter(value__icontains=word).values("entity_id")
        facts = Claim.objects.public().filter(value__icontains=word).values("entity_id")
        match &= (
            Q(name__icontains=word)
            | Q(name_ne__icontains=word)
            | Q(description__icontains=word)
            | Q(description_ne__icontains=word)
            | Q(pk__iexact=word)
            | Q(pk__in=alias)
            | Q(pk__in=facts)
        )
    order = ["priority"]
    if connection.vendor == "postgresql":
        from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVector

        vector = SearchVector(
            "name", "name_ne", "description", "description_ne", config="simple"
        )
        query = SearchQuery(term, config="simple")
        records = records.annotate(doc=vector, rank=SearchRank(vector, query))
        match |= Q(doc=query)
        if len(term) > 3:
            match |= Q(name__trigram_similar=term) | Q(name_ne__trigram_similar=term)
        order.append("-rank")
    priority = Case(
        When(Q(name__iexact=term) | Q(name_ne__iexact=term), then=Value(0)),
        When(Q(name__icontains=term) | Q(name_ne__icontains=term), then=Value(1)),
        default=Value(2),
    )
    return (
        records.filter(match).annotate(priority=priority).order_by(*order, "name", "id")
    )


def cited(rows):
    from django.db.models import F, OuterRef, Subquery
    from django.db.models.functions import Coalesce

    # An approved edit may cite another source. Keep the primary catalogue URL
    # separate from the evidence for each currently displayed description.
    def reference(language, field):
        matching = (
            Claim.objects.public()
            .filter(
                entity_id=OuterRef("pk"),
                predicate=f"Description ({language})",
                value=OuterRef(field),
                verification="editor-reviewed",
            )
            .exclude(url="")
            .order_by("-recorded_at", "-pk")
        )
        return Coalesce(Subquery(matching.values("url")[:1]), F("url"))

    return rows.annotate(
        description_url=reference("en", "description"),
        description_ne_url=reference("ne", "description_ne"),
    )
