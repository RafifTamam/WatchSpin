import {
    getCurrentSession,
    getSupabaseClient,
    onAuthStateChange
} from './supabase-client.js';

export const THEME_STORAGE_KEY = 'watchspin_theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NOTICE_ICONS = {
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/></svg>',
    success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.2 12.2 2.5 2.6L16.2 9.3"/></svg>',
    warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.1"/></svg>',
    error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.1"/></svg>'
};

const state = {
    activeTab: 'login',
    theme: 'light',
    busy: false,
    signingUp: false,
    redirecting: false,
    cloudAvailable: true,
    clientResolved: false,
    client: null,
    noticePersistent: false
};

function byId(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

const els = {
    themeToggle: byId('themeToggle'),
    themeToggleLabel: byId('themeToggleLabel'),
    authTabs: byId('authTabs'),
    tabLogin: byId('tabLogin'),
    tabRegister: byId('tabRegister'),
    panelLogin: byId('panelLogin'),
    panelRegister: byId('panelRegister'),
    cloudNotice: byId('cloudNotice'),
    cloudNoticeText: byId('cloudNoticeText'),
    authNotice: byId('authNotice'),
    authNoticeIcon: byId('authNoticeIcon'),
    authNoticeText: byId('authNoticeText'),
    loginForm: byId('loginForm'),
    loginEmail: byId('loginEmail'),
    loginPassword: byId('loginPassword'),
    loginSubmitBtn: byId('loginSubmitBtn'),
    registerForm: byId('registerForm'),
    registerName: byId('registerName'),
    registerEmail: byId('registerEmail'),
    registerPassword: byId('registerPassword'),
    registerConfirmPassword: byId('registerConfirmPassword'),
    registerSubmitBtn: byId('registerSubmitBtn'),
    googleAuthBtn: byId('googleAuthBtn'),
    demoAccessLink: byId('demoAccessLink'),
    toastRegion: byId('toastRegion')
};

/* ==========================================================================
   Theme Management (Light / Dark) — synced via 'watchspin_theme' & data-theme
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

    const attrTheme = document.documentElement.getAttribute('data-theme');
    if (attrTheme === 'dark' || attrTheme === 'light') {
        return attrTheme;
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

    if (els.themeToggle) {
        els.themeToggle.setAttribute('aria-pressed', String(isDark));
        els.themeToggle.setAttribute(
            'aria-label',
            isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'
        );
    }

    if (els.themeToggleLabel) {
        els.themeToggleLabel.textContent = isDark ? 'Mode Terang' : 'Mode Gelap';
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
   Error Translation (Supabase Auth -> Ramah Bahasa Indonesia)
   ========================================================================== */

export function translateAuthError(error, fallbackMessage = 'Terjadi kendala saat memproses permintaan akun. Silakan coba lagi.') {
    if (!error) {
        return fallbackMessage;
    }

    const code = String(error.code || error.error_code || error.error || '').toLowerCase();
    const status = Number(error.status || error.statusCode || 0);
    const rawMessage = String(
        error.message || error.error_description || error.msg || error
    ).trim();
    const lower = rawMessage.toLowerCase();

    if (
        code === 'invalid_credentials' ||
        lower.includes('invalid login credentials') ||
        lower.includes('invalid email or password')
    ) {
        return 'Email atau kata sandi salah.';
    }

    if (
        code === 'email_not_confirmed' ||
        lower.includes('email not confirmed')
    ) {
        return 'Email belum diverifikasi. Silakan cek kotak masuk Anda.';
    }

    if (
        code === 'user_already_exists' ||
        code === 'email_exists' ||
        lower.includes('user already registered') ||
        lower.includes('already registered') ||
        lower.includes('already been registered')
    ) {
        return 'Email ini sudah terdaftar. Silakan masuk.';
    }

    if (
        code === 'weak_password' ||
        lower.includes('password should be at least 6 characters') ||
        lower.includes('at least 6 characters') ||
        lower.includes('password is too short')
    ) {
        return 'Kata sandi minimal 6 karakter.';
    }

    if (
        status === 429 ||
        code.includes('rate_limit') ||
        code === 'over_email_send_rate_limit' ||
        code === 'over_request_rate_limit' ||
        lower.includes('rate limit') ||
        lower.includes('too many requests') ||
        lower.includes('for security purposes')
    ) {
        return 'Terlalu banyak percobaan dalam waktu singkat. Silakan tunggu sebentar lalu coba lagi.';
    }

    if (
        code === 'validation_failed' ||
        code === 'email_address_invalid' ||
        lower.includes('unable to validate email address') ||
        lower.includes('invalid format') ||
        lower.includes('invalid email')
    ) {
        return 'Format alamat email tidak valid. Periksa kembali penulisan email Anda.';
    }

    if (
        code === 'signup_disabled' ||
        code === 'email_provider_disabled' ||
        lower.includes('signups not allowed') ||
        lower.includes('email logins are disabled')
    ) {
        return 'Pendaftaran atau masuk dengan email sedang tidak tersedia sementara.';
    }

    if (
        code === 'provider_disabled' ||
        lower.includes('provider is not enabled') ||
        lower.includes('unsupported provider')
    ) {
        return 'Masuk dengan Google sedang tidak tersedia. Silakan masuk dengan email atau coba Mode Demo.';
    }

    if (
        code === 'access_denied' ||
        code === 'user_cancelled' ||
        lower.includes('access_denied') ||
        lower.includes('access denied')
    ) {
        return 'Proses masuk dengan Google dibatalkan atau akses ditolak. Silakan coba lagi.';
    }

    if (
        code === 'bad_oauth_state' ||
        code === 'flow_state_not_found' ||
        code === 'flow_state_expired' ||
        lower.includes('flow state') ||
        lower.includes('expired')
    ) {
        return 'Batas waktu masuk telah berakhir. Silakan ulangi proses masuk.';
    }

    if (
        lower.includes('failed to fetch') ||
        lower.includes('networkerror') ||
        lower.includes('network request failed') ||
        lower.includes('load failed') ||
        lower.includes('offline') ||
        lower.includes('timeout') ||
        lower.includes('jaringan')
    ) {
        return 'Koneksi jaringan bermasalah. Periksa koneksi internet Anda lalu coba lagi.';
    }

    return fallbackMessage;
}

/* ==========================================================================
   UI Feedback, Tabs, Validation & Loading Helpers
   ========================================================================== */

function showNotice(message, type = 'info', { persistent = false } = {}) {
    if (!els.authNotice || !els.authNoticeText) return;

    const normalizedType = ['info', 'success', 'warning', 'error'].includes(type) ? type : 'info';
    state.noticePersistent = Boolean(persistent);

    els.authNotice.className = `auth-notice auth-notice--${normalizedType}`;
    els.authNotice.setAttribute('role', normalizedType === 'error' ? 'alert' : 'status');

    if (els.authNoticeIcon) {
        els.authNoticeIcon.innerHTML = NOTICE_ICONS[normalizedType] || NOTICE_ICONS.info;
    }

    els.authNoticeText.textContent = message;
    els.authNotice.hidden = false;
}

function hideNotice() {
    if (!els.authNotice) return;
    els.authNotice.hidden = true;
    els.authNoticeText.textContent = '';
    state.noticePersistent = false;
}

function showToast(message, type = 'success') {
    if (!els.toastRegion || !message) return;

    const toast = document.createElement('div');
    toast.className = `toast${type === 'error' ? ' toast--error' : type === 'info' ? ' toast--info' : ''}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.innerHTML = NOTICE_ICONS[type === 'error' ? 'error' : type === 'info' ? 'info' : 'success'];

    const span = document.createElement('span');
    span.className = 'toast-message';
    span.textContent = message;
    toast.appendChild(span);

    els.toastRegion.appendChild(toast);
    window.setTimeout(() => {
        toast.classList.add('is-leaving');
        window.setTimeout(() => toast.remove(), 240);
    }, 3400);
}

function clearFieldErrors() {
    document.querySelectorAll('.auth-field.has-error').forEach((wrapper) => {
        wrapper.classList.remove('has-error');
    });
    document.querySelectorAll('.auth-field input[aria-invalid="true"]').forEach((input) => {
        input.removeAttribute('aria-invalid');
    });
}

function flagFieldError(input, message) {
    if (input) {
        const wrapper = input.closest('.auth-field');
        if (wrapper) wrapper.classList.add('has-error');
        input.setAttribute('aria-invalid', 'true');
        try {
            input.focus({ preventScroll: true });
        } catch {
            input.focus();
        }
    }
    showNotice(message, 'error', { persistent: false });
}

function isValidEmail(value) {
    return EMAIL_PATTERN.test(String(value || '').trim());
}

function setCloudControlsEnabled(enabled) {
    state.cloudAvailable = Boolean(enabled);

    if (els.cloudNotice) {
        els.cloudNotice.hidden = Boolean(enabled);
    }

    const disableBtn = !enabled || state.busy;
    if (els.loginSubmitBtn) els.loginSubmitBtn.disabled = disableBtn;
    if (els.registerSubmitBtn) els.registerSubmitBtn.disabled = disableBtn;
    if (els.googleAuthBtn) els.googleAuthBtn.disabled = disableBtn;
}

function setBusyState(isBusy, source = null) {
    state.busy = Boolean(isBusy);

    const disableCloudBtns = state.busy || !state.cloudAvailable;

    if (els.loginSubmitBtn) {
        els.loginSubmitBtn.disabled = disableCloudBtns;
        els.loginSubmitBtn.classList.toggle('is-loading', state.busy && source === 'login');
        const label = els.loginSubmitBtn.querySelector('.auth-submit-label');
        if (label) {
            label.textContent = state.busy && source === 'login'
                ? 'Memproses...'
                : 'Masuk ke WatchSpin';
        }
    }

    if (els.registerSubmitBtn) {
        els.registerSubmitBtn.disabled = disableCloudBtns;
        els.registerSubmitBtn.classList.toggle('is-loading', state.busy && source === 'register');
        const label = els.registerSubmitBtn.querySelector('.auth-submit-label');
        if (label) {
            label.textContent = state.busy && source === 'register'
                ? 'Membuat akun...'
                : 'Buat Akun';
        }
    }

    if (els.googleAuthBtn) {
        els.googleAuthBtn.disabled = disableCloudBtns;
        els.googleAuthBtn.classList.toggle('is-loading', state.busy && source === 'google');
        const label = els.googleAuthBtn.querySelector('.auth-google-label');
        if (label) {
            label.textContent = state.busy && source === 'google'
                ? 'Menghubungkan ke Google...'
                : 'Lanjutkan dengan Google';
        }
    }

    if (els.tabLogin) els.tabLogin.disabled = state.busy;
    if (els.tabRegister) els.tabRegister.disabled = state.busy;

    [
        els.loginEmail,
        els.loginPassword,
        els.registerName,
        els.registerEmail,
        els.registerPassword,
        els.registerConfirmPassword
    ].forEach((input) => {
        if (input) input.disabled = state.busy;
    });
}

function setActiveTab(tabName, { focusTab = false, clearTransientNotice = true } = {}) {
    const nextTab = tabName === 'register' ? 'register' : 'login';
    state.activeTab = nextTab;

    const isLogin = nextTab === 'login';

    if (els.tabLogin) {
        els.tabLogin.classList.toggle('is-active', isLogin);
        els.tabLogin.setAttribute('aria-selected', String(isLogin));
        els.tabLogin.setAttribute('tabindex', isLogin ? '0' : '-1');
    }

    if (els.tabRegister) {
        els.tabRegister.classList.toggle('is-active', !isLogin);
        els.tabRegister.setAttribute('aria-selected', String(!isLogin));
        els.tabRegister.setAttribute('tabindex', !isLogin ? '0' : '-1');
    }

    if (els.panelLogin) els.panelLogin.hidden = !isLogin;
    if (els.panelRegister) els.panelRegister.hidden = isLogin;

    clearFieldErrors();
    if (clearTransientNotice && !state.noticePersistent) {
        hideNotice();
    }

    if (focusTab) {
        const targetBtn = isLogin ? els.tabLogin : els.tabRegister;
        if (targetBtn) targetBtn.focus();
    }
}

function handlePasswordToggleClick(button) {
    const targetId = button.dataset.togglePassword;
    const input = targetId ? document.getElementById(targetId) : null;
    if (!input) return;

    const shouldReveal = input.type === 'password';
    input.type = shouldReveal ? 'text' : 'password';

    button.classList.toggle('is-revealed', shouldReveal);
    button.setAttribute('aria-pressed', String(shouldReveal));
    button.setAttribute(
        'aria-label',
        shouldReveal ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
    );
}

function redirectToApp() {
    if (state.redirecting) return;
    state.redirecting = true;
    window.location.replace('/app');
}

/* ==========================================================================
   URL Parameters Inspection (?logged_out=1, ?tab=register, OAuth Errors)
   ========================================================================== */

function decodeUrlMessage(rawValue) {
    if (!rawValue) return '';
    try {
        return decodeURIComponent(String(rawValue).replace(/\+/g, ' ')).trim();
    } catch {
        return String(rawValue).replace(/\+/g, ' ').trim();
    }
}

function applyInitialUrlParams() {
    const queryParams = new URLSearchParams(window.location.search || '');
    const rawHash = window.location.hash ? window.location.hash.replace(/^#/, '') : '';
    const hashParams = new URLSearchParams(rawHash);

    const tabParam = (
        queryParams.get('tab') ||
        queryParams.get('mode') ||
        hashParams.get('tab') ||
        ''
    ).trim().toLowerCase();

    if (tabParam === 'register' || tabParam === 'daftar' || tabParam === 'signup') {
        setActiveTab('register', { clearTransientNotice: false });
    } else {
        setActiveTab('login', { clearTransientNotice: false });
    }

    const oauthError = queryParams.get('error') || hashParams.get('error') || '';
    const oauthErrorCode = queryParams.get('error_code') || hashParams.get('error_code') || '';
    const oauthErrorDesc = decodeUrlMessage(
        queryParams.get('error_description') || hashParams.get('error_description') || ''
    );

    if (oauthError || oauthErrorCode || oauthErrorDesc) {
        const message = translateAuthError(
            {
                code: oauthErrorCode || oauthError,
                message: oauthErrorDesc || oauthError
            },
            'Proses masuk dibatalkan atau belum berhasil. Silakan coba masuk kembali.'
        );
        showNotice(message, 'error', { persistent: true });
        return;
    }

    if (queryParams.get('logged_out') === '1') {
        showNotice('Anda telah keluar dari akun.', 'info', { persistent: true });
    }
}

/* ==========================================================================
   Supabase Auth Handlers (Email Sign-In, Email Sign-Up, Google OAuth)
   ========================================================================== */

async function ensureSupabaseClient() {
    if (state.clientResolved) {
        return state.client;
    }

    const client = await getSupabaseClient();
    state.client = client;
    state.clientResolved = true;

    if (!client) {
        setCloudControlsEnabled(false);
        return null;
    }

    setCloudControlsEnabled(true);
    return client;
}

async function handleLoginSubmit(event) {
    event.preventDefault();
    if (state.busy) return;

    clearFieldErrors();

    const email = String(els.loginEmail?.value || '').trim();
    const password = String(els.loginPassword?.value || '');

    if (!email) {
        flagFieldError(els.loginEmail, 'Alamat email wajib diisi.');
        return;
    }

    if (!isValidEmail(email)) {
        flagFieldError(els.loginEmail, 'Masukkan alamat email yang valid (contoh: nama@email.com).');
        return;
    }

    if (!password) {
        flagFieldError(els.loginPassword, 'Kata sandi wajib diisi.');
        return;
    }

    setBusyState(true, 'login');

    try {
        const client = await ensureSupabaseClient();
        if (!client) {
            setBusyState(false);
            return;
        }

        const { data, error } = await client.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            setBusyState(false);
            showNotice(
                translateAuthError(error, 'Gagal masuk ke akun. Periksa kembali email dan kata sandi Anda.'),
                'error'
            );
            return;
        }

        if (data?.session || data?.user) {
            redirectToApp();
            return;
        }

        setBusyState(false);
        showNotice('Belum dapat masuk ke akun saat ini. Silakan coba lagi.', 'error');
    } catch (error) {
        setBusyState(false);
        showNotice(
            translateAuthError(error, 'Terjadi kendala saat menghubungkan ke layanan akun.'),
            'error'
        );
    }
}

async function handleRegisterSubmit(event) {
    event.preventDefault();
    if (state.busy) return;

    clearFieldErrors();

    const fullName = String(els.registerName?.value || '').trim();
    const email = String(els.registerEmail?.value || '').trim();
    const password = String(els.registerPassword?.value || '');
    const confirmPassword = String(els.registerConfirmPassword?.value || '');

    if (!email) {
        flagFieldError(els.registerEmail, 'Alamat email wajib diisi.');
        return;
    }

    if (!isValidEmail(email)) {
        flagFieldError(els.registerEmail, 'Masukkan alamat email yang valid (contoh: nama@email.com).');
        return;
    }

    if (!password) {
        flagFieldError(els.registerPassword, 'Kata sandi wajib diisi.');
        return;
    }

    if (password.length < 6) {
        flagFieldError(els.registerPassword, 'Kata sandi minimal 6 karakter.');
        return;
    }

    if (!confirmPassword) {
        flagFieldError(els.registerConfirmPassword, 'Konfirmasi kata sandi wajib diisi.');
        return;
    }

    if (password !== confirmPassword) {
        flagFieldError(
            els.registerConfirmPassword,
            'Konfirmasi kata sandi tidak cocok. Pastikan kedua kata sandi sama.'
        );
        return;
    }

    setBusyState(true, 'register');
    state.signingUp = true;

    try {
        const client = await ensureSupabaseClient();
        if (!client) {
            state.signingUp = false;
            setBusyState(false);
            return;
        }

        const { data, error } = await client.auth.signUp({
            email,
            password,
            options: {
                data: fullName ? { full_name: fullName } : undefined,
                emailRedirectTo: `${window.location.origin}/app`
            }
        });

        if (error) {
            state.signingUp = false;
            setBusyState(false);
            showNotice(
                translateAuthError(error, 'Gagal membuat akun baru. Silakan coba lagi.'),
                'error'
            );
            return;
        }

        if (
            data?.user &&
            Array.isArray(data.user.identities) &&
            data.user.identities.length === 0
        ) {
            state.signingUp = false;
            setBusyState(false);
            showNotice('Email ini sudah terdaftar. Silakan masuk.', 'error');
            return;
        }

        if (data?.session) {
            showNotice('Akun berhasil dibuat! Mengalihkan ke WatchSpin...', 'success', { persistent: true });
            showToast('Akun berhasil dibuat! Mengalihkan...', 'success');
            window.setTimeout(() => {
                redirectToApp();
            }, 350);
            return;
        }

        state.signingUp = false;
        setBusyState(false);
        if (els.registerPassword) els.registerPassword.value = '';
        if (els.registerConfirmPassword) els.registerConfirmPassword.value = '';

        showNotice(
            'Pendaftaran berhasil! Silakan periksa kotak masuk email Anda (atau folder Spam) untuk melakukan verifikasi, lalu masuk kembali.',
            'success',
            { persistent: true }
        );
    } catch (error) {
        state.signingUp = false;
        setBusyState(false);
        showNotice(
            translateAuthError(error, 'Terjadi kendala saat mendaftarkan akun baru.'),
            'error'
        );
    }
}

async function handleGoogleSignIn() {
    if (state.busy) return;

    clearFieldErrors();
    setBusyState(true, 'google');

    try {
        const client = await ensureSupabaseClient();
        if (!client) {
            setBusyState(false);
            return;
        }

        const { error } = await client.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/app`
            }
        });

        if (error) {
            setBusyState(false);
            showNotice(
                translateAuthError(error, 'Gagal menghubungkan ke akun Google. Silakan coba lagi.'),
                'error'
            );
        }
    } catch (error) {
        setBusyState(false);
        showNotice(
            translateAuthError(error, 'Terjadi kendala saat menghubungkan ke Google.'),
            'error'
        );
    }
}

/* ==========================================================================
   Event Listeners & Bootstrap
   ========================================================================== */

function bindEvents() {
    if (els.themeToggle) {
        els.themeToggle.addEventListener('click', toggleTheme);
    }

    window.addEventListener('storage', (event) => {
        if (event.key === THEME_STORAGE_KEY && (event.newValue === 'dark' || event.newValue === 'light')) {
            applyTheme(event.newValue, { persist: false });
        }
    });

    if (els.authTabs) {
        els.authTabs.addEventListener('click', (event) => {
            const tabBtn = event.target.closest('[data-auth-tab]');
            if (!tabBtn || state.busy) return;
            setActiveTab(tabBtn.dataset.authTab);
        });

        els.authTabs.addEventListener('keydown', (event) => {
            if (state.busy) return;
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                event.preventDefault();
                const next = state.activeTab === 'login' ? 'register' : 'login';
                setActiveTab(next, { focusTab: true });
            } else if (event.key === 'Home') {
                event.preventDefault();
                setActiveTab('login', { focusTab: true });
            } else if (event.key === 'End') {
                event.preventDefault();
                setActiveTab('register', { focusTab: true });
            }
        });
    }

    document.addEventListener('click', (event) => {
        const toggleBtn = event.target.closest('[data-toggle-password]');
        if (!toggleBtn) return;
        handlePasswordToggleClick(toggleBtn);
    });

    document.querySelectorAll('.auth-field input').forEach((input) => {
        input.addEventListener('input', () => {
            const wrapper = input.closest('.auth-field');
            if (wrapper && wrapper.classList.contains('has-error')) {
                wrapper.classList.remove('has-error');
                input.removeAttribute('aria-invalid');
            }
        });
    });

    if (els.loginForm) {
        els.loginForm.addEventListener('submit', handleLoginSubmit);
    }

    if (els.registerForm) {
        els.registerForm.addEventListener('submit', handleRegisterSubmit);
    }

    if (els.googleAuthBtn) {
        els.googleAuthBtn.addEventListener('click', handleGoogleSignIn);
    }
}

async function initLoginPage() {
    applyTheme(resolveInitialTheme(), { persist: false });
    bindEvents();
    applyInitialUrlParams();

    const client = await ensureSupabaseClient();
    if (!client) {
        return;
    }

    const session = await getCurrentSession();
    if (session && session.user) {
        redirectToApp();
        return;
    }

    await onAuthStateChange((event, nextSession) => {
        if (state.signingUp) return;
        if (event === 'SIGNED_IN' && nextSession && nextSession.user) {
            redirectToApp();
        }
    });
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initLoginPage, { once: true });
    } else {
        initLoginPage();
    }
}
