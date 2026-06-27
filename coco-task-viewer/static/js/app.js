// COCO 80 categories standard class mappings
const COCO_CLASSES = {
    1: "person", 2: "bicycle", 3: "car", 4: "motorcycle", 5: "airplane", 6: "bus", 7: "train", 8: "truck", 9: "boat",
    10: "traffic light", 11: "fire hydrant", 13: "stop sign", 14: "parking meter", 15: "bench", 16: "bird", 17: "cat",
    18: "dog", 19: "horse", 20: "sheep", 21: "cow", 22: "elephant", 23: "bear", 24: "zebra", 25: "giraffe",
    27: "backpack", 28: "umbrella", 31: "handbag", 32: "tie", 33: "suitcase", 34: "frisbee", 35: "skis", 36: "snowboard",
    37: "sports ball", 38: "kite", 39: "baseball bat", 40: "baseball glove", 41: "skateboard", 42: "surfboard",
    43: "tennis racket", 44: "bottle", 46: "wine glass", 47: "cup", 48: "fork", 49: "knife", 50: "spoon", 51: "bowl",
    52: "banana", 53: "apple", 54: "sandwich", 55: "orange", 56: "broccoli", 57: "carrot", 58: "hot dog", 59: "pizza",
    60: "donut", 61: "cake", 62: "chair", 63: "couch", 64: "potted plant", 65: "bed", 67: "dining table",
    70: "toilet", 72: "tv", 73: "laptop", 74: "mouse", 75: "remote", 76: "keyboard", 77: "cell phone",
    78: "microwave", 79: "oven", 80: "toaster", 81: "sink", 82: "refrigerator", 84: "book", 85: "clock",
    86: "vase", 87: "scissors", 88: "teddy bear", 89: "hair drier", 90: "toothbrush"
};

// Application State
const state = {
    images: [],
    annotations: [],
    tasks: {},                     // {1: "Step on", 2: "Sit comfortably", ...}
    annotationsByImageId: {},      // Grouped by image ID
    filteredImages: [],
    currentImageIndex: -1,
    activeTaskId: "all",           // "all" or task ID (1-14)
    showBBoxes: true,
    showLabels: true,
    activeAnnotationId: null,
    filterQuery: ""
};

// Elements Cache
const el = {
    taskSelect: document.getElementById('task-select'),
    taskTabsBar: document.getElementById('task-tabs-bar'),
    imageTasksBar: document.getElementById('image-tasks-bar'),
    imageList: document.getElementById('image-list'),
    activeImage: document.getElementById('active-image'),
    svgOverlay: document.getElementById('svg-overlay'),
    imageContainer: document.getElementById('image-container'),
    imageLoader: document.getElementById('image-loader'),
    prevBtn: document.getElementById('prev-btn'),
    nextBtn: document.getElementById('next-btn'),
    navIndicator: document.getElementById('nav-indicator'),
    currentImageName: document.getElementById('current-image-name'),
    currentImageDesc: document.getElementById('current-image-desc'),
    annotationsCount: document.getElementById('annotations-count'),
    annotationsList: document.getElementById('annotations-list'),
    classFilter: document.getElementById('class-filter'),
    clearFilter: document.getElementById('clear-filter'),
    filterStatus: document.getElementById('filter-status'),
    toggleBBoxes: document.getElementById('toggle-bboxes'),
    toggleLabels: document.getElementById('toggle-labels'),
    customTooltip: document.getElementById('custom-tooltip'),
    errorModal: document.getElementById('error-modal'),
    errorMessage: document.getElementById('error-message'),
    
    // Stats
    statImageId: document.getElementById('stat-image-id'),
    statResolution: document.getElementById('stat-resolution'),
    statCocoUrl: document.getElementById('stat-coco-url')
};

// Helper: Get suitability values
function getSuitabilityDetails(category_id) {
    if (category_id === 1) {
        return {
            text: "Preferred",
            rgb: "0, 230, 118",      // Emerald Green
            color: "var(--preferred-color)",
            className: "preferred"
        };
    } else {
        return {
            text: "Not Preferred",
            rgb: "255, 61, 0",       // Red-Orange
            color: "var(--not-preferred-color)",
            className: "not-preferred"
        };
    }
}

// Format area for display
function formatArea(area) {
    if (area < 1000) return `${Math.round(area)} px²`;
    return `${(area / 1000).toFixed(1)}k px²`;
}

// Initialize Application
async function init() {
    try {
        const response = await fetch('/api/data');
        if (!response.ok) {
            throw new Error(`Server returned ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        
        state.images = data.images;
        state.annotations = data.annotations;
        state.tasks = data.tasks;
        
        // Populate Task Selector dropdown
        Object.entries(state.tasks).forEach(([taskId, taskName]) => {
            const opt = document.createElement('option');
            opt.value = taskId;
            opt.textContent = `${taskId}. ${taskName}`;
            el.taskSelect.appendChild(opt);
        });

        // Group annotations by image_id
        state.annotations.forEach(ann => {
            const imgId = ann.image_id;
            if (!state.annotationsByImageId[imgId]) {
                state.annotationsByImageId[imgId] = [];
            }
            state.annotationsByImageId[imgId].push(ann);
        });

        setupEventListeners();
        renderTaskTabs();
        applyFilter();
        
        lucide.createIcons();
    } catch (err) {
        console.error("Initialization failed:", err);
        el.errorMessage.textContent = err.message || "Failed to contact the backend Flask server.";
        el.errorModal.classList.remove('hidden');
    }
}

// Render dynamic task selection tabs
function renderTaskTabs() {
    el.taskTabsBar.innerHTML = "";
    
    // "All Tasks" tab
    const allTab = document.createElement('button');
    allTab.className = 'task-tab';
    allTab.setAttribute('data-id', 'all');
    if (state.activeTaskId === 'all') allTab.classList.add('active');
    allTab.textContent = "All Tasks";
    allTab.addEventListener('click', () => selectTask('all'));
    el.taskTabsBar.appendChild(allTab);
    
    // Individual task tabs (1 to 14)
    Object.entries(state.tasks).forEach(([taskId, taskName]) => {
        const tab = document.createElement('button');
        tab.className = 'task-tab';
        tab.setAttribute('data-id', taskId);
        if (state.activeTaskId == taskId) tab.classList.add('active');
        tab.textContent = `${taskId}. ${taskName}`;
        tab.addEventListener('click', () => selectTask(taskId));
        el.taskTabsBar.appendChild(tab);
    });
}

// Select Active Task and sync UI
function selectTask(taskId, selectImagePosition = 0) {
    state.activeTaskId = taskId;
    el.taskSelect.value = taskId;
    
    // Highlight active tab pill and scroll it center
    document.querySelectorAll('.task-tab').forEach(tab => {
        const id = tab.getAttribute('data-id');
        tab.classList.toggle('active', id == taskId);
        if (id == taskId) {
            tab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
    });
    
    applyFilter(selectImagePosition);
}

// Direct keyboard task selection cycling
function cycleTask(direction) {
    const taskList = ["all", ...Object.keys(state.tasks)]; // ["all", "1", "2", ..., "14"]
    const currentTaskIdx = taskList.indexOf(state.activeTaskId.toString());
    
    let nextTaskIdx = currentTaskIdx + direction;
    if (nextTaskIdx >= taskList.length) {
        nextTaskIdx = 0;
    } else if (nextTaskIdx < 0) {
        nextTaskIdx = taskList.length - 1;
    }
    
    selectTask(taskList[nextTaskIdx], 0);
}

// Setup Keyboard & Click event handlers
function setupEventListeners() {
    // Task dropdown sync
    el.taskSelect.addEventListener('change', (e) => {
        selectTask(e.target.value);
    });

    // Navigation Buttons
    el.prevBtn.addEventListener('click', () => navigateImage(-1));
    el.nextBtn.addEventListener('click', () => navigateImage(1));
    
    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowLeft') navigateImage(-1);
        if (e.key === 'ArrowRight') navigateImage(1);
        
        // ArrowUp/ArrowDown to switch active task directly
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            cycleTask(-1);
        }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            cycleTask(1);
        }
    });

    // View Toggles
    el.toggleBBoxes.addEventListener('click', () => {
        state.showBBoxes = !state.showBBoxes;
        el.toggleBBoxes.classList.toggle('active', state.showBBoxes);
        renderActiveBBoxes();
    });

    el.toggleLabels.addEventListener('click', () => {
        state.showLabels = !state.showLabels;
        el.toggleLabels.classList.toggle('active', state.showLabels);
        renderActiveBBoxes();
    });

    // Object search filtering
    el.classFilter.addEventListener('input', (e) => {
        state.filterQuery = e.target.value.toLowerCase().trim();
        if (state.filterQuery) {
            el.clearFilter.classList.add('visible');
        } else {
            el.clearFilter.classList.remove('visible');
        }
        applyFilter();
    });

    el.clearFilter.addEventListener('click', () => {
        el.classFilter.value = "";
        state.filterQuery = "";
        el.clearFilter.classList.remove('visible');
        applyFilter();
    });

    // Handle Active Image load event to calibrate SVGs
    el.activeImage.addEventListener('load', () => {
        const width = el.activeImage.naturalWidth;
        const height = el.activeImage.naturalHeight;
        
        // Update SVG viewBox to align with raw image dimensions
        el.svgOverlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
        el.statResolution.textContent = `${width} × ${height} px`;
        
        // Hide loader & display image
        el.imageLoader.classList.add('hidden');
        el.activeImage.classList.remove('hidden');
        
        renderActiveBBoxes();
    });
}

// Select Image by Index in the filtered list
function selectImage(index) {
    if (index < 0 || index >= state.filteredImages.length) return;
    
    state.currentImageIndex = index;
    const img = state.filteredImages[index];
    
    // Highlight list item in sidebar
    document.querySelectorAll('.image-item').forEach((item, idx) => {
        item.classList.toggle('active', idx === index);
        if (idx === index) {
            item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    });

    // Update Main details
    el.currentImageName.textContent = img.file_name;
    const allAnns = state.annotationsByImageId[img.id] || [];
    
    // Filter annotations based on active task
    const anns = state.activeTaskId === "all"
        ? allAnns
        : allAnns.filter(a => a.task_id == state.activeTaskId);

    // Count suitable and unsuitable items
    let preferredCount = 0;
    anns.forEach(a => { if (a.category_id === 1) preferredCount++; });

    const activeTaskName = state.activeTaskId === "all" ? "Multiple tasks" : state.tasks[state.activeTaskId];
    el.currentImageDesc.textContent = `Task: ${activeTaskName} • Found ${anns.length} labels (${preferredCount} suitable)`;
        
    el.statImageId.textContent = img.id;
    el.statCocoUrl.textContent = "COCO URL";
    el.statCocoUrl.href = img.coco_url;

    // Trigger Image load
    el.activeImage.classList.add('hidden');
    el.imageLoader.classList.remove('hidden');
    el.activeImage.src = `/static/coco_images/${img.file_name}`;

    // Update Nav bar
    el.navIndicator.textContent = `Image ${index + 1} of ${state.filteredImages.length}`;
    el.prevBtn.disabled = index === 0 && state.activeTaskId === "all"; // Disable only at start of all images
    el.nextBtn.disabled = index === state.filteredImages.length - 1 && state.activeTaskId === "14"; // Disable at end of all tasks

    // Render image-specific task pills below the image
    el.imageTasksBar.innerHTML = "";
    const imageTaskIds = [...new Set(allAnns.map(a => a.task_id))].sort((a, b) => a - b);
    
    imageTaskIds.forEach(taskId => {
        const pill = document.createElement('button');
        const isActive = state.activeTaskId == taskId;
        pill.className = `image-task-pill ${isActive ? 'active' : ''}`;
        
        // Add dot indicator
        const dot = document.createElement('span');
        dot.className = 'image-task-pill-dot';
        if (isActive) {
            dot.style.backgroundColor = 'var(--primary)';
        } else {
            dot.style.backgroundColor = 'var(--text-muted)';
        }
        pill.appendChild(dot);
        
        // Add task name text
        const textSpan = document.createElement('span');
        textSpan.textContent = state.tasks[taskId];
        pill.appendChild(textSpan);
        
        // Toggle on click
        pill.addEventListener('click', () => {
            if (state.activeTaskId == taskId) {
                selectTask('all');
            } else {
                selectTask(taskId);
            }
        });
        
        el.imageTasksBar.appendChild(pill);
    });

    // Render Annotations sidebar list
    renderAnnotationsList(anns);
}

// Step previous or next in list (with cross-task continuous scrolling)
function navigateImage(direction) {
    const newIdx = state.currentImageIndex + direction;
    if (newIdx >= 0 && newIdx < state.filteredImages.length) {
        selectImage(newIdx);
    } else {
        // We reached bounds of current task's image list. Switch task!
        const taskList = ["all", ...Object.keys(state.tasks)]; // ["all", "1", "2", ..., "14"]
        const currentTaskIdx = taskList.indexOf(state.activeTaskId.toString());
        
        let nextTaskIdx = currentTaskIdx + direction;
        if (nextTaskIdx >= taskList.length) {
            nextTaskIdx = 0; // Wrap to "all"
        } else if (nextTaskIdx < 0) {
            nextTaskIdx = taskList.length - 1; // Wrap to task 14
        }
        
        const nextTaskId = taskList[nextTaskIdx];
        selectTask(nextTaskId, direction > 0 ? 0 : "last");
    }
}

// Apply task dropdown and class search filters
function applyFilter(selectIndex = 0) {
    // 1. First filter by task ID
    let taskFiltered = [];
    if (state.activeTaskId === "all") {
        taskFiltered = [...state.images];
    } else {
        taskFiltered = state.images.filter(img => {
            const anns = state.annotationsByImageId[img.id] || [];
            return anns.some(ann => ann.task_id == state.activeTaskId);
        });
    }

    // 2. Second, filter by text class search query
    if (!state.filterQuery) {
        state.filteredImages = taskFiltered;
    } else {
        state.filteredImages = taskFiltered.filter(img => {
            const anns = state.annotationsByImageId[img.id] || [];
            // Check if any annotation's original COCO class matches query
            return anns.some(ann => {
                const className = COCO_CLASSES[ann.COCO_category_id] || "";
                return className.toLowerCase().includes(state.filterQuery);
            });
        });
    }

    // Update filter text status
    const taskName = state.activeTaskId === "all" ? "all tasks" : `'${state.tasks[state.activeTaskId]}'`;
    el.filterStatus.textContent = `Found ${state.filteredImages.length} images matching ${taskName}`;

    renderSidebarList();

    if (state.filteredImages.length > 0) {
        const targetIdx = selectIndex === "last" ? state.filteredImages.length - 1 : selectIndex;
        selectImage(targetIdx);
    } else {
        showEmptyState();
    }
}

// Render Sidebar List UI
function renderSidebarList() {
    el.imageList.innerHTML = "";
    
    if (state.filteredImages.length === 0) {
        el.imageList.innerHTML = `
            <div class="empty-state">
                <i data-lucide="search-code"></i>
                <p>No matching images found</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    state.filteredImages.forEach((img, idx) => {
        const item = document.createElement('button');
        item.className = 'image-item';
        if (idx === state.currentImageIndex) item.classList.add('active');
        
        const allAnns = state.annotationsByImageId[img.id] || [];
        const anns = state.activeTaskId === "all"
            ? allAnns
            : allAnns.filter(a => a.task_id == state.activeTaskId);
            
        const uniqueCOCOCatIds = [...new Set(anns.map(a => a.COCO_category_id))];
        
        let pillHtml = uniqueCOCOCatIds.slice(0, 3).map(catId => {
            const className = COCO_CLASSES[catId] || `Object ${catId}`;
            return `<span class="class-pill" title="${className}">${className}</span>`;
        }).join('');
        
        if (uniqueCOCOCatIds.length > 3) {
            pillHtml += `<span class="class-pill">+${uniqueCOCOCatIds.length - 3}</span>`;
        }

        item.innerHTML = `
            <div class="thumb-wrapper">
                <img src="/static/coco_images/${img.file_name}" alt="Thumbnail" loading="lazy">
            </div>
            <div class="image-item-details">
                <div class="image-item-name">${img.file_name}</div>
                <div class="image-item-meta">
                    <span>ID: ${img.id}</span>
                    <span>•</span>
                    <span>${anns.length} annotations</span>
                </div>
                <div class="image-item-classes">
                    ${pillHtml}
                </div>
            </div>
        `;

        item.addEventListener('click', () => selectImage(idx));
        el.imageList.appendChild(item);
    });
}

// Render bounding box overlays on SVG layer
function renderActiveBBoxes() {
    el.svgOverlay.innerHTML = "";
    
    if (!state.showBBoxes || state.currentImageIndex === -1) return;
    
    const img = state.filteredImages[state.currentImageIndex];
    const allAnns = state.annotationsByImageId[img.id] || [];
    
    const anns = state.activeTaskId === "all"
        ? allAnns
        : allAnns.filter(a => a.task_id == state.activeTaskId);
    
    anns.forEach(ann => {
        const [x, y, w, h] = ann.bbox;
        const objectName = COCO_CLASSES[ann.COCO_category_id] || `Object ${ann.COCO_category_id}`;
        const suitability = getSuitabilityDetails(ann.category_id);
        const labelText = `${suitability.text}: ${objectName}`;
        
        // 1. Create Bounding Box Rect
        const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rect.setAttribute("x", x);
        rect.setAttribute("y", y);
        rect.setAttribute("width", w);
        rect.setAttribute("height", h);
        rect.setAttribute("class", `bbox-rect ${suitability.className}`);
        rect.setAttribute("id", `bbox-${ann.id}`);
        rect.style.setProperty("--bbox-rgb", suitability.rgb);
        
        // 2. Interactive SVG hovering
        rect.addEventListener('mouseenter', (e) => {
            highlightAnnotation(ann.id, true);
            showTooltip(e, labelText, ann.bbox);
        });
        
        rect.addEventListener('mouseleave', () => {
            highlightAnnotation(ann.id, false);
            hideTooltip();
        });

        rect.addEventListener('mousemove', (e) => {
            moveTooltip(e);
        });
        
        el.svgOverlay.appendChild(rect);
        
        // 3. Create Text Label (if toggled)
        if (state.showLabels) {
            const labelGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
            labelGroup.setAttribute("class", "bbox-label-group");
            labelGroup.setAttribute("id", `bbox-label-${ann.id}`);
            labelGroup.style.setProperty("--bbox-rgb", suitability.rgb);
            
            // Estimate label size
            const textWidth = labelText.length * 6 + 10;
            const textHeight = 16;
            
            const labelY = y - textHeight >= 0 ? y - textHeight : y;
            
            const labelBg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
            labelBg.setAttribute("x", x);
            labelBg.setAttribute("y", labelY);
            labelBg.setAttribute("width", textWidth);
            labelBg.setAttribute("height", textHeight);
            labelBg.setAttribute("class", "bbox-label-bg");
            
            const labelTextEl = document.createElementNS("http://www.w3.org/2000/svg", "text");
            labelTextEl.setAttribute("x", x + 5);
            labelTextEl.setAttribute("y", labelY + 12);
            labelTextEl.setAttribute("class", "bbox-label-text");
            labelTextEl.textContent = labelText;
            
            labelGroup.appendChild(labelBg);
            labelGroup.appendChild(labelTextEl);
            el.svgOverlay.appendChild(labelGroup);
        }
    });
}

// Render right side details panel
function renderAnnotationsList(anns) {
    el.annotationsCount.textContent = `${anns.length} annotation${anns.length !== 1 ? 's' : ''}`;
    el.annotationsList.innerHTML = "";
    
    if (anns.length === 0) {
        el.annotationsList.innerHTML = `
            <div class="empty-state">
                <i data-lucide="info"></i>
                <p>No task annotations on this image</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }
    
    anns.forEach(ann => {
        const objectName = COCO_CLASSES[ann.COCO_category_id] || `Object ${ann.COCO_category_id}`;
        const suitability = getSuitabilityDetails(ann.category_id);
        const taskName = state.tasks[ann.task_id] || `Task ${ann.task_id}`;
        const [x, y, w, h] = ann.bbox.map(val => Math.round(val));
        
        const card = document.createElement('div');
        card.className = 'annotation-card';
        card.setAttribute('id', `ann-card-${ann.id}`);
        card.style.setProperty("--bbox-rgb", suitability.rgb);
        
        card.innerHTML = `
            <div class="ann-card-header">
                <span class="ann-class" style="color: ${suitability.color}">${objectName}</span>
                <span class="ann-suitability-badge ${suitability.className}">${suitability.text}</span>
            </div>
            <div class="ann-task-label">
                <span>Task: ${taskName}</span>
                <span class="ann-id">ID: ${ann.id}</span>
            </div>
            <div class="ann-details">
                <span>X: ${x} px</span>
                <span>Y: ${y} px</span>
                <span>W: ${w} px</span>
                <span>H: ${h} px</span>
                <span style="grid-column: span 2">Area: ${formatArea(ann.area)}</span>
            </div>
        `;
        
        // Link sidebar hovering to SVG
        card.addEventListener('mouseenter', () => {
            highlightAnnotation(ann.id, true);
        });
        
        card.addEventListener('mouseleave', () => {
            highlightAnnotation(ann.id, false);
        });
        
        el.annotationsList.appendChild(card);
    });
}

// Toggle highlight classes on both elements
function highlightAnnotation(annId, isHighlighted) {
    state.activeAnnotationId = isHighlighted ? annId : null;
    
    const rect = document.getElementById(`bbox-${annId}`);
    if (rect) {
        rect.classList.toggle('highlighted', isHighlighted);
        if (isHighlighted) {
            el.svgOverlay.appendChild(rect);
            const label = document.getElementById(`bbox-label-${annId}`);
            if (label) el.svgOverlay.appendChild(label);
        }
    }
    
    const card = document.getElementById(`ann-card-${annId}`);
    if (card) {
        card.classList.toggle('highlighted', isHighlighted);
        if (isHighlighted) {
            card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    }
}

// Tooltip helpers
function showTooltip(event, labelText, bbox) {
    const [x, y, w, h] = bbox.map(val => Math.round(val));
    el.customTooltip.querySelector('.tooltip-title').textContent = labelText;
    
    const isPreferred = labelText.startsWith("Preferred");
    const color = isPreferred ? "var(--preferred-color)" : "var(--not-preferred-color)";
    el.customTooltip.querySelector('.tooltip-title').style.color = color;
    
    el.customTooltip.querySelector('.tooltip-body').innerHTML = `Box: [${x}, ${y}, ${w}, ${h}]`;
    
    el.customTooltip.style.opacity = '1';
    moveTooltip(event);
}

function hideTooltip() {
    el.customTooltip.style.opacity = '0';
}

function moveTooltip(event) {
    const offset = 15;
    const viewerArea = document.querySelector('.viewer-area');
    const viewerRect = viewerArea.getBoundingClientRect();
    
    const left = event.clientX - viewerRect.left + offset;
    const top = event.clientY - viewerRect.top + offset;
    
    el.customTooltip.style.left = `${left}px`;
    el.customTooltip.style.top = `${top}px`;
}

// Show empty workspace state
function showEmptyState() {
    el.currentImageName.textContent = "No active image";
    el.currentImageDesc.textContent = "Adjust parameters to find annotated images.";
    el.activeImage.classList.add('hidden');
    el.svgOverlay.innerHTML = "";
    el.imageLoader.classList.add('hidden');
    el.annotationsCount.textContent = "0 annotations";
    el.annotationsList.innerHTML = `
        <div class="empty-state">
            <i data-lucide="file-warning"></i>
            <p>No matching annotations available</p>
        </div>
    `;
    el.statImageId.textContent = "-";
    el.statResolution.textContent = "-";
    el.statCocoUrl.textContent = "-";
    el.statCocoUrl.removeAttribute('href');
    
    el.navIndicator.textContent = "Image 0 of 0";
    el.prevBtn.disabled = true;
    el.nextBtn.disabled = true;
    
    lucide.createIcons();
}

// Start application after page load
window.addEventListener('DOMContentLoaded', init);
