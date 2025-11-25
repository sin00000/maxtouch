ClickBattle.init("sin"); // 자기 닉네임
// // Game state
const gameState = {
    currentImage: 1,
    currentClicks: 0,
    totalImages: 22
};

// Click requirements for each image range
const clickRequirements = {
    1: 3,   // Images 1-3: 3 clicks
    4: 5,   // Images 4-5: 5 clicks
    6: 7,   // Images 6-10: 7 clicks
    11: 10, // Images 11-15: 10 clicks
    16: 15, // Images 16-20: 15 clicks
    21: 100, // Image 21: 100 clicks
    22: 1   // Image 22: auto-transition (1 click to view)
};

// Function to get required clicks for current image
function getRequiredClicks(imageNumber) {
    if (imageNumber <= 3) return clickRequirements[1];
    if (imageNumber <= 5) return clickRequirements[4];
    if (imageNumber <= 10) return clickRequirements[6];
    if (imageNumber <= 15) return clickRequirements[11];
    if (imageNumber <= 20) return clickRequirements[16];
    if (imageNumber === 21) return clickRequirements[21];
    if (imageNumber === 22) return clickRequirements[22];
    return 3;
}

// DOM elements
const startScreen = document.getElementById('start-screen');
const startButton = document.getElementById('start-button');
const imageContainer = document.getElementById('image-container');
const currentImg = document.getElementById('current-img');
const progressFill = document.getElementById('progress-fill');
const currentClicksSpan = document.getElementById('current-clicks');
const totalClicksSpan = document.getElementById('total-clicks');
const requiredClicksSpan = document.getElementById('required-clicks');
const completionOverlay = document.getElementById('completion-overlay');
const specialPopup = document.getElementById('special-popup');
const confirmButton = document.getElementById('confirm-button');
const collectionGrid = document.getElementById('collection-grid');
const collectedCountSpan = document.getElementById('collected-count');
const finalGridOverlay = document.getElementById('final-grid-overlay');
const finalGrid = document.getElementById('final-grid');

// Audio - preload and optimize for quick playback with pooling
const clickSound = new Audio('click.wav');
clickSound.preload = 'auto';
clickSound.load();

// Background music
const bgMusic = new Audio('bgmusic.mp3'); // You can also use .wav, .ogg, etc.
bgMusic.loop = true;
bgMusic.volume = 0.3; // 30% volume for background ambience
bgMusic.preload = 'auto';
bgMusic.load(); // Ensure BGM is loaded

// Audio pool for handling rapid clicks without memory leaks
const audioPool = [];
const audioPoolAlt = []; // Alternative sound pool for images 10+
const MAX_POOL_SIZE = 10;
let currentPoolIndex = 0;
let currentPoolIndexAlt = 0;

// Initialize audio pool for click.wav
for (let i = 0; i < MAX_POOL_SIZE; i++) {
    const audio = new Audio('click.wav');
    audio.preload = 'auto';
    audio.load();
    // Auto-cleanup: reset when audio finishes playing
    audio.addEventListener('ended', () => {
        audio.currentTime = 0;
    });
    audioPool.push(audio);
}

// Initialize audio pool for aa.wav (images 11+)
for (let i = 0; i < MAX_POOL_SIZE; i++) {
    const audio = new Audio('aa.wav');
    audio.playbackRate = 10.0; // 10x faster playback
    audio.preload = 'auto';
    audio.load();
    // Auto-cleanup: reset when audio finishes playing
    audio.addEventListener('ended', () => {
        audio.currentTime = 0;
    });
    audioPoolAlt.push(audio);
}

// Play sound from pool - switches to aa.wav from image 11
function playClickSound() {
    try {
        // Use aa.wav for images 11 and above, click.wav for images 1-10
        const useAltSound = gameState.currentImage >= 11;
        const pool = useAltSound ? audioPoolAlt : audioPool;
        const poolIndex = useAltSound ? currentPoolIndexAlt : currentPoolIndex;

        const audio = pool[poolIndex];
        // Reset to beginning if still playing
        audio.currentTime = 0;
        audio.play().catch(err => {
            console.warn('Audio playback failed:', err);
        });

        // Move to next audio in pool
        if (useAltSound) {
            currentPoolIndexAlt = (currentPoolIndexAlt + 1) % MAX_POOL_SIZE;
        } else {
            currentPoolIndex = (currentPoolIndex + 1) % MAX_POOL_SIZE;
        }
    } catch (err) {
        console.warn('Audio playback error:', err);
    }
}

// Initialize collection grid
function initCollectionGrid() {
    collectionGrid.innerHTML = '';
    // Create 20 grid items (5 columns x 4 rows)
    for (let i = 1; i <= 20; i++) {
        const item = document.createElement('div');
        item.className = 'collection-item locked';
        item.id = `collection-item-${i}`;
        item.dataset.imageNumber = i;
        collectionGrid.appendChild(item);
    }
    updateCollectionGrid();
}

// Update collection grid display
function updateCollectionGrid() {
    // Update collected count
    const completedImages = gameState.currentImage > 20 ? 20 : gameState.currentImage - 1;
    collectedCountSpan.textContent = completedImages;

    // Update each grid item
    for (let i = 1; i <= 20; i++) {
        const item = document.getElementById(`collection-item-${i}`);
        if (!item) continue;

        // Remove all state classes
        item.classList.remove('locked', 'completed', 'current');

        if (i < gameState.currentImage) {
            // Completed image - show thumbnail
            item.classList.add('completed');
            // Check if thumbnail already exists
            if (!item.querySelector('img')) {
                const img = document.createElement('img');
                img.src = `image/${i}.png`;
                img.alt = `Toy ${i}`;
                img.loading = 'lazy';
                item.innerHTML = ''; // Clear the ■ symbol
                item.appendChild(img);
            }
        } else if (i === gameState.currentImage && gameState.currentImage <= 20) {
            // Current image - highlight
            item.classList.add('current');
        } else {
            // Locked image - show ■
            item.classList.add('locked');
            item.innerHTML = ''; // Will show ■ via CSS
        }
    }
}

// Initialize game
function initGame() {
    console.log('Initializing game state...');
    gameState.currentImage = 1;
    gameState.currentClicks = 0;
    isTransitioning = false;
    isGameReady = false; // Game not ready until start button is clicked
    initCollectionGrid();
    updateDisplay();
    completionOverlay.classList.remove('show');
    console.log('Game state initialized, waiting for start button...');
}

// Update horror atmosphere based on progress
function updateHorrorAtmosphere() {
    // Calculate darkness level (0-20 images = 0-100% darkness)
    const imageNum = Math.min(gameState.currentImage, 20);
    const darknessPercent = ((imageNum - 1) / 19) * 100; // 0% at image 1, 100% at image 20

    // Background transitions from white to black
    const bgGrayValue = Math.round(255 - (255 * darknessPercent / 100));
    const backgroundColor = `rgb(${bgGrayValue}, ${bgGrayValue}, ${bgGrayValue})`;

    // Vignette intensity increases with darkness
    const vignetteIntensity = darknessPercent / 100;

    // Text color switches at image 11 for readability
    const textTheme = imageNum <= 10 ? 'light' : 'dark';

    // Apply to body
    document.body.style.backgroundColor = backgroundColor;
    document.body.style.transition = 'background-color 0.8s ease';
    document.body.setAttribute('data-darkness', Math.round(darknessPercent));
    document.body.setAttribute('data-theme', textTheme);
    document.body.style.setProperty('--vignette-intensity', vignetteIntensity);
    document.body.style.setProperty('--horror-level', darknessPercent / 100);
}

// Update display elements
function updateDisplay() {
    const requiredClicks = getRequiredClicks(gameState.currentImage);

    currentClicksSpan.textContent = gameState.currentClicks;
    totalClicksSpan.textContent = requiredClicks;
    requiredClicksSpan.textContent = requiredClicks;

    // Update progress bar
    const progress = (gameState.currentClicks / requiredClicks) * 100;
    progressFill.style.width = `${Math.min(progress, 100)}%`;

    // Update image
    currentImg.src = `image/${gameState.currentImage}.png`;
    currentImg.alt = `Image ${gameState.currentImage}`;

    // Update horror atmosphere
    updateHorrorAtmosphere();
}

// Create click ripple effect
function createRipple(event) {
    const ripple = document.createElement('div');
    ripple.className = 'click-ripple';

    const rect = imageContainer.getBoundingClientRect();
    const x = (event.clientX || (event.touches && event.touches[0] ? event.touches[0].clientX : rect.width / 2)) - rect.left;
    const y = (event.clientY || (event.touches && event.touches[0] ? event.touches[0].clientY : rect.height / 2)) - rect.top;

    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.style.transform = 'translate(-50%, -50%)';

    imageContainer.appendChild(ripple);

    // Remove ripple after animation completes
    setTimeout(() => {
        ripple.remove();
    }, 800);
}

// Track if transition is in progress and game readiness
let isTransitioning = false;
let isGameReady = false;

// Handle click/touch
function handleClick(event) {
    event.preventDefault();

    // Prevent clicks until game is fully initialized
    if (!isGameReady) {
        console.log('Game not ready yet, ignoring click');
        return;
    }

    // Prevent clicks during transitions
    if (isTransitioning) {
        console.log('Transition in progress, ignoring click');
        return;
    }

    // Record click for ClickBattle
    ClickBattle.recordClick();

    // Increment clicks immediately
    gameState.currentClicks++;
    const requiredClicks = getRequiredClicks(gameState.currentImage);

    // Update UI immediately for instant feedback
    currentClicksSpan.textContent = gameState.currentClicks;
    totalClicksSpan.textContent = requiredClicks;
    requiredClicksSpan.textContent = requiredClicks;

    // Update progress bar immediately
    const progress = (gameState.currentClicks / requiredClicks) * 100;
    progressFill.style.width = `${Math.min(progress, 100)}%`;

    // Add subtle pulse to counter on each click
    const progressText = document.querySelector('.progress-text');
    progressText.classList.remove('clicked-pulse');
    void progressText.offsetWidth; // Force reflow
    progressText.classList.add('clicked-pulse');

    // Add clicked animation to image for tactile feedback
    imageContainer.classList.remove('clicked');
    void imageContainer.offsetWidth; // Force reflow
    imageContainer.classList.add('clicked');

    // Play click sound immediately
    playClickSound();

    // Create ripple effect
    createRippleThrottled(event);

    // Check if current image is complete
    if (gameState.currentClicks >= requiredClicks) {
        // Prevent further clicks during transition
        isTransitioning = true;
        console.log(`Image ${gameState.currentImage} complete, transitioning...`);

        // Special handling for image 20 - show popup
        if (gameState.currentImage === 20) {
            console.log('Showing special popup after image 20');
            showSpecialPopup();
            isTransitioning = false;
        }
        // Move to next image (including image 21 -> 22)
        else if (gameState.currentImage < gameState.totalImages) {
            console.log(`Moving to image ${gameState.currentImage + 1}`);
            nextImage();
            // Keep transition locked until animation completes
        }
        // After image 22, show final grid
        else {
            console.log('Game complete, showing final grid');
            completeGame();
            isTransitioning = false;
        }
    }
}

// Throttled ripple creation - limit to max 5 active ripples
let activeRipples = 0;
const MAX_RIPPLES = 5;

function createRippleThrottled(event) {
    if (activeRipples >= MAX_RIPPLES) {
        return; // Skip creating ripple if too many active
    }

    activeRipples++;
    requestAnimationFrame(() => {
        createRipple(event);
        setTimeout(() => {
            activeRipples--;
        }, 800); // Match ripple animation duration
    });
}

// Show special popup after image 20
function showSpecialPopup() {
    specialPopup.classList.add('show');
}

// Handle confirm button click - unlock image 21
function handleConfirmClick() {
    ClickBattle.recordClick();
    console.log('Confirm button clicked, moving to image 21');

    // Prevent double-clicking the confirm button
    if (isTransitioning) {
        console.log('Already transitioning, ignoring confirm click');
        return;
    }

    isTransitioning = true;

    // Hide popup
    specialPopup.classList.remove('show');

    // Move to image 21
    setTimeout(() => {
        nextImage();
        isTransitioning = false;
    }, 300);
}

// Move to next image
function nextImage() {
    // Ensure we don't skip or duplicate images
    const previousImage = gameState.currentImage;
    gameState.currentImage++;
    gameState.currentClicks = 0;

    console.log(`Transitioning from image ${previousImage} to ${gameState.currentImage}`);

    // Update display immediately - no waiting
    updateDisplay();
    updateCollectionGrid();
    console.log(`Display updated for image ${gameState.currentImage}`);

    // Add transition animation after display update
    currentImg.classList.add('image-transition');

    // Remove transition class and unlock clicks after animation completes
    setTimeout(() => {
        currentImg.classList.remove('image-transition');
        isTransitioning = false;
    }, 400);
}

// Show final grid with all 20 images
function showFinalGrid() {
    // Generate grid items
    finalGrid.innerHTML = '';
    for (let i = 1; i <= 20; i++) {
        const item = document.createElement('div');
        item.className = 'final-grid-item';

        const img = document.createElement('img');
        img.src = `image/${i}.png`;
        img.alt = `Toy ${i}`;

        const number = document.createElement('div');
        number.className = 'item-number';
        number.textContent = i;

        item.appendChild(img);
        item.appendChild(number);

        // Add click handler
        item.addEventListener('click', () => {
            ClickBattle.recordClick();
            playClickSound();
        });

        finalGrid.appendChild(item);
    }

    finalGridOverlay.classList.add('show');
}

// Complete game
function completeGame() {
    showFinalGrid();
}

// Start game functionality
startButton.addEventListener('click', () => {
    ClickBattle.recordClick();
    console.log('Start button clicked, initializing game...');

    // Start background music with user interaction
    bgMusic.play().then(() => {
        console.log('Background music started successfully');
    }).catch(err => {
        console.warn('Background music autoplay failed:', err);
    });

    // Hide start screen
    startScreen.classList.add('hidden');
    setTimeout(() => {
        startScreen.style.display = 'none';
        // Mark game as ready after start screen fully hidden
        isGameReady = true;
        console.log('Game is now ready for input');
    }, 500);
});

// Event listeners
imageContainer.addEventListener('click', handleClick);
imageContainer.addEventListener('touchstart', handleClick, { passive: false });

// Confirm button listener
confirmButton.addEventListener('click', handleConfirmClick);
confirmButton.addEventListener('touchstart', handleConfirmClick);

// Prevent context menu on long press
imageContainer.addEventListener('contextmenu', (e) => {
    ClickBattle.recordClick();
    e.preventDefault();
});

// Prevent double-tap zoom on mobile
let lastTouchEnd = 0;
imageContainer.addEventListener('touchend', (event) => {
    ClickBattle.recordClick();
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
        event.preventDefault();
    }
    lastTouchEnd = now;
}, false);

// Initialize game on load
initGame();
