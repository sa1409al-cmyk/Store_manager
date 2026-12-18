export const URL_ = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
export const ANON = (process.env.SUPABASE_ANON_KEY || '').trim();
export const SERVICE = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

export class Fail extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export async function sb(path, { key = ANON, token, method = 'GET', body, headers = {} } = {}) {
  const r = await fetch(URL_ + path, {
    method,
    headers: {
      apikey: key,
      // مفاتيح sb_secret_ الجديدة تُرسل في apikey فقط
      ...(token || !key.startsWith('sb_') ? { Authorization: `Bearer ${token || key}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { /* ليس JSON */ }
  if (!r.ok) {
    const e = new Fail(r.status, data?.message || data?.msg || data?.error_description || 'تعذر الاتصال بقاعدة البيانات');
    e.code = data?.error_code || data?.code; throw e;
  }
  return data;
}

// يغلّف الدالة: POST فقط، مستخدم مسجل، وأخطاء مفهومة
export const handler = (fn) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') throw new Fail(405, 'طريقة غير مسموحة');
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) throw new Fail(401, 'سجّل الدخول أولاً');
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    if (!/^[0-9a-f-]{36}$/.test(body.project || '')) throw new Fail(400, 'المشروع غير محدد');
    res.status(200).json(await fn(body, token));
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    const s = e instanceof Fail ? e.status : 500;
    res.status(s >= 400 && s < 600 ? s : 500).json({ error: e instanceof Fail ? e.message : 'حدث خطأ في الخادم، حاول مرة أخرى' });
  }
};
