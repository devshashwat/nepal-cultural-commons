import time

from django.core.cache import cache
from django.http import HttpResponse, JsonResponse
from django.utils.cache import patch_vary_headers
from django.utils.translation import override


class Boundaries:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.get_host()
        if any("\x00" in v for _, values in request.GET.lists() for v in values):
            return JsonResponse({"error": "Invalid query."}, status=400)
        request.ne = request.COOKIES.get("interface") == "ne"
        path = request.path
        try:
            size = int(request.META.get("CONTENT_LENGTH") or 0)
        except ValueError:
            return HttpResponse(status=400)
        if size > 10 * 1024 * 1024:
            return HttpResponse(status=413)
        if path.startswith("/api/answer/"):
            bucket, limit = "answer", 10
        elif path.startswith("/api/"):
            bucket, limit = "api", 120
        elif request.method == "POST":
            bucket, limit = (
                ("login", 12) if path in ("/login/", "/register/") else ("form", 40)
            )
        else:
            bucket, limit = "read", 400
        key = f"rate:{bucket}:{request.META.get('REMOTE_ADDR', '')}:{int(time.time() // 60)}"
        cache.add(key, 0, timeout=65)
        if cache.incr(key) > limit:
            response = JsonResponse(
                {"error": "Too many requests. Try again in one minute."}, status=429
            )
            response["Retry-After"] = "60"
            return response
        with override("ne" if request.ne else "en"):
            response = self.get_response(request)
        response["Content-Security-Policy"] = (
            "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; "
            "form-action 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'"
        )
        response["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
        if not path.startswith("/api/"):
            response["Cache-Control"] = "private, no-store"
            patch_vary_headers(response, ["Cookie"])
        return response
