# COCO-Tasks Dataset Affordance Visualizer

### Quick Launch Command (Run from Anywhere on Windows CMD)

To run the application from **any directory** on your computer, execute:
```cmd
"F:\DVCON\2B\coco-task-viewer\run.bat"
```

If you are already inside the `coco-task-viewer` folder, you can simply run:
```cmd
run.bat
```

*(Note: Running this command will automatically check for Python, create a virtual environment, install the required packages `flask` and `requests`, stream the COCO-Tasks dataset annotations directly from Git-LFS, download the 100 image subset, and launch the web server. After running, open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your web browser.)*

---

## What is COCO-Tasks?

Traditional object detection benchmarks focus on identifying *what* an object is. The **COCO-Tasks** dataset (CVPR 2019) focuses on **Task-Driven Object Detection** (object affordances)—determining *which* objects in a scene are functionally suitable for a human to complete a specific task.

This application allows you to explore these affordance ratings across 14 human-centric tasks.

---

## Visual Affordance Legend

Bounding boxes are rendered as follows based on their task suitability:
*   **Suitable (Preferred)**: Represented as a **solid Neon Emerald Green (`#00e676`)** bounding box.
*   **Unsuitable (Not Preferred)**: Represented as a **dashed Neon Red-Orange (`#ff3d00`)** bounding box.

---

## Features

- **Double-Click Setup (`run.bat`)**: Automated setup script to configure python environments and download the data.
- **Task Selector Dropdown**: Switch between the **14 different tasks** (e.g. "Serve wine", "Sit comfortably") to filter the dataset and visualize task-specific labels.
- **Original COCO mappings**: Bounding box labels display the original object names (e.g. `cup`, `chair`) rather than raw numbers.
- **Warm Cyber-Orange & Purple theme**: High-contrast dark theme optimized for affordance analysis.
- **Bi-Directional Highlight**: Hovering over a bounding box highlights the details card, and hovering over a card highlights the box on the image.
- **Interactive Tooltips**: BBox hovers trigger floating tooltips showing category suitability and pixel dimensions.

---

## Project Structure

```text
coco-task-viewer/
├── static/
│   ├── coco_images/            # Downloaded images (100 unique images)
│   ├── css/
│   │   └── style.css           # Warm cyber-orange stylesheet
│   └── js/
│       └── app.js              # SVG overlays, task filtering, & tooltips
├── templates/
│   └── index.html              # HTML dashboard layout
├── app.py                      # Flask Server
├── download_coco_tasks.py      # Automated task-driven image & annotations downloader
├── requirements.txt            # Python dependencies (flask, requests)
├── annotations_subset.json     # Compiled annotations database
└── run.bat                     # Launcher script
```
