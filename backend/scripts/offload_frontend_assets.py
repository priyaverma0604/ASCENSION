import os
import re
import io
import json
from concurrent.futures import ThreadPoolExecutor, as_completed
from PIL import Image, ImageOps
from dotenv import load_dotenv
import cloudinary
import cloudinary.uploader

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ROOT_DIR = os.path.abspath(os.path.join(BASE_DIR, ".."))
FRONTEND_SRC = os.path.join(ROOT_DIR, "frontend", "src")
ASSETS_DIR = os.path.join(FRONTEND_SRC, "assets")
SITE_ASSETS_JS = os.path.join(FRONTEND_SRC, "data", "siteAssets.js")
MAP_OUT_JSON = r"C:\Users\Dell/.gemini/antigravity/brain/6522ba4a-1026-423b-a7ff-ffb887706b99/scratch/site_assets_map.json"

load_dotenv(os.path.join(BASE_DIR, ".env"))
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True,
)

IMPORT_RE = re.compile(r"^import\s+(\w+)\s+from\s+['\"](\.[^'\"]*assets/[^'\"]+)['\"];?\s*$")

LARGE_KEYWORDS = ("bg", "banner", "watermark", "hero", "who_we_are", "reach_out", "sunrise")


def make_const_name(rel_from_assets):
    base = os.path.splitext(rel_from_assets)[0]
    clean = re.sub(r"[^a-zA-Z0-9]+", "_", base).strip("_").upper()
    return f"ASSET_{clean}"


def make_public_id(rel_from_assets):
    base = os.path.splitext(rel_from_assets)[0]
    return re.sub(r"[^a-zA-Z0-9_/-]+", "_", base).replace("\\", "/").strip("/")


def to_webp_bytes(filepath, rel_from_assets):
    is_large = any(k in rel_from_assets.lower() for k in LARGE_KEYWORDS)
    max_dim = 1400 if is_large else 900
    quality = 82 if ("logo" in rel_from_assets.lower() or "watermark" in rel_from_assets.lower()) else 80

    with Image.open(filepath) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode == "P":
            img = img.convert("RGBA" if "transparency" in img.info else "RGB")
        elif img.mode == "LA":
            img = img.convert("RGBA")
        elif img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")

        if max(img.size) > max_dim:
            img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=quality, method=6)
        return buf.getvalue()


def scan_imports():
    file_imports = {}  # js_path -> list of (full_line, var_name, rel_import, abs_asset_path, rel_from_assets)
    unique_assets = {}  # rel_from_assets -> abs_asset_path

    for root, _, files in os.walk(FRONTEND_SRC):
        for fname in files:
            if not fname.endswith((".jsx", ".js")):
                continue
            fpath = os.path.join(root, fname)
            with open(fpath, "r", encoding="utf-8") as f:
                lines = f.readlines()

            matches = []
            for line in lines:
                m = IMPORT_RE.match(line.rstrip("\r\n"))
                if m:
                    var_name, rel_import = m.group(1), m.group(2)
                    abs_asset = os.path.normpath(os.path.join(os.path.dirname(fpath), rel_import))
                    if not os.path.exists(abs_asset):
                        raise FileNotFoundError(f"Asset not found for {fpath}: {abs_asset}")
                    rel_from_assets = os.path.relpath(abs_asset, ASSETS_DIR).replace("\\", "/")
                    unique_assets[rel_from_assets] = abs_asset
                    matches.append((line.rstrip("\r\n"), var_name, rel_import, rel_from_assets))
            if matches:
                file_imports[fpath] = matches

    return file_imports, unique_assets


def upload_one(rel_from_assets, abs_asset):
    raw_kb = os.path.getsize(abs_asset) / 1024.0
    webp_bytes = to_webp_bytes(abs_asset, rel_from_assets)
    webp_kb = len(webp_bytes) / 1024.0
    pub_id = make_public_id(rel_from_assets)

    res = cloudinary.uploader.upload(
        io.BytesIO(webp_bytes),
        folder="ascension_site_assets",
        public_id=pub_id,
        resource_type="image",
        format="webp",
        overwrite=True,
        invalidate=True,
    )
    url = res["secure_url"].replace("/image/upload/", "/image/upload/f_auto,q_auto/")
    return rel_from_assets, url, round(raw_kb, 1), round(webp_kb, 1)


def main():
    file_imports, unique_assets = scan_imports()
    print(f"Found {len(unique_assets)} unique imported image assets across {len(file_imports)} source files.")

    uploaded = {}
    total_raw_kb = 0.0
    total_webp_kb = 0.0

    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = {pool.submit(upload_one, rel, absp): rel for rel, absp in sorted(unique_assets.items())}
        for idx, fut in enumerate(as_completed(futs), 1):
            rel, url, raw_kb, webp_kb = fut.result()
            uploaded[rel] = {
                "const": make_const_name(rel),
                "url": url,
                "raw_kb": raw_kb,
                "webp_kb": webp_kb,
            }
            total_raw_kb += raw_kb
            total_webp_kb += webp_kb
            print(f"[{idx:02d}/{len(unique_assets)}] {rel}: {raw_kb:.1f}KB -> {webp_kb:.1f}KB WebP")

    # Save audit JSON
    os.makedirs(os.path.dirname(MAP_OUT_JSON), exist_ok=True)
    with open(MAP_OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(uploaded, f, indent=2)

    # Generate frontend/src/data/siteAssets.js
    os.makedirs(os.path.dirname(SITE_ASSETS_JS), exist_ok=True)
    with open(SITE_ASSETS_JS, "w", encoding="utf-8") as f:
        f.write("// Auto-generated CDN URLs for Ascension static site image assets (Cloudinary w6xw4doy)\n")
        for rel in sorted(uploaded.keys()):
            info = uploaded[rel]
            f.write(f"export const {info['const']} = '{info['url']}';\n")
    print(f"Wrote {SITE_ASSETS_JS}")

    # Rewrite imports in source files cleanly
    for fpath, matches in file_imports.items():
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()

        rel_site_assets = os.path.relpath(SITE_ASSETS_JS, os.path.dirname(fpath)).replace("\\", "/")
        if not rel_site_assets.startswith("."):
            rel_site_assets = "./" + rel_site_assets
        rel_site_assets = os.path.splitext(rel_site_assets)[0]

        import_pairs = []
        lines = content.splitlines()
        new_lines = []
        inserted_group = False

        asset_line_set = {m[0] for m in matches}
        for m in matches:
            const_name = uploaded[m[3]]["const"]
            var_name = m[1]
            import_pairs.append(f"{const_name} as {var_name}")

        grouped_import = f"import {{\n  " + ",\n  ".join(import_pairs) + f"\n}} from '{rel_site_assets}';"

        for line in lines:
            if line.rstrip("\r\n") in asset_line_set:
                if not inserted_group:
                    new_lines.append(grouped_import)
                    inserted_group = True
            else:
                new_lines.append(line)

        with open(fpath, "w", encoding="utf-8") as f:
            f.write("\n".join(new_lines) + ("\n" if content.endswith("\n") else ""))
        print(f"Updated imports in {os.path.relpath(fpath, ROOT_DIR)} ({len(matches)} assets)")

    print(f"\nTotal original size: {total_raw_kb/1024:.2f} MB -> WebP on Cloudinary: {total_webp_kb/1024:.2f} MB")


if __name__ == "__main__":
    main()
