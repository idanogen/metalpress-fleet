-- הדוח החודשי של צריכת מייק למטלפרס (api/make-usage-report.ts, עידן 19/11/2026).
-- make_usage_monthly: תמונה פר תרחיש בסוף כל חודש, להשוואה מול החודש הבא.
-- make_usage_reports: שורה אחת לחודש, נתפסת לפני השליחה, ולכן המייל יוצא פעם אחת גם אם הקרון רץ פעמיים.
-- נגיש רק למפתח השירות של הפונקציה: RLS בלי מדיניות, ובלי הרשאות ל-anon ול-authenticated.
create table if not exists public.make_usage_monthly (
  month date not null,
  scenario_id bigint not null,
  name text not null,
  folder text not null,
  credits numeric not null,
  primary key (month, scenario_id)
);
create table if not exists public.make_usage_reports (
  month date primary key,
  total numeric not null,
  account_total numeric not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.make_usage_monthly enable row level security;
alter table public.make_usage_reports enable row level security;
revoke all on public.make_usage_monthly, public.make_usage_reports from anon, authenticated;
