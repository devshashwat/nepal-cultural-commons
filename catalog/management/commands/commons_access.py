"""Local operator role assignment. No web endpoint can grant privileges."""

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand, CommandError

from catalog.editor import ROLES
from catalog.models import Entity


class Command(BaseCommand):
    help = "Grant or revoke editorial privileges or stewardship after offline checks"

    def add_arguments(self, parser):
        parser.add_argument("username")
        parser.add_argument("role", choices=[*ROLES, "steward"])
        parser.add_argument("--entity", help="Required record ID for a steward")
        parser.add_argument("--revoke", action="store_true")

    def handle(self, *args, **options):
        user = (
            get_user_model()
            .objects.filter(username=options["username"], is_active=True)
            .first()
        )
        if user is None:
            raise CommandError("Active account required")
        role = options["role"]
        if role == "steward":
            record = Entity.objects.filter(pk=options["entity"]).first()
            if record is None:
                raise CommandError("Supply a valid --entity for stewardship")
            update = (
                record.stewards.remove if options["revoke"] else record.stewards.add
            )
        else:
            if options["entity"]:
                raise CommandError("Only stewardship can be scoped to an entity")
            group, _ = Group.objects.get_or_create(name=role)
            update = group.user_set.remove if options["revoke"] else group.user_set.add
        update(user)
        self.stdout.write(self.style.SUCCESS("Role membership updated"))
