import os
import io
import json
import urllib.request
from PIL import Image, ImageOps

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, '../..'))
MANIFEST_PATH = os.path.join(SCRIPT_DIR, 'migration_assets_manifest.json')

BACKEND_UPLOADS = os.path.join(ROOT_DIR, 'backend', 'uploads')
FRONTEND_UPLOADS = os.path.join(ROOT_DIR, 'frontend', 'public', 'uploads')

OUT_DIRS_FULL = [
    os.path.join(FRONTEND_UPLOADS, 'webp'),
    os.path.join(BACKEND_UPLOADS, 'webp'),
]
OUT_DIRS_THUMB = [
    os.path.join(FRONTEND_UPLOADS, 'webp', 'thumb'),
    os.path.join(BACKEND_UPLOADS, 'webp', 'thumb'),
]

for d in OUT_DIRS_FULL + OUT_DIRS_THUMB:
    os.makedirs(d, exist_ok=True)


def find_local_file(entry):
    candidates = []
    for k in entry.get('mapKeys', []):
        clean = k.lstrip('/')
        if clean.startswith('uploads/'):
            clean = clean[len('uploads/'):]
        candidates.append(os.path.join(BACKEND_UPLOADS, clean))
        candidates.append(os.path.join(FRONTEND_UPLOADS, clean))

    # Also check basename from cloudinaryUrl
    url_file = os.path.basename(entry['cloudinaryUrl'].split('?')[0])
    candidates.append(os.path.join(BACKEND_UPLOADS, url_file))
    candidates.append(os.path.join(FRONTEND_UPLOADS, url_file))

    for c in candidates:
        if os.path.isfile(c):
            return c
    return None


def main():
    with open(MANIFEST_PATH, 'r', encoding='utf-8') as f:
        manifest = json.load(f)

    print(f"Processing {len(manifest)} assets into WebP (full 1000px + thumb 500px)...")
    local_hits = 0
    downloaded = 0
    errors = []
    total_full_bytes = 0
    total_thumb_bytes = 0

    for idx, entry in enumerate(manifest, 1):
        webp_name = entry['webpName']
        out_full_fe = os.path.join(OUT_DIRS_FULL[0], webp_name)
        out_full_be = os.path.join(OUT_DIRS_FULL[1], webp_name)
        out_thumb_fe = os.path.join(OUT_DIRS_THUMB[0], webp_name)
        out_thumb_be = os.path.join(OUT_DIRS_THUMB[1], webp_name)

        try:
            local_path = find_local_file(entry)
            if local_path:
                img = Image.open(local_path)
                local_hits += 1
            else:
                req = urllib.request.Request(
                    entry['cloudinaryUrl'],
                    headers={'User-Agent': 'Mozilla/5.0'}
                )
                data = urllib.request.urlopen(req, timeout=30).read()
                img = Image.open(io.BytesIO(data))
                downloaded += 1

            with img:
                img = ImageOps.exif_transpose(img)
                if img.mode in ('P', 'LA'):
                    img = img.convert('RGBA')
                elif img.mode not in ('RGB', 'RGBA'):
                    img = img.convert('RGB')

                # 1. Full size (max 1000px)
                full_img = img.copy()
                if max(full_img.size) > 1000:
                    full_img.thumbnail((1000, 1000), Image.Resampling.LANCZOS)

                full_buf = io.BytesIO()
                full_img.save(full_buf, 'WEBP', quality=80, method=6)
                full_data = full_buf.getvalue()

                # 2. Thumb size (max 500px)
                thumb_img = img.copy()
                if max(thumb_img.size) > 500:
                    thumb_img.thumbnail((500, 500), Image.Resampling.LANCZOS)

                thumb_buf = io.BytesIO()
                thumb_img.save(thumb_buf, 'WEBP', quality=76, method=6)
                thumb_data = thumb_buf.getvalue()

                for p in (out_full_fe, out_full_be):
                    with open(p, 'wb') as wf:
                        wf.write(full_data)
                for p in (out_thumb_fe, out_thumb_be):
                    with open(p, 'wb') as wf:
                        wf.write(thumb_data)

                total_full_bytes += len(full_data)
                total_thumb_bytes += len(thumb_data)

                if idx % 50 == 0 or idx == len(manifest) or not local_path:
                    print(f"[{idx}/{len(manifest)}] {webp_name}: full={len(full_data)/1024:.1f}KB, thumb={len(thumb_data)/1024:.1f}KB ({'local' if local_path else 'downloaded'})")

        except Exception as e:
            print(f"[ERROR] {webp_name} ({entry['cloudinaryUrl']}): {e}")
            errors.append((webp_name, str(e)))

    print("\n=== WebP Conversion Summary ===")
    print(f"Total processed: {len(manifest)} (local={local_hits}, downloaded={downloaded}, errors={len(errors)})")
    print(f"Total Full WebP size : {total_full_bytes / (1024*1024):.2f} MB")
    print(f"Total Thumb WebP size: {total_thumb_bytes / (1024*1024):.2f} MB")
    print(f"Combined WebP size   : {(total_full_bytes + total_thumb_bytes) / (1024*1024):.2f} MB")
    if errors:
        print("Errors:", errors)


if __name__ == '__main__':
    main()
