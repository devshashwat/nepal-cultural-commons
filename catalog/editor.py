"""Private, consent-based proposals and atomic editorial decisions."""

import hashlib
from io import BytesIO
from urllib.parse import urlsplit
from uuid import uuid4

from django import forms
from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import (
    AuthenticationForm,
    PasswordChangeForm,
    UserCreationForm,
)
from django.contrib.auth.models import User
from django.contrib.auth.views import PasswordChangeView
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.files.base import ContentFile
from django.core.paginator import Paginator
from django.db import IntegrityError, transaction
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.utils.translation import get_language
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters
from django.views.decorators.http import require_GET, require_http_methods
from PIL import Image, ImageOps

from .editor_models import EditorialEvent, Proposal
from .i18n import tr
from .models import KINDS, Citation, Claim, Entity, Media, Name, Relationship, Revision

A = Proposal.Action
S = Proposal.Status
ROLES = ("reviewer", "institutional_editor", "moderator", "administrator")
CONCERNS = (A.REPORT, A.RESTRICT, A.REMOVE)
CONSENT_VERSION = "open-v1"
NE: dict[str, str] = {
    A.CREATE: "नयाँ अभिलेख",
    A.EDIT: "विवरण सच्याउनुहोस्",
    A.CLAIM: "स्रोतसहितको कथन",
    A.TRANSLATE: "नामको अनुवाद",
    A.RELATE: "सम्बन्ध",
    A.MEDIA: "तस्बिर",
    A.REPORT: "त्रुटि सूचित गर्नुहोस्",
    A.RESTRICT: "पहुँच सीमित गर्न अनुरोध",
    A.REMOVE: "हटाउन अनुरोध",
    S.PENDING: "समीक्षाको पर्खाइमा",
    S.APPROVED: "स्वीकृत",
    S.DECLINED: "अस्वीकृत",
    S.WITHDRAWN: "फिर्ता",
}


def actions_for(user):
    """Determine queue and decision permissions with the same policy."""
    if not user.is_authenticated or not user.is_active:
        return set()
    roles = set(user.groups.values_list("name", flat=True))
    if user.is_superuser or "administrator" in roles:
        return set(A.values)
    allowed = set()
    if roles.intersection({"reviewer", "institutional_editor"}):
        allowed.update([A.CREATE, A.EDIT, A.CLAIM, A.TRANSLATE, A.RELATE, A.REPORT])
    if "institutional_editor" in roles:
        allowed.add(A.MEDIA)
    if "moderator" in roles:
        allowed.update(CONCERNS)
    return allowed


class SignInForm(AuthenticationForm):
    def __init__(self, request, *args, **kwargs):
        super().__init__(request, *args, **kwargs)
        self.fields["username"].label = tr(request, "Username", "प्रयोगकर्ता नाम")
        self.fields["password"].label = tr(request, "Password", "पासवर्ड")
        if getattr(request, "ne", False):
            self.error_messages = {
                **self.error_messages,
                "invalid_login": "प्रयोगकर्ता नाम वा पासवर्ड मिलेन।",
            }


class ChangePasswordView(PasswordChangeView):
    def form_valid(self, form):
        response = super().form_valid(form)
        messages.success(
            self.request, tr(self.request, "Password changed.", "पासवर्ड परिवर्तन भयो।")
        )
        return response


class ChangePasswordForm(PasswordChangeForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if get_language() == "ne":
            self.fields["old_password"].label = "हालको पासवर्ड"
            self.fields["new_password1"].label = "नयाँ पासवर्ड"
            self.fields["new_password1"].help_text = PASSWORD_RULES_NE
            self.fields["new_password2"].label = "नयाँ पासवर्ड पुष्टि गर्नुहोस्"
            self.fields["new_password2"].help_text = ""


PASSWORD_RULES_NE = (
    "कम्तीमा १२ अक्षर राख्नुहोस्। नामसँग मिल्ने, प्रचलित वा अङ्क मात्र भएको पासवर्ड नराख्नुहोस्।"
)


@sensitive_post_parameters()
@never_cache
@require_http_methods(["GET", "POST"])
def register(request):
    if request.user.is_authenticated:
        return redirect("contribute")
    form: UserCreationForm[User] = UserCreationForm(
        request.POST if request.method == "POST" else None
    )
    for key, en, ne in [
        ("username", "Username", "प्रयोगकर्ता नाम"),
        ("password1", "Password", "पासवर्ड"),
        ("password2", "Confirm password", "पासवर्ड पुष्टि गर्नुहोस्"),
    ]:
        form.fields[key].label = tr(request, en, ne)
    if getattr(request, "ne", False):
        form.fields["username"].help_text = "अधिकतम १५० अक्षर, अङ्क वा @ . + - _ मात्र।"
        form.fields["password1"].help_text = PASSWORD_RULES_NE
        form.fields["password2"].help_text = ""
    if form.is_valid():
        try:
            with transaction.atomic():
                user = form.save()
        except IntegrityError:
            form.add_error(
                "username", tr(request, "Name unavailable", "यो नाम उपलब्ध छैन")
            )
        else:
            login(request, user)
            return redirect("contribute")
    return render(request, "editor/account.html", {"form": form, "signup": True})


def photo_derivative(request, upload):
    """Limit decode cost and only release a fresh JPEG without source metadata."""
    if upload.size > 5 * 1024 * 1024:
        raise ValidationError(
            tr(request, "Maximum size is 5 MiB.", "अधिकतम आकार ५ MiB हो।")
        )
    try:
        with Image.open(upload, formats=["JPEG", "PNG"]) as original:
            if original.width * original.height > 16_000_000 or getattr(
                original, "is_animated", False
            ):
                raise ValueError
            original.load()
            image = ImageOps.exif_transpose(original)
            image.thumbnail((1800, 1800))
            pixels = Image.new("RGB", image.size, "white")
            rgba = image.convert("RGBA")
            pixels.paste(rgba, mask=rgba.getchannel("A"))
            buffer = BytesIO()
            pixels.save(buffer, "JPEG", quality=84, optimize=True)
            extension = "png" if original.format == "PNG" else "jpg"
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as error:
        raise ValidationError(
            tr(
                request,
                "Use a still JPEG or PNG up to 16 megapixels.",
                "१६ मेगापिक्सेलसम्मको JPEG वा PNG तस्बिर दिनुहोस्।",
            )
        ) from error
    upload.seek(0)
    return extension, ContentFile(buffer.getvalue())


class PublicRecordChoice(forms.ModelChoiceField):
    def __init__(self, request, label):
        super().__init__(label=label, queryset=Entity.objects.public())
        self.request = request

    def label_from_instance(self, obj):
        return tr(self.request, obj.name, obj.name_ne or obj.name) + f" · {obj.pk}"


class SubmissionForm(forms.Form):
    """Only fields needed for this action are accepted into the private queue."""

    def __init__(self, request, action, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.request = request
        self.action = action
        fields = self.fields

        def text(en, ne, length=300, required=True):
            return forms.CharField(
                label=tr(request, en, ne),
                max_length=length,
                required=required,
                widget=forms.Textarea(attrs={"rows": 4})
                if length > 500
                else forms.TextInput,
            )

        def reference(en, ne, **options):
            return forms.URLField(
                label=tr(request, en, ne), assume_scheme="https", **options
            )

        if action != A.CREATE:
            fields["entity"] = PublicRecordChoice(
                request, tr(request, "Catalogue record", "अभिलेख")
            )
        if action in CONCERNS:
            fields["reason"] = text(
                "Private explanation · avoid sensitive details",
                "गोप्य कारण · संवेदनशील विवरण नदिनुहोस्",
                1500,
            )
            return
        if action == A.CREATE:
            fields["kind"] = forms.ChoiceField(
                label=tr(request, "Category", "वर्ग"),
                choices=[(key, tr(request, *labels)) for key, labels in KINDS.items()],
            )
            fields["name"] = text("English name", "अङ्ग्रेजी नाम")
            fields["name_ne"] = text(
                "Nepali name (optional)", "नेपाली नाम (वैकल्पिक)", required=False
            )
            fields["community_credit"] = text(
                "Community attribution (optional)",
                "समुदायलाई श्रेय (वैकल्पिक)",
                required=False,
            )
            fields["tk_label"] = reference(
                "Community-issued Local Contexts label URL (optional)",
                "समुदायले प्रदान गरेको Local Contexts लेबलको लिङ्क (वैकल्पिक)",
                max_length=500,
                required=False,
            )
        if action in (A.CREATE, A.EDIT):
            if action == A.EDIT:
                fields["language"] = forms.ChoiceField(
                    label=tr(request, "Description language", "विवरणको भाषा"),
                    choices=[("en", "English"), ("ne", "नेपाली")],
                )
            fields["description"] = text("Proposed description", "प्रस्तावित विवरण", 3000)
        if action == A.TRANSLATE:
            fields["language"] = forms.RegexField(
                label=tr(
                    request,
                    "Language code (e.g. ne, new, mai)",
                    "भाषा कोड (जस्तै ne, new, mai)",
                ),
                regex=r"^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$",
                max_length=35,
            )
            fields["value"] = text("Name in this language", "यस भाषामा नाम")
        if action in (A.CLAIM, A.RELATE):
            fields["predicate"] = text(
                "Property or relationship", "विशेषता वा सम्बन्ध", 240
            )
            if action == A.RELATE:
                fields["target"] = PublicRecordChoice(
                    request, tr(request, "Linked record", "सम्बन्धित अभिलेख")
                )
            else:
                fields["value"] = text("Statement", "कथन", 2000)
        if action == A.MEDIA:
            fields["title"] = text("Image caption", "तस्बिरको विवरण")
            fields["creator"] = text("Creator’s public credit", "सर्जकको सार्वजनिक श्रेय")
            fields["credit"] = text(
                "Attribution and community credit", "स्रोत र समुदायलाई श्रेय"
            )
            fields["photo"] = forms.FileField(
                label=tr(
                    request, "JPEG or PNG · 5 MiB maximum", "JPEG वा PNG · बढीमा ५ MiB"
                ),
                widget=forms.FileInput(attrs={"accept": "image/jpeg,image/png"}),
            )
        fields["url"] = reference(
            "Evidence URL (HTTPS)", "प्रमाणको लिङ्क (HTTPS)", max_length=1000
        )
        if action in (A.CREATE, A.EDIT, A.CLAIM, A.RELATE):
            fields["scope"] = text(
                "Context or community perspective", "सन्दर्भ वा समुदायको दृष्टिकोण"
            )
            fields["date"] = text(
                "Relevant date or period (if known)",
                "सम्बन्धित मिति वा काल (थाहा भएमा)",
                120,
                required=False,
            )
            fields["uncertainty"] = text(
                "Uncertainty or alternative accounts (optional)",
                "अनिश्चितता वा फरक कथन (वैकल्पिक)",
                required=False,
            )
            fields["reference"] = reference(
                "Second source URL (optional)",
                "अर्को स्रोतको लिङ्क (वैकल्पिक)",
                required=False,
                max_length=1000,
            )
        fields["consent"] = forms.BooleanField(
            label=tr(
                request,
                "I have permission and informed consent from those represented for preservation and public reuse under the terms above.",
                "मसँग सम्बन्धित पक्षको संरक्षण र उल्लेखित सर्तअनुसार सार्वजनिक पुनःप्रयोगका लागि अनुमति र सूचित सहमति छ।",
            )
        )

    def clean_photo(self):
        upload = self.cleaned_data["photo"]
        self.extension, self.derived = photo_derivative(self.request, upload)
        return upload

    def clean(self):
        values = super().clean() or {}
        for key in ("url", "reference", "tk_label"):
            if not values.get(key):
                continue
            link = urlsplit(values[key])
            if (
                link.scheme != "https"
                or link.username is not None
                or "\\" in values[key]
            ):
                self.add_error(
                    key,
                    tr(
                        self.request,
                        "Use a public HTTPS address.",
                        "सार्वजनिक HTTPS ठेगाना प्रयोग गर्नुहोस्।",
                    ),
                )
            elif key == "tk_label" and link.hostname not in {
                "localcontextshub.org",
                "hub.localcontexts.org",
                "localcontexts.org",
                "www.localcontexts.org",
            }:
                self.add_error(
                    key,
                    tr(
                        self.request,
                        "Use the official Local Contexts website.",
                        "आधिकारिक Local Contexts वेबसाइट प्रयोग गर्नुहोस्।",
                    ),
                )
        if values.get("entity") and values.get("entity") == values.get("target"):
            self.add_error(
                "target",
                tr(self.request, "Choose a different record.", "अर्को अभिलेख छान्नुहोस्।"),
            )
        return values


def version(record):
    return hashlib.sha256(record.updated_at.isoformat().encode()).hexdigest()


def submit(form, author):
    values = dict(form.cleaned_data)
    record = values.pop("entity", None)
    if "target" in values:
        values["target"] = values["target"].pk
    upload = values.pop("photo", None)
    item = Proposal(
        author=author,
        entity=record,
        action=form.action,
        consent_version=CONSENT_VERSION if values.pop("consent", False) else "",
        base_version=version(record) if record else "",
        payload=values,
    )
    try:
        with transaction.atomic():
            if upload:
                item.original.save(f"{uuid4()}.{form.extension}", upload, save=False)
                item.derivative.save(f"{uuid4()}.jpg", form.derived, save=False)
            item.save()
            EditorialEvent.objects.create(
                proposal=item, actor=author, event="submitted"
            )
            if (
                form.action == A.RESTRICT
                and author
                and record.stewards.filter(pk=author.pk).exists()
            ):
                # A steward can block public access immediately. No publication rights follow.
                locked = Entity.objects.select_for_update().get(pk=record.pk)
                if locked.access == "public":
                    locked.access = "restricted"
                    locked.save(update_fields=["access", "updated_at"])
                    EditorialEvent.objects.create(
                        proposal=item, actor=author, event="steward_hold"
                    )
    except Exception:
        if upload:
            item.original.delete(save=False)
            item.derivative.delete(save=False)
        raise
    return item


def record_decision(item, actor, operation, note):
    """Called with proposal row locked. No review action can restore access."""
    if item.status != S.PENDING:
        raise PermissionDenied
    if operation == "withdraw":
        if item.author_id != actor.pk:
            raise PermissionDenied
        item.status = S.WITHDRAWN
    else:
        if item.author_id == actor.pk or item.action not in actions_for(actor):
            raise PermissionDenied
        item.decided_by = actor
        if operation == "approve":
            apply_change(item)
            item.status = S.APPROVED
        elif operation == "decline":
            item.status = S.DECLINED
        else:
            raise PermissionDenied
    item.decided_at = timezone.now()
    item.save(update_fields=["status", "decided_at", "decided_by", "entity"])
    EditorialEvent.objects.create(
        proposal=item, actor=actor, event=item.status, note=note
    )


def apply_change(item):
    data = item.payload
    action = item.action
    if action in CONCERNS:
        if action == A.REPORT:
            # Closing a report acknowledges it. Corrections need their own evidence.
            return
        entity = Entity.objects.select_for_update().get(pk=item.entity_id)
        if entity.access != "private":
            entity.access = "private" if action == A.REMOVE else "restricted"
            entity.save(update_fields=["access", "updated_at"])
        Revision.objects.create(
            entity=entity,
            summary=A(action).label,
            public=False,
            contributor=item.author,
        )
        return
    if item.consent_version != CONSENT_VERSION:
        raise ValidationError("Consent missing")
    if action == A.CREATE:
        entity = Entity.objects.create(
            id=f"ncc-{item.pk.hex}",
            source_id="community",
            contributor=item.author,
            verified_at=timezone.now(),
            **{
                key: data[key]
                for key in (
                    "name",
                    "name_ne",
                    "kind",
                    "url",
                    "description",
                    "community_credit",
                    "tk_label",
                )
            },
        )
        item.entity = entity
    else:
        ids = {item.entity_id}
        if action == A.RELATE:
            ids.add(data["target"])
        # A stable lock order also prevents deadlocks between reciprocal links.
        records = {
            e.pk: e
            for e in Entity.objects.public()
            .filter(pk__in=ids)
            .order_by("id")
            .select_for_update()
        }
        if records.keys() != ids:
            raise ValidationError("Record no longer public")
        entity = records[item.entity_id]
        if action == A.EDIT:
            if item.base_version != version(entity):
                raise ValidationError("Stale record")
            field = "description_ne" if data["language"] == "ne" else "description"
            setattr(entity, field, data["description"])
            entity.save(update_fields=[field, "updated_at"])
        elif action == A.TRANSLATE:
            language = data["language"].lower()
            label, created = Name.objects.get_or_create(
                entity=entity,
                language=language,
                value=data["value"],
                defaults={"url": data["url"]},
            )
            if not created:
                raise ValidationError("Duplicate name")
            if language == "ne" and not entity.name_ne:
                entity.name_ne = label.value
                entity.save(update_fields=["name_ne", "updated_at"])
        elif action == A.MEDIA:
            if not item.derivative:
                raise ValidationError("Missing derivative")
            Media.objects.create(
                id=f"image-{item.pk.hex}",
                entity=entity,
                kind="image",
                creator=data["creator"],
                title=data["title"],
                credit=data["credit"],
                url=data["url"],
                license="CC BY 4.0",
                license_url="https://creativecommons.org/licenses/by/4.0/",
                file=reverse("contribution_image", args=[item.pk]),
            )
    if action in (A.CLAIM, A.CREATE, A.EDIT, A.RELATE):
        evidence = {key: data[key] for key in ("url", "scope", "uncertainty", "date")}
        evidence["verification"] = "editor-reviewed"
        relationship = None
        claim = None
        if action == A.RELATE:
            relationship = Relationship.objects.create(
                subject=entity,
                target_id=data["target"],
                predicate=data["predicate"],
                **evidence,
            )
        else:
            claim = Claim.objects.create(
                entity=entity,
                value=data["value"] if action == A.CLAIM else data["description"],
                predicate=data.get(
                    "predicate", f"Description ({data.get('language', 'en')})"
                ),
                **evidence,
            )
        if data["reference"] and data["reference"] != data["url"]:
            Citation.objects.create(
                claim=claim,
                relationship=relationship,
                url=data["reference"],
            )
    Revision.objects.create(
        entity=entity,
        contributor=item.author,
        summary=f"Editorial review · {A(action).label}",
        url=data["url"] if action not in (A.RELATE, A.MEDIA) else "",
    )


def localize(item, request):
    item.heading = tr(request, item.get_action_display(), NE[item.action])
    item.state = tr(request, item.get_status_display(), NE[item.status])
    return item


@sensitive_post_parameters()
@never_cache
@require_http_methods(["GET", "POST"])
def contribute(request):
    action = request.GET.get(
        "action", A.EDIT if request.GET.get("entity") else A.CREATE
    )
    if action not in A.values:
        raise Http404
    author = request.user if request.user.is_authenticated else None
    form = None
    if author or action in CONCERNS:
        form = SubmissionForm(
            request,
            action,
            request.POST if request.method == "POST" else None,
            request.FILES or None,
            initial={"entity": request.GET.get("entity", "")},
        )
        if form.is_valid():
            item = submit(form, author)
            if author:
                return redirect("proposal", pk=item.pk)
            return render(request, "editor/receipt.html", {"item": item})
    elif request.method == "POST":
        raise PermissionDenied
    recent = (
        Paginator(Proposal.objects.filter(author=author), 12).get_page(
            request.GET.get("page")
        )
        if author
        else []
    )
    for item in recent:
        localize(item, request)
    record = (
        Entity.objects.public().filter(pk=request.GET.get("entity")).first()
        if request.GET.get("entity")
        else None
    )
    return render(
        request,
        "editor/contribute.html",
        {
            "choices": [(key, tr(request, en, NE[key])) for key, en in A.choices],
            "action": action,
            "concern": action in CONCERNS,
            "form": form,
            "record": record,
            "recent": recent,
            "reviewer": bool(actions_for(request.user)),
        },
    )


@never_cache
@login_required
@require_GET
def review(request):
    actions = actions_for(request.user)
    if not actions:
        return render(request, "editor/review.html", {"denied": True}, status=403)
    status = request.GET.get("status", S.PENDING)
    if status not in S.values:
        raise Http404
    records = Proposal.objects.filter(action__in=actions, status=status).order_by(
        "created_at", "id"
    )
    page = Paginator(records, 25).get_page(request.GET.get("page", 1))
    for item in page:
        localize(item, request)
    return render(
        request,
        "editor/review.html",
        {
            "page": page,
            "status": status,
            "choices": [(key, tr(request, en, NE[key])) for key, en in S.choices],
        },
    )


def access(item, user):
    author = item.author_id == user.pk and user.is_authenticated
    reviewer = item.action in actions_for(user)
    if not author and not reviewer:
        raise Http404
    return author, reviewer and not author


def visible(item):
    ids = {item.entity_id} if item.entity_id else set()
    if item.action == A.RELATE:
        ids.add(item.payload["target"])
    return Entity.objects.public().filter(pk__in=ids).count() == len(ids)


@sensitive_post_parameters()
@never_cache
@login_required
@require_http_methods(["GET", "POST"])
def proposal(request, pk):
    error = ""
    if request.method == "POST":
        with transaction.atomic():
            item = get_object_or_404(Proposal.objects.select_for_update(), pk=pk)
            author, reviewer = access(item, request.user)
            operation = request.POST.get("operation")
            note = request.POST.get("note", "").strip()
            if item.status != S.PENDING:
                raise PermissionDenied
            if not 1 <= len(note) <= 1500 or "\0" in note:
                error = tr(
                    request,
                    "Enter a note of 1 to 1,500 characters.",
                    "१ देखि १,५०० अक्षरको टिप्पणी लेख्नुहोस्।",
                )
            elif operation == "comment":
                EditorialEvent.objects.create(
                    proposal=item, actor=request.user, event="comment", note=note
                )
                return redirect("proposal", pk=pk)
            else:
                try:
                    with transaction.atomic():
                        record_decision(item, request.user, operation, note)
                except ValidationError:
                    error = tr(
                        request,
                        "This change is stale, duplicated or cannot be released. Decline and request a new submission.",
                        "यो प्रस्ताव पुरानो, दोहोरिएको वा प्रकाशन गर्न नमिल्ने छ। अस्वीकार गरी नयाँ प्रस्ताव माग्नुहोस्।",
                    )
                else:
                    return redirect("proposal", pk=pk)
    item = get_object_or_404(Proposal, pk=pk)
    author, reviewer = access(item, request.user)
    open_record = visible(item)
    details = []
    if open_record or item.action in CONCERNS:
        fields = SubmissionForm(request, item.action).fields
        details = [
            (fields[key].label, value)
            for key, value in item.payload.items()
            if value and key in fields
        ]
    return render(
        request,
        "editor/proposal.html",
        {
            "item": localize(item, request),
            "author": author,
            "reviewer": reviewer,
            "open_record": open_record,
            "details": details,
            "error": error,
            "show_image": open_record
            and item.derivative
            and (item.status == S.PENDING or public_photo(item)),
        },
        status=400 if error else 200,
    )


def public_photo(item):
    return (
        item.status == S.APPROVED
        and Media.objects.public()
        .filter(pk=f"image-{item.pk.hex}", entity_id=item.entity_id)
        .exists()
    )


@never_cache
@require_GET
def image(request, pk):
    item = get_object_or_404(Proposal, pk=pk, action=A.MEDIA)
    if item.status == S.PENDING:
        access(item, request.user)
        if not visible(item):
            raise Http404
    elif not public_photo(item):
        raise Http404
    try:
        stream = item.derivative.open("rb")
    except (FileNotFoundError, ValueError) as exc:
        raise Http404 from exc
    return FileResponse(stream, content_type="image/jpeg", filename="photograph.jpg")
