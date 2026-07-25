from django.urls import path, include
from django.http import HttpResponse
from pathlib import Path

urlpatterns = [
    path("api/v1/", include("api.urls")),
]

# Serve frontend index.html for all non-API routes (SPA catch-all)
dist_index = Path(__file__).resolve().parent.parent.parent / "dist" / "index.html"

def serve_frontend(request):
    if dist_index.exists():
        return HttpResponse(dist_index.read_text(), content_type="text/html")
    return HttpResponse("BridgeWay Dual-Portal Engine API is running. Frontend not built yet.", content_type="text/plain")

# Catch-all pattern at the end
urlpatterns += [
    path("", serve_frontend),
    path("<path:path>", serve_frontend),
]
