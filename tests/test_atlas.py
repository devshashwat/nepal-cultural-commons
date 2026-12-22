"""No coordinates or inferred locations for unapproved records."""

from django.test import TestCase

from catalog.models import Entity, Relationship, Source


class AtlasPrivacyTests(TestCase):
    def setUp(self):
        source = Source.objects.create(id="fixture", name="Private test fixtures")
        self.place = Entity.objects.create(
            id="site", name="Site fixture", kind="place", lat=27, lon=84, source=source
        )
        self.activity = Entity.objects.create(
            id="activity", name="Practice fixture", kind="practice", source=source
        )
        self.link = Relationship.objects.create(
            subject=self.activity, target=self.place, predicate="observed in"
        )

    def points(self):
        response = self.client.get("/atlas/")
        self.assertEqual(response.status_code, 200)
        return {item["id"]: item for item in response.context["points"]}

    def test_source_and_place_both_have_to_be_public(self):
        self.assertEqual(self.points()["activity"]["associated_place"], self.place.name)
        self.place.access = "restricted"
        self.place.save()
        self.assertNotContains(self.client.get("/atlas/"), self.place.name)
        self.assertEqual(self.points(), {})

    def test_proposed_or_private_links_are_absent_from_markup(self):
        self.link.access = "private"
        self.link.save()
        self.assertNotContains(self.client.get("/atlas/"), self.activity.name)
        self.link.access = "public"
        self.link.save()
        self.activity.status = "pending"
        self.activity.save()
        self.assertNotContains(self.client.get("/atlas/"), self.activity.name)

    def test_no_community_inference_or_unrelated_links(self):
        self.activity.kind = "community"
        self.activity.save()
        self.assertNotIn("activity", self.points())
        self.activity.kind = "practice"
        self.activity.save()
        self.link.predicate = "studies"
        self.link.save()
        self.assertNotIn("activity", self.points())
