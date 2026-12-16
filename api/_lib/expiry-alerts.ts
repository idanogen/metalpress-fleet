/**
 * מייל התראה על רישיון וביטוח של רכבים בבעלות פרטית, חודש לפני שהם פגים (בקשת מעיין, 16/12/2026).
 *
 * הבחירה מי בהתראה נעשית ב-getPrivateExpiryReport מ-src/lib/vehicleExpiry.ts, אותה פונקציה שהדשבורד
 * מציג בכרטיס "תוקף מתקרב". אין כאן עותק של הכלל (המלכודת של תזכורת 15/8/2026).
 * כל פריט נשלח פעם אחת: שורה ב-fleet.expiry_alert_log נתפסת באטומיות לפני השליחה.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

/** לקוח שמכוון לסכמה fleet (כמו getSupabase במנוע השליחה החודשית) */
type FleetClient = SupabaseClient<any, 'public', 'fleet'>; // eslint-disable-line @typescript-eslint/no-explicit-any
import {
  getPrivateExpiryReport, isTrackedVehicle, EXPIRY_LABEL, PRIVATE_ALERT_DAYS,
  type ExpiryAlert, type ExpiryFields,
} from '../../src/lib/vehicleExpiry.js';
import { render, p, table, esc, FLAME } from './emailkit.js';

const DASHBOARD_URL = 'https://metalpress-fleet.vercel.app';

export interface AlertVehicle extends ExpiryFields {
  id: number;
  plateNumber: string;
  model: string;
  driverName: string;
}

interface DbRow {
  id: number; plate_number: string | null; model: string | null; ownership_type: string | null;
  end_date: string | null; lease_end_date: string | null; license_end_date: string | null;
  current_driver: { name: string | null } | null;
}

/** הרכבים הפעילים, באותה אוכלוסייה של allVehicles בדשבורד */
export async function loadAlertVehicles(sb: FleetClient): Promise<AlertVehicle[]> {
  const { data, error } = await sb.from('vehicles')
    .select('id, plate_number, model, ownership_type, end_date, lease_end_date, license_end_date, '
      + 'current_driver:drivers!current_driver_id(name)')
    .eq('is_active', true);
  if (error) throw new Error(`vehicles: ${error.message}`);
  return ((data ?? []) as unknown as DbRow[]).map(toAlertVehicle).filter(isTrackedVehicle);
}

export function toAlertVehicle(v: DbRow): AlertVehicle {
  return {
    id: v.id,
    plateNumber: v.plate_number ?? '',
    model: v.model ?? '',
    driverName: v.current_driver?.name ?? '',
    ownershipType: v.ownership_type ?? '',
    endDate: v.end_date ?? '',
    // lease_end_date = RENTENDDATE = "ת. סיום ביטוח" בפריוריטי
    insuranceEndDate: v.lease_end_date ?? '',
    licenseEndDate: v.license_end_date ?? '',
  };
}

const HE_DATE = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const whenText = (days: number) => (days < 0 ? `פג לפני ${-days} ימים` : days === 0 ? 'היום' : `בעוד ${days} ימים`);

export function buildExpiryMail(fresh: ExpiryAlert<AlertVehicle>[], invalidCount: number): { subject: string; html: string } {
  // רכב עם רישיון וביטוח באותה התראה הוא רכב אחד ושתי שורות
  const cars = new Set(fresh.map((a) => a.vehicle.id)).size;
  const expired = fresh.filter((a) => a.days < 0).length;
  const subject = `🚗 ${cars} רכבים פרטיים: רישיון או ביטוח פג תוקף בקרוב`;
  const rows = fresh.map((a) => [
    esc(a.vehicle.driverName || 'ללא נהג'),
    `<span dir="ltr">${esc(a.vehicle.plateNumber)}</span>`,
    esc(EXPIRY_LABEL[a.kind]),
    `<span dir="ltr">${HE_DATE(a.date)}</span>`,
    a.days < 0 ? `<b style="color:${FLAME}">${whenText(a.days)}</b>` : whenText(a.days),
  ]);
  const invalidNote = invalidCount > 0
    ? ` בנוסף, ל-${invalidCount} תאריכים של רכבים פרטיים אין תאריך תקין בפריוריטי, והם מופיעים בדשבורד עד שיתוקנו.`
    : '';
  const html = render({
    title: `רישיון וביטוח: ${cars} רכבים פרטיים`,
    preheader: `${cars} רכבים פרטיים שהרישיון או הביטוח שלהם פג בתוך ${PRIVATE_ALERT_DAYS} יום`,
    intro: '',
    body:
      p(`אלה רכבים בבעלות פרטית שהרישיון או הביטוח שלהם פג בתוך ${PRIVATE_ALERT_DAYS} יום, או שכבר פג. `
        + 'כל רכב מופיע במייל פעם אחת לכל תאריך, וכשהתאריך יתחדש בפריוריטי ההתראה הבאה תצא בזמן.') +
      table(['נהג', 'מספר רכב', 'מה', 'תאריך', 'מתי'], rows, ['right', 'left', 'right', 'left', 'right']),
    tiles: [
      [String(cars), 'רכבים'],
      [String(fresh.length), 'מסמכים'],
      [String(expired), 'כבר פגו', FLAME],
    ],
    cta: ['לפתוח את הדשבורד', DASHBOARD_URL],
    note: `התאריכים נקראים מפריוריטי בסנכרון השבועי.${invalidNote}`,
    system: 'צי רכב',
    client: 'מטלפרס',
  });
  return { subject, html };
}

export interface ExpiryRunResult {
  today: string;
  due: number;
  fresh: { vehicle: string; plate: string; kind: string; date: string; days: number }[];
  invalid: number;
}

/** רץ על כל הצי, מחזיר מה בהתראה ומה חדש. בלי dry, הפריטים החדשים נתפסים ביומן לפני שהמייל נשלח */
export async function collectExpiryAlerts(
  sb: FleetClient, today: string, dry: boolean,
): Promise<{ result: ExpiryRunResult; fresh: ExpiryAlert<AlertVehicle>[]; claimedIds: number[] }> {
  const vehicles = await loadAlertVehicles(sb);
  const report = getPrivateExpiryReport(vehicles, today);
  const keyOf = (a: ExpiryAlert<AlertVehicle>) => `${a.vehicle.id}|${a.kind}|${a.date}`;

  let freshKeys: Set<string>;
  let claimedIds: number[] = [];
  if (dry) {
    const { data, error } = await sb.from('expiry_alert_log').select('vehicle_id, kind, expiry_date')
      .in('vehicle_id', report.due.map((a) => a.vehicle.id));
    if (error) throw new Error(`log read: ${error.message}`);
    const seen = new Set((data ?? []).map((r) => `${r.vehicle_id}|${r.kind}|${r.expiry_date}`));
    freshKeys = new Set(report.due.map(keyOf).filter((k) => !seen.has(k)));
  } else {
    const rows = report.due.map((a) => ({
      vehicle_id: a.vehicle.id, kind: a.kind, expiry_date: a.date,
      plate_number: a.vehicle.plateNumber, driver_name: a.vehicle.driverName,
    }));
    const { data, error } = rows.length
      ? await sb.from('expiry_alert_log')
        .upsert(rows, { onConflict: 'vehicle_id,kind,expiry_date', ignoreDuplicates: true })
        .select('id, vehicle_id, kind, expiry_date')
      : { data: [], error: null };
    if (error) throw new Error(`log claim: ${error.message}`);
    freshKeys = new Set((data ?? []).map((r) => `${r.vehicle_id}|${r.kind}|${r.expiry_date}`));
    claimedIds = (data ?? []).map((r) => r.id as number);
  }

  const fresh = report.due.filter((a) => freshKeys.has(keyOf(a)));
  return {
    fresh,
    claimedIds,
    result: {
      today,
      due: report.due.length,
      invalid: report.invalid.length,
      fresh: fresh.map((a) => ({
        vehicle: a.vehicle.driverName, plate: a.vehicle.plateNumber, kind: a.kind, date: a.date, days: a.days,
      })),
    },
  };
}
