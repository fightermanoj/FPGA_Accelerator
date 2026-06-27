import os
import sys
import json
import requests

# Base URL for Git-LFS hosted annotation files in media.githubusercontent.com
BASE_LFS_URL = "https://media.githubusercontent.com/media/coco-tasks/dataset/cvpr2019/annotations"
IMAGES_DIR = os.path.join("static", "coco_images")
SUBSET_FILE = "annotations_subset.json"

TASK_NAMES = {
    1: "Step on",
    2: "Sit comfortably",
    3: "Place flowers",
    4: "Get potatoes out of fire",
    5: "Water plant",
    6: "Get lemon out of tea",
    7: "Dig hole",
    8: "Open bottle of beer",
    9: "Open parcel",
    10: "Serve wine",
    11: "Pour sugar",
    12: "Smear butter",
    13: "Extinguish fire",
    14: "Pound carpet"
}

def main():
    print("===================================================")
    print("  COCO-Tasks Dataset Downloader & Compiler")
    print("===================================================\n")
    
    os.makedirs(IMAGES_DIR, exist_ok=True)
    
    task_images = {}
    task_annotations = {}
    
    # 1. Fetch annotation JSONs for all 14 tasks in memory
    for task_id, task_name in TASK_NAMES.items():
        url = f"{BASE_LFS_URL}/task_{task_id}_test.json"
        print(f"Fetching annotations for Task {task_id}: '{task_name}'...")
        
        try:
            response = requests.get(url, timeout=20)
            response.raise_for_status()
            data = response.json()
            
            # Map images by image_id
            images_map = {img['id']: img for img in data['images']}
            
            # Group annotations by image_id
            annotations_by_img = {}
            for ann in data['annotations']:
                # Add task_id to the annotation
                ann['task_id'] = task_id
                img_id = ann['image_id']
                if img_id not in annotations_by_img:
                    annotations_by_img[img_id] = []
                annotations_by_img[img_id].append(ann)
                
            # Filter images that actually have annotations
            valid_images = [images_map[img_id] for img_id in annotations_by_img if img_id in images_map]
            
            task_images[task_id] = valid_images
            task_annotations[task_id] = annotations_by_img
            print(f"  -> Found {len(valid_images)} annotated images for this task.")
            
        except Exception as e:
            print(f"  [ERROR] Failed to fetch Task {task_id} annotations: {e}")
            sys.exit(1)

    print("\nSelecting 100 unique images using round-robin distribution...")
    
    # 2. Select exactly 100 unique images via round-robin to ensure balanced tasks
    selected_image_ids = set()
    selected_images = []
    
    # Make a copy of image lists to pop from
    task_images_copy = {tid: list(imgs) for tid, imgs in task_images.items()}
    
    cycle = 0
    while len(selected_image_ids) < 100:
        added_in_cycle = 0
        for task_id in range(1, 15):
            if len(selected_image_ids) >= 100:
                break
                
            imgs = task_images_copy[task_id]
            # Find the next image in this task that isn't selected yet
            while len(imgs) > 0:
                img = imgs.pop(0)
                if img['id'] not in selected_image_ids:
                    selected_image_ids.add(img['id'])
                    selected_images.append(img)
                    added_in_cycle += 1
                    break
                    
        # Safeguard if we run out of all images (unlikely with 5K validation set)
        if added_in_cycle == 0:
            print("Warning: Ran out of unique images across all task validation sets.")
            break
            
    print(f"Selected {len(selected_images)} unique images.")

    # 3. Download the selected images
    print("\nDownloading image files from COCO dataset repo...")
    downloaded_images = []
    
    for i, img in enumerate(selected_images):
        file_name = img['file_name']
        
        # Override obsolete mscoco.org links with active images.cocodataset.org URLs
        if "val2014" in file_name:
            coco_url = f"http://images.cocodataset.org/val2014/{file_name}"
        elif "train2014" in file_name:
            coco_url = f"http://images.cocodataset.org/train2014/{file_name}"
        else:
            coco_url = img.get('coco_url') or f"http://images.cocodataset.org/val2014/{file_name}"
            
        dest_path = os.path.join(IMAGES_DIR, file_name)
        
        sys.stdout.write(f"\rDownloading {i+1}/{len(selected_images)}: {file_name}...")
        sys.stdout.flush()
        
        if not os.path.exists(dest_path):
            try:
                response = requests.get(coco_url, timeout=15)
                response.raise_for_status()
                with open(dest_path, 'wb') as f:
                    f.write(response.content)
            except Exception as e:
                # Try flickr_url as fallback if coco_url fails
                try:
                    flickr_url = img.get('flickr_url')
                    if flickr_url:
                        response = requests.get(flickr_url, timeout=15)
                        response.raise_for_status()
                        with open(dest_path, 'wb') as f:
                            f.write(response.content)
                    else:
                        raise e
                except Exception as ex:
                    print(f"\n  [ERROR] Failed to download {file_name}. Skipping...")
                    continue
                    
        downloaded_images.append(img)

    print(f"\nSuccessfully downloaded {len(downloaded_images)} images.")

    # 4. Compile annotations for downloaded images
    print("\nCompiling task annotations...")
    downloaded_image_ids = {img['id'] for img in downloaded_images}
    compiled_annotations = []
    
    for task_id in range(1, 15):
        annotations_by_img = task_annotations[task_id]
        for img_id in downloaded_image_ids:
            if img_id in annotations_by_img:
                compiled_annotations.extend(annotations_by_img[img_id])
                
    print(f"Compiled {len(compiled_annotations)} task-suitability annotations.")

    # 5. Write final JSON subset
    subset_data = {
        "images": downloaded_images,
        "annotations": compiled_annotations,
        "tasks": TASK_NAMES
    }
    
    with open(SUBSET_FILE, 'w', encoding='utf-8') as f:
        json.dump(subset_data, f, indent=2)
        
    print(f"\nSaved annotations subset to {SUBSET_FILE}")
    print("Process complete!")

if __name__ == "__main__":
    main()
