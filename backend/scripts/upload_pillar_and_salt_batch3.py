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
OUT_JSON = r"C:\Users\Dell\.gemini\antigravity\brain\6522ba4a-1026-423b-a7ff-ffb887706b99\scratch\batch3_pillar_salt.json"

TARGETS = [
    {
        "kind": "new_pillar",
        "file": "media_1797710272572_f8e2e518.png",
        "name": "Ascension Health Pillar Candle",
        "public_id": "health_pillar_candle",
    },
    {
        "kind": "new_pillar",
        "file": "media_1797710302086_c3ac588b.png",
        "name": "Ascension Love & Peace Pillar Candle",
        "public_id": "love_peace_pillar_candle",
    },
    {
        "kind": "new_pillar",
        "file": "media_1797710705636_b1100c91.jpg",
        "name": "Ascension Abundance Pillar Candle",
        "public_id": "abundance_pillar_candle",
    },
    {
        "kind": "second_image",
        "file": "media_1797711135498_cc05af6d.jpg",
        "id": "6a9c71d4e6cc494d4ee4aa27",
        "name": "Ascension Cleansing Bath Salt",
        "public_id": "cleansing_bath_salt_2",
    },
]


def to_webp_bytes(filepath, max_dim=1000, quality=80):
    with Image.open(filepath) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "LA", "P"):
            bg = Image.new("RGB", img.size, (255, 255, 255))
            if img.mode != "RGBA":
                img = img.convert("RGBA")
            bg.paste(img, mask=img.split()[3])
            img = bg
        elif img.mode != "RGB":
            img = img.convert("RGB")
        if max(img.size) > max_dim:
            img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=quality, method=6)
        return buf.getvalue()


def main():
    # Clean up the previously attached health_candle_2 from Cloudinary
    try:
        del_res = cloudinary.uploader.destroy("ascension_by_sonali/health_candle_2", invalidate=True)
        print("Cleaned old health_candle_2 from Cloudinary:", del_res)
    except Exception as e:
        print("Note removing health_candle_2:", e)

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
        print(f"[{idx}/{len(TARGETS)}] {item['name']} ({kb:.1f}KB WebP) -> {secure_url}")
        results.append({**item, "url": secure_url, "kb": round(kb, 1)})

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print("Done uploading batch 3.")


if __name__ == "__main__":
    main()
