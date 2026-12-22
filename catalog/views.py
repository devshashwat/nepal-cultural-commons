import json

from django.conf import settings
from django.core.paginator import Paginator
from django.db.models import Count, Prefetch, Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_GET, require_POST

from .i18n import tr
from .models import KINDS, Claim, Entity, Media, Relationship, Revision, Source
from .search import cited, search

ART = {
    "festival": ("tihar", "calendar-days"),
    "music": ("sarangi", "music"),
    "heritage": ("bhaktapur", "landmark"),
    "language": ("ranjana", "languages"),
    "object": ("yomari", "shapes"),
    "place": ("pokhara", "map-pin"),
    "community": ("", "users"),
    "event": ("", "history"),
    "archive": ("", "archive"),
    "institution": ("", "library"),
    "practice": ("", "layers"),
}


def themes(request):
    numbers = {
        row["kind"]: row["n"]
        for row in Entity.objects.public().values("kind").annotate(n=Count("pk"))
    }
    photos = (
        Media.objects.public()
        .filter(pk__in=[item[0] for item in ART.values()])
        .in_bulk()
    )
    result = []
    for key in dict.fromkeys([*ART, *numbers]):
        if numbers.get(key):
            photo, ic = ART.get(key, ("", "book-open"))
            result.append(
                dict(
                    kind=key,
                    count=numbers[key],
                    icon=ic,
                    photo=photos.get(photo),
                    label=tr(request, *KINDS.get(key, (key, key))),
                )
            )
    return result


def home(request):
    photos = (
        Media.objects.public()
        .filter(pk__in=["stupa", "pokhara", "patan-night", "bhaktapur", "madal"])
        .in_bulk()
    )
    slides = [
        (photos[k], tr(request, photos[k].title, photos[k].title_ne))
        for k in ("stupa", "pokhara", "patan-night", "bhaktapur")
        if k in photos
    ]
    suggestions = (
        Entity.objects.public()
        .filter(pk__in=["Q301339", "Q33979", "Q6726202"])
        .order_by("name")
    )
    return render(
        request,
        "home.html",
        dict(
            slides=slides,
            suggestions=suggestions,
            themes=themes(request)[:5],
            art=photos.get("madal"),
        ),
    )


@require_POST
def language(request):
    path = request.POST.get("next", "/")
    response = redirect(
        path
        if path.startswith("/")
        and url_has_allowed_host_and_scheme(path, allowed_hosts=set())
        else "/"
    )
    response.set_cookie(
        "interface",
        "en" if request.ne else "ne",
        max_age=31536000,
        samesite="Lax",
        httponly=True,
        secure=settings.SESSION_COOKIE_SECURE,
    )
    return response


@require_GET
def image(request, filename):
    if not filename.endswith((".webp", ".ogg")):
        raise Http404
    get_object_or_404(
        Media.objects.public(),
        file="/media/" + filename,
        kind="audio" if filename.endswith(".ogg") else "image",
    )
    file = settings.BASE_DIR / "data" / "media" / filename
    if not file.is_file():
        raise Http404
    return FileResponse(
        file.open("rb"),
        content_type="audio/ogg" if filename.endswith(".ogg") else "image/webp",
    )


def paginate(request, records, limit=15):
    params = request.GET.copy()
    page = Paginator(records, limit).get_page(params.get("page"))
    params.pop("page", None)
    return {"page": page, "params": params.urlencode()}


def with_images(records):
    return records.prefetch_related(
        Prefetch(
            "media",
            queryset=Media.objects.public().filter(kind="image"),
            to_attr="pictures",
        )
    )


def listing(request, kind=None):
    params = request.GET.copy()
    if kind:
        if not any(t["kind"] == kind for t in themes(request)):
            raise Http404
        params["kind"] = kind
    records = search(params)
    active = Entity.objects.public()
    provinces = (
        active.exclude(province="")
        .order_by("province")
        .values_list("province", flat=True)
        .distinct()
    )
    sources = Source.objects.filter(pk__in=active.values("source_id")).order_by("name")
    return render(
        request,
        "search.html",
        dict(
            **paginate(request, with_images(records)),
            categories=themes(request),
            section=kind,
            filters=params,
            provinces=provinces,
            sources=sources,
        ),
    )


def entity(request, pk):
    row = get_object_or_404(
        cited(Entity.objects.public()).select_related("source"), pk=pk
    )
    links = (
        Relationship.objects.public()
        .filter(Q(subject=row) | Q(target=row))
        .select_related("subject", "target")
        .prefetch_related("citations")
    )
    return render(
        request,
        "entity.html",
        dict(
            row=row,
            media=Media.objects.public().filter(entity=row),
            claims=Claim.objects.public()
            .filter(entity=row)
            .prefetch_related("citations"),
            links=links,
            history=Revision.objects.visible().filter(entity=row),
        ),
    )


def atlas_points(request):
    # Only locate a record without coordinates through an explicit, public link.
    # Exclude identities, speakers and communities from geographic inference.
    direct = Entity.objects.public().exclude(lat=None).prefetch_related("names")
    linked = (
        Relationship.objects.public()
        .filter(
            subject__kind__in=[
                "festival",
                "music",
                "practice",
                "archive",
                "institution",
            ],
            subject__lat=None,
            predicate__in=["observed in", "located in", "headquarters in"],
            target__kind="place",
            target__lat__isnull=False,
        )
        .select_related("subject", "target")
        .prefetch_related("subject__names")
    )
    locations = {(e.pk, e.pk): (e, e) for e in direct}
    for link in linked:
        locations[(link.subject_id, link.target_id)] = (link.subject, link.target)

    def title(record):
        return (record.name_ne if request.ne else "") or record.name

    points = []
    for e, place in locations.values():
        points.append(
            dict(
                id=e.pk,
                name=title(e),
                kind=e.kind,
                kind_label=tr(request, *KINDS.get(e.kind, (e.kind, e.kind))),
                associated_place=title(place) if e.pk != place.pk else "",
                lat=place.lat,
                lon=place.lon,
                province=place.province,
                district=place.district,
                municipality=place.municipality,
                year=e.year,
                url=e.get_absolute_url(),
                description=(e.description_ne if request.ne else "") or e.description,
                aliases=[
                    e.name,
                    e.name_ne,
                    place.name,
                    place.name_ne,
                    *[n.value for n in e.names.all()],
                ],
            )
        )
    points.sort(key=lambda p: (p["name"], p["associated_place"]))
    return points


def atlas(request):
    return render(request, "atlas.html", {"points": atlas_points(request)})


def graph(request, pk=None):
    links = Relationship.objects.public()
    nodes = Entity.objects.public().filter(
        Q(pk__in=links.values("subject")) | Q(pk__in=links.values("target"))
    )
    root = (
        get_object_or_404(Entity.objects.public(), pk=pk)
        if pk
        else (nodes.filter(pk=request.GET.get("id", "Q3037")).first() or nodes.first())
    )
    edges = (
        links.filter(Q(subject=root) | Q(target=root))
        .select_related("subject", "target")
        .order_by("predicate", "pk")
    )
    return render(
        request,
        "graph.html",
        dict(nodes=nodes, root=root, **paginate(request, edges, 8)),
    )


def media(request, pk=None):
    images = Media.objects.public().select_related("entity")
    if pk:
        photo = get_object_or_404(images, pk=pk)
        notice: dict[str, str] = {}
        if photo.file.startswith("/media/"):
            register = "audio.json" if photo.kind == "audio" else "media.json"
            items = json.loads((settings.BASE_DIR / "data" / register).read_text())
            notice = next(
                (
                    i
                    for i in items
                    if i["id"] == photo.pk
                    and i["file"] == photo.file
                    and i["entity"] == photo.entity_id
                ),
                {},
            )
        return render(request, "object.html", {"photo": photo, "notice": notice})
    if kind := request.GET.get("kind"):
        images = images.filter(kind=kind)
    if q := request.GET.get("q", "").strip()[:180]:
        images = images.filter(
            Q(title__icontains=q)
            | Q(creator__icontains=q)
            | Q(title_ne__icontains=q)
            | Q(entity__in=search({"q": q}))
        )
    return render(request, "media.html", paginate(request, images, 12))


def timeline(request):
    rows = search(request.GET).exclude(year=None).order_by("year", "name")
    return render(request, "timeline.html", dict(rows=with_images(rows)))


def page(request, slug):
    context = {}
    if slug == "categories":
        context["themes"] = themes(request)
    elif slug in ("sources", "library"):
        context["sources"] = Source.objects.exclude(pk="community").order_by("name")
        context["records"] = Entity.objects.public().filter(
            kind__in=["archive", "publication", "institution"]
        )
    elif slug == "datasets":
        context["count"] = (
            Entity.objects.public().filter(license="CC0-1.0", tk_label="").count()
        )
    return render(request, slug + ".html", context)
