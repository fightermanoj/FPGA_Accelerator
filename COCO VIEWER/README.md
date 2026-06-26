# COCO Dataset Image Explorer & Visualizer

### Quick Launch Instructions (Windows)

The easiest way to run the application is to **double-click the `run.bat` file** inside the `COCO VIEWER` folder.

Alternatively, you can open your Command Prompt, navigate to the `COCO VIEWER` directory, and run:
```cmd
run.bat
```

---

## Features

- **Double-Click Setup (`run.bat`)**: Fully automated environment configuration and dataset downloading.
- **Dynamic Bounding Boxes**: Renders bounding boxes dynamically over the images using SVG vectors, ensuring they scale perfectly when you resize your browser.
- **Distinct Colors**: Bounding boxes are dynamically colored using unique HSL values mapped to category IDs for instant visual clarity.
- **Bi-Directional Highlighting**: Hovering over a bounding box highlights its metadata card on the right panel, and hovering over a card highlights its box on the image.
- **Interactive Tooltips**: Bounding box hovers trigger tooltips containing category names and coordinate dimensions.
- **Live Filtering**: Search filters the image list instantly by category name (e.g. `person`, `dog`, `car`).
- **Keyboard Navigation**: Press **Left Arrow** / **Right Arrow** keys on your keyboard to navigate between images.

---

## Project Structure

```text
COCO VIEWER/
├── static/
│   ├── coco_images/            # Downloaded image subset (100 images)
│   ├── css/
│   │   └── style.css           # Modern dark-theme stylesheet
│   └── js/
│       └── app.js              # Overlay drawing, tooltips, and navigation
├── templates/
│   └── index.html              # Main HTML5 layout template
├── app.py                      # Flask Server
├── download_coco.py            # Automated subset image & annotations downloader
├── requirements.txt            # Python dependencies (flask, requests)
├── annotations_subset.json     # Filtered annotation database (only for the 100 images)
└── run.bat                     # Windows cmd runner script
```
