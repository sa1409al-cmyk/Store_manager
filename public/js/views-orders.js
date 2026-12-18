// طلبات المواسم: حجز الكميات، الدفعات، والتسليم
import { $, $$, h, raw, icon, shape, num, money, sum, group, METHODS, SEASONS, seasonOf, iso, dLong, hijri, modal, confirmBox, toast, errText, field, table, seg, digits } from './ui.js';

export const STATUS = { new: 'جديد', preparing: 'قيد التجهيز', ready: 'جاهز', delivered: 'تم التسليم', cancelled: 'ملغي' };
const NEXT = { new: ['preparing', 'ابدأ التجهيز'], preparing: ['ready', 'صار جاهزاً'], ready: ['delivered', 'تسليم'] };
const st = { season: '', open: true };
const wa = (p) => { let d = digits(p).replace(/\D/g, '').replace(/^00/, ''); if (/^05\d{8}$/.test(d)) d = `966${d.slice(1)}`; return d.length >= 10 ? `https://wa.me/${d}` : ''; };

export async function orders(ctx, el) {
  const { store, pid } = ctx;
  const [all, prods, pays] = await Promise.all([store.list('orders', { project: pid, dateCol: 'due_date', asc: true }), store.list('products', { project: pid, eq: { active: true }, dateCol: 'created_at', order: 'code', asc: true }), store.list('income', { project: pid, eq: { source: 'order' } })]);
  const paid = Object.fromEntries(group(pays, (x) => x.order_id)), isOpen = (o) => !['delivered', 'cancelled'].includes(o.status), pool = all.filter((o) => isOpen(o) === st.open), cnt = group(pool, (o) => o.season, () => 1);
  if (st.season && !cnt.some(([k]) => k === st.season)) st.season = '';
  const list = pool.filter((o) => !st.season || o.season === st.season); if (!st.open) list.reverse();
  const days = [...new Set(list.map((o) => o.due_date))], stock = Object.fromEntries(prods.map((p) => [p.id, +p.qty]));
  const need = {}; list.filter(isOpen).forEach((o) => o.items.forEach((i) => { const k = i.product_id || i.name; (need[k] ||= { name: i.name, qty: 0, has: i.product_id ? stock[i.product_id] ?? 0 : null }).qty += +i.qty; }));
  const left = (o) => Math.max(0, Math.round((o.total - (paid[o.id] || 0)) * 100) / 100), find = (id) => all.find((o) => o.id === id);
  el.innerHTML = h`<header class="ph"><h1>الطلبات</h1><button class="btn beige" data-do="add">${icon('plus')} طلب جديد</button></header>
    <div class="rb">${seg('open', { 1: 'المفتوحة', 0: 'المغلقة' }, st.open ? '1' : '0')}<div class="chips">${h`<button data-do="season" data-v="" aria-pressed="${st.season ? 'false' : 'true'}">كل المواسم</button>`}${cnt.map(([k, n]) => h`<button data-do="season" data-v="${k}" aria-pressed="${k === st.season ? 'true' : 'false'}">${k} <b>${num(n)}</b></button>`)}</div></div>
    <div class="ord"><div>${days.length ? days.map((d) => h`<h2 class="day">${dLong(d)} <small>${hijri(d)}</small></h2><div class="ol">${list.filter((o) => o.due_date === d).map((o) => h`<article class="card ${o.status === 'ready' ? 'lilac' : isOpen(o) ? 'leaf' : 'deep'}">
        <div class="hd"><h3>${o.customer}</h3><span class="tag">${STATUS[o.status]}</span></div><small>طلب ${num(o.no)}، ${o.season}، ${o.fulfil === 'delivery' ? 'توصيل' : 'استلام من المحل'}${o.due_time && h`، الساعة <bdi dir="ltr">${o.due_time}</bdi>`}</small>
        <ul class="rows">${o.items.map((i) => h`<li><span>${i.name}</span><b>${num(i.qty)}</b></li>`)}</ul>${o.address && h`<p>${o.address}</p>`}${o.notes && h`<p>${o.notes}</p>`}
        <div class="split"><div><b>${num(o.total)}</b><span>الإجمالي</span></div><div><b>${num(paid[o.id])}</b><span>المدفوع</span></div><div><b>${num(left(o))}</b><span>المتبقي</span></div></div>
        <div class="row">${isOpen(o) && h`<button class="btn ${o.status === 'ready' ? 'ink' : 'beige'} sm" data-do="next" data-id="${o.id}">${NEXT[o.status][1]}</button>`}${o.status !== 'cancelled' && left(o) > 0 && h`<button class="btn line sm" data-do="pay" data-id="${o.id}">تسجيل دفعة</button>`}${isOpen(o) && h`<button class="btn line sm" data-do="edit" data-id="${o.id}">تعديل</button>`}${wa(o.phone) && h`<a class="btn line sm" href="${wa(o.phone)}" target="_blank" rel="noopener">واتساب</a>`}${isOpen(o) && h`<button class="btn line sm" data-do="cancel" data-id="${o.id}">إلغاء</button>`}</div></article>`)}</div>`) : h`<p class="empty card leaf">${st.open ? 'لا توجد طلبات مفتوحة. أضف طلباً ليُحجز له من المخزون.' : 'لا توجد طلبات مغلقة.'}</p>`}</div>
    <aside>${st.open && list.length > 0 && h`<section class="card purple">${shape('flower')}<h2>الكميات المطلوبة${st.season && ` لموسم ${st.season}`}</h2><p>مجموع الأصناف في الطلبات المعروضة مقابل الموجود.</p><ul class="rows need">${Object.values(need).sort((a, b) => b.qty - a.qty).map((x) => { const miss = x.has == null ? 0 : x.qty - x.has; return h`<li><span>${x.name}</span><b>${num(x.qty)}<small>${x.has == null ? 'صنف خاص' : miss > 0 ? h`<mark>ينقص ${num(miss)}</mark>` : `الموجود ${num(x.has)}`}</small></b></li>`; })}</ul></section>
      <section class="card beige">${shape('tulip')}<h2>المتبقي على الزبائن</h2><p class="big">${money(sum(list, left))}</p><p>من إجمالي ${money(sum(list, (o) => o.total))}</p></section>`}</aside></div>`.s;

  const row = (i = {}) => h`<div class="it"><label>الصنف<select data-f="product_id"><option value="">صنف خاص</option>${prods.map((p) => h`<option value="${p.id}" ${raw(p.id === i.product_id ? 'selected' : '')}>${p.name}، ${p.code}</option>`)}</select></label><label data-n ${raw(i.product_id ? 'hidden' : '')}>الوصف<input data-f="name" value="${i.name}"></label><label>الكمية<input data-f="qty" inputmode="decimal" dir="ltr" value="${i.qty ?? 1}"></label><label>سعر الوحدة<input data-f="price" inputmode="decimal" dir="ltr" value="${i.price ?? ''}"></label><button type="button" class="ib" data-rm aria-label="إزالة الصنف">${icon('trash')}</button></div>`;
  const form = (o) => modal({
    title: o ? `تعديل طلب ${num(o.no)}` : 'طلب جديد', wide: true,
    body: h`<div class="fg">${field('اسم الزبون', 'customer', { req: 1, value: o?.customer })}${field('الجوال', 'phone', { type: 'tel', value: o?.phone, attr: 'dir="ltr"' })}${field('تاريخ التسليم', 'due_date', { type: 'date', req: 1, value: o?.due_date || iso() })}${field('الوقت', 'due_time', { type: 'time', value: o?.due_time })}${field('الموسم', 'season', { options: SEASONS, value: o?.season || seasonOf(iso()) })}${field('التسليم', 'fulfil', { options: { pickup: 'استلام من المحل', delivery: 'توصيل' }, value: o?.fulfil })}${field('العنوان', 'address', { cls: 'full', value: o?.address })}${field('ملاحظات', 'notes', { cls: 'full', value: o?.notes, ph: 'لون الشريط، نص البطاقة…' })}</div>
      <h3>الأصناف</h3><div id="items">${(o?.items || [{ product_id: prods[0]?.id, price: prods[0]?.price }]).map(row)}</div><button type="button" class="btn line sm" data-addi>${icon('plus')} صنف آخر</button><p class="tot"><span>الإجمالي</span><b id="ot"></b></p>${!o && h`<div class="fg">${field('العربون المدفوع الآن', 'dep', { num: 1, value: '' })}${field('طريقة الدفع', 'dm', { options: METHODS, value: 'transfer' })}</div>`}`,
    setup: (d) => {
      const tot = () => { $('#ot', d).innerHTML = money(read(d).reduce((a, i) => a + i.qty * i.price, 0)).s; };
      d.addEventListener('click', (e) => { if (e.target.closest('[data-rm]')) e.target.closest('.it').remove(); else if (e.target.closest('[data-addi]')) $('#items', d).insertAdjacentHTML('beforeend', row({ product_id: prods[0]?.id, price: prods[0]?.price }).s); else return; tot(); });
      d.addEventListener('change', (e) => { const w = e.target.closest('.it'); if (e.target.dataset.f === 'product_id') { const p = prods.find((x) => x.id === e.target.value); $('[data-n]', w).hidden = !!p; $('[data-f=name]', w).value = ''; if (p) $('[data-f=price]', w).value = p.price; } if (e.target.name === 'due_date' && e.target.value) { const s = seasonOf(e.target.value); if (s !== 'أخرى') $('[name=season]', d).value = s; } tot(); });
      d.addEventListener('input', tot); tot();
    },
    submit: async (v, d) => {
      const { dep, dm, ...ord } = v, items = read(d), total = items.reduce((a, i) => a + i.qty * i.price, 0); if (!items.length) throw new Error('أضف صنفاً واحداً على الأقل');
      if (items.some((i) => !i.name || !(i.qty > 0))) throw new Error('أكمل وصف كل صنف وكميته'); if (+dep > total) throw new Error('العربون أكبر من إجمالي الطلب');
      const id = await store.rpc('save_order', { p_project: pid, p_order: { ...ord, id: o?.id || '' }, p_items: items });
      if (+dep > 0) try { await store.rpc('pay_order', { p_order: id, p_amount: +dep, p_method: dm, p_date: iso() }); } catch (e) { toast(`حُفظ الطلب ولم يُسجَّل العربون: ${errText(e)}`, 1); }
    },
  });
  const read = (d) => $$('.it', d).map((w) => { const g = (f) => $(`[data-f=${f}]`, w).value, p = prods.find((x) => x.id === g('product_id')); return { product_id: p?.id || null, name: p?.name || g('name').trim(), qty: +g('qty') || 0, price: +g('price') || 0 }; });
  const pay = (o, title = 'تسجيل دفعة') => modal({ title, body: h`<p class="hint">${o.customer}، المتبقي ${num(left(o))}. تُسجَّل الدفعة في الدخل.</p><div class="fg">${field('المبلغ', 'a', { num: 1, req: 1, value: left(o) })}${field('طريقة الدفع', 'm', { options: METHODS })}${field('التاريخ', 'd', { type: 'date', req: 1, value: iso() })}</div>`, submit: (v) => store.rpc('pay_order', { p_order: o.id, p_amount: +v.a, p_method: v.m, p_date: v.d }).then(() => true) });
  const set = async (o, s, msg) => { try { await store.rpc('set_order_status', { p_order: o.id, p_status: s }); toast(msg); return true; } catch (e) { toast(errText(e), 1); } };
  return {
    open: (d) => { st.open = d.v === '1'; ctx.redraw(); }, season: (d) => { st.season = d.v; ctx.redraw(); },
    add: async () => { if (await form()) { toast('حُفظ الطلب وحُجزت كمياته'); ctx.redraw(); } }, edit: async (d) => { if (await form(find(d.id))) { toast('تم الحفظ'); ctx.redraw(); } },
    pay: async (d) => { if (await pay(find(d.id))) { toast('سُجّلت الدفعة في الدخل'); ctx.redraw(); } },
    next: async (d) => {
      const o = find(d.id), [s] = NEXT[o.status];
      if (s === 'delivered' && !(await confirmBox('تأكيد التسليم', `ستُخصم كميات طلب ${o.customer} من المخزون ويُغلق الطلب.${left(o) ? ` المتبقي عليه ${num(left(o))}.` : ''}`, 'تم التسليم', false))) return;
      if (await set(o, s, s === 'delivered' ? 'تم التسليم وخُصمت الكميات' : `الطلب ${STATUS[s]}`)) { if (s === 'delivered' && left(o) > 0 && await pay(o, 'تحصيل المتبقي')) toast('سُجّلت الدفعة في الدخل'); ctx.redraw(); }
    },
    cancel: async (d) => { const o = find(d.id); if (await confirmBox('إلغاء الطلب', `ستعود الكميات المحجوزة متاحة.${paid[o.id] ? ` المدفوع ${num(paid[o.id])} يبقى في الدخل، وإذا أرجعته للزبون سجّله في الصرف.` : ''}`, 'إلغاء الطلب')) { if (await set(o, 'cancelled', 'أُلغي الطلب')) ctx.redraw(); } },
  };
}
