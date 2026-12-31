// أدوات الواجهة المشتركة: قوالب آمنة، تواريخ، مبالغ، نوافذ، جداول، رسم بياني
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

import { locale, getLang } from './i18n.js';

// ---- قوالب HTML تهرّب كل قيمة تلقائياً ----
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const val = (v) => v == null || v === false || v === true ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : esc(v);
export const h = (st, ...vs) => new Raw(st.reduce((a, s, i) => a + val(vs[i - 1]) + s));

// ---- أيقونات ----
const I = {
  cal: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  income: 'M12 4v12m0 0l-5-5m5 5l5-5M5 20h14', expenses: 'M12 16V4m0 0L7 9m5-5l5 5M5 20h14',
  goods: 'M12 21v-8M12 13c-4 0-6-2-6-5 3 0 4 1 6 3 2-2 3-3 6-3 0 3-2 5-6 5zM12 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 19c-2 0-4-1-5-3M12 19c2 0 4-1 5-3',
  orders: 'M4 9h16v11H4zM3 6h18v3H3zM12 6v14M12 6c-2 0-4-1-4-2.500S11 2 12 6c1-4 4-4 4-2.500S14 6 12 6z',
  reports: 'M6 3h9l4 4v14H6zM9 17v-3M12.500 17v-6M16 17v-4', settings: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 3-6 6-6s6 2 6 6M16 6a3 3 0 0 1 0 5M18 14c2 1 3 3 3 6',
  admin: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5', out: 'M14 4H5v16h9M10 12h11m0 0l-3-3m3 3l-3 3',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', camera: 'M4 8h4l1.500-3h5L16 8h4v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  spark: 'M12 3c.8 5 3 7.200 8 8-5 .8-7.200 3-8 8-.8-5-3-7.200-8-8 5-.8 7.200-3 8-8z', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M11 8v8M13.500 8v8M16 8v8',
  next: 'M9 5l7 7-7 7', prev: 'M15 5l-7 7 7 7', down: 'M12 4v11m0 0l-4-4m4 4l4-4M5 20h14', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
  tag: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500h.01', menu: 'M4 7h16M4 12h16M4 17h16', eye: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  offline: 'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.4-2.4M19 12.6a10 10 0 0 0-2.6-1.8M2 9a15 15 0 0 1 4.3-2.6M22 9a15 15 0 0 0-11.4-3.9M12 20h.01', warn: 'M12 4L2.5 20h19zM12 10v4.5M12 17.5h.01', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', dots: 'M6 12h.01M12 12h.01M18 12h.01',
  count: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400', moon: 'M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.500 2.500 3.500 5.500 3.500 9s-1 6.500-3.500 9c-2.500-2.500-3.500-5.500-3.500-9S9.500 5.500 12 3z', key: 'M8 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h9M18 12v3M15 12v2', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
};
export const icon = (n) => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`);

// ---- زهور هندسية لخلفيات البطاقات ----
const petals = (n, d) => Array.from({ length: n }, (_, i) => `<path transform="rotate(${i * 360 / n} 50 50)" d="${d}"/>`).join('');
const SH = {
  flower: petals(8, 'M50 50C36 34 38 8 50 2 62 8 64 34 50 50z'), tulip: petals(4, 'M50 50C20 44 22 8 50 0 78 8 80 44 50 50z'),
  leaf: '<path d="M8 92C0 36 36 4 94 6 98 64 62 100 8 92z"/>', sprig: '<path d="M47 100V20h6v80z"/>' + [30, 52, 74].map((y) => `<path d="M50 ${y + 14}C30 ${y + 14} 16 ${y} 14 ${y - 16} 34 ${y - 16} 48 ${y - 4} 50 ${y + 14}zM50 ${y + 14}c20 0 34-14 36-30-20 0-34 12-36 30z"/>`).join('') + '<path d="M50 26C40 18 42 6 50 0c8 6 10 18 0 26z"/>',
};
export const shape = (n) => raw(`<svg class="shape" viewBox="0 0 100 100" aria-hidden="true">${SH[n]}</svg>`);

// ---- أرقام ومبالغ ----
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const CUR = { SAR: 'ر.س', AED: 'د.إ', KWD: 'د.ك', QAR: 'ر.ق', BHD: 'د.ب', OMR: 'ر.ع', EGP: 'ج.م', JOD: 'د.أ', USD: '$' };
let cur = 'SAR';
export const setCurrency = (c) => { cur = c || 'SAR'; };
export const num = (v) => nf.format(+v || 0);
export const money = (v) => h`<span class="num"><bdi dir="ltr">${num(v)}</bdi> <small>${CUR[cur] || cur}</small></span>`;
export const moneyText = (v) => `${num(v)} ${CUR[cur] || cur}`;
export const digits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/٫/g, '.').replace(/٬/g, '');
export const sum = (a, f = (x) => x.amount) => Math.round(a.reduce((t, x) => t + (+f(x) || 0), 0) * 100) / 100;
export const group = (a, k, f = (x) => +x.amount) => {
  const m = new Map(); for (const x of a) { const g = k(x); m.set(g, (m.get(g) || 0) + f(x)); }
  return [...m].sort((x, y) => y[1] - x[1]);
};
export const METHODS = { cash: 'كاش', card: 'شبكة', transfer: 'تحويل', online: 'رابط دفع' };

// ---- تواريخ محلية ----
export const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// يوم المحل: ما يُباع بعد منتصف الليل وقبل 4 فجراً يُحسب على اليوم الذي قبله
export const shopDay = () => iso(new Date(Date.now() - 4 * 36e5));
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
// المنسّق يُبنى حسب اللغة الحالية، ويُعاد بناؤه عند تغييرها
const df = (o, hijri) => { let f, l; return (s) => { const want = hijri ? (getLang() === 'en' ? 'en-u-ca-islamic-umalqura-nu-latn' : 'ar-SA-u-ca-islamic-umalqura-nu-latn') : (getLang() === 'en' ? 'en-GB' : 'ar-u-ca-gregory-nu-latn'); if (l !== want) { l = want; f = new Intl.DateTimeFormat(l, o); } return f.format(typeof s === 'string' ? parse(s) : s); }; };
export const dShort = df({ day: 'numeric', month: 'short' }), dLong = df({ weekday: 'long', day: 'numeric', month: 'long' }),
  dMonth = df({ month: 'long', year: 'numeric' }), dFull = df({ day: 'numeric', month: 'long', year: 'numeric' }), dMon = df({ month: 'short' }),
  dTime = df({ hour: 'numeric', minute: '2-digit' }), hijri = df({ day: 'numeric', month: 'long' }, true);
const hp = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric' });
export const SEASONS = ['رمضان', 'عيد الفطر', 'عيد الأضحى', 'اليوم الوطني', 'يوم التأسيس', 'عيد الأم', 'تخرج', 'زواج ومناسبات', 'أخرى'];
export function seasonOf(s) {
  const p = Object.fromEntries(hp.formatToParts(parse(s)).map((x) => [x.type, +x.value])), md = s.slice(5);
  if (p.month === 9) return p.day >= 28 ? 'عيد الفطر' : 'رمضان';
  if (p.month === 10 && p.day <= 5) return 'عيد الفطر';
  if (p.month === 12 && p.day >= 8 && p.day <= 13) return 'عيد الأضحى';
  if (md >= '09-21' && md <= '09-24') return 'اليوم الوطني';
  if (md >= '02-20' && md <= '02-23') return 'يوم التأسيس';
  if (md >= '03-19' && md <= '03-22') return 'عيد الأم';
  return 'أخرى';
}
// مدى زمني: day / week (يبدأ الأحد) / month / year مع إزاحة للخلف أو الأمام
export function range(kind, off = 0) {
  const n = new Date(); let a, b;
  if (kind === 'day') a = b = new Date(n.getFullYear(), n.getMonth(), n.getDate() + off);
  else if (kind === 'week') { a = new Date(n.getFullYear(), n.getMonth(), n.getDate() - n.getDay() + off * 7); b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6); }
  else if (kind === 'month') { a = new Date(n.getFullYear(), n.getMonth() + off, 1); b = new Date(n.getFullYear(), n.getMonth() + off + 1, 0); }
  else { a = new Date(n.getFullYear() + off, 0, 1); b = new Date(n.getFullYear() + off, 11, 31); }
  const from = iso(a), to = iso(b);
  const label = kind === 'day' ? dLong(from) : kind === 'week' ? `${dShort(from)} – ${dShort(to)}` : kind === 'month' ? dMonth(from) : String(a.getFullYear());
  return { kind, off, from, to, label };
}
// تقويم لاختيار الفترة: يوم أو أسبوع من شبكة الأيام، شهر من شبكة الأشهر، أو سنة. يرجع الإزاحة عن الفترة الحالية
const WD = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
const TITLE = { day: 'اختر اليوم', week: 'اختر الأسبوع', month: 'اختر الشهر', year: 'اختر السنة' };
export function pickPeriod(r) {
  return new Promise((done) => {
    const T = iso(), now = new Date(), sel = parse(r.from);
    let view = r.kind === 'month' || r.kind === 'year' ? sel.getFullYear() : `${r.from.slice(0, 7)}`, out = null;
    const d = document.createElement('dialog'); d.className = 'picker'; d.setAttribute('aria-label', TITLE[r.kind]);
    document.body.append(d);
    const draw = () => {
      let head = '', grid = '';
      if (r.kind === 'day' || r.kind === 'week') {
        const first = `${view}-01`, start = addDays(first, -parse(first).getDay()), wk = r.kind === 'week';
        const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter((x, i) => i < 35 || x.startsWith(view));
        head = h`<button type="button" class="ib" data-m="-1" aria-label="الشهر السابق">${icon('next')}</button><b>${dMonth(first)}</b><button type="button" class="ib" data-m="1" aria-label="الشهر التالي" ${raw(view >= T.slice(0, 7) ? 'disabled' : '')}>${icon('prev')}</button>`;
        grid = h`<div class="days ${wk ? 'wk' : ''}">${WD.map((w) => h`<span>${w}</span>`)}${cells.map((x) => h`<button type="button" data-d="${x}" class="${x.startsWith(view) ? '' : 'o'} ${x === T ? 'now' : ''}" aria-pressed="${x >= r.from && x <= r.to ? 'true' : 'false'}" aria-label="${dFull(x)}" ${raw(x > T ? 'disabled' : '')}>${+x.slice(8)}</button>`)}</div>`;
      } else if (r.kind === 'month') {
        head = h`<button type="button" class="ib" data-y="-1" aria-label="السنة السابقة">${icon('next')}</button><b>${String(view)}</b><button type="button" class="ib" data-y="1" aria-label="السنة التالية" ${raw(view >= now.getFullYear() ? 'disabled' : '')}>${icon('prev')}</button>`;
        grid = h`<div class="mgrid">${Array.from({ length: 12 }, (_, m) => { const k = `${view}-${String(m + 1).padStart(2, '0')}`; return h`<button type="button" data-d="${k}-01" aria-pressed="${r.from.startsWith(k) ? 'true' : 'false'}" class="${T.startsWith(k) ? 'now' : ''}" ${raw(k > T.slice(0, 7) ? 'disabled' : '')}>${dMon(`${k}-01`)}</button>`; })}</div>`;
      } else {
        const y0 = now.getFullYear();
        grid = h`<div class="mgrid">${Array.from({ length: 9 }, (_, i) => y0 - 8 + i).map((y) => h`<button type="button" data-d="${y}-01-01" aria-pressed="${r.from.startsWith(String(y)) ? 'true' : 'false'}" class="${y === y0 ? 'now' : ''}">${String(y)}</button>`)}</div>`;
      }
      d.innerHTML = h`<header><h2>${TITLE[r.kind]}</h2><button type="button" class="ib" data-x aria-label="إغلاق">${icon('x')}</button></header>
        <div class="mb">${head && h`<div class="nav">${head}</div>`}${grid}</div>
        <footer><button type="button" class="btn line" data-d="${T}">${r.kind === 'day' ? 'اليوم' : r.kind === 'week' ? 'هذا الأسبوع' : r.kind === 'month' ? 'هذا الشهر' : 'هذه السنة'}</button><button type="button" class="btn line" data-x>إلغاء</button></footer>`.s;
    };
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if ('x' in b.dataset) return d.close();
      if (b.dataset.m) { const x = parse(`${view}-01`); x.setMonth(x.getMonth() + +b.dataset.m); view = iso(x).slice(0, 7); return draw(); }
      if (b.dataset.y) { view += +b.dataset.y; return draw(); }
      if (b.dataset.d) {
        const x = parse(b.dataset.d), t0 = parse(T);
        out = r.kind === 'day' ? Math.round((x - t0) / 864e5)
          : r.kind === 'week' ? Math.round((parse(addDays(b.dataset.d, -x.getDay())) - parse(addDays(T, -t0.getDay()))) / 6048e5)
            : r.kind === 'month' ? (x.getFullYear() - t0.getFullYear()) * 12 + x.getMonth() - t0.getMonth() : x.getFullYear() - t0.getFullYear();
        d.close();
      }
    });
    d.addEventListener('close', () => { d.remove(); done(out == null ? null : Math.min(0, out)); });
    draw(); d.showModal();
  });
}
export function buckets(r) {     // أعمدة الرسم: أيام أو أشهر
  if (r.kind === 'year') return Array.from({ length: 12 }, (_, m) => { const k = `${r.from.slice(0, 4)}-${String(m + 1).padStart(2, '0')}`; return { key: k, label: dMon(`${k}-01`) }; });
  const o = []; for (let d = r.from; d <= r.to; d = addDays(d, 1)) o.push({ key: d, label: dShort(d) }); return o;
}
export const series = (bs, rows) => bs.map((b) => sum(rows.filter((x) => x.date.startsWith(b.key))));

// ---- رسائل ----
export function toast(msg, bad) {
  $$('.toast').forEach((x) => x.remove());
  const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', bad ? 'alert' : 'status'); t.textContent = msg;
  // داخل النافذة المفتوحة حتى تظهر فوقها
  ($$('dialog[open]').pop() || document.body).append(t); setTimeout(() => t.remove(), bad ? 6000 : 3200);
}
export function errText(e) {
  const m = e?.message || String(e);
  const map = [['Invalid login', 'البريد أو كلمة المرور غير صحيحة'], ['Email not confirmed', 'أكّد بريدك من الرسالة التي وصلتك ثم سجّل الدخول'], ['already registered', 'هذا البريد مسجل مسبقاً، سجّل الدخول'],
    ['products_code_once', 'هذا الكود مستخدم لمنتج آخر'], ['row-level security', 'لا تملك صلاحية لهذه العملية'], ['permission denied', 'لا تملك صلاحية لهذه العملية'], ['Failed to fetch', 'لا يوجد اتصال بالإنترنت، حاول مرة أخرى'],
    ['NetworkError', 'لا يوجد اتصال بالإنترنت، حاول مرة أخرى'], ['Load failed', 'لا يوجد اتصال بالإنترنت، حاول مرة أخرى'], ['rate limit', 'محاولات كثيرة، انتظر قليلاً'], ['Password should', 'كلمة المرور ضعيفة، استخدم 8 أحرف على الأقل'],
    ['should be different', 'اختر كلمة مرور مختلفة عن السابقة'], ['JWT', 'انتهت الجلسة، سجّل الدخول من جديد']];
  return map.find(([k]) => m.includes(k))?.[1] || (/[\u0600-\u06FF]/.test(m) ? m : 'تعذر تنفيذ العملية: ' + m);
}

// ---- نافذة بنموذج. submit يستلم القيم، والخطأ يظهر داخل النافذة ----
export function modal({ title, body, ok = 'حفظ', submit, wide, danger, setup, cancel = 'إلغاء' }) {
  return new Promise((done) => {
    const d = document.createElement('dialog'); if (wide) d.className = 'wide';
    d.setAttribute('aria-label', title);
    d.innerHTML = h`<form method="dialog" novalidate><header><h2>${title}</h2><button type="button" class="ib" data-x aria-label="إغلاق">${icon('x')}</button></header>
      <div class="mb">${body}</div><p class="err" role="alert" hidden></p>
      <footer>${ok && h`<button class="btn ${danger ? 'danger' : 'ink'}" type="submit">${ok}</button>`}<button type="button" class="btn line" data-x>${cancel}</button></footer></form>`.s;
    document.body.append(d);
    let result; const f = $('form', d), er = $('.err', d);
    const close = () => { d.close(); };
    d.addEventListener('close', () => { d.remove(); done(result); });
    $$('[data-x]', d).forEach((b) => { b.onclick = close; });
    f.onsubmit = async (e) => {
      e.preventDefault(); er.hidden = true;
      const bad = $$('input,select,textarea', f).find((x) => !x.checkValidity());
      if (bad) { er.textContent = bad.validity.valueMissing ? `أكمل الحقل: ${bad.closest('label')?.firstChild?.textContent.trim() || ''}` : 'تحقق من القيمة المدخلة'; er.hidden = false; bad.focus(); return; }
      const b = $('[type=submit]', f); b.disabled = true; b.classList.add('busy');
      try { result = (await submit?.(Object.fromEntries(new FormData(f)), d)) ?? true; close(); }
      catch (x) { er.textContent = errText(x); er.hidden = false; }
      b.disabled = false; b.classList.remove('busy');
    };
    numeric(d); setup?.(d, close); d.showModal();
  });
}
export const confirmBox = (title, text, ok, danger = true) => modal({ title, body: h`<p>${text}</p>`, ok, danger, submit: () => true });
// حقول المبالغ تقبل الأرقام العربية
export function numeric(root) {
  root.addEventListener('input', (e) => { if (e.target.matches('[inputmode=decimal]')) { const v = digits(e.target.value).replace(/[^\d.]/g, ''); if (v !== e.target.value) e.target.value = v; } });
}
export const field = (label, name, o = {}) => h`<label class="${o.cls || ''}">${label}${o.options
  ? h`<select name="${name}">${Object.entries(Array.isArray(o.options) ? Object.fromEntries(o.options.map((x) => [x, x])) : o.options).map(([k, v]) => h`<option value="${k}" ${raw(String(o.value) === k ? 'selected' : '')}>${v}</option>`)}</select>`
  : o.area ? h`<textarea name="${name}" rows="${o.area}" placeholder="${o.ph || ''}">${o.value}</textarea>`
  : h`<input name="${name}" value="${o.value ?? ''}" type="${o.type || 'text'}" ${raw(o.num ? 'inputmode="decimal" pattern="\\d+(\\.\\d{1,2})?" dir="ltr"' : '')} ${raw(o.req ? 'required' : '')} ${raw(o.attr || '')} placeholder="${o.ph || ''}">`}</label>`;

// ---- جدول يتحول لبطاقات على الجوال ----
export const table = (cols, rows, empty) => rows.length
  ? h`<div class="tw"><table><thead><tr>${cols.map((c) => h`<th class="${c.n ? 'n' : ''}">${c.t}</th>`)}</tr></thead><tbody>${rows.map((r) => h`<tr>${cols.map((c) => h`<td class="${(c.n ? 'n ' : '') + (c.cls || '')}" data-l="${c.t}">${c.f(r)}</td>`)}</tr>`)}</tbody></table></div>`
  : h`<p class="empty">${empty}</p>`;
export const seg = (name, opts, v) => h`<div class="seg" role="group">${Object.entries(opts).map(([k, t]) => h`<button type="button" data-do="${name}" data-v="${k}" aria-pressed="${k === v ? 'true' : 'false'}">${t}</button>`)}</div>`;
export const bars = (list, total) => h`<div class="bars">${list.map(([k, v]) => h`<div><span>${k}</span><b>${money(v)}</b><i><u style="width:${Math.max(2, v / (total || 1) * 100)}%"></u></i></div>`)}</div>`;

// ---- رسم خطي للدخل والصرف (الزمن من اليمين لليسار) ----
export function lineChart(el, labels, ss) {
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight || 190; if (!W) return;
    const mx = Math.max(1, ...ss.flatMap((s) => s.data)), n = labels.length, rtl = document.documentElement.dir !== 'ltr', x = (i) => n < 2 ? W / 2 : rtl ? W - 10 - i * (W - 20) / (n - 1) : 10 + i * (W - 20) / (n - 1), y = (v) => H - 26 - v / mx * (H - 48);
    const path = (d) => d.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const step = Math.ceil(n / Math.max(2, Math.floor(W / 74)));
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="رسم الدخل والصرف">
      ${[0, .5, 1].map((t) => `<line class="grid" x1="0" x2="${W}" y1="${y(mx * t)}" y2="${y(mx * t)}"/>`).join('')}
      <text class="ax" x="${rtl ? W - 2 : 2}" y="${y(mx) - 5}" text-anchor="${rtl ? 'end' : 'start'}">${num(Math.round(mx))}</text>
      ${labels.map((l, i) => i % step ? '' : `<text class="ax" x="${Math.min(W - 24, Math.max(24, x(i)))}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>`).join('')}
      ${ss.map((s) => n < 2 ? `<circle class="${s.cls} dot" cx="${x(0)}" cy="${y(s.data[0])}" r="6"/>` : `<path class="ln ${s.cls}" d="${path(s.data)}"/>`).join('')}
      <g class="hv" hidden><line class="cross" y1="10" y2="${H - 26}"/>${ss.map((s) => `<circle class="${s.cls} dot" r="5"/>`).join('')}</g></svg><div class="tip" hidden></div>`;
    const g = $('.hv', el), tip = $('.tip', el);
    const move = (e) => {
      const px = e.clientX - el.getBoundingClientRect().left, i = n < 2 ? 0 : Math.max(0, Math.min(n - 1, Math.round((rtl ? W - 10 - px : px - 10) / ((W - 20) / (n - 1)))));
      g.removeAttribute('hidden'); tip.hidden = false; $('line', g).setAttribute('x1', x(i)); $('line', g).setAttribute('x2', x(i));
      $$('circle', g).forEach((c, k) => { c.setAttribute('cx', x(i)); c.setAttribute('cy', y(ss[k].data[i])); });
      tip.innerHTML = h`<b>${labels[i]}</b>${ss.map((s) => h`<span><i class="${s.cls}"></i>${s.name} ${money(s.data[i])}</span>`)}`.s;
      tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, x(i) - tip.offsetWidth / 2))}px`;
    };
    el.onpointermove = move; el.onpointerdown = move; el.onpointerleave = () => { g.setAttribute('hidden', ''); tip.hidden = true; };
  };
  new ResizeObserver(draw).observe(el);
}

// ---- ملفات ----
export async function saveFile(blob, filename) {
  if (window.claude?.use) {
    const d = await window.claude.use('downloads');
    if (!d) throw new Error('التنزيل غير متاح في هذه المعاينة');
    return d.save({ filename, data: blob });
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// تصغير صورة الفاتورة قبل الرفع
export async function shrink(file) {
  if (file.type === 'application/pdf') { if (file.size > 3e6) throw new Error('ملف PDF أكبر من 3 ميجابايت، صوّر الفاتورة بدلاً منه'); return file; }
  // الأجهزة القديمة (مثل آيباد بنظام قديم) لا تدعم createImageBitmap، فنفتح الصورة بعنصر img بدلاً منها
  let b = null;
  if (window.createImageBitmap) { try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { b = null; } }
  if (!b) {
    const url = URL.createObjectURL(file);
    try { b = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); }
    catch { URL.revokeObjectURL(url); throw new Error('تعذر فتح الصورة، استخدم JPG أو PNG'); }
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const W = b.naturalWidth || b.width, H = b.naturalHeight || b.height;
  const k = Math.min(1, 1800 / Math.max(W, H)), c = document.createElement('canvas');
  c.width = Math.round(W * k); c.height = Math.round(H * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  return new Promise((r) => {
    if (c.toBlob) c.toBlob((x) => r(x || dataBlob(c.toDataURL('image/jpeg', .85))), 'image/jpeg', .85);
    else r(dataBlob(c.toDataURL('image/jpeg', .85)));
  });
}
const dataBlob = (u) => { const s = atob(u.split(',')[1]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' }); };
export const b64 = (blob) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });
export function printHTML(html) {
  if (window.claude?.use) { modal({ title: 'معاينة الطباعة', body: h`<p class="hint">الطباعة تعمل في الموقع بعد نشره، وهذا شكل الصفحة.</p><div class="paper">${html}</div>`, ok: '', cancel: 'إغلاق', wide: true }); return; }
  let p = $('#print'); if (!p) { p = document.createElement('div'); p.id = 'print'; document.body.append(p); }
  p.innerHTML = val(html); window.print();
}

// ---- البحث داخل الجداول والترتيب حسب وقت الإدخال ----
let asc = (() => { try { return localStorage.getItem('order') !== 'desc'; } catch { return true; } })();
const stamp = (r) => r.created_at || '';
export const byEntry = (rows) => [...rows].sort((a, b) => (asc ? 1 : -1) * (stamp(a) < stamp(b) ? -1 : stamp(a) > stamp(b) ? 1 : 0));
// يوحّد الهمزات والتاء المربوطة والأرقام العربية حتى يجد البحث الكلمة بأي كتابة
export const fold = (s) => digits(String(s ?? '')).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652ـ]/g, '');
const sortLabel = () => asc ? 'الترتيب: الأقدم أولاً' : 'الترتيب: الأحدث أولاً';
export const searchBar = (q) => h`<div class="tools"><input type="search" id="q" value="${q || ''}" placeholder="ابحث بأي حرف أو رقم: الوصف، المورّد، المبلغ، الفاتورة…" aria-label="بحث في الجدول" autocomplete="off"><button type="button" class="btn line sm" data-do="sort" id="sort">${sortLabel()}</button></div><p class="qn" id="qn" role="status"></p><div id="tb"></div>`;
// text(row) يعيد كل ما يمكن البحث فيه، و render(rows) يرسم الجدول
export function liveTable(el, st, rows, text, render, total) {
  const index = new Map(rows.map((r) => [r, fold(text(r).join(' '))]));
  const draw = () => {
    const words = fold(st.q).split(/\s+/).filter(Boolean), f = byEntry(rows).filter((r) => words.every((w) => index.get(r).includes(w)));
    $('#tb', el).innerHTML = render(f).s;
    $('#qn', el).textContent = words.length ? `${num(f.length)} نتيجة${total && f.length ? `، مجموعها ${moneyText(total(f))}` : ''}` : '';
    $('#sort', el).textContent = sortLabel();
  };
  const i = $('#q', el); i.oninput = () => { st.q = i.value; draw(); };
  draw();
  return { sort: () => { asc = !asc; try { localStorage.setItem('order', asc ? 'asc' : 'desc'); } catch { /* غير متاح */ } draw(); } };
}
