// نسخة تجريبية في الذاكرة ببيانات مولّدة — لا تتصل بأي قاعدة بيانات ولا تحفظ شيئاً
import { iso, addDays, sum, seasonOf, b64 } from './ui.js';
import { prompt, schema, clean } from './ai-spec.js';

export function demoStore() {
  let s = 7, n = 0; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)], id = () => `d${++n}`;
  const P = 'demo', T = iso(), who = { manager: 'u1', staff: 'u2', viewer: 'u4', owner: 'u1' }; let role = 'manager';
  const now = (d, hh = 10) => { const x = new Date(`${d}T${String(hh).padStart(2, '0')}:20:00`), lim = Date.now() - (24 - hh) * 6e4; return new Date(Math.min(+x, lim)).toISOString(); };   // لا وقت في المستقبل
  const db = {
    projects: [{ id: P, name: 'Patchuoli', currency: 'SAR', status: 'approved' }],
    members: [{ id: 'm1', project_id: P, user_id: 'u1', role: 'manager', display_name: 'المدير', email: 'manager@example.com', active: true },
      { id: 'm2', project_id: P, user_id: 'u2', role: 'staff', display_name: 'موظف الاستقبال', email: 'staff@example.com', active: true, perms: ['income', 'goods', 'income_all', 'orders'] },
      { id: 'm3', project_id: P, user_id: 'u3', role: 'staff', display_name: 'منسّق الورد', email: 'florist@example.com', active: false, perms: ['goods'] },
      { id: 'm4', project_id: P, user_id: 'u4', role: 'viewer', display_name: 'الشريك', email: 'partner@example.com', active: true, perms: [] }],
    products: [['R1001', 'ورد جوري أحمر', 'ورد طبيعي', 'حبة', 8, 3.5, 140, 60], ['R1002', 'ورد جوري أبيض', 'ورد طبيعي', 'حبة', 8, 3.5, 46, 60], ['T1001', 'توليب بنفسجي', 'ورد طبيعي', 'حبة', 10, 5, 90, 40],
      ['L1001', 'ليليوم', 'ورد طبيعي', 'حبة', 15, 8, 12, 25], ['B2001', 'باقة باتشولي', 'باقات', 'باقة', 220, 95, 14, 5], ['B2002', 'باقة العيد', 'باقات', 'باقة', 180, 80, 22, 10],
      ['G3001', 'صندوق هدايا مخمل', 'هدايا', 'قطعة', 85, 38, 31, 12], ['G3002', 'شمعة باتشولي', 'هدايا', 'قطعة', 65, 27, 4, 10], ['V4001', 'فازة زجاج', 'مستلزمات', 'قطعة', 45, 18, 19, 8], ['W4002', 'ورق تغليف كوري', 'مستلزمات', 'رول', 30, 12, 26, 10]]
      .map(([code, name, category, unit, price, cost, qty, min_qty]) => ({ id: id(), project_id: P, code, name, category, unit, price, cost, qty, min_qty, track: category !== 'باقات', active: true })),
    income: [], expenses: [], stock_moves: [], orders: [], day_closes: [], day_opens: [],
    requests: [{ id: 'r1', name: 'مشتل الندى', owner_name: 'صاحب الطلب', owner_email: 'nada@example.com', phone: '0500000001', status: 'pending', created_at: now(T), staff_count: 0 },
      { id: P, name: 'Patchuoli', owner_name: 'المدير', owner_email: 'manager@example.com', phone: '', status: 'approved', created_at: now(addDays(T, -120)), staff_count: 2 },
      { id: 'r3', name: 'ركن الهدايا', owner_name: 'صاحبة المتجر', owner_email: 'gifts@example.com', phone: '0500000002', status: 'approved', created_at: now(addDays(T, -40)), staff_count: 3 }],
  };
  const move = (p, type, delta, o = {}) => { db.stock_moves.push({ id: id(), project_id: P, product_id: p.id, type, delta, price: p.price, note: '', date: T, created_by: who[role], created_at: new Date().toISOString(), ...o }); };
  for (let i = 400; i >= 0; i--) {
    const d = addDays(T, -i), wk = [4, 5].includes(new Date(`${d}T12:00`).getDay()), k = 1 + Math.floor(rnd() * (wk ? 4 : 2.4));
    for (let j = 0; j < k; j++) {
      const p = pick(db.products), q = p.price > 100 ? 1 + Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 12), iid = id(), o = { created_by: pick(['u1', 'u2']), created_at: now(d, 10 + j * 2) };
      db.income.push({ id: iid, project_id: P, date: d, amount: p.price * q, method: pick(['cash', 'card', 'card', 'transfer']), category: p.category || 'أخرى', description: `${q} × ${p.name}`, source: 'sale', ...o });
      if (i < 120) move(p, 'sale', -q, { date: d, income_id: iid, ...o });
    }
    if (i % 5 === 2) { db.expenses.push({ id: id(), project_id: P, date: d, amount: 250 + Math.round(rnd() * 420), vat: 0, vendor: pick(['مزرعة الورد', 'مورد الزهور']), invoice_no: String(2000 + i), category: 'ورد وبضاعة', method: 'transfer', description: 'ورد وتوريد أسبوعي', status: 'approved', source: pick(['ai', 'manual']), created_at: now(d, 9) }); if (i < 120) move(pick(db.products.slice(0, 4)), 'purchase', 50, { date: d, created_at: now(d, 9) }); }
    if (d.endsWith('-01')) for (const [c, v, a] of [['إيجار', 'إيجار المحل', 2500], ['رواتب', 'رواتب الموظفين', 3200], ['كهرباء وماء', 'فاتورة الكهرباء', 340]]) db.expenses.push({ id: id(), project_id: P, date: d, amount: a, vat: 0, vendor: v, invoice_no: '', category: c, method: 'transfer', description: '', status: 'approved', source: 'manual', created_at: now(d, 8) });
  }
  { const d3 = addDays(T, -3); db.expenses.push({ id: id(), project_id: P, date: d3, amount: 402.5, vat: 52.5, vendor: 'مستلزمات التغليف', invoice_no: '7841', category: 'تغليف ومستلزمات', method: 'card', description: 'ورق تغليف وشرائط ساتان', status: 'approved', source: 'manual', created_at: now(d3, 11) }); }
  { const w = db.expenses.filter((x) => x.invoice_no && x.status === 'approved' && x.vendor !== 'مستلزمات التغليف').at(-1); if (w) db.expenses.push({ ...w, id: id(), source: 'ai', created_at: now(T, 8) }); }   // فاتورة سُجّلت مرتين للتجربة
  db.expenses.push({ id: id(), project_id: P, date: T, amount: 402.5, vat: 52.5, vendor: 'مستلزمات التغليف', invoice_no: '7841', category: 'تغليف ومستلزمات', method: 'card', description: 'ورق تغليف وشرائط ساتان', status: 'draft', source: 'ai', created_at: now(T) });
  const B = (c) => db.products.find((p) => p.code === c);
  const order = (no, days, customer, items, paid, status, due_time, fixed) => {
    const due = fixed || addDays(T, days), o = { id: id(), project_id: P, no, customer, phone: '0500000000', season: fixed ? seasonOf(fixed) : days > 3 ? 'زواج ومناسبات' : 'تخرج', due_date: due, due_time, fulfil: no % 2 ? 'delivery' : 'pickup', address: '', notes: '', status, created_at: now(addDays(T, -2)), items: items.map(([c, q]) => ({ id: id(), product_id: B(c).id, name: B(c).name, qty: q, price: B(c).price })) };
    o.total = sum(o.items, (x) => x.qty * x.price); db.orders.push(o);
    if (paid) db.income.push({ id: id(), project_id: P, date: addDays(T, -2), amount: paid, method: 'transfer', category: 'طلبات', description: `دفعة طلب #${no} — ${customer}`, source: 'order', order_id: o.id, created_by: 'u1', created_at: now(addDays(T, -2)) });
  };
  order(31, 0, 'أم خالد', [['B2001', 2], ['G3002', 2]], 300, 'ready', '17:00'); order(32, 1, 'شركة الواحة', [['B2001', 4]], 400, 'preparing', '10:30'); order(33, 5, 'نورة', [['R1001', 60], ['V4001', 6]], 250, 'new', '16:00');
  order(34, 0, 'عائلة السالم', [['B2002', 18], ['G3001', 10]], 1500, 'new', '20:00', '2027-02-12'); order(35, 0, 'مجلس الحي', [['B2002', 30]], 2000, 'new', '09:00', '2027-03-09'); order(36, 0, 'هند', [['B2001', 3], ['G3001', 6]], 0, 'new', '18:00', '2027-03-10');

  const perms = () => role === 'staff' ? db.members.find((m) => m.user_id === 'u2').perms : role === 'viewer' ? ['reports'] : null;
  const ro = () => { if (role === 'viewer') throw new Error('لا تملك صلاحية لهذه العملية'); };
  const can = (p) => !perms() || perms().includes(p) || (p === 'income' && perms().includes('income_edit')) || (p === 'goods' && perms().includes('goods_manage'));
  const need = (p) => { if (!can(p)) throw new Error('لا تملك صلاحية لهذه العملية'); };
  const mgr = () => need('_manager');
  const NEED = { income: 'income_edit', expenses: 'expenses_edit', products: 'goods_manage', product_costs: 'goods_manage' };
  const prod = (pid) => db.products.find((p) => p.id === pid && p.active);
  const take = (p, q) => { if (p.track !== false && p.qty < q) throw new Error(`الكمية غير كافية من «${p.name}» — المتوفر ${p.qty}`); };
  const ord = (oid) => db.orders.find((x) => x.id === oid);
  const rpcs = {
    sell({ p_items, p_method, p_discount, p_date }) {
      const c = p_items.map((x) => ({ p: prod(x.id), q: +x.qty, pr: x.price != null ? +x.price : null })); c.forEach(({ p, q }) => take(p, q));
      const total = sum(c, (x) => x.q * (x.pr ?? x.p.price)) - (p_discount || 0); if (total <= 0) throw new Error('إجمالي البيع يجب أن يكون أكبر من صفر');
      const iid = id(); db.income.push({ id: iid, project_id: P, date: p_date, amount: total, method: p_method, category: Object.entries(c.reduce((a, x) => { const k = x.p.category || 'أخرى'; a[k] = (a[k] || 0) + x.q * (x.pr ?? x.p.price); return a; }, {})).sort((a, b) => b[1] - a[1])[0]?.[0] || 'أخرى', description: c.map((x) => `${x.q} × ${x.p.name}${x.pr != null && x.pr !== +x.p.price ? ` (بسعر ${x.pr} بدل ${x.p.price})` : ''}`).join('، ') + (p_discount ? ` (خصم ${p_discount})` : ''), source: 'sale', created_by: who[role], created_at: new Date().toISOString() });
      c.forEach(({ p, q }) => { if (p.track !== false) p.qty -= q; move(p, 'sale', -q, { income_id: iid, date: p_date }); }); return iid;
    },
    add_move({ p_product, p_type, p_qty, p_note, p_date }) {
      const p = prod(p_product); if (p.track === false) throw new Error('هذا المنتج بلا مخزون، يُباع مباشرة'); let d = p_type === 'adjust' ? p_qty - p.qty : p_type === 'purchase' ? p_qty : -p_qty; if (p_type === 'adjust') need('goods_manage'); else if (!(p_qty > 0)) throw new Error('أدخل كمية أكبر من صفر');
      if (!d) return; if (d < 0) take(p, -d); p.qty += d; move(p, p_type, d, { note: p_note || '', date: p_date || T });
    },
    open_day({ p_date, p_opening }) {
      need('income'); const old = db.day_opens.find((x) => x.date === p_date); if (old && perms()) throw new Error('كاش بداية اليوم مسجل من قبل، والمدير فقط يعدّله');
      if (old) old.opening = p_opening; else db.day_opens.push({ id: id(), project_id: P, date: p_date, opening: p_opening, created_at: new Date().toISOString() }); return p_opening;
    },
    close_day({ p_date, p_opening, p_out, p_counted, p_card, p_note }) {
      need('income'); const old = db.day_closes.find((x) => x.date === p_date); if (old && perms()) throw new Error('أُقفل هذا اليوم من قبل، والمدير فقط يعيد الإقفال');
      p_opening = db.day_opens.find((x) => x.date === p_date)?.opening ?? p_opening;
      const day = db.income.filter((x) => x.date === p_date), by = (m) => sum(day.filter((x) => x.method === m));
      const r = { id: id(), project_id: P, date: p_date, opening: p_opening, cash_sales: by('cash'), card_sales: by('card'), cash_out: p_out, counted: p_counted, card_total: p_card, note: p_note, created_by: who[role], created_at: new Date().toISOString() };
      db.day_closes = [...db.day_closes.filter((x) => x !== old), r]; return can('income_all') || can('reports') ? structuredClone(r) : { ok: true };
    },
    reserved_stock() { const m = {}; db.orders.filter((o) => ['new', 'preparing', 'ready'].includes(o.status)).forEach((o) => o.items.forEach((i) => { if (i.product_id) m[i.product_id] = (m[i.product_id] || 0) + +i.qty; })); return Object.entries(m).map(([product_id, qty]) => ({ product_id, qty })); },
    save_order({ p_order, p_items }) {
      need('orders'); const items = p_items.map((x) => ({ ...x, id: id() })), total = sum(items, (x) => x.qty * x.price);
      if (p_order.id) Object.assign(ord(p_order.id), p_order, { items, total }); else db.orders.push({ ...p_order, id: p_order.id = id(), project_id: P, no: Math.max(0, ...db.orders.map((o) => o.no)) + 1, status: 'new', items, total, created_at: new Date().toISOString() });
      return p_order.id;
    },
    pay_order({ p_order, p_amount, p_method, p_date }) {
      const o = ord(p_order), left = o.total - sum(db.income.filter((i) => i.order_id === o.id)); if (!(p_amount > 0) || p_amount > left) throw new Error(`المبلغ يجب أن يكون بين 1 والمتبقي ${left}`);
      db.income.push({ id: id(), project_id: P, date: p_date, amount: p_amount, method: p_method, category: 'طلبات', description: `دفعة طلب #${o.no} — ${o.customer}`, source: 'order', order_id: o.id, created_by: who[role], created_at: new Date().toISOString() });
    },
    set_order_status({ p_order, p_status }) {
      const o = ord(p_order);
      if (p_status === 'delivered') { const it = o.items.filter((i) => i.product_id); it.forEach((i) => take(prod(i.product_id), i.qty)); it.forEach((i) => { const p = prod(i.product_id); if (p.track !== false) p.qty -= i.qty; move(p, 'sale', -i.qty, { note: `طلب #${o.no}`, order_id: o.id }); }); }
      o.status = p_status;
    },
    member_names: () => db.members.map(({ user_id, display_name }) => ({ user_id, display_name })),
    set_my_name({ p_name }) { db.members.find((m) => m.user_id === who[role]).display_name = p_name; },
    admin_projects: () => structuredClone(db.requests),
    admin_set_status({ p_project, p_status }) { db.requests.find((r) => r.id === p_project).status = p_status; },
  };
  return {
    mode: 'demo', setRole: (r) => { role = r; }, role: () => role,
    session: async () => ({ id: who[role], email: 'demo' }), onRecovery() {}, signOut: async () => {},
    me: async () => ({ isAdmin: role === 'owner', projects: db.projects.map((p) => ({ ...p, role: ['staff', 'viewer'].includes(role) ? role : 'manager', perms: perms() || [], person: db.members.find((m) => m.user_id === who[role]).display_name })) }),
    async list(t, { from, to, dateCol = 'date', order = dateCol, asc = false, eq = {} }) {
      if (['staff', 'viewer'].includes(role) && (t === 'members' || (t === 'orders' && !can('orders')) || (t === 'expenses' && !['expenses_view', 'expenses_edit', 'reports'].some(can)))) return [];
      const r = db[t].filter((x) => (!from || x[dateCol] >= from) && (!to || x[dateCol] <= to) && Object.entries(eq).every(([k, v]) => x[k] === v) && (role !== 'staff' || t !== 'income' || can('income_all') || can('reports') || x.created_by === 'u2'));
      const c = (a, b) => a < b ? -1 : a > b ? 1 : 0;
      return structuredClone(r.sort((a, b) => (asc ? 1 : -1) * c(a[order], b[order]) || c(b.created_at || '', a.created_at || '')));
    },
    async insert(t, rows) {
      ro();
      return (Array.isArray(rows) ? rows : [rows]).map((x) => {
        if (t === 'products' && db.products.some((p) => p.active && p.code === x.code)) throw new Error('products_code_once');
        const r = { id: id(), created_by: who[role], created_at: new Date().toISOString(), ...(t === 'products' ? { qty: 0, cost: 0, track: true, active: true } : {}), ...(t === 'expenses' ? { status: 'approved' } : {}), ...x }; db[t].push(r); return structuredClone(r);
      });
    },
    async update(t, i, patch) { need(NEED[t] || '_manager'); Object.assign(db[t].find((x) => x.id === i), patch); },
    async remove(t, i) {
      need(NEED[t] || '_manager'); if (t === 'income') db.stock_moves.filter((m) => m.income_id === i && m.type === 'sale').forEach((m) => { const p = db.products.find((x) => x.id === m.product_id); if (p.track !== false) p.qty -= m.delta; move(p, 'return', -m.delta, { note: 'إلغاء بيع' }); });
      db[t] = db[t].filter((x) => x.id !== i);
    },
    async setCost(_, pid, cost) { ro(); prod(pid).cost = cost; },
    rpc: async (f, a) => { if (!['reserved_stock', 'member_names', 'set_my_name', 'admin_projects'].includes(f)) ro(); return rpcs[f](structuredClone(a || {})); },
    memberNames: async () => rpcs.member_names(),
    async ai({ kind, text, file, today }) {
      const smp = await window.claude?.use?.('sample');
      if (!smp) throw new Error('القراءة الذكية تعمل بعد ربط مفتاح Anthropic في الموقع المنشور');
      const ask = `${prompt(kind, today)}\n\nReply with only JSON matching this schema:\n${JSON.stringify(schema(kind))}\n\n<data>\n${text || 'اقرأ المرفق.'}\n</data>`;
      try { return clean(kind, await smp.json(ask, file ? { images: [file] } : {}), today); }
      catch (e) { throw new Error(e?.code === 'not_granted' ? 'اسمح للصفحة باستخدام Claude لتجربة القراءة الذكية' : 'تعذرت القراءة الآن، حاول مرة أخرى أو أدخل يدوياً'); }
    },
    async staff({ action, name, email, role: r }) { if (action === 'create') db.members.push({ id: id(), project_id: P, user_id: id(), role: r === 'viewer' ? 'viewer' : 'staff', display_name: name, email, active: true, perms: r === 'viewer' ? [] : ['income', 'goods'] }); return { ok: true }; },
    uploadInvoice: async (_, blob) => `data:${blob.type};base64,${await b64(blob)}`, invoiceUrl: async (p) => p, removeInvoice: async () => {},
  };
}
