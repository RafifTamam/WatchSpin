function sendJson(res, statusCode, payload) {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');

    if (typeof res.status === 'function') {
        return res.status(statusCode).json(payload);
    }

    res.statusCode = statusCode;
    return res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
    const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

    return sendJson(res, 200, {
        supabaseUrl: supabaseUrl || null,
        supabaseAnonKey: supabaseAnonKey || null,
        configured: Boolean(supabaseUrl && supabaseAnonKey)
    });
}
