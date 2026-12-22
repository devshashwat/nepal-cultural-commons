"""Read-only catalogue. Explicit serializers form the public disclosure boundary."""

import csv
import hashlib
import json
from functools import wraps

from django.core.paginator import EmptyPage, Paginator
from django.db.models import Prefetch, Q
from django.http import HttpResponse, JsonResponse
from django.utils.cache import get_conditional_response

from .models import Claim, Entity, Media, Relationship, Revision, Source
from .retrieval import ModelUnavailable, retrieve
from .search import cited, search


def _error(reason, status):
    response = JsonResponse({"error": reason}, status=status)
    response["Cache-Control"] = "no-store"
    return response


def _json(data, **kwargs):
    return JsonResponse(data, json_dumps_params={"ensure_ascii": False}, **kwargs)


def endpoint(view):
    @wraps(view)
    def handle(request, *args, **kwargs):
        if request.method not in {"GET", "HEAD"}:
            out = _error("Only GET and HEAD are supported.", 405)
            out["Allow"] = "GET, HEAD"
            return out
        if any(len(v) > 240 for _, v in request.GET.items()):
            return _error("Each parameter is limited to 240 characters.", 400)
        if any(len(values) != 1 for _, values in request.GET.lists()):
            return _error("Use each parameter only once.", 400)
        if len(request.GET.get("q", "")) > 180:
            return _error("Search terms are limited to 180 characters.", 400)
        for year in ("from", "to"):
            if request.GET.get(year):
                try:
                    if not -9999 <= int(request.GET[year]) <= 9999:
                        raise ValueError
                except ValueError:
                    return _error("Invalid year.", 400)
        if (
            request.GET.get("from")
            and request.GET.get("to")
            and int(request.GET["from"]) > int(request.GET["to"])
        ):
            return _error(
                "The earliest year must precede or equal the latest year.", 400
            )
        response = view(request, *args, **kwargs)
        if response.status_code != 200:
            return response
        # Always recheck access. Never serve a cached record after restriction.
        if view.__name__ == "answer":
            response["Cache-Control"] = "no-store"
            return response
        response["Cache-Control"] = "public, no-cache, must-revalidate"
        tag = '"' + hashlib.sha256(response.content).hexdigest() + '"'
        response["ETag"] = tag
        return get_conditional_response(request, etag=tag, response=response)

    return handle


def _page(request, rows, serialize):
    try:
        size = int(request.GET.get("page_size", "20"))
        if not 1 <= size <= 100:
            raise ValueError
        paginator = Paginator(rows, size)
        page = paginator.page(int(request.GET.get("page", "1")))
    except (ValueError, EmptyPage):
        return _error(
            "Use an existing page (starting at 1) and page_size between 1 and 100.", 400
        )

    def link(number):
        params = request.GET.copy()
        params["page"] = number
        return request.path + "?" + params.urlencode()

    return _json(
        {
            "count": paginator.count,
            "page": page.number,
            "page_size": size,
            "next": link(page.next_page_number()) if page.has_next() else None,
            "previous": link(page.previous_page_number())
            if page.has_previous()
            else None,
            "results": [serialize(row) for row in page.object_list],
        }
    )


@endpoint
def index(request):
    return _json(
        {
            "schema": "/static/openapi.json",
            "endpoints": [
                "/api/" + resource + "/"
                for resource in (
                    "entities",
                    "search",
                    "places",
                    "media",
                    "relationships",
                    "revisions",
                    "sources",
                    "datasets",
                    "export",
                    "answer",
                )
            ],
        }
    )


def _fields(obj, names):
    return {key: getattr(obj, key) for key in names.split()}


FIELDS = "id name name_ne kind description description_ne description_url description_ne_url url license year period lat lon province district municipality community_credit tk_label verified_at updated_at"
FORMATS = {
    "json": "application/json",
    "jsonld": "application/ld+json",
    "csv": "text/csv; charset=utf-8",
    "geojson": "application/geo+json",
}


def _summary(item):
    return {
        **_fields(item, FIELDS),
        "source": item.source_id,
        "names": [_fields(name, "language value url") for name in item.names.all()],
        "path": item.get_absolute_url(),
    }


def _media(item):
    return {
        **_fields(
            item, "id title title_ne kind creator credit license license_url url"
        ),
        "entity": item.entity_id,
    }


def _evidence(row):
    result = {
        **_fields(
            row, "id predicate url scope uncertainty date verification recorded_at"
        ),
        "citations": [
            {
                "source": citation.source_id,
                "url": citation.url,
                "locator": citation.locator,
            }
            for citation in row.citations.all()
        ],
    }
    if isinstance(row, Claim):
        result.update(value=row.value, license=row.entity.license)
    else:
        result.update(
            subject=row.subject_id, target=row.target_id, license=row.subject.license
        )
    return result


def _claims():
    return (
        Claim.objects.public()
        .select_related("entity")
        .order_by("pk")
        .prefetch_related("citations")
    )


def _edges():
    return (
        Relationship.objects.public()
        .select_related("subject")
        .order_by("pk")
        .prefetch_related("citations")
    )


def _filtered(params):
    return cited(search(params)).prefetch_related("names")


@endpoint
def entities(request):
    return _page(request, _filtered(request.GET), _summary)


@endpoint
def places(request):
    rows = _filtered(request.GET).filter(lat__isnull=False, lon__isnull=False)
    return _page(request, rows, _summary)


@endpoint
def entity(request, pk):
    row = cited(Entity.objects.public()).filter(pk=pk).first()
    if row is None:
        return _error("Record not found.", 404)
    return _json(
        {
            **_summary(row),
            "claims": [_evidence(c) for c in _claims().filter(entity=row)],
            "relationships": [
                _evidence(r) for r in _edges().filter(Q(subject=row) | Q(target=row))
            ],
            "media": [_media(m) for m in Media.objects.public().filter(entity=row)],
        }
    )


@endpoint
def media(request):
    rows = Media.objects.public()
    if pk := request.GET.get("entity"):
        rows = rows.filter(entity_id=pk)
    if kind := request.GET.get("kind"):
        rows = rows.filter(kind=kind)
    return _page(request, rows, _media)


@endpoint
def relationships(request):
    rows = _edges()
    if pk := request.GET.get("entity"):
        rows = rows.filter(Q(subject_id=pk) | Q(target_id=pk))
    if predicate := request.GET.get("predicate"):
        rows = rows.filter(predicate=predicate)
    return _page(request, rows, _evidence)


@endpoint
def revisions(request):
    rows = Revision.objects.visible()
    if pk := request.GET.get("entity"):
        rows = rows.filter(entity_id=pk)
    return _page(
        request,
        rows,
        lambda row: {
            **_fields(row, "id summary url created_at"),
            "entity": row.entity_id,
        },
    )


@endpoint
def sources(request):
    return _page(
        request,
        Source.objects.order_by("pk"),
        lambda row: _fields(row, "id name url coverage license strategy"),
    )


def _open(rows):
    # A public page is not a redistribution grant. Fail closed on unfamiliar
    # licences and omit records under traditional knowledge protocols.
    return rows.filter(license="CC0-1.0", tk_label="").exclude(url="")


@endpoint
def datasets(request):
    eligible = _open(Entity.objects.public())
    return _json(
        {
            "license": "CC0-1.0",
            "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
            "scope": "Public reusable metadata only. Linked works and media retain separate rights.",
            "count": eligible.count(),
            "geocoded": eligible.filter(lat__isnull=False).count(),
            "downloads": {ext: f"/api/export/?format={ext}" for ext in FORMATS},
        }
    )


def _csv_cell(value):
    if isinstance(value, str) and value.lstrip().startswith(
        ("=", "+", "-", "@", "＝", "＋", "－", "＠")
    ):
        return "'" + value
    return value


def _csv(rows):
    result = HttpResponse(content_type=FORMATS["csv"])
    writer = csv.writer(result)
    keys = FIELDS.split() + ["source", "names"]
    writer.writerow(keys)
    for row in rows:
        row["names"] = json.dumps(row["names"], ensure_ascii=False)
        writer.writerow(_csv_cell(row[key]) for key in keys)
    return result


def _geojson(rows):
    return _json(
        {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "id": row["id"],
                    "geometry": {
                        "type": "Point",
                        "coordinates": [row.pop("lon"), row.pop("lat")],
                    },
                    "properties": row,
                }
                for row in rows
            ],
        },
        content_type=FORMATS["geojson"],
    )


def _tagged(en, ne):
    return [
        {"@value": value, "@language": lang}
        for lang, value in (("en", en), ("ne", ne))
        if value
    ]


def _jsonld(request, rows):
    def iri(pk):
        return request.build_absolute_uri(f"/entity/{pk}/")

    def statement(claim):
        return {
            "@type": "schema:Claim",
            "schema:name": claim["predicate"],
            **(
                {"schema:text": claim["value"]}
                if "value" in claim
                else {"schema:about": {"@id": iri(claim["target"])}}
            ),
            "dct:source": [
                {"@id": src}
                for src in [claim["url"], *(c["url"] for c in claim["citations"])]
                if src
            ],
            "dct:coverage": claim["scope"],
            "dct:date": claim["date"],
            "schema:creativeWorkStatus": claim["verification"],
            "schema:description": claim["uncertainty"],
        }

    return _json(
        {
            "@context": {
                "dct": "http://purl.org/dc/terms/",
                "schema": "https://schema.org/",
            },
            "@graph": [
                {
                    "@id": iri(row["id"]),
                    "dct:identifier": row["id"],
                    "dct:title": _tagged(row["name"], row["name_ne"]),
                    "dct:alternative": [
                        {"@value": name["value"], "@language": name["language"]}
                        for name in row["names"]
                    ],
                    "dct:type": row["kind"],
                    "dct:description": _tagged(
                        row["description"], row["description_ne"]
                    ),
                    "dct:source": {"@id": row["url"]},
                    "dct:license": {
                        "@id": "https://creativecommons.org/publicdomain/zero/1.0/"
                    },
                    "dct:contributor": row["community_credit"],
                    "dct:relation": [
                        {"@id": iri(r["target"])} for r in row["relationships"]
                    ],
                    "schema:subjectOf": [
                        statement(c) for c in row["claims"] + row["relationships"]
                    ],
                }
                for row in rows
            ],
        },
        content_type=FORMATS["jsonld"],
    )


@endpoint
def export(request):
    fmt = request.GET.get("format", "json")
    if fmt not in FORMATS:
        return _error("Use csv, json, jsonld or geojson.", 400)
    items = _open(_filtered(request.GET))
    if fmt == "geojson":
        items = items.filter(lat__isnull=False)
    if fmt in ("json", "jsonld"):
        # Bind both ends to the exported slice. A filtered snapshot can be
        # opened independently without dangling or withheld targets.
        ids = items.order_by().values("pk")
        items = items.prefetch_related(
            Prefetch(
                "claims", queryset=_claims().exclude(url=""), to_attr="open_claims"
            ),
            Prefetch(
                "outgoing",
                queryset=_edges().exclude(url="").filter(target__in=ids),
                to_attr="open_links",
            ),
        )
        rows = [
            {
                **_summary(item),
                "claims": [_evidence(c) for c in item.open_claims],
                "relationships": [_evidence(r) for r in item.open_links],
            }
            for item in items
        ]
        response = (
            _jsonld(request, rows)
            if fmt == "jsonld"
            else _json({"license": "CC0-1.0", "results": rows})
        )
    else:
        rows = [_summary(item) for item in items]
        response = _geojson(rows) if fmt == "geojson" else _csv(rows)
    response["Content-Disposition"] = (
        f'attachment; filename="nepal-cultural-commons.{fmt}"'
    )
    return response


@endpoint
def answer(request):
    question = request.GET.get("q", "").strip()
    if not question:
        return _error("Provide a public search term with q.", 400)
    params = request.GET.copy()
    if params.get("semantic", "0") not in {"0", "1"}:
        return _error("Use semantic=0 or semantic=1.", 400)
    semantic = params.get("semantic") == "1"
    if semantic:
        params.pop("q")
    rows = cited(_open(search(params))).exclude(description="").exclude(name="")
    mode = "keyword"
    if semantic:
        candidates = list(rows[:257])
        if len(candidates) > 256:
            return _error(
                "Narrow the scope to 256 or fewer records for local inference.", 400
            )
        try:
            selected, mode = retrieve(
                question,
                [
                    f"{item.name} {item.name_ne} — {item.description[:512]}"
                    for item in candidates
                ],
            )
        except ModelUnavailable:
            return _error(
                "Local model unavailable. Omit semantic=1 for keyword retrieval.", 503
            )
        # A steward can withdraw or change a candidate during inference.
        # Recheck visibility and text before returning any passage.
        current = rows.in_bulk([candidates[i].pk for i in selected])
        evidence = [
            item
            for i in selected
            if (item := current.get(candidates[i].pk)) is not None
            and item.updated_at == candidates[i].updated_at
        ]
    else:
        evidence = list(rows[:5])
    passages = [
        {
            **_fields(item, "id name name_ne description license"),
            "url": item.description_url,
            "path": item.get_absolute_url(),
        }
        for item in evidence
    ]
    uncertain = [
        _evidence(c) | {"entity": c.entity_id}
        for c in _claims()
        .filter(entity__in=evidence)
        .exclude(uncertainty="")
        .exclude(url="")[:20]
    ]
    if evidence and len(uncertain) < 20:
        eligible = _open(Entity.objects.public())
        qualified_links = (
            _edges()
            .filter(
                Q(subject__in=evidence) | Q(target__in=evidence),
                subject__in=eligible,
                target__in=eligible,
            )
            .exclude(uncertainty="")
            .exclude(url="")
        )
        uncertain.extend(
            _evidence(edge) for edge in qualified_links[: 20 - len(uncertain)]
        )
    if passages:
        status = "uncertain" if uncertain else "excerpts"
        lines = (
            [
                "Some evidence has qualifications. Check scope and uncertainty before drawing conclusions."
            ]
            if uncertain
            else []
        )
        lines.extend(
            f"{p['name']} — {p['description']} [{i}]" for i, p in enumerate(passages, 1)
        )
        message = "\n".join(lines)
    else:
        status = "insufficient"
        message = "Insufficient public evidence to answer this question."
    return _json(
        {
            "mode": mode,
            "status": status,
            "answer": message,
            "evidence": passages,
            "qualifications": uncertain,
        }
    )
