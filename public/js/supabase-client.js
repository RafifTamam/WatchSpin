const CONFIG_ENDPOINT = '/api/config';
const SUPABASE_ESM_CDNS = [
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',
    'https://esm.sh/@supabase/supabase-js@2'
];

const EMPTY_CONFIG = Object.freeze({
    supabaseUrl: null,
    supabaseAnonKey: null,
    configured: false
});

let cachedConfigPromise = null;
let cachedClientPromise = null;
let customModuleLoader = null;

async function loadCreateClientFactory() {
    if (typeof customModuleLoader === 'function') {
        const customMod = await customModuleLoader();
        if (customMod && typeof customMod.createClient === 'function') {
            return customMod.createClient;
        }
    }

    if (
        typeof globalThis !== 'undefined' &&
        globalThis.supabase &&
        typeof globalThis.supabase.createClient === 'function'
    ) {
        return globalThis.supabase.createClient;
    }

    let lastError = null;
    for (const cdnUrl of SUPABASE_ESM_CDNS) {
        try {
            const mod = await import(cdnUrl);
            if (mod && typeof mod.createClient === 'function') {
                return mod.createClient;
            }
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new Error('Gagal memuat library @supabase/supabase-js dari CDN.');
}

export function getSupabaseConfig({ forceRefresh = false } = {}) {
    if (cachedConfigPromise && !forceRefresh) {
        return cachedConfigPromise;
    }

    cachedConfigPromise = (async () => {
        try {
            const response = await fetch(CONFIG_ENDPOINT, {
                method: 'GET',
                headers: { Accept: 'application/json' },
                cache: 'no-store'
            });

            if (!response.ok) {
                console.warn(
                    `[WatchSpin] Endpoint ${CONFIG_ENDPOINT} merespons status ${response.status}. Menjalankan Mode Demo.`
                );
                return { ...EMPTY_CONFIG };
            }

            const payload = await response.json();
            const supabaseUrl = typeof payload?.supabaseUrl === 'string'
                ? payload.supabaseUrl.trim()
                : '';
            const supabaseAnonKey = typeof payload?.supabaseAnonKey === 'string'
                ? payload.supabaseAnonKey.trim()
                : '';
            const configured = Boolean(payload?.configured && supabaseUrl && supabaseAnonKey);

            if (!configured) {
                console.warn('[WatchSpin] Konfigurasi Supabase belum aktif. Menjalankan Mode Demo.');
                return { ...EMPTY_CONFIG };
            }

            return {
                supabaseUrl,
                supabaseAnonKey,
                configured: true
            };
        } catch (error) {
            console.warn(
                '[WatchSpin] Tidak dapat memuat konfigurasi Supabase (offline atau gangguan jaringan). Menjalankan Mode Demo.',
                error?.message || error
            );
            return { ...EMPTY_CONFIG };
        }
    })();

    return cachedConfigPromise;
}

export function getSupabaseClient({ forceRefresh = false } = {}) {
    if (cachedClientPromise && !forceRefresh) {
        return cachedClientPromise;
    }

    cachedClientPromise = (async () => {
        try {
            const config = await getSupabaseConfig({ forceRefresh });
            if (!config.configured || !config.supabaseUrl || !config.supabaseAnonKey) {
                return null;
            }

            const createClient = await loadCreateClientFactory();
            return createClient(config.supabaseUrl, config.supabaseAnonKey, {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true
                }
            });
        } catch (error) {
            console.warn(
                '[WatchSpin] Gagal menginisialisasi Supabase client. Beralih ke Mode Demo.',
                error?.message || error
            );
            return null;
        }
    })();

    return cachedClientPromise;
}

export async function getCurrentSession() {
    const client = await getSupabaseClient();
    if (!client || !client.auth || typeof client.auth.getSession !== 'function') {
        return null;
    }

    try {
        const { data, error } = await client.auth.getSession();
        if (error) {
            console.warn('[WatchSpin] Gagal memeriksa sesi Supabase:', error.message);
            return null;
        }
        return data?.session || null;
    } catch (error) {
        console.warn('[WatchSpin] Terjadi kendala saat membaca sesi Supabase:', error?.message || error);
        return null;
    }
}

export async function getCurrentUser() {
    const session = await getCurrentSession();
    return session?.user || null;
}

export async function onAuthStateChange(callback) {
    if (typeof callback !== 'function') {
        return { subscription: null, unsubscribe() {} };
    }

    const client = await getSupabaseClient();
    if (!client || !client.auth || typeof client.auth.onAuthStateChange !== 'function') {
        return { subscription: null, unsubscribe() {} };
    }

    try {
        const { data } = client.auth.onAuthStateChange((event, session) => {
            callback(event, session || null, session?.user || null);
        });

        const subscription = data?.subscription || null;
        return {
            subscription,
            unsubscribe() {
                if (subscription && typeof subscription.unsubscribe === 'function') {
                    subscription.unsubscribe();
                }
            }
        };
    } catch (error) {
        console.warn('[WatchSpin] Gagal mendaftarkan listener auth Supabase:', error?.message || error);
        return { subscription: null, unsubscribe() {} };
    }
}

export async function signOut() {
    const client = await getSupabaseClient();
    if (!client || !client.auth || typeof client.auth.signOut !== 'function') {
        return { error: null };
    }

    try {
        const { error } = await client.auth.signOut();
        if (error) {
            console.warn('[WatchSpin] Gagal keluar dari sesi Supabase:', error.message);
            return { error };
        }
        return { error: null };
    } catch (error) {
        console.warn('[WatchSpin] Terjadi kendala saat logout Supabase:', error?.message || error);
        return { error };
    }
}

export function resetSupabaseClientCache({ moduleLoader = null } = {}) {
    cachedConfigPromise = null;
    cachedClientPromise = null;
    customModuleLoader = moduleLoader;
}
