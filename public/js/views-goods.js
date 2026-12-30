// البضاعة: البيع والاستلام بالمسح، المخزون، وسجل الحركة
import { $, $$, h, raw, icon, shape, num, money, sum, METHODS, iso, range, dShort, dTime, modal, confirmBox, toast, errText, field, table, seg, digits, printHTML, searchBar, liveTable, CUR } from './ui.js';
import { barcodeSVG, normCode, beep, cameraScan } from './barcode.js';
import { rangeBar, rangeActs } from './views-money.js';

const CATS = ['ورد طبيعي', 'باقات', 'هدايا', 'مستلزمات', 'أخرى'], UNITS = ['حبة', 'باقة', 'قطعة', 'ربطة', 'رول', 'كرتون'];
export const MOVES = { purchase: 'شراء', sale: 'بيع', waste: 'تالف', adjust: 'جرد', return: 'إرجاع' };
const st = { tab: 'scan', mode: 'sale', cart: [], q: '', cat: '', low: false, pid: null, mv: { kind: 'week', off: 0 } };
let stopCam = null;
export const leaveGoods = () => { stopCam?.(); stopCam = null; };

const label = (p, cur) => h`<div class="lbl"><b>${p.name}</b>${raw(barcodeSVG(p.code))}<span dir="ltr">${p.code}</span><em>${num(p.price)} ${CUR[cur] || cur}</em></div>`;

export async function goods(ctx, el) {
  const { store, pid } = ctx, manager = ctx.can('goods_manage'); leaveGoods();
  if (st.pid !== pid) Object.assign(st, { pid, cart: [], tab: 'scan', q: '', cat: '' });
  const [prods, rsv] = await Promise.all([store.list('products', { project: pid, eq: { active: true }, dateCol: 'created_at', order: 'code', asc: true }), store.rpc('reserved_stock', { p_project: pid })]);
  const res = Object.fromEntries(rsv.map((r) => [r.product_id, +r.qty])), by = (c) => prods.find((p) => p.code === c), find = (id) => prods.find((p) => p.id === id);
  st.cart = st.cart.filter((c) => find(c.id));
  const head = h`<header class="ph"><h1>البضاعة</h1><button class="btn beige" data-do="new">${icon('plus')} منتج جديد</button></header>${seg('tab', { scan: 'المسح والبيع', stock: 'المخزون', moves: 'سجل الحركة' }, st.tab)}`;

  async function edit(p, code) {
    const next = () => { const m = Math.max(1000, ...prods.map((x) => +(/^P(\d+)$/.exec(x.code)?.[1] || 0))); return `P${m + 1}`; };
    return modal({
      title: p ? `تعديل: ${p.name}` : 'منتج جديد', body: h`<div class="fg">${field('الاسم', 'name', { req: 1, value: p?.name, ph: 'ورد جوري أحمر' })}${field('الكود', 'code', { req: 1, value: p?.code || code || next(), attr: 'dir="ltr" autocapitalize="characters" autocomplete="off"' })}
        ${field('التصنيف', 'category', { options: [...new Set([...CATS, p?.category].filter(Boolean))], value: p?.category })}${field('الوحدة', 'unit', { options: [...new Set([...UNITS, p?.unit].filter(Boolean))], value: p?.unit })}${field('سعر البيع', 'price', { num: 1, req: 1, value: p?.price })}
        ${manager && field('سعر التكلفة', 'cost', { num: 1, value: p?.cost || '' })}<label class="ck span2"><input type="checkbox" name="notrack" ${raw(p && p.track === false ? 'checked' : '')}> بلا مخزون: يُباع كقطعة كاملة مثل الباقة الجاهزة، ولا نعدّ كميته</label><div class="trk span2 fg">${field('نبّهني إذا نقص عن', 'min_qty', { num: 1, value: p?.min_qty ?? 5 })}${!p && field('الكمية الموجودة الآن', 'qty', { num: 1, value: '' })}</div></div><p class="hint">الكود حروف إنجليزية وأرقام. إذا كان على المنتج باركود جاهز امسحه في خانة الكود.</p>`,
      setup: (d) => { const c = $('[name=code]', d); c.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); c.value = normCode(c.value); } }; c.onblur = () => { c.value = normCode(c.value); }; const nt = $('[name=notrack]', d), sh = () => { $('.trk', d).hidden = nt.checked; }; nt.onchange = sh; sh(); },
      submit: async (v) => {
        const row = { name: v.name.trim(), code: normCode(v.code), category: v.category, unit: v.unit, price: +v.price, min_qty: +v.min_qty || 0, track: !v.notrack }; if (!row.code) throw new Error('اكتب كوداً بحروف إنجليزية أو أرقام');
        let id = p?.id; if (p) await store.update('products', id, row); else id = (await store.insert('products', { ...row, project_id: pid }))[0].id;
        if (manager && (v.cost !== '' || p)) await store.setCost(pid, id, +v.cost || 0);
        if (!p && !v.notrack && +v.qty > 0) await store.rpc('add_move', { p_product: id, p_type: 'purchase', p_qty: +v.qty, p_note: 'رصيد افتتاحي', p_date: iso() });
      },
    });
  }
  const acts = {
    tab: (d) => { st.tab = d.v; ctx.redraw(); },
    new: async () => { if (await edit()) { toast('أضيف المنتج'); ctx.redraw(); } },
  };

  if (st.tab === 'scan') {
    const V = { sale: ['تأكيد البيع', 'امسح المنتج فينقص من المخزون ويُسجَّل دخله.'], purchase: ['إضافة للمخزون', 'امسح البضاعة المشتراة فتزيد كميتها.'], waste: ['خصم التالف', 'امسح ما ذبل أو تلف فينقص من المخزون بلا دخل.'] };
    el.innerHTML = h`${head}<div class="scan"><section class="card purple">${shape('tulip')}${seg('mode', { sale: 'بيع', purchase: 'استلام شراء', waste: 'تالف' }, st.mode)}<p>${V[st.mode][1]}</p>
      <form id="sf"><label class="big-in">${icon('scan')}<input id="code" autocomplete="off" autocapitalize="characters" enterkeyhint="go" dir="ltr" placeholder="R1001" aria-label="كود المنتج"></label><button class="btn ink" type="submit">إضافة</button><button class="btn line" type="button" data-do="cam">${icon('camera')} الكاميرا</button></form><div id="cam"></div>
      <div class="quick" aria-label="إضافة سريعة">${prods.slice(0, 12).map((p) => h`<button data-do="pick" data-id="${p.id}"><b>${p.name}</b><small><bdi dir="ltr">${p.code}</bdi></small></button>`)}</div></section>
      <section class="card lilac" id="cart"></section></div>`.s;
    const inp = $('#code', el), cartEl = $('#cart', el);
    const price = (c) => c.price ?? +find(c.id).price;   // سعر الحبة: الأصلي أو المعدّل في السلة
    const draw = () => {
      const tot = sum(st.cart, (c) => c.qty * price(c)), disc = Math.min(tot, +(cartEl.querySelector('#disc')?.value || 0)), m = cartEl.querySelector('#pm')?.value || 'cash', sale = st.mode === 'sale';
      cartEl.innerHTML = h`<h2>${sale ? 'سلة البيع' : st.mode === 'purchase' ? 'بضاعة مستلمة' : 'تالف'}</h2>${st.cart.length ? h`<ul class="cart">${st.cart.map((c) => { const p = find(c.id); return h`<li><div><b>${p.name}</b><small>المتوفر ${num(p.qty)} ${p.unit}${res[p.id] > 0 && `، محجوز ${num(res[p.id])}`}</small></div>
        <div class="step"><button data-do="dec" data-id="${p.id}" aria-label="إنقاص">${icon('minus')}</button><input inputmode="decimal" dir="ltr" data-q="${p.id}" value="${c.qty}" aria-label="كمية ${p.name}"><button data-do="inc" data-id="${p.id}" aria-label="زيادة">${icon('plus')}</button></div>${sale && h`<label class="pr${c.price != null && c.price !== +p.price ? ' chg' : ''}"><small>${c.price != null && c.price !== +p.price ? h`السعر <s>${num(p.price)}</s>` : 'سعر الحبة'}</small><input inputmode="decimal" dir="ltr" data-pr="${p.id}" value="${price(c)}" aria-label="سعر الحبة من ${p.name}"></label><span data-lt="${p.id}">${money(c.qty * price(c))}</span>`}<button class="ib" data-do="rm" data-id="${p.id}" aria-label="إزالة">${icon('x')}</button></li>`; })}</ul>
        ${sale ? h`<div class="fg two"><label>طريقة الدفع<select id="pm">${Object.entries(METHODS).map(([k, t]) => h`<option value="${k}" ${raw(k === m ? 'selected' : '')}>${t}</option>`)}</select></label><label>خصم<input id="disc" inputmode="decimal" dir="ltr" value="${disc || ''}" placeholder="0"></label></div><p class="tot"><span>الإجمالي</span><b id="tot">${money(tot - disc)}</b></p>`
          : h`<label>ملاحظة<input id="note" placeholder="${st.mode === 'purchase' ? 'اسم المورّد أو رقم الفاتورة' : 'سبب التلف'}"></label>`}
        <button class="btn ink wide" data-do="commit">${icon('check')} ${V[st.mode][0]}</button>` : h`<p class="empty">امسح كوداً أو اختر منتجاً ليظهر هنا.</p>${shape('sprig')}`}`.s;
    };
    const add = async (raw_) => {
      const code = normCode(raw_); if (!code) return;
      let p = by(code);
      if (!p) { beep(false); if (st.mode !== 'purchase') { toast(`الكود ${code} غير مسجل. أضفه من «منتج جديد»`, 1); return; } leaveGoods(); if (await edit(null, code)) { toast('أضيف المنتج'); ctx.redraw(); } return; }
      const c = st.cart.find((x) => x.id === p.id), q = (c?.qty || 0) + 1;
      if (st.mode !== 'sale' && p.track === false) { beep(false); toast(`${p.name} بلا مخزون، يُباع مباشرة`, 1); return; }
      if (st.mode !== 'purchase' && p.track !== false && q > +p.qty) { beep(false); toast(`المتوفر من ${p.name}: ${num(p.qty)} فقط`, 1); return; }
      if (c) c.qty = q; else st.cart.unshift({ id: p.id, qty: 1 }); beep(); draw();
    };
    $('#sf', el).onsubmit = (e) => { e.preventDefault(); add(inp.value); inp.value = ''; inp.focus(); };
    cartEl.oninput = (e) => {
      if (e.target.dataset.q) { st.cart.find((c) => c.id === e.target.dataset.q).qty = +digits(e.target.value) || 0; }
      if (e.target.dataset.pr) { const c = st.cart.find((x) => x.id === e.target.dataset.pr), v = digits(e.target.value).trim(); c.price = v === '' ? undefined : Math.max(0, +v || 0); const l = e.target.closest('label'), ch = c.price != null && c.price !== +find(c.id).price; l.classList.toggle('chg', ch); l.querySelector('small').innerHTML = (ch ? h`السعر <s>${num(find(c.id).price)}</s>` : h`سعر الحبة`).s; }
      if (e.target.dataset.q || e.target.dataset.pr) { const c = st.cart.find((x) => x.id === (e.target.dataset.q || e.target.dataset.pr)), o = cartEl.querySelector(`[data-lt="${c.id}"]`); if (o) o.innerHTML = money(c.qty * price(c)).s; }
      if (e.target.dataset.q || e.target.dataset.pr || e.target.id === 'disc') { const t = sum(st.cart, (c) => c.qty * price(c)) - (+digits($('#disc', cartEl)?.value || 0) || 0), o = $('#tot', cartEl); if (o) o.innerHTML = money(Math.max(0, t)).s; }
    };
    draw(); if (matchMedia('(pointer:fine)').matches) inp.focus();
    const bump = (d, n) => { const c = st.cart.find((x) => x.id === d.id), p = find(d.id); if (n > 0 && st.mode !== 'purchase' && p.track !== false && c.qty + n > +p.qty) { toast(`المتوفر من ${p.name}: ${num(p.qty)} فقط`, 1); return; } c.qty = Math.max(0, c.qty + n); if (!c.qty) st.cart = st.cart.filter((x) => x !== c); draw(); };
    Object.assign(acts, {
      mode: (d) => { st.mode = d.v; ctx.redraw(); }, pick: (d) => add(find(d.id).code), inc: (d) => bump(d, 1), dec: (d) => bump(d, -1), rm: (d) => { st.cart = st.cart.filter((c) => c.id !== d.id); draw(); },
      cam: async () => { const box = $('#cam', el); if (stopCam) { leaveGoods(); box.innerHTML = ''; return; } try { stopCam = await cameraScan(box, add); if (!box.isConnected) leaveGoods(); } catch (e) { box.innerHTML = ''; toast(errText(e), 1); } },
      commit: async (_, b) => {
        if (st.cart.some((c) => !(c.qty > 0))) { toast('أدخل كمية أكبر من صفر لكل منتج', 1); return; }
        b.disabled = true; b.classList.add('busy');
        try {
          if (st.mode === 'sale') { await store.rpc('sell', { p_project: pid, p_items: st.cart.map((c) => (c.price != null && c.price !== +find(c.id).price ? { id: c.id, qty: c.qty, price: c.price } : { id: c.id, qty: c.qty })), p_method: $('#pm', el).value, p_discount: +digits($('#disc', el).value) || 0, p_date: iso() }); st.cart = []; toast('تم البيع وسُجّل الدخل'); }
          else { const note = $('#note', el).value.trim(); while (st.cart.length) { const c = st.cart.at(-1); await store.rpc('add_move', { p_product: c.id, p_type: st.mode, p_qty: c.qty, p_note: note, p_date: iso() }); st.cart.pop(); } toast(st.mode === 'purchase' ? 'زادت كميات المخزون' : 'خُصم التالف من المخزون'); }
          ctx.redraw();
        } catch (e) { toast(errText(e), 1); b.disabled = false; b.classList.remove('busy'); }
      },
    });
    return acts;
  }

  if (st.tab === 'moves') {
    const r = range(st.mv.kind, st.mv.off), mv = await store.list('stock_moves', { project: pid, from: r.from, to: r.to, order: 'created_at' }), allP = await store.list('products', { project: pid, dateCol: 'created_at' }), nm = Object.fromEntries(allP.map((p) => [p.id, p]));
    const q = (t) => num(Math.abs(sum(mv.filter((m) => m.type === t), (m) => m.delta)));
    el.innerHTML = h`${head}${rangeBar(r)}<div class="g3"><section class="card beige">${shape('flower')}<h2>مشتراة</h2><p class="big">${q('purchase')}</p></section><section class="card purple">${shape('tulip')}<h2>مباعة</h2><p class="big">${q('sale')}</p></section><section class="card leaf">${shape('leaf')}<h2>تالفة</h2><p class="big">${q('waste')}</p></section></div>
      <section class="card deep"><h2>الحركات</h2>${searchBar(st.mv.q)}</section>`.s;
  const lt = liveTable(el, st.mv, mv, (m) => [m.date, dShort(m.date), nm[m.product_id]?.name, nm[m.product_id]?.code, MOVES[m.type], m.note, m.delta], (f) => h`${table([{ t: 'الوقت', f: (m) => h`${dShort(m.date)} <small>${dTime(new Date(m.created_at))}</small>` }, { t: 'المنتج', cls: 'grow', f: (m) => nm[m.product_id]?.name }, { t: 'الكود', f: (m) => h`<bdi dir="ltr">${nm[m.product_id]?.code}</bdi>` }, { t: 'الحركة', f: (m) => h`<span class="tag ${m.type}">${MOVES[m.type]}</span>` }, { t: 'الكمية', n: 1, f: (m) => h`<b dir="ltr">${m.delta > 0 ? '+' : '−'}${num(Math.abs(m.delta))}</b>` }, { t: 'ملاحظة', f: (m) => m.note || '—' }], f.slice(0, ctx.limit), st.mv.q ? 'لا توجد نتيجة مطابقة للبحث.' : 'لا توجد حركة في هذه الفترة.')}${ctx.more(f)}`, null);
    return { ...acts, ...rangeActs(st.mv, ctx), ...lt };
  }

  const tracked = prods.filter((p) => p.track !== false), low = tracked.filter((p) => +p.qty <= +p.min_qty);
  el.innerHTML = h`${head}<div class="g3"><section class="card beige">${shape('flower')}<h2>${manager ? 'قيمة المخزون بالتكلفة' : 'المنتجات'}</h2><p class="big">${manager ? money(sum(tracked, (p) => p.qty * p.cost)) : num(prods.length)}</p>${manager && h`<p>وبسعر البيع ${money(sum(tracked, (p) => p.qty * p.price))}</p>`}</section>
    <section class="card purple">${shape('tulip')}<h2>قارب على النفاد</h2><p class="big">${num(low.length)}</p><p>من ${num(prods.length)} منتج</p></section><section class="card leaf">${shape('leaf')}<h2>محجوز لطلبات المواسم</h2><p class="big">${num(sum(Object.values(res), (x) => x))}</p></section></div>
    <section class="card deep"><div class="tools"><input type="search" id="q" value="${st.q}" placeholder="ابحث بالاسم أو الكود" aria-label="بحث"><select id="cat" aria-label="التصنيف"><option value="">كل التصنيفات</option>${[...new Set(prods.map((p) => p.category))].map((c) => h`<option ${raw(c === st.cat ? 'selected' : '')}>${c}</option>`)}</select><label class="ck"><input type="checkbox" id="low" ${raw(st.low ? 'checked' : '')}> الناقص فقط</label><button class="btn line sm" data-do="labels">${icon('print')} طباعة الملصقات</button></div><div id="tb"></div></section>`.s;
  const vis = () => prods.filter((p) => (!st.cat || p.category === st.cat) && (!st.low || (p.track !== false && +p.qty <= +p.min_qty)) && (!st.q || p.name.includes(st.q) || p.code.includes(normCode(st.q) || '\0')));
  const draw = () => {
    $('#tb', el).innerHTML = table([{ t: 'الكود', f: (p) => h`<bdi dir="ltr" class="code">${p.code}</bdi>` }, { t: 'المنتج', cls: 'grow', f: (p) => h`<b>${p.name}</b> <small>${p.category}</small>` }, { t: 'الكمية', n: 1, f: (p) => p.track === false ? h`<span class="tag">بلا مخزون</span>` : h`<b class="${+p.qty <= +p.min_qty ? 'low' : ''}">${num(p.qty)}</b> <small>${p.unit}</small>` }, { t: 'محجوز', n: 1, f: (p) => num(res[p.id]) }, { t: 'السعر', n: 1, f: (p) => money(p.price) }, ...(manager ? [{ t: 'التكلفة', n: 1, f: (p) => money(p.cost) }] : []),
      { t: '', cls: 'acts', f: (p) => h`<button class="ib" data-do="label" data-id="${p.id}" aria-label="ملصق الباركود">${icon('tag')}</button>${manager && h`${p.track !== false && h`<button class="ib" data-do="count" data-id="${p.id}" aria-label="جرد الكمية">${icon('count')}</button>`}<button class="ib" data-do="edit" data-id="${p.id}" aria-label="تعديل">${icon('edit')}</button><button class="ib" data-do="del" data-id="${p.id}" aria-label="حذف">${icon('trash')}</button>`}` }], vis(), prods.length ? 'لا يوجد منتج يطابق البحث.' : 'أضف أول منتج من زر «منتج جديد».').s;
  };
  $('#q', el).oninput = (e) => { st.q = e.target.value.trim(); draw(); }; $('#cat', el).onchange = (e) => { st.cat = e.target.value; draw(); }; $('#low', el).onchange = (e) => { st.low = e.target.checked; draw(); }; draw();
  return Object.assign(acts, {
    edit: async (d) => { if (await edit(find(d.id))) { toast('تم الحفظ'); ctx.redraw(); } },
    label: async (d) => { const p = find(d.id); modal({ title: 'ملصق الباركود', ok: 'طباعة', body: h`<div class="paper">${label(p, ctx.project.currency)}</div><label>عدد الملصقات<input name="n" inputmode="decimal" dir="ltr" value="1"></label>`, submit: (v) => { const n = Math.min(200, Math.max(1, +v.n || 1)); setTimeout(() => printHTML(h`<div class="lbls">${Array(n).fill(label(p, ctx.project.currency))}</div>`), 60); } }); },
    labels: () => printHTML(h`<div class="lbls">${vis().map((p) => label(p, ctx.project.currency))}</div>`),
    count: async (d) => { const p = find(d.id); if (await modal({ title: `جرد: ${p.name}`, body: h`<p class="hint">المسجّل الآن ${num(p.qty)} ${p.unit}. اكتب العدد الفعلي.</p>${field('العدد الفعلي', 'q', { num: 1, req: 1 })}${field('ملاحظة', 'note')}`, submit: (v) => store.rpc('add_move', { p_product: p.id, p_type: 'adjust', p_qty: +v.q, p_note: v.note, p_date: iso() }).then(() => true) })) { toast('تم تحديث الكمية'); ctx.redraw(); } },
    del: async (d) => { const p = find(d.id); if (res[p.id]) { toast('المنتج محجوز في طلبات مفتوحة، عدّل الطلبات أولاً', 1); return; } if (await confirmBox('حذف المنتج', `سيختفي «${p.name}» من المخزون ويبقى في سجل الحركة السابقة.`, 'حذف')) { try { await store.update('products', p.id, { active: false }); toast('تم الحذف'); ctx.redraw(); } catch (e) { toast(errText(e), 1); } } },
  });
}
