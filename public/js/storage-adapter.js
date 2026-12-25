import { getCurrentSession, getSupabaseClient } from './supabase-client.js';

export const DEMO_STORAGE_KEY = 'watchspin_items_v1';

const VALID_CATEGORIES = ['Movie', 'Series'];
const VALID_STATUSES = ['Belum Ditonton', 'Sedang Ditonton', 'Selesai'];
const VALID_PRIORITIES = ['Tinggi', 'Sedang', 'Rendah'];
const VALID_SOURCE_TYPES = ['TMDB', 'Manual'];
const EDITABLE_FIELDS = [
    'tmdb_id',
    'title',
    'category',
    'genre',
    'platform',
    'status',
    'priority',
    'rating',
    'notes',
    'poster_url',
    'source_type'
];

export const SEED_ITEMS = [
    {
        tmdb_id: 157336,
        title: 'Interstellar',
        category: 'Movie',
        genre: 'Adventure, Drama, Sci-Fi',
        platform: 'Netflix',
        status: 'Belum Ditonton',
        priority: 'Tinggi',
        rating: null,
        notes: 'Tonton ulang pas akhir pekan—layar gede dan headphone wajib.',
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
        notes: 'Jangan sambil main HP, alurnya rumit tapi nagih banget.',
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
        notes: 'Enak ditonton bareng teman biar bisa debat soal ending-nya.',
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
        notes: 'Cocok buat malam santai kalau lagi pengen visual yang memanjakan mata.',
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
        notes: 'Lagi di awal season 2, target satu episode sebelum tidur.',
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
        notes: 'Komedi dan warnanya pas banget. Kapan-kapan wajib tonton ulang.',
        poster_url: 'https://image.tmdb.org/t/p/w500/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg',
        source_type: 'TMDB'
    }
];

function generateLocalId() {
    if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
        return globalThis.crypto.randomUUID();
    }
    return `demo-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function normalizeId(value) {
    const normalized = String(value ?? '').trim();
    if (!normalized) {
        throw new Error('ID tontonan tidak valid.');
    }
    return normalized;
}

function sanitizeTmdbId(value) {
    if (value === null || value === undefined || value === '') {
        return null;
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error('Kode referensi judul tidak valid.');
    }
    return parsed;
}

function sanitizeRating(value) {
    if (value === null || value === undefined || value === '') {
        return null;
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
        throw new Error('Rating harus berupa angka bulat 1 sampai 10.');
    }
    return parsed;
}

function sanitizeRequiredString(value, fieldLabel) {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) {
        throw new Error(`${fieldLabel} wajib diisi.`);
    }
    return trimmed;
}

function sanitizeNullableString(value) {
    if (value === null || value === undefined) {
        return null;
    }
    const trimmed = String(value).trim();
    return trimmed ? trimmed : null;
}

function sanitizeEnum(value, allowed, defaultValue, errorMessage) {
    const resolved = value === undefined || value === null || value === ''
        ? defaultValue
        : String(value).trim();

    if (!allowed.includes(resolved)) {
        throw new Error(errorMessage);
    }
    return resolved;
}

function buildCreateRecord(payload = {}) {
    return {
        tmdb_id: sanitizeTmdbId(payload.tmdb_id),
        title: sanitizeRequiredString(payload.title, 'Judul'),
        category: sanitizeEnum(
            payload.category,
            VALID_CATEGORIES,
            '',
            'Kategori harus berupa Movie atau Series.'
        ),
        genre: sanitizeRequiredString(payload.genre, 'Genre'),
        platform: sanitizeRequiredString(payload.platform, 'Platform'),
        status: sanitizeEnum(
            payload.status,
            VALID_STATUSES,
            'Belum Ditonton',
            'Status tontonan tidak valid.'
        ),
        priority: sanitizeEnum(
            payload.priority,
            VALID_PRIORITIES,
            'Sedang',
            'Prioritas tontonan tidak valid.'
        ),
        rating: sanitizeRating(payload.rating),
        notes: sanitizeNullableString(payload.notes),
        poster_url: sanitizeNullableString(payload.poster_url),
        source_type: sanitizeEnum(
            payload.source_type,
            VALID_SOURCE_TYPES,
            'TMDB',
            'Sumber pencatatan tontonan tidak valid.'
        )
    };
}

function buildUpdatePatch(patch = {}) {
    if (!patch || typeof patch !== 'object') {
        throw new Error('Data pembaruan tidak valid.');
    }

    const cleanPatch = {};

    for (const field of EDITABLE_FIELDS) {
        if (!Object.prototype.hasOwnProperty.call(patch, field)) {
            continue;
        }

        const value = patch[field];
        switch (field) {
            case 'tmdb_id':
                cleanPatch.tmdb_id = sanitizeTmdbId(value);
                break;
            case 'title':
                cleanPatch.title = sanitizeRequiredString(value, 'Judul');
                break;
            case 'category':
                cleanPatch.category = sanitizeEnum(
                    value,
                    VALID_CATEGORIES,
                    '',
                    'Kategori harus berupa Movie atau Series.'
                );
                break;
            case 'genre':
                cleanPatch.genre = sanitizeRequiredString(value, 'Genre');
                break;
            case 'platform':
                cleanPatch.platform = sanitizeRequiredString(value, 'Platform');
                break;
            case 'status':
                cleanPatch.status = sanitizeEnum(
                    value,
                    VALID_STATUSES,
                    '',
                    'Status tontonan tidak valid.'
                );
                break;
            case 'priority':
                cleanPatch.priority = sanitizeEnum(
                    value,
                    VALID_PRIORITIES,
                    '',
                    'Prioritas tontonan tidak valid.'
                );
                break;
            case 'rating':
                cleanPatch.rating = sanitizeRating(value);
                break;
            case 'notes':
                cleanPatch.notes = sanitizeNullableString(value);
                break;
            case 'poster_url':
                cleanPatch.poster_url = sanitizeNullableString(value);
                break;
            case 'source_type':
                cleanPatch.source_type = sanitizeEnum(
                    value,
                    VALID_SOURCE_TYPES,
                    '',
                    'Sumber pencatatan tontonan tidak valid.'
                );
                break;
            default:
                break;
        }
    }

    if (Object.keys(cleanPatch).length === 0) {
        throw new Error('Tidak ada perubahan data yang dikirim.');
    }

    return cleanPatch;
}

function normalizeWatchlistItem(rawItem, fallbackIndex = 0) {
    const item = rawItem && typeof rawItem === 'object' ? rawItem : {};
    const nowIso = new Date().toISOString();
    const rawId = item.id !== undefined && item.id !== null && String(item.id).trim() !== ''
        ? String(item.id).trim()
        : String(fallbackIndex + 1);

    let tmdbId = null;
    if (item.tmdb_id !== null && item.tmdb_id !== undefined && item.tmdb_id !== '') {
        const parsedTmdb = Number(item.tmdb_id);
        tmdbId = Number.isInteger(parsedTmdb) && parsedTmdb > 0 ? parsedTmdb : null;
    }

    let rating = null;
    if (item.rating !== null && item.rating !== undefined && item.rating !== '') {
        const parsedRating = Number(item.rating);
        rating = Number.isInteger(parsedRating) && parsedRating >= 1 && parsedRating <= 10
            ? parsedRating
            : null;
    }

    const category = VALID_CATEGORIES.includes(item.category) ? item.category : 'Movie';
    const status = VALID_STATUSES.includes(item.status) ? item.status : 'Belum Ditonton';
    const priority = VALID_PRIORITIES.includes(item.priority) ? item.priority : 'Sedang';
    const sourceType = VALID_SOURCE_TYPES.includes(item.source_type)
        ? item.source_type
        : (tmdbId ? 'TMDB' : 'Manual');

    const normalized = {
        id: rawId,
        tmdb_id: tmdbId,
        title: String(item.title || '').trim() || 'Tanpa Judul',
        category,
        genre: String(item.genre || '').trim() || 'Lainnya',
        platform: String(item.platform || '').trim() || 'Lainnya',
        status,
        priority,
        rating,
        notes: sanitizeNullableString(item.notes),
        poster_url: sanitizeNullableString(item.poster_url),
        source_type: sourceType,
        created_at: item.created_at ? String(item.created_at) : nowIso,
        updated_at: item.updated_at ? String(item.updated_at) : (item.created_at ? String(item.created_at) : nowIso)
    };

    if (item.user_id !== undefined && item.user_id !== null) {
        normalized.user_id = String(item.user_id);
    }

    return normalized;
}

function sortByCreatedDesc(items) {
    return [...items].sort((a, b) => {
        const aTime = Date.parse(a.created_at || '') || 0;
        const bTime = Date.parse(b.created_at || '') || 0;
        if (bTime !== aTime) return bTime - aTime;
        return String(b.id).localeCompare(String(a.id));
    });
}

export function createSeedItems() {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    return SEED_ITEMS.map((item, index) => {
        const createdAt = new Date(now - ((SEED_ITEMS.length - index) * day)).toISOString();
        return normalizeWatchlistItem({
            ...item,
            id: String(index + 1),
            created_at: createdAt,
            updated_at: item.status === 'Selesai'
                ? new Date(now - (2 * 60 * 60 * 1000)).toISOString()
                : createdAt
        }, index);
    });
}

export function toIndonesianStorageError(error, fallbackMessage = 'Terjadi kendala saat menyimpan perubahan.') {
    if (!error) {
        return new Error(fallbackMessage);
    }

    const code = String(error.code || '').toUpperCase();
    const status = Number(error.status || error.statusCode || 0);
    const rawMessage = String(error.message || error.error_description || '').toLowerCase();

    let message = fallbackMessage;

    if (
        status === 401 ||
        status === 403 ||
        code === 'PGRST301' ||
        code === '42501' ||
        rawMessage.includes('jwt') ||
        rawMessage.includes('expired') ||
        rawMessage.includes('unauthorized') ||
        rawMessage.includes('row-level security') ||
        rawMessage.includes('permission denied')
    ) {
        message = 'Waktu masuk Anda telah berakhir. Silakan masuk kembali ke akun Anda.';
    } else if (code === 'PGRST116' || status === 404) {
        message = 'Judul tontonan tidak ditemukan atau sudah dihapus.';
    } else if (
        code === '23514' ||
        code === '23502' ||
        code === '22P02' ||
        status === 400 ||
        status === 422 ||
        rawMessage.includes('violates check constraint') ||
        rawMessage.includes('invalid input syntax')
    ) {
        message = 'Isian tontonan belum sesuai. Periksa kembali formulir Anda.';
    } else if (
        rawMessage.includes('failed to fetch') ||
        rawMessage.includes('networkerror') ||
        rawMessage.includes('network') ||
        rawMessage.includes('load failed') ||
        rawMessage.includes('offline') ||
        rawMessage.includes('timeout')
    ) {
        message = 'Koneksi internet sedang bermasalah. Periksa jaringan Anda lalu coba lagi.';
    }

    const wrapped = new Error(message);
    wrapped.code = error.code || null;
    wrapped.cause = error;
    return wrapped;
}

export class DemoStorageAdapter {
    constructor({ storage = null, storageKey = DEMO_STORAGE_KEY } = {}) {
        this.mode = 'demo';
        this.user = null;
        this.session = null;
        this.adapter = this;
        this.storageKey = storageKey;
        this._storage = storage;
    }

    _getStorage() {
        const store = this._storage || (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
        if (!store || typeof store.getItem !== 'function' || typeof store.setItem !== 'function') {
            throw new Error('Penyimpanan sementara di perangkat ini sedang tidak dapat diakses.');
        }
        return store;
    }

    _readItems() {
        const store = this._getStorage();
        let raw = null;

        try {
            raw = store.getItem(this.storageKey);
        } catch {
            throw new Error('Penyimpanan sementara di perangkat ini sedang tidak dapat diakses.');
        }

        // Auto-seed HANYA saat key belum ada sama sekali di localStorage
        if (raw === null) {
            const seeds = createSeedItems();
            this._writeItems(seeds);
            return seeds;
        }

        try {
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) {
                throw new Error('Format data tidak valid.');
            }
            // Jika user menghapus semua item sehingga tersisa [], pertahankan [] tanpa seed ulang
            if (parsed.length === 0) {
                return [];
            }
            return parsed.map((item, index) => normalizeWatchlistItem(item, index));
        } catch {
            const seeds = createSeedItems();
            this._writeItems(seeds);
            return seeds;
        }
    }

    _writeItems(items) {
        const store = this._getStorage();
        try {
            store.setItem(this.storageKey, JSON.stringify(items));
        } catch {
            throw new Error('Perubahan belum dapat disimpan di perangkat ini. Periksa ruang penyimpanan perangkat Anda.');
        }
        return items;
    }

    async listItems() {
        return sortByCreatedDesc(this._readItems());
    }

    async createItem(payload) {
        const items = this._readItems();
        const record = buildCreateRecord(payload);
        const timestamp = new Date().toISOString();

        let newId = generateLocalId();
        while (items.some((existing) => String(existing.id) === String(newId))) {
            newId = generateLocalId();
        }

        const item = normalizeWatchlistItem({
            id: newId,
            ...record,
            created_at: timestamp,
            updated_at: timestamp
        });

        items.push(item);
        this._writeItems(items);
        return item;
    }

    async updateItem(id, patch) {
        const targetId = normalizeId(id);
        const cleanPatch = buildUpdatePatch(patch);
        const items = this._readItems();
        const index = items.findIndex((item) => String(item.id) === targetId);

        if (index === -1) {
            throw new Error('Item tidak ditemukan.');
        }

        const updated = normalizeWatchlistItem({
            ...items[index],
            ...cleanPatch,
            id: String(items[index].id),
            created_at: items[index].created_at,
            updated_at: new Date().toISOString()
        });

        items[index] = updated;
        this._writeItems(items);
        return updated;
    }

    async deleteItem(id) {
        const targetId = normalizeId(id);
        const items = this._readItems();
        const remaining = items.filter((item) => String(item.id) !== targetId);

        if (remaining.length === items.length) {
            throw new Error('Item tidak ditemukan.');
        }

        this._writeItems(remaining);
        return { deleted_id: targetId };
    }

    async resetDemoData() {
        if (this.mode !== 'demo') {
            throw new Error('Pengaturan ulang daftar contoh hanya tersedia pada Mode Demo.');
        }
        const seeds = createSeedItems();
        this._writeItems(seeds);
        return sortByCreatedDesc(seeds);
    }
}

export class CloudStorageAdapter {
    constructor(clientOrOptions, extraOptions = {}) {
        const isOptionsObject =
            clientOrOptions &&
            typeof clientOrOptions === 'object' &&
            typeof clientOrOptions.from !== 'function' &&
            Object.prototype.hasOwnProperty.call(clientOrOptions, 'client');

        const client = isOptionsObject ? clientOrOptions.client : clientOrOptions;
        const options = isOptionsObject ? clientOrOptions : extraOptions;

        if (!client || typeof client.from !== 'function') {
            throw new Error('Layanan akun sedang belum siap. Silakan muat ulang halaman.');
        }

        this.mode = 'cloud';
        this.client = client;
        this.user = options.user || options.session?.user || null;
        this.session = options.session || null;
        this.adapter = this;
    }

    async _resolveActiveUserId() {
        if (this.client.auth && typeof this.client.auth.getSession === 'function') {
            let sessionResult;
            try {
                sessionResult = await this.client.auth.getSession();
            } catch (error) {
                throw toIndonesianStorageError(error, 'Gagal memeriksa status akun Anda.');
            }

            if (sessionResult?.error) {
                throw toIndonesianStorageError(sessionResult.error, 'Status masuk tidak valid. Silakan masuk kembali.');
            }

            const sessionUser = sessionResult?.data?.session?.user || null;
            if (sessionUser && sessionUser.id) {
                this.session = sessionResult.data.session;
                this.user = sessionUser;
                return String(sessionUser.id);
            }

            if (sessionResult?.data && sessionResult.data.session === null) {
                throw new Error('Waktu masuk Anda telah berakhir. Silakan masuk kembali.');
            }
        }

        if (this.user && this.user.id) {
            return String(this.user.id);
        }

        throw new Error('Anda belum masuk ke akun. Silakan masuk terlebih dahulu.');
    }

    async listItems() {
        let response;
        try {
            response = await this.client
                .from('watchlist_items')
                .select('*')
                .order('created_at', { ascending: false });
        } catch (error) {
            throw toIndonesianStorageError(error, 'Gagal memuat daftar tontonan dari akun Anda.');
        }

        if (response?.error) {
            throw toIndonesianStorageError(response.error, 'Gagal memuat daftar tontonan dari akun Anda.');
        }

        const rows = Array.isArray(response?.data) ? response.data : [];
        return rows.map((row, index) => normalizeWatchlistItem(row, index));
    }

    async createItem(payload) {
        const userId = await this._resolveActiveUserId();
        const record = {
            user_id: userId,
            ...buildCreateRecord(payload)
        };

        let response;
        try {
            response = await this.client
                .from('watchlist_items')
                .insert(record)
                .select('*')
                .single();
        } catch (error) {
            throw toIndonesianStorageError(error, 'Gagal menyimpan tontonan baru ke akun Anda.');
        }

        if (response?.error) {
            throw toIndonesianStorageError(response.error, 'Gagal menyimpan tontonan baru ke akun Anda.');
        }

        if (!response?.data) {
            throw new Error('Tontonan baru belum berhasil disimpan. Silakan coba lagi.');
        }

        return normalizeWatchlistItem(response.data);
    }

    async updateItem(id, patch) {
        const targetId = normalizeId(id);
        const cleanPatch = buildUpdatePatch(patch);

        let response;
        try {
            response = await this.client
                .from('watchlist_items')
                .update(cleanPatch)
                .eq('id', targetId)
                .select('*')
                .single();
        } catch (error) {
            throw toIndonesianStorageError(error, 'Gagal memperbarui tontonan di akun Anda.');
        }

        if (response?.error) {
            throw toIndonesianStorageError(response.error, 'Gagal memperbarui tontonan di akun Anda.');
        }

        if (!response?.data) {
            throw new Error('Judul tontonan tidak ditemukan atau belum berhasil diperbarui.');
        }

        return normalizeWatchlistItem(response.data);
    }

    async deleteItem(id) {
        const targetId = normalizeId(id);

        let response;
        try {
            response = await this.client
                .from('watchlist_items')
                .delete()
                .eq('id', targetId);
        } catch (error) {
            throw toIndonesianStorageError(error, 'Gagal menghapus tontonan dari akun Anda.');
        }

        if (response?.error) {
            throw toIndonesianStorageError(response.error, 'Gagal menghapus tontonan dari akun Anda.');
        }

        return { deleted_id: targetId };
    }

    async resetDemoData() {
        throw new Error('Pengaturan ulang daftar contoh hanya tersedia pada Mode Demo.');
    }
}

export async function resolveStorageAdapter(options = {}) {
    const search = options.search !== undefined
        ? String(options.search || '')
        : (typeof window !== 'undefined' && window.location ? window.location.search : '');

    const params = new URLSearchParams(search.startsWith('?') ? search : `?${search.replace(/^\?/, '')}`);
    const forcedDemo = (params.get('mode') || '').trim().toLowerCase() === 'demo';

    if (forcedDemo) {
        return new DemoStorageAdapter({ storage: options.storage || null });
    }

    const sessionGetter = typeof options.getSession === 'function' ? options.getSession : getCurrentSession;
    const clientGetter = typeof options.getClient === 'function' ? options.getClient : getSupabaseClient;

    try {
        const session = await sessionGetter();
        if (session && session.user && session.user.id) {
            const client = await clientGetter();
            if (client && typeof client.from === 'function') {
                return new CloudStorageAdapter(client, {
                    user: session.user,
                    session
                });
            }
        }
    } catch (error) {
        console.warn(
            '[WatchSpin] Gagal memeriksa sesi cloud, beralih ke Mode Demo.',
            error?.message || error
        );
    }

    return new DemoStorageAdapter({ storage: options.storage || null });
}
