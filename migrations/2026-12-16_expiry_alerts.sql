-- MP-2, 16/12/2026: בקשות מעיין (ליסינג 100 יום, רישיון וביטוח של רכב פרטי חודש לפני).
-- לא הוחל על הפרודקשן. מחילים יחד עם הפריסה שעידן מאשר (כלל 3 ב-CLAUDE.md של הפרויקט).

-- 1. שם העמודה מטעה: RENTENDDATE בפריוריטי מתואר כ"ת. סיום ביטוח" (נבדק ב-$metadata של METL_EMPLOYEECARS).
--    לא משנים שם עכשיו: הדשבורד שבאוויר בוחר lease_end_date בשמו, ו-sync_vehicle_from_priority כותב אליה.
--    שינוי השם נשאר לפריסה נפרדת, יחד עם עדכון הפונקציה בשיטת ה-replace הממוקד.
comment on column fleet.vehicles.lease_end_date is
  'RENTENDDATE מפריוריטי = ת. סיום ביטוח (לא סיום ליסינג). סיום החוזה/הליסינג הוא end_date (ENDDATE).';

-- 2. יומן התראות התפוגה. השורה נתפסת לפני השליחה (insert ... on conflict do nothing), ולכן ריצה שנייה
--    באותו יום לא שולחת שוב. תאריך התפוגה הוא חלק מהמפתח: כשהביטוח מתחדש בפריוריטי, ההתראה הבאה תצא.
create table if not exists fleet.expiry_alert_log (
  id bigserial primary key,
  vehicle_id bigint not null,
  kind text not null check (kind in ('license', 'insurance')),
  expiry_date date not null,
  plate_number text,
  driver_name text,
  alerted_at timestamptz not null default now(),
  mail_ok boolean,
  constraint expiry_alert_log_unique unique (vehicle_id, kind, expiry_date)
);

grant all on fleet.expiry_alert_log to service_role;
grant usage on sequence fleet.expiry_alert_log_id_seq to service_role;
alter table fleet.expiry_alert_log enable row level security;
