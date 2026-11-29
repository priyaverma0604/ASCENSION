import os
import io
import urllib.request
import dotenv
from PIL import Image, ImageOps
import cloudinary
import cloudinary.uploader
import cloudinary.search

dotenv.load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '../.env'))

cloudinary.config(
    cloud_name=os.getenv('CLOUDINARY_CLOUD_NAME'),
    api_key=os.getenv('CLOUDINARY_API_KEY'),
    api_secret=os.getenv('CLOUDINARY_API_SECRET')
)

def compress_heavy_assets():
    print("--- Searching Cloudinary for all assets > 1 MB ---")
    
    # Search for all assets in ascension_by_sonali with bytes > 1000000
    res = cloudinary.search.Search()\
        .expression('folder:ascension_by_sonali AND bytes>1000000')\
        .sort_by('bytes', 'desc')\
        .max_results(100)\
        .execute()

    heavy_assets = res.get('resources', [])
    print(f"Found {len(heavy_assets)} heavy assets (> 1 MB).")

    total_bytes_before = 0
    total_bytes_after = 0

    for idx, asset in enumerate(heavy_assets, 1):
        public_id = asset['public_id']
        orig_bytes = asset['bytes']
        orig_mb = orig_bytes / (1024 * 1024)
        orig_format = asset.get('format', 'png').lower()
        secure_url = asset['secure_url']

        print(f"\n[{idx}/{len(heavy_assets)}] Processing {public_id} ({orig_mb:.2f} MB, {orig_format})...")
        total_bytes_before += orig_bytes

        try:
            # Download asset
            req = urllib.request.Request(secure_url, headers={'User-Agent': 'Mozilla/5.0'})
            data = urllib.request.urlopen(req, timeout=30).read()

            raw_img = Image.open(io.BytesIO(data))
            img = ImageOps.exif_transpose(raw_img)

            # Resize if max dimension > 1200
            if max(img.size) > 1200:
                img.thumbnail((1200, 1200), Image.Resampling.LANCZOS)

            # Compress
            out_buf = io.BytesIO()
            if orig_format in ['jpg', 'jpeg']:
                img.convert('RGB').save(out_buf, 'JPEG', quality=85, optimize=True)
            else:
                # PNG - adaptive 256 colors
                q = img.convert('P', palette=Image.Palette.ADAPTIVE, colors=256)
                q.save(out_buf, 'PNG', optimize=True)

            compressed_bytes = len(out_buf.getvalue())
            compressed_mb = compressed_bytes / (1024 * 1024)
            reduction = ((orig_bytes - compressed_bytes) / orig_bytes) * 100

            print(f"  Optimized: {orig_mb:.2f} MB -> {compressed_mb:.2f} MB ({reduction:.1f}% reduction)")

            # Upload back with overwrite and invalidate
            out_buf.seek(0)
            upload_res = cloudinary.uploader.upload(
                out_buf,
                public_id=public_id,
                overwrite=True,
                invalidate=True,
                resource_type='image'
            )

            new_bytes = upload_res.get('bytes', compressed_bytes)
            total_bytes_after += new_bytes
            print(f"  Uploaded to Cloudinary successfully (New master bytes: {new_bytes / 1024:.1f} KB)")

        except Exception as e:
            print(f"  [ERROR] Failed to process {public_id}: {e}")
            total_bytes_after += orig_bytes

    saved_mb = (total_bytes_before - total_bytes_after) / (1024 * 1024)
    print(f"\n==========================================")
    print(f"Total Original Storage: {total_bytes_before / (1024 * 1024):.2f} MB")
    print(f"Total New Master Storage: {total_bytes_after / (1024 * 1024):.2f} MB")
    print(f"Total Master Storage Saved: {saved_mb:.2f} MB")
    print(f"==========================================")

if __name__ == '__main__':
    compress_heavy_assets()
