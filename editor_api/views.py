import json
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from .models import Document

import subprocess
import os
from django.conf import settings
from django.http import FileResponse

from .latex_parser import generate_latex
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
            
            # Generate the LaTeX string
            latex_code = generate_latex(data)
            
            # 2. RUN THE ML DATA EXTRACTOR
            # This silently builds your training dataset in the background!
            extract_features_and_save(data)
            
            return JsonResponse({
                "status": "success", 
                "message": "Saved, Converted & ML Data Logged!",
                "latex": latex_code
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
            # 1. Fetch the latest document from our database
            doc = Document.objects.get(id=1)
            latex_content = generate_latex(doc.content)

            # 2. Define file paths (Saving in your project root)
            tex_filename = "output.tex"
            pdf_filename = "output.pdf"

            # 3. Write the .tex file to your disk
            with open(tex_filename, "w") as f:
                f.write(latex_content)

            # 4. Trigger the system's LaTeX compiler (pdflatex)
            # This is like running a command in your terminal automatically
            process = subprocess.run(
                ["pdflatex", "-interaction=nonstopmode", tex_filename],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE
            )

            if process.returncode == 0:
                # 5. Send the generated PDF back to the user's browser
                return FileResponse(open(pdf_filename, 'rb'), content_type='application/pdf')
            else:
                return JsonResponse({"status": "error", "message": "LaTeX Compilation Failed"}, status=500)

        except Exception as e:
            return JsonResponse({"status": "error", "message": str(e)}, status=400)

from .models import TextFormatPattern

@csrf_exempt
def reset_ai(request):
    """Deletes all training data so you can start fresh."""
    if request.method == "POST":
        TextFormatPattern.objects.all().delete()
        return JsonResponse({"message": "AI Memory Wiped. Ready for new training!"})
    return JsonResponse({"error": "POST only"}, status=400)
