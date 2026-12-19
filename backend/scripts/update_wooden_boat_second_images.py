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

UPLOAD_DIR = r"C:\Users\Dell\.gemini\antigravity\brain\6522ba4a-1026-423b-a7ff-ffb887706b99\.user_uploaded"
OUT_JSON = r"C:\Users\Dell\.gemini\antigravity\brain\6522ba4a-1026-423b-a7ff-ffb887706b99\scratch\wooden_boat_second_images.json"

TARGETS = [
    {
        "file": "media_1797705104875_3f7c1564.jpg",
        "id": "6b140510237658cb629ed33f",
        "name": "Ascension Love & Peace Wooden Floral Boat Candle",
        "public_id": "love_peace_wooden_boat_candle_2",
    },
    {
        "file": "media_1797705115275_246ffb6b.jpg",
        "id": "6b140510237658cb629ed33e",
        "name": "Ascension Protection Wooden Floral Boat Candle",
        "public_id": "protection_wooden_boat_candle_2",
    },
    {
        "file": "media_1797705129942_c7363b7b.jpg",
        "id": "6b140510237658cb629ed340",
        "name": "Ascension Cleansing Wooden Floral Boat Candle",
        "public_id": "cleansing_wooden_boat_candle_2",
    },
    {
        "file": "media_1797705146112_ff095506.jpg",
        "id": "6b140510237658cb629ed341",
        "name": "Ascension Health Wooden Floral Boat Candle",
        "public_id": "health_wooden_boat_candle_2",
    },
]


def to_webp_bytes(filepath, max_dim=1000, quality=80):
    with Image.open(filepath) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        if max(img.size) > max_dim:
            img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=quality, method=6)
        return buf.getvalue()


def main():
    results = []
    for idx, item in enumerate(TARGETS, 1):
        filepath = os.path.join(UPLOAD_DIR, item["file"])
        webp_bytes = to_webp_bytes(filepath)
        kb = len(webp_bytes) / 1024.0

        res = cloudinary.uploader.upload(
            io.BytesIO(webp_bytes),
            folder="ascension_by_sonali",
            public_id=item["public_id"],
            resource_type="image",
            format="webp",
            overwrite=True,
            invalidate=True,
        )
        secure_url = res["secure_url"].replace("/image/upload/", "/image/upload/f_auto,q_auto/")
        print(f"[{idx}/4] {item['name']} ({kb:.1f}KB WebP) -> {secure_url}")
        results.append({
            "id": item["id"],
            "name": item["name"],
            "second_image": secure_url,
            "kb": round(kb, 1),
        })

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print("Done uploading 4 Wooden Boat Candle second images.")


if __name__ == "__main__":
    main()
