// בדיקות לדוח צריכת מייק (api/_lib/make-usage.ts). הרצה: npx tsx --test api/_lib/make-usage.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSendMoment, reportMonth, prevMonth, compare, buildMail } from './make-usage.js';

test('שולח רק ביום האחרון בחודש בשעה 23 בישראל, בחורף ובקיץ', () => {
  assert.equal(isSendMoment(new Date('2026-11-30T21:59:00Z')), true);   // חורף: 23:59 בישראל
  assert.equal(isSendMoment(new Date('2026-11-30T20:59:00Z')), false);  // 22:59
  assert.equal(isSendMoment(new Date('2026-07-31T20:59:00Z')), true);   // קיץ: 23:59 בישראל
  assert.equal(isSendMoment(new Date('2026-07-31T21:59:00Z')), false);  // כבר 00:59 ב-1/8
  assert.equal(isSendMoment(new Date('2026-11-29T21:59:00Z')), false);  // לא היום האחרון
  assert.equal(isSendMoment(new Date('2027-02-28T21:59:00Z')), true);   // פברואר קצר
});

test('החודש של הדוח והחודש הקודם', () => {
  assert.equal(reportMonth(new Date('2026-11-30T21:59:00Z')), '2026-11-01');
  assert.equal(prevMonth('2026-11-01'), '2026-10-01');
  assert.equal(prevMonth('2027-01-01'), '2026-12-01');
});

test('השוואה ממוינת לפי מי שזז, וחדש בדוח מקבל אפס קודם', () => {
  const curr = [{ id: 1, name: 'א', folder: 'מטלפרס', credits: 100 }, { id: 2, name: 'ב', folder: 'מטלפרס', credits: 900 },
    { id: 3, name: 'ג', folder: 'ניהול עשן', credits: 50 }];
  const prev = [{ id: 1, name: 'א', folder: 'מטלפרס', credits: 400 }, { id: 2, name: 'ב', folder: 'מטלפרס', credits: 880 }];
  const out = compare(curr, prev);
  assert.deepEqual(out.map((x) => [x.id, x.diff]), [[1, -300], [3, 50], [2, 20]]);
});

test('חודש ראשון: בלי השוואה, והמייל אומר את זה', () => {
  const rows = compare([{ id: 1, name: 'א', folder: 'מטלפרס', credits: 1234 }], null);
  assert.equal(rows[0].diff, null);
  const { subject, html } = buildMail('2026-11-01', rows, 20000, null);
  assert.match(subject, /נובמבר 2026/);
  assert.match(html, /הדוח הראשון/);
  assert.doesNotMatch(html, /דולר/);
  assert.doesNotMatch(html, /[—–]/);
});
