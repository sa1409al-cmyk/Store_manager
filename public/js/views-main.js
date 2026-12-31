// الرئيسية، التقارير، الموظفون والإعدادات، واعتماد المشاريع
import { $, h, raw, icon, shape, num, money, sum, group, METHODS, CUR, iso, parse, addDays, range, buckets, series, dShort, dLong, dMonth, dFull, hijri, modal, confirmBox, toast, errText, field, table, seg, bars, lineChart, saveFile, printHTML } from './ui.js';
import { KINDS, rangeBar, rangeActs } from './views-money.js';
import { STATUS } from './views-orders.js';
import { workbook } from './xlsx.js';

export const PERMS = {
  income: ['يسجّل الدخل', 'يدخل المبيعات يدوياً أو بالقراءة الذكية، ويرى ما سجّله'],
  goods: ['يبيع ويستلم البضاعة', 'البيع من صفحة البيع، والاستلام والتالف، وإضافة منتجات'],
  income_all: ['يرى كل الدخل', 'لا ما سجّله هو فقط'],
  income_edit: ['يعدّل ويحذف الدخل', 'ويسجّل بتاريخ قديم'],
  expenses_view: ['يرى الصرف', 'العمليات وصور الفواتير، بلا تعديل'],
  expenses_edit: ['يدير الصرف', 'يضيف ويصوّر الفواتير ويعتمد ويعدّل ويحذف'],
  goods_manage: ['يدير البضاعة', 'يعدّل المنتجات والأسعار ويجرد ويرى سعر التكلفة'],
  orders: ['يدير الطلبات', 'طلبات المواسم والدفعات والتسليم'],
  reports: ['يرى الرئيسية والتقارير', 'ومعها كل الدخل والصرف للقراءة، وتنزيل ملفات Excel'],
};
const st = { kind: 'month', off: 0, cal: 0, day: null }, rp = { kind: 'month', off: 0 };
const SERIES = (i, e) => [{ name: 'الدخل', cls: 's1', data: i }, { name: 'الصرف', cls: 's2', data: e }];
const legend = h`<p class="lg"><span><i class="s1"></i>الدخل</span><span><i class="s2"></i>الصرف</span></p>`;

// بطاقة مؤشر: أيقونة وعنوان، الرقم والتغيّر، ورسم صغير بجانبه
const pct = (a, b) => b ? Math.round((a - b) / Math.abs(b) * 100) : null;
const SINCE = { day: 'عن أمس', week: 'عن الأسبوع الماضي', month: 'عن الشهر الماضي', year: 'عن العام الماضي' };
function mini(vals, kind) {
  const v = vals.slice(-10); if (v.length < 2) return '';
  const W = 104, H = 56, n = v.length, mx = Math.max(...v.map(Math.abs), 1), last = n - 1;
  if (kind === 'line') {
    const x = (i) => 6 + i * (W - 12) / (n - 1), y = (a) => H - 8 - Math.max(a, 0) / mx * (H - 16), pts = v.map((a, i) => `${x(i).toFixed(1)},${y(a).toFixed(1)}`);
    return `<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true"><line class="mk" x1="${x(last)}" x2="${x(last)}" y1="2" y2="${H - 2}"/><polyline points="${pts.join(' ')}"/>${pts.map((p, i) => `<circle class="${i === last ? 'on' : ''}" cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="${i === last ? 3.6 : 2.4}"/>`).join('')}</svg>`;
  }
  const bw = Math.min(10, (W - 4) / n * .62), gap = (W - bw * n) / Math.max(n - 1, 1);
  if (kind === 'wave') {
    return `<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true">${v.map((a, i) => { const hh = Math.max(4, Math.abs(a) / mx * (H - 8)); return `<rect class="${i === last ? 'on' : ''}" x="${(i * (bw + gap)).toFixed(1)}" y="${((H - hh) / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" rx="${(bw / 2).toFixed(1)}"/>`; }).join('')}<line class="mk" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/></svg>`;
  }
  return `<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true">${v.map((a, i) => { const hh = Math.max(5, Math.max(a, 0) / mx * (H - 4)); return `<rect class="${i === last ? 'on' : ''}" x="${(i * (bw + gap)).toFixed(1)}" y="${(H - hh).toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" rx="${(bw / 2).toFixed(1)}"/>`; }).join('')}</svg>`;
}
// مؤشر دائري: نسبة من 0 إلى 100 (السالب يظهر أحمر)
const ring = (p) => { const v = Math.max(-100, Math.min(100, p)), C = 2 * Math.PI * 22; return `<svg class="ring ${v < 0 ? 'neg' : ''}" viewBox="0 0 56 56" role="img" aria-label="${Math.round(p)}%"><circle class="tk" cx="28" cy="28" r="22"/><circle class="vl" cx="28" cy="28" r="22" stroke-dasharray="${(Math.abs(v) / 100 * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 28 28)"/><text x="28" y="32" text-anchor="middle">${Math.round(p)}%</text></svg>`; };
export const kpiCard = ({ title, ic, value, ch, since, note, vals, kind = 'bars', hero, gauge }) => h`<section class="card kc ${hero ? 'beige' : ''}"><div class="kh"><span class="ki">${icon(ic)}</span><h2>${title}</h2></div><div class="kb"><div><p class="kv">${value}</p><p class="tr">${ch == null ? note : h`<b class="${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '▲' : '▼'} ${num(Math.abs(ch))}%</b> ${since}`}</p></div>${raw(gauge != null ? ring(gauge) : mini(vals || [], kind))}</div></section>`;

export async function home(ctx, el) {
  const { store, pid, project } = ctx, r = range(st.kind, 0), T = iso(), el_ = (parse(T) - parse(r.from)) / 864e5;
  // المقارنة مع نفس عدد الأيام من الفترة السابقة
  const pr = range(st.kind, -1), pTo = [addDays(pr.from, Math.round(el_)), pr.to].sort()[0];
  const [inc, exp, pin, dr, prods, mv, ords, pex] = await Promise.all([
    store.list('income', { project: pid, from: r.from, to: r.to }), store.list('expenses', { project: pid, from: r.from, to: r.to, eq: { status: 'approved' } }), store.list('income', { project: pid, from: pr.from, to: pTo }),
    store.list('expenses', { project: pid, eq: { status: 'draft' }, dateCol: 'created_at' }), store.list('products', { project: pid, eq: { active: true }, dateCol: 'created_at' }), store.list('stock_moves', { project: pid, from: r.from, to: r.to }), store.list('orders', { project: pid, dateCol: 'due_date', asc: true }), store.list('expenses', { project: pid, from: pr.from, to: pTo, eq: { status: 'approved' } })]);
  const ti = sum(inc), te = sum(exp), tp = sum(pin), ch = tp ? Math.round((ti - tp) / tp * 100) : null, low = prods.filter((p) => p.track !== false && +p.qty <= +p.min_qty).sort((a, b) => a.qty / (a.min_qty || 1) - b.qty / (b.min_qty || 1));
  const open = ords.filter((o) => !['delivered', 'cancelled'].includes(o.status)), pn = Object.fromEntries(prods.map((p) => [p.id, p.name])), top = group(mv.filter((m) => ['sale', 'return'].includes(m.type) && pn[m.product_id]), (m) => pn[m.product_id], (m) => -m.delta).filter((x) => x[1] > 0).slice(0, 5);
  const hr = new Date().getHours(), bs = buckets(r).filter((b) => b.key <= T), meth = group(inc, (x) => METHODS[x.method]).slice(0, 3), te0 = sum(pex);
  const si = series(bs, inc), se = series(bs, exp), cnt = bs.map((b) => inc.filter((x) => x.date.startsWith(b.key)).length), since = SINCE[st.kind], none = 'لا توجد فترة سابقة للمقارنة';
  const c0 = parse(T); c0.setDate(1); c0.setMonth(c0.getMonth() + st.cal); const ym = iso(c0).slice(0, 7), start = addDays(`${ym}-01`, -c0.getDay()), sel = st.day, list = sel ? ords.filter((o) => o.due_date === sel && o.status !== 'cancelled') : open.slice(0, 4);
  const cmp = { day: 'أمس', week: 'الأسبوع الماضي حتى مثل هذا اليوم', month: 'الشهر الماضي حتى مثل هذا اليوم', year: 'العام الماضي حتى مثل هذا اليوم' }[st.kind];
  el.innerHTML = h`<div class="home ${ctx.can('orders') ? '' : 'solo'}"><header class="ph"><div><h1>${hr < 12 ? 'صباح الخير' : 'مساء الخير'}، ${project.person}</h1><p>${ctx.can('orders') && (open.length ? `${num(open.length)} طلبات مفتوحة، أقربها ${dLong(open[0].due_date)}.` : 'لا توجد طلبات مفتوحة.')}${dr.length > 0 && ctx.can('expenses_edit') && h` <a href="#expenses">${num(dr.length)} فاتورة بانتظار اعتمادك</a>`}</p></div>${seg('kind', { ...KINDS, day: 'اليوم' }, st.kind)}</header>
    <div class="krow">
      ${kpiCard({ hero: 1, title: 'الدخل', ic: 'income', value: money(ti), ch, since, note: none, vals: si })}
      ${kpiCard({ title: 'الصرف', ic: 'expenses', value: money(te), ch: pct(te, te0), since, note: exp.length ? `الأعلى: ${group(exp, (x) => x.category)[0][0]}` : 'لا يوجد صرف معتمد بعد', vals: se })}
      ${kpiCard({ title: 'صافي الربح', ic: 'reports', value: money(ti - te), ch: pct(ti - te, tp - te0), since, note: ti ? `${num(Math.round((ti - te) / ti * 100))}% من الدخل` : 'الدخل ناقص الصرف المعتمد', gauge: ti ? (ti - te) / ti * 100 : null })}
      ${kpiCard({ title: 'متوسط العملية', ic: 'tag', value: money(inc.length ? ti / inc.length : 0), ch: pin.length && inc.length ? pct(ti / inc.length, tp / pin.length) : null, since, note: `${num(inc.length)} عملية`, vals: si.map((a, i) => cnt[i] ? a / cnt[i] : 0), kind: 'wave' })}
    </div>
    <div class="hm"><div class="kpi">
      <section class="card leaf k2"><div class="hd"><h2>الدخل والصرف</h2>${legend}</div><div class="chart" id="ch"></div></section>
      <section class="card leaf k8"><h2>حسب طريقة الدفع</h2>${meth.length ? bars(meth, ti) : h`<p>لا يوجد دخل</p>`}</section>
      <section class="card leaf k6"><div class="hd"><h2>قارب على النفاد</h2>${project.role !== 'viewer' && h`<a href="#goods">المخزون</a>`}</div>${low.length ? h`<ul class="rows">${low.slice(0, 5).map((p) => h`<li><span>${p.name}</span><b>${num(p.qty)} <small>من ${num(p.min_qty)}</small></b></li>`)}</ul>` : h`<p>كل الكميات فوق الحد الأدنى.</p>`}</section>
      <section class="card leaf k7"><div class="hd"><h2>الأكثر مبيعاً</h2><span>بالكمية</span></div>${top.length ? h`<ul class="rows">${top.map(([k, v]) => h`<li><span>${k}</span><b>${num(v)}</b></li>`)}</ul>` : h`<p>تظهر هنا بعد أول بيع بالمسح.</p>`}</section>
    </div></div>
    ${ctx.can('orders') && h`<aside class="side2"><section class="card lilac cal"><div class="nav"><button class="ib" data-do="cal" data-v="-1" aria-label="الشهر السابق">${icon('next')}</button><b>${dMonth(`${ym}-01`)}</b><button class="ib" data-do="cal" data-v="1" aria-label="الشهر التالي">${icon('prev')}</button></div>
      <div class="days">${['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'].map((d) => h`<span>${d}</span>`)}${Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter((d, i) => i < 35 || d.startsWith(ym) || addDays(d, -(i % 7)).startsWith(ym)).map((d) => { const k = ords.filter((o) => o.due_date === d && o.status !== 'cancelled').length; return h`<button data-do="day" data-v="${d}" class="${d.startsWith(ym) ? '' : 'o'} ${d === T ? 'now' : ''} ${k ? 'has' : ''}" aria-pressed="${d === sel ? 'true' : 'false'}" aria-label="${dFull(d)}${k ? `، ${k} طلبات` : ''}">${+d.slice(8)}</button>`; })}</div></section>
      <div class="hd"><h2>${sel ? `طلبات ${dShort(sel)}` : 'أقرب الطلبات'}</h2><a href="#orders">كل الطلبات</a></div>
      ${list.length ? h`<ol class="tl">${list.map((o) => h`<li class="${o.status}"><time>${dShort(o.due_date)}<small>${o.due_time || ''}</small></time><a href="#orders"><b>${o.customer}</b><span>${(o.items || []).map((i) => `${num(i.qty)} × ${i.name}`).join('، ')}</span><small>${STATUS[o.status]}، ${o.season}</small></a></li>`)}</ol>` : h`<p class="empty">لا توجد طلبات ${sel ? 'في هذا اليوم' : 'قادمة'}.</p>`}</aside>`}</div>`.s;
  lineChart($('#ch', el), bs.map((b) => b.label), SERIES(si, se));
  return { kind: (d) => { st.kind = d.v; ctx.redraw(); }, cal: (d) => { st.cal += +d.v; ctx.redraw(); }, day: (d) => { st.day = st.day === d.v ? null : d.v; ctx.redraw(); } };
}

export async function reports(ctx, el) {
  const { store, pid, project } = ctx, r = range(rp.kind, rp.off), q = { project: pid, from: r.from, to: r.to, asc: true };
  const [inc, exp] = await Promise.all([store.list('income', q), store.list('expenses', { ...q, eq: { status: 'approved' } })]);
  const ti = sum(inc), te = sum(exp), bs = buckets(r), si = series(bs, inc), se = series(bs, exp), upto = bs.filter((b) => b.key <= iso()).length || bs.length, gi = group(inc, (x) => x.category), ge = group(exp, (x) => x.category), title = { week: 'التقرير الأسبوعي', month: 'التقرير الشهري', year: 'التقرير السنوي', day: 'التقرير اليومي' }[rp.kind];
  const body = bs.map((b, i) => ({ ...b, i: si[i], e: se[i] })).filter((b) => b.i || b.e);
  const period = table([{ t: rp.kind === 'year' ? 'الشهر' : 'اليوم', f: (b) => b.label }, { t: 'الدخل', n: 1, f: (b) => money(b.i) }, { t: 'الصرف', n: 1, f: (b) => money(b.e) }, { t: 'الصافي', n: 1, f: (b) => h`<b>${money(b.i - b.e)}</b>` }], body, 'لا توجد بيانات في هذه الفترة.');
  el.innerHTML = h`<header class="ph"><h1>التقارير</h1><div class="row"><button class="btn beige" data-do="xlsx">${icon('down')} ملف Excel</button><button class="btn line" data-do="print">${icon('print')} طباعة أو PDF</button></div></header>
    ${rangeBar(r)}<div class="krow k3w">${kpiCard({ hero: 1, title: 'الدخل', ic: 'income', value: money(ti), note: `${num(inc.length)} عملية`, vals: si.slice(0, upto) })}${kpiCard({ title: 'الصرف', ic: 'expenses', value: money(te), note: `منه ضريبة ${num(sum(exp, (x) => x.vat))}`, vals: se.slice(0, upto) })}${kpiCard({ title: 'صافي الربح', ic: 'reports', value: money(ti - te), note: ti ? `${num(Math.round((ti - te) / ti * 100))}% من الدخل` : 'الدخل ناقص الصرف المعتمد', gauge: ti ? (ti - te) / ti * 100 : null })}</div>
    <section class="card leaf"><div class="hd"><h2>${title}</h2>${legend}</div><div class="chart" id="ch"></div></section>
    <div class="g2"><section class="card leaf"><h2>الدخل حسب التصنيف</h2>${gi.length ? bars(gi, ti) : h`<p>لا يوجد دخل</p>`}</section><section class="card leaf"><h2>الصرف حسب التصنيف</h2>${ge.length ? bars(ge, te) : h`<p>لا يوجد صرف</p>`}</section></div>
    <section class="card deep"><h2>${rp.kind === 'year' ? 'ملخص الأشهر' : 'ملخص الأيام'}</h2>${period}</section>`.s;
  lineChart($('#ch', el), bs.map((b) => b.label), SERIES(si, se));
  const D = { type: 'date', w: 13 }, M = { type: 'money', w: 14 }, full = `${title} — ${project.name} — ${r.label}`;
  return {
    ...rangeActs(rp, ctx),
    xlsx: async () => {
      const n = body.length, blob = workbook([
        { name: 'الملخص', title: full, plain: 1, cols: [{ t: rp.kind === 'year' ? 'الشهر' : 'اليوم', w: 22 }, { t: 'الدخل', ...M }, { t: 'الصرف', ...M }, { t: 'الصافي', ...M }], rows: body.map((b, i) => [b.label, b.i, b.e, { f: `B${i + 4}-C${i + 4}`, v: b.i - b.e }]), totals: n ? [1, 2] : null },
        { name: 'الدخل', title: `الدخل — ${project.name} — ${r.label}`, cols: [{ t: 'التاريخ', ...D }, { t: 'الوصف', w: 42 }, { t: 'التصنيف', w: 16 }, { t: 'طريقة الدفع', w: 14 }, { t: 'المبلغ', ...M }], rows: inc.map((x) => [x.date, x.description, x.category, METHODS[x.method], x.amount]), totals: [4] },
        { name: 'الصرف', title: `الصرف — ${project.name} — ${r.label}`, cols: [{ t: 'التاريخ', ...D }, { t: 'المورّد', w: 24 }, { t: 'رقم الفاتورة', w: 15 }, { t: 'الوصف', w: 36 }, { t: 'التصنيف', w: 18 }, { t: 'طريقة الدفع', w: 14 }, { t: 'الضريبة', ...M }, { t: 'الإجمالي', ...M }], rows: exp.map((x) => [x.date, x.vendor, x.invoice_no, x.description, x.category, METHODS[x.method], x.vat, x.amount]), totals: [6, 7] }]);
      try { await saveFile(blob, `report_${rp.kind}_${r.from}.xlsx`); } catch (e) { if (e?.code !== 'declined') toast(errText(e), 1); }
    },
    print: () => printHTML(h`<h1>${project.name}</h1><h2>${title}: ${r.label}</h2><p>الدخل ${money(ti)} — الصرف ${money(te)} — الصافي <b>${money(ti - te)}</b></p>${period}<h2>الدخل حسب التصنيف</h2>${table([{ t: 'التصنيف', f: (x) => x[0] }, { t: 'المبلغ', n: 1, f: (x) => money(x[1]) }], gi, 'لا يوجد')}<h2>الصرف حسب التصنيف</h2>${table([{ t: 'التصنيف', f: (x) => x[0] }, { t: 'المبلغ', n: 1, f: (x) => money(x[1]) }], ge, 'لا يوجد')}`),
  };
}

export async function settings(ctx, el) {
  const { store, pid, project } = ctx, mem = await store.list('members', { project: pid, dateCol: 'created_at', asc: true }), staff = mem.filter((m) => m.role !== 'manager');
  el.innerHTML = h`<header class="ph"><h1>الموظفون والإعدادات</h1></header><div class="g2">
    <section class="card lilac">${shape('flower')}<h2>المشروع</h2><form id="pf">${field('اسمك كما يظهر في الموقع', 'person', { req: 1, value: project.person, attr: 'maxlength="60"' })}${field('اسم المشروع', 'name', { req: 1, value: project.name, attr: 'minlength="2" maxlength="60"' })}${field('العملة', 'currency', { options: Object.fromEntries(Object.entries(CUR).map(([k, v]) => [k, `${k}  ${v}`])), value: project.currency })}<button class="btn ink" type="submit">حفظ</button></form></section>
    <section class="card leaf"><h2>صلاحيات الموظفين</h2><p>الموظف الجديد يبدأ بتسجيل الدخل والبيع والاستلام. اضغط «الصلاحيات» بجانب أي موظف لتزيد أو تزيل ما يقدر يسويه. والمشاهد يرى الرئيسية والتقارير فقط، ولا يُدخل أو يعدّل أي شيء.</p><ul class="plain">${Object.values(PERMS).slice(0, 4).map(([t]) => h`<li>${icon('key')} ${t}</li>`)}<li>${icon('plus')} وغيرها</li></ul></section></div>
    <section class="card deep"><div class="hd"><h2>الموظفون والمشاهدون</h2><div class="row"><button class="btn beige sm" data-do="add">${icon('plus')} إضافة موظف</button><button class="btn line sm" data-do="addv">${icon('plus')} إضافة مشاهد</button></div></div>${table([{ t: 'الاسم', cls: 'grow', f: (m) => h`<b>${m.display_name}</b>` }, { t: 'البريد', f: (m) => h`<bdi dir="ltr">${m.email}</bdi>` }, { t: 'الحالة', f: (m) => h`<span class="tag ${m.active ? 'on' : ''}">${m.active ? 'فعّال' : 'موقوف'}</span>` }, { t: 'الصلاحيات', f: (m) => m.role === 'viewer' ? h`<span class="tag">مشاهد: الرئيسية والتقارير</span>` : m.perms?.length ? h`<span class="perms">${m.perms.map((p) => h`<span class="tag">${PERMS[p]?.[0] || p}</span>`)}</span>` : h`<small>الأساسية فقط</small>` }, { t: '', cls: 'acts', f: (m) => h`${m.role !== 'viewer' && h`<button class="btn ink sm" data-do="perm" data-id="${m.id}">${icon('key')} الصلاحيات</button>`}<button class="btn line sm" data-do="tog" data-id="${m.id}">${m.active ? 'إيقاف' : 'تفعيل'}</button><button class="ib" data-do="pw" data-id="${m.id}" aria-label="تغيير كلمة المرور">${icon('key')}</button>` }], staff, 'لا يوجد موظفون بعد. أضف أول موظف ببريده وكلمة مرور.')}</section>`.s;
  $('#pf', el).onsubmit = async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); if (v.name.trim().length < 2) { toast('اسم المشروع حرفان على الأقل', 1); return; } if (!v.person.trim()) { toast('اكتب اسمك', 1); return; } try { if (v.person.trim() !== project.person) await store.rpc('set_my_name', { p_project: pid, p_name: v.person.trim() }); await store.update('projects', pid, { name: v.name.trim(), currency: v.currency }); toast('تم الحفظ'); await ctx.reload(); } catch (x) { toast(errText(x), 1); } };
  const pw = field('كلمة المرور', 'password', { req: 1, attr: 'minlength="8" dir="ltr" autocomplete="new-password"', ph: '8 أحرف على الأقل' }), f = (id) => mem.find((m) => m.id === id);
  const addAcc = async (viewer) => { if (await modal({ title: viewer ? 'إضافة مشاهد' : 'إضافة موظف', ok: 'إنشاء الحساب', body: h`<div class="fg">${field('الاسم', 'name', { req: 1 })}${field('البريد', 'email', { req: 1, type: 'email', attr: 'dir="ltr" autocomplete="off"' })}</div>${pw}<p class="hint">${viewer ? 'المشاهد يرى الرئيسية والتقارير فقط، ولا يُدخل أو يعدّل أي شيء. أعطه البريد وكلمة المرور ليدخل بهما.' : 'أعطِ الموظف البريد وكلمة المرور ليدخل بهما مباشرة.'}</p>`, submit: (v) => store.staff({ project: pid, action: 'create', role: viewer ? 'viewer' : 'staff', ...v }) })) { toast(viewer ? 'أضيف المشاهد' : 'أضيف الموظف'); ctx.redraw(); } };
  return {
    add: () => addAcc(false),
    addv: () => addAcc(true),
    perm: async (d) => {
      const m = f(d.id), has = new Set(m.perms || []);
      if (await modal({ title: `الصلاحيات: ${m.display_name}`, ok: 'حفظ الصلاحيات',
        body: h`<p class="hint">علّم ما يقدر الموظف يسويه، وأزل العلامة عمّا لا تريده. تعديل الدخل يشمل تسجيله، وإدارة البضاعة تشمل البيع والاستلام.</p><div class="perm-list">${Object.entries(PERMS).map(([k, [t, s]]) => h`<label class="perm"><input type="checkbox" name="p" value="${k}" ${raw(has.has(k) ? 'checked' : '')}><span><b>${t}</b><small>${s}</small></span></label>`)}</div>`,
        submit: async (_, dlg) => { await store.update('members', m.id, { perms: [...dlg.querySelectorAll('[name=p]:checked')].map((x) => x.value) }); } })) { toast('حُفظت الصلاحيات. تُطبَّق عند تحديث الموظف للصفحة'); ctx.redraw(); }
    },
    tog: async (d) => { const m = f(d.id); try { await store.update('members', m.id, { active: !m.active }); toast(m.active ? 'أُوقف الحساب' : 'فُعّل الحساب'); ctx.redraw(); } catch (e) { toast(errText(e), 1); } },
    pw: async (d) => { const m = f(d.id); if (await modal({ title: `كلمة مرور جديدة: ${m.display_name}`, body: pw, submit: (v) => store.staff({ project: pid, action: 'password', user_id: m.user_id, ...v }) })) toast('تغيّرت كلمة المرور'); },
  };
}

export async function admin(ctx, el) {
  const all = await ctx.store.rpc('admin_projects', {}), S = { pending: 'بانتظار الاعتماد', approved: 'معتمد', rejected: 'مرفوض', suspended: 'موقوف' }, wait = all.filter((p) => p.status === 'pending');
  const btn = (p, s, t, c = 'line') => h`<button class="btn ${c} sm" data-do="set" data-id="${p.id}" data-v="${s}">${t}</button>`;
  el.innerHTML = h`<header class="ph"><div><h1>اعتماد المشاريع</h1><p>ترى هنا بيانات الطلب فقط. دخل وصرف كل مشروع خاص بأصحابه.</p></div></header>
    <section class="card purple">${shape('flower')}<h2>طلبات جديدة (${num(wait.length)})</h2>${wait.length ? h`<div class="drafts">${wait.map((p) => h`<article><div><b>${p.name}</b><span>${p.owner_name}، <bdi dir="ltr">${p.owner_email}</bdi></span><small>${p.phone && h`<bdi dir="ltr">${p.phone}</bdi>، `}${dFull(new Date(p.created_at))}</small></div><div class="row">${btn(p, 'approved', 'اعتماد', 'ink')}${btn(p, 'rejected', 'رفض')}</div></article>`)}</div>` : h`<p>لا توجد طلبات جديدة.</p>`}</section>
    <section class="card deep"><h2>كل المشاريع</h2>${table([{ t: 'المشروع', cls: 'grow', f: (p) => h`<b>${p.name}</b>` }, { t: 'صاحبه', f: (p) => h`${p.owner_name} <small><bdi dir="ltr">${p.owner_email}</bdi></small>` }, { t: 'الموظفون', n: 1, f: (p) => num(p.staff_count) }, { t: 'الحالة', f: (p) => h`<span class="tag ${p.status === 'approved' ? 'on' : ''}">${S[p.status]}</span>` }, { t: '', cls: 'acts', f: (p) => p.status === 'approved' ? btn(p, 'suspended', 'إيقاف') : btn(p, 'approved', 'تفعيل') }], all.filter((p) => p.status !== 'pending'), 'لا توجد مشاريع بعد.')}</section>`.s;
  return { set: async (d) => {
    const p = all.find((x) => x.id === d.id);
    if (d.v !== 'approved' && !(await confirmBox(d.v === 'rejected' ? 'رفض الطلب' : 'إيقاف المشروع', d.v === 'rejected' ? `لن يتمكن «${p.name}» من استخدام النظام.` : `لن يتمكن مدير «${p.name}» وموظفوه من الدخول للبيانات حتى تعيد تفعيله. البيانات تبقى محفوظة.`, d.v === 'rejected' ? 'رفض' : 'إيقاف'))) return;
    try { await ctx.store.rpc('admin_set_status', { p_project: d.id, p_status: d.v }); toast('تم تحديث الحالة'); ctx.redraw(); } catch (e) { toast(errText(e), 1); }
  } };
}
