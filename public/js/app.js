// تشغيل الموقع: الدخول، طلب مشروع، القائمة، والتنقل
import { $, $$, h, raw, icon, shape, modal, toast, errText, field, setCurrency, CUR, numeric } from './ui.js';
import { applyLang, setLang, getLang, applyTheme, setTheme, isDark, tr } from './i18n.js';
import { demoStore } from './store-demo.js';
import { supabaseStore } from './store-supabase.js';
import { withOffline } from './offline.js';
import { home, reports, settings, admin } from './views-main.js';
import { income, expenses, reviewRead } from './views-money.js';
import { goods, leaveGoods } from './views-goods.js';
import { orders } from './views-orders.js';
import { pos } from './views-pos.js';

const V = { home: ['الرئيسية', home], pos: ['البيع', pos, 'tag'], income: ['الدخل', income], expenses: ['الصرف', expenses], goods: ['البضاعة', goods], orders: ['الطلبات', orders], reports: ['التقارير', reports], team: ['الموظفون', settings, 'settings'], approvals: ['اعتماد المشاريع', admin, 'admin'] };
const app = $('#app');
applyTheme(); applyLang();
const prefs = () => h`<div class="prefs"><button type="button" data-pref="lang" translate="no" aria-label="${getLang() === 'en' ? 'تغيير اللغة إلى العربية' : 'Switch to English'}">${icon('globe')}<span>${getLang() === 'en' ? 'العربية' : 'English'}</span></button><button type="button" data-pref="theme" aria-label="${isDark() ? 'الوضع النهاري' : 'الوضع الليلي'}">${icon(isDark() ? 'sun' : 'moon')}<span>${isDark() ? 'نهاري' : 'ليلي'}</span></button></div>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pref]'); if (!b) return;
  if (b.dataset.pref === 'lang') setLang(getLang() === 'en' ? 'ar' : 'en'); else setTheme(isDark() ? 'light' : 'dark');
  rerender();
});
let lastCtx = null;   // سياق الصفحة الحالية، لمراجعة الدخل الذي قُرئ بعد عودة الإنترنت
let rerender = () => {};
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => rerender()); let store, me, project, user, limit = 60, seq = 0, acts = {};
const mem = { get: () => { try { return localStorage.getItem('project'); } catch { return null; } }, set: (v) => { try { localStorage.setItem('project', v); } catch { /* غير متاح */ } } };
const can = (p) => { const s = project?.perms || []; return project?.role === 'manager' || (project?.role === 'viewer' ? p === 'reports' : s.includes(p) || (p === 'income' && s.includes('income_edit')) || (p === 'goods' && s.includes('goods_manage'))); };
const allowed = () => project?.role === 'viewer' ? ['home', 'reports'] : project ? [can('reports') && 'home', (can('income') || can('goods')) && 'pos', (can('income') || can('income_all')) && 'income', (can('expenses_view') || can('expenses_edit')) && 'expenses', can('goods') && 'goods', can('orders') && 'orders', can('reports') && 'reports', project.role === 'manager' && 'team'].filter(Boolean) : [];

async function boot() {
  app.innerHTML = '<p class="wait" role="status">جارٍ التحميل…</p>';
  const demo = $('meta[name=store-mode]')?.content === 'demo' || new URLSearchParams(location.search).has('demo');
  if (demo) store = demoStore();
  else {
    let cfg; try { cfg = await (await fetch('/api/config')).json(); localStorage.setItem('cfg', JSON.stringify(cfg)); } catch { try { cfg = JSON.parse(localStorage.getItem('cfg')) || {}; } catch { cfg = {}; } }
    if (!cfg.url || !cfg.key) { gate(h`<h1>بقي ربط قاعدة البيانات</h1><p>أضف SUPABASE_URL و SUPABASE_ANON_KEY في إعدادات Vercel ثم أعد النشر. الخطوات في ملف README.</p><a class="btn beige" href="?demo">افتح النسخة التجريبية</a>`); return; }
    if (!window.supabase) { gate(h`<h1>تعذر تحميل الصفحة كاملة</h1><p>تحقق من الإنترنت ثم أعد المحاولة.</p><button class="btn beige" id="re">إعادة المحاولة</button>`); $('#re').onclick = () => location.reload(); return; }
    store = withOffline(await supabaseStore(cfg)); store.onSynced(() => rerender()); store.onReady((out, pid) => (lastCtx?.pid === pid ? reviewRead(lastCtx, out) : (toast('افتح المشروع الذي سُجّلت فيه القراءة ثم أعد المحاولة', 1), false)));
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    store.onRecovery(() => modal({ title: 'كلمة مرور جديدة', body: field('كلمة المرور', 'p', { type: 'password', req: 1, attr: 'minlength="8" autocomplete="new-password"' }), submit: (v) => store.setPassword(v.p).then(() => true) }).then((ok) => ok && toast('تغيّرت كلمة المرور')));
  }
  await enter();
}
async function enter() {
  rerender = () => { if ($('#view')) shell(); else enter(); };
  try {
    user = await store.session(); if (!user) { login('in'); return; }
    me = await store.me(user); const ok = me.projects.filter((p) => p.status === 'approved');
    project = ok.find((p) => p.id === mem.get()) || ok[0] || null; setCurrency(project?.currency);
    if (!project && !me.isAdmin) { pending(); return; }
    shell();
  } catch (e) { gate(h`<h1>تعذر فتح حسابك</h1><p>${errText(e)}</p><div class="row"><button class="btn beige" id="re">إعادة المحاولة</button><button class="btn line" id="lo">خروج</button></div>`); $('#re').onclick = enter; $('#lo').onclick = async () => { await store.signOut(); enter(); }; }
}

// ---------- الدخول والتسجيل (بلا اسم للموقع: كل مشروع يحمل اسمه بعد الدخول) ----------
function gate(body) { document.title = tr('إدارة المتجر'); app.innerHTML = h`${prefs()}<main class="gate"><div class="garden">${shape('flower')}${shape('sprig')}${shape('tulip')}${shape('leaf')}</div><section>${body}</section></main>`.s; }
function login(mode) {
  const up = mode === 'up', pw = field('كلمة المرور', 'password', { type: 'password', req: 1, attr: `minlength="${up ? 8 : 1}" dir="ltr" autocomplete="${up ? 'new' : 'current'}-password"`, ph: up ? '8 أحرف على الأقل' : '' });
  gate(h`<h1>${up ? 'أنشئ حسابك' : 'أهلاً بك في متجرك'}</h1><p>${up ? 'بعدها تسمّي مشروعك وترسله للاعتماد.' : 'سجّل الدخول لمتابعة الدخل والبضاعة والطلبات.'}</p><form id="f">${field('البريد الإلكتروني', 'email', { type: 'email', req: 1, attr: 'dir="ltr" autocomplete="email"' })}${pw}<p class="err" role="alert" hidden></p><button class="btn beige wide" type="submit">${up ? 'إنشاء الحساب' : 'دخول'}</button></form><div class="row"><button class="lk" id="sw">${up ? 'لدي حساب، تسجيل الدخول' : 'مشروع جديد؟ أنشئ حساباً'}</button>${!up && h`<button class="lk" id="fg">نسيت كلمة المرور</button>`}</div>`);
  $('#sw').onclick = () => login(up ? 'in' : 'up');
  const er = $('.err'), say = (m) => { er.textContent = m; er.hidden = false; };
  if (!up) $('#fg').onclick = async () => { const email = $('[name=email]').value.trim(); if (!email) { say('اكتب بريدك أولاً ثم اضغط نسيت كلمة المرور'); return; } try { await store.resetPassword(email); toast('أرسلنا رابط تغيير كلمة المرور إلى بريدك'); } catch (e) { say(errText(e)); } };
  $('#f').onsubmit = async (e) => {
    e.preventDefault(); const { email, password } = Object.fromEntries(new FormData(e.target)), b = $('[type=submit]', e.target); b.disabled = true; er.hidden = true;
    try { if (up) { const r = await store.signUp(email.trim(), password); if (r.confirm) { gate(h`<h1>أكّد بريدك</h1><p>أرسلنا رسالة إلى <bdi dir="ltr">${email}</bdi>. افتح الرابط فيها ثم سجّل الدخول.</p><button class="btn beige" id="bk">تسجيل الدخول</button>`); $('#bk').onclick = () => login('in'); return; } } else await store.signIn(email.trim(), password); await enter(); }
    catch (x) { say(errText(x)); b.disabled = false; }
  };
}
const projectForm = () => modal({ title: 'مشروع جديد', ok: me.isAdmin ? 'إنشاء المشروع' : 'إرسال للاعتماد', body: h`<div class="fg">${field('اسم المشروع', 'p_name', { req: 1, attr: 'minlength="2" maxlength="60"', ph: 'الاسم الذي يظهر في الموقع' })}${field('اسمك', 'p_person', { req: 1 })}${field('جوالك', 'p_phone', { type: 'tel', attr: 'dir="ltr"' })}${field('العملة', 'p_currency', { options: Object.fromEntries(Object.entries(CUR).map(([k, v]) => [k, `${k}  ${v}`])), value: 'SAR' })}</div>`, submit: async (v) => { const id = await store.rpc('request_project', v); mem.set(id); } });
function pending() {
  const p = me.projects, w = { pending: 'بانتظار الاعتماد', rejected: 'لم يُعتمد', suspended: 'موقوف مؤقتاً' };
  gate(h`${p.length ? h`<h1>${p[0].status === 'pending' ? 'طلبك قيد المراجعة' : 'المشروع غير متاح'}</h1><p>${p[0].status === 'pending' ? 'يفتح مشروعك فور اعتماده. حدّث الصفحة لمعرفة الحالة.' : 'تواصل مع إدارة النظام لمعرفة السبب.'}</p><ul class="rows">${p.map((x) => h`<li><span>${x.name}</span><b>${w[x.status]}</b></li>`)}</ul>` : h`<h1>سمِّ مشروعك</h1><p>لكل مشروع بياناته وموظفوه، ولا يراها غيرك. إذا كنت موظفاً وتوقف حسابك فتواصل مع مديرك.</p>`}
    <div class="row">${p.length ? h`<button class="btn beige" id="rf">تحديث الحالة</button>` : h`<button class="btn beige" id="np">إنشاء مشروع</button>`}<button class="btn line" id="lo">خروج</button></div>`);
  $('#rf') && ($('#rf').onclick = enter); $('#np') && ($('#np').onclick = async () => { if (await projectForm()) enter(); }); $('#lo').onclick = async () => { await store.signOut(); enter(); };
}

// ---------- الهيكل ----------
function shell() {
  const nav = [...allowed(), ...(me.isAdmin ? ['approvals'] : [])], ok = me.projects.filter((p) => p.status === 'approved'), name = project?.name || 'إدارة المشاريع';
  app.innerHTML = h`${store.mode === 'demo' && h`<div class="demo"><span>نسخة تجريبية ببيانات مولّدة، لا يُحفظ فيها شيء. شاهدها بحساب:</span><div class="seg">${Object.entries({ manager: 'المدير', staff: 'الموظف', viewer: 'المشاهد', owner: 'مالك المنصة' }).map(([k, t]) => h`<button data-role="${k}" aria-pressed="${store.role() === k ? 'true' : 'false'}">${t}</button>`)}</div></div>`}
    <div class="frame"><nav class="side" aria-label="القائمة"><div class="brand">${shape('flower')}${ok.length > 1 ? h`<select id="psel" aria-label="المشروع">${ok.map((p) => h`<option value="${p.id}" ${raw(p.id === project.id ? 'selected' : '')}>${p.name}</option>`)}</select>` : h`<b>${name}</b>`}</div>
      <div class="links">${nav.map((k) => h`<a href="#${k}" data-k="${k}">${icon(V[k][2] || k)}<span>${V[k][0]}</span></a>`)}</div>
      <div class="foot">${prefs()}<p class="who"><b>${project?.person || user?.email || ''}</b><small>${[project && ({ manager: 'المدير', viewer: 'مشاهد' }[project.role] || 'موظف'), me.isAdmin && 'مالك المنصة'].filter(Boolean).join('، ')}</small></p>${me.isAdmin && store.mode !== 'demo' && h`<button id="np">${icon('plus')}<span>مشروع جديد</span></button>`}${store.mode !== 'demo' && h`<button id="lo">${icon('out')}<span>خروج</span></button>`}</div></nav>
    <main id="view" tabindex="-1"></main></div>`.s;
  $$('[data-role]').forEach((b) => { b.onclick = () => { store.setRole(b.dataset.role); enter(); }; });
  $('#psel') && ($('#psel').onchange = (e) => { mem.set(e.target.value); enter(); }); $('#np') && ($('#np').onclick = async () => { if (await projectForm()) enter(); });
  $('#lo') && ($('#lo').onclick = async () => { await store.signOut(); leaveGoods(); enter(); });
  numeric($('#view'));
  $('#view').addEventListener('click', async (e) => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; if (b.dataset.do === 'more') { limit += 200; go(true); return; } await acts[b.dataset.do]?.(b.dataset, b); });
  go();
}
async function go(same) {
  const view = $('#view'); if (!view) return;
  const nav = $$('.side [data-k]'), k = nav.some((a) => a.dataset.k === location.hash.slice(1)) ? location.hash.slice(1) : nav[0]?.dataset.k, my = ++seq; if (!k) { $('#view').innerHTML = h`<section class="card leaf"><h2>لا توجد صفحات متاحة لك بعد</h2><p>اطلب من مدير المتجر أن يعطيك صلاحية من «الموظفون والإعدادات».</p></section>`.s; return; }
  if (!same) { limit = 60; leaveGoods(); }
  nav.forEach((a) => { if (a.dataset.k === k) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); nav.find((a) => a.dataset.k === k).scrollIntoView({ block: 'nearest', inline: 'center' });
  document.title = `${tr(V[k][0])} | ${project?.name || tr('إدارة المشاريع')}`; view.classList.add('loading');
  const el = document.createElement('div'); el.className = `v v-${k}`;
  const ctx = lastCtx = { store, project, pid: project?.id, manager: project?.role === 'manager', can, limit, redraw: () => go(true), reload: enter, more: (a) => a.length > limit && h`<button class="btn line sm" data-do="more">عرض المزيد (${a.length - limit})</button>` };
  let a = {}; try { a = await V[k][1](ctx, el); } catch (e) { console.error(e); el.innerHTML = h`<section class="card leaf"><h2>تعذر تحميل الصفحة</h2><p>${errText(e)}</p><button class="btn beige" data-do="retry">إعادة المحاولة</button></section>`.s; a = { retry: () => go() }; }
  if (my !== seq) return; acts = a; const y = scrollY; view.replaceChildren(el); view.classList.remove('loading'); scrollTo(0, same ? y : 0);
  if ((k === 'goods' || k === 'pos') && matchMedia('(pointer:fine)').matches) $('#code', el)?.focus({ preventScroll: true });
}
addEventListener('hashchange', () => go());
boot();
