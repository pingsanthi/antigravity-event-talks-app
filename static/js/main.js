document.addEventListener('DOMContentLoaded', () => {
    // Application State
    const state = {
        notes: [],
        filteredNotes: [],
        selectedNote: null,
        currentCategory: 'all',
        searchQuery: '',
        sortBy: 'newest'
    };

    // DOM Elements
    const elements = {
        btnRefresh: document.getElementById('btn-refresh'),
        refreshIcon: document.getElementById('refresh-icon'),
        cardsContainer: document.getElementById('cards-list-container'),
        detailsEmptyState: document.querySelector('.details-empty-state'),
        detailsViewer: document.getElementById('details-card-viewer'),
        detailBadge: document.getElementById('detail-badge'),
        detailDate: document.getElementById('detail-date'),
        detailTitle: document.getElementById('detail-title'),
        detailBody: document.getElementById('detail-body-content'),
        
        // Stats
        valTotal: document.getElementById('val-total'),
        valFeatures: document.getElementById('val-features'),
        valIssues: document.getElementById('val-issues'),
        valBreaking: document.getElementById('val-breaking'),
        
        // Filters & Search
        searchInput: document.getElementById('search-input'),
        filtersContainer: document.getElementById('filters-container'),
        selectSort: document.getElementById('select-sort'),
        resultsCount: document.getElementById('txt-results-count'),
        
        // Share & Composer
        tweetPreviewText: document.getElementById('tweet-preview-text'),
        tweetCharCounter: document.getElementById('tweet-char-counter'),
        btnCopyText: document.getElementById('btn-copy-text'),
        btnTweetShare: document.getElementById('btn-tweet-share'),
        toast: document.getElementById('toast'),
        toastMessage: document.getElementById('toast-message')
    };

    // Keep track of compiled tweet text for copying/sharing
    let compiledTweetText = '';

    // Initialize App
    function init() {
        setupEventListeners();
        fetchNotes(false);
    }

    // Set up Event Listeners
    function setupEventListeners() {
        // Refresh Button
        elements.btnRefresh.addEventListener('click', () => {
            fetchNotes(true);
        });

        // Search Input
        elements.searchInput.addEventListener('input', (e) => {
            state.searchQuery = e.target.value.toLowerCase().trim();
            filterAndRender();
        });

        // Filter Chips
        elements.filtersContainer.addEventListener('click', (e) => {
            const chip = e.target.closest('.filter-chip');
            if (!chip) return;

            // Remove active from all chips, add to clicked
            elements.filtersContainer.querySelectorAll('.filter-chip').forEach(el => {
                el.classList.remove('active');
            });
            chip.classList.add('active');

            state.currentCategory = chip.dataset.category;
            filterAndRender();
        });

        // Sort Selector
        elements.selectSort.addEventListener('change', (e) => {
            state.sortBy = e.target.value;
            filterAndRender();
        });

        // Share Buttons
        elements.btnCopyText.addEventListener('click', copyTweetText);
        elements.btnTweetShare.addEventListener('click', shareOnTwitter);
    }

    // Fetch Notes from API
    async function fetchNotes(forceRefresh = false) {
        setLoading(true);
        
        const url = forceRefresh ? '/api/notes/refresh' : '/api/notes';
        const method = forceRefresh ? 'POST' : 'GET';
        
        try {
            const response = await fetch(url, { method });
            const result = await response.json();
            
            if (result.success) {
                state.notes = result.notes;
                calculateStats();
                filterAndRender();
                
                // If there's an error/warning message in result (e.g. fallback to cache)
                if (result.error) {
                    showToast(result.error);
                }
            } else {
                showErrorState(result.error || 'Failed to fetch release notes.');
            }
        } catch (error) {
            showErrorState(`Network error: ${error.message}`);
        } finally {
            setLoading(false);
        }
    }

    // Set Loading State
    function setLoading(isLoading) {
        if (isLoading) {
            elements.btnRefresh.disabled = true;
            elements.refreshIcon.classList.add('rotating');
            
            // Only show main container loader if we don't have notes yet
            if (state.notes.length === 0) {
                elements.cardsContainer.innerHTML = `
                    <div class="loading-state">
                        <div class="spinner"></div>
                        <p>Fetching BigQuery updates...</p>
                    </div>
                `;
            }
        } else {
            elements.btnRefresh.disabled = false;
            elements.refreshIcon.classList.remove('rotating');
        }
    }

    // Show Error State in Cards List
    function showErrorState(message) {
        elements.cardsContainer.innerHTML = `
            <div class="empty-state">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                </svg>
                <h3>Oops! Something went wrong</h3>
                <p>${message}</p>
                <button class="btn btn-secondary" style="margin-top: 8px;" onclick="location.reload()">Retry</button>
            </div>
        `;
    }

    // Calculate Stats counters
    function calculateStats() {
        const counts = {
            total: state.notes.length,
            features: 0,
            issues: 0,
            breaking: 0
        };

        state.notes.forEach(note => {
            const type = note.type.toLowerCase();
            if (type === 'feature') counts.features++;
            else if (type === 'issue') counts.issues++;
            else if (type === 'breaking') counts.breaking++;
        });

        elements.valTotal.textContent = counts.total;
        elements.valFeatures.textContent = counts.features;
        elements.valIssues.textContent = counts.issues;
        elements.valBreaking.textContent = counts.breaking;
    }

    // Filter, Sort and Render Notes List
    function filterAndRender() {
        // 1. Filter
        state.filteredNotes = state.notes.filter(note => {
            // Category Filter
            const categoryMatch = state.currentCategory === 'all' || note.type === state.currentCategory;
            
            // Search Query Filter (Searches date, type, content, plain text)
            const query = state.searchQuery;
            const searchMatch = !query || 
                note.date.toLowerCase().includes(query) ||
                note.type.toLowerCase().includes(query) ||
                note.plain_text.toLowerCase().includes(query);
                
            return categoryMatch && searchMatch;
        });

        // 2. Sort
        state.filteredNotes.sort((a, b) => {
            // Parse dates to compare. Note: Titles are dates like "June 15, 2026".
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            
            if (state.sortBy === 'newest') {
                return dateB - dateA;
            } else {
                return dateA - dateB;
            }
        });

        // Update count text
        elements.resultsCount.textContent = `Showing ${state.filteredNotes.length} update${state.filteredNotes.length !== 1 ? 's' : ''}`;

        // 3. Render
        if (state.filteredNotes.length === 0) {
            elements.cardsContainer.innerHTML = `
                <div class="empty-state">
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                    </svg>
                    <h3>No matching updates found</h3>
                    <p>Try clearing your search query or choosing another category filter.</p>
                </div>
            `;
            return;
        }

        elements.cardsContainer.innerHTML = '';
        state.filteredNotes.forEach(note => {
            const card = document.createElement('div');
            card.className = `note-card type-${note.type.toLowerCase()}`;
            if (state.selectedNote && state.selectedNote.id === note.id) {
                card.classList.add('active');
            }
            
            card.dataset.id = note.id;
            
            // Generate snippet with search terms highlighted
            let snippet = note.plain_text;
            if (snippet.length > 180) {
                snippet = snippet.substring(0, 180) + '...';
            }
            
            if (state.searchQuery) {
                snippet = highlightKeyword(snippet, state.searchQuery);
            }

            card.innerHTML = `
                <div class="card-header">
                    <span class="badge ${note.type.toLowerCase()}">${note.type}</span>
                    <span class="card-date">${note.date}</span>
                </div>
                <p class="card-snippet">${snippet}</p>
            `;

            card.addEventListener('click', () => {
                selectNote(note);
            });

            elements.cardsContainer.appendChild(card);
        });
    }

    // Helper to highlight matching words in search
    function highlightKeyword(text, keyword) {
        if (!keyword) return text;
        const escapedKeyword = keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        const regex = new RegExp(`(${escapedKeyword})`, 'gi');
        return text.replace(regex, '<span class="card-highlight-words">$1</span>');
    }

    // Select note to view in detail pane
    function selectNote(note) {
        state.selectedNote = note;
        
        // Remove active class from all cards, add to selected
        document.querySelectorAll('.note-card').forEach(card => {
            if (card.dataset.id === note.id) {
                card.classList.add('active');
            } else {
                card.classList.remove('active');
            }
        });

        // Hide empty state, show details viewer
        elements.detailsEmptyState.classList.add('hidden');
        elements.detailsViewer.classList.remove('hidden');

        // Populate detail fields
        elements.detailBadge.className = `badge ${note.type.toLowerCase()}`;
        elements.detailBadge.textContent = note.type;
        elements.detailDate.textContent = note.date;
        elements.detailTitle.textContent = `${note.type} Update`;
        
        // Add content HTML
        elements.detailBody.innerHTML = note.content;

        // Compile Tweet
        compileTweet(note);
    }

    // Compile Tweet Composer Preview and format
    function compileTweet(note) {
        // Base structure:
        // 📢 BigQuery [Type] ([Date]): "[Snippet]" [Link]
        
        const prefix = `📢 BigQuery ${note.type} (${note.date}): "`;
        const suffix = `" ${note.link}`;
        const totalMaxChars = 280;
        
        const overheadChars = prefix.length + suffix.length;
        const allowedSnippetChars = totalMaxChars - overheadChars;

        let snippet = note.plain_text;
        
        if (snippet.length > allowedSnippetChars) {
            // Truncate snippet to fit, accounting for "..."
            snippet = snippet.substring(0, allowedSnippetChars - 3) + '...';
        }

        compiledTweetText = `${prefix}${snippet}${suffix}`;
        
        // Render preview
        elements.tweetPreviewText.textContent = compiledTweetText;
        
        // Update character counter
        const count = compiledTweetText.length;
        elements.tweetCharCounter.textContent = `${count} / ${totalMaxChars}`;
        
        // Add indicator classes if somehow we cross limits (should not happen due to truncation)
        elements.tweetCharCounter.className = 'char-counter';
        if (count > 260 && count <= 280) {
            elements.tweetCharCounter.classList.add('warning');
        } else if (count > 280) {
            elements.tweetCharCounter.classList.add('danger');
        }
    }

    // Share Tweet using Twitter web intents
    function shareOnTwitter() {
        if (!compiledTweetText) return;
        const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(compiledTweetText)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    }

    // Copy Tweet Text to Clipboard
    async function copyTweetText() {
        if (!compiledTweetText) return;
        try {
            await navigator.clipboard.writeText(compiledTweetText);
            showToast('Tweet text copied to clipboard!');
        } catch (error) {
            showToast('Failed to copy text. Please select and copy manually.');
        }
    }

    // Show Notification Toast
    let toastTimeout;
    function showToast(message) {
        elements.toastMessage.textContent = message;
        elements.toast.classList.remove('hidden');
        
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            elements.toast.classList.add('hidden');
        }, 2500);
    }

    // Run Initialization
    init();
});
