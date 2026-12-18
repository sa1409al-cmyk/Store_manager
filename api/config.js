// يعطي الواجهة عنوان Supabase والمفتاح العام فقط (المفاتيح السرية لا تخرج من الخادم)
import { URL_, ANON } from './_supabase.js';
export default function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ url: URL_, key: ANON });
}
