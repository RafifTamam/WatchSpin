'use strict';

const PRIORITY_META = {
    Tinggi: { label: 'HIGH', modifier: 'high', fullLabel: 'HIGH PRIORITY' },
    Sedang: { label: 'MED', modifier: 'medium', fullLabel: 'MED PRIORITY' },
    Rendah: { label: 'LOW', modifier: 'low', fullLabel: 'LOW PRIORITY' }
};

const STATUS_OPTIONS = ['Belum Ditonton', 'Sedang Ditonton', 'Selesai'];
const DEFAULT_SPIN_FILTERS = {
    category: 'All',
    genre: 'All',
    platform: 'All',
    status: 'Belum Ditonton'
};
const STORAGE_KEY = 'watchspin_items_v1';
const PRIORITY_WEIGHTS = { Tinggi: 5, Sedang: 3, Rendah: 1 };
const SPIN_CARD_COUNT = 15;
const SPIN_TARGET_INDEX = 10;

const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.4-3.4"/>',
    star: '<path d="m12 3.4 2.6 5.3 5.9.9-4.3 4.2 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.6l5.9-.9L12 3.4Z" fill="currentColor" stroke="none"/>',
    play: '<path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" fill="currentColor" stroke="none"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
    pencil: '<path d="M4 20h4L20 8l-4-4L4 16v4Z"/><path d="m14 6 4 4"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    tv: '<rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="m8 21 4-4 4 4"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7L16.5 9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};

function svgIcon(name, className = '') {
    const body = ICONS[name] || '';
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

const state = {
    view: 'active',
    counts: { active: 0, completed: 0 },
    items: [],
    library: [],
    loaded: false,
    loading: false,
    error: null,
    requestId: 0,
    filters: {
        search: '',
        category: '',
        status: '',
        genre: '',
        platform: '',
        sort: 'newest'
    },
    searchTimer: null,
    editor: {
        open: false,
        mode: 'create',
        itemId: null,
        sourceTab: 'tmdb',
        results: [],
        selected: null,
        sourceType: 'Manual',
        searchTimer: null,
        searchRequestId: 0,
        searchController: null,
        saving: false,
        returnFocus: null
    },
    detail: {
        open: false,
        returnFocus: null
    },
    confirm: {
        open: false,
        busy: false,
        action: null,
        returnFocus: null
    },
    spin: {
        open: false,
        busy: false,
        actionBusy: false,
        filters: { ...DEFAULT_SPIN_FILTERS },
        winner: null,
        targetIndex: 10,
        requestId: 0,
        library: [],
        libraryRequestId: 0,
        animationToken: 0,
        animationFrame: null,
        lastFocus: null
    }
};

const els = {
    siteHeader: document.getElementById('siteHeader'),
    headerSearch: document.getElementById('headerSearch'),
    globalSearch: document.getElementById('globalSearch'),
    searchToggle: document.getElementById('searchToggle'),
    searchClear: document.getElementById('searchClear'),
    addButton: document.getElementById('addButton'),
    statTotal: document.getElementById('statTotal'),
    statUnwatched: document.getElementById('statUnwatched'),
    statDone: document.getElementById('statDone'),
    viewTabs: document.getElementById('viewTabs'),
    viewCountActive: document.getElementById('viewCountActive'),
    viewCountCompleted: document.getElementById('viewCountCompleted'),
    categoryTabs: document.getElementById('categoryTabs'),
    statusTabs: document.getElementById('statusTabs'),
    completedFilterNote: document.getElementById('completedFilterNote'),
    genreFilter: document.getElementById('genreFilter'),
    platformFilter: document.getElementById('platformFilter'),
    sortFilter: document.getElementById('sortFilter'),
    clearFilters: document.getElementById('clearFilters'),
    resultsSummary: document.getElementById('resultsSummary'),
    itemCountLabel: document.getElementById('itemCountLabel'),
    watchlistGrid: document.getElementById('watchlistGrid'),
    dockSubtitle: document.getElementById('dockSubtitle'),
    openSpinButton: document.getElementById('openSpinButton'),

    editorModal: document.getElementById('editorModal'),
    editorTitle: document.getElementById('editorTitle'),
    editorEyebrow: document.getElementById('editorEyebrow'),
    editorTabs: document.getElementById('editorTabs'),
    editorScroll: document.getElementById('editorScroll'),
    tabTmdb: document.getElementById('tabTmdb'),
    tabManual: document.getElementById('tabManual'),
    tmdbPane: document.getElementById('tmdbPane'),
    tmdbSearchArea: document.getElementById('tmdbSearchArea'),
    tmdbQuery: document.getElementById('tmdbQuery'),
    tmdbSpinner: document.getElementById('tmdbSpinner'),
    tmdbFeedback: document.getElementById('tmdbFeedback'),
    tmdbResults: document.getElementById('tmdbResults'),
    tmdbSelected: document.getElementById('tmdbSelected'),
    watchlistForm: document.getElementById('watchlistForm'),
    itemTitle: document.getElementById('itemTitle'),
    itemCategory: document.getElementById('itemCategory'),
    itemGenre: document.getElementById('itemGenre'),
    itemPlatform: document.getElementById('itemPlatform'),
    itemPosterUrl: document.getElementById('itemPosterUrl'),
    itemStatus: document.getElementById('itemStatus'),
    itemPriority: document.getElementById('itemPriority'),
    itemRating: document.getElementById('itemRating'),
    itemNotes: document.getElementById('itemNotes'),
    itemSourceType: document.getElementById('itemSourceType'),
    itemTmdbId: document.getElementById('itemTmdbId'),
    categoryPicker: document.getElementById('categoryPicker'),
    statusPicker: document.getElementById('statusPicker'),
    priorityPicker: document.getElementById('priorityPicker'),
    ratingPicker: document.getElementById('ratingPicker'),
    ratingReset: document.getElementById('ratingReset'),
    formError: document.getElementById('formError'),
    editorHint: document.getElementById('editorHint'),
    editorSave: document.getElementById('editorSave'),
    editorCancel: document.getElementById('editorCancel'),

    detailModal: document.getElementById('detailModal'),
    detailContent: document.getElementById('detailContent'),

    confirmModal: document.getElementById('confirmModal'),
    confirmTitle: document.getElementById('confirmTitle'),
    confirmMessage: document.getElementById('confirmMessage'),
    confirmCancel: document.getElementById('confirmCancel'),
    confirmAction: document.getElementById('confirmAction'),

    spinModal: document.getElementById('spinModal'),
    closeSpinButton: document.getElementById('closeSpinButton'),
    spinCategoryFilters: document.getElementById('spinCategoryFilters'),
    spinGenreFilters: document.getElementById('spinGenreFilters'),
    spinPlatformFilters: document.getElementById('spinPlatformFilters'),
    spinStatusFilters: document.getElementById('spinStatusFilters'),
    rouletteStage: document.getElementById('rouletteStage'),
    rouletteTrack: document.getElementById('rouletteTrack'),
    spinIdle: document.getElementById('spinIdle'),
    spinError: document.getElementById('spinError'),
    spinErrorText: document.getElementById('spinErrorText'),
    spinStart: document.getElementById('spinStart'),
    spinButton: document.getElementById('spinButton'),
    spinButtonLabel: document.querySelector('#spinButton .spin-primary-label'),
    winnerPanel: document.getElementById('winnerPanel'),
    winnerInfo: document.getElementById('winnerInfo'),
    startWatchingButton: document.getElementById('startWatchingButton'),
    respinButton: document.getElementById('respinButton'),
    deleteWinnerButton: document.getElementById('deleteWinnerButton'),
    toastRegion: document.getElementById('toastRegion')
};

// Utilities
function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function hueFor(value) {
    let hash = 0;
    for (let index = 0; index < String(value).length; index += 1) {
        hash = String(value).charCodeAt(index) + ((hash << 5) - hash);
    }
    return Math.abs(hash) % 360;
}

function formatDate(value) {
    if (!value) return '—';
    const normalized = String(value).includes('T')
        ? String(value)
        : `${String(value).replace(' ', 'T')}Z`;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return String(value);

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    }).format(date);
}

function isElementVisible(element) {
    return Boolean(element && element.isConnected && element.getClientRects().length > 0);
}

function focusElement(element) {
    if (!element) return;
    try {
        element.focus({ preventScroll: true });
    } catch {
        element.focus();
    }
}

function syncBodyLock() {
    const hasOpenLayer = [
        els.editorModal,
        els.detailModal,
        els.confirmModal,
        els.spinModal
    ].some((element) => element && !element.hidden);

    document.body.classList.toggle('is-locked', hasOpenLayer);
}

function currentTopLayer() {
    if (!els.confirmModal.hidden) return els.confirmModal;
    if (!els.detailModal.hidden) return els.detailModal;
    if (!els.editorModal.hidden) return els.editorModal;
    if (!els.spinModal.hidden) return els.spinModal;
    return null;
}

function trapFocus(event) {
    const layer = currentTopLayer();
    if (!layer) return;

    const focusable = Array.from(layer.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(isElementVisible);

    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        focusElement(last);
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        focusElement(first);
    }
}

function showToast(message, type = 'success', options = {}) {
    if (!els.toastRegion || !message) return null;

    const { actionLabel = '', onAction = null, duration = 3800 } = options;
    const iconName = type === 'error' ? 'alert' : type === 'info' ? 'info' : 'checkCircle';
    const toast = document.createElement('div');
    toast.className = `toast${type === 'error' ? ' toast--error' : type === 'info' ? ' toast--info' : ''}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const messageElement = document.createElement('span');
    messageElement.className = 'toast-message';
    messageElement.textContent = message;
    toast.innerHTML = svgIcon(iconName);
    toast.appendChild(messageElement);

    let leaving = false;
    const dismiss = () => {
        if (leaving) return;
        leaving = true;
        toast.classList.add('is-leaving');
        window.setTimeout(() => toast.remove(), 250);
    };

    if (actionLabel && typeof onAction === 'function') {
        const actionButton = document.createElement('button');
        actionButton.type = 'button';
        actionButton.className = 'toast-action';
        actionButton.textContent = actionLabel;
        actionButton.addEventListener('click', () => {
            dismiss();
            onAction();
        });
        toast.appendChild(actionButton);
    }

    els.toastRegion.appendChild(toast);

    window.setTimeout(dismiss, duration);
    return toast;
}

function showRatingActionToast(message, itemId, duration = 5400) {
    showToast(message, 'success', {
        actionLabel: 'Beri Rating',
        duration,
        onAction: async () => {
            if (state.view !== 'completed' || !state.loaded) {
                await switchMainView('completed');
            }
            const item = findItem(itemId);
            if (item) {
                openEditor({ mode: 'edit', itemId });
            } else {
                showToast('Item tidak ditemukan. Muat ulang halaman lalu coba lagi.', 'error');
            }
        }
    });
}

function showCompletionToast(itemId) {
    showRatingActionToast('Dipindahkan ke daftar Sudah Ditonton', itemId);
}

function priorityMeta(priority) {
    return PRIORITY_META[priority] || PRIORITY_META.Sedang;
}

function categoryClass(category) {
    return category === 'Series' ? 'category-chip--series' : '';
}

function posterImageMarkup(item, className, { eager = false } = {}) {
    if (!item || !item.poster_url) return '';

    return `<img class="${className}" src="${escapeHTML(item.poster_url)}" alt="Poster ${escapeHTML(item.title)}" ${eager ? '' : 'loading="lazy"'} referrerpolicy="no-referrer" decoding="async">`;
}

function defaultTmdbFeedbackMarkup() {
    return `
        <span class="tmdb-feedback-icon" aria-hidden="true">${svgIcon('search')}</span>
        <p><strong>Mulai dari judul favoritmu.</strong><br>Hasil akan muncul otomatis saat kamu mengetik.</p>
    `;
}

function tmdbFeedbackMarkup({ icon = 'info', title = '', message = '', action = '' }) {
    return `
        <span class="tmdb-feedback-icon" aria-hidden="true">${svgIcon(icon)}</span>
        <div>
            <p>${title ? `<strong>${escapeHTML(title)}</strong><br>` : ''}${escapeHTML(message)}</p>
            ${action}
        </div>
    `;
}

// TMDB request
async function requestJSON(path, options = {}) {
    const headers = {
        Accept: 'application/json',
        ...(options.headers || {})
    };

    if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    let response;
    try {
        response = await fetch(path, { ...options, headers });
    } catch (error) {
        if (error.name === 'AbortError') throw error;
        throw new Error('Tidak dapat terhubung ke server. Pastikan aplikasi sedang berjalan.');
    }

    let payload = null;
    try {
        payload = await response.json();
    } catch {
        payload = null;
    }

    if (!response.ok) {
        throw new Error(
            payload && payload.error ? payload.error : `Permintaan gagal (${response.status}).`
        );
    }

    return payload;
}

// Local data store
const SEED_ITEMS = [
    {
        tmdb_id: 157336,
        title: 'Interstellar',
        category: 'Movie',
        genre: 'Adventure, Drama, Sci-Fi',
        platform: 'Netflix',
        status: 'Belum Ditonton',
        priority: 'Tinggi',
        rating: null,
        notes: 'Tonton ulang di akhir pekan dengan layar besar dan headphone terbaik.',
        poster_url: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
        source_type: 'TMDB'
    },
    {
        tmdb_id: 70523,
        title: 'Dark',
        category: 'Series',
        genre: 'Drama, Mystery, Sci-Fi',
        platform: 'Netflix',
        status: 'Belum Ditonton',
        priority: 'Tinggi',
        rating: null,
        notes: 'Butuh fokus penuh. Siapkan catatan kecil untuk melacak garis waktu.',
        poster_url: 'https://image.tmdb.org/t/p/w500/apbrbWs8M9lyOpJYU5WXrpFbk1Z.jpg',
        source_type: 'TMDB'
    },
    {
        tmdb_id: 27205,
        title: 'Inception',
        category: 'Movie',
        genre: 'Action, Adventure, Sci-Fi',
        platform: 'Prime Video',
        status: 'Belum Ditonton',
        priority: 'Sedang',
        rating: null,
        notes: 'Nonton bareng teman, lalu diskusikan ending-nya setelah film selesai.',
        poster_url: 'https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg',
        source_type: 'TMDB'
    },
    {
        tmdb_id: 569094,
        title: 'Spider-Man: Across the Spider-Verse',
        category: 'Movie',
        genre: 'Action, Adventure, Animation',
        platform: 'Disney+',
        status: 'Belum Ditonton',
        priority: 'Rendah',
        rating: null,
        notes: 'Pilihan santai untuk malam yang butuh visual warna-warni.',
        poster_url: 'https://image.tmdb.org/t/p/w500/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg',
        source_type: 'TMDB'
    },
    {
        tmdb_id: 66732,
        title: 'Stranger Things',
        category: 'Series',
        genre: 'Drama, Fantasy, Horror',
        platform: 'Netflix',
        status: 'Sedang Ditonton',
        priority: 'Sedang',
        rating: 8,
        notes: 'Baru sampai awal season 2. Lanjutkan satu episode tiap malam.',
        poster_url: 'https://image.tmdb.org/t/p/w500/49WJfeN0moxb9IPfGn8AIqMGskD.jpg',
        source_type: 'TMDB'
    },
    {
        tmdb_id: 120467,
        title: 'The Grand Budapest Hotel',
        category: 'Movie',
        genre: 'Comedy, Drama',
        platform: 'Disney+',
        status: 'Selesai',
        priority: 'Rendah',
        rating: 9,
        notes: 'Favorit baru. Sinematografi dan komedinya pas, layak ditonton ulang.',
        poster_url: 'https://image.tmdb.org/t/p/w500/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg',
        source_type: 'TMDB'
    }
];

function createSeedItems() {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    return SEED_ITEMS.map((item, index) => {
        const createdAt = new Date(now - ((SEED_ITEMS.length - index) * day)).toISOString();
        return {
            ...item,
            id: index + 1,
            created_at: createdAt,
            updated_at: item.status === 'Selesai'
                ? new Date(now - (2 * 60 * 60 * 1000)).toISOString()
                : createdAt
        };
    });
}

function readItems() {
    let raw = null;
    try {
        raw = window.localStorage.getItem(STORAGE_KEY);
    } catch {
        throw new Error('Penyimpanan browser tidak dapat diakses.');
    }

    if (raw === null) {
        const seeds = createSeedItems();
        writeItems(seeds);
        return seeds;
    }

    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error('Format data tidak valid.');
        return parsed;
    } catch {
        const seeds = createSeedItems();
        writeItems(seeds);
        return seeds;
    }
}

function writeItems(items) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
        throw new Error('Data tidak dapat disimpan di browser. Periksa izin atau kapasitas penyimpanan.');
    }
    return items;
}

function nextItemId(items) {
    return items.reduce((highest, item) => Math.max(highest, Number(item.id) || 0), 0) + 1;
}

function createItem(payload) {
    const items = readItems();
    const timestamp = new Date().toISOString();
    const item = {
        id: nextItemId(items),
        tmdb_id: payload.tmdb_id ?? null,
        title: String(payload.title || '').trim(),
        category: payload.category,
        genre: String(payload.genre || '').trim(),
        platform: String(payload.platform || '').trim(),
        status: payload.status || 'Belum Ditonton',
        priority: payload.priority || 'Sedang',
        rating: payload.rating ?? null,
        notes: payload.notes ?? null,
        poster_url: payload.poster_url ?? null,
        source_type: payload.source_type || 'Manual',
        created_at: timestamp,
        updated_at: timestamp
    };

    items.push(item);
    writeItems(items);
    return item;
}

function updateItem(itemId, updates) {
    const items = readItems();
    const index = items.findIndex((item) => item.id === Number(itemId));
    if (index === -1) throw new Error('Item tidak ditemukan.');

    const editableFields = ['title', 'category', 'genre', 'platform', 'status', 'priority', 'rating', 'notes', 'poster_url'];
    const updated = { ...items[index] };

    for (const field of editableFields) {
        if (Object.prototype.hasOwnProperty.call(updates, field)) {
            updated[field] = updates[field];
        }
    }

    updated.updated_at = new Date().toISOString();
    items[index] = updated;
    writeItems(items);
    return updated;
}

function deleteItem(itemId) {
    const items = readItems();
    const remaining = items.filter((item) => item.id !== Number(itemId));
    if (remaining.length === items.length) throw new Error('Item tidak ditemukan.');
    writeItems(remaining);
}

function normalizeText(value) {
    return String(value || '').toLocaleLowerCase('id-ID');
}

function matchesWatchlistFilters(item, filters, completedOnly) {
    const search = normalizeText(filters.search);
    if (search && !normalizeText(item.title).includes(search)) return false;

    if (filters.category && filters.category !== 'All' && item.category !== filters.category) {
        return false;
    }

    if (!completedOnly) {
        if (filters.status === 'Selesai') return false;
        if (filters.status && filters.status !== 'All' && item.status !== filters.status) {
            return false;
        }
    }

    if (filters.genre && filters.genre !== 'All' && !normalizeText(item.genre).includes(normalizeText(filters.genre))) {
        return false;
    }

    if (filters.platform && filters.platform !== 'All' && normalizeText(item.platform) !== normalizeText(filters.platform)) {
        return false;
    }

    return true;
}

function sortWatchlistItems(items, sort, completedOnly) {
    const priorityRank = { Tinggi: 0, Sedang: 1, Rendah: 2 };
    const timestamp = (value) => {
        const parsed = Date.parse(value || '');
        return Number.isNaN(parsed) ? 0 : parsed;
    };
    const defaultOrder = (a, b) => {
        const field = completedOnly ? 'updated_at' : 'created_at';
        return timestamp(b[field]) - timestamp(a[field]) || b.id - a.id;
    };

    const sorted = [...items];

    if (sort === 'priority') {
        sorted.sort((a, b) => (
            (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9)
            || defaultOrder(a, b)
        ));
    } else if (sort === 'title') {
        sorted.sort((a, b) => String(a.title).localeCompare(String(b.title), 'id-ID', { sensitivity: 'base' }));
    } else if (sort === 'rating') {
        sorted.sort((a, b) => {
            const aHasRating = Number.isInteger(a.rating);
            const bHasRating = Number.isInteger(b.rating);
            if (aHasRating !== bHasRating) return aHasRating ? -1 : 1;
            if (aHasRating && a.rating !== b.rating) return b.rating - a.rating;
            return timestamp(b.updated_at) - timestamp(a.updated_at) || b.id - a.id;
        });
    } else {
        sorted.sort(defaultOrder);
    }

    return sorted;
}

function getCounts(items) {
    return items.reduce((counts, item) => {
        if (item.status === 'Selesai') {
            counts.completed += 1;
        } else {
            counts.active += 1;
        }
        return counts;
    }, { active: 0, completed: 0 });
}

function queryWatchlist(options = {}) {
    const view = options.view || state.view;
    const filters = options.filters || state.filters;
    const sort = options.sort || filters.sort || 'newest';
    const completedOnly = view === 'completed';
    const allItems = readItems();
    const viewItems = sortWatchlistItems(
        allItems.filter((item) => (completedOnly ? item.status === 'Selesai' : item.status !== 'Selesai')),
        sort,
        completedOnly
    );

    return {
        data: viewItems.filter((item) => matchesWatchlistFilters(item, filters, completedOnly)),
        library: viewItems,
        counts: getCounts(allItems)
    };
}

function getSpinPool() {
    const filters = state.spin.filters;
    const status = filters.status || 'Belum Ditonton';

    return readItems()
        .filter((item) => item.status !== 'Selesai')
        .filter((item) => {
            if (filters.category && filters.category !== 'All' && item.category !== filters.category) return false;
            if (filters.genre && filters.genre !== 'All' && !normalizeText(item.genre).includes(normalizeText(filters.genre))) return false;
            if (filters.platform && filters.platform !== 'All' && normalizeText(item.platform) !== normalizeText(filters.platform)) return false;
            if (status === 'Selesai') return false;
            if (status !== 'All' && status !== 'Semua' && item.status !== status) return false;
            return true;
        })
        .sort((a, b) => {
            const aTime = Date.parse(a.created_at || '') || 0;
            const bTime = Date.parse(b.created_at || '') || 0;
            return aTime - bTime || a.id - b.id;
        });
}

function pickWeightedItem(items) {
    const totalWeight = items.reduce(
        (total, item) => total + (PRIORITY_WEIGHTS[item.priority] || 1),
        0
    );
    let ticket = Math.random() * totalWeight;

    for (const item of items) {
        const weight = PRIORITY_WEIGHTS[item.priority] || 1;
        if (ticket < weight) return item;
        ticket -= weight;
    }

    return items[items.length - 1];
}

function buildRouletteCandidates(pool, winner) {
    const cards = [];

    while (cards.length < SPIN_CARD_COUNT) {
        const previous = cards[cards.length - 1];
        if (pool.length > 1 && previous) {
            const alternatives = pool.filter((item) => item.id !== previous.id);
            cards.push(alternatives[Math.floor(Math.random() * alternatives.length)]);
        } else {
            cards.push(pool[Math.floor(Math.random() * pool.length)]);
        }
    }

    cards[SPIN_TARGET_INDEX] = winner;
    return { cards, targetIndex: SPIN_TARGET_INDEX };
}

function createSpinResult() {
    const pool = getSpinPool();
    if (pool.length === 0) {
        throw new Error('Tidak ada tontonan yang sesuai filter spin');
    }

    const winner = pickWeightedItem(pool);
    const { cards, targetIndex } = buildRouletteCandidates(pool, winner);
    return { winner, candidates: cards, targetIndex };
}

// Facets and controls
function deriveFacets(items) {
    const genres = new Set();
    const platforms = new Set();

    for (const item of items) {
        String(item.genre || '')
            .split(',')
            .map((genre) => genre.trim())
            .filter(Boolean)
            .forEach((genre) => genres.add(genre));

        if (item.platform) platforms.add(String(item.platform).trim());
    }

    const collator = new Intl.Collator('id-ID', { sensitivity: 'base' });

    return {
        genres: Array.from(genres).sort(collator.compare),
        platforms: Array.from(platforms).sort(collator.compare)
    };
}

function isCompletedView() {
    return state.view === 'completed';
}

function createDefaultFilters() {
    return {
        search: '',
        category: '',
        status: '',
        genre: '',
        platform: '',
        sort: 'newest'
    };
}

function hasActiveFilters() {
    return Boolean(
        state.filters.search ||
        state.filters.category ||
        state.filters.status ||
        state.filters.genre ||
        state.filters.platform
    );
}

function renderFacets() {
    const facets = deriveFacets(state.library);
    const genreValues = [...facets.genres];
    const platformValues = [...facets.platforms];

    if (state.filters.genre && !genreValues.includes(state.filters.genre)) {
        genreValues.push(state.filters.genre);
    }

    if (state.filters.platform && !platformValues.includes(state.filters.platform)) {
        platformValues.push(state.filters.platform);
    }

    els.genreFilter.innerHTML = [
        '<option value="">Semua genre</option>',
        ...genreValues.map((genre) => `<option value="${escapeHTML(genre)}">${escapeHTML(genre)}</option>`)
    ].join('');

    els.platformFilter.innerHTML = [
        '<option value="">Semua platform</option>',
        ...platformValues.map((platform) => `<option value="${escapeHTML(platform)}">${escapeHTML(platform)}</option>`)
    ].join('');

    els.genreFilter.value = state.filters.genre;
    els.platformFilter.value = state.filters.platform;

    renderSpinFilters();
}

function syncSearchUI() {
    if (document.activeElement !== els.globalSearch) {
        els.globalSearch.value = state.filters.search;
    }

    const hasQuery = Boolean(els.globalSearch.value.trim());
    els.searchClear.hidden = !hasQuery;
    const isOpen = els.headerSearch.classList.contains('is-open');
    els.searchToggle.classList.toggle('is-active', isOpen || Boolean(state.filters.search));
}

function syncLibraryUI() {
    const viewButtons = els.viewTabs.querySelectorAll('[data-view]');
    viewButtons.forEach((button) => {
        const isActive = (button.dataset.view || 'active') === state.view;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });

    const categoryButtons = els.categoryTabs.querySelectorAll('[data-category]');
    categoryButtons.forEach((button) => {
        const isActive = (button.dataset.category || '') === state.filters.category;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });

    const statusButtons = els.statusTabs.querySelectorAll('[data-status]');
    statusButtons.forEach((button) => {
        const isActive = (button.dataset.status || '') === state.filters.status;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });

    els.statusTabs.hidden = isCompletedView();
    els.completedFilterNote.hidden = !isCompletedView();

    const newestOption = els.sortFilter.querySelector('option[value="newest"]');
    if (newestOption) {
        newestOption.textContent = isCompletedView() ? 'Terbaru selesai' : 'Terbaru ditambahkan';
    }

    els.sortFilter.value = state.filters.sort;
    els.clearFilters.hidden = !hasActiveFilters();

    const counts = state.counts;
    const totalSaved = counts.active + counts.completed;
    const total = state.library.length;

    els.viewCountActive.textContent = String(counts.active);
    els.viewCountCompleted.textContent = String(counts.completed);
    els.statTotal.textContent = String(totalSaved);
    els.statUnwatched.textContent = String(counts.active);
    els.statDone.textContent = String(counts.completed);
    els.itemCountLabel.textContent = String(total);

    if (state.loading && !state.loaded) {
        els.resultsSummary.textContent = isCompletedView()
            ? 'Memuat riwayat tontonan...'
            : 'Memuat wishlist...';
    } else if (state.error && !state.loaded) {
        els.resultsSummary.textContent = isCompletedView()
            ? 'Riwayat tontonan gagal dimuat.'
            : 'Wishlist gagal dimuat.';
    } else if (isCompletedView()) {
        els.resultsSummary.textContent = hasActiveFilters()
            ? `Menampilkan ${state.items.length} dari ${total} tontonan selesai`
            : `${total} tontonan sudah ditonton`;
    } else if (hasActiveFilters()) {
        els.resultsSummary.textContent = `Menampilkan ${state.items.length} dari ${total} tontonan aktif`;
    } else {
        els.resultsSummary.textContent = `${total} tontonan aktif di wishlist`;
    }

    if (counts.active > 0) {
        els.dockSubtitle.textContent = `${counts.active} tontonan aktif siap diacak.`;
    } else if (counts.completed > 0) {
        els.dockSubtitle.textContent = 'Wishlist kosong. Kembalikan tontonan agar bisa diacak.';
    } else {
        els.dockSubtitle.textContent = 'Tambahkan tontonan untuk mulai mengacak.';
    }

    syncSearchUI();
}

function renderSpinFilterPills(container, filterName, options) {
    const activeValue = state.spin.filters[filterName];
    const values = [...options];

    if (activeValue !== 'All' && !values.some((option) => option.value === activeValue)) {
        values.push({ value: activeValue, label: activeValue });
    }

    container.innerHTML = values.map((option) => `
        <button
            class="spin-pill${option.value === activeValue ? ' is-active' : ''}"
            type="button"
            data-spin-filter="${filterName}"
            data-value="${escapeHTML(option.value)}"
            aria-pressed="${option.value === activeValue}"
        >${escapeHTML(option.label)}</button>
    `).join('');
}

function renderSpinFilters() {
    if (!els.spinCategoryFilters) return;

    const spinLibrary = state.spin.library.length
        ? state.spin.library
        : (state.view === 'active' ? state.library : []);
    const facets = deriveFacets(spinLibrary);

    renderSpinFilterPills(els.spinCategoryFilters, 'category', [
        { value: 'All', label: 'All' },
        { value: 'Movie', label: 'Movie' },
        { value: 'Series', label: 'Series' }
    ]);

    renderSpinFilterPills(els.spinGenreFilters, 'genre', [
        { value: 'All', label: 'All' },
        ...facets.genres.map((genre) => ({ value: genre, label: genre }))
    ]);

    renderSpinFilterPills(els.spinPlatformFilters, 'platform', [
        { value: 'All', label: 'All' },
        ...facets.platforms.map((platform) => ({ value: platform, label: platform }))
    ]);

    renderSpinFilterPills(els.spinStatusFilters, 'status', [
        { value: 'Belum Ditonton', label: 'Belum ditonton' },
        { value: 'Sedang Ditonton', label: 'Sedang' },
        { value: 'All', label: 'Semua aktif' }
    ]);
}

// Library rendering
function renderSkeletons() {
    els.watchlistGrid.innerHTML = Array.from({ length: 4 }, () => `
        <div class="skeleton-card" aria-hidden="true">
            <div class="skeleton-poster"></div>
            <div class="skeleton-line skeleton-line--title"></div>
            <div class="skeleton-line skeleton-line--meta"></div>
            <div class="skeleton-line skeleton-line--short"></div>
        </div>
    `).join('');
    els.watchlistGrid.setAttribute('aria-busy', 'true');
}

function quickStatusMeta(status) {
    if (status === 'Belum Ditonton') {
        return { next: 'Sedang Ditonton', icon: 'play', label: 'Tandai sedang ditonton' };
    }
    if (status === 'Sedang Ditonton') {
        return { next: 'Selesai', icon: 'check', label: 'Tandai selesai ditonton' };
    }
    return { next: 'Belum Ditonton', icon: 'rotate', label: 'Kembalikan ke belum ditonton' };
}

function watchCardMarkup(item, index) {
    const priority = priorityMeta(item.priority);
    const quick = quickStatusMeta(item.status);
    const rating = item.rating === null || item.rating === undefined
        ? '<span class="meta-item meta-item--rating is-empty">' + svgIcon('star') + '<span>—</span></span>'
        : `<span class="meta-item meta-item--rating">${svgIcon('star')}<span>${escapeHTML(item.rating)}</span></span>`;
    const note = item.notes && String(item.notes).trim()
        ? escapeHTML(item.notes)
        : 'Belum ada catatan.';

    return `
        <article class="watch-card" style="--card-index:${index}" data-item-id="${item.id}">
            <div class="poster-frame">
                <div class="poster-fallback" style="--poster-hue:${hueFor(item.title)}" aria-hidden="true">
                    <span class="poster-fallback-category">${escapeHTML(item.category)}</span>
                    <span class="poster-fallback-title">${escapeHTML(item.title)}</span>
                </div>
                ${posterImageMarkup(item, 'poster-image')}
                <div class="poster-top">
                    <span class="priority-badge priority-badge--${priority.modifier}">${priority.label}</span>
                    <div class="poster-actions">
                        <button
                            class="poster-action"
                            type="button"
                            data-action="quick-status"
                            data-id="${item.id}"
                            aria-label="${escapeHTML(quick.label)}"
                            title="${escapeHTML(quick.label)}"
                        >${svgIcon(quick.icon)}</button>
                        <button
                            class="poster-action poster-action--delete"
                            type="button"
                            data-action="delete"
                            data-id="${item.id}"
                            aria-label="Hapus ${escapeHTML(item.title)}"
                            title="Hapus dari wishlist"
                        >${svgIcon('trash')}</button>
                    </div>
                </div>
            </div>

            <div class="card-info">
                <div class="card-heading">
                    <h3 class="card-title" title="${escapeHTML(item.title)}">${escapeHTML(item.title)}</h3>
                    <span class="category-chip ${categoryClass(item.category)}">${escapeHTML(item.category)}</span>
                </div>

                <div class="card-meta" aria-label="Metadata tontonan">
                    <span class="meta-item meta-item--platform" title="${escapeHTML(item.platform)}">${svgIcon('tv')}<span>${escapeHTML(item.platform)}</span></span>
                    <span class="meta-divider" aria-hidden="true">•</span>
                    <span class="meta-item meta-item--genre" title="${escapeHTML(item.genre)}">${svgIcon('film')}<span>${escapeHTML(item.genre)}</span></span>
                    <span class="meta-divider" aria-hidden="true">•</span>
                    ${rating}
                </div>

                <p class="card-note${!item.notes || !String(item.notes).trim() ? ' is-empty' : ''}">${note}</p>

                <div class="card-actions">
                    <button class="card-detail-button" type="button" data-action="detail" data-id="${item.id}">
                        ${svgIcon('eye')} Detail
                    </button>
                    <button class="card-edit-button" type="button" data-action="edit" data-id="${item.id}">
                        ${svgIcon('pencil')} Edit &amp; status
                    </button>
                </div>
            </div>
        </article>
    `;
}

function completedCardMarkup(item, index) {
    const statusIcon = svgIcon('checkCircle');
    const hasRating = Number.isInteger(item.rating);
    const rating = hasRating ? String(item.rating) : '—';
    const hasNotes = Boolean(item.notes && String(item.notes).trim());
    const note = hasNotes ? escapeHTML(item.notes) : 'Belum ada ulasan. Tambahkan catatanmu setelah menonton.';
    const updatedAt = item.updated_at || item.created_at;

    return `
        <article class="watch-card watch-card--completed" style="--card-index:${index}" data-item-id="${item.id}">
            <div class="poster-frame">
                <div class="poster-fallback" style="--poster-hue:${hueFor(item.title)}" aria-hidden="true">
                    <span class="poster-fallback-category">${escapeHTML(item.category)}</span>
                    <span class="poster-fallback-title">${escapeHTML(item.title)}</span>
                </div>
                ${posterImageMarkup(item, 'poster-image')}
                <div class="poster-top">
                    <span class="completed-stamp">${statusIcon} SELESAI</span>
                    <div class="poster-actions">
                        <button
                            class="poster-action poster-action--delete"
                            type="button"
                            data-action="delete"
                            data-id="${item.id}"
                            aria-label="Hapus ${escapeHTML(item.title)}"
                            title="Hapus dari daftar"
                        >${svgIcon('trash')}</button>
                    </div>
                </div>
            </div>

            <div class="card-info completed-card-info">
                <div class="card-heading">
                    <h3 class="card-title" title="${escapeHTML(item.title)}">${escapeHTML(item.title)}</h3>
                    <span class="category-chip ${categoryClass(item.category)}">${escapeHTML(item.category)}</span>
                </div>

                <div class="completed-rating-band${hasRating ? '' : ' is-empty'}">
                    <span class="completed-rating-score">${escapeHTML(rating)}</span>
                    <span class="completed-rating-max">/10</span>
                    <span class="completed-rating-label">${hasRating ? 'RATING PRIBADI' : 'BELUM DINILAI'}</span>
                </div>

                <div class="completed-note-block">
                    <span class="completed-note-label">CATATAN &amp; ULASAN</span>
                    <p class="completed-note${hasNotes ? '' : ' is-empty'}">${note}</p>
                </div>

                <div class="completed-meta">
                    <span>${svgIcon('tv')} ${escapeHTML(item.platform)}</span>
                    <span>${svgIcon('clock')} Selesai ${formatDate(updatedAt)}</span>
                </div>

                <div class="completed-action-row">
                    <button class="completed-action completed-action--rating" type="button" data-action="edit" data-id="${item.id}" title="Beri rating atau edit ulasan" aria-label="Beri rating atau edit ulasan ${escapeHTML(item.title)}">
                        ${svgIcon('pencil')} Beri Rating
                    </button>
                    <button class="completed-action completed-action--restore" type="button" data-action="restore" data-id="${item.id}" title="Kembalikan ke Wishlist" aria-label="Tonton lagi, kembalikan ${escapeHTML(item.title)} ke Wishlist">
                        ${svgIcon('rotate')} Tonton Lagi
                    </button>
                </div>

                <button class="completed-detail-button" type="button" data-action="detail" data-id="${item.id}">
                    ${svgIcon('eye')} Lihat detail
                </button>
            </div>
        </article>
    `;
}

function emptyStateMarkup() {
    if (isCompletedView()) {
        if (hasActiveFilters()) {
            return `
                <div class="state-panel">
                    <span class="state-panel-icon" aria-hidden="true">${svgIcon('search')}</span>
                    <h3>Tidak ada tontonan selesai yang cocok.</h3>
                    <p>Coba longgarkan filter atau gunakan kata kunci lain untuk menemukan riwayat tontonanmu.</p>
                    <div class="state-panel-actions">
                        <button class="button-ghost" type="button" data-grid-action="clear-filters">Reset filter</button>
                        <button class="button-primary" type="button" data-grid-action="view-active">Lihat Wishlist</button>
                    </div>
                </div>
            `;
        }

        return `
            <div class="state-panel">
                <span class="state-panel-icon" aria-hidden="true">${svgIcon('checkCircle')}</span>
                <h3>Belum ada film atau series yang selesai ditonton.</h3>
                <p>Tandai tontonan di Wishlist sebagai selesai, lalu beri rating dan ulasan pribadimu di sini.</p>
                <div class="state-panel-actions">
                    <button class="button-primary" type="button" data-grid-action="view-active">Lihat Wishlist</button>
                </div>
            </div>
        `;
    }

    if (hasActiveFilters()) {
        return `
            <div class="state-panel">
                <span class="state-panel-icon" aria-hidden="true">${svgIcon('search')}</span>
                <h3>Belum ada yang cocok.</h3>
                <p>Coba longgarkan filter atau gunakan kata kunci lain untuk menemukan tontonan di wishlist kamu.</p>
                <div class="state-panel-actions">
                    <button class="button-ghost" type="button" data-grid-action="clear-filters">Reset filter</button>
                    <button class="button-primary" type="button" data-grid-action="add">Tambah tontonan</button>
                </div>
            </div>
        `;
    }

    if (state.counts.completed > 0) {
        return `
            <div class="state-panel">
                <span class="state-panel-icon" aria-hidden="true">${svgIcon('checkCircle')}</span>
                <h3>Semua tontonan di Wishlist sudah selesai.</h3>
                <p>Lihat rating dan ulasan di Sudah Ditonton, atau tambahkan tontonan baru untuk antrean berikutnya.</p>
                <div class="state-panel-actions">
                    <button class="button-ghost" type="button" data-grid-action="view-completed">Lihat Sudah Ditonton</button>
                    <button class="button-primary" type="button" data-grid-action="add">Tambah tontonan</button>
                </div>
            </div>
        `;
    }

    return `
        <div class="state-panel">
            <span class="state-panel-icon" aria-hidden="true">${svgIcon('film')}</span>
            <h3>Wishlist-mu masih kosong.</h3>
            <p>Mulai dengan mencari film atau series favorit, lalu biarkan WatchSpin memilih tontonan pertamamu.</p>
            <button class="button-primary" type="button" data-grid-action="add">Tambah tontonan pertama</button>
        </div>
    `;
}

function errorStateMarkup(message) {
    return `
        <div class="state-panel">
            <span class="state-panel-icon" aria-hidden="true">${svgIcon('alert')}</span>
            <h3>${isCompletedView() ? 'Riwayat tontonan belum bisa dimuat.' : 'Wishlist belum bisa dimuat.'}</h3>
            <p>${escapeHTML(message || 'Terjadi kesalahan saat memuat data dari penyimpanan browser.')}</p>
            <button class="button-primary" type="button" data-grid-action="retry">Coba lagi</button>
        </div>
    `;
}

function renderWatchlistGrid() {
    els.watchlistGrid.setAttribute('aria-busy', 'false');
    els.watchlistGrid.classList.toggle('is-completed-view', isCompletedView());

    if (state.error && !state.loaded) {
        els.watchlistGrid.innerHTML = errorStateMarkup(state.error);
        return;
    }

    if (!state.items.length) {
        els.watchlistGrid.innerHTML = emptyStateMarkup();
        return;
    }

    els.watchlistGrid.innerHTML = state.items
        .map((item, index) => (isCompletedView()
            ? completedCardMarkup(item, index)
            : watchCardMarkup(item, index)))
        .join('');
}

async function refreshWatchlist() {
    const requestId = ++state.requestId;
    state.loading = true;
    state.error = null;

    if (!state.loaded) {
        renderSkeletons();
    } else {
        els.watchlistGrid.classList.add('is-refreshing');
        els.watchlistGrid.setAttribute('aria-busy', 'true');
    }

    syncLibraryUI();

    try {
        const result = queryWatchlist();

        if (requestId !== state.requestId) return;

        state.items = result.data;
        state.library = result.library;
        state.counts = result.counts;

        if (state.view === 'active') {
            state.spin.library = state.library;
        }

        state.loaded = true;
        state.error = null;

        renderFacets();
        syncLibraryUI();
        renderWatchlistGrid();
    } catch (error) {
        if (requestId !== state.requestId) return;

        state.error = error.message || 'Gagal memuat daftar tontonan.';
        showToast(state.error, 'error');

        if (!state.loaded) {
            renderWatchlistGrid();
        }
    } finally {
        if (requestId === state.requestId) {
            state.loading = false;
            els.watchlistGrid.classList.remove('is-refreshing');
            els.watchlistGrid.setAttribute('aria-busy', 'false');
            syncLibraryUI();
        }
    }
}

// Editor
function setSegment(container, value) {
    container.querySelectorAll('[data-value]').forEach((button) => {
        const isActive = button.dataset.value === value;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });
}

function setRating(value) {
    const numericValue = Number(value);
    const normalized = Number.isInteger(numericValue) && numericValue >= 1 && numericValue <= 10
        ? String(numericValue)
        : '';

    els.itemRating.value = normalized;
    els.ratingPicker.querySelectorAll('[data-rating]').forEach((button) => {
        const isActive = button.dataset.rating === normalized;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });
}

function clearFieldErrors() {
    els.watchlistForm.querySelectorAll('.field.has-error').forEach((field) => field.classList.remove('has-error'));
    els.formError.hidden = true;
    els.formError.textContent = '';
}

function markFieldError(field, message) {
    if (field) {
        const wrapper = field.closest('.field');
        if (wrapper) wrapper.classList.add('has-error');
    }
    return message;
}

function setEditorSaving(isSaving) {
    state.editor.saving = isSaving;
    const saveLabel = els.editorSave.querySelector('span');
    const defaultSaveText = state.editor.mode === 'edit' ? 'Simpan perubahan' : 'Simpan ke wishlist';

    els.editorSave.classList.toggle('is-loading', isSaving);
    els.editorSave.disabled = isSaving || !canSaveEditor();
    els.editorCancel.disabled = isSaving;
    if (saveLabel) saveLabel.textContent = isSaving ? 'Menyimpan...' : defaultSaveText;
}

function canSaveEditor() {
    if (!state.editor.open) return false;
    if (state.editor.mode === 'edit') return true;
    if (state.editor.sourceTab === 'manual') return true;
    return Boolean(state.editor.selected);
}

function syncEditorSaveState() {
    const saveLabel = els.editorSave.querySelector('span');
    if (!state.editor.saving) {
        els.editorSave.classList.remove('is-loading');
        els.editorCancel.disabled = false;
        els.editorSave.disabled = !canSaveEditor();
        if (saveLabel) {
            saveLabel.textContent = state.editor.mode === 'edit' ? 'Simpan perubahan' : 'Simpan ke wishlist';
        }
    }
}

function updateEditorHint() {
    if (state.editor.mode === 'edit') {
        els.editorHint.textContent = 'Perbarui status, rating, catatan, atau detail lainnya.';
        return;
    }

    if (state.editor.sourceTab === 'tmdb' && !state.editor.selected) {
        els.editorHint.textContent = 'Pilih judul dari TMDB atau isi input manual.';
    } else if (state.editor.sourceTab === 'manual') {
        els.editorHint.textContent = 'Lengkapi atribut pribadi lalu simpan ke wishlist.';
    } else {
        els.editorHint.textContent = 'Metadata terisi. Lengkapi atribut pribadimu.';
    }
}

function resetFormFields() {
    els.watchlistForm.reset();
    els.itemTitle.value = '';
    els.itemGenre.value = '';
    els.itemPlatform.value = '';
    els.itemPosterUrl.value = '';
    els.itemNotes.value = '';
    els.itemTmdbId.value = '';
    els.itemSourceType.value = 'Manual';

    setSegment(els.categoryPicker, 'Movie');
    els.itemCategory.value = 'Movie';
    setSegment(els.statusPicker, 'Belum Ditonton');
    els.itemStatus.value = 'Belum Ditonton';
    setSegment(els.priorityPicker, 'Sedang');
    els.itemPriority.value = 'Sedang';
    setRating('');
    clearFieldErrors();
}

function populateForm(item) {
    els.itemTitle.value = item.title || '';
    els.itemCategory.value = item.category || 'Movie';
    setSegment(els.categoryPicker, item.category || 'Movie');
    els.itemGenre.value = item.genre || '';
    els.itemPlatform.value = item.platform || '';
    els.itemStatus.value = item.status || 'Belum Ditonton';
    setSegment(els.statusPicker, item.status || 'Belum Ditonton');
    els.itemPriority.value = item.priority || 'Sedang';
    setSegment(els.priorityPicker, item.priority || 'Sedang');
    setRating(item.rating);
    els.itemNotes.value = item.notes || '';
    els.itemPosterUrl.value = item.poster_url || '';
    els.itemTmdbId.value = item.tmdb_id ?? '';
    els.itemSourceType.value = item.source_type || 'Manual';
    clearFieldErrors();
}

function resetTmdbSearch({ clearQuery = true } = {}) {
    if (state.editor.searchTimer) {
        window.clearTimeout(state.editor.searchTimer);
        state.editor.searchTimer = null;
    }

    if (state.editor.searchController) {
        state.editor.searchController.abort();
        state.editor.searchController = null;
    }

    state.editor.searchRequestId += 1;
    state.editor.results = [];
    state.editor.selected = null;
    state.editor.sourceType = 'Manual';
    state.editor.sourceTab = 'tmdb';

    if (clearQuery) els.tmdbQuery.value = '';
    els.tmdbSpinner.hidden = true;
    els.tmdbResults.hidden = true;
    els.tmdbResults.innerHTML = '';
    els.tmdbFeedback.hidden = false;
    els.tmdbFeedback.className = 'tmdb-feedback';
    els.tmdbFeedback.innerHTML = defaultTmdbFeedbackMarkup();
    els.tmdbSearchArea.hidden = false;
    els.tmdbSelected.hidden = true;
    els.tmdbSelected.innerHTML = '';
    els.itemTmdbId.value = '';
    els.itemSourceType.value = 'Manual';
}

function setEditorTab(tab, { focus = false } = {}) {
    if (state.editor.mode === 'edit') return;

    state.editor.sourceTab = tab;

    const tabs = [
        { element: els.tabTmdb, value: 'tmdb' },
        { element: els.tabManual, value: 'manual' }
    ];

    tabs.forEach(({ element, value }) => {
        const isActive = value === tab;
        element.classList.toggle('is-active', isActive);
        element.setAttribute('aria-selected', String(isActive));
    });

    if (tab === 'tmdb') {
        els.tmdbPane.hidden = false;

        if (state.editor.selected) {
            els.tmdbSearchArea.hidden = true;
            els.tmdbSelected.hidden = false;
            els.watchlistForm.hidden = false;
            if (focus) focusElement(els.itemPlatform);
        } else {
            els.tmdbSearchArea.hidden = false;
            els.tmdbSelected.hidden = true;
            els.watchlistForm.hidden = true;
            if (focus) focusElement(els.tmdbQuery);
        }
    } else {
        els.tmdbPane.hidden = true;
        els.watchlistForm.hidden = false;

        if (!state.editor.selected) {
            state.editor.sourceType = 'Manual';
            els.itemSourceType.value = 'Manual';
        }

        if (focus) focusElement(els.itemTitle);
    }

    syncEditorSaveState();
    updateEditorHint();
}

function renderSelectedTmdb(result) {
    const selectedPoster = posterImageMarkup(result, 'tmdb-selected-image', { eager: true });

    els.tmdbSelected.innerHTML = `
        <div class="tmdb-selected-poster" style="--poster-hue:${hueFor(result.title)}">
            ${selectedPoster}
            ${!result.poster_url ? `<span class="tmdb-selected-fallback">${escapeHTML(result.title)}</span>` : ''}
        </div>
        <div class="tmdb-selected-info">
            <span>DIPILIH DARI TMDB</span>
            <h3>${escapeHTML(result.title)}</h3>
            <p>${escapeHTML(result.release_year || 'Tahun tidak tersedia')} · ${escapeHTML(result.category)} · ${escapeHTML(result.genre)}</p>
        </div>
        <button class="tmdb-change" type="button" data-tmdb-action="change">Ganti</button>
    `;
}

function selectTmdbResult(result) {
    if (!result) return;

    const preserved = {
        platform: els.itemPlatform.value,
        status: els.itemStatus.value || 'Belum Ditonton',
        priority: els.itemPriority.value || 'Sedang',
        rating: els.itemRating.value,
        notes: els.itemNotes.value
    };

    state.editor.selected = result;
    state.editor.sourceType = 'TMDB';

    els.itemTitle.value = result.title || '';
    els.itemCategory.value = result.category || 'Movie';
    setSegment(els.categoryPicker, result.category || 'Movie');
    els.itemGenre.value = result.genre || '';
    els.itemPosterUrl.value = result.poster_url || '';
    els.itemTmdbId.value = result.tmdb_id ?? '';
    els.itemSourceType.value = 'TMDB';

    els.itemPlatform.value = preserved.platform;
    els.itemStatus.value = preserved.status;
    setSegment(els.statusPicker, preserved.status);
    els.itemPriority.value = preserved.priority;
    setSegment(els.priorityPicker, preserved.priority);
    setRating(preserved.rating);
    els.itemNotes.value = preserved.notes;

    els.tmdbSearchArea.hidden = true;
    els.tmdbSelected.hidden = false;
    renderSelectedTmdb(result);
    els.watchlistForm.hidden = false;
    clearFieldErrors();
    syncEditorSaveState();
    updateEditorHint();

    window.requestAnimationFrame(() => {
        const formTop = els.watchlistForm.offsetTop;
        els.editorScroll.scrollTo({ top: Math.max(0, formTop - 20), behavior: 'smooth' });
        focusElement(els.itemPlatform);
    });
}

function renderTmdbResults(results) {
    if (!Array.isArray(results) || results.length === 0) {
        els.tmdbResults.hidden = true;
        els.tmdbResults.innerHTML = '';
        els.tmdbFeedback.hidden = false;
        els.tmdbFeedback.className = 'tmdb-feedback';
        els.tmdbFeedback.innerHTML = tmdbFeedbackMarkup({
            icon: 'search',
            title: 'Tidak ada hasil yang cocok.',
            message: 'Coba kata kunci lain atau gunakan Input Manual.'
        });
        return;
    }

    state.editor.results = results;
    els.tmdbFeedback.hidden = true;
    els.tmdbResults.hidden = false;
    els.tmdbResults.innerHTML = results.map((result, index) => {
        const poster = result.poster_url
            ? `<img src="${escapeHTML(result.poster_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
            : '';
        const firstGenre = String(result.genre || '').split(',')[0].trim();

        return `
            <button class="tmdb-result" type="button" data-tmdb-index="${index}" aria-label="Pilih ${escapeHTML(result.title)}">
                <span class="tmdb-result-poster" style="--poster-hue:${hueFor(result.title)}">${poster}</span>
                <span class="tmdb-result-body">
                    <span class="tmdb-result-title">${escapeHTML(result.title)}</span>
                    <span class="tmdb-result-meta">${escapeHTML(result.release_year || '—')} · ${escapeHTML(result.category)}${firstGenre ? ` · ${escapeHTML(firstGenre)}` : ''}</span>
                </span>
                ${svgIcon('chevronRight', 'tmdb-result-arrow')}
            </button>
        `;
    }).join('');
}

async function searchTMDB(query) {
    const cleanedQuery = String(query || '').trim();
    if (cleanedQuery.length < 2) {
        state.editor.searchRequestId += 1;
        els.tmdbSpinner.hidden = true;
        els.tmdbResults.hidden = true;
        els.tmdbResults.innerHTML = '';
        els.tmdbFeedback.hidden = false;
        els.tmdbFeedback.className = 'tmdb-feedback';
        els.tmdbFeedback.innerHTML = defaultTmdbFeedbackMarkup();
        return;
    }

    if (state.editor.searchController) {
        state.editor.searchController.abort();
    }

    const controller = new AbortController();
    state.editor.searchController = controller;
    const requestId = ++state.editor.searchRequestId;

    els.tmdbSpinner.hidden = false;
    els.tmdbResults.hidden = true;
    els.tmdbFeedback.hidden = true;

    try {
        const payload = await requestJSON(`/api/tmdb/search?query=${encodeURIComponent(cleanedQuery)}`, {
            signal: controller.signal
        });

        if (requestId !== state.editor.searchRequestId) return;

        if (payload.warning) {
            els.tmdbFeedback.hidden = false;
            els.tmdbFeedback.className = 'tmdb-feedback tmdb-feedback--warning';
            els.tmdbFeedback.innerHTML = tmdbFeedbackMarkup({
                icon: 'info',
                title: 'Pencarian TMDB belum aktif.',
                message: payload.warning,
                action: '<button class="tmdb-feedback-action" type="button" data-tmdb-action="manual">Gunakan Input Manual</button>'
            });
            els.tmdbResults.hidden = true;
            return;
        }

        renderTmdbResults(payload.results || []);
    } catch (error) {
        if (error.name === 'AbortError' || requestId !== state.editor.searchRequestId) return;

        els.tmdbFeedback.hidden = false;
        els.tmdbFeedback.className = 'tmdb-feedback tmdb-feedback--error';
        els.tmdbFeedback.innerHTML = tmdbFeedbackMarkup({
            icon: 'alert',
            title: 'Pencarian gagal.',
            message: error.message || 'Tidak dapat menghubungi TMDB.',
            action: '<button class="tmdb-feedback-action" type="button" data-tmdb-action="manual">Gunakan Input Manual</button>'
        });
        els.tmdbResults.hidden = true;
    } finally {
        if (requestId === state.editor.searchRequestId) {
            els.tmdbSpinner.hidden = true;
        }
    }
}

function handleTmdbInput() {
    const query = els.tmdbQuery.value.trim();
    const hasQuery = Boolean(query);

    if (state.editor.searchTimer) {
        window.clearTimeout(state.editor.searchTimer);
        state.editor.searchTimer = null;
    }

    if (state.editor.searchController) {
        state.editor.searchController.abort();
        state.editor.searchController = null;
    }

    state.editor.searchRequestId += 1;
    els.tmdbSpinner.hidden = true;

    if (!hasQuery) {
        els.tmdbResults.hidden = true;
        els.tmdbResults.innerHTML = '';
        els.tmdbFeedback.hidden = false;
        els.tmdbFeedback.className = 'tmdb-feedback';
        els.tmdbFeedback.innerHTML = defaultTmdbFeedbackMarkup();
        return;
    }

    state.editor.searchTimer = window.setTimeout(() => {
        searchTMDB(query);
    }, 450);
}

function openEditor({ mode = 'create', itemId = null } = {}) {
    if (state.editor.saving) return;

    let item = null;
    if (mode === 'edit') {
        item = findItem(itemId);
        if (!item) {
            showToast('Item tidak ditemukan. Muat ulang halaman lalu coba lagi.', 'error');
            return;
        }
    }

    state.editor.returnFocus = document.activeElement;
    state.editor.open = true;
    state.editor.mode = mode;
    state.editor.itemId = item ? item.id : null;
    state.editor.saving = false;
    state.editor.results = [];
    state.editor.selected = null;
    state.editor.sourceType = item ? (item.source_type || 'Manual') : 'Manual';

    resetTmdbSearch();

    if (state.editor.mode === 'edit') {
        populateForm(item);
        els.editorEyebrow.textContent = 'UPDATE WISHLIST';
        els.editorTitle.textContent = 'Edit tontonan';
        els.editorTabs.hidden = true;
        els.tmdbPane.hidden = true;
        els.watchlistForm.hidden = false;
        state.editor.sourceType = item.source_type || 'Manual';
        state.editor.selected = null;
        els.itemTmdbId.value = item.tmdb_id ?? '';
    } else {
        resetFormFields();
        els.editorEyebrow.textContent = 'NEW WISHLIST';
        els.editorTitle.textContent = 'Tambah tontonan';
        els.editorTabs.hidden = false;
        els.tmdbPane.hidden = false;
        els.watchlistForm.hidden = true;
        els.tmdbQuery.value = '';
        state.editor.sourceType = 'Manual';
        els.itemSourceType.value = 'Manual';
        setEditorTab('tmdb');
    }

    updateEditorHint();
    syncEditorSaveState();

    els.editorModal.hidden = false;
    syncBodyLock();
    els.editorScroll.scrollTop = 0;

    window.requestAnimationFrame(() => {
        if (mode === 'edit') {
            focusElement(els.itemTitle);
        } else {
            focusElement(els.tmdbQuery);
        }
    });
}

function closeEditor({ restoreFocus = true } = {}) {
    if (!state.editor.open || state.editor.saving) return;

    resetTmdbSearch();
    els.editorModal.hidden = true;
    state.editor.open = false;

    const returnFocus = state.editor.returnFocus;
    state.editor.returnFocus = null;
    syncBodyLock();

    if (restoreFocus && isElementVisible(returnFocus)) {
        focusElement(returnFocus);
    }
}

function validateEditorForm() {
    clearFieldErrors();
    const errors = [];

    const title = els.itemTitle.value.trim();
    const genre = els.itemGenre.value.trim();
    const platform = els.itemPlatform.value.trim();
    const posterUrl = els.itemPosterUrl.value.trim();
    const category = els.itemCategory.value;
    const status = els.itemStatus.value;
    const priority = els.itemPriority.value;
    const ratingRaw = els.itemRating.value;
    const notes = els.itemNotes.value.trim();

    if (!title) {
        errors.push(markFieldError(els.itemTitle, 'Judul wajib diisi.'));
    }

    if (!['Movie', 'Series'].includes(category)) {
        errors.push('Kategori wajib dipilih.');
    }

    if (!genre) {
        errors.push(markFieldError(els.itemGenre, 'Genre wajib diisi.'));
    }

    if (!platform) {
        errors.push(markFieldError(els.itemPlatform, 'Platform wajib diisi.'));
    }

    if (!STATUS_OPTIONS.includes(status)) {
        errors.push('Status tidak valid.');
    }

    if (!PRIORITY_META[priority]) {
        errors.push('Prioritas tidak valid.');
    }

    if (posterUrl && !/^https?:\/\/\S+$/i.test(posterUrl)) {
        errors.push(markFieldError(els.itemPosterUrl, 'URL poster harus diawali http:// atau https://.'));
    }

    let rating = null;
    if (ratingRaw) {
        rating = Number(ratingRaw);
        if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
            errors.push('Rating harus berupa angka 1 sampai 10.');
            rating = null;
        }
    }

    if (errors.length > 0) {
        els.formError.hidden = false;
        els.formError.textContent = errors[0];
        const firstInvalid = els.watchlistForm.querySelector('.field.has-error input, .field.has-error textarea');
        if (firstInvalid) focusElement(firstInvalid);
        return null;
    }

    const payload = {
        title,
        category,
        genre,
        platform,
        status,
        priority,
        rating,
        notes: notes || null,
        poster_url: posterUrl || null
    };

    if (state.editor.mode === 'create') {
        payload.source_type = state.editor.sourceType || 'Manual';
        const tmdbId = Number(els.itemTmdbId.value);
        payload.tmdb_id = Number.isInteger(tmdbId) && tmdbId > 0 ? tmdbId : null;
    }

    return payload;
}

async function handleEditorSubmit(event) {
    event.preventDefault();

    if (state.editor.saving) return;
    if (state.editor.mode === 'create' && els.watchlistForm.hidden) {
        els.formError.hidden = false;
        els.formError.textContent = 'Pilih judul dari TMDB terlebih dahulu, atau gunakan Input Manual.';
        return;
    }

    const payload = validateEditorForm();
    if (!payload) return;

    const isEdit = state.editor.mode === 'edit';
    const itemId = state.editor.itemId;
    const previousItem = isEdit ? findItem(itemId) : null;
    const previousStatus = previousItem ? previousItem.status : null;
    setEditorSaving(true);
    clearFieldErrors();

    try {
        const savedItem = isEdit
            ? updateItem(itemId, payload)
            : createItem(payload);

        const becameCompleted = Boolean(
            isEdit &&
            previousStatus &&
            previousStatus !== 'Selesai' &&
            savedItem.status === 'Selesai'
        );
        const returnedToWishlist = Boolean(
            isEdit &&
            previousStatus === 'Selesai' &&
            savedItem.status !== 'Selesai'
        );

        setEditorSaving(false);
        closeEditor({ restoreFocus: true });
        await refreshWatchlist();

        if (becameCompleted) {
            showCompletionToast(savedItem.id);
        } else if (!isEdit && savedItem.status === 'Selesai') {
            showRatingActionToast(`“${savedItem.title}” ditambahkan ke Sudah Ditonton.`, savedItem.id);
        } else if (returnedToWishlist) {
            showToast(`“${savedItem.title}” kembali ke Wishlist.`, 'success');
        } else {
            const successMessage = isEdit
                ? `“${savedItem.title}” berhasil diperbarui.`
                : `“${savedItem.title}” berhasil ditambahkan ke wishlist.`;
            showToast(successMessage, 'success');
        }
    } catch (error) {
        setEditorSaving(false);
        els.formError.hidden = false;
        els.formError.textContent = error.message || 'Gagal menyimpan tontonan.';
    }
}

// Editor events
function bindEditorEvents() {
    els.tabTmdb.addEventListener('click', () => setEditorTab('tmdb', { focus: true }));
    els.tabManual.addEventListener('click', () => setEditorTab('manual', { focus: true }));

    els.categoryPicker.addEventListener('click', (event) => {
        const button = event.target.closest('[data-value]');
        if (!button) return;
        setSegment(els.categoryPicker, button.dataset.value);
        els.itemCategory.value = button.dataset.value;
    });

    els.statusPicker.addEventListener('click', (event) => {
        const button = event.target.closest('[data-value]');
        if (!button) return;
        setSegment(els.statusPicker, button.dataset.value);
        els.itemStatus.value = button.dataset.value;
    });

    els.priorityPicker.addEventListener('click', (event) => {
        const button = event.target.closest('[data-value]');
        if (!button) return;
        setSegment(els.priorityPicker, button.dataset.value);
        els.itemPriority.value = button.dataset.value;
    });

    els.ratingPicker.addEventListener('click', (event) => {
        const ratingButton = event.target.closest('[data-rating]');
        if (!ratingButton) return;
        setRating(ratingButton.dataset.rating);
    });

    els.ratingReset.addEventListener('click', () => setRating(''));

    els.tmdbQuery.addEventListener('input', handleTmdbInput);
    els.tmdbQuery.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        if (state.editor.searchTimer) {
            window.clearTimeout(state.editor.searchTimer);
            state.editor.searchTimer = null;
        }
        searchTMDB(els.tmdbQuery.value);
    });

    els.tmdbResults.addEventListener('click', (event) => {
        const button = event.target.closest('[data-tmdb-index]');
        if (!button) return;
        const result = state.editor.results[Number(button.dataset.tmdbIndex)];
        selectTmdbResult(result);
    });

    els.tmdbFeedback.addEventListener('click', (event) => {
        const action = event.target.closest('[data-tmdb-action="manual"]');
        if (action) setEditorTab('manual', { focus: true });
    });

    els.tmdbSelected.addEventListener('click', (event) => {
        const button = event.target.closest('[data-tmdb-action="change"]');
        if (!button) return;

        state.editor.selected = null;
        state.editor.sourceType = 'Manual';
        els.itemTmdbId.value = '';
        els.itemSourceType.value = 'Manual';
        els.tmdbSearchArea.hidden = false;
        els.tmdbSelected.hidden = true;
        els.tmdbSelected.innerHTML = '';
        els.watchlistForm.hidden = true;
        syncEditorSaveState();
        updateEditorHint();
        focusElement(els.tmdbQuery);
    });

    els.watchlistForm.addEventListener('submit', handleEditorSubmit);
    els.watchlistForm.addEventListener('input', (event) => {
        if (els.formError.hidden) return;
        const wrapper = event.target.closest('.field');
        if (wrapper) wrapper.classList.remove('has-error');
        els.formError.hidden = true;
    });

    els.editorModal.addEventListener('click', (event) => {
        if (event.target.closest('[data-close-modal="editor"]')) {
            closeEditor();
        }
    });
}

// Delete confirmation
function openConfirm({ title, message, confirmLabel = 'Ya, hapus', action }) {
    if (!action) return;

    state.confirm.returnFocus = document.activeElement;
    state.confirm.action = action;
    state.confirm.busy = false;

    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmAction.textContent = confirmLabel;
    els.confirmAction.disabled = false;
    els.confirmCancel.disabled = false;
    els.confirmAction.classList.remove('is-loading');
    els.confirmModal.hidden = false;
    state.confirm.open = true;
    syncBodyLock();

    window.requestAnimationFrame(() => {
        focusElement(els.confirmCancel);
    });
}

function closeConfirm({ restoreFocus = true } = {}) {
    if (!state.confirm.open) return;

    const returnFocus = state.confirm.returnFocus;
    els.confirmModal.hidden = true;
    state.confirm.open = false;
    state.confirm.action = null;
    state.confirm.returnFocus = null;
    state.confirm.busy = false;
    syncBodyLock();

    if (!restoreFocus) return;

    if (isElementVisible(returnFocus)) {
        focusElement(returnFocus);
    } else if (!els.spinModal.hidden && isElementVisible(els.closeSpinButton)) {
        focusElement(els.closeSpinButton);
    } else if (isElementVisible(els.openSpinButton)) {
        focusElement(els.openSpinButton);
    }
}

async function handleConfirmAction() {
    if (state.confirm.busy || typeof state.confirm.action !== 'function') return;

    state.confirm.busy = true;
    els.confirmAction.disabled = true;
    els.confirmCancel.disabled = true;
    els.confirmAction.classList.add('is-loading');
    const originalLabel = els.confirmAction.textContent;
    els.confirmAction.textContent = 'Menghapus...';

    try {
        await state.confirm.action();
        closeConfirm();
    } catch (error) {
        showToast(error.message || 'Tindakan gagal dilakukan.', 'error');
        state.confirm.busy = false;
        els.confirmAction.disabled = false;
        els.confirmCancel.disabled = false;
        els.confirmAction.classList.remove('is-loading');
        els.confirmAction.textContent = originalLabel;
    }
}

function bindConfirmEvents() {
    els.confirmCancel.addEventListener('click', () => closeConfirm());
    els.confirmAction.addEventListener('click', handleConfirmAction);
    els.confirmModal.addEventListener('click', (event) => {
        if (event.target.closest('[data-close-modal="confirm"]')) {
            closeConfirm();
        }
    });
}

// Item actions
function requestDeleteItem(itemId, button = null) {
    const item = findItem(itemId);
    if (!item) return;

    if (button) button.disabled = true;

    openConfirm({
        title: 'Hapus dari wishlist?',
        message: `“${item.title}” akan dihapus permanen dari daftar tontonanmu.`,
        confirmLabel: 'Ya, hapus',
        action: async () => {
            try {
                deleteItem(item.id);
                if (state.spin.winner && state.spin.winner.id === item.id) {
                    closeSpinModal({ restoreFocus: false });
                }
                showToast(`“${item.title}” dihapus dari wishlist.`, 'success');
                await refreshWatchlist();
            } finally {
                if (button) button.disabled = false;
            }
        }
    });
}

async function cycleItemStatus(itemId, button = null) {
    const item = findItem(itemId);
    if (!item) return;

    const quick = quickStatusMeta(item.status);
    if (button) button.disabled = true;

    try {
        updateItem(item.id, { status: quick.next });
        await refreshWatchlist();

        if (quick.next === 'Selesai') {
            showCompletionToast(item.id);
        } else {
            showToast(`“${item.title}” ditandai sebagai ${quick.next.toLowerCase()}.`, 'success');
        }
    } catch (error) {
        showToast(error.message || 'Gagal mengubah status.', 'error');
        if (button) button.disabled = false;
    }
}

async function restoreItemToWishlist(itemId, button = null) {
    const item = findItem(itemId);
    if (!item) return;

    if (item.status !== 'Selesai') return;
    if (button) button.disabled = true;

    try {
        updateItem(item.id, { status: 'Belum Ditonton' });
        await refreshWatchlist();
        showToast(`“${item.title}” kembali ke Wishlist.`, 'success');
    } catch (error) {
        showToast(error.message || 'Gagal mengembalikan tontonan ke Wishlist.', 'error');
        if (button) button.disabled = false;
    }
}

function findItem(itemId) {
    return state.library.find((item) => item.id === Number(itemId))
        || state.items.find((item) => item.id === Number(itemId))
        || null;
}

function closeDetail({ restoreFocus = true } = {}) {
    if (!state.detail.open) return;

    const returnFocus = state.detail.returnFocus;
    els.detailModal.hidden = true;
    state.detail.open = false;
    state.detail.returnFocus = null;
    syncBodyLock();

    if (restoreFocus && isElementVisible(returnFocus)) {
        focusElement(returnFocus);
    }
}

async function updateStatusFromDetail(itemId, button = null) {
    const item = findItem(itemId);
    if (!item) return;

    const wasCompleted = item.status === 'Selesai';
    const quick = quickStatusMeta(item.status);
    if (button) button.disabled = true;

    try {
        updateItem(item.id, { status: quick.next });
        closeDetail({ restoreFocus: false });
        await refreshWatchlist();

        if (quick.next === 'Selesai') {
            showCompletionToast(item.id);
        } else if (wasCompleted) {
            showToast(`“${item.title}” kembali ke Wishlist.`, 'success');
        } else {
            showToast(`“${item.title}” ditandai sebagai ${quick.next.toLowerCase()}.`, 'success');
        }
    } catch (error) {
        showToast(error.message || 'Gagal mengubah status.', 'error');
        if (button) button.disabled = false;
    }
}

function openDetail(itemId) {
    const item = findItem(itemId);
    if (!item) {
        showToast('Detail item tidak ditemukan.', 'error');
        return;
    }

    const priority = priorityMeta(item.priority);
    const rating = item.rating ? `${item.rating}/10` : 'Belum dinilai';
    const poster = posterImageMarkup(item, 'detail-poster-image', { eager: true });
    const quick = quickStatusMeta(item.status);
    const statusActionLabel = item.status === 'Selesai'
        ? 'Kembalikan ke Wishlist'
        : quick.next === 'Selesai' ? 'Tandai Selesai' : 'Mulai Tonton';

    state.detail.returnFocus = document.activeElement;
    state.detail.open = true;

    els.detailContent.innerHTML = `
        <div class="detail-grid">
            <div class="detail-poster-column">
                <div class="detail-poster" style="--poster-hue:${hueFor(item.title)}">
                    <div class="detail-poster-fallback">${escapeHTML(item.title)}</div>
                    ${poster}
                </div>
                <span class="detail-source-note">${svgIcon('film')} ${item.source_type === 'TMDB' ? 'Metadata dari TMDB' : 'Ditambahkan manual'}</span>
            </div>

            <div class="detail-main">
                <p class="modal-eyebrow">TONTONAN DETAIL</p>
                <div class="detail-title-row">
                    <h2 class="detail-title" id="detailTitle">${escapeHTML(item.title)}</h2>
                    <span class="detail-badge detail-badge--category">${escapeHTML(item.category)}</span>
                </div>

                <div class="detail-badges">
                    <span class="detail-badge detail-badge--priority-${priority.modifier}">${priority.fullLabel}</span>
                    <span class="detail-badge detail-badge--status">${escapeHTML(item.status)}</span>
                </div>

                <div class="detail-meta-grid">
                    <div class="detail-meta-item">
                        <span class="detail-meta-icon">${svgIcon('tv')}</span>
                        <span class="detail-meta-text"><span>Platform</span><strong>${escapeHTML(item.platform)}</strong></span>
                    </div>
                    <div class="detail-meta-item">
                        <span class="detail-meta-icon">${svgIcon('film')}</span>
                        <span class="detail-meta-text"><span>Genre</span><strong>${escapeHTML(item.genre)}</strong></span>
                    </div>
                    <div class="detail-meta-item">
                        <span class="detail-meta-icon">${svgIcon('star')}</span>
                        <span class="detail-meta-text"><span>Rating pribadi</span><strong>${escapeHTML(rating)}</strong></span>
                    </div>
                    <div class="detail-meta-item">
                        <span class="detail-meta-icon">${svgIcon('clock')}</span>
                        <span class="detail-meta-text"><span>Ditambahkan</span><strong>${formatDate(item.created_at)}</strong></span>
                    </div>
                </div>

                <div class="detail-notes">
                    <span>CATATAN PRIBADI</span>
                    <p class="${item.notes ? '' : 'is-empty'}">${item.notes ? escapeHTML(item.notes) : 'Belum ada catatan untuk tontonan ini.'}</p>
                </div>

                <div class="detail-actions">
                    <button class="button-primary" type="button" data-detail-action="edit" data-id="${item.id}">
                        ${svgIcon('pencil')} Edit &amp; ubah status
                    </button>
                    <button class="button-ghost" type="button" data-detail-action="status" data-id="${item.id}">
                        ${svgIcon(quick.icon)} ${statusActionLabel}
                    </button>
                    <button class="button-ghost" type="button" data-close-modal="detail">Tutup</button>
                </div>
            </div>
        </div>
    `;

    els.detailModal.hidden = false;
    syncBodyLock();

    window.requestAnimationFrame(() => {
        const closeButton = els.detailModal.querySelector('.modal-close');
        focusElement(closeButton);
    });
}

function bindDetailEvents() {
    els.detailModal.addEventListener('click', (event) => {
        if (event.target.closest('[data-close-modal="detail"]')) {
            closeDetail();
            return;
        }

        const actionButton = event.target.closest('[data-detail-action]');
        if (!actionButton) return;

        const itemId = Number(actionButton.dataset.id);
        const action = actionButton.dataset.detailAction;

        if (action === 'edit') {
            closeDetail({ restoreFocus: false });
            openEditor({ mode: 'edit', itemId });
        } else if (action === 'status') {
            updateStatusFromDetail(itemId, actionButton);
        }
    });
}

// Spin
function cancelSpinAnimation() {
    state.spin.animationToken += 1;
    if (state.spin.animationFrame) {
        window.cancelAnimationFrame(state.spin.animationFrame);
        state.spin.animationFrame = null;
    }
}

function setSpinButtonState({ loading = false, label = 'PUTAR SPIN' } = {}) {
    els.spinButton.disabled = loading;
    els.spinButton.classList.toggle('is-loading', loading);
    if (els.spinButtonLabel) els.spinButtonLabel.textContent = label;
}

function resetSpinStage() {
    state.spin.requestId += 1;
    cancelSpinAnimation();
    state.spin.busy = false;
    state.spin.actionBusy = false;
    state.spin.winner = null;
    state.spin.targetIndex = 10;

    if (els.rouletteTrack) {
        els.rouletteTrack.innerHTML = '';
        els.rouletteTrack.style.transition = 'none';
        els.rouletteTrack.style.transform = 'translate(0px, -50%)';
    }

    if (els.rouletteStage) {
        els.rouletteStage.classList.remove('is-spinning', 'has-result');
        els.rouletteStage.setAttribute('aria-busy', 'false');
    }

    els.spinIdle.hidden = false;
    els.spinStart.hidden = false;
    els.winnerPanel.hidden = true;
    els.winnerInfo.innerHTML = '';
    const idleTitle = els.spinIdle.querySelector('h3');
    const idleCopy = els.spinIdle.querySelector('p');
    if (idleTitle) idleTitle.textContent = 'Roda takdir siap diputar.';
    if (idleCopy) {
        idleCopy.innerHTML = 'Filter sudah diatur. Tekan <strong>PUTAR SPIN</strong> dan biarkan prioritas memilih tontonan malam ini.';
    }
    els.spinError.hidden = true;
    els.spinButton.disabled = false;
    els.spinButton.classList.remove('is-loading');
    if (els.spinButtonLabel) els.spinButtonLabel.textContent = 'PUTAR SPIN';
    setSpinActionButtonsBusy(false);
}

async function refreshSpinLibrary() {
    const requestId = ++state.spin.libraryRequestId;

    try {
        const result = queryWatchlist({
            view: 'active',
            filters: createDefaultFilters(),
            sort: 'priority'
        });
        if (requestId !== state.spin.libraryRequestId) return;

        state.spin.library = result.library;
        if (state.spin.open) {
            renderSpinFilters();
        }
    } catch {
        // Pertahankan cache terakhir bila penyimpanan browser gagal dibaca.
    }
}

function openSpinModal() {
    if (state.spin.open) return;

    state.spin.open = true;
    state.spin.lastFocus = document.activeElement;
    state.spin.filters = { ...DEFAULT_SPIN_FILTERS };

    renderSpinFilters();
    refreshSpinLibrary();
    resetSpinStage();

    els.spinModal.hidden = false;
    els.spinModal.scrollTop = 0;
    syncBodyLock();

    window.requestAnimationFrame(() => {
        focusElement(els.closeSpinButton);
    });
}

function closeSpinModal({ restoreFocus = true } = {}) {
    if (!state.spin.open) return;

    resetSpinStage();
    els.spinModal.hidden = true;
    state.spin.open = false;

    const returnFocus = state.spin.lastFocus;
    state.spin.lastFocus = null;
    syncBodyLock();

    if (restoreFocus && isElementVisible(returnFocus)) {
        focusElement(returnFocus);
    }
}

function showSpinError(message) {
    els.spinErrorText.textContent = message || 'Tidak ada tontonan yang sesuai filter spin.';
    els.spinError.hidden = false;
}

function setCenterRouletteCard(index, isWinner = false) {
    const cards = Array.from(els.rouletteTrack.querySelectorAll('.roulette-card'));

    cards.forEach((card, cardIndex) => {
        card.classList.toggle('is-center', cardIndex === index);
        card.classList.toggle('is-winner', isWinner && cardIndex === index);
    });
}

function updateCenterFromViewport() {
    const cards = Array.from(els.rouletteTrack.querySelectorAll('.roulette-card'));
    if (!cards.length) return;

    const stageRect = els.rouletteStage.getBoundingClientRect();
    const stageCenter = stageRect.left + stageRect.width / 2;
    let nearestIndex = 0;
    let nearestDistance = Infinity;

    cards.forEach((card, index) => {
        const rect = card.getBoundingClientRect();
        const distance = Math.abs((rect.left + rect.width / 2) - stageCenter);
        if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestIndex = index;
        }
    });

    setCenterRouletteCard(nearestIndex);
}

function getRouletteGeometry() {
    const firstCard = els.rouletteTrack.querySelector('.roulette-card');
    if (!firstCard) return null;

    const styles = window.getComputedStyle(els.rouletteTrack);
    const gap = Number.parseFloat(styles.columnGap || styles.gap || '0') || 0;

    return {
        cardWidth: firstCard.offsetWidth,
        gap
    };
}

function rouletteTransformFor(index) {
    const geometry = getRouletteGeometry();
    if (!geometry) return 'translate(0px, -50%)';

    const offset = -((index * (geometry.cardWidth + geometry.gap)) + geometry.cardWidth / 2);
    return `translate(${offset}px, -50%)`;
}

function renderRouletteCards(candidates) {
    els.rouletteTrack.innerHTML = candidates.map((item) => `
        <div class="roulette-card">
            <div class="roulette-card-poster-fallback" style="--poster-hue:${hueFor(item.title)}" aria-hidden="true">
                ${escapeHTML(item.title)}
            </div>
            ${posterImageMarkup(item, 'roulette-poster', { eager: true })}
            <span class="roulette-card-title">${escapeHTML(item.title)}</span>
        </div>
    `).join('');
}

function renderWinnerInfo(winner) {
    const priority = priorityMeta(winner.priority);
    const rating = winner.rating ? `${winner.rating}/10` : '';
    const notes = winner.notes && String(winner.notes).trim()
        ? escapeHTML(winner.notes)
        : 'Belum ada catatan. Kamu bisa menambahkannya lewat menu edit.';

    els.winnerInfo.innerHTML = `
        <p class="winner-kicker">PILIHAN MALAM INI</p>
        <div class="winner-title-row">
            <h3 class="winner-title">${escapeHTML(winner.title)}</h3>
            <span class="winner-category">${escapeHTML(winner.category)}</span>
        </div>
        <div class="winner-badges">
            <span class="winner-badge winner-badge--${priority.modifier}">${priority.fullLabel}</span>
            <span class="winner-badge">${escapeHTML(winner.status)}</span>
            ${rating ? `<span class="winner-badge winner-badge--rating">${svgIcon('star')} ${escapeHTML(rating)}</span>` : ''}
        </div>
        <div class="winner-meta">
            <span class="winner-meta-item">${svgIcon('film')} ${escapeHTML(winner.genre)}</span>
            <span class="winner-meta-item">${svgIcon('tv')} ${escapeHTML(winner.platform)}</span>
        </div>
        <p class="winner-notes${winner.notes ? '' : ' is-empty'}">${notes}</p>
    `;
}

function wait(milliseconds) {
    return new Promise((resolve) => {
        window.setTimeout(resolve, milliseconds);
    });
}

async function animateSpin(animationToken) {
    const cards = Array.from(els.rouletteTrack.querySelectorAll('.roulette-card'));
    if (!cards.length) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduceMotion ? 450 : 2800;
    const targetIndex = Math.max(0, Math.min(state.spin.targetIndex, cards.length - 1));

    els.spinIdle.hidden = true;
    els.spinError.hidden = true;
    els.rouletteStage.classList.add('is-spinning');
    els.rouletteStage.setAttribute('aria-busy', 'true');
    setSpinButtonState({ loading: true, label: 'MEMUTAR...' });

    els.rouletteTrack.style.transition = 'none';
    els.rouletteTrack.style.transform = 'translate(0px, -50%)';
    setCenterRouletteCard(0);

    // Pastikan posisi awal track sudah dilukis sebelum animasi.
    await new Promise((resolve) => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
    });

    if (animationToken !== state.spin.animationToken || !state.spin.open) return;

    const finalTransform = rouletteTransformFor(targetIndex);
    els.rouletteTrack.style.transition = `transform ${duration}ms cubic-bezier(0.08, 0.82, 0.16, 1)`;
    els.rouletteTrack.style.transform = finalTransform;

    const startedAt = performance.now();
    const followCenter = (now) => {
        if (animationToken !== state.spin.animationToken) return;
        updateCenterFromViewport();
        if (now - startedAt < duration) {
            state.spin.animationFrame = window.requestAnimationFrame(followCenter);
        }
    };
    state.spin.animationFrame = window.requestAnimationFrame(followCenter);

    await wait(duration + 70);

    if (animationToken !== state.spin.animationToken || !state.spin.open) return;

    if (state.spin.animationFrame) {
        window.cancelAnimationFrame(state.spin.animationFrame);
        state.spin.animationFrame = null;
    }

    els.rouletteStage.classList.remove('is-spinning');
    els.rouletteStage.classList.add('has-result');
    els.rouletteStage.setAttribute('aria-busy', 'false');
    setCenterRouletteCard(targetIndex, true);

    state.spin.busy = false;
    els.spinStart.hidden = true;
    els.spinButton.disabled = false;
    els.spinButton.classList.remove('is-loading');
    if (els.spinButtonLabel) els.spinButtonLabel.textContent = 'PUTAR SPIN';

    renderWinnerInfo(state.spin.winner);
    els.winnerPanel.hidden = false;
    setSpinActionButtonsBusy(false);

    window.requestAnimationFrame(() => {
        els.winnerPanel.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'nearest'
        });
    });
}

async function triggerSpin() {
    if (!state.spin.open || state.spin.busy) return;

    state.spin.busy = true;
    state.spin.winner = null;
    state.spin.actionBusy = false;

    const requestId = ++state.spin.requestId;
    cancelSpinAnimation();
    const animationToken = state.spin.animationToken;

    els.spinError.hidden = true;
    els.winnerPanel.hidden = true;
    els.spinIdle.hidden = false;
    els.spinStart.hidden = false;
    els.rouletteTrack.innerHTML = '';
    els.rouletteTrack.style.transition = 'none';
    els.rouletteTrack.style.transform = 'translate(0px, -50%)';
    els.rouletteStage.classList.remove('is-spinning', 'has-result');
    setSpinButtonState({ loading: true, label: 'MENGACAK...' });

    try {
        const payload = createSpinResult();

        if (
            requestId !== state.spin.requestId ||
            animationToken !== state.spin.animationToken ||
            !state.spin.open
        ) {
            return;
        }

        if (!payload.winner || !Array.isArray(payload.candidates) || payload.candidates.length === 0) {
            throw new Error('Data spin tidak lengkap. Coba lagi.');
        }

        state.spin.winner = payload.winner;
        state.spin.targetIndex = Number.isInteger(payload.targetIndex) ? payload.targetIndex : 10;

        setSpinButtonState({ loading: true, label: 'MEMUTAR...' });
        renderRouletteCards(payload.candidates);
        setCenterRouletteCard(0);

        await animateSpin(animationToken);
    } catch (error) {
        if (
            requestId !== state.spin.requestId ||
            animationToken !== state.spin.animationToken ||
            !state.spin.open
        ) {
            return;
        }

        state.spin.busy = false;
        els.spinIdle.hidden = false;
        els.rouletteTrack.innerHTML = '';
        els.spinIdle.querySelector('h3').textContent = 'Belum ada kartu untuk diputar.';
        els.spinIdle.querySelector('p').innerHTML = 'Ubah filter spin, lalu tekan <strong>PUTAR SPIN</strong> lagi.';
        els.rouletteStage.classList.remove('is-spinning', 'has-result');
        els.spinStart.hidden = false;
        els.winnerPanel.hidden = true;
        setSpinButtonState({ loading: false, label: 'PUTAR SPIN' });
        showSpinError(error.message || 'Tidak ada tontonan yang sesuai filter spin.');
    }
}

function setSpinActionButtonsBusy(isBusy) {
    [els.startWatchingButton, els.respinButton, els.deleteWinnerButton].forEach((button) => {
        if (button) button.disabled = isBusy;
    });
}

async function startWatchingFromSpin() {
    if (!state.spin.winner || state.spin.actionBusy) return;

    const winner = state.spin.winner;
    state.spin.actionBusy = true;
    setSpinActionButtonsBusy(true);

    try {
        updateItem(winner.id, { status: 'Sedang Ditonton' });

        closeSpinModal({ restoreFocus: true });
        showToast(`Selamat menonton “${winner.title}”! Status diperbarui.`, 'success');
        await refreshWatchlist();
    } catch (error) {
        showToast(error.message || 'Gagal memperbarui status tontonan.', 'error');
        state.spin.actionBusy = false;
        if (state.spin.open) setSpinActionButtonsBusy(false);
    }
}

function deleteWinnerFromSpin() {
    if (!state.spin.winner || state.spin.actionBusy) return;

    const winner = state.spin.winner;
    openConfirm({
        title: 'Hapus dari wishlist?',
        message: `“${winner.title}” akan dihapus permanen. Kamu bisa memilih tontonan lain setelahnya.`,
        confirmLabel: 'Ya, hapus',
        action: async () => {
            deleteItem(winner.id);
            closeSpinModal({ restoreFocus: false });
            showToast(`“${winner.title}” dihapus dari wishlist.`, 'success');
            await refreshWatchlist();
        }
    });
}

function bindSpinEvents() {
    els.openSpinButton.addEventListener('click', openSpinModal);
    els.closeSpinButton.addEventListener('click', () => closeSpinModal());
    els.spinButton.addEventListener('click', triggerSpin);
    els.respinButton.addEventListener('click', triggerSpin);
    els.startWatchingButton.addEventListener('click', startWatchingFromSpin);
    els.deleteWinnerButton.addEventListener('click', deleteWinnerFromSpin);

    els.spinModal.addEventListener('click', (event) => {
        const filterButton = event.target.closest('[data-spin-filter]');
        if (!filterButton) return;

        if (state.spin.busy) return;

        const filter = filterButton.dataset.spinFilter;
        const value = filterButton.dataset.value;
        if (!filter || !['category', 'genre', 'platform', 'status'].includes(filter)) return;
        if (state.spin.filters[filter] === value) return;

        state.spin.filters[filter] = value;
        renderSpinFilters();
        resetSpinStage();

        els.spinIdle.querySelector('h3').textContent = 'Roda takdir siap diputar.';
        els.spinIdle.querySelector('p').innerHTML = 'Filter sudah diatur. Tekan <strong>PUTAR SPIN</strong> dan biarkan prioritas memilih tontonan malam ini.';
    });
}

// Main events
function openHeaderSearch() {
    els.headerSearch.classList.add('is-open');
    els.headerSearch.removeAttribute('inert');
    els.headerSearch.setAttribute('aria-hidden', 'false');
    els.searchToggle.setAttribute('aria-expanded', 'true');
    els.searchToggle.classList.add('is-active');
    syncSearchUI();

    window.requestAnimationFrame(() => {
        focusElement(els.globalSearch);
        const length = els.globalSearch.value.length;
        try {
            els.globalSearch.setSelectionRange(length, length);
        } catch {
            // Browser lama bisa menolak setSelectionRange pada input search.
        }
    });
}

function closeHeaderSearch() {
    els.headerSearch.classList.remove('is-open');
    els.headerSearch.setAttribute('inert', '');
    els.headerSearch.setAttribute('aria-hidden', 'true');
    els.searchToggle.setAttribute('aria-expanded', 'false');
    els.searchToggle.classList.toggle('is-active', Boolean(state.filters.search));
}

function toggleHeaderSearch() {
    if (els.headerSearch.classList.contains('is-open')) {
        closeHeaderSearch();
        focusElement(els.searchToggle);
    } else {
        openHeaderSearch();
    }
}

function applyGlobalSearch(value) {
    const search = String(value || '').trim();
    if (search === state.filters.search) {
        syncSearchUI();
        return;
    }

    state.filters.search = search;
    refreshWatchlist();
}

function clearAllFilters() {
    if (state.searchTimer) {
        window.clearTimeout(state.searchTimer);
        state.searchTimer = null;
    }

    state.filters = createDefaultFilters();

    els.globalSearch.value = '';
    els.genreFilter.value = '';
    els.platformFilter.value = '';
    els.sortFilter.value = 'newest';
    syncSearchUI();
    refreshWatchlist();
}

async function switchMainView(view) {
    if (!['active', 'completed'].includes(view)) return;

    if (state.view === view) {
        if (!state.loading && !state.loaded) {
            await refreshWatchlist();
        }
        return;
    }

    if (state.searchTimer) {
        window.clearTimeout(state.searchTimer);
        state.searchTimer = null;
    }

    state.view = view;
    state.filters = createDefaultFilters();
    state.items = [];
    state.library = [];
    state.loaded = false;
    state.error = null;

    els.globalSearch.value = '';
    els.genreFilter.value = '';
    els.platformFilter.value = '';
    els.sortFilter.value = 'newest';

    syncSearchUI();
    syncLibraryUI();
    renderSkeletons();
    await refreshWatchlist();
}

function bindMainEvents() {
    window.addEventListener('scroll', () => {
        els.siteHeader.classList.toggle('is-scrolled', window.scrollY > 8);
    }, { passive: true });

    els.searchToggle.addEventListener('click', toggleHeaderSearch);

    els.globalSearch.addEventListener('input', () => {
        const value = els.globalSearch.value;
        els.searchClear.hidden = !value.trim();

        if (state.searchTimer) window.clearTimeout(state.searchTimer);

        if (!value.trim()) {
            state.searchTimer = null;
            applyGlobalSearch('');
            return;
        }

        state.searchTimer = window.setTimeout(() => {
            state.searchTimer = null;
            applyGlobalSearch(els.globalSearch.value);
        }, 400);
    });

    els.globalSearch.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            if (state.searchTimer) {
                window.clearTimeout(state.searchTimer);
                state.searchTimer = null;
            }
            applyGlobalSearch(els.globalSearch.value);
            closeHeaderSearch();
            document.getElementById('library').scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            closeHeaderSearch();
            focusElement(els.searchToggle);
        }
    });

    els.searchClear.addEventListener('click', () => {
        if (state.searchTimer) {
            window.clearTimeout(state.searchTimer);
            state.searchTimer = null;
        }
        els.globalSearch.value = '';
        applyGlobalSearch('');
        focusElement(els.globalSearch);
    });

    els.addButton.addEventListener('click', () => openEditor({ mode: 'create' }));

    els.viewTabs.addEventListener('click', (event) => {
        const button = event.target.closest('[data-view]');
        if (!button) return;
        switchMainView(button.dataset.view || 'active');
    });

    els.categoryTabs.addEventListener('click', (event) => {
        const button = event.target.closest('[data-category]');
        if (!button) return;
        const category = button.dataset.category || '';
        if (category === state.filters.category) return;
        state.filters.category = category;
        refreshWatchlist();
    });

    els.statusTabs.addEventListener('click', (event) => {
        const button = event.target.closest('[data-status]');
        if (!button) return;
        const status = button.dataset.status || '';
        if (status === state.filters.status) return;
        state.filters.status = status;
        refreshWatchlist();
    });

    els.genreFilter.addEventListener('change', () => {
        state.filters.genre = els.genreFilter.value;
        refreshWatchlist();
    });

    els.platformFilter.addEventListener('change', () => {
        state.filters.platform = els.platformFilter.value;
        refreshWatchlist();
    });

    els.sortFilter.addEventListener('change', () => {
        state.filters.sort = els.sortFilter.value || 'newest';
        refreshWatchlist();
    });

    els.clearFilters.addEventListener('click', clearAllFilters);

    els.watchlistGrid.addEventListener('click', (event) => {
        const gridAction = event.target.closest('[data-grid-action]');
        if (gridAction) {
            if (gridAction.dataset.gridAction === 'add') {
                openEditor({ mode: 'create' });
            } else if (gridAction.dataset.gridAction === 'clear-filters') {
                clearAllFilters();
            } else if (gridAction.dataset.gridAction === 'view-active') {
                switchMainView('active');
            } else if (gridAction.dataset.gridAction === 'view-completed') {
                switchMainView('completed');
            } else if (gridAction.dataset.gridAction === 'retry') {
                refreshWatchlist();
            }
            return;
        }

        const actionButton = event.target.closest('[data-action]');
        if (!actionButton) return;

        const action = actionButton.dataset.action;
        const itemId = Number(actionButton.dataset.id);

        if (action === 'quick-status') {
            cycleItemStatus(itemId, actionButton);
        } else if (action === 'restore') {
            restoreItemToWishlist(itemId, actionButton);
        } else if (action === 'delete') {
            requestDeleteItem(itemId);
        } else if (action === 'detail') {
            openDetail(itemId);
        } else if (action === 'edit') {
            openEditor({ mode: 'edit', itemId });
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Tab') {
            trapFocus(event);
            return;
        }

        if (event.key !== 'Escape') return;

        if (!els.confirmModal.hidden) {
            event.preventDefault();
            closeConfirm();
        } else if (!els.detailModal.hidden) {
            event.preventDefault();
            closeDetail();
        } else if (!els.editorModal.hidden) {
            event.preventDefault();
            closeEditor();
        } else if (!els.spinModal.hidden) {
            event.preventDefault();
            closeSpinModal();
        } else if (els.headerSearch.classList.contains('is-open')) {
            closeHeaderSearch();
            focusElement(els.searchToggle);
        }
    });

    document.addEventListener('error', (event) => {
        const target = event.target;
        if (target instanceof HTMLImageElement) {
            target.classList.add('is-broken');
        }
    }, true);

    let resizeFrame = null;
    window.addEventListener('resize', () => {
        if (els.spinModal.hidden || !state.spin.winner || state.spin.busy) return;
        if (resizeFrame) window.cancelAnimationFrame(resizeFrame);

        resizeFrame = window.requestAnimationFrame(() => {
            resizeFrame = null;
            if (!state.spin.winner || state.spin.busy) return;
            els.rouletteTrack.style.transition = 'none';
            els.rouletteTrack.style.transform = rouletteTransformFor(state.spin.targetIndex);
            setCenterRouletteCard(state.spin.targetIndex, true);
        });
    });
}

// Init
function initApp() {
    bindMainEvents();
    bindEditorEvents();
    bindDetailEvents();
    bindConfirmEvents();
    bindSpinEvents();

    els.winnerPanel.setAttribute('role', 'status');
    els.winnerPanel.setAttribute('aria-live', 'polite');

    renderSkeletons();
    refreshWatchlist();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
    initApp();
}
