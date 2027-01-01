// العمل بلا إنترنت: يحفظ آخر بيانات وصلت، ويضع البيع والدخل والصرف والاستلام في طابور على الجهاز
// ويرفعه بالترتيب عند عودة الاتصال. كل عملية تحمل معرّفاً من الجهاز فلا تتكرر إذا أُرسلت مرتين.
import { h, icon, modal, toast, money, num, iso } from './ui.js';

// بديل لـ randomUUID في المتصفحات القديمة
if (window.crypto && !crypto.randomUUID) crypto.randomUUID = () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
const NEED_NET = 'هذه العملية تحتاج اتصالاً بالإنترنت';
const isNet = (e) => !navigator.onLine || /fetch|network|load failed|timed? ?out|ERR_INTERNET|AuthRetryable/i.test(`${e?.name} ${e?.message} ${e}`);
const dup = (e) => e?.code === '23505' || /duplicate key/i.test(e?.message || '');
const ls = {
  get: (k, d = null) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => {
    for (let i = 0; i < 2; i++) {
      try { localStorage.setItem(k, JSON.stringify(v)); return; } catch {   // امتلأت الذاكرة: امسح أقدم البيانات المحفوظة للعرض فقط
        Object.keys(localStorage).filter((x) => x.startsWith('oc:')).slice(0, 20).forEach((x) => localStorage.removeItem(x));
      }
    }
  },
};

// الصور لا تتسع في localStorage، فتُحفظ في IndexedDB على الجهاز حتى تُقرأ
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('offline-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const files = {
  put: async (k, v) => { const d = await idb(); await new Promise((ok, no) => { const tx = d.transaction('f', 'readwrite'); tx.objectStore('f').put(v, k); tx.oncomplete = ok; tx.onerror = () => no(tx.error); }); },
  get: async (k) => { const d = await idb(); return new Promise((ok, no) => { const q = d.transaction('f').objectStore('f').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); },
  del: async (k) => { try { const d = await idb(); d.transaction('f', 'readwrite').objectStore('f').delete(k); } catch { /* */ } },
};

export function withOffline(store) {
  let uid = ls.get('ou')?.id || 'anon', busy = false, onSynced = () => {}, onReady = null;
  const QK = () => `oq:${uid}`, queue = () => ls.get(QK(), []), save = (q) => { ls.set(QK(), q); paint(); };
  const ck = (...a) => `oc:${uid}:${JSON.stringify(a)}`;
  const push = (item) => { save([...queue(), { ...item, qid: crypto.randomUUID(), at: new Date().toISOString() }]); };
  const prodsOf = (project) => ls.get(`op:${uid}:${project}`, []);

  // ---------- قراءة: من الشبكة إن أمكن، وإلا آخر نسخة محفوظة، ثم تُضاف العمليات التي لم تُرفع ----------
  const cached = async (key, run) => {
    if (navigator.onLine) { try { const r = await run(); ls.set(key, r); return r; } catch (e) { if (!isNet(e)) throw e; } }
    const c = ls.get(key); if (c == null) throw new Error('لا توجد بيانات محفوظة على هذا الجهاز لهذه الصفحة بعد. افتحها مرة وأنت متصل');
    return c;
  };
  function pendingRows(t, o) {
    const q = queue().filter((x) => !x.err || true), rows = [];
    for (const x of q) {
      if (x.kind === 'insert' && x.t === t) rows.push(...x.rows.map((r) => ({ ...r, created_by: uid, created_at: x.at, pending: 1 })));
      if (x.kind === 'sell' && t === 'income') rows.push({ id: x.args.p_id, project_id: x.args.p_project, date: x.args.p_date, amount: x.total, method: x.args.p_method, category: 'مبيعات المحل', description: x.desc, source: 'sale', created_by: uid, created_at: x.at, pending: 1 });
      if (t === 'stock_moves' && x.kind === 'sell') rows.push(...x.args.p_items.map((i) => ({ id: `${x.qid}${i.id}`, project_id: x.args.p_project, product_id: i.id, type: 'sale', delta: -i.qty, date: x.args.p_date, created_at: x.at, pending: 1 })));
      if (t === 'stock_moves' && x.kind === 'move') rows.push({ id: x.args.p_id, project_id: x.project, product_id: x.args.p_product, type: x.args.p_type, delta: x.args.p_type === 'waste' ? -x.args.p_qty : x.args.p_qty, note: x.args.p_note, date: x.args.p_date, created_at: x.at, pending: 1 });
    }
    const { project, from, to, dateCol = 'date', eq = {} } = o;
    return rows.filter((r) => r.project_id === project && (!from || r[dateCol] >= from) && (!to || r[dateCol] <= to) && Object.entries(eq).every(([k, v]) => r[k] === v));
  }
  function adjustQty(list, project) {
    const d = {};
    for (const x of queue()) {
      if (x.kind === 'sell' && x.args.p_project === project) x.args.p_items.forEach((i) => { d[i.id] = (d[i.id] || 0) - i.qty; });
      if (x.kind === 'move' && x.project === project) d[x.args.p_product] = (d[x.args.p_product] || 0) + (x.args.p_type === 'waste' ? -x.args.p_qty : x.args.p_qty);
    }
    return list.map((p) => (d[p.id] && p.track !== false ? { ...p, qty: +p.qty + d[p.id] } : p));
  }

  // ---------- كتابة: تُرسل مباشرة، وإذا انقطع الاتصال تُحفظ في الطابور ----------
  const later = () => setTimeout(() => toast('حُفظت على الجهاز، وتُرفع تلقائياً عند عودة الإنترنت'), 450);
  async function tryOrQueue(send, item) {
    if (navigator.onLine) { try { return await send(); } catch (e) { if (!isNet(e)) throw e; } }
    push(item); later(); return null;
  }
  const online = (fn) => async (...a) => { if (!navigator.onLine) throw new Error(NEED_NET); try { return await fn(...a); } catch (e) { if (isNet(e)) throw new Error(NEED_NET); throw e; } };

  async function sendItem(x) {
    if (x.kind === 'insert') await store.insert(x.t, x.rows);
    else if (x.kind === 'sell') await store.rpc('sell', x.args);
    else if (x.kind === 'move') await store.rpc('add_move', x.args);
    else if (x.kind === 'read') {   // صورة أو نص حُفظ بلا إنترنت: يُقرأ الآن
      const file = x.fk ? await files.get(x.fk) : null; if (x.fk && !file) throw new Error('لم تعد الصورة موجودة على هذا الجهاز');
      const out = await store.ai({ project: x.project, kind: x.ak, text: x.text || '', file, today: x.today });
      if (x.ak === 'expense') {
        if (!out.rows.length) throw new Error(out.note || 'تعذرت قراءة الفاتورة، أدخلها يدوياً من الصورة');
        const image_path = file ? await store.uploadInvoice(x.project, file) : null;
        await store.insert('expenses', out.rows.map((r) => ({ ...r, vat: Math.min(r.vat, r.amount), project_id: x.project, status: 'draft', source: 'ai', image_path })));
        if (x.fk) files.del(x.fk);
      } else {
        if (!out.rows.length) throw new Error(out.note || 'لم أجد مبالغ واضحة، أدخلها يدوياً');
        return { ready: out };   // الدخل يُراجع قبل الحفظ: يبقى هنا حتى تفتحه
      }
    }
  }
  async function flush(manual) {
    if (busy || !navigator.onLine) return; const start = queue(); if (!start.length) return;
    busy = true; paint(); let sent = 0;
    try {
      try { await store.session(); } catch { return; }   // يجدّد جلسة الدخول قبل الرفع، ويحاول لاحقاً إن تعذّر
      for (const x of queue()) {
        if ((x.err && !manual) || x.ready) continue;
        try { const r = await sendItem(x); if (r?.ready) { save(queue().map((y) => (y.qid === x.qid ? { ...y, ready: r.ready, err: null } : y))); toast('قُرئ دخل حُفظ بلا إنترنت. افتح زر الحالة لمراجعته وحفظه'); continue; } sent++; save(queue().filter((y) => y.qid !== x.qid)); }
        catch (e) {
          if (dup(e)) { sent++; save(queue().filter((y) => y.qid !== x.qid)); continue; }
          if (isNet(e)) break;
          save(queue().map((y) => (y.qid === x.qid ? { ...y, err: e.message || String(e) } : y)));
        }
      }
    } finally { busy = false; paint(); }
    if (sent) { toast(`رُفعت ${num(sent)} عمليات حُفظت بلا إنترنت`); onSynced(); }
  }

  // ---------- مؤشر الحالة ----------
  let pill;
  // الزر يعيش بجانب زرّي اللغة والوضع، ويعود إليهما كلما أُعيد رسم الصفحة
  function place() {
    const home = document.querySelector('.foot .prefs') || document.querySelector('.prefs');
    if (home && pill.parentElement !== home) home.prepend(pill); else if (!home && !pill.isConnected) document.body.append(pill);
  }
  function paint() {
    if (!pill) { pill = document.createElement('button'); pill.type = 'button'; pill.className = 'net'; pill.onclick = review; new MutationObserver(() => { if (!pill.isConnected || !pill.parentElement.matches('.prefs')) place(); }).observe(document.body, { childList: true, subtree: true }); }
    place();
    const q = queue(), bad = q.filter((x) => x.err).length, rdy = q.filter((x) => x.ready).length, off = !navigator.onLine, text = off ? 'بلا إنترنت' : busy ? 'يُرفع الآن' : bad ? `تعذّر رفع ${num(bad)}` : rdy ? 'جاهز للمراجعة' : 'بانتظار الرفع';
    pill.hidden = !off && !q.length; pill.classList.toggle('bad', !!bad); pill.classList.toggle('off', off);
    pill.setAttribute('aria-label', q.length ? `${text}: ${num(q.length)}` : text); pill.title = pill.getAttribute('aria-label');
    pill.innerHTML = h`${icon(off ? 'offline' : bad ? 'warn' : 'spark')}<span>${text}</span>${q.length ? h`<b>${num(q.length)}</b>` : ''}`.s;
  }
  const label = (x) => x.kind === 'read' ? `${x.ak === 'expense' ? 'صورة فاتورة صرف' : 'قراءة دخل'}${x.text ? `: ${x.text.slice(0, 50)}` : x.fk ? ' (صورة)' : ''}${x.ready ? ` — ${num(x.ready.rows.length)} عمليات جاهزة للمراجعة` : ''}` : x.kind === 'sell' ? `بيع: ${x.desc} — ${money(x.total)}` : x.kind === 'move' ? `${x.args.p_type === 'purchase' ? 'استلام' : 'تالف'}: ${x.name || ''} × ${num(x.args.p_qty)}` : `${x.t === 'income' ? 'دخل' : 'صرف'}: ${x.rows.map((r) => `${r.description || r.vendor || r.category || ''} ${money(r.amount)}`).join('، ')}`;
  async function review() {
    const q = queue(); let next = null;
    await modal({ title: 'العمليات المحفوظة على الجهاز', ok: navigator.onLine && q.some((x) => !x.ready) ? 'ارفع الآن' : '', cancel: 'إغلاق',
      body: h`<p class="hint">${navigator.onLine ? 'تُرفع تلقائياً. العملية التي رفضها الخادم تبقى هنا مع السبب حتى تعيد المحاولة أو تحذفها.' : 'أنت بلا إنترنت. تُرفع هذه العمليات تلقائياً عند عودة الاتصال.'}</p>
        ${q.length ? h`<ul class="rows oq">${q.map((x) => h`<li><span>${label(x)}<small>${new Date(x.at).toLocaleString()}${x.err ? h` — <b class="down">${x.err}</b>` : ''}</small></span><span class="oqa">${x.ready && h`<button type="button" class="btn ink sm" data-oqr="${x.qid}">مراجعة وحفظ</button>`}${x.fk && h`<button type="button" class="ib" data-oqi="${x.fk}" aria-label="عرض الصورة">${icon('eye')}</button>`}<button type="button" class="ib" data-oq="${x.qid}" aria-label="حذف">${icon('trash')}</button></span></li>`)}</ul>` : h`<p>لا توجد عمليات بانتظار الرفع.</p>`}`,
      setup: (d, close) => d.addEventListener('click', async (e) => {
        const r = e.target.closest('[data-oqr]'); if (r) { next = r.dataset.oqr; close(); return; }
        const im = e.target.closest('[data-oqi]'); if (im) { const f = await files.get(im.dataset.oqi); if (f) window.open(URL.createObjectURL(f), '_blank', 'noopener'); return; }
        const b = e.target.closest('[data-oq]'); if (!b) return; const x = queue().find((y) => y.qid === b.dataset.oq); if (x?.fk) files.del(x.fk);
        save(queue().filter((y) => y.qid !== b.dataset.oq)); b.closest('li').remove(); onSynced();
      }),
      submit: () => flush(true) });
    if (next) {   // دخل قُرئ بعد عودة الاتصال: يفتح نافذة المراجعة المعتادة، ويُحذف من الطابور بعد الحفظ
      const x = queue().find((y) => y.qid === next);
      if (!onReady) { toast('افتح صفحة الدخل ثم أعد المحاولة', 1); return; }
      if (x && await onReady(x.ready, x.project)) { if (x.fk) files.del(x.fk); save(queue().filter((y) => y.qid !== x.qid)); }
    }
  }
  addEventListener('online', () => { paint(); flush(); }); addEventListener('offline', paint);
  setInterval(() => flush(), 30000);

  return {
    ...store,
    onSynced: (cb) => { onSynced = cb; paint(); setTimeout(() => flush(), 1500); },
    async session() {
      try {
        const u = await store.session();
        if (u) { uid = u.id; ls.set('ou', { id: u.id, email: u.email }); return u; }
        if (!navigator.onLine && ls.get('ou')) return ls.get('ou');
        return null;
      } catch (e) { if (isNet(e) && ls.get('ou')) return ls.get('ou'); throw e; }
    },
    signOut: async () => { try { localStorage.removeItem('ou'); } catch { /* */ } return store.signOut(); },
    me: (user) => cached(ck('me'), () => store.me(user)),
    async list(t, o) {
      let rows = await cached(ck('list', t, o), () => store.list(t, o));
      if (t === 'products') { ls.set(`op:${uid}:${o.project}`, rows.map(({ id, name, price, track }) => ({ id, name, price, track }))); rows = adjustQty(rows, o.project); }
      const p = pendingRows(t, o); return p.length ? [...p, ...rows.filter((r) => !p.some((x) => x.id === r.id))] : rows;
    },
    memberNames: (p) => cached(ck('names', p), () => store.memberNames(p)),
    async insert(t, rows) {
      if (!['income', 'expenses'].includes(t)) return online(store.insert)(t, rows);
      const list = (Array.isArray(rows) ? rows : [rows]).map((r) => ({ id: crypto.randomUUID(), ...r, date: r.date || iso() }));
      const r = await tryOrQueue(() => store.insert(t, list), { kind: 'insert', t, rows: list });
      return r || list;
    },
    async update(t, id, patch) {
      const q = queue(), x = q.find((y) => y.kind === 'insert' && y.t === t && y.rows.some((r) => r.id === id));
      if (x) { save(q.map((y) => (y === x ? { ...y, err: null, rows: y.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) } : y))); return; }
      return online(store.update)(t, id, patch);
    },
    async remove(t, id) {
      const q = queue(), x = q.find((y) => (y.kind === 'insert' && y.t === t && y.rows.some((r) => r.id === id)) || (y.kind === 'sell' && t === 'income' && y.args.p_id === id));
      if (x) { save(x.kind === 'insert' && x.rows.length > 1 ? q.map((y) => (y === x ? { ...y, rows: y.rows.filter((r) => r.id !== id) } : y)) : q.filter((y) => y !== x)); return; }
      return online(store.remove)(t, id);
    },
    async rpc(fn, args) {
      if (fn === 'sell') {
        const a = { ...args, p_id: crypto.randomUUID() }, pr = prodsOf(a.p_project), find = (id) => pr.find((p) => p.id === id) || { name: '', price: 0 };
        const total = a.p_items.reduce((s, i) => s + i.qty * (i.price ?? find(i.id).price), 0) - (a.p_discount || 0);
        return (await tryOrQueue(() => store.rpc(fn, a), { kind: 'sell', args: a, total, desc: a.p_items.map((i) => `${num(i.qty)} × ${find(i.id).name}`).join('، ') })) ?? a.p_id;
      }
      if (fn === 'add_move' && args.p_type !== 'adjust') {
        const a = { ...args, p_id: crypto.randomUUID() }, p = Object.keys(localStorage).filter((k) => k.startsWith(`op:${uid}:`)).map((k) => [k.split(':')[2], ls.get(k, []).find((x) => x.id === a.p_product)]).find(([, v]) => v);
        if (!p) return online(store.rpc)(fn, a);
        return tryOrQueue(() => store.rpc(fn, a), { kind: 'move', args: a, project: p[0], name: p[1].name });
      }
      if (['reserved_stock', 'member_names', 'is_platform_admin', 'admin_projects'].includes(fn)) return cached(ck('rpc', fn, args), () => store.rpc(fn, args));
      return online(store.rpc)(fn, args);
    },
    setCost: online(store.setCost),
    onReady: (cb) => { onReady = cb; },
    async ai(args) {   // بلا إنترنت: تُحفظ الصورة أو النص على الجهاز ويُقرأ عند عودة الاتصال
      if (!['income', 'expense'].includes(args.kind)) return online(store.ai)(args);
      if (navigator.onLine) { try { return await store.ai(args); } catch (e) { if (!isNet(e)) throw e; } }
      const fk = args.file ? `f:${crypto.randomUUID()}` : null; if (fk) await files.put(fk, args.file);
      push({ kind: 'read', ak: args.kind, project: args.project, text: args.text || '', fk, today: args.today });
      toast(args.kind === 'expense' ? 'حُفظت صورة الفاتورة على الجهاز، وتُقرأ تلقائياً عند عودة الإنترنت' : 'حُفظ على الجهاز، ويُقرأ عند عودة الإنترنت ثم تراجعه قبل الحفظ');
      const e = new Error('saved offline'); e.queued = true; throw e;
    }, staff: online(store.staff),
    uploadInvoice: online(store.uploadInvoice), invoiceUrl: online(store.invoiceUrl),
    pendingCount: () => queue().length,
  };
}
