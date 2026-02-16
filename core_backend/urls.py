from django.contrib import admin
from django.urls import path
from django.http import JsonResponse

from editor_api.views import export_pdf, reset_ai, save_document, get_suggestion

# This is our test bridge. When React knocks on this door, Django sends this JSON reply.
def test_bridge(request):
    return JsonResponse({"message": "The connection to Django is successful!"})

urlpatterns = [
    path('admin/', admin.site.urls),
    # We are creating a custom URL at localhost:8000/api/test/
    path('api/test/', test_bridge), 
    path('api/save/', save_document),
    path('api/suggest/', get_suggestion),
    path('api/export/', export_pdf),
    path('api/reset/', reset_ai),
]