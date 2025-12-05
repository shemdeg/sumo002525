document.addEventListener('DOMContentLoaded', () => {
    const navPlaceholder = document.getElementById('nav-placeholder');
    if (navPlaceholder) {
        fetch('/nav.html')
            .then(response => response.text())
            .then(data => {
                navPlaceholder.innerHTML = data;
                // Once the nav is loaded, initialize its scripts
                initializeNavbar();
            })
            .catch(error => {
                console.error('Error loading navigation bar:', error);
                navPlaceholder.innerHTML = '<p style="color:red; text-align:center;">Failed to load navigation bar.</p>';
            });
    }
});

async function getDatabase() {
    try {
        const response = await fetch('/json/products.json');
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching the database:', error);
        return null;
    }
}

function populateCategories(db) {
    const popupContent = document.querySelector('.category-popup-content');
    if (!db || !db.categories || !popupContent) return;
    popupContent.innerHTML = '';
    for (const key in db.categories) {
        const category = db.categories[key];
        const categoryUrl = `/category.html?cat=${key}`;
        const item = document.createElement('a');
        item.href = categoryUrl;
        item.className = 'category-item';
        item.innerHTML = `
            <div class="category-item-image-wrapper">
                <img src="${category.image}" alt="${category.name}">
            </div>
            <span>${category.name}</span>
        `;
        popupContent.appendChild(item);
    }
}

function generateAllSuggestions(db) {
    if (!db || !db.categories) return [];
    const suggestions = [];
    for (const key in db.categories) {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Set to beginning of today for accurate comparison

        const category = db.categories[key];
        suggestions.push({ name: category.name, type: 'category', url: `/category.html?cat=${key}`, image: category.image });
        category.products.forEach(product => {
            const expireDate = product.expire_date ? new Date(product.expire_date) : null;
            // Add product only if it has no expire date or the date is in the future
            if (!expireDate || expireDate >= today) {
                suggestions.push({ name: product.name, type: 'product', url: `/product.html?id=${product.id}`, image: product.images[0] });
            }
        });
    }
    return suggestions;
}

function populateSuggestions(suggestions, container) {
    container.innerHTML = '';
    if (!suggestions || suggestions.length === 0) {
        container.innerHTML = `<div class="suggestion-item">No results found</div>`;
        return;
    }
    suggestions.slice(0, 10).forEach(suggestion => {
        const item = document.createElement('a');
        item.href = suggestion.url;
        item.className = 'suggestion-item';
        let iconHtml = `<img src="${suggestion.image}" alt="${suggestion.name}" class="suggestion-image">`;
        item.innerHTML = `${iconHtml}<span>${suggestion.name}</span>`;
        container.appendChild(item);
    });
}

function initializeNavbar() {
    // --- Navbar scroll behavior ---
    const header = document.querySelector('.main-header');
    if (header) {
        let lastScrollTop = 0;
        window.addEventListener('scroll', function() {
            let scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            if (scrollTop > lastScrollTop && scrollTop > header.offsetHeight) {
                header.classList.add('header-hidden');
            } else {
                header.classList.remove('header-hidden');
            }
            lastScrollTop = scrollTop <= 0 ? 0 : scrollTop;
        }, false);
    }

    // --- Category Popup behavior ---
    const categoryContainer = document.querySelector('.category-button-container');
    const categoryPopup = document.querySelector('.category-popup');
    if (categoryContainer && categoryPopup) {
        // Add header and close button for mobile view
        categoryPopup.insertAdjacentHTML('afterbegin', `
            <div class="category-popup-header">
                <h2>კატეგორიები</h2>
                <span class="material-symbols-rounded category-popup-close-btn">close</span>
            </div>
        `);

        const closeBtn = categoryPopup.querySelector('.category-popup-close-btn');
        // Always attach the close button listener
        closeBtn.addEventListener('click', () => categoryPopup.classList.remove('visible'));

        // Desktop hover behavior
        if (window.innerWidth > 768) {
            let hidePopupTimeout;
            categoryContainer.addEventListener('mouseenter', () => { clearTimeout(hidePopupTimeout); categoryPopup.classList.add('visible'); });
            categoryContainer.addEventListener('mouseleave', () => { 
                hidePopupTimeout = setTimeout(() => { categoryPopup.classList.remove('visible'); }, 200); 
            });
            // This is crucial for desktop: keep the popup open when the mouse is over it.
            categoryPopup.addEventListener('mouseenter', () => { clearTimeout(hidePopupTimeout); });
        } else {
            // Mobile click behavior
            categoryContainer.addEventListener('click', (e) => {
                e.stopPropagation();
                categoryPopup.classList.add('visible');
            });
            // Prevent clicks inside the mobile popup from closing it
            categoryPopup.addEventListener('click', (e) => e.stopPropagation());
        }
    }

    // --- Search Suggestions & Auth Check ---
    async function setupSearchAndAuth() {
        const db = await getDatabase();
        if (!db) return;

        populateCategories(db);

        const searchInput = document.querySelector('.search-bar input');
        const suggestionsPopup = document.querySelector('.search-suggestions-popup');
        const suggestionsContent = document.querySelector('.search-suggestions-content');
        const pageOverlay = document.getElementById('page-overlay');
        const allSuggestions = generateAllSuggestions(db);
        const initialSuggestions = allSuggestions.filter(s => s.type === 'category');

        if (searchInput && suggestionsPopup && pageOverlay) {
            searchInput.addEventListener('focus', () => {
                pageOverlay.classList.add('visible');
                suggestionsPopup.classList.add('visible');
                if (searchInput.value === '') populateSuggestions(initialSuggestions, suggestionsContent);
            });
            searchInput.addEventListener('blur', () => { setTimeout(() => { pageOverlay.classList.remove('visible'); suggestionsPopup.classList.remove('visible'); }, 200); });
            searchInput.addEventListener('input', () => {
                const query = searchInput.value.toLowerCase();
                let filtered = query ? allSuggestions.filter(s => s.name.toLowerCase().includes(query)) : initialSuggestions;
                populateSuggestions(filtered, suggestionsContent);
            });
            searchInput.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' && searchInput.value.trim() !== '') {
                    window.location.href = `/search_result.html?search_key=${encodeURIComponent(searchInput.value.trim())}`;
                }
            });
        }

        // --- Auth Check ---
        const session = JSON.parse(localStorage.getItem('user_session'));
        const authButton = document.getElementById('auth-button');
        const profileMenu = document.getElementById('profile-menu-container');
        const pfpTrigger = document.getElementById('profile-pfp-trigger');
        const profilePopup = document.getElementById('profile-popup');

        if (session && session.isLoggedIn) {
            if (authButton) authButton.style.display = 'none';
            if (profileMenu) profileMenu.style.display = 'block';

            if (pfpTrigger) {
                const userInitial = session.email ? session.email.charAt(0).toUpperCase() : '?';
                pfpTrigger.innerHTML = `<div class="profile-pfp">${userInitial}</div>`;
            }
            
            if (profilePopup) {
                profilePopup.innerHTML = `
                    <a href="/orders.html" class="profile-popup-item"><span class="material-symbols-rounded" style="color: var(--accent);">receipt_long</span>თქვენი შეკვეთები</a>
                    <a href="/profile.html" class="profile-popup-item"><span class="material-symbols-rounded"style="color: var(--accent);">person</span>თქვენი პროფილი</a>
                    <a href="/addresses.html" class="profile-popup-item"><span class="material-symbols-rounded"style="color: var(--accent);">home_pin</span>მისამართები</a>
                    <a href="/history.html" class="profile-popup-item"><span class="material-symbols-rounded"style="color: var(--accent);">history</span>ისტორია</a>
                    <hr class="popup-divider">
                    <a href="#" id="signout-button" class="profile-popup-item"><span class="material-symbols-rounded">logout</span>გასვლა</a>
                `;
                const signoutButton = document.getElementById('signout-button');
                if (signoutButton) {
                    signoutButton.addEventListener('click', (e) => {
                        e.preventDefault();
                        localStorage.removeItem('user_session');
                        window.location.reload();
                    });
                }

                // Add click listener for touch devices
                if (pfpTrigger) {
                    pfpTrigger.addEventListener('click', (e) => {
                        // This is mainly for touch devices where hover is not available
                        if (window.innerWidth <= 768) {
                            e.preventDefault();
                            profilePopup.classList.toggle('visible-touch');
                        }
                    });
                }
            }
        } else {
            if (authButton) authButton.style.display = 'flex';
            if (profileMenu) profileMenu.style.display = 'none';
        }
    }

    setupSearchAndAuth();
}