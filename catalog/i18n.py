def tr(request, en, ne):
    return ne if getattr(request, "ne", False) else en


def context(request):
    return {"ne": getattr(request, "ne", False)}
