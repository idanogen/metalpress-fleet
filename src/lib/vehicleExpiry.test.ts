// בדיקות ל-src/lib/vehicleExpiry.ts. הרצה: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getOwnershipKind, getOwnershipLabel, isLeaseVehicle, isPrivateVehicle, daysUntilDate, israelToday,
  getLeaseEndingAlerts, getPrivateExpiryReport, isTrackedVehicle, type ExpiryFields,
} from './vehicleExpiry.js';

const TODAY = '2026-12-16';
const car = (o: Partial<ExpiryFields> & { id: number }) => ({
  ownershipType: 'ליסינג', endDate: '', insuranceEndDate: '', licenseEndDate: '', ...o,
});

test('כל הכתיבים של סוג הבעלות שבפריוריטי מנורמלים', () => {
  for (const s of ['ליסינג', 'ליסנג', 'ליסניג', 'ליסינג מימוני']) assert.equal(getOwnershipKind(s), 'lease', s);
  for (const s of ['פרטית', 'בעלות פרטית']) assert.equal(getOwnershipKind(s), 'private', s);
  assert.equal(getOwnershipKind('חברה'), 'company');
  assert.equal(getOwnershipKind('השכרה'), 'rental');
  assert.equal(getOwnershipKind('משהו חדש'), 'other');
  assert.equal(getOwnershipLabel('משהו חדש'), 'משהו חדש');
  assert.equal(getOwnershipLabel('ליסינג מימוני'), 'ליסינג');
});

test('השכרה וחברה אינן ליסינג, ורק בעלות פרטית היא רכב פרטי', () => {
  assert.equal(isLeaseVehicle({ ownershipType: 'השכרה' }), false);
  assert.equal(isLeaseVehicle({ ownershipType: 'חברה' }), false);
  assert.equal(isPrivateVehicle({ ownershipType: 'חברה' }), false);
  assert.equal(isPrivateVehicle({ ownershipType: 'בעלות פרטית' }), true);
});

test('ימים עד תאריך: קלנדרי, עם שעה או בלי, ושגוי מחזיר null', () => {
  assert.equal(daysUntilDate('2026-12-16', TODAY), 0);
  assert.equal(daysUntilDate('2027-01-15T00:00:00+02:00', TODAY), 30);
  assert.equal(daysUntilDate('2026-12-01', TODAY), -15);
  assert.equal(daysUntilDate('', TODAY), null);
  assert.equal(daysUntilDate('לא תאריך', TODAY), null);
});

test('היום בישראל ולא ב-UTC: 23:30 UTC ב-31/12 הוא כבר 1/1 בישראל', () => {
  assert.equal(israelToday(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
  assert.equal(israelToday(new Date('2026-07-01T20:30:00Z')), '2026-07-01');
});

test('התראת ליסינג: לפי ENDDATE ולא לפי תאריך הביטוח, רק רכבי ליסינג, עד 100 יום', () => {
  const alerts = getLeaseEndingAlerts([
    car({ id: 1, endDate: '2027-03-25', insuranceEndDate: '2027-12-31' }), // 99 יום
    car({ id: 2, endDate: '2027-03-27' }), // 101 יום
    car({ id: 3, endDate: '2029-01-25', insuranceEndDate: '2027-01-01' }), // ביטוח קרוב, ליסינג רחוק
    car({ id: 4, ownershipType: 'חברה', endDate: '2027-01-01' }),
    car({ id: 5, ownershipType: 'השכרה', endDate: '2027-01-01' }),
    car({ id: 6, ownershipType: 'ליסינג מימוני', endDate: '2026-12-01' }), // כבר הסתיים, עדיין בצי
  ], TODAY);
  assert.deepEqual(alerts.map(a => [a.vehicle.id, a.days]), [[6, -15], [1, 99]]);
});

test('רכב פרטי: רישיון וביטוח בתוך 30 יום או שפגו, ותאריך דמה הולך ל"לא תקין"', () => {
  const report = getPrivateExpiryReport([
    car({ id: 1, ownershipType: 'פרטית', licenseEndDate: '2026-12-26', insuranceEndDate: '2026-12-31' }),
    car({ id: 2, ownershipType: 'פרטית', licenseEndDate: '2026-08-04', insuranceEndDate: '2036-01-01' }),
    car({ id: 3, ownershipType: 'פרטית', licenseEndDate: '2036-12-31', insuranceEndDate: '' }),
    car({ id: 4, ownershipType: 'פרטית', licenseEndDate: '2027-01-16', insuranceEndDate: '2027-01-15' }), // 31 ו-30
    car({ id: 5, ownershipType: 'חברה', licenseEndDate: '2026-12-20', insuranceEndDate: '2026-12-20' }),
  ], TODAY);
  assert.deepEqual(report.due.map(a => [a.vehicle.id, a.kind, a.days]), [
    [2, 'license', -134], [1, 'license', 10], [1, 'insurance', 15], [4, 'insurance', 30],
  ]);
  assert.deepEqual(report.invalid.map(x => [x.vehicle.id, x.kind]), [[2, 'insurance'], [3, 'license'], [3, 'insurance']]);
});

test('אוכלוסיית הצי: בלי חשבונות "שוטף" ובלי מושבת, עם מלאי', () => {
  assert.equal(isTrackedVehicle({ model: 'שוטף', driverName: 'כוכב' }), false);
  assert.equal(isTrackedVehicle({ model: 'קיה', driverName: 'מושבת' }), false);
  assert.equal(isTrackedVehicle({ model: 'קיה', driverName: 'מלאי' }), true);
});
