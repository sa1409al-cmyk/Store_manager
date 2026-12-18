// القراءة الذكية: نص أو صورة ← صفوف جاهزة للمراجعة. لا يحفظ شيئاً بنفسه.
import { sb, handler, Fail } from './_supabase.js';
import { prompt, schema, clean } from '../public/js/ai-spec.js';

const IMG = ['image/jpeg', 'image/png', 'image/webp'];

export default handler(async ({ project, kind, text, file, today }, token) => {
  if (!['income', 'expense'].includes(kind)) throw new Fail(400, 'نوع غير معروف');
  if (!/^\d{4}-\d\d-\d\d$/.test(today || '')) throw new Fail(400, 'التاريخ غير صحيح');
  const KEY = (process.env.ANTHROPIC_API_KEY || '').trim();
  if (!KEY) throw new Fail(503, 'القراءة الذكية غير مفعّلة: أضف ANTHROPIC_API_KEY في إعدادات Vercel');

  const content = [];
  if (file) {
    if (typeof file.data !== 'string' || file.data.length > 4_200_000) throw new Fail(413, 'الملف كبير، استخدم صورة أصغر');
    if (IMG.includes(file.type)) content.push({ type: 'image', source: { type: 'base64', media_type: file.type, data: file.data } });
    else if (file.type === 'application/pdf') content.push({ type: 'document', source: { type: 'base64', media_type: file.type, data: file.data } });
    else throw new Fail(400, 'استخدم صورة JPG أو PNG أو ملف PDF');
  }
  const t = String(text || '').trim().slice(0, 4000);
  if (!content.length && !t) throw new Fail(400, 'اكتب العملية أو أرفق صورة');
  content.push({ type: 'text', text: t || 'اقرأ المرفق.' });

  // يتحقق من العضوية والصلاحية والحد اليومي بهوية المستخدم نفسه
  await sb('/rest/v1/rpc/use_ai', { method: 'POST', token, body: { p_project: project, p_kind: kind } });

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: 8000,
      system: prompt(kind, today),
      messages: [{ role: 'user', content }],
      output_config: { format: { type: 'json_schema', schema: schema(kind) } },
    }),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    console.error('anthropic', r.status, data?.error);
    throw new Fail(502, r.status === 401 ? 'مفتاح Anthropic غير صحيح' : 'خدمة القراءة الذكية غير متاحة الآن، حاول بعد قليل أو أدخل يدوياً');
  }
  let out; try { out = JSON.parse(data.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); }
  catch { throw new Fail(502, 'لم تكتمل القراءة، جرّب صورة أوضح'); }
  return clean(kind, out, today);
});
