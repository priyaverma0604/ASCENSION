import os
import io
import json
import fitz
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

PDF_PATH = r"C:\Users\Dell\.gemini\antigravity\brain\6522ba4a-1026-423b-a7ff-ffb887706b99\.user_uploaded\media_1797689426204_23bdd42c.pdf"
OUT_JSON = r"C:\Users\Dell\.gemini\antigravity\brain\6522ba4a-1026-423b-a7ff-ffb887706b99\scratch\pdf_second_images_results.json"

# Exact verified mapping from 44-page PDF -> Existing Website Product (_id, name, public_id)
MATCHES = [
    # Camphor Cones (P1-P4; P5 is an extra cream cone not on website)
    {"page": 1,  "id": "6aa186138d960b619b184bbc", "name": "Ascension Protection Camphor Cone",              "public_id": "protection_camphor_cone_2"},
    {"page": 2,  "id": "6aa186138d960b619b184bbb", "name": "Ascension Cleansing Camphor Cone",               "public_id": "cleansing_camphor_cone_2"},
    {"page": 3,  "id": "6aa186138d960b619b184bbe", "name": "Ascension Love & Peace Camphor Cone",            "public_id": "love_peace_camphor_cone_2"},
    {"page": 4,  "id": "6aa186138d960b619b184bbd", "name": "Ascension Abundance Camphor Cone",               "public_id": "abundance_camphor_cone_2"},

    # Bath Salt Pouches & Pocha Salt (P6, P7, P9; P8 is alternate Health Salt pouch)
    {"page": 6,  "id": "6a9c71d4e6cc494d4ee4aa29", "name": "Ascension Protection Salt",                      "public_id": "protection_bath_salt_2"},
    {"page": 7,  "id": "6a9c71d4e6cc494d4ee4aa2a", "name": "Ascension Health Salt",                          "public_id": "health_bath_salt_2"},
    {"page": 9,  "id": "6aa3d0981d89885b0f4bac13", "name": "Ascension Pocha Salt",                           "public_id": "pocha_salt_2"},

    # Bath Salt Glass Jars (P10-P13)
    {"page": 10, "id": "6afc287cdb8a798c46dc6ba4", "name": "Ascension Abundance Bath Salt (Glass Jar)",      "public_id": "abundance_bath_salt_jar_2"},
    {"page": 11, "id": "6afc2880db8a798c46dc6ba6", "name": "Ascension Love & Peace Bath Salt (Glass Jar)",   "public_id": "love_peace_bath_salt_jar_2"},
    {"page": 12, "id": "6afc2883db8a798c46dc6ba8", "name": "Ascension Cleansing Bath Salt (Glass Jar)",      "public_id": "cleansing_bath_salt_jar_2"},
    {"page": 13, "id": "6afc2887db8a798c46dc6bab", "name": "Ascension Protection Bath Salt (Glass Jar)",     "public_id": "protection_bath_salt_jar_2"},

    # Healing Camphor Glass Jars (P14-P18)
    {"page": 14, "id": "6a9c71d4e6cc494d4ee4aa2f", "name": "Ascension Health Camphor",                       "public_id": "health_camphor_2"},
    {"page": 15, "id": "6a9c71d4e6cc494d4ee4aa2d", "name": "Ascension Abundance Camphor",                    "public_id": "abundance_camphor_2"},
    {"page": 16, "id": "6a9c71d4e6cc494d4ee4aa30", "name": "Ascension Love & Peace Camphor",                 "public_id": "love_peace_camphor_2"},
    {"page": 17, "id": "6a9c71d4e6cc494d4ee4aa2c", "name": "Ascension Cleansing Camphor",                    "public_id": "cleansing_camphor_2"},
    {"page": 18, "id": "6a9c71d4e6cc494d4ee4aa2e", "name": "Ascension Protection Camphor",                   "public_id": "protection_camphor_2"},

    # Boat Candles (P22, P23, P24, P25; P19/P20/P21 do not match existing website products)
    {"page": 22, "id": "6aa1620892627871c199b2c5", "name": "Ascension Abundance Boat Candle",                "public_id": "abundance_boat_candle_2"},
    {"page": 23, "id": "6aa16cc936ebd07851469771", "name": "Ascension Health Boat Candle",                   "public_id": "health_boat_candle_2"},
    {"page": 24, "id": "6b140511237658cb629ed342", "name": "Ascension Abundance Wooden Herbal Boat Candle",  "public_id": "abundance_wooden_boat_candle_2"},
    {"page": 25, "id": "6b140510237658cb629ed33e", "name": "Ascension Protection Wooden Floral Boat Candle", "public_id": "protection_wooden_boat_candle_2"},

    # Flower Wax Tablets (P26-P30)
    {"page": 26, "id": "6b140511237658cb629ed346", "name": "Ascension Cleansing Flower Wax Tablet",          "public_id": "cleansing_flower_wax_tablet_2"},
    {"page": 27, "id": "6b140511237658cb629ed347", "name": "Ascension Abundance Flower Wax Tablet",          "public_id": "abundance_flower_wax_tablet_2"},
    {"page": 28, "id": "6b140511237658cb629ed345", "name": "Ascension Love & Peace Flower Wax Tablet",       "public_id": "love_peace_flower_wax_tablet_2"},
    {"page": 29, "id": "6b140511237658cb629ed344", "name": "Ascension Health Flower Wax Tablet",             "public_id": "health_flower_wax_tablet_2"},
    {"page": 30, "id": "6b140511237658cb629ed343", "name": "Ascension Protection Flower Wax Tablet",         "public_id": "protection_flower_wax_tablet_2"},

    # Intention Candles (P33-P36; P31/P32/P42/P44 not on site; P43 duplicate of P35)
    {"page": 33, "id": "6a9c71d4e6cc494d4ee4aa38", "name": "Ascension Cleansing Candle",                     "public_id": "cleansing_candle_2"},
    {"page": 34, "id": "6a9c71d4e6cc494d4ee4aa37", "name": "Ascension Protection Candle",                    "public_id": "protection_candle_2"},
    {"page": 35, "id": "6a9c71d4e6cc494d4ee4aa36", "name": "Ascension Abundance Candle",                     "public_id": "abundance_candle_2"},
    {"page": 36, "id": "6a9c71d4e6cc494d4ee4aa3a", "name": "Ascension Love & Peace Candle",                  "public_id": "love_peace_candle_2"},

    # Original Oval Wax Tablets (P37-P41)
    {"page": 37, "id": "6aa15f9ea57314649e38cfde", "name": "Ascension Abundance Wax Tablet",                 "public_id": "abundance_wax_tablet_2"},
    {"page": 38, "id": "6aa15f9ea57314649e38cfd8", "name": "Ascension Cleansing Wax Tablet",                 "public_id": "cleansing_wax_tablet_2"},
    {"page": 39, "id": "6aa15f9ea57314649e38cfdb", "name": "Ascension Love & Peace Wax Tablet",              "public_id": "love_peace_wax_tablet_2"},
    {"page": 40, "id": "6aa15f9ea57314649e38cfd5", "name": "Ascension Health Wax Tablet",                    "public_id": "health_wax_tablet_2"},
    {"page": 41, "id": "6aa15f9ea57314649e38cfd2", "name": "Ascension Protection Wax Tablet",                "public_id": "protection_wax_tablet_2"},
]


def to_webp_bytes(raw_bytes, max_dim=1000, quality=80):
    with Image.open(io.BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        if max(img.size) > max_dim:
            img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=quality, method=6)
        return buf.getvalue()


def main():
    doc = fitz.open(PDF_PATH)
    results = []

    for idx, item in enumerate(MATCHES, 1):
        page = doc[item["page"] - 1]
        imgs = page.get_images(full=True)
        if not imgs:
            raise RuntimeError(f"No embedded image on PDF page {item['page']}")
        xref = imgs[0][0]
        raw = doc.extract_image(xref)["image"]
        webp_bytes = to_webp_bytes(raw)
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
        print(f"[{idx:02d}/{len(MATCHES)}] P{item['page']:02d} -> {item['name']} ({kb:.1f}KB WebP) -> {secure_url}")
        results.append({
            "page": item["page"],
            "id": item["id"],
            "name": item["name"],
            "second_image": secure_url,
            "kb": round(kb, 1),
        })

    doc.close()
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"Done. Uploaded {len(results)} optimized WebP second images to Cloudinary ({cloudinary.config().cloud_name}).")


if __name__ == "__main__":
    main()
