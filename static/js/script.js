document.addEventListener('DOMContentLoaded', () => {
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const imagePreviewContainer = document.getElementById('imagePreviewContainer');
    const imagePreview = document.getElementById('imagePreview');
    const removeImageBtn = document.getElementById('removeImageBtn');
    const extractBtn = document.getElementById('extractBtn');
    const btnText = extractBtn.querySelector('.btn-text');
    const loader = extractBtn.querySelector('.loader');
    const receiptForm = document.getElementById('receiptForm');
    const successMessage = document.getElementById('successMessage');

    // Modal elements
    const imageModal = document.getElementById('imageModal');
    const modalImage = document.getElementById('modalImage');
    const modalClose = document.querySelector('.modal-close');
    
    // UI Enhancements
    const scannerLaser = document.getElementById('scannerLaser');
    const glassPanels = document.querySelectorAll('.glass-panel');

    // --- 3D Tilt Effect for Glass Panels ---
    glassPanels.forEach(panel => {
        panel.addEventListener('mousemove', (e) => {
            const rect = panel.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            
            const rotateX = ((y - centerY) / centerY) * -5;
            const rotateY = ((x - centerX) / centerX) * 5;
            
            panel.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        });

        panel.addEventListener('mouseleave', () => {
            panel.style.transform = `perspective(1000px) rotateX(0) rotateY(0)`;
        });
    });

    if (!dropZone) return; // Guard clause for pages without the scanner form

    let selectedFile = null;

    // --- Drag and Drop Handling ---

    // Prevent default drag behaviors
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
        document.body.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    // Highlight drop zone when item is dragged over it
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, highlight, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, unhighlight, false);
    });

    function highlight(e) {
        dropZone.classList.add('dragover');
    }

    function unhighlight(e) {
        dropZone.classList.remove('dragover');
    }

    // Handle dropped files
    dropZone.addEventListener('drop', handleDrop, false);

    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    }

    // Handle file input click
    dropZone.addEventListener('click', (e) => {
        if (e.target !== removeImageBtn) {
            fileInput.click();
        }
    });

    fileInput.addEventListener('change', function () {
        handleFiles(this.files);
    });

    function handleFiles(files) {
        if (files.length > 0) {
            const file = files[0];

            // Check if it's an image
            if (!file.type.startsWith('image/')) {
                alert('Please upload an image file.');
                return;
            }

            selectedFile = file;

            // Show preview
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onloadend = function () {
                imagePreview.src = reader.result;
                imagePreviewContainer.classList.remove('hidden');
                extractBtn.disabled = false;
                successMessage.classList.add('hidden'); // Hide success message on new upload
            }
        }
    }

    // Remove image
    removeImageBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent opening file dialog
        selectedFile = null;
        fileInput.value = '';
        imagePreview.src = '';
        imagePreviewContainer.classList.add('hidden');
        extractBtn.disabled = true;
    });

    // --- Modal Handling ---

    // Open modal when clicking the image preview
    imagePreview.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent opening file dialog
        if (imagePreview.src) {
            modalImage.src = imagePreview.src;
            imageModal.classList.remove('hidden');
        }
    });

    // Close modal when clicking the close button
    modalClose.addEventListener('click', () => {
        imageModal.classList.add('hidden');
    });

    // Close modal when clicking outside the image
    imageModal.addEventListener('click', (e) => {
        if (e.target === imageModal) {
            imageModal.classList.add('hidden');
        }
    });

    // Close modal on Escape key press
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !imageModal.classList.contains('hidden')) {
            imageModal.classList.add('hidden');
        }
    });

    // --- API Call Handling ---

    extractBtn.addEventListener('click', async () => {
        if (!selectedFile) return;

        // UI Loading state
        extractBtn.disabled = true;
        btnText.classList.add('hidden');
        loader.classList.remove('hidden');
        if (scannerLaser) scannerLaser.classList.remove('hidden');

        const formData = new FormData();
        formData.append('receipt', selectedFile);

        try {
            const response = await fetch('/api/extract', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to extract data');
            }

            const data = await response.json();

            // Populate form
            populateForm(data);

        } catch (error) {
            console.error('Error:', error);
            alert('Error extracting information: ' + error.message);
        } finally {
            // Restore UI
            extractBtn.disabled = false;
            btnText.classList.remove('hidden');
            loader.classList.add('hidden');
            if (scannerLaser) scannerLaser.classList.add('hidden');
        }
    });

    function populateForm(data) {
        const fields = {
            'merchant_name': data.merchant_name || '',
            'date': data.date || '',
            'total_amount': data.total_amount || '',
            'currency': data.currency || ''
        };

        for (const [id, value] of Object.entries(fields)) {
            const input = document.getElementById(id);
            if (input) {
                // Set value
                input.value = value;

                // Add flash animation to show it was updated
                input.classList.remove('updated-field');
                // Trigger reflow
                void input.offsetWidth;
                input.classList.add('updated-field');
            }
        }
    }

    // --- Form Submission Handling ---

    receiptForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData(receiptForm);
        const finalData = Object.fromEntries(formData.entries());
        const submitBtn = document.getElementById('submitBtn');
        const originalText = submitBtn.textContent;

        submitBtn.textContent = 'Saving...';
        submitBtn.disabled = true;

        try {
            const response = await fetch('/api/receipts', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(finalData)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to save data');
            }

            const data = await response.json();
            console.log('Successfully saved to database:', data);

            // Show success state
            successMessage.classList.remove('hidden');

            submitBtn.textContent = 'Saved!';
            submitBtn.style.background = 'linear-gradient(135deg, #059669 0%, #047857 100%)';

            setTimeout(() => {
                submitBtn.textContent = originalText;
                submitBtn.style.background = '';
                submitBtn.disabled = false;
                successMessage.classList.add('hidden');
                

            }, 3000);

        } catch (error) {
            console.error('Error saving data:', error);
            alert('Error saving information: ' + error.message);
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    });
});
