// التخزين الفعلي: Supabase (حسابات + جداول + صور الفواتير)
import { b64 } from './ui.js';

export async function supabaseStore({ url, key }) {
  const db = window.supabase.createClient(url, key);
  const un = ({ data, error }) => { if (error) throw error; return data; };
  const token = async () => (await db.auth.getSession()).data.session?.access_token;
  const api = async (path, body) => {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || 'تعذر الاتصال بالخادم'); return d;
  };
  const SEL = { products: '*, product_costs(cost)', orders: '*, order_items(*)' };
  const norm = { products: (p) => { const c = p.product_costs; return { ...p, cost: +(Array.isArray(c) ? c[0]?.cost : c?.cost) || 0 }; }, orders: (o) => ({ ...o, items: o.order_items }) };

  return {
    mode: 'live',
    session: async () => (await db.auth.getSession()).data.session?.user || null,
    onRecovery: (cb) => db.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') setTimeout(cb, 0); }),
    signIn: async (email, password) => un(await db.auth.signInWithPassword({ email, password })),
    signUp: async (email, password) => {
      const d = un(await db.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } }));
      if (d.user && !d.user.identities?.length) throw new Error('already registered');
      return { confirm: !d.session };
    },
    signOut: () => db.auth.signOut(),
    resetPassword: async (email) => un(await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin })),
    setPassword: async (password) => un(await db.auth.updateUser({ password })),
    async me(user) {
      const [m, a] = await Promise.all([
        db.from('members').select('role, display_name, active, perms, projects(id, name, currency, status)').eq('user_id', user.id).eq('active', true).order('created_at').then(un),
        db.rpc('is_platform_admin').then(un)]);
      return { isAdmin: a === true, projects: m.filter((x) => x.projects).map((x) => ({ ...x.projects, role: x.role, perms: x.perms || [], person: x.display_name })) };
    },
    async list(t, { project, from, to, dateCol = 'date', order = dateCol, asc = false, eq = {} }) {
      const out = [];
      for (let i = 0; ; i += 1000) {           // Supabase يعيد 1000 صف كحد أقصى في كل طلب
        let q = db.from(t).select(SEL[t] || '*').eq('project_id', project);
        for (const [k, v] of Object.entries(eq)) q = q.eq(k, v);
        if (from) q = q.gte(dateCol, from); if (to) q = q.lte(dateCol, to);
        const r = un(await q.order(order, { ascending: asc }).order('created_at', { ascending: false }).order('id').range(i, i + 999));
        out.push(...r); if (r.length < 1000) break;
      }
      return norm[t] ? out.map(norm[t]) : out;
    },
    insert: async (t, rows) => un(await db.from(t).insert(rows).select()),
    update: async (t, id, patch) => { if (!un(await db.from(t).update(patch).eq('id', id).select('id')).length) throw new Error('row-level security'); },
    remove: async (t, id) => { if (!un(await db.from(t).delete().eq('id', id).select('id')).length) throw new Error('row-level security'); },
    setCost: async (project_id, product_id, cost) => un(await db.from('product_costs').upsert({ project_id, product_id, cost })),
    rpc: async (fn, args) => un(await db.rpc(fn, args)),
    memberNames: async (project) => un(await db.rpc('member_names', { p_project: project })),
    ai: async ({ file, ...p }) => api('/api/ai', { ...p, file: file ? { type: file.type, data: await b64(file) } : undefined }),
    staff: (p) => api('/api/staff', p),
    async uploadInvoice(project, blob) {
      const path = `${project}/${crypto.randomUUID()}.${blob.type === 'application/pdf' ? 'pdf' : blob.type === 'image/png' ? 'png' : 'jpg'}`;
      un(await db.storage.from('invoices').upload(path, blob, { contentType: blob.type })); return path;
    },
    invoiceUrl: async (path) => un(await db.storage.from('invoices').createSignedUrl(path, 600)).signedUrl,
    removeInvoice: (path) => db.storage.from('invoices').remove([path]),
  };
}
