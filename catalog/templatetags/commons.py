from django import template
from django.utils.html import format_html

from catalog.models import KINDS

register = template.Library()


@register.simple_tag(takes_context=True)
def t(context, en, ne):
    return ne if context.get("ne") else en


@register.simple_tag(takes_context=True)
def kind_label(context, kind):
    return KINDS.get(kind, (kind, kind))[int(bool(context.get("ne")))]


@register.simple_tag(takes_context=True)
def label(context, entity):
    return (entity.name_ne if context.get("ne") else "") or entity.name


@register.simple_tag(takes_context=True)
def desc(context, entity):
    return (entity.description_ne if context.get("ne") else "") or entity.description


@register.simple_tag
def icon(name):
    return format_html(
        '<svg class="ic" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><use href="/static/icons.svg#{}"/></svg>',
        name,
    )


@register.simple_tag(takes_context=True)
def title(context, photo):
    return (photo.title_ne if context.get("ne") else "") or photo.title


@register.filter
def split_csv(value):
    return value.split(",")
