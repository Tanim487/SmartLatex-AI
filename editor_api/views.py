import json
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .models import Document

import subprocess
import os
from django.conf import settings
from django.http import FileResponse

from .latex_parser import generate_latex, parse_node
from .ml_feature_extractor import extract_features_and_save
from .ml_engine import predict_format

@csrf_exempt
def save_document(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)

            # Save the raw document
            doc, created = Document.objects.get_or_create(id=1)
            doc.content = data
            doc.save()

            # Generate only the body content for frontend preview
            root = data.get("root", {})
            latex_body = parse_node(root)

            # Run ML data extractor
            extract_features_and_save(data)

            return JsonResponse({
                "status": "success",
                "message": "Saved, Converted & ML Data Logged!",
                "latex": latex_body
            })
        except Exception as e:
            return JsonResponse({"status": "error", "message": str(e)}, status=400)

    return JsonResponse({"message": "Please send a POST request."})


import json
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .ml_engine import predict_format

@csrf_exempt
def get_suggestion(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            text = data.get("text", "")
            
            if not text.strip():
                return JsonResponse({"suggestion": ""})
            
            # 1. Catch BOTH the prediction and the confidence score
            prediction, confidence = predict_format(text)
            
            # 2. Only send the suggestion if the AI is > 80% sure
            # Otherwise, tell the user it's still learning/thinking
            if confidence > 0.8:
                return JsonResponse({
                    "suggestion": prediction,
                    "confidence": round(confidence * 100, 2)
                })
            else:
                return JsonResponse({
                    "suggestion": "Analyzing patterns...",
                    "confidence": round(confidence * 100, 2)
                })
                
        except Exception as e:
            return JsonResponse({"error": str(e)}, status=400)
            
    return JsonResponse({"error": "POST only"}, status=400)

@csrf_exempt
def export_pdf(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
            doc_config = data.get('docConfig', {})

            # Fetch the latest document from database
            doc = Document.objects.get(id=1)
            latex_content = generate_latex(doc.content, doc_config)

            # Define file paths
            tex_filename = "output.tex"
            pdf_filename = "output.pdf"

            # Write the .tex file
            with open(tex_filename, "w") as f:
                f.write(latex_content)

            # Run pdflatex twice (for TOC and references)
            for _ in range(2):
                process = subprocess.run(
                    ["pdflatex", "-interaction=nonstopmode", tex_filename],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    timeout=30
                )

            if process.returncode == 0 and os.path.exists(pdf_filename):
                response = FileResponse(open(pdf_filename, 'rb'), content_type='application/pdf')
                response['Content-Disposition'] = 'attachment; filename="document.pdf"'
                return response
            else:
                error_msg = process.stderr.decode('utf-8') if process.stderr else "Unknown compilation error"
                return JsonResponse({"status": "error", "message": f"LaTeX Compilation Failed: {error_msg}"}, status=500)

        except Document.DoesNotExist:
            return JsonResponse({"status": "error", "message": "No document found. Please save your document first."}, status=404)
        except subprocess.TimeoutExpired:
            return JsonResponse({"status": "error", "message": "PDF compilation timed out"}, status=500)
        except Exception as e:
            return JsonResponse({"status": "error", "message": str(e)}, status=400)

    return JsonResponse({"error": "POST only"}, status=400)

from .models import TextFormatPattern

@csrf_exempt
def reset_ai(request):
    """Deletes all training data so you can start fresh."""
    if request.method == "POST":
        TextFormatPattern.objects.all().delete()
        return JsonResponse({"message": "AI Memory Wiped. Ready for new training!"})
    return JsonResponse({"error": "POST only"}, status=400)
