from django.urls import path

from . import api

urlpatterns = [
    path("", api.index),
    path("entities/", api.entities),
    path("entities/<str:pk>/", api.entity),
    path("search/", api.entities),
    path("places/", api.places),
    path("media/", api.media),
    path("relationships/", api.relationships),
    path("revisions/", api.revisions),
    path("sources/", api.sources),
    path("datasets/", api.datasets),
    path("export/", api.export),
    path("answer/", api.answer),
]
