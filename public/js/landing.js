import {
    getCurrentSession,
    onAuthStateChange
} from './supabase-client.js';

export const THEME_STORAGE_KEY = 'watchspin_theme';

export const PRIORITY_WEIGHTS = Object.freeze({
    Tinggi: 5,
    Sedang: 3,
    Rendah: 1
});

const PRIORITY_BADGE_CLASS = Object.freeze({
    Tinggi: 'lp-poster-weight--high',
    Sedang: 'lp-poster-weight--med',
    Rendah: 'lp-poster-weight--low'
});

export const PREVIEW_SAMPLE_ITEMS = Object.freeze([
    {
        id: 'sample-interstellar',
        title: 'Interstellar',
        monogram: 'IS',
        category: 'Movie',
        platform: 'Netflix',
        priority: 'Tinggi',
        gradient: 'linear-gradient(152deg, #c85a28 0%, #2a355c 54%, #0f1322 100%)'
    },
    {
        id: 'sample-dark',
        title: 'Dark',
        monogram: 'DK',
        category: 'Series',
        platform: 'Netflix',
        priority: 'Tinggi',
        gradient: 'linear-gradient(152deg, #1f6b5c 0%, #172b36 56%, #0d1218 100%)'
    },
    {
        id: 'sample-inception',
        title: 'Inception',
        monogram: 'IN',
        category: 'Movie',
        platform: 'Prime Video',
        priority: 'Sedang',
        gradient: 'linear-gradient(152deg, #9e2f35 0%, #2b293b 56%, #101119 100%)'
    },
    {
        id: 'sample-stranger-things',
        title: 'Stranger Things',
        monogram: 'ST',
        category: 'Series',
        platform: 'Netflix',
        priority: 'Sedang',
        gradient: 'linear-gradient(152deg, #b8334a 0%, #381e3c 55%, #110d18 100%)'
    },
    {
        id: 'sample-spiderverse',
        title: 'Spider-Man: Across the Spider-Verse',
        monogram: 'SM',
        category: 'Movie',
        platform: 'Disney+',
        priority: 'Rendah',
        gradient: 'linear-gradient(152deg, #8b329c 0%, #283673 56%, #0e1326 100%)'
    },
    {
        id: 'sample-budapest',
        title: 'The Grand Budapest Hotel',
        monogram: 'GB',
        category: 'Movie',
        platform: 'Disney+',
        priority: 'Rendah',
        gradient: 'linear-gradient(152deg, #ad4c6e 0%, #4b2b4f 56%, #17111d 100%)'
    }
]);

const TRACK_CARD_COUNT = 15;
const TARGET_CARD_INDEX = 10;
const INITIAL_CENTER_INDEX = 2;

const state = {
    theme: 'light',
    hasAuthenticatedSession: false,
    spin: {
        spinning: false,
        hasSpun: false,
        activeIndex: INITIAL_CENTER_INDEX,
        cards: [],
        winner: null,
        rafId: null
    }
};

function byId(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

function escapeHTML(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/* ==========================================================================
   1. Theme Synchronization (Light / Dark via watchspin_theme)
   ========================================================================== */

export function resolveInitialTheme() {
    try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'dark' || stored === 'light') {
            return stored;
        }
    } catch {
        // Ignore storage read restrictions
    }

    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') {
        return attr;
    }

    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
    }

    return 'light';
}

export function applyTheme(theme, { persist = false } = {}) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    const isDark = normalized === 'dark';
    state.theme = normalized;

    document.documentElement.setAttribute('data-theme', normalized);
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = normalized;

    const themeToggle = byId('themeToggle');
    const themeToggleLabel = byId('themeToggleLabel');

    if (themeToggle) {
        themeToggle.setAttribute('aria-pressed', String(isDark));
        themeToggle.setAttribute(
            'aria-label',
            isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'
        );
    }

    if (themeToggleLabel) {
        themeToggleLabel.textContent = isDark ? 'Mode Terang' : 'Mode Gelap';
    }

    if (persist) {
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
        } catch {
            // Ignore storage write restrictions
        }
    }

    return normalized;
}

function toggleTheme() {
    const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme, { persist: true });
}

/* ==========================================================================
   2. Non-Blocking Session Detection & Dynamic CTA Updates
   ========================================================================== */

export function deriveUserProfile(user) {
    if (!user || typeof user !== 'object') {
        return null;
    }

    const email = String(user.email || '').trim();
    const meta = user.user_metadata && typeof user.user_metadata === 'object'
        ? user.user_metadata
        : {};
    const rawName = String(meta.full_name || meta.name || meta.preferred_username || '').trim();
    const emailPrefix = email ? email.split('@')[0] : '';
    const displayName = rawName || emailPrefix || 'Pengguna';

    const candidateAvatar = String(meta.avatar_url || meta.picture || '').trim();
    const avatarUrl = /^https?:\/\//i.test(candidateAvatar) ? candidateAvatar : '';

    const words = displayName
        .replace(/[^a-zA-Z0-9\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    let initials = 'U';
    if (words.length >= 2) {
        initials = `${words[0][0]}${words[1][0]}`.toUpperCase();
    } else if (words.length === 1 && words[0].length > 0) {
        initials = words[0].slice(0, 1).toUpperCase();
    } else if (emailPrefix) {
        initials = emailPrefix.slice(0, 1).toUpperCase();
    }

    return {
        email,
        displayName,
        initials,
        avatarUrl
    };
}

export function updateAuthUI(session) {
    const user = session?.user || null;
    const profile = deriveUserProfile(user);
    const isAuthenticated = Boolean(profile);
    state.hasAuthenticatedSession = isAuthenticated;

    const navGuestActions = byId('navGuestActions');
    const navAuthActions = byId('navAuthActions');
    const navUserChip = byId('navUserChip');
    const navUserInitials = byId('navUserInitials');
    const navUserAvatarImg = byId('navUserAvatarImg');
    const navUserName = byId('navUserName');

    const heroPrimaryCta = byId('heroPrimaryCta');
    const heroPrimaryCtaText = byId('heroPrimaryCtaText');
    const heroUserBanner = byId('heroUserBanner');
    const heroUserBannerText = byId('heroUserBannerText');

    const cloudCardCta = byId('cloudCardCta');
    const cloudCardCtaText = byId('cloudCardCtaText');

    const closingPrimaryCta = byId('closingPrimaryCta');
    const closingPrimaryCtaText = byId('closingPrimaryCtaText');

    const footerRegisterLink = byId('footerRegisterLink');

    if (isAuthenticated) {
        if (navGuestActions) navGuestActions.hidden = true;
        if (navAuthActions) navAuthActions.hidden = false;

        if (navUserInitials) {
            navUserInitials.textContent = profile.initials;
        }
        if (navUserName) {
            navUserName.textContent = profile.displayName;
        }
        if (navUserChip) {
            const labelDetail = profile.email
                ? `${profile.displayName} (${profile.email})`
                : profile.displayName;
            navUserChip.title = `Sesi aktif: ${labelDetail}`;
            navUserChip.setAttribute('aria-label', `Buka aplikasi sebagai ${labelDetail}`);
        }
        if (navUserAvatarImg) {
            if (profile.avatarUrl) {
                navUserAvatarImg.src = profile.avatarUrl;
                navUserAvatarImg.hidden = false;
                navUserAvatarImg.onerror = () => {
                    navUserAvatarImg.hidden = true;
                };
            } else {
                navUserAvatarImg.hidden = true;
                navUserAvatarImg.removeAttribute('src');
            }
        }

        if (heroPrimaryCta) heroPrimaryCta.setAttribute('href', '/app');
        if (heroPrimaryCtaText) heroPrimaryCtaText.textContent = 'Buka WatchSpin Saya';

        if (heroUserBanner && heroUserBannerText) {
            const summary = profile.email && profile.email !== profile.displayName
                ? `Masuk sebagai ${profile.displayName} (${profile.email})`
                : `Masuk sebagai ${profile.displayName}`;
            heroUserBannerText.textContent = summary;
            heroUserBanner.hidden = false;
        }

        if (cloudCardCta) cloudCardCta.setAttribute('href', '/app');
        if (cloudCardCtaText) cloudCardCtaText.textContent = 'Buka Koleksi Cloud';

        if (closingPrimaryCta) closingPrimaryCta.setAttribute('href', '/app');
        if (closingPrimaryCtaText) closingPrimaryCtaText.textContent = 'Buka WatchSpin Saya';

        if (footerRegisterLink) {
            footerRegisterLink.setAttribute('href', '/app');
            footerRegisterLink.textContent = 'Buka Aplikasi';
        }
        return;
    }

    // Default Guest State
    if (navGuestActions) navGuestActions.hidden = false;
    if (navAuthActions) navAuthActions.hidden = true;

    if (heroPrimaryCta) heroPrimaryCta.setAttribute('href', '/login?tab=register');
    if (heroPrimaryCtaText) heroPrimaryCtaText.textContent = 'Masuk / Daftar Gratis';
    if (heroUserBanner) heroUserBanner.hidden = true;

    if (cloudCardCta) cloudCardCta.setAttribute('href', '/login?tab=register');
    if (cloudCardCtaText) cloudCardCtaText.textContent = 'Buat Akun Gratis';

    if (closingPrimaryCta) closingPrimaryCta.setAttribute('href', '/login?tab=register');
    if (closingPrimaryCtaText) closingPrimaryCtaText.textContent = 'Daftar Gratis Sekarang';

    if (footerRegisterLink) {
        footerRegisterLink.setAttribute('href', '/login?tab=register');
        footerRegisterLink.textContent = 'Daftar Gratis';
    }
}

async function detectAuthSessionNonBlocking() {
    try {
        const session = await getCurrentSession();
        updateAuthUI(session);
    } catch {
        updateAuthUI(null);
    }

    try {
        await onAuthStateChange((_event, session) => {
            updateAuthUI(session);
        });
    } catch {
        // Ignore auth listener errors when offline or unconfigured
    }
}

/* ==========================================================================
   3. Interactive Weighted Card Roulette Preview Engine
   ========================================================================== */

export function getItemWeight(item) {
    return PRIORITY_WEIGHTS[item?.priority] || 1;
}

export function pickWeightedItem(items = PREVIEW_SAMPLE_ITEMS, randomFn = Math.random) {
    if (!Array.isArray(items) || items.length === 0) {
        return null;
    }

    const totalWeight = items.reduce((sum, item) => sum + getItemWeight(item), 0);
    let threshold = randomFn() * totalWeight;

    for (const item of items) {
        threshold -= getItemWeight(item);
        if (threshold <= 0) {
            return item;
        }
    }

    return items[items.length - 1];
}

export function buildRouletteSequence(winner, pool = PREVIEW_SAMPLE_ITEMS) {
    const sequence = new Array(TRACK_CARD_COUNT);
    sequence[TARGET_CARD_INDEX] = winner;

    // Fill preceding and following slots without immediate back-to-back duplicates
    for (let i = TARGET_CARD_INDEX - 1; i >= 0; i -= 1) {
        const nextItem = sequence[i + 1];
        const candidates = pool.filter((item) => item.id !== nextItem?.id);
        sequence[i] = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    }

    for (let i = TARGET_CARD_INDEX + 1; i < TRACK_CARD_COUNT; i += 1) {
        const prevItem = sequence[i - 1];
        const candidates = pool.filter((item) => item.id !== prevItem?.id);
        sequence[i] = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    }

    return sequence;
}

function createInitialSequence() {
    // Deterministic 6-card showcase strip repeated cleanly for initial stage look
    return Array.from({ length: TRACK_CARD_COUNT }, (_, idx) => (
        PREVIEW_SAMPLE_ITEMS[idx % PREVIEW_SAMPLE_ITEMS.length]
    ));
}

function renderTrackCards(cards) {
    const track = byId('previewRouletteTrack');
    if (!track) return;

    state.spin.cards = cards;
    track.innerHTML = cards.map((item, index) => {
        const weight = getItemWeight(item);
        const weightBadgeClass = PRIORITY_BADGE_CLASS[item.priority] || PRIORITY_BADGE_CLASS.Rendah;
        return `
            <article class="lp-poster-card" data-card-index="${index}" data-item-id="${escapeHTML(item.id)}" style="--poster-gradient: ${escapeHTML(item.gradient)}">
                <div class="lp-poster-top">
                    <span class="lp-poster-cat">${escapeHTML(item.category)}</span>
                    <span class="lp-poster-weight ${weightBadgeClass}">${escapeHTML(item.priority)} &times;${weight}</span>
                </div>
                <span class="lp-poster-monogram" aria-hidden="true">${escapeHTML(item.monogram)}</span>
                <div class="lp-poster-bottom">
                    <span class="lp-poster-platform">${escapeHTML(item.platform)}</span>
                    <h3 class="lp-poster-title">${escapeHTML(item.title)}</h3>
                </div>
            </article>
        `;
    }).join('');
}

function markActiveCard(targetIndex, { isWinner = false } = {}) {
    const track = byId('previewRouletteTrack');
    if (!track) return;

    const cardEls = track.querySelectorAll('.lp-poster-card');
    cardEls.forEach((cardEl, idx) => {
        const active = idx === targetIndex;
        cardEl.classList.toggle('is-center', active);
        cardEl.classList.toggle('is-winner', Boolean(isWinner && active));
    });
}

function computeCenterTransform(index) {
    const track = byId('previewRouletteTrack');
    if (!track) return 'translate3d(0px, -50%, 0)';

    const cards = track.querySelectorAll('.lp-poster-card');
    const targetCard = cards[index];
    if (!targetCard) return 'translate3d(0px, -50%, 0)';

    const cardCenterOffset = targetCard.offsetLeft + (targetCard.offsetWidth / 2);
    return `translate3d(${-cardCenterOffset}px, -50%, 0)`;
}

function snapTrackToIndex(index, { isWinner = false } = {}) {
    const track = byId('previewRouletteTrack');
    if (!track) return;

    state.spin.activeIndex = index;
    track.style.transition = 'none';
    track.style.transform = computeCenterTransform(index);
    markActiveCard(index, { isWinner });
}

function syncVisualCenterDuringSpin() {
    const stage = byId('previewRouletteStage');
    const track = byId('previewRouletteTrack');
    if (!stage || !track) return;

    const cards = track.querySelectorAll('.lp-poster-card');
    if (!cards.length) return;

    const stageRect = stage.getBoundingClientRect();
    const stageMidX = stageRect.left + (stageRect.width / 2);

    let closestIdx = 0;
    let closestDist = Infinity;

    cards.forEach((card, idx) => {
        const rect = card.getBoundingClientRect();
        const cardMidX = rect.left + (rect.width / 2);
        const dist = Math.abs(cardMidX - stageMidX);
        if (dist < closestDist) {
            closestDist = dist;
            closestIdx = idx;
        }
    });

    markActiveCard(closestIdx, { isWinner: false });
}

function updateWinnerStrip(winner) {
    const idleBox = byId('previewWinnerIdle');
    const resultBox = byId('previewWinnerResult');
    const titleEl = byId('previewWinnerTitle');
    const metaEl = byId('previewWinnerMeta');
    const weightEl = byId('previewWinnerWeight');

    if (!winner || !resultBox) return;

    const weight = getItemWeight(winner);
    if (titleEl) titleEl.textContent = winner.title;
    if (metaEl) metaEl.textContent = `${winner.category} \u2022 ${winner.platform}`;
    if (weightEl) {
        weightEl.textContent = `${winner.priority} \u00d7${weight}`;
        weightEl.setAttribute('data-priority', winner.priority);
    }

    if (idleBox) idleBox.hidden = true;
    resultBox.hidden = false;
}

function waitMs(ms) {
    return new Promise((resolve) => {
        window.setTimeout(resolve, ms);
    });
}

async function runPreviewSpin() {
    if (state.spin.spinning) return;

    const stage = byId('previewRouletteStage');
    const track = byId('previewRouletteTrack');
    const spinBtn = byId('previewSpinBtn');
    const spinBtnLabel = byId('previewSpinBtnLabel');

    if (!stage || !track || !spinBtn) return;

    state.spin.spinning = true;
    spinBtn.disabled = true;
    spinBtn.classList.add('is-spinning');
    stage.setAttribute('aria-busy', 'true');
    if (spinBtnLabel) {
        spinBtnLabel.textContent = 'Memutar Preview...';
    }

    const winner = pickWeightedItem(PREVIEW_SAMPLE_ITEMS);
    const sequence = buildRouletteSequence(winner, PREVIEW_SAMPLE_ITEMS);
    state.spin.winner = winner;

    renderTrackCards(sequence);
    snapTrackToIndex(0, { isWinner: false });

    // Force browser layout & two animation frames so initial position paints cleanly
    void track.offsetWidth;
    await new Promise((resolve) => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
    });

    const prefersReducedMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
    const durationMs = prefersReducedMotion ? 260 : 2100;

    track.style.transition = `transform ${durationMs}ms cubic-bezier(0.08, 0.82, 0.16, 1)`;
    track.style.transform = computeCenterTransform(TARGET_CARD_INDEX);

    const startTime = performance.now();
    const tick = (now) => {
        if (!state.spin.spinning) return;
        syncVisualCenterDuringSpin();
        if (now - startTime < durationMs) {
            state.spin.rafId = window.requestAnimationFrame(tick);
        }
    };
    state.spin.rafId = window.requestAnimationFrame(tick);

    await waitMs(durationMs + 60);

    if (state.spin.rafId) {
        window.cancelAnimationFrame(state.spin.rafId);
        state.spin.rafId = null;
    }

    state.spin.activeIndex = TARGET_CARD_INDEX;
    state.spin.hasSpun = true;
    state.spin.spinning = false;

    // Ensure final card alignment is exact even if viewport resized mid-spin
    snapTrackToIndex(TARGET_CARD_INDEX, { isWinner: true });
    updateWinnerStrip(winner);

    stage.setAttribute('aria-busy', 'false');
    spinBtn.classList.remove('is-spinning');
    spinBtn.disabled = false;
    if (spinBtnLabel) {
        spinBtnLabel.textContent = 'Putar Ulang Preview';
    }
}

function initPreviewRoulette() {
    const initialCards = createInitialSequence();
    renderTrackCards(initialCards);
    snapTrackToIndex(INITIAL_CENTER_INDEX, { isWinner: false });

    const spinBtn = byId('previewSpinBtn');
    if (spinBtn) {
        spinBtn.addEventListener('click', () => {
            runPreviewSpin();
        });
    }

    const realignActiveCard = () => {
        if (state.spin.spinning) return;
        snapTrackToIndex(state.spin.activeIndex, {
            isWinner: state.spin.hasSpun
        });
    };

    window.addEventListener('resize', realignActiveCard, { passive: true });

    const stage = byId('previewRouletteStage');
    if (stage && typeof window.ResizeObserver === 'function') {
        const observer = new window.ResizeObserver(() => {
            realignActiveCard();
        });
        observer.observe(stage);
    }
}

function initHeaderScrollState() {
    const header = byId('siteHeader');
    if (!header) return;

    const syncScroll = () => {
        header.classList.toggle('is-scrolled', window.scrollY > 8);
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
}

function initLandingPage() {
    applyTheme(resolveInitialTheme(), { persist: false });

    const themeToggle = byId('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }

    window.addEventListener('storage', (event) => {
        if (event.key === THEME_STORAGE_KEY && (event.newValue === 'dark' || event.newValue === 'light')) {
            applyTheme(event.newValue, { persist: false });
        }
    });

    initHeaderScrollState();
    initPreviewRoulette();
    detectAuthSessionNonBlocking();
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initLandingPage, { once: true });
    } else {
        initLandingPage();
    }
}
