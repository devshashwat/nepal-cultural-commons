from django.urls import include, path

from . import views

urlpatterns = [
    path("", views.home, name="home"),
    path("language/", views.language),
    path("search/", views.listing, name="search"),
    path("categories/<slug:kind>/", views.listing),
    path("entity/<slug:pk>/", views.entity, name="entity"),
    path("atlas/", views.atlas),
    path("graph/", views.graph),
    path("graph/<slug:pk>/", views.graph),
    path("media/", views.media),
    path("media/<slug:pk>/", views.media),
    path("media/<str:filename>", views.image),
    path("timeline/", views.timeline),
    path("api/", include("catalog.api_urls")),
    path("", include("catalog.editor_urls")),
    *[
        path(slug + "/", views.page, {"slug": slug}, name=slug)
        for slug in (
            "categories",
            "sources",
            "governance",
            "about",
            "library",
            "datasets",
        )
    ],
]
