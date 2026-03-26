const API_BASE = 'http://localhost:8000';

let singleFile = null;
let batchFiles = [];
let searchFile = null;

// Tab switching
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const tabName = btn.dataset.tab;
        const parentSection = btn.closest('.card');
        
        parentSection.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        parentSection.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        
        btn.classList.add('active');
        parentSection.querySelector(`#${tabName}-tab`).classList.add('active');
    });
});

// Single file upload
const singleDropZone = document.getElementById('single-drop-zone');
const singleFileInput = document.getElementById('single-file-input');
const singlePreview = document.getElementById('single-preview');
const singleUploadBtn = document.getElementById('single-upload-btn');

singleDropZone.addEventListener('click', () => singleFileInput.click());
singleFileInput.addEventListener('change', (e) => handleSingleFile(e.target.files[0]));

setupDragAndDrop(singleDropZone, (files) => handleSingleFile(files[0]));

function handleSingleFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    
    singleFile = file;
    displayPreview([file], singlePreview, false);
    singleUploadBtn.disabled = false;
}

// Batch file upload
const batchDropZone = document.getElementById('batch-drop-zone');
const batchFileInput = document.getElementById('batch-file-input');
const batchPreview = document.getElementById('batch-preview');
const batchUploadBtn = document.getElementById('batch-upload-btn');

batchDropZone.addEventListener('click', () => batchFileInput.click());
batchFileInput.addEventListener('change', (e) => handleBatchFiles(Array.from(e.target.files)));

setupDragAndDrop(batchDropZone, handleBatchFiles);

function handleBatchFiles(files) {
    const imageFiles = files.filter(f => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;
    
    batchFiles = imageFiles;
    displayPreview(imageFiles, batchPreview, true);
    batchUploadBtn.disabled = false;
}

// Search file upload
const searchDropZone = document.getElementById('search-drop-zone');
const searchFileInput = document.getElementById('search-file-input');
const searchPreview = document.getElementById('search-preview');
const imageSearchBtn = document.getElementById('image-search-btn');

searchDropZone.addEventListener('click', () => searchFileInput.click());
searchFileInput.addEventListener('change', (e) => handleSearchFile(e.target.files[0]));

setupDragAndDrop(searchDropZone, (files) => handleSearchFile(files[0]));

function handleSearchFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    
    searchFile = file;
    displayPreview([file], searchPreview, false);
    imageSearchBtn.disabled = false;
}

// Helper: Drag and drop
function setupDragAndDrop(element, callback) {
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        element.addEventListener(eventName, preventDefaults);
    });
    
    ['dragenter', 'dragover'].forEach(eventName => {
        element.addEventListener(eventName, () => element.classList.add('dragover'));
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
        element.addEventListener(eventName, () => element.classList.remove('dragover'));
    });
    
    element.addEventListener('drop', (e) => {
        const files = Array.from(e.dataTransfer.files);
        callback(files);
    });
}

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

// Helper: Display preview
function displayPreview(files, container, showRemove) {
    container.innerHTML = '';
    
    files.forEach((file, index) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const div = document.createElement('div');
            div.className = 'preview-item';
            div.innerHTML = `
                <img src="${e.target.result}" alt="Preview">
                ${showRemove ? `<button class="remove-btn" data-index="${index}">×</button>` : ''}
            `;
            
            if (showRemove) {
                div.querySelector('.remove-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    batchFiles.splice(index, 1);
                    handleBatchFiles(batchFiles);
                });
            }
            
            container.appendChild(div);
        };
        reader.readAsDataURL(file);
    });
}

// Upload handlers
singleUploadBtn.addEventListener('click', async () => {
    if (!singleFile) return;
    
    const tags = document.getElementById('single-tags').value.trim();
    const metadata = tags ? { tags: tags.split(',').map(t => t.trim()).filter(t => t) } : {};
    
    await uploadSingle(singleFile, metadata);
});

batchUploadBtn.addEventListener('click', async () => {
    if (batchFiles.length === 0) return;
    
    const tags = document.getElementById('batch-tags').value.trim();
    await uploadBatch(batchFiles, tags);
});

async function uploadSingle(file, metadata) {
    const formData = new FormData();
    formData.append('file', file);
    if (metadata.tags && metadata.tags.length > 0) {
        formData.append('metadata', JSON.stringify(metadata));
    }
    
    showStatus('Uploading...', 'info');
    singleUploadBtn.disabled = true;
    
    try {
        const response = await fetch(`${API_BASE}/ingest/image`, {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showStatus(`✓ Image uploaded successfully! ID: ${result.image_id}`, 'success');
            singleFile = null;
            singlePreview.innerHTML = '';
            singleFileInput.value = '';
            document.getElementById('single-tags').value = '';
            singleUploadBtn.disabled = true;
            refreshStats();
        } else {
            showStatus(`✗ Upload failed: ${result.detail}`, 'error');
            singleUploadBtn.disabled = false;
        }
    } catch (error) {
        showStatus(`✗ Error: ${error.message}`, 'error');
        singleUploadBtn.disabled = false;
    }
}

async function uploadBatch(files, defaultTags) {
    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    
    if (defaultTags) {
        formData.append('default_tags', defaultTags);
    }
    
    showStatus(`Uploading ${files.length} images...`, 'info');
    batchUploadBtn.disabled = true;
    
    try {
        const response = await fetch(`${API_BASE}/ingest/batch`, {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showStatus(`✓ ${result.processed_count} images uploaded successfully! Processing in background...`, 'success');
            batchFiles = [];
            batchPreview.innerHTML = '';
            batchFileInput.value = '';
            document.getElementById('batch-tags').value = '';
            batchUploadBtn.disabled = true;
            setTimeout(refreshStats, 2000);
        } else {
            showStatus(`✗ Upload failed: ${result.detail}`, 'error');
            batchUploadBtn.disabled = false;
        }
    } catch (error) {
        showStatus(`✗ Error: ${error.message}`, 'error');
        batchUploadBtn.disabled = false;
    }
}

function showStatus(message, type) {
    const statusDiv = document.getElementById('upload-status');
    statusDiv.textContent = message;
    statusDiv.className = `upload-status ${type}`;
    
    if (type === 'success' || type === 'error') {
        setTimeout(() => {
            statusDiv.className = 'upload-status';
        }, 5000);
    }
}

// Search handlers
document.getElementById('text-search-btn').addEventListener('click', async () => {
    const query = document.getElementById('text-query').value.trim();
    const topK = parseInt(document.getElementById('text-top-k').value) || 5;
    
    if (!query) return;
    
    await searchByText(query, topK);
});

document.getElementById('image-search-btn').addEventListener('click', async () => {
    if (!searchFile) return;
    
    const topK = parseInt(document.getElementById('image-top-k').value) || 5;
    const tags = document.getElementById('image-search-tags').value.trim();
    await searchByImage(searchFile, topK, tags);
});

async function searchByText(query, topK) {
    const resultsContainer = document.getElementById('results-container');
    resultsContainer.innerHTML = '<div class="no-results"><p>Searching...</p></div>';
    
    try {
        const response = await fetch(`${API_BASE}/search/text`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, top_k: topK })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            displayResults(result.results, query);
        } else {
            resultsContainer.innerHTML = `<div class="no-results"><p>Error: ${result.detail}</p></div>`;
        }
    } catch (error) {
        resultsContainer.innerHTML = `<div class="no-results"><p>Error: ${error.message}</p></div>`;
    }
}

async function searchByImage(file, topK, tags) {
    const resultsContainer = document.getElementById('results-container');
    resultsContainer.innerHTML = '<div class="no-results"><p>Searching...</p></div>';
    
    const formData = new FormData();
    formData.append('file', file);
    if (tags) formData.append('tags', tags);
    
    try {
        const response = await fetch(`${API_BASE}/search/image?top_k=${topK}`, {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (response.ok) {
            displayResults(result.results);
        } else {
            resultsContainer.innerHTML = `<div class="no-results"><p>Error: ${result.detail}</p></div>`;
        }
    } catch (error) {
        resultsContainer.innerHTML = `<div class="no-results"><p>Error: ${error.message}</p></div>`;
    }
}

function displayResults(results, query) {
    const container = document.getElementById('results-container');
    
    if (!results || results.length === 0) {
        container.innerHTML = '<div class="no-results"><p>No results found.</p></div>';
        return;
    }
    
    container.innerHTML = '';
    
    results.forEach(result => {
        const div = document.createElement('div');
        div.className = 'result-item';
        
        const isTagMatch = result.metadata?.tag_match === true;
        const tags = result.metadata?.tags || [];
        const matchedTags = result.metadata?.matched_tags || [];
        const imageUrl = result.metadata?.image_url || (result.metadata?.stored_filename ? `/uploads/${result.metadata.stored_filename}` : null);
        
        let tagsHtml = '';
        if (tags.length > 0) {
            tagsHtml = '<div class="result-tags">';
            tags.forEach(tag => {
                const isMatched = matchedTags.includes(tag);
                tagsHtml += `<span class="tag ${isMatched ? 'matched' : ''}">${tag}</span>`;
            });
            tagsHtml += '</div>';
        }
        
        div.innerHTML = `
            ${imageUrl ? `<img src="${imageUrl}" alt="Search result">` : `<div style="width: 100%; height: 200px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); display: flex; align-items: center; justify-content: center; color: white; font-size: 3rem;">🖼️</div>`}
            <div class="result-info">
                <div class="result-score ${isTagMatch ? 'tag-match' : ''}">
                    ${isTagMatch ? '⭐ Tag Match • ' : ''}
                    Score: ${(result.score * 100).toFixed(1)}%
                </div>
                <div class="result-id">ID: ${result.id}</div>
                ${tagsHtml}
            </div>
        `;
        
        container.appendChild(div);
    });
}

// Stats
document.getElementById('refresh-stats-btn').addEventListener('click', refreshStats);

async function refreshStats() {
    try {
        const response = await fetch(`${API_BASE}/stats`);
        const data = await response.json();
        
        if (response.ok) {
            document.getElementById('total-images').textContent = data.total_images;
        }
    } catch (error) {
        console.error('Failed to fetch stats:', error);
    }
}

// Initial stats load
refreshStats();
