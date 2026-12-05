import os
import io
import json
import dotenv
from PIL import Image, ImageOps
import cloudinary
import cloudinary.uploader

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, '../..'))
dotenv.load_dotenv(os.path.join(ROOT_DIR, 'backend', '.env'))

cloudinary.config(
    cloud_name=os.getenv('CLOUDINARY_CLOUD_NAME'),
    api_key=os.getenv('CLOUDINARY_API_KEY'),
    api_secret=os.getenv('CLOUDINARY_API_SECRET')
)

USER_UPLOADED = r"C:\Users\Dell\.gemini\antigravity\brain\6522ba4a-1026-423b-a7ff-ffb887706b99\.user_uploaded"

FLOWER_TABLETS = [
    {
        "key": "protection",
        "product_name": "Ascension Protection Wax Tablet",
        "src_file": "media_1796470391176_f4c3bcaa.jpg",
        "public_id": "protection_wax_tablet_1_png",
        "legacy_keys": [
            "/uploads/protection_wax_tablet_1.png",
            "protection_wax_tablet_1.png",
            "uploads/protection_wax_tablet_1.png",
            "/uploads/protection_wax_tablet_1.jpeg",
            "protection_wax_tablet_1.jpeg",
            "/uploads/webp/protection_wax_tablet_1_png.webp",
            "protection_wax_tablet_1_png.webp",
            "/uploads/webp/thumb/protection_wax_tablet_1_png.webp"
        ]
    },
    {
        "key": "health",
        "product_name": "Ascension Health Wax Tablet",
        "src_file": "media_1796470478117_18a94672.jpg",
        "public_id": "health_wax_tablet_1_png",
        "legacy_keys": [
            "/uploads/health_wax_tablet_1.png",
            "health_wax_tablet_1.png",
            "uploads/health_wax_tablet_1.png",
            "/uploads/health_wax_tablet_1.jpeg",
            "health_wax_tablet_1.jpeg",
            "/uploads/webp/health_wax_tablet_1_png.webp",
            "health_wax_tablet_1_png.webp",
            "/uploads/webp/thumb/health_wax_tablet_1_png.webp"
        ]
    },
    {
        "key": "love_peace",
        "product_name": "Ascension Love & Peace Wax Tablet",
        "src_file": "media_1796470487828_881e340a.jpg",
        "public_id": "love_peace_wax_tablet_1_png",
        "legacy_keys": [
            "/uploads/love_peace_wax_tablet_1.png",
            "love_peace_wax_tablet_1.png",
            "uploads/love_peace_wax_tablet_1.png",
            "/uploads/love_peace_wax_tablet_1.jpeg",
            "love_peace_wax_tablet_1.jpeg",
            "/uploads/webp/love_peace_wax_tablet_1_png.webp",
            "love_peace_wax_tablet_1_png.webp",
            "/uploads/webp/thumb/love_peace_wax_tablet_1_png.webp"
        ]
    },
    {
        "key": "cleansing",
        "product_name": "Ascension Cleansing Wax Tablet",
        "src_file": "media_1796470499465_d59c20e5.jpg",
        "public_id": "cleansing_wax_tablet_1_png",
        "legacy_keys": [
            "/uploads/cleansing_wax_tablet_1.png",
            "cleansing_wax_tablet_1.png",
            "uploads/cleansing_wax_tablet_1.png",
            "/uploads/cleansing_wax_tablet_1.jpeg",
            "cleansing_wax_tablet_1.jpeg",
            "/uploads/webp/cleansing_wax_tablet_1_png.webp",
            "cleansing_wax_tablet_1_png.webp",
            "/uploads/webp/thumb/cleansing_wax_tablet_1_png.webp"
        ]
    },
    {
        "key": "abundance",
        "product_name": "Ascension Abundance Wax Tablet",
        "src_file": "media_1796470509464_80ca92c7.jpg",
        "public_id": "abundance_wax_tablet_1_png",
        "legacy_keys": [
            "/uploads/abundance_wax_tablet_1.png",
            "abundance_wax_tablet_1.png",
            "uploads/abundance_wax_tablet_1.png",
            "/uploads/abundance_wax_tablet_1.jpeg",
            "abundance_wax_tablet_1.jpeg",
            "/uploads/webp/abundance_wax_tablet_1_png.webp",
            "abundance_wax_tablet_1_png.webp",
            "/uploads/webp/thumb/abundance_wax_tablet_1_png.webp"
        ]
    }
]


def main():
    results = []
    for item in FLOWER_TABLETS:
        src_path = os.path.join(USER_UPLOADED, item["src_file"])
        if not os.path.exists(src_path):
            raise FileNotFoundError(f"Missing {src_path}")

        orig_kb = os.path.getsize(src_path) / 1024
        with Image.open(src_path) as raw_img:
            img = ImageOps.exif_transpose(raw_img).convert("RGB")
            if max(img.size) > 1000:
                img.thumbnail((1000, 1000), Image.Resampling.LANCZOS)

            buf = io.BytesIO()
            img.save(buf, "WEBP", quality=80, method=6)
            webp_kb = len(buf.getvalue()) / 1024
            buf.seek(0)

            res = cloudinary.uploader.upload(
                buf,
                folder="ascension_by_sonali",
                public_id=item["public_id"],
                overwrite=True,
                invalidate=True,
                resource_type="image"
            )
            secure_url = res["secure_url"].replace("/image/upload/", "/image/upload/f_auto,q_auto/")
            print(f"[{item['key'].upper()}] {orig_kb:.1f}KB JPEG -> {webp_kb:.1f}KB WebP ({img.size[0]}x{img.size[1]}) -> {secure_url}")
            results.append({
                "product_name": item["product_name"],
                "legacy_keys": item["legacy_keys"],
                "secure_url": secure_url
            })

    out_path = os.path.join(SCRIPT_DIR, "flower_tablets_upload_results.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"Saved results to {out_path}")


if __name__ == "__main__":
    main()
