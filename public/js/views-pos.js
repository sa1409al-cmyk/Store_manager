// صفحة البيع (الكاشير): أزرار المنتجات من البضاعة، أو مبلغ آخر، ثم طريقة الدفع والسند، وإقفال اليوم
import { $, $$, h, icon, confirmBox, num, money, moneyText, sum, METHODS, iso, shopDay, addDays, dShort, dLong, dTime, digits, fold, modal, toast, errText, field, table } from './ui.js';
import { normCode, beep, cameraScan } from './barcode.js';
import { camera, leaveGoods } from './views-goods.js';
import { tr } from './i18n.js';

const st = { pid: null, cart: [], other: [], method: '', disc: '', q: '', cat: '' };
export const expected = (x) => sum([x.opening, x.cash_sales, -x.cash_out], (v) => v);
const diff = (d) => d === 0 ? h`<b class="up">مطابق</b>` : h`<b class="down">${d < 0 ? 'ناقص' : 'زايد'} ${money(Math.abs(d))}</b>`;

// رقم السند من تاريخ العملية ومعرّفها، فلا يتغير إذا أُعيد إرساله
export const receiptNo = (x) => `${x.date.slice(2).replace(/-/g, '')}-${String(x.id).replace(/-/g, '').slice(0, 5).toUpperCase()}`;
const phone = (v) => { const p = digits(v).replace(/\D/g, '').replace(/^00/, ''); return /^05\d{8}$/.test(p) ? `966${p.slice(1)}` : /^5\d{8}$/.test(p) ? `966${p}` : p; };
function receipt(ctx, rows, items, title = 'سند بيع') {   // rows: عمليات الدخل، items: أسطر المشتريات
  const line = (k, v) => `${tr(k)}: ${v}`, x = rows[0];
  const text = [ctx.project.name, tr('سند بيع'), line('رقم', receiptNo(x)), line('التاريخ', `${iso(new Date(x.created_at || Date.now()))} ${dTime(new Date(x.created_at || Date.now()))}`), ...items, line('المبلغ', tr(moneyText(sum(rows)))), line('الدفع', tr(METHODS[x.method])), tr('شكراً لزيارتك')].filter(Boolean).join('\n');
  const link = (p) => `https://wa.me/${phone(p)}?text=${encodeURIComponent(text)}`;
  return modal({ title, ok: '', cancel: 'إغلاق',
    body: h`<pre class="rcp" translate="no">${text}</pre>${field('جوال العميل (اختياري)', 'phone', { type: 'tel', attr: 'dir="ltr" inputmode="tel" autocomplete="off"', ph: '05xxxxxxxx' })}
      <div class="row"><a class="btn ink" id="wa" href="${link('')}" target="_blank" rel="noopener">إرسال واتساب</a><button type="button" class="btn line" id="cp">نسخ</button></div><p class="hint">سند بسيط، وليس فاتورة ضريبية.</p>`,
    setup: (d) => {
      $('[name=phone]', d).oninput = (e) => { $('#wa', d).href = link(e.target.value); };
      $('#cp', d).onclick = async () => { try { await navigator.clipboard.writeText(text); toast('نُسخ السند'); } catch { toast('تعذر النسخ', 1); } };
    } });
}

function closeResult(r) {
  return modal({ title: 'نتيجة الإقفال', ok: '', cancel: 'تم', body: h`<ul class="rows"><li><span>المفروض في الدرج<small>بداية ${num(r.opening)} + كاش ${num(r.cash_sales)} − مأخوذ ${num(r.cash_out)}</small></span><b>${money(expected(r))}</b></li><li><span>الموجود</span><b>${money(r.counted)}</b></li><li><span>فرق الكاش</span>${diff(sum([r.counted, -expected(r)], (v) => v))}</li><li><span>الشبكة في الموقع</span><b>${money(r.card_sales)}</b></li><li><span>الشبكة في الجهاز</span><b>${money(r.card_total)}</b></li><li><span>فرق الشبكة</span>${diff(sum([r.card_total, -r.card_sales], (v) => v))}</li></ul>` });
}

export async function pos(ctx, el) {
  const { store, pid } = ctx, T = shopDay(), sees = ctx.can('income_all') || ctx.can('reports'), inc = ctx.can('income'), sells = ctx.can('goods'); leaveGoods();
  if (st.pid !== pid) Object.assign(st, { pid, cart: [], other: [], method: '', disc: '', q: '', cat: '' });
  const [rows, closes, all, rsv, opens] = await Promise.all([store.list('income', { project: pid, from: T, to: T }), sees ? store.list('day_closes', { project: pid, from: addDays(T, -13), to: T }).catch(() => []) : [],
    sells ? store.list('products', { project: pid, eq: { active: true }, dateCol: 'created_at', order: 'code', asc: true }) : [], sells ? store.rpc('reserved_stock', { p_project: pid }) : [], inc ? store.list('day_opens', { project: pid, from: addDays(T, -1), to: T }).catch(() => null) : null]);
  const opened = opens?.find((x) => x.date === T);
  const prods = [...all.filter((p) => p.track === false), ...all.filter((p) => p.track !== false)], find = (id) => prods.find((p) => p.id === id), res = Object.fromEntries(rsv.map((r) => [r.product_id, +r.qty]));
  st.cart = st.cart.filter((c) => find(c.id)); if (!inc) st.other = [];
  const cats = [...new Set(prods.map((p) => p.category))], recent = [...rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 8), by = (m) => sum(rows.filter((x) => x.method === m));
  el.innerHTML = h`<header class="ph"><h1>البيع</h1>${inc && h`<button class="btn line" data-do="close">${icon('count')} إقفال اليوم</button>`}</header>
  ${opens && (opened ? h`<p class="dayo"><span>كاش بداية اليوم</span> <b>${money(opened.opening)}</b>${ctx.manager && h`<button type="button" class="lk" data-do="open">تعديل</button><button type="button" class="lk" data-do="odel">حذف</button>`}</p>` : h`<section class="card beige dayo-new"><h2>بداية الدوام</h2><p>عدّ الكاش الموجود في الدرج الآن واكتبه. إذا الدرج فارغ اكتب صفر.</p><button type="button" class="btn line" data-do="open">اكتب كاش بداية اليوم</button></section>`)}
  <div class="pos"><section class="card pad">${sells && h`<form id="sf"><label class="big-in">${icon('scan')}<input id="code" autocomplete="off" enterkeyhint="search" placeholder="ابحث بالاسم أو امسح الكود" aria-label="ابحث بالاسم أو امسح الكود" value="${st.q}"></label><button class="btn line" type="button" data-do="cam">${icon('camera')} الكاميرا</button></form><div id="cam"></div>
    ${cats.length > 1 && h`<div class="chips"><button type="button" data-do="cat" data-v="" aria-pressed="${st.cat ? 'false' : 'true'}">الكل</button>${cats.map((c) => h`<button type="button" data-do="cat" data-v="${c}" aria-pressed="${st.cat === c ? 'true' : 'false'}">${c}</button>`)}</div>`}`}
    <div class="tiles" id="tiles"></div><button type="button" class="btn ink tocart" data-do="tocart" hidden></button></section>
  <section class="card" id="cart"></section></div>
  <section class="card"><h2>${sees ? 'مبيعات اليوم' : 'ما سجلته اليوم'}</h2><div class="split"><div><span>كاش</span><b>${money(by('cash'))}</b></div><div><span>شبكة</span><b>${money(by('card'))}</b></div><div><span>المجموع</span><b>${money(sum(rows))}</b></div></div>
    ${recent.length ? h`<ul class="rows last">${recent.map((x) => h`<li><span>${x.description || x.category}<small>${dTime(new Date(x.created_at))}، ${METHODS[x.method]}</small></span><span class="row"><b>${money(x.amount)}</b><button class="btn line sm" data-do="rcp" data-id="${x.id}">سند</button></span></li>`)}</ul>` : h`<p class="empty">لا توجد مبيعات اليوم بعد.</p>`}</section>
  ${sees && h`<section class="card"><h2>إقفالات آخر 14 يوماً</h2>${table([{ t: 'التاريخ', f: (x) => dShort(x.date) }, { t: 'المفروض في الدرج', f: (x) => money(expected(x)) }, { t: 'الموجود', f: (x) => money(x.counted) }, { t: 'فرق الكاش', f: (x) => diff(sum([x.counted, -expected(x)], (v) => v)) }, { t: 'فرق الشبكة', f: (x) => diff(sum([x.card_total, -x.card_sales], (v) => v)) }, { t: 'ملاحظة', cls: 'grow', f: (x) => x.note || '—' }, ...(ctx.manager ? [{ t: '', cls: 'acts', f: (x) => h`<button class="ib" data-do="cedit" data-id="${x.id}" aria-label="تعديل الإقفال">${icon('edit')}</button><button class="ib" data-do="cdel" data-id="${x.id}" aria-label="حذف الإقفال">${icon('trash')}</button>` }] : [])], closes, 'لم يُقفل أي يوم بعد.')}</section>`}`.s;

  const cartEl = $('#cart', el), price = (c) => c.price ?? +find(c.id).price, goodsTotal = () => sum(st.cart, (c) => c.qty * price(c)), total = () => sum([goodsTotal(), -(+st.disc || 0), ...st.other.map((o) => o.amount)], (v) => v);
  const tiles = () => {
    const w = fold(st.q).trim(), c = normCode(st.q), vis = prods.filter((p) => (!st.cat || p.category === st.cat) && (!w || fold(p.name).includes(w) || (c && p.code.includes(c))));
    $('#tiles', el).innerHTML = h`${vis.map((p) => { const n = st.cart.find((x) => x.id === p.id)?.qty, out = p.track !== false && !(+p.qty > 0); return h`<button type="button" data-do="pick" data-id="${p.id}" class="${n ? 'in' : ''} ${out ? 'out' : ''}"><b>${p.name}</b><span>${money(p.price)}</span><small>${p.track === false ? '' : out ? 'نفد' : `المتوفر ${num(p.qty)}${res[p.id] > 0 ? `، محجوز ${num(res[p.id])}` : ''}`}</small>${n && h`<i>${num(n)}</i>`}</button>`; })}
      ${inc && h`<button type="button" class="oth" data-do="other">${icon('plus')}<b>مبلغ آخر</b><small>طلب خاص بلا منتج</small></button>`}${!prods.length && sells && h`<p class="empty">أضف منتجاتك من <a href="#goods">البضاعة</a> وتظهر أزرارها هنا.</p>`}${prods.length > 0 && !vis.length && h`<p class="empty">لا يوجد منتج يطابق البحث.</p>`}`.s;
  };
  const totals = () => { const o = $('#tot', cartEl); if (o) o.innerHTML = money(Math.max(0, total())).s; const n = st.cart.length + st.other.length, t = $('.tocart', el); t.hidden = !n; t.innerHTML = h`الدفع ${money(Math.max(0, total()))}`.s; };
  const draw = () => {
    if (!st.cart.length) st.disc = ''; if (!st.cart.length && !st.other.length) st.done = null;
    cartEl.innerHTML = h`<h2>سلة البيع</h2>${st.cart.length || st.other.length ? h`<ul class="cart">${st.cart.map((c) => { const p = find(c.id), chg = c.price != null && c.price !== +p.price; return h`<li><div><b>${p.name}</b></div>
        <div class="step"><button data-do="dec" data-id="${p.id}" aria-label="إنقاص">${icon('minus')}</button><input inputmode="decimal" dir="ltr" data-q="${p.id}" value="${c.qty}" aria-label="كمية ${p.name}"><button data-do="inc" data-id="${p.id}" aria-label="زيادة">${icon('plus')}</button></div><label class="pr${chg ? ' chg' : ''}"><small>سعر الحبة</small><input inputmode="decimal" dir="ltr" data-pr="${p.id}" value="${price(c)}" aria-label="سعر الحبة من ${p.name}"></label><button class="ib" data-do="rm" data-id="${p.id}" aria-label="إزالة">${icon('x')}</button></li>`; })}
        ${st.other.map((o, i) => h`<li><div><b>${o.description}</b><small>مبلغ آخر</small></div><span>${money(o.amount)}</span><button class="ib" data-do="rmo" data-i="${i}" aria-label="إزالة">${icon('x')}</button></li>`)}</ul>
      ${st.cart.length > 0 && h`<label class="dsc">خصم<input id="disc" inputmode="decimal" dir="ltr" value="${st.disc}" placeholder="0"></label>`}
      <p class="tot"><span>الإجمالي</span><b id="tot">${money(Math.max(0, total()))}</b></p>
      <div class="pay" role="group" aria-label="طريقة الدفع">${Object.entries(METHODS).map(([m, t]) => h`<button type="button" data-do="method" data-v="${m}" aria-pressed="${st.method === m ? 'true' : 'false'}">${t}</button>`)}</div>
      ${st.method === 'card' && h`<p class="hint">اكتب نفس المبلغ في جهاز الشبكة، واحفظ بعد نجاح الدفع.</p>`}
      <button type="button" class="btn ink wide save" data-do="save">حفظ البيعة</button>` : h`<p class="empty">اضغط على منتج ليظهر هنا.</p>`}`.s;
    tiles(); totals();
  };
  const room = (p, q) => { if (p.track !== false && q > +p.qty) { beep(false); toast(`المتوفر من ${p.name}: ${num(p.qty)} فقط`, 1); return false; } return true; };
  const add = (p) => { const c = st.cart.find((x) => x.id === p.id), q = (c?.qty || 0) + 1; if (!room(p, q)) return; if (c) c.qty = q; else st.cart.push({ id: p.id, qty: 1 }); draw(); };
  const scan = (v) => { const code = normCode(v), p = prods.find((x) => x.code === code); if (!p) { beep(false); toast(`الكود ${code} غير مسجل. أضفه من «البضاعة»`, 1); return; } beep(); add(p); };
  if (sells) {
    const q = $('#code', el); q.oninput = () => { st.q = q.value; tiles(); };
    $('#sf', el).onsubmit = (e) => { e.preventDefault(); const c = normCode(q.value); if (c && (prods.some((p) => p.code === c) || !$('#tiles [data-do=pick]', el))) { scan(q.value); st.q = q.value = ''; tiles(); } };
  }
  cartEl.oninput = (e) => {
    const t = e.target, v = digits(t.value).trim();
    if (t.dataset.q) st.cart.find((c) => c.id === t.dataset.q).qty = +v || 0;
    else if (t.dataset.pr) { const c = st.cart.find((x) => x.id === t.dataset.pr); c.price = v === '' ? undefined : Math.max(0, +v || 0); t.closest('label').classList.toggle('chg', c.price != null && c.price !== +find(c.id).price); }
    else if (t.id === 'disc') st.disc = v;
    totals();
  };
  draw();
  return {
    pick: (d) => add(find(d.id)), inc: (d) => add(find(d.id)), dec: (d) => { const c = st.cart.find((x) => x.id === d.id); c.qty = Math.max(0, c.qty - 1); if (!c.qty) st.cart = st.cart.filter((x) => x !== c); draw(); },
    rm: (d) => { st.cart = st.cart.filter((c) => c.id !== d.id); draw(); }, rmo: (d) => { st.other.splice(+d.i, 1); draw(); },
    tocart: () => cartEl.scrollIntoView({ block: 'start' }),
    cat: (d) => { st.cat = d.v; $$('[data-do=cat]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === d.v ? 'true' : 'false')); tiles(); },
    cam: () => camera($('#cam', el), scan), method: (d) => { st.method = d.v; draw(); },
    other: async () => { if (await modal({ title: 'مبلغ آخر', ok: 'إضافة', body: h`${field('المبلغ', 'amount', { num: 1, req: 1 })}${field('ماذا بعت؟', 'description', { req: 1, attr: 'maxlength="200"', ph: 'مثال: تنسيق خاص لزواج' })}`, submit: (v) => { if (!(+v.amount > 0)) throw new Error('أدخل مبلغاً أكبر من صفر'); if (!v.description.trim()) throw new Error('اكتب ماذا بعت'); st.other.push({ amount: +v.amount, description: v.description.trim() }); return true; } })) draw(); },
    save: async (_, b) => {
      if (st.cart.some((c) => !(c.qty > 0))) { toast('أدخل كمية أكبر من صفر لكل منتج', 1); return; } for (const c of st.cart) if (!room(find(c.id), c.qty)) return;
      if (st.cart.length && !(goodsTotal() - (+st.disc || 0) > 0)) { toast('إجمالي البيع يجب أن يكون أكبر من صفر', 1); return; }
      if (!st.method) { toast('اختر طريقة الدفع', 1); return; }
      b.disabled = true; b.classList.add('busy'); const date = shopDay(), method = st.method, done = st.done ||= { rows: [], items: [] }, now = new Date().toISOString();
      try {
        if (st.cart.length) {
          const amount = sum([goodsTotal(), -(+st.disc || 0)], (v) => v), items = st.cart.map((c) => `${num(c.qty)} × ${find(c.id).name}: ${num(c.qty * price(c))}`);
          const id = await store.rpc('sell', { p_project: pid, p_items: st.cart.map((c) => (price(c) !== +find(c.id).price ? { id: c.id, qty: c.qty, price: c.price } : { id: c.id, qty: c.qty })), p_method: method, p_discount: +st.disc || 0, p_date: date });
          done.rows.push({ id, date, amount, method, created_at: now }); done.items.push(...items, +st.disc > 0 && `${tr('خصم')}: ${num(st.disc)}`); st.cart = []; st.disc = '';   // حُفظت: لا تتكرر إذا تعثر ما بعدها
        }
        while (st.other.length) { const o = st.other[0], [r] = await store.insert('income', [{ project_id: pid, amount: o.amount, method, date, category: 'مبيعات المحل', description: o.description, source: 'manual' }]); done.rows.push({ created_at: now, ...r }); done.items.push(`${o.description}: ${num(o.amount)}`); st.other.shift(); }
        st.method = ''; st.done = null; ctx.redraw(); await receipt(ctx, done.rows, done.items, 'حُفظت البيعة');
      } catch (e) { toast(errText(e), 1); draw(); }
    },
    rcp: (d) => { const x = rows.find((r) => r.id === d.id); receipt(ctx, [x], [x.description]); },
    open: async () => { if (await modal({ title: 'كاش بداية اليوم', body: h`<p class="hint">${dLong(T)}. كم الكاش الموجود في الدرج قبل أول عميل؟</p>${field('الكاش في الدرج', 'v', { num: 1, req: 1, value: opened ? opened.opening : '' })}`, submit: async (v) => { await store.rpc('open_day', { p_project: pid, p_date: T, p_opening: +v.v }); return true; } })) { toast('تم الحفظ'); ctx.redraw(); } },
    odel: async () => { if (await confirmBox('حذف كاش بداية اليوم', `سيُحذف ${num(opened.opening)} المسجل بداية اليوم، ويُكتب من جديد. المبيعات لا تتغير.`, 'حذف')) { try { await store.remove('day_opens', opened.id); toast('تم الحذف'); ctx.redraw(); } catch (e) { toast(errText(e), 1); } } },
    cedit: async (d) => {   // تُعاد قراءة المبيعات عند الحفظ، فتدخل أي بيعة أُضيفت أو عُدّلت بعد الإقفال
      const x = closes.find((c) => c.id === d.id), n = { num: 1, req: 1 }; let r = null;
      if (!await modal({ title: 'تعديل الإقفال', body: h`<p class="hint">${dLong(x.date)}. تُحسب مبيعات اليوم من جديد عند الحفظ.</p><div class="fg">${field('كاش بداية اليوم', 'o', { ...n, value: +x.opening })}${field('كاش أُخذ من الدرج', 'out', { ...n, value: +x.cash_out })}${field('الكاش الموجود', 'c', { ...n, value: +x.counted })}${field('مجموع جهاز الشبكة', 'k', { ...n, value: +x.card_total })}${field('ملاحظة', 'note', { cls: 'full', attr: 'maxlength="300"', value: x.note })}</div>`,
        submit: async (v) => { await store.rpc('open_day', { p_project: pid, p_date: x.date, p_opening: +v.o }); r = await store.rpc('close_day', { p_project: pid, p_date: x.date, p_opening: +v.o, p_out: +v.out, p_counted: +v.c, p_card: +v.k, p_note: v.note.trim() }); } })) return;
      await closeResult(r); ctx.redraw();
    },
    cdel: async (d) => { const x = closes.find((c) => c.id === d.id); if (await confirmBox('حذف الإقفال', `سيُحذف إقفال ${dLong(x.date)} نهائياً. المبيعات وكاش بداية اليوم لا تتغير.`, 'حذف')) { try { await store.remove('day_closes', x.id); toast('تم الحذف'); ctx.redraw(); } catch (e) { toast(errText(e), 1); } } },
    close: async () => {
      if (store.pendingCount?.()) { toast('توجد عمليات لم تُرفع بعد. اتصل بالإنترنت وانتظر رفعها ثم أقفل اليوم', 1); return; }
      let out = ''; if (ctx.can('expenses_view') || ctx.can('expenses_edit')) out = sum((await store.list('expenses', { project: pid, from: T, to: T, eq: { status: 'approved' } }).catch(() => [])).filter((x) => x.method === 'cash')) || '';
      let r = null; const Y = addDays(T, -1), was = (d) => opens?.find((x) => x.date === d)?.opening;
      const n = { num: 1, req: 1 };
      const ok = await modal({ title: 'إقفال اليوم', ok: 'إقفال',
        body: h`<p class="hint">عدّ الدرج بعد آخر بيعة، واكتب صفر إذا لا يوجد مبلغ.</p><div class="fg">${field('اليوم', 'p_date', { cls: 'full', options: { [T]: `اليوم، ${dLong(T)}`, [Y]: `أمس، ${dLong(Y)}` }, value: T })}${field('كاش بداية اليوم', 'p_opening', { ...n, value: was(T) ?? '' })}${field('كاش أُخذ من الدرج', 'p_out', { ...n, value: out || 0 })}${field('الكاش الموجود الآن', 'p_counted', n)}${field('مجموع جهاز الشبكة', 'p_card', n)}${field('ملاحظة', 'p_note', { cls: 'full', attr: 'maxlength="300"', ph: 'مثال: 60 لشراء ورد' })}</div>`,
        setup: (d) => { const o = $('[name=p_opening]', d), sel = $('[name=p_date]', d), lock = () => { const v = was(sel.value); o.readOnly = v != null; o.value = v ?? ''; }; sel.onchange = lock; lock(); },
        submit: async (v) => { r = await store.rpc('close_day', { p_project: pid, p_date: v.p_date, p_opening: +v.p_opening, p_out: +v.p_out, p_counted: +v.p_counted, p_card: +v.p_card, p_note: v.p_note.trim() }); } });
      if (!ok) return;
      if (r?.date) await closeResult(r);
      else toast('أُقفل اليوم، والنتيجة عند المدير');
      ctx.redraw();
    },
  };
}
