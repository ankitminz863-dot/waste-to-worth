
import os
import json
from pathlib import Path

from flask import Flask, request, jsonify, send_from_directory
from dotenv import load_dotenv
from PIL import Image, UnidentifiedImageError
from io import BytesIO
from google import genai
from google.genai import types

# --------------------------------------------------
# PROJECT SETTINGS
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(Path(__file__).resolve().parent / ".env")

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # 10 MB

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise RuntimeError(
        "GEMINI_API_KEY is missing. Add it to backend/.env"
    )

client = genai.Client(api_key=API_KEY)

MODEL_NAME = "gemini-3.5-flash-lite"

ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}

# --------------------------------------------------
# WEBSITE ROUTES
# --------------------------------------------------

@app.route("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/style.css")
def stylesheet():
    return send_from_directory(BASE_DIR, "style.css")


@app.route("/script.js")
def javascript():
    return send_from_directory(BASE_DIR, "script.js")


# --------------------------------------------------
# AI IMAGE RECOGNITION
# --------------------------------------------------

@app.route("/api/recognize", methods=["POST"])
def recognize_waste():

    if "image" not in request.files:
        return jsonify({
            "success": False,
            "error": "Please upload an image."
        }), 400

    image_file = request.files["image"]

    if not image_file.filename:
        return jsonify({
            "success": False,
            "error": "No image selected."
        }), 400

    image_bytes = image_file.read()

    if not image_bytes:
        return jsonify({
            "success": False,
            "error": "The uploaded image is empty."
        }), 400

    if len(image_bytes) > 10 * 1024 * 1024:
        return jsonify({
            "success": False,
            "error": "Image must be smaller than 10 MB."
        }), 413

    # Verify that the uploaded file is a real image.
    try:
        image = Image.open(BytesIO(image_bytes))
        image.verify()

        mime_type = Image.MIME.get(image.format)

        if mime_type not in ALLOWED_MIME_TYPES:
            return jsonify({
                "success": False,
                "error": "Only JPG, PNG and WEBP images are supported."
            }), 400

    except (UnidentifiedImageError, OSError, ValueError):
        return jsonify({
            "success": False,
            "error": "This file is not a valid image."
        }), 400

    prompt = """
You are WasteWala, an AI assistant that identifies waste materials
and suggests creative reuse.

Examine the uploaded image carefully.

Choose exactly one category from this list:
plastic, cardboard, cloth, glass, paper, metal, e_waste, organic, other.

Rules:
- Identify the main visible waste object.
- Do not guess if the image is unclear.
- If no waste material can be identified, use category "other".
- Confidence must be a number from 0 to 1.
- Keep the description short and factual.
- Do not claim that an object is recyclable if you cannot tell.

Return ONLY valid JSON in this exact structure:
{
  "category": "plastic",
  "object": "plastic bottle",
  "confidence": 0.95,
  "description": "A used transparent plastic bottle."
}
"""

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=[
                prompt,
                types.Part.from_bytes(
                    data=image_bytes,
                    mime_type=mime_type
                )
            ],
            config=types.GenerateContentConfig(
                temperature=0,
max_output_tokens=120,
                response_mime_type="application/json",
                response_schema={
                    "type": "OBJECT",
                    "properties": {
                        "category": {
                            "type": "STRING",
                            "enum": [
                                "plastic", "cardboard", "cloth", "glass",
                                "paper", "metal", "e_waste", "organic", "other"
                            ]
                        },
                        "object": {"type": "STRING"},
                        "confidence": {"type": "NUMBER"},
                        "description": {"type": "STRING"}
                    },
                    "required": [
                        "category", "object", "confidence", "description"
                    ]
                }
            )
        )

        result = json.loads(response.text)

        category = result.get("category", "other")
        confidence = float(result.get("confidence", 0))

        if category not in [
            "plastic", "cardboard", "cloth", "glass",
            "paper", "metal", "e_waste", "organic", "other"
        ]:
            category = "other"

        confidence = max(0.0, min(1.0, confidence))

        return jsonify({
            "success": True,
            "category": category,
            "object": str(result.get("object", "Unknown object")),
            "confidence": confidence,
            "description": str(result.get("description", "")),
            "needs_review": confidence < 0.65
        })

    except Exception as error:
        print("Gemini error:", str(error))

        return jsonify({
            "success": False,
            "error": "AI recognition failed. Please try again."
        }), 500


# --------------------------------------------------
# ERROR HANDLERS
# --------------------------------------------------

@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "success": False,
        "error": "Image must be smaller than 10 MB."
    }), 413


if __name__ == "__main__":
    app.run(debug=True, port=5000)
