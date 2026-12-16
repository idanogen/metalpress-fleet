// בדיקות למייל ההתראות (api/_lib/expiry-alerts.ts). הרצה: npm test
// הבדיקה עוברת דרך המנוע של השרת, ובכך מוכיחה שהוא מייבא את src/lib/vehicleExpiry.ts ולא עותק.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectExpiryAlerts, buildExpiryMail, toAlertVehicle } from './expiry-alerts.js';

const TODAY = '2026-12-16';
const VEHICLES = [
  { id: 1, plate_number: '31009603', model: 'קיה', ownership_type: 'פרטית', end_date: null,
    lease_end_date: '2026-12-31', license_end_date: '2026-12-26', current_driver: { name: 'דנה' } },
  { id: 2, plate_number: '11223344', model: 'שוטף', ownership_type: 'פרטית', end_date: null,
    lease_end_date: '2026-12-20', license_end_date: '2026-12-20', current_driver: { name: 'כוכב' } },
  { id: 3, plate_number: '59858703', model: 'טויוטה', ownership_type: 'ליסינג', end_date: '2027-03-24',
    lease_end_date: '2026-12-20', license_end_date: '2026-12-20', current_driver: { name: 'רון' } },
  { id: 4, plate_number: '9587663', model: 'יונדאי', ownership_type: 'בעלות פרטית', end_date: null,
    lease_end_date: '2036-12-31', license_end_date: '2036-12-31', current_driver: null },
];

/** לקוח Supabase מזויף: רכבים קבועים, ויומן שמתנהג כמו מפתח ייחודי */
function fakeSb(logged: Set<string>) {
  const key = (r: { vehicle_id: number; kind: string; expiry_date: string }) => `${r.vehicle_id}|${r.kind}|${r.expiry_date}`;
  let nextId = 100;
  return {
    from(table: string) {
      if (table === 'vehicles') return { select: () => ({ eq: async () => ({ data: VEHICLES, error: null }) }) };
      return {
        select: () => ({
          in: async () => {
            const data = [...logged].map(k => { const [v, kind, d] = k.split('|'); return { vehicle_id: +v, kind, expiry_date: d }; });
            return { data, error: null };
          },
        }),
        upsert: (rows: { vehicle_id: number; kind: string; expiry_date: string }[]) => ({
          select: async () => {
            const inserted = rows.filter(r => !logged.has(key(r)));
            inserted.forEach(r => logged.add(key(r)));
            return { data: inserted.map(r => ({ ...r, id: nextId++ })), error: null };
          },
        }),
      };
    },
  } as unknown as Parameters<typeof collectExpiryAlerts>[0];
}

test('lease_end_date בבסיס הנתונים הוא תאריך הביטוח', () => {
  const v = toAlertVehicle(VEHICLES[0]);
  assert.equal(v.insuranceEndDate, '2026-12-31');
  assert.equal(v.endDate, '');
});

test('רק רכב פרטי אמיתי בהתראה: לא "שוטף", לא ליסינג, ותאריך דמה לא תקין', async () => {
  const { result, fresh } = await collectExpiryAlerts(fakeSb(new Set()), TODAY, true);
  assert.deepEqual(fresh.map(a => [a.vehicle.id, a.kind]), [[1, 'license'], [1, 'insurance']]);
  assert.equal(result.invalid, 2);
});

test('ריצה שנייה לא שולחת שוב את מה שכבר נתפס, ו-dry לא כותב ליומן', async () => {
  const logged = new Set<string>();
  await collectExpiryAlerts(fakeSb(logged), TODAY, true);
  assert.equal(logged.size, 0);
  const first = await collectExpiryAlerts(fakeSb(logged), TODAY, false);
  assert.equal(first.fresh.length, 2);
  assert.equal(first.claimedIds.length, 2);
  const second = await collectExpiryAlerts(fakeSb(logged), TODAY, false);
  assert.equal(second.fresh.length, 0);
  const dryAfter = await collectExpiryAlerts(fakeSb(logged), TODAY, true);
  assert.equal(dryAfter.fresh.length, 0);
});

test('המייל: נושא, טבלה עם מספר הרכב, ובלי מקף ארוך', async () => {
  const { fresh } = await collectExpiryAlerts(fakeSb(new Set()), TODAY, true);
  const { subject, html } = buildExpiryMail(fresh, 2);
  // רכב אחד עם רישיון וביטוח: רכב אחד, לא שניים
  assert.match(subject, /1 רכבים פרטיים/);
  assert.match(html, /31009603/);
  assert.match(html, /26\/12\/2026/);
  assert.match(html, /ל-2 תאריכים/);
  assert.equal(/[—–]/.test(subject + html), false);
});
