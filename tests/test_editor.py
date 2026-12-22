"""Exercise private review, publication, restrictions and media boundaries."""

import tempfile
from io import BytesIO, StringIO

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.http import FileResponse
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from PIL import Image

from catalog.models import (
    Claim,
    Entity,
    Media,
    Name,
    Proposal,
    Relationship,
    Revision,
    Source,
)

# Test inputs are transaction-local only.
EVIDENCE = {"url": "https://example.org/item", "scope": "Fixture", "consent": "on"}


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ReviewTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        source = Source.objects.create(id="community", name="Test source")
        self.record = Entity.objects.create(
            id="a", kind="object", name="Test A", source=source
        )
        self.target = Entity.objects.create(
            id="b", kind="place", name="Test B", source=source
        )
        self.author = self.account("author")
        self.other = self.account("other")
        self.reviewer = self.account("reviewer", "reviewer")
        self.moderator = self.account("moderator", "moderator")
        self.editor = self.account("editor", "institutional_editor")
        self.admin = self.account("administrator", "administrator")

    def account(self, username, role=None):
        user = get_user_model().objects.create_user(username=username)
        if role:
            call_command("commons_access", username, role, stdout=StringIO())
        client = Client()
        client.force_login(user)
        return client

    def submit(self, action, **values):
        data = {"entity": "a", **EVIDENCE, **values}
        response = self.author.post("/contribute/?action=" + action, data)
        self.assertEqual(response.status_code, 302)
        item = Proposal.objects.latest("created_at")
        self.assertEqual(response.url, reverse("proposal", args=[item.pk]))
        self.assertEqual(self.author.get(response.url).status_code, 200)
        return response.url

    def decision(self, url, actor=None, operation="approve", expected=302):
        response = (actor or self.reviewer).post(
            url, {"operation": operation, "note": "Test note"}
        )
        self.assertEqual(response.status_code, expected)

    def test_auth_csrf_and_no_open_redirect(self):
        session = Client(enforce_csrf_checks=True)
        password = "fixture-only long 0782"
        values = {
            "username": "test",
            "password1": password,
            "password2": password,
            "is_staff": "1",
        }
        self.assertEqual(session.post("/register/", values).status_code, 403)
        self.assertEqual(session.get("/register/").status_code, 200)
        self.assertEqual(
            session.post(
                "/register/",
                values,
                HTTP_X_CSRFTOKEN=session.cookies["csrftoken"].value,
            ).status_code,
            302,
        )
        self.assertFalse(get_user_model().objects.get(username="test").is_staff)
        self.assertEqual(session.get("/logout/").status_code, 405)
        self.assertEqual(
            session.post(
                "/logout/", HTTP_X_CSRFTOKEN=session.cookies["csrftoken"].value
            ).status_code,
            302,
        )
        response = session.post(
            "/login/",
            {"username": "test", "password": password, "next": "https://example.org"},
            HTTP_X_CSRFTOKEN=session.cookies["csrftoken"].value,
        )
        self.assertRedirects(response, "/contribute/", fetch_redirect_response=False)
        self.assertEqual(session.get("/review/").status_code, 403)
        self.assertEqual(
            session.post(
                "/contribute/?action=remove", {"entity": "a", "reason": "Test"}
            ).status_code,
            403,
        )
        self.assertFalse(Proposal.objects.exists())

    def test_private_discussion_authorization_and_approval(self):
        url = self.submit(
            "create", name="Test object", kind="object", description="Test proposal"
        )
        self.assertEqual(Entity.objects.count(), 2)
        self.assertEqual(self.other.get(url).status_code, 404)
        self.assertEqual(self.moderator.get(url).status_code, 404)
        self.assertContains(self.reviewer.get("/review/"), url)
        self.decision(url, self.other, expected=404)
        self.decision(url, self.reviewer, "comment")
        self.assertContains(self.author.get(url), "Test note")
        self.author.post(
            url, {"operation": "comment", "note": "<script>alert(0)</script>"}
        )
        self.assertContains(self.reviewer.get(url), "&lt;script&gt;")
        self.decision(url, self.author, expected=403)
        call_command("commons_access", "author", "administrator", stdout=StringIO())
        self.decision(url, self.author, expected=403)
        self.decision(url)
        self.decision(url, self.admin, expected=403)
        record = Entity.objects.public().get(name="Test object")
        self.assertEqual(record.claims.get().url, EVIDENCE["url"])
        self.assertEqual(record.revisions.count(), 1)
        self.assertNotIn("Test note", record.revisions.get().summary)
        self.assertEqual(Proposal.objects.get().events.count(), 4)

    def test_unauthorized_upload_and_consent_rejected(self):
        media = {
            "entity": "a",
            "title": "Test",
            "creator": "Test",
            "credit": "Test",
            "url": EVIDENCE["url"],
        }
        self.author.post(
            "/contribute/?action=media",
            {
                **media,
                "consent": "on",
                "photo": SimpleUploadedFile("image.jpg", b"<svg></svg>", "image/jpeg"),
            },
        )
        self.author.post(
            "/contribute/?action=claim",
            {
                "entity": "a",
                "predicate": "Test",
                "value": "Test",
                "scope": "Test",
                "url": EVIDENCE["url"],
            },
        )
        self.author.post(
            "/contribute/?action=claim",
            {
                "entity": "a",
                "predicate": "Test",
                "value": "Test",
                **EVIDENCE,
                "url": "javascript:alert(1)",
            },
        )
        self.author.post(
            "/contribute/?action=create",
            {
                "kind": "object",
                "name": "Test",
                "description": "Test",
                **EVIDENCE,
                "tk_label": "https://example.net/label",
            },
        )
        self.assertFalse(Proposal.objects.exists())
        self.assertEqual(
            self.client.post("/contribute/?action=create", {}).status_code, 403
        )

    def test_claim_translation_and_link(self):
        self.decision(
            self.submit(
                "claim",
                predicate="Test",
                value="Test statement",
                uncertainty="Uncertain",
                reference="https://example.org/extra",
            )
        )
        self.assertEqual(
            Claim.objects.get().citations.get().url, "https://example.org/extra"
        )
        self.decision(self.submit("translate", language="ne", value="परीक्षण"))
        self.record.refresh_from_db()
        self.assertEqual(self.record.name_ne, Name.objects.get().value)
        self.decision(
            self.submit(
                "relate",
                target="b",
                predicate="Test",
                reference="https://example.org/other",
            )
        )
        self.assertEqual(Relationship.objects.public().get().citations.count(), 1)
        self.target.access = "private"
        self.target.save()
        self.assertFalse(Relationship.objects.public().exists())

    def test_restricted_targets_and_stale_edits(self):
        url = self.submit("relate", target="b", predicate="Test")
        self.target.access = "private"
        self.target.save()
        self.decision(url, expected=400)
        self.assertFalse(Relationship.objects.exists())
        self.assertNotContains(self.author.get("/contribute/?action=relate"), "Test B")
        edit1 = self.submit("edit", language="en", description="Edit A")
        edit2 = self.submit("edit", language="en", description="Edit B")
        self.decision(edit2)
        self.decision(edit1, expected=400)
        self.record.refresh_from_db()
        self.assertEqual(self.record.description, "Edit B")
        self.assertEqual(Revision.objects.count(), 1)

    def test_community_steward_has_immediate_hold_without_publish_rights(self):
        call_command(
            "commons_access", "author", "steward", entity="a", stdout=StringIO()
        )
        first = self.submit("restrict", entity="b", reason="Test concern")
        self.assertTrue(Entity.objects.public().filter(pk="b").exists())
        self.decision(first, self.author, "withdraw")
        self.decision(first, self.moderator, expected=403)
        second = self.submit("restrict", reason="Test hold")
        self.assertFalse(Entity.objects.public().filter(pk="a").exists())
        self.decision(second, self.reviewer, expected=404)
        self.decision(second, self.moderator, "decline")
        self.assertFalse(Entity.objects.public().filter(pk="a").exists())
        self.assertEqual(self.author.get("/review/").status_code, 403)

    def test_anonymous_removal_is_private_and_moderated(self):
        response = self.client.post(
            "/contribute/?action=remove", {"entity": "a", "reason": "Test reason"}
        )
        self.assertContains(response, "Request received")
        item = Proposal.objects.get()
        self.assertIsNone(item.author)
        url = reverse("proposal", args=[item.pk])
        self.assertEqual(self.author.get(url).status_code, 404)
        self.assertTrue(Entity.objects.public().filter(pk="a").exists())
        self.decision(url, self.moderator)
        self.record.refresh_from_db()
        self.assertEqual(self.record.access, "private")
        self.assertFalse(Revision.objects.visible().exists())
        self.assertNotIn("Test reason", Revision.objects.get().summary)

    def test_media_only_licensed_derivative_after_review(self):
        buffer = BytesIO()
        exif = Image.Exif()
        exif[270] = "Private metadata"
        Image.new("RGB", (42, 42)).save(buffer, "JPEG", exif=exif)
        with (
            tempfile.TemporaryDirectory() as storage,
            self.settings(MEDIA_ROOT=storage),
        ):
            url = self.submit(
                "media",
                photo=SimpleUploadedFile(
                    "sensitive.jpg", buffer.getvalue(), "image/jpeg"
                ),
                title="Test",
                credit="Test credit",
                creator="Test creator",
            )
            item = Proposal.objects.get()
            self.assertNotIn("sensitive", item.original.name)
            link = reverse("contribution_image", args=[item.pk])
            self.assertEqual(self.client.get(link).status_code, 404)
            self.assertEqual(self.other.get(link).status_code, 404)
            self.assertEqual(self.reviewer.get(link).status_code, 404)
            self.decision(url, self.reviewer, expected=404)
            self.decision(url, self.editor)
            photo = Media.objects.public().get()
            self.assertEqual(photo.file, link)
            self.assertEqual(photo.license, "CC BY 4.0")
            response = self.client.get(link)
            self.assertEqual(response["Content-Type"], "image/jpeg")
            assert isinstance(response, FileResponse)
            self.assertNotIn(b"Private metadata", b"".join(response))
            with item.original.open() as original:
                self.assertEqual(buffer.getvalue(), original.read())
            self.record.access = "restricted"
            self.record.save()
            self.assertEqual(self.client.get(link).status_code, 404)
            self.assertEqual(self.editor.get(link).status_code, 404)

    def test_password_change_requires_current_password_and_keeps_session(self):
        user = get_user_model().objects.get(username="author")
        user.set_password("current fixture 823")
        user.save()
        self.author.force_login(user)
        self.author.cookies["interface"] = "ne"
        self.assertContains(self.author.get("/password/"), "हालको पासवर्ड")
        new = "new fixture 978142"
        data = {"new_password1": new, "new_password2": new}
        self.assertEqual(
            self.author.post(
                "/password/", {**data, "old_password": "wrong"}
            ).status_code,
            200,
        )
        user.refresh_from_db()
        self.assertFalse(user.check_password(new))
        self.assertRedirects(
            self.author.post(
                "/password/", {**data, "old_password": "current fixture 823"}
            ),
            "/contribute/",
        )
        user.refresh_from_db()
        self.assertTrue(user.check_password(new))
        self.assertTrue(
            self.author.get("/contribute/").wsgi_request.user.is_authenticated
        )

    def test_private_records_never_valid_form_targets(self):
        self.record.access = "restricted"
        self.record.save()
        self.author.post(
            "/contribute/?action=claim",
            {"entity": "a", "predicate": "Test", "value": "Test", **EVIDENCE},
        )
        self.author.post(
            "/contribute/?action=relate",
            {"entity": "b", "predicate": "Test", "target": "a", **EVIDENCE},
        )
        self.client.post(
            "/contribute/?action=remove", {"entity": "a", "reason": "Test"}
        )
        self.assertFalse(Proposal.objects.exists())

    def test_revoked_role_immediately_loses_proposal_access(self):
        url = self.submit("report", reason="Test")
        self.assertEqual(self.reviewer.get(url).status_code, 200)
        call_command(
            "commons_access", "reviewer", "reviewer", revoke=True, stdout=StringIO()
        )
        self.decision(url, expected=404)
        self.decision(url, self.moderator)
        self.assertFalse(Revision.objects.exists())

    def test_licensed_derivative_ignores_transparent_pixels(self):
        buffer = BytesIO()
        Image.new("RGBA", (12, 12), (0, 0, 0, 0)).save(buffer, "PNG")
        with (
            tempfile.TemporaryDirectory() as storage,
            self.settings(MEDIA_ROOT=storage),
        ):
            url = self.submit(
                "media",
                photo=SimpleUploadedFile("test.png", buffer.getvalue(), "image/png"),
                title="Test",
                credit="Test credit",
                creator="Test creator",
            )
            item = Proposal.objects.get()
            link = reverse("contribution_image", args=[item.pk])
            with Image.open(item.derivative.path) as image:
                self.assertEqual(image.getpixel((0, 0)), (255, 255, 255))
            self.decision(url, self.author, "withdraw")
            self.assertEqual(self.author.get(link).status_code, 404)
            self.assertEqual(self.editor.get(link).status_code, 404)
