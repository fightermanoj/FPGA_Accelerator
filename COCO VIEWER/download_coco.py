import os
import sys
import json
import urllib.request
import requests

ANNOTATIONS_URL = "https://huggingface.co/datasets/pcuenq/coco2017-instances/resolve/main/instances_val2017.json"
ANNOTATIONS_FILE = "instances_val2017.json"
SUBSET_FILE = "annotations_subset.json"
IMAGES_DIR = os.path.join("static", "coco_images")

def download_file(url, filepath):
    print(f"Downloading {url} to {filepath}...")
    response = requests.get(url, stream=True)
    response.raise_for_status()
    
    total_size = int(response.headers.get('content-length', 0))
    block_size = 1024 * 1024  # 1MB
    downloaded = 0
    
    with open(filepath, 'wb') as f:
        for data in response.iter_content(block_size):
            f.write(data)
            downloaded += len(data)
            if total_size > 0:
                percent = (downloaded / total_size) * 100
                sys.stdout.write(f"\rProgress: {percent:.1f}% ({downloaded / (1024*1024):.1f}MB / {total_size / (1024*1024):.1f}MB)")
                sys.stdout.flush()
    print("\nDownload complete.")

def main():
    # 1. Ensure target directory exists
    os.makedirs(IMAGES_DIR, exist_ok=True)

    # 2. Download instances_val2017.json if not present
    if not os.path.exists(ANNOTATIONS_FILE):
        try:
            download_file(ANNOTATIONS_URL, ANNOTATIONS_FILE)
        except Exception as e:
            print(f"Failed to download annotations from Hugging Face: {e}")
            print("Falling back to downloading official zip file and extracting instances_val2017.json...")
            raise e

    # 3. Load annotations
    print("Loading annotations JSON. This may take a few seconds...")
    with open(ANNOTATIONS_FILE, 'r', encoding='utf-8') as f:
        coco_data = json.load(f)
    print("Annotations loaded successfully.")

    # 4. Parse image annotations
    # Group annotations by image_id
    image_to_annotations = {}
    for ann in coco_data['annotations']:
        img_id = ann['image_id']
        if img_id not in image_to_annotations:
            image_to_annotations[img_id] = []
        image_to_annotations[img_id].append(ann)

    # Create category mapping for quick reference
    categories = coco_data['categories']
    category_map = {cat['id']: cat['name'] for cat in categories}
    print(f"Found {len(coco_data['images'])} images and {len(categories)} categories.")

    # 5. Select 100 images that have annotations
    selected_images = []
    selected_annotations = []
    
    # We want images with annotations to make the demo interesting
    valid_images = [img for img in coco_data['images'] if img['id'] in image_to_annotations and len(image_to_annotations[img['id']]) > 0]
    
    # Take the first 100 valid images
    subset_count = min(100, len(valid_images))
    valid_images_subset = valid_images[:subset_count]
    
    print(f"Selected {subset_count} images for the subset.")

    # 6. Download the images and compile subset
    downloaded_images = []
    for i, img in enumerate(valid_images_subset):
        file_name = img['file_name']
        coco_url = img['coco_url']
        dest_path = os.path.join(IMAGES_DIR, file_name)
        
        sys.stdout.write(f"\rDownloading image {i+1}/{subset_count}: {file_name}...")
        sys.stdout.flush()
        
        # Download image if it doesn't exist
        if not os.path.exists(dest_path):
            try:
                img_response = requests.get(coco_url, timeout=10)
                img_response.raise_for_status()
                with open(dest_path, 'wb') as f:
                    f.write(img_response.content)
            except Exception as e:
                # If coco_url fails, try flickr_url as fallback
                try:
                    flickr_url = img['flickr_url']
                    img_response = requests.get(flickr_url, timeout=10)
                    img_response.raise_for_status()
                    with open(dest_path, 'wb') as f:
                        f.write(img_response.content)
                except Exception as ex:
                    print(f"\nFailed to download {file_name} from both URLs. Skipping...")
                    continue
        
        # Keep track of successfully downloaded images and their annotations
        downloaded_images.append(img)
        img_anns = image_to_annotations[img['id']]
        selected_annotations.extend(img_anns)

    print(f"\nSuccessfully downloaded {len(downloaded_images)} images.")

    # 7. Write lightweight annotation subset JSON
    subset_data = {
        "images": downloaded_images,
        "annotations": selected_annotations,
        "categories": categories
    }
    
    with open(SUBSET_FILE, 'w', encoding='utf-8') as f:
        json.dump(subset_data, f, indent=2)
    print(f"Saved subset annotations to {SUBSET_FILE}")

    # 8. Clean up large temp file to save space
    if os.path.exists(ANNOTATIONS_FILE):
        os.remove(ANNOTATIONS_FILE)
        print(f"Cleaned up large temporary file {ANNOTATIONS_FILE}")

if __name__ == "__main__":
    main()
