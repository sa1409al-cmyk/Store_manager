-- إقفال اليوم: يعدّ العامل الدرج ويكتب مجموع جهاز الشبكة، والخادم يحسب المفروض والفرق.
-- يُشغَّل مرة واحدة في SQL Editor قبل نشر صفحة «البيع». لا يغيّر أي جدول موجود.
create table if not exists public.day_closes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  date date not null,
  opening numeric not null check (opening >= 0),
  cash_sales numeric not null,
  card_sales numeric not null,
  cash_out numeric not null default 0 check (cash_out >= 0),
  counted numeric not null check (counted >= 0),
  card_total numeric not null check (card_total >= 0),
  note text not null default '' check (length(note) <= 300),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  unique (project_id, date)
);
alter table public.day_closes enable row level security;
revoke all on public.day_closes from anon, authenticated;
grant select on public.day_closes to authenticated;
drop policy if exists day_closes_select on public.day_closes;
create policy day_closes_select on public.day_closes for select to authenticated
  using (public.can(project_id, 'income_all') or public.can(project_id, 'reports'));

-- حذف الإقفال للمدير فقط. التعديل يمر من close_day
grant delete on public.day_closes to authenticated;
drop policy if exists day_closes_delete on public.day_closes;
create policy day_closes_delete on public.day_closes for delete to authenticated using (public.is_manager(project_id));

-- كاش بداية اليوم: يُكتب أول الدوام ويبقى محفوظاً حتى الإقفال. لا يغيّره بعد الحفظ إلا المدير
create table if not exists public.day_opens (
  project_id uuid not null references public.projects(id) on delete cascade,
  date date not null,
  id uuid not null default gen_random_uuid(),
  opening numeric not null check (opening >= 0),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (project_id, date)
);
alter table public.day_opens enable row level security;
revoke all on public.day_opens from anon, authenticated;
grant select on public.day_opens to authenticated;
drop policy if exists day_opens_select on public.day_opens;
create policy day_opens_select on public.day_opens for select to authenticated
  using (public.can(project_id, 'income') or public.can(project_id, 'reports'));
-- الحذف للمدير فقط
grant delete on public.day_opens to authenticated;
drop policy if exists day_opens_delete on public.day_opens;
create policy day_opens_delete on public.day_opens for delete to authenticated using (public.is_manager(project_id));

create or replace function public.open_day(p_project uuid, p_date date, p_opening numeric)
returns numeric language plpgsql security definer set search_path to '' as $$
declare v numeric;
begin
  if not public.can(p_project, 'income') then raise exception 'لا تملك صلاحية لهذه العملية'; end if;
  if p_date is null or not public.staff_date_ok(p_project, p_date) then raise exception 'التاريخ غير مسموح'; end if;
  if p_opening is null or p_opening < 0 then raise exception 'أدخل كل المبالغ، واكتب صفر إذا لا يوجد'; end if;
  insert into public.day_opens as d (project_id, date, opening, created_by) values (p_project, p_date, p_opening, auth.uid())
  on conflict (project_id, date) do update set opening = excluded.opening, created_by = excluded.created_by, created_at = clock_timestamp() where public.is_manager(p_project)
  returning opening into v;
  if v is null then raise exception 'كاش بداية اليوم مسجل من قبل، والمدير فقط يعدّله'; end if;
  return v;
end $$;
revoke all on function public.open_day(uuid, date, numeric) from public, anon;
grant execute on function public.open_day(uuid, date, numeric) to authenticated;

-- الكتابة من هنا فقط. من لا يرى كل الدخل لا تصله الأرقام، ولا يعيد الإقفال إلا المدير
create or replace function public.close_day(p_project uuid, p_date date, p_opening numeric, p_out numeric, p_counted numeric, p_card numeric, p_note text default '')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare s_cash numeric; s_card numeric; r public.day_closes;
begin
  if not public.can(p_project, 'income') then raise exception 'لا تملك صلاحية لهذه العملية'; end if;
  if p_date is null or not public.staff_date_ok(p_project, p_date) then raise exception 'التاريخ غير مسموح'; end if;
  p_opening := coalesce((select o.opening from public.day_opens o where o.project_id = p_project and o.date = p_date), p_opening);   -- المسجل أول الدوام هو المعتمد
  if p_opening is null or p_out is null or p_counted is null or p_card is null or least(p_opening, p_out, p_counted, p_card) < 0 then raise exception 'أدخل كل المبالغ، واكتب صفر إذا لا يوجد'; end if;
  select coalesce(sum(amount) filter (where method = 'cash'), 0), coalesce(sum(amount) filter (where method = 'card'), 0)
    into s_cash, s_card from public.income where project_id = p_project and date = p_date;
  insert into public.day_closes as d (project_id, date, opening, cash_sales, card_sales, cash_out, counted, card_total, note, created_by)
  values (p_project, p_date, p_opening, s_cash, s_card, p_out, p_counted, p_card, left(coalesce(p_note, ''), 300), auth.uid())
  on conflict (project_id, date) do update set opening = excluded.opening, cash_sales = excluded.cash_sales, card_sales = excluded.card_sales,
    cash_out = excluded.cash_out, counted = excluded.counted, card_total = excluded.card_total, note = excluded.note, created_by = excluded.created_by, created_at = clock_timestamp()
    where public.is_manager(p_project)
  returning * into r;
  if r.id is null then raise exception 'أُقفل هذا اليوم من قبل، والمدير فقط يعيد الإقفال'; end if;
  if public.can(p_project, 'income_all') or public.can(p_project, 'reports') then return to_jsonb(r); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.close_day(uuid, date, numeric, numeric, numeric, numeric, text) from public, anon;
grant execute on function public.close_day(uuid, date, numeric, numeric, numeric, numeric, text) to authenticated;
