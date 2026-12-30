// الدخل والصرف
import { $, h, raw, icon, shape, num, money, sum, group, METHODS, iso, addDays, range, pickPeriod, dShort, dTime, digits, modal, searchBar, liveTable, confirmBox, toast, errText, field, table, seg, bars, shrink } from './ui.js';
import { INCOME_CATS, EXPENSE_CATS } from './ai-spec.js';

const st = { inc: { kind: 'month', off: 0 }, exp: { kind: 'month', off: 0 } };
export const KINDS = { day: 'يوم', week: 'أسبوع', month: 'شهر', year: 'سنة' };
export const rangeBar = (r) => h`<div class="rb">${seg('kind', KINDS, r.kind)}<div class="nav"><button class="ib" data-do="off" data-v="-1" aria-label="الفترة السابقة">${icon('next')}</button><button type="button" class="when" data-do="pick" aria-label="اختيار تاريخ: ${r.label}">${icon('cal')}<b>${r.label}</b></button><button class="ib" data-do="off" data-v="1" aria-label="الفترة التالية" ${raw(r.off >= 0 ? 'disabled' : '')}>${icon('prev')}</button></div></div>`;
export const rangeActs = (s, ctx) => ({ kind: (d) => { s.kind = d.v; s.off = 0; ctx.redraw(); }, off: (d) => { s.off = Math.min(0, s.off + +d.v); ctx.redraw(); }, pick: async () => { const o = await pickPeriod(range(s.kind, s.off)); if (o != null && o !== s.off) { s.off = o; ctx.redraw(); } } });
const SRC = { manual: 'يدوي', ai: 'ذكي', sale: 'مسح كود', order: 'طلب' };
const dateAttr = (ctx) => ctx.can('income_edit') ? '' : `min="${addDays(iso(), -1)}" max="${iso()}"`;

const incomeForm = (ctx, r = {}) => h`<div class="fg">${field('المبلغ', 'amount', { num: 1, req: 1, value: r.amount })}${field('التاريخ', 'date', { type: 'date', req: 1, value: r.date || iso(), attr: dateAttr(ctx) })}
  ${field('طريقة الدفع', 'method', { options: METHODS, value: r.method })}${field('التصنيف', 'category', { options: [...new Set([...INCOME_CATS, r.category].filter(Boolean))], value: r.category })}${field('الوصف', 'description', { cls: 'full', value: r.description, ph: 'مثال: باقة ورد جوري' })}</div>`;
const pos = (v) => { const n = +v.amount; if (!(n > 0)) throw new Error('أدخل مبلغاً أكبر من صفر'); return { ...v, amount: n }; };

export async function income(ctx, el) {
  const { store, pid } = ctx, s = st.inc, r = range(s.kind, s.off), all = ctx.can('income_all') || ctx.can('reports'), edit = ctx.can('income_edit'), add = ctx.can('income');
  const [rows, mem] = await Promise.all([store.list('income', { project: pid, from: r.from, to: r.to }), all ? store.memberNames(pid) : []]);
  const names = Object.fromEntries(mem.map((m) => [m.user_id, m.display_name])), total = sum(rows);
  el.innerHTML = h`<header class="ph"><h1>الدخل</h1>${add && h`<button class="btn beige" data-do="add">${icon('plus')} إدخال يدوي</button>`}</header>
  ${add && h`<section class="card purple smart">${shape('flower')}<h2>${icon('spark')} تسجيل تلقائي</h2><p>اكتب ما بعته بكلامك، أو صوّر دفتر المبيعات أو ورقة الشبكة. تراجع النتيجة قبل حفظها.</p>
    <form id="smart"><textarea id="smart-text" rows="2" aria-label="وصف المبيعات" placeholder="مثال: بعت اليوم ٣ باقات بـ ٤٥٠ شبكة وشمعة ٦٥ كاش"></textarea>
    <div class="row"><label class="btn line file">${icon('camera')} <span>أرفق صورة</span><input type="file" id="smart-file" accept="image/*"></label><button class="btn ink" type="submit">${icon('spark')} اقرأ وسجّل</button></div></form></section>`}
  ${rangeBar(r)}
  <div class="g3"><section class="card beige">${shape('tulip')}<h2>إجمالي الدخل</h2><p class="big">${money(total)}</p><p>${num(rows.length)} عملية${!all && ' سجلتها أنت'}</p></section>
  <section class="card leaf"><h2>حسب طريقة الدفع</h2>${rows.length ? bars(group(rows, (x) => METHODS[x.method]), total) : h`<p>لا يوجد دخل في هذه الفترة</p>`}</section>
  <section class="card leaf"><h2>حسب التصنيف</h2>${rows.length ? bars(group(rows, (x) => x.category).slice(0, 4), total) : h`<p>لا يوجد دخل في هذه الفترة</p>`}</section></div>
  <section class="card deep"><h2>العمليات</h2>${searchBar(s.q)}</section>`.s;
  const lt = liveTable(el, s, rows, (x) => [x.date, dShort(x.date), dTime(new Date(x.created_at)), x.description, x.category, METHODS[x.method], SRC[x.source], names[x.created_by], x.amount, num(x.amount)], (f) => h`${table([
    { t: 'التاريخ', f: (x) => h`${dShort(x.date)} <small>${dTime(new Date(x.created_at))}</small>` }, { t: 'الوصف', cls: 'grow', f: (x) => x.description || '—' }, { t: 'التصنيف', f: (x) => x.category }, { t: 'الدفع', f: (x) => METHODS[x.method] },
    { t: 'المصدر', f: (x) => h`<span class="tag">${SRC[x.source]}</span>${x.pending && h` <span class="tag pend">على الجهاز</span>`}` }, ...(all ? [{ t: 'سجّلها', f: (x) => names[x.created_by] || '—' }] : []), { t: 'المبلغ', n: 1, f: (x) => h`<b>${money(x.amount)}</b>` },
    ...(edit ? [{ t: '', cls: 'acts', f: (x) => h`<button class="ib" data-do="edit" data-id="${x.id}" aria-label="تعديل">${icon('edit')}</button><button class="ib" data-do="del" data-id="${x.id}" aria-label="حذف">${icon('trash')}</button>` }] : [])], f.slice(0, ctx.limit), s.q ? 'لا توجد نتيجة مطابقة للبحث.' : 'لا توجد عمليات في هذه الفترة. سجّل أول عملية من الأعلى.')}${ctx.more(f)}`, sum);

  const fi = $('#smart-file', el); if (fi) fi.onchange = () => { $('.file span', el).textContent = fi.files[0]?.name || 'أرفق صورة'; };
  if (add) $('#smart', el).onsubmit = async (e) => {
    e.preventDefault(); const text = $('#smart-text', el).value.trim(), f = fi.files[0]; if (!text && !f) { toast('اكتب ما بعته أو أرفق صورة', 1); return; }
    const b = $('#smart [type=submit]', el); b.disabled = true; b.classList.add('busy');
    try { const out = await store.ai({ project: pid, kind: 'income', text, file: f ? await shrink(f) : null, today: iso() }); await review(ctx, out); }
    catch (x) { if (x.queued) { $('#smart-text', el).value = ''; fi.value = ''; $('.file span', el).textContent = 'أرفق صورة'; } else toast(errText(x), 1); }
    b.disabled = false; b.classList.remove('busy');
  };
  return {
    ...rangeActs(s, ctx), ...lt,
    add: async () => { if (await modal({ title: 'إضافة دخل', body: incomeForm(ctx), submit: (v) => store.insert('income', { ...pos(v), project_id: pid, source: 'manual' }) })) { toast('تم الحفظ'); ctx.redraw(); } },
    edit: async (d) => { const x = rows.find((i) => i.id === d.id); if (await modal({ title: 'تعديل الدخل', body: incomeForm(ctx, x), submit: async (v) => { await store.update('income', x.id, pos(v)); } })) { toast('تم الحفظ'); ctx.redraw(); } },
    del: async (d) => {
      const x = rows.find((i) => i.id === d.id);
      if (await confirmBox('حذف العملية', x.source === 'sale' ? `سيُحذف مبلغ ${num(x.amount)} وتعود البضاعة المباعة إلى المخزون.` : `سيُحذف مبلغ ${num(x.amount)} نهائياً.`, 'حذف')) { try { await store.remove('income', x.id); toast('تم الحذف'); ctx.redraw(); } catch (e) { toast(errText(e), 1); } }
    },
  };
}

// مراجعة ما قرأه الذكاء الاصطناعي قبل الحفظ
export const reviewRead = (ctx, out) => review(ctx, out);
async function review(ctx, { rows, note }) {
  if (!rows.length) { toast(note || 'لم أجد مبالغ واضحة، أعد الصياغة أو أدخل يدوياً', 1); return false; }
  const ok = await modal({
    title: `راجع ${num(rows.length)} ${rows.length > 1 ? 'عمليات' : 'عملية'} قبل الحفظ`, wide: true, ok: 'حفظ الكل',
    body: h`${note && h`<p class="hint">${note}</p>`}${rows.map((r, i) => h`<fieldset class="rv" data-i="${i}"><button type="button" class="ib" data-rm aria-label="استبعاد هذه العملية">${icon('trash')}</button>${incomeForm(ctx, r)}</fieldset>`)}`,
    setup: (d) => d.addEventListener('click', (e) => { if (e.target.closest('[data-rm]')) e.target.closest('fieldset').remove(); }),
    submit: async (_, d) => {
      const out = [...d.querySelectorAll('fieldset')].map((f) => ({ ...pos(Object.fromEntries([...f.querySelectorAll('[name]')].map((x) => [x.name, x.value]))), project_id: ctx.pid, source: 'ai' }));
      if (!out.length) throw new Error('لا توجد عمليات للحفظ'); await ctx.store.insert('income', out);
    },
  });
  if (ok) { toast('تم حفظ الدخل'); ctx.redraw(); }
  return ok;
}

const expenseForm = (r = {}) => h`<div class="fg">${field('الإجمالي مع الضريبة', 'amount', { num: 1, req: 1, value: r.amount })}${field('منها ضريبة', 'vat', { num: 1, value: r.vat || 0 })}${field('المورّد', 'vendor', { value: r.vendor })}${field('رقم الفاتورة', 'invoice_no', { value: r.invoice_no })}
  ${field('التاريخ', 'date', { type: 'date', req: 1, value: r.date || iso() })}${field('التصنيف', 'category', { options: [...new Set([...EXPENSE_CATS, r.category].filter(Boolean))], value: r.category })}${field('طريقة الدفع', 'method', { options: METHODS, value: r.method })}${field('الوصف', 'description', { cls: 'full', value: r.description })}</div>`;
// فاتورة مكررة محتملة: نفس المبلغ ونفس الأصناف (الوصف)، ومعها نفس رقم الفاتورة،
// أو إذا لم يُكتب رقم: نفس المورّد والتاريخ والضريبة. الفاتورة الواحدة قد تُسجَّل صفاً لكل صنف، فالرقم وحده لا يكفي.
const nrm = (s) => digits(String(s ?? '')).toLowerCase().replace(/[\s\-_#/\\.:،,]+/g, '').replace(/^0+/, '');
function sameAs(x, y) {
  if (+x.amount !== +y.amount || nrm(x.description) !== nrm(y.description)) return '';
  const a = nrm(x.invoice_no), b = nrm(y.invoice_no);
  if (a && b) return a === b ? (x.date === y.date ? 'نفس رقم الفاتورة والمبلغ والأصناف' : 'نفس رقم الفاتورة والمبلغ والأصناف بتاريخ مختلف') : '';
  return +x.vat === +y.vat && x.date === y.date && nrm(x.vendor) === nrm(y.vendor) ? 'نفس المورّد والتاريخ والمبلغ والأصناف' : '';
}
function findDups(list) {   // يُعلَّم الأحدث فقط، ما لم يؤكَّد أنه ليس مكرراً
  const out = new Map(), by = [...list].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  by.forEach((x, i) => { if (x.dup_ok) return; for (const y of by.slice(0, i)) { const why = sameAs(x, y); if (why) { out.set(x.id, { o: y, why }); return; } } });
  return out;
}
const posE = (v) => { const x = pos({ ...v, vat: +v.vat || 0 }); if (x.vat >= x.amount) throw new Error('الضريبة يجب أن تكون أقل من الإجمالي'); return x; };

export async function expenses(ctx, el) {
  const { store, pid } = ctx, s = st.exp, r = range(s.kind, s.off), edit = ctx.can('expenses_edit');
  const [all, drafts] = await Promise.all([store.list('expenses', { project: pid, from: r.from, to: r.to, eq: { status: 'approved' } }), store.list('expenses', { project: pid, eq: { status: 'draft' }, dateCol: 'created_at' })]);
  const every = await store.list('expenses', { project: pid, dateCol: 'created_at' }).catch(() => [...all, ...drafts]), dups = findDups(every);
  const total = sum(all), find = (id) => drafts.find((x) => x.id === id) || all.find((x) => x.id === id) || every.find((x) => x.id === id);
  const dupOf = (x, self) => { for (const y of every) { if (y.id === self) continue; const why = sameAs(x, y); if (why) return { o: y, why }; } return null; };
  const warnOnce = () => { let warned = false; return (x, self) => { const m = dupOf(x, self); if (!m || warned) return m ? { dup_ok: true } : {}; warned = true; throw new Error(`تنبيه: ${m.why} مع فاتورة ${m.o.vendor || 'بلا مورّد'} بتاريخ ${dShort(m.o.date)} بمبلغ ${num(m.o.amount)}. راجعها، وإذا كانت فاتورة مختلفة اضغط الحفظ مرة ثانية.`); }; };
  const dupRows = every.filter((x) => dups.has(x.id));
  el.innerHTML = h`<header class="ph"><h1>الصرف</h1>${edit && h`<button class="btn beige" data-do="add">${icon('plus')} إدخال يدوي</button>`}</header>
  ${edit && h`<section class="card purple smart">${shape('leaf')}<h2>${icon('camera')} صوّر الفاتورة</h2><p>تُقرأ الفاتورة وتُسجَّل كمسودة مع صورتها، ولا تدخل في الحسابات إلا بعد اعتمادك.</p>
    <div class="row"><label class="btn ink file">${icon('camera')} <span>التقاط صورة</span><input type="file" data-up accept="image/*" capture="environment"></label><label class="btn line file">${icon('plus')} <span>اختيار ملفات</span><input type="file" data-up accept="image/*,application/pdf" multiple></label></div><p id="up-st" role="status"></p></section>`}
  ${drafts.length > 0 && h`<section class="card lilac"><h2>${edit ? 'بانتظار اعتمادك' : 'بانتظار الاعتماد'} (${num(drafts.length)})</h2><div class="drafts">${drafts.map((x) => h`<article><div><b>${x.vendor || 'مورّد غير محدد'}</b><span>${x.description}</span><small>${dShort(x.date)}، ${x.category}${x.invoice_no && `، فاتورة ${x.invoice_no}`}</small>${dups.has(x.id) && h`<button type="button" class="dupw" data-do="dup" data-id="${x.id}">${icon('warn')} قد تكون مكررة: ${dups.get(x.id).why}. اضغط للمراجعة</button>`}</div><p>${money(x.amount)}${+x.vat > 0 && h`<small>ضريبة ${num(x.vat)}</small>`}</p>
    <div class="row">${edit && h`<button class="btn ink sm" data-do="ok" data-id="${x.id}">${icon('check')} ${dups.has(x.id) ? 'مراجعة واعتماد' : 'اعتماد'}</button><button class="btn line sm" data-do="edit" data-id="${x.id}">تعديل</button>`}${x.image_path && h`<button class="btn line sm" data-do="img" data-id="${x.id}">الصورة</button>`}${edit && h`<button class="btn line sm" data-do="del" data-id="${x.id}">رفض</button>`}</div></article>`)}</div></section>`}
  ${dupRows.some((x) => x.status === 'approved') && h`<section class="card dupc"><h2>${icon('warn')} فواتير قد تكون مكررة (${num(dupRows.filter((x) => x.status === 'approved').length)})</h2><p>سُجّلت مرتين على ما يبدو. راجع كل واحدة وأكّد أنها ليست مكررة أو احذف الزائدة.</p><ul class="rows">${dupRows.filter((x) => x.status === 'approved').map((x) => h`<li><span>${x.vendor || 'مورّد غير محدد'}${x.invoice_no && ` — فاتورة ${x.invoice_no}`}<small>${dShort(x.date)}، ${dups.get(x.id).why}</small></span><b>${money(x.amount)} <button type="button" class="btn line sm" data-do="dup" data-id="${x.id}">مراجعة</button></b></li>`)}</ul></section>`}
  ${rangeBar(r)}
  <div class="g2"><section class="card beige">${shape('sprig')}<h2>إجمالي الصرف المعتمد</h2><p class="big">${money(total)}</p><p>${num(all.length)} عملية، منها ضريبة ${num(sum(all, (x) => x.vat))}</p></section>
  <section class="card leaf"><h2>أين ذهب المبلغ</h2>${all.length ? bars(group(all, (x) => x.category).slice(0, 5), total) : h`<p>لا يوجد صرف في هذه الفترة</p>`}</section></div>
  <section class="card deep"><h2>العمليات المعتمدة</h2>${searchBar(s.q)}</section>`.s;
  const lt = liveTable(el, s, all, (x) => [x.date, dShort(x.date), x.vendor, x.invoice_no, x.description, x.category, METHODS[x.method], SRC[x.source], x.amount, num(x.amount), x.vat], (f) => h`${table([{ t: 'التاريخ', f: (x) => h`${dShort(x.date)} <small>${dTime(new Date(x.created_at))}</small>` }, { t: 'المورّد', f: (x) => x.vendor || '—' }, { t: 'الوصف', cls: 'grow', f: (x) => x.description || '—' }, { t: 'التصنيف', f: (x) => x.category }, { t: 'الدفع', f: (x) => METHODS[x.method] }, { t: 'المصدر', f: (x) => h`<span class="tag">${SRC[x.source]}</span>${x.pending && h` <span class="tag pend">على الجهاز</span>`}${dups.has(x.id) && h` <button type="button" class="tag late" data-do="dup" data-id="${x.id}">مكرر؟</button>`}` },
    { t: 'المبلغ', n: 1, f: (x) => h`<b>${money(x.amount)}</b>` }, { t: '', cls: 'acts', f: (x) => h`${x.image_path && h`<button class="ib" data-do="img" data-id="${x.id}" aria-label="عرض الفاتورة">${icon('eye')}</button>`}${edit && h`<button class="ib" data-do="edit" data-id="${x.id}" aria-label="تعديل">${icon('edit')}</button><button class="ib" data-do="del" data-id="${x.id}" aria-label="حذف">${icon('trash')}</button>`}` }], f.slice(0, ctx.limit), s.q ? 'لا توجد نتيجة مطابقة للبحث.' : 'لا يوجد صرف معتمد في هذه الفترة.')}${ctx.more(f)}`, sum);

  el.querySelectorAll('[data-up]').forEach((inp) => {
    inp.onchange = async () => {
      const files = [...inp.files], msg = $('#up-st', el); let done = 0, later = 0; el.querySelectorAll('[data-up]').forEach((x) => { x.disabled = true; });
      for (const [i, f] of files.entries()) {
        msg.textContent = `جارٍ قراءة الفاتورة ${i + 1} من ${files.length}…`; let blob;
        try {
          blob = await shrink(f); const out = await store.ai({ project: pid, kind: 'expense', file: blob, today: iso() });
          if (!out.rows.length) throw new Error(out.note || 'لم أتمكن من قراءة الفاتورة');
          const image_path = await store.uploadInvoice(pid, blob);
          await store.insert('expenses', out.rows.map((x) => ({ ...x, vat: Math.min(x.vat, x.amount), project_id: pid, status: 'draft', source: 'ai', image_path }))); done++;
        } catch (e) {     // تعذرت القراءة: لا تضيع الصورة، يكمل المدير يدوياً
          if (e.queued) { later++; continue; }   // بلا إنترنت: حُفظت على الجهاز وتُقرأ لاحقاً
          toast(`${f.name}: ${errText(e)}`, 1);
          if (blob) await modal({ title: 'أكمل الفاتورة يدوياً', body: h`<p class="hint">تعذرت القراءة التلقائية. سيتم حفظ الصورة مع ما تدخله.</p>${expenseForm()}`, submit: async (v) => { const x = posE(v); await store.insert('expenses', { ...x, project_id: pid, status: 'approved', source: 'manual', image_path: await store.uploadInvoice(pid, blob) }); done++; } });
        }
      }
      if (done) toast(done > 1 ? `أضيفت ${num(done)} فواتير` : 'أضيفت الفاتورة'); else if (later > 1) toast(`حُفظت ${num(later)} صور على الجهاز، وتُقرأ عند عودة الإنترنت`); ctx.redraw();
    };
  });
  const acts = {
    ...rangeActs(s, ctx), ...lt,
    dup: async (d) => {
      const x = find(d.id), m = dups.get(x.id) || dupOf(x, x.id); if (!m) return; const y = m.o; let act = '';
      const col = (t, e) => h`<section><h3>${t} <span class="tag">${e.status === 'draft' ? 'بانتظار الاعتماد' : 'معتمدة'}</span></h3><dl>
        <dt>المورّد</dt><dd>${e.vendor || '—'}</dd><dt>رقم الفاتورة</dt><dd><bdi>${e.invoice_no || '—'}</bdi></dd><dt>التاريخ</dt><dd>${dShort(e.date)}</dd><dt>المبلغ</dt><dd><b>${money(e.amount)}</b>${+e.vat > 0 ? h` <small>ضريبة ${num(e.vat)}</small>` : ''}</dd><dt>التصنيف</dt><dd>${e.category}</dd><dt>الوصف</dt><dd>${e.description || '—'}</dd><dt>أُدخلت</dt><dd>${dShort(String(e.created_at).slice(0, 10))} ${dTime(new Date(e.created_at))}</dd></dl>
        ${e.image_path && h`<button type="button" class="btn line sm" data-act="img:${e.id}">${icon('eye')} صورة الفاتورة</button>`}</section>`;
      await modal({ title: 'فاتورة قد تكون مكررة', wide: true, ok: '', cancel: 'إغلاق', body: h`<p class="dupw">${icon('warn')} ${m.why}. قارن بينهما قبل ${x.status === 'draft' ? 'الاعتماد' : 'تركها في الحسابات'}.</p><div class="cmp">${col('الأحدث', x)}${col('المسجّلة قبلها', y)}</div>
        ${edit && h`<div class="row"><button type="button" class="btn ink sm" data-act="keep">${icon('check')} ليست مكررة${x.status === 'draft' ? '، اعتمدها' : ''}</button><button type="button" class="btn danger sm" data-act="drop">${x.status === 'draft' ? 'ارفض الأحدث' : 'احذف الأحدث'}</button></div>`}`,
        setup: (dl, close) => dl.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { act = b.dataset.act; close(); } }) });
      try {
        if (act === 'keep') { await store.update('expenses', x.id, { dup_ok: true, ...(x.status === 'draft' ? { status: 'approved' } : {}) }); toast(x.status === 'draft' ? 'تم الاعتماد' : 'أُزيل التنبيه'); ctx.redraw(); }
        else if (act === 'drop') await acts.del({ id: x.id });
        else if (act.startsWith('img:')) { await acts.img({ id: act.slice(4) }); await acts.dup(d); }
      } catch (e) { toast(errText(e), 1); }
    },
    add: async () => { const w = warnOnce(); if (await modal({ title: 'إضافة صرف', body: expenseForm(), submit: (v) => { const x = posE(v); return store.insert('expenses', { ...x, ...w(x), project_id: pid, source: 'manual', status: 'approved' }); } })) { toast('تم الحفظ'); ctx.redraw(); } },
    ok: async (d) => { if (dups.has(d.id)) return acts.dup(d); try { await store.update('expenses', d.id, { status: 'approved' }); toast('تم الاعتماد'); ctx.redraw(); } catch (e) { toast(errText(e), 1); } },
    edit: async (d) => {
      const x = find(d.id), dr = x.status === 'draft', warn = warnOnce(), changed = (a, b) => ['amount', 'vat', 'vendor', 'invoice_no', 'date', 'description'].some((k) => nrm(a[k]) !== nrm(b[k])) || (dr && dups.has(a.id));
      if (await modal({ title: dr ? 'تعديل واعتماد الفاتورة' : 'تعديل الصرف', ok: dr ? 'حفظ واعتماد' : 'حفظ', body: expenseForm(x), submit: async (v) => { const y = posE(v), w = changed(x, y) ? warn(y, x.id) : {}; await store.update('expenses', x.id, { ...y, ...w, status: 'approved' }); } })) { toast(dr ? 'تم الاعتماد' : 'تم الحفظ'); ctx.redraw(); }
    },
    img: async (d) => {
      try { const x = find(d.id), u = await store.invoiceUrl(x.image_path), pdf = /\.pdf(\?|$)|^data:application\/pdf/.test(u); await modal({ title: x.vendor || 'الفاتورة', wide: true, ok: '', cancel: 'إغلاق', body: pdf ? h`<a class="btn ink" href="${u}" target="_blank" rel="noopener">فتح ملف PDF</a>` : h`<img class="inv" src="${u}" alt="صورة الفاتورة">` }); }
      catch (e) { toast(errText(e), 1); }
    },
    del: async (d) => {
      const x = find(d.id);
      if (await confirmBox(x.status === 'draft' ? 'رفض الفاتورة' : 'حذف الصرف', `سيُحذف مبلغ ${num(x.amount)}${x.image_path ? ' مع صورة الفاتورة' : ''} نهائياً.`, 'حذف')) {
        try { await store.remove('expenses', x.id); if (x.image_path && ![...all, ...drafts].some((y) => y.id !== x.id && y.image_path === x.image_path)) await store.removeInvoice(x.image_path); toast('تم الحذف'); ctx.redraw(); } catch (e) { toast(errText(e), 1); }
      }
    },
  };
  return acts;
}
