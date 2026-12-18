// المدير ينشئ حسابات موظفيه ومشاهديه ويغيّر كلمات مرورهم
import { sb, handler, Fail, SERVICE } from './_supabase.js';

export default handler(async ({ project, action, name, email, password, user_id, role }, token) => {
  if (!SERVICE) throw new Fail(503, 'أضف SUPABASE_SERVICE_ROLE_KEY في إعدادات Vercel لتفعيل إضافة الموظفين');
  // الفحص بهوية المستخدم: هل هو مدير فعّال في مشروع معتمد؟
  const ok = await sb('/rest/v1/rpc/is_manager', { method: 'POST', token, body: { pid: project } });
  if (ok !== true) throw new Fail(403, 'هذه الصلاحية للمدير فقط');
  if (String(password || '').length < 8) throw new Fail(400, 'كلمة المرور 8 أحرف على الأقل');
  const admin = { key: SERVICE };

  if (action === 'create') {
    name = String(name || '').trim().slice(0, 80); email = String(email || '').trim().toLowerCase();
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw new Fail(400, 'أدخل الاسم والبريد بشكل صحيح');
    let user;
    try { user = await sb('/auth/v1/admin/users', { ...admin, method: 'POST', body: { email, password, email_confirm: true } }); }
    catch (e) {
      if (e.code === 'email_exists' || e.status === 422) throw new Fail(409, 'هذا البريد مسجل مسبقاً أو كلمة المرور ضعيفة');
      throw e;
    }
    try {
      await sb('/rest/v1/members', { ...admin, method: 'POST', body: { project_id: project, user_id: user.id, role: role === 'viewer' ? 'viewer' : 'staff', display_name: name, email } });
    } catch (e) { await sb(`/auth/v1/admin/users/${user.id}`, { ...admin, method: 'DELETE' }).catch(() => {}); throw e; }
    return { ok: true };
  }

  if (action === 'password') {
    if (!/^[0-9a-f-]{36}$/.test(user_id || '')) throw new Fail(400, 'الموظف غير محدد');
    const all = await sb(`/rest/v1/members?user_id=eq.${user_id}&select=project_id,role`, admin);
    // لا يغيّر المدير كلمة مرور حساب له علاقة بأي مشروع آخر
    if (all.length !== 1 || all[0].project_id !== project || !['staff', 'viewer'].includes(all[0].role))
      throw new Fail(403, 'لا يمكن تغيير كلمة مرور هذا الحساب من هنا');
    await sb(`/auth/v1/admin/users/${user_id}`, { ...admin, method: 'PUT', body: { password } });
    return { ok: true };
  }
  throw new Fail(400, 'عملية غير معروفة');
});
