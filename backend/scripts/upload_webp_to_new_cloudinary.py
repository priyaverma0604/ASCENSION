import os
import json
import dotenv
import cloudinary
import cloudinary.uploader
from concurrent.futures import ThreadPoolExecutor, as_completed

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, '../..'))
dotenv.load_dotenv(os.path.join(ROOT_DIR, 'backend', '.env'))

cloudinary.config(
    cloud_name=os.getenv('CLOUDINARY_CLOUD_NAME'),
    api_key=os.getenv('CLOUDINARY_API_KEY'),
    api_secret=os.getenv('CLOUDINARY_API_SECRET')
)

WEBP_DIR = os.path.join(ROOT_DIR, 'frontend', 'public', 'uploads', 'webp')
RESULTS_PATH = os.path.join(SCRIPT_DIR, 'new_cloudinary_webp_map.json')


def upload_one(filename):
    file_path = os.path.join(WEBP_DIR, filename)
    public_id = os.path.splitext(filename)[0]
    res = cloudinary.uploader.upload(
        file_path,
        folder='ascension_by_sonali',
        public_id=public_id,
        overwrite=True,
        resource_type='image'
    )
    secure_url = res['secure_url']
    if '/image/upload/' in secure_url and 'f_auto' not in secure_url:
        secure_url = secure_url.replace('/image/upload/', '/image/upload/f_auto,q_auto/')
    return f"/uploads/webp/{filename}", secure_url, res.get('bytes', 0)


def main():
    files = sorted([
        f for f in os.listdir(WEBP_DIR)
        if f.endswith('.webp') and os.path.isfile(os.path.join(WEBP_DIR, f))
    ])
    print(f"Uploading {len(files)} pre-optimized WebP files to cloud '{os.getenv('CLOUDINARY_CLOUD_NAME')}'...")

    mapping = {}
    if os.path.exists(RESULTS_PATH):
        with open(RESULTS_PATH, 'r', encoding='utf-8') as f:
            mapping = json.load(f)

    pending = [fn for fn in files if f"/uploads/webp/{fn}" not in mapping]
    print(f"Already uploaded: {len(mapping)}, Remaining: {len(pending)}")

    total_bytes = 0
    errors = []

    with ThreadPoolExecutor(max_workers=8) as pool:
        future_map = {pool.submit(upload_one, fn): fn for fn in pending}
        done_count = 0
        for fut in as_completed(future_map):
            fn = future_map[fut]
            try:
                web_path, secure_url, b = fut.result()
                mapping[web_path] = secure_url
                total_bytes += b
                done_count += 1
                if done_count % 40 == 0 or done_count == len(pending):
                    with open(RESULTS_PATH, 'w', encoding='utf-8') as f:
                        json.dump(mapping, f, indent=2)
                    print(f"[{done_count}/{len(pending)}] Uploaded {fn} -> {secure_url}")
            except Exception as e:
                print(f"[ERROR] {fn}: {e}")
                errors.append((fn, str(e)))

    with open(RESULTS_PATH, 'w', encoding='utf-8') as f:
        json.dump(mapping, f, indent=2)

    print(f"\nCompleted! Total mapped: {len(mapping)}/{len(files)}, Errors: {len(errors)}, Newly uploaded MB: {total_bytes / (1024*1024):.2f}")
    if errors:
        print("Errors:", errors)


if __name__ == '__main__':
    main()
