const TMDB_GENRES = new Map([
    [28, ['Action']],
    [12, ['Adventure']],
    [16, ['Animation']],
    [35, ['Comedy']],
    [80, ['Crime']],
    [99, ['Documentary']],
    [18, ['Drama']],
    [14, ['Fantasy']],
    [27, ['Horror']],
    [9648, ['Mystery']],
    [10749, ['Romance']],
    [878, ['Sci-Fi']],
    [53, ['Thriller']],
    [10751, ['Adventure']],
    [36, ['Documentary']],
    [10402, ['Documentary']],
    [10770, ['Drama']],
    [10752, ['Action']],
    [37, ['Adventure']],
    [10759, ['Action', 'Adventure']],
    [10762, ['Animation']],
    [10763, ['Documentary']],
    [10764, ['Documentary']],
    [10765, ['Sci-Fi', 'Fantasy']],
    [10766, ['Drama']],
    [10767, ['Documentary']],
    [10768, ['Drama']]
]);

function getQuery(req) {
    const value = req.query && req.query.query;
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) return String(value[0] || '').trim();

    try {
        return new URL(req.url, 'http://localhost').searchParams.get('query')?.trim() || '';
    } catch {
        return '';
    }
}

function mapGenres(genreIds) {
    if (!Array.isArray(genreIds)) return 'Lainnya';

    const names = [];
    for (const id of genreIds) {
        const mapped = TMDB_GENRES.get(Number(id));
        if (!mapped) continue;
        for (const name of mapped) {
            if (!names.includes(name)) names.push(name);
        }
    }

    return names.length > 0 ? names.join(', ') : 'Lainnya';
}

function mapResult(item) {
    const category = item.media_type === 'movie'
        ? 'Movie'
        : item.media_type === 'tv' ? 'Series' : null;
    const title = item.title || item.name;
    const releaseDate = item.release_date || item.first_air_date || '';

    if (!category || !title) return null;

    return {
        tmdb_id: item.id,
        title,
        category,
        genre: mapGenres(item.genre_ids),
        poster_url: item.poster_path
            ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
            : null,
        release_year: releaseDate ? String(releaseDate).slice(0, 4) : '',
        overview: item.overview || ''
    };
}

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const apiKey = (process.env.TMDB_API_KEY || '').trim();
    if (!apiKey) {
        return res.status(200).json({
            results: [],
            warning: 'TMDB_API_KEY belum dikonfigurasi, gunakan Input Manual'
        });
    }

    const query = getQuery(req);
    if (!query) {
        return res.status(200).json({ results: [] });
    }

    try {
        const url = new URL('https://api.themoviedb.org/3/search/multi');
        url.searchParams.set('api_key', apiKey);
        url.searchParams.set('query', query);
        url.searchParams.set('language', 'en-US');
        url.searchParams.set('include_adult', 'false');

        const tmdbResponse = await fetch(url, {
            headers: { accept: 'application/json' },
            signal: AbortSignal.timeout(12000)
        });

        if (!tmdbResponse.ok) {
            if (tmdbResponse.status === 401) {
                return res.status(502).json({
                    results: [],
                    error: 'TMDB menolak API key. Periksa kembali environment variable TMDB_API_KEY.'
                });
            }

            return res.status(502).json({
                results: [],
                error: 'TMDB sedang tidak dapat diakses. Coba lagi sebentar lagi.'
            });
        }

        const payload = await tmdbResponse.json();
        const results = (payload.results || [])
            .map(mapResult)
            .filter(Boolean)
            .slice(0, 12);

        return res.status(200).json({ results });
    } catch (error) {
        const timedOut = error && (error.name === 'TimeoutError' || error.name === 'AbortError');
        console.error('[TMDB]', error.message);

        return res.status(502).json({
            results: [],
            error: timedOut
                ? 'Pencarian TMDB melewati batas waktu. Coba lagi.'
                : 'Gagal terhubung ke TMDB. Periksa koneksi internet lalu coba lagi.'
        });
    }
}
