import os
import io
import json
from PIL import Image, ImageOps
from dotenv import load_dotenv
import cloudinary
import cloudinary.uploader

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(BASE_DIR, ".env"))

cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True,
)

BRAIN_DIR = r"C:\Users\Dell\.gemini\antigravity\brain\6522ba4a-1026-423b-a7ff-ffb887706b99"
OUT_JSON = os.path.join(BRAIN_DIR, "scratch", "healing_oils_results.json")

OILS = [
    {
        "id": "6a9c71d4e6cc494d4ee4aa32",
        "name": "Ascension Abundance Oil",
        "file": "abundance_oil_clean_1797718215670.jpg",
        "public_id": "abundance_oil_2",
    },
    {
        "id": "6a9c71d4e6cc494d4ee4aa31",
        "name": "Ascension Cleansing Oil",
        "file": "cleansing_oil_studio_white_1797718236474.jpg",
        "public_id": "cleansing_oil_2",
    },
    {
        "id": "6a9c71d4e6cc494d4ee4aa34",
        "name": "Ascension Health Oil",
        "file": "health_oil_studio_1797718232832.jpg",
        "public_id": "health_oil_2",
    },
    {
        "id": "6a9c71d4e6cc494d4ee4aa35",
        "name": "Ascension Love & Peace Oil",
        "file": "love_peace_oil_studio_1797718231170.jpg",
        "public_id": "love_peace_oil_2",
    },
    {
        "id": "6a9c71d4e6cc494d4ee4aa33",
        "name": "Ascension Protection Oil",
        "file": "protection_oil_white_bg_1797718220776.jpg",
        "public_id": "protection_oil_2",
    },
]


def to_webp_bytes(filepath, max_dim=1000, quality=80):
    with Image.open(filepath) as img:
        img = ImageOps.exif_transpose(img).convert("RGB")
        if max(img.size) > max_dim:
            img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=quality, method=6)
        return buf.getvalue()


def main():
    results = []
    for idx, p in enumerate(OILS, 1):
        webp_bytes = to_webp_bytes(os.path.join(BRAIN_DIR, p["file"]))
        kb = len(webp_bytes) / 1024.0
        res = cloudinary.uploader.upload(
            io.BytesIO(webp_bytes),
            folder="ascension_by_sonali",
            public_id=p["public_id"],
            resource_type="image",
            format="webp",
            overwrite=True,
            invalidate=True,
        )
        url = res["secure_url"].replace("/image/upload/", "/image/upload/f_auto,q_auto/")
        print(f"[{idx}/5] {p['name']} ({kb:.1f}KB WebP) -> {url}")
        results.append({**p, "white_url": url, "kb": round(kb, 1)})

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)


if __name__ == "__main__":
    main()
