// Application State
const state = {
    images: [],
    annotations: [],
    categories: {},
    annotationsByImageId: {},
    categoryNames: {},
    filteredImages: [],
    currentImageIndex: -1,
    showBBoxes: true,
    showLabels: true,
    activeAnnotationId: null,
    filterQuery: ""
};

// Elements Cache
const el = {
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

// Helper: HSL to RGB array conversion for CSS variables
function hslToRgb(h, s, l) {
    h /= 360;
    let r, g, b;
    if (s === 0) {
        r = g = b = l;
    } else {
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1/6) return p + (q - p) * 6 * t;
            if (t < 1/2) return q;
            if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
            return p;
        };
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1/3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1/3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

// Generate distinct colors based on category id
function getCategoryColor(catId) {
    const hue = (catId * 137.5) % 360; // Golden angle approximation for distribution
    const rgb = hslToRgb(hue, 0.85, 0.55);
    return {
        hsl: `hsl(${hue}, 85%, 55%)`,
        rgb: rgb.join(', ')
    };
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
        state.categories = data.categories;
        state.filteredImages = [...state.images];
        
        // Map category IDs to names and icons
        data.categories.forEach(cat => {
            state.categoryNames[cat.id] = cat.name;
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
        applyFilter();
        
        if (state.filteredImages.length > 0) {
            selectImage(0);
        } else {
            showEmptyState();
        }
        
        lucide.createIcons();
    } catch (err) {
        console.error("Initialization failed:", err);
        el.errorMessage.textContent = err.message || "Failed to contact the backend Flask server.";
        el.errorModal.classList.remove('hidden');
    }
}

// Setup Keyboard & Click event handlers
function setupEventListeners() {
    // Navigation Buttons
    el.prevBtn.addEventListener('click', () => navigateImage(-1));
    el.nextBtn.addEventListener('click', () => navigateImage(1));
    
    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT') return; // Skip inside search
        if (e.key === 'ArrowLeft') navigateImage(-1);
        if (e.key === 'ArrowRight') navigateImage(1);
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

    // Filtering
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
        
        // Update stats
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
    const anns = state.annotationsByImageId[img.id] || [];
    const classesCountMap = {};
    
    anns.forEach(a => {
        const catName = state.categoryNames[a.category_id];
        classesCountMap[catName] = (classesCountMap[catName] || 0) + 1;
    });

    const classStrings = Object.entries(classesCountMap).map(([name, count]) => `${count} ${name}${count > 1 ? 's' : ''}`);
    el.currentImageDesc.textContent = classStrings.length > 0 
        ? `Contains: ${classStrings.join(', ')}` 
        : 'No annotations found';
        
    el.statImageId.textContent = img.id;
    el.statCocoUrl.textContent = "COCO URL";
    el.statCocoUrl.href = img.coco_url;

    // Trigger Image load
    el.activeImage.classList.add('hidden');
    el.imageLoader.classList.remove('hidden');
    el.activeImage.src = `/static/coco_images/${img.file_name}`;

    // Update Nav bar
    el.navIndicator.textContent = `Image ${index + 1} of ${state.filteredImages.length}`;
    el.prevBtn.disabled = index === 0;
    el.nextBtn.disabled = index === state.filteredImages.length - 1;

    // Render Annotations sidebar list
    renderAnnotationsList(anns);
}

// Step previous or next in list
function navigateImage(direction) {
    const newIdx = state.currentImageIndex + direction;
    if (newIdx >= 0 && newIdx < state.filteredImages.length) {
        selectImage(newIdx);
    }
}

// Apply class query filters to image dataset list
function applyFilter() {
    if (!state.filterQuery) {
        state.filteredImages = [...state.images];
        el.filterStatus.textContent = `Showing all ${state.images.length} images`;
    } else {
        state.filteredImages = state.images.filter(img => {
            const anns = state.annotationsByImageId[img.id] || [];
            return anns.some(ann => {
                const catName = state.categoryNames[ann.category_id] || "";
                return catName.toLowerCase().includes(state.filterQuery);
            });
        });
        el.filterStatus.textContent = `Found ${state.filteredImages.length} of ${state.images.length} images`;
    }

    renderSidebarList();

    if (state.filteredImages.length > 0) {
        selectImage(0);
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
        
        const anns = state.annotationsByImageId[img.id] || [];
        const uniqueCatIds = [...new Set(anns.map(a => a.category_id))];
        
        let pillHtml = uniqueCatIds.slice(0, 3).map(catId => {
            const catName = state.categoryNames[catId];
            return `<span class="class-pill" title="${catName}">${catName}</span>`;
        }).join('');
        
        if (uniqueCatIds.length > 3) {
            pillHtml += `<span class="class-pill">+${uniqueCatIds.length - 3}</span>`;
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
                    <span>${anns.length} labels</span>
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
    // Clear SVG overlay
    el.svgOverlay.innerHTML = "";
    
    if (!state.showBBoxes || state.currentImageIndex === -1) return;
    
    const img = state.filteredImages[state.currentImageIndex];
    const anns = state.annotationsByImageId[img.id] || [];
    
    anns.forEach(ann => {
        const [x, y, w, h] = ann.bbox;
        const catName = state.categoryNames[ann.category_id] || "Unknown";
        const color = getCategoryColor(ann.category_id);
        
        // 1. Create Bounding Box Rect
        const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rect.setAttribute("x", x);
        rect.setAttribute("y", y);
        rect.setAttribute("width", w);
        rect.setAttribute("height", h);
        rect.setAttribute("class", "bbox-rect");
        rect.setAttribute("id", `bbox-${ann.id}`);
        rect.style.setProperty("--bbox-rgb", color.rgb);
        rect.style.setProperty("--bbox-color", color.hsl);
        
        // 2. Interactive SVG hovering
        rect.addEventListener('mouseenter', (e) => {
            highlightAnnotation(ann.id, true);
            showTooltip(e, catName, ann.bbox);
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
            labelGroup.style.setProperty("--bbox-rgb", color.rgb);
            
            // Estimate label size
            const labelText = catName;
            const textWidth = labelText.length * 6 + 10;
            const textHeight = 16;
            
            // Render label above bbox, or inside if bbox touches top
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
                <p>No annotations on this image</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }
    
    anns.forEach(ann => {
        const catName = state.categoryNames[ann.category_id] || "Unknown";
        const color = getCategoryColor(ann.category_id);
        const [x, y, w, h] = ann.bbox.map(val => Math.round(val));
        
        const card = document.createElement('div');
        card.className = 'annotation-card';
        card.setAttribute('id', `ann-card-${ann.id}`);
        card.style.setProperty("--bbox-rgb", color.rgb);
        
        card.innerHTML = `
            <div class="ann-card-header">
                <span class="ann-class" style="color: ${color.hsl}">${catName}</span>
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
    
    // Highlight SVG Rect
    const rect = document.getElementById(`bbox-${annId}`);
    if (rect) {
        rect.classList.toggle('highlighted', isHighlighted);
        // Move highlighted bbox to front of SVG stack so it paints on top
        if (isHighlighted) {
            el.svgOverlay.appendChild(rect);
            const label = document.getElementById(`bbox-label-${annId}`);
            if (label) el.svgOverlay.appendChild(label);
        }
    }
    
    // Highlight Details Card
    const card = document.getElementById(`ann-card-${annId}`);
    if (card) {
        card.classList.toggle('highlighted', isHighlighted);
        if (isHighlighted) {
            card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    }
}

// Tooltip helpers
function showTooltip(event, catName, bbox) {
    const [x, y, w, h] = bbox.map(val => Math.round(val));
    el.customTooltip.querySelector('.tooltip-title').textContent = catName;
    el.customTooltip.querySelector('.tooltip-title').style.color = getCategoryColor(state.annotations.find(a => state.categoryNames[a.category_id] === catName)?.category_id || 1).hsl;
    el.customTooltip.querySelector('.tooltip-body').innerHTML = `Box: [${x}, ${y}, ${w}, ${h}]`;
    
    el.customTooltip.style.opacity = '1';
    moveTooltip(event);
}

function hideTooltip() {
    el.customTooltip.style.opacity = '0';
}

function moveTooltip(event) {
    const offset = 15;
    // Get mouse position relative to workspace viewport
    const containerRect = el.imageContainer.getBoundingClientRect();
    
    // Position inside the relative viewer-area element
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
    el.currentImageDesc.textContent = "Adjust search queries to find annotated images.";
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
