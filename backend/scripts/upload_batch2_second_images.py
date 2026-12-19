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
OUT_JSON = r"C:\Users\Dell\.gemini\antigravity\brain\6522ba4a-1026-423b-a7ff-ffb887706b99\scratch\batch2_second_images.json"

TARGETS = [
    {
        "file": "media_1797708293743_c93eb17f.jpg",
        "id": "6afc288ddb8a798c46dc6bae",
        "name": "Ascension Health Bath Salt (Glass Jar)",
        "public_id": "health_bath_salt_jar_2",
    },
    {
        "file": "media_1797708315617_15f09733.jpg",
        "id": "6b140511237658cb629ed343",
        "name": "Ascension Protection Flower Wax Tablet",
        "public_id": "protection_flower_wax_tablet_2",
    },
    {
        "file": "media_1797708627348_0e824c78.png",
        "id": "6aa186138d960b619b184bbb",
        "name": "Ascension Cleansing Camphor Cone",
        "public_id": "cleansing_camphor_cone_2",
    },
    {
        "file": "media_1797709067720_3cf44459.png",
        "id": "6a9c71d4e6cc494d4ee4aa39",
        "name": "Ascension Health Candle",
        "public_id": "health_candle_2",
    },
    {
        "file": "media_1797709545316_15c200f9.jpg",
        "id": "6a9c71d4e6cc494d4ee4aa2b",
        "name": "Ascension Love & Peace Salt",
        "public_id": "love_peace_bath_salt_2",
    },
    {
        "file": "media_1797709564405_349d37a4.jpg",
        "id": "6a9c71d4e6cc494d4ee4aa28",
        "name": "Ascension Abundance Bath Salt",
        "public_id": "abundance_bath_salt_2",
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
        results.append({
            "id": item["id"],
            "name": item["name"],
            "second_image": secure_url,
            "kb": round(kb, 1),
        })

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"Done uploading {len(results)} optimized WebP images.")


if __name__ == "__main__":
    main()
