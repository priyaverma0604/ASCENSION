import os
import io
import json
import subprocess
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

ORIG_RESTORE = [
    ("Ascension Protection Boat Candle", "protection_boat_candle_1_png", ["/uploads/protection_boat_candle_1.png", "protection_boat_candle_1.png", "uploads/protection_boat_candle_1.png", "/uploads/webp/protection_boat_candle_1_png.webp", "protection_boat_candle_1_png.webp", "/uploads/webp/thumb/protection_boat_candle_1_png.webp"]),
    ("Ascension Love & Peace Boat Candle", "love_peace_boat_candle_jpg", ["/uploads/love_peace_boat_candle.jpg", "love_peace_boat_candle.jpg", "uploads/love_peace_boat_candle.jpg", "/uploads/webp/love_peace_boat_candle_jpg.webp", "love_peace_boat_candle_jpg.webp", "/uploads/webp/thumb/love_peace_boat_candle_jpg.webp"]),
    ("Ascension Cleansing Boat Candle", "cleansing_boat_candle_1_png", ["/uploads/cleansing_boat_candle_1.png", "cleansing_boat_candle_1.png", "uploads/cleansing_boat_candle_1.png", "/uploads/webp/cleansing_boat_candle_1_png.webp", "cleansing_boat_candle_1_png.webp", "/uploads/webp/thumb/cleansing_boat_candle_1_png.webp"]),
    ("Ascension Health Boat Candle", "health_boat_candle_jpg", ["/uploads/health_boat_candle.jpg", "health_boat_candle.jpg", "uploads/health_boat_candle.jpg", "/uploads/webp/health_boat_candle_jpg.webp", "health_boat_candle_jpg.webp", "/uploads/webp/thumb/health_boat_candle_jpg.webp"]),
    ("Ascension Abundance Boat Candle", "abundance_boat_candle_1_png", ["/uploads/abundance_boat_candle_1.png", "abundance_boat_candle_1.png", "uploads/abundance_boat_candle_1.png", "/uploads/webp/abundance_boat_candle_1_png.webp", "abundance_boat_candle_1_png.webp", "/uploads/webp/thumb/abundance_boat_candle_1_png.webp"]),
    ("Ascension Protection Wax Tablet", "protection_wax_tablet_1_png", ["/uploads/protection_wax_tablet_1.png", "protection_wax_tablet_1.png", "uploads/protection_wax_tablet_1.png", "/uploads/protection_wax_tablet_1.jpeg", "protection_wax_tablet_1.jpeg", "/uploads/webp/protection_wax_tablet_1_png.webp", "protection_wax_tablet_1_png.webp", "/uploads/webp/thumb/protection_wax_tablet_1_png.webp"]),
    ("Ascension Health Wax Tablet", "health_wax_tablet_1_png", ["/uploads/health_wax_tablet_1.png", "health_wax_tablet_1.png", "uploads/health_wax_tablet_1.png", "/uploads/health_wax_tablet_1.jpeg", "health_wax_tablet_1.jpeg", "/uploads/webp/health_wax_tablet_1_png.webp", "health_wax_tablet_1_png.webp", "/uploads/webp/thumb/health_wax_tablet_1_png.webp"]),
    ("Ascension Love & Peace Wax Tablet", "love_peace_wax_tablet_1_png", ["/uploads/love_peace_wax_tablet_1.png", "love_peace_wax_tablet_1.png", "uploads/love_peace_wax_tablet_1.png", "/uploads/love_peace_wax_tablet_1.jpeg", "love_peace_wax_tablet_1.jpeg", "/uploads/webp/love_peace_wax_tablet_1_png.webp", "love_peace_wax_tablet_1_png.webp", "/uploads/webp/thumb/love_peace_wax_tablet_1_png.webp"]),
    ("Ascension Cleansing Wax Tablet", "cleansing_wax_tablet_1_png", ["/uploads/cleansing_wax_tablet_1.png", "cleansing_wax_tablet_1.png", "uploads/cleansing_wax_tablet_1.png", "/uploads/cleansing_wax_tablet_1.jpeg", "cleansing_wax_tablet_1.jpeg", "/uploads/webp/cleansing_wax_tablet_1_png.webp", "cleansing_wax_tablet_1_png.webp", "/uploads/webp/thumb/cleansing_wax_tablet_1_png.webp"]),
    ("Ascension Abundance Wax Tablet", "abundance_wax_tablet_1_png", ["/uploads/abundance_wax_tablet_1.png", "abundance_wax_tablet_1.png", "uploads/abundance_wax_tablet_1.png", "/uploads/abundance_wax_tablet_1.jpeg", "abundance_wax_tablet_1.jpeg", "/uploads/webp/abundance_wax_tablet_1_png.webp", "abundance_wax_tablet_1_png.webp", "/uploads/webp/thumb/abundance_wax_tablet_1_png.webp"]),
]

NEW_PRODUCTS = [
    # 5 New Rectangular Wooden Floral Boat Candles
    {
        "base_name": "Ascension Protection Boat Candle",
        "new_name": "Ascension Protection Wooden Floral Boat Candle",
        "category": "Candles",
        "pricing": 475,
        "public_id": "protection_wooden_boat_candle",
        "src_file": "media_1796422596867_51f0101c.jpg",
        "extra_note": "Hand-poured into a handcrafted wooden boat tray adorned with sculpted dark floral botanicals, star anise, bay leaf, and cloves."
    },
    {
        "base_name": "Ascension Love & Peace Boat Candle",
        "new_name": "Ascension Love & Peace Wooden Floral Boat Candle",
        "category": "Candles",
        "pricing": 475,
        "public_id": "love_peace_wooden_boat_candle",
        "src_file": "media_1796422686078_28d68b00.jpg",
        "extra_note": "Hand-poured into a handcrafted wooden boat tray adorned with pink carved floral wax blooms and lustrous pearl accents."
    },
    {
        "base_name": "Ascension Cleansing Boat Candle",
        "new_name": "Ascension Cleansing Wooden Floral Boat Candle",
        "category": "Candles",
        "pricing": 475,
        "public_id": "cleansing_wooden_boat_candle",
        "src_file": "media_1796422820804_5a4cc1cd.jpg",
        "extra_note": "Hand-poured into a handcrafted wooden boat tray adorned with ivory floral wax roses, golden botanicals, and pearl accents."
    },
    {
        "base_name": "Ascension Health Boat Candle",
        "new_name": "Ascension Health Wooden Floral Boat Candle",
        "category": "Candles",
        "pricing": 475,
        "public_id": "health_wooden_boat_candle",
        "src_file": "media_1796422975796_f02b8bc1.jpg",
        "extra_note": "Hand-poured into a handcrafted wooden boat tray adorned with lush green healing floral wax blooms and pearl accents."
    },
    {
        "base_name": "Ascension Abundance Boat Candle",
        "new_name": "Ascension Abundance Wooden Herbal Boat Candle",
        "category": "Candles",
        "pricing": 475,
        "public_id": "abundance_wooden_boat_candle",
        "src_file": "media_1796423083915_e0d18885.jpg",
        "extra_note": "Hand-poured into a handcrafted wooden boat tray topped with sacred cinnamon sticks, cloves, and calming lavender botanicals."
    },
    # 5 New Flower Wax Tablets
    {
        "base_name": "Ascension Protection Wax Tablet",
        "new_name": "Ascension Protection Flower Wax Tablet",
        "category": "Wax Tablets",
        "pricing": 250,
        "public_id": "protection_flower_wax_tablet",
        "src_file": "media_1796470391176_f4c3bcaa.jpg",
        "extra_note": "Handcrafted Flower Wax Tablet with Brass Hanging Eyelet — ideal for hanging in closets, bathrooms, workplaces, bedrooms, cars, and sacred prayer spaces."
    },
    {
        "base_name": "Ascension Health Wax Tablet",
        "new_name": "Ascension Health Flower Wax Tablet",
        "category": "Wax Tablets",
        "pricing": 250,
        "public_id": "health_flower_wax_tablet",
        "src_file": "media_1796470478117_18a94672.jpg",
        "extra_note": "Handcrafted Flower Wax Tablet with Brass Hanging Eyelet — ideal for hanging in closets, bathrooms, workplaces, bedrooms, cars, and sacred prayer spaces."
    },
    {
        "base_name": "Ascension Love & Peace Wax Tablet",
        "new_name": "Ascension Love & Peace Flower Wax Tablet",
        "category": "Wax Tablets",
        "pricing": 250,
        "public_id": "love_peace_flower_wax_tablet",
        "src_file": "media_1796470487828_881e340a.jpg",
        "extra_note": "Handcrafted Flower Wax Tablet with Brass Hanging Eyelet — ideal for hanging in closets, bathrooms, workplaces, bedrooms, cars, and sacred prayer spaces."
    },
    {
        "base_name": "Ascension Cleansing Wax Tablet",
        "new_name": "Ascension Cleansing Flower Wax Tablet",
        "category": "Wax Tablets",
        "pricing": 250,
        "public_id": "cleansing_flower_wax_tablet",
        "src_file": "media_1796470499465_d59c20e5.jpg",
        "extra_note": "Handcrafted Flower Wax Tablet with Brass Hanging Eyelet — ideal for hanging in closets, bathrooms, workplaces, bedrooms, cars, and sacred prayer spaces."
    },
    {
        "base_name": "Ascension Abundance Wax Tablet",
        "new_name": "Ascension Abundance Flower Wax Tablet",
        "category": "Wax Tablets",
        "pricing": 250,
        "public_id": "abundance_flower_wax_tablet",
        "src_file": "media_1796470509464_80ca92c7.jpg",
        "extra_note": "Handcrafted Flower Wax Tablet with Brass Hanging Eyelet — ideal for hanging in closets, bathrooms, workplaces, bedrooms, cars, and sacred prayer spaces."
    }
]


def main():
    restored = []
    print("=== 1. Restoring Original 5 Boat Candles & 5 Wax Tablets from git c577c69 ===")
    for product_name, public_id, legacy_keys in ORIG_RESTORE:
        webp_data = subprocess.check_output(['git', 'show', f'c577c69:backend/uploads/webp/{public_id}.webp'])
        buf = io.BytesIO(webp_data)
        res = cloudinary.uploader.upload(
            buf,
            folder="ascension_by_sonali",
            public_id=public_id,
            overwrite=True,
            invalidate=True,
            resource_type="image"
        )
        secure_url = res["secure_url"].replace("/image/upload/", "/image/upload/f_auto,q_auto/")
        print(f"[RESTORED] {product_name} -> {secure_url}")
        restored.append({
            "product_name": product_name,
            "legacy_keys": legacy_keys,
            "secure_url": secure_url
        })

    added = []
    print("\n=== 2. Uploading 5 New Wooden Boat Candles & 5 New Flower Wax Tablets ===")
    for item in NEW_PRODUCTS:
        src_path = os.path.join(USER_UPLOADED, item["src_file"])
        with Image.open(src_path) as raw_img:
            img = ImageOps.exif_transpose(raw_img).convert("RGB")
            if max(img.size) > 1000:
                img.thumbnail((1000, 1000), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            img.save(buf, "WEBP", quality=80, method=6)
            kb = len(buf.getvalue()) / 1024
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
            print(f"[NEW UPLOAD] {item['new_name']} ({kb:.1f}KB WebP) -> {secure_url}")
            added.append({
                "base_name": item["base_name"],
                "new_name": item["new_name"],
                "category": item["category"],
                "pricing": item["pricing"],
                "extra_note": item["extra_note"],
                "secure_url": secure_url,
                "map_key": f"/uploads/{item['public_id']}.webp"
            })

    out_path = os.path.join(SCRIPT_DIR, "dual_edition_results.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"restored": restored, "added": added}, f, indent=2)
    print(f"\nSaved to {out_path}")


if __name__ == "__main__":
    main()
