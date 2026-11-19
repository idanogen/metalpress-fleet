import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { isAuthorized } from './_lib/monthly-messaging.js';
import {
  TEAM, FOLDERS, EXTRA, EXCLUDE, isSendMoment, reportMonth, prevMonth, compare, buildMail, priceOf, type ScenarioUse,
} from './_lib/make-usage.js';

/**
 * הדוח החודשי של צריכת מייק למטלפרס, במייל לעידן ביום האחרון בחודש ב-23:59 (בקשת עידן 19/11/2026).
 *
 * תזמון: Vercel Cron ב-20:59 וב-21:59 UTC בימים 28-31 (vercel.json). הפונקציה ממשיכה רק כשבישראל
 * השעה 23 ומחר ה-1, כך שבדיוק ריצה אחת בחודש עוברת, בקיץ ובחורף.
 * כפילות: שורה ב-make_usage_reports (מפתח = החודש) נתפסת באטומיות לפני השליחה. ריצה שנייה לא שולחת.
 * כשל במייל משחרר את השורה ומחזיר 500, כך שהרצה ידנית תשלח.
 * הרצה ידנית: x-sync-secret, עם ?dry=1 (מחזיר את המייל בלי לשמור ובלי לשלוח) או ?force=1 (בלי בדיקת השעה).
 */

const MAKE = 'https://us1.make.com/api/v2';
const MAIL_WEBHOOK_URL = process.env.MAIL_WEBHOOK_URL || 'https://hook.us1.make.com/q03exyxcibffnuvzm2hbyxuj1h22oitl';
const REPORT_TO = process.env.MAKE_USAGE_REPORT_TO || 'idan@ogensolutions.biz';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

interface MakeScenario { id: number; name: string; folderId?: number | null; centicredits?: number | null; operations?: number | null }

async function make<T>(path: string): Promise<T> {
  const r = await fetch(`${MAKE}${path}`, { headers: { Authorization: `Token ${process.env.MAKE_API_TOKEN}` } });
  if (!r.ok) throw new Error(`Make ${path.split('?')[0]} → ${r.status}`);
  return r.json() as Promise<T>;
}

// מחיר החבילה: אותו בסיס כמו hub_costs במרכז המערכות (348 דולר ל-240,000 קרדיטים, 11/2026). שינוי חבילה = לעדכן שם וכאן
const PLAN_USD = Number(process.env.MAKE_PLAN_USD) || 348;
const PLAN_CREDITS = Number(process.env.MAKE_PLAN_CREDITS) || 240_000;

/** שער הדולר היציג מבנק ישראל. כשל לא מפיל את הדוח: הוא יוצא בלי ההערכה הכספית */
async function usdRate(): Promise<number> {
  try {
    const r = await fetch('https://boi.org.il/PublicApi/GetExchangeRate?key=USD');
    return r.ok ? Number(((await r.json()) as { currentExchangeRate?: number }).currentExchangeRate) || 0 : 0;
  } catch { return 0; }
}

const creditsOf = (s: MakeScenario) => (s.centicredits != null ? s.centicredits / 100 : Number(s.operations || 0));

/** כל התרחישים בצוות (לאחוז מהחשבון) ומתוכם של מטלפרס */
async function readUsage(): Promise<{ mine: ScenarioUse[]; accountTotal: number }> {
  const { scenarios = [] } = await make<{ scenarios: MakeScenario[] }>(`/scenarios?teamId=${TEAM}&pg[limit]=1000`);
  const accountTotal = scenarios.reduce((n, s) => n + creditsOf(s), 0);
  const mine = scenarios
    .filter((s) => !EXCLUDE.has(s.id) && ((s.folderId != null && FOLDERS[s.folderId]) || EXTRA[s.id]))
    .map((s) => ({ id: s.id, name: s.name, folder: (s.folderId != null && FOLDERS[s.folderId]) || EXTRA[s.id], credits: creditsOf(s) }))
    .filter((s) => s.credits > 0);
  return { mine, accountTotal };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!isAuthorized(req)) return res.status(401).json({ error: 'unauthorized' });
  if (!process.env.MAKE_API_TOKEN) return res.status(500).json({ error: 'MAKE_API_TOKEN missing' });
  if (!SUPABASE_URL || !SERVICE_KEY) return res.status(500).json({ error: 'Supabase env missing' });
  const dry = req.query.dry === '1';
  const force = req.query.force === '1';
  const now = new Date();
  if (!dry && !force && !isSendMoment(now)) return res.status(200).json({ ok: true, skipped: 'not the last day at 23:xx in Israel' });

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const month = reportMonth(now);
  try {
    const { mine, accountTotal } = await readUsage();
    const { data: prevRows, error: prevErr } = await sb.from('make_usage_monthly')
      .select('scenario_id, name, folder, credits').eq('month', prevMonth(month));
    if (prevErr) throw new Error(`prev snapshot: ${prevErr.message}`);
    const prev = prevRows?.length ? prevRows.map((r) => ({ id: r.scenario_id, name: r.name, folder: r.folder, credits: Number(r.credits) })) : null;
    const rows = compare(mine, prev);
    const price = priceOf(PLAN_USD, PLAN_CREDITS, await usdRate());
    const mail = buildMail(month, rows, accountTotal, price);
    if (dry) return res.status(200).json({ ok: true, dry: true, month, accountTotal, rows, subject: mail.subject, html: mail.html });

    // תפיסה אטומית של החודש: רק מי שהכניס את השורה שולח
    const { data: lock, error: lockErr } = await sb.from('make_usage_reports')
      .upsert({ month, total: rows.reduce((s, x) => s + x.credits, 0), account_total: accountTotal },
        { onConflict: 'month', ignoreDuplicates: true }).select('month');
    if (lockErr) throw new Error(`lock: ${lockErr.message}`);
    if (!lock?.length) return res.status(200).json({ ok: true, skipped: 'already sent', month });

    const { error: snapErr } = await sb.from('make_usage_monthly').upsert(
      mine.map((x) => ({ month, scenario_id: x.id, name: x.name, folder: x.folder, credits: x.credits })),
      { onConflict: 'month,scenario_id' });
    if (snapErr) throw new Error(`snapshot: ${snapErr.message}`);

    const r = await fetch(MAIL_WEBHOOK_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: REPORT_TO, subject: mail.subject, html: mail.html }),
    });
    if (!r.ok) {
      await sb.from('make_usage_reports').delete().eq('month', month);
      return res.status(500).json({ error: `mail webhook HTTP ${r.status}`, month });
    }
    await sb.from('make_usage_reports').update({ sent_at: new Date().toISOString() }).eq('month', month);
    return res.status(200).json({ ok: true, month, scenarios: rows.length, subject: mail.subject });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('make-usage-report failed:', message);
    // כשל בריצה האמיתית לא נשאר שקט: מייל קצר לעידן (למשל מפתח מייק שפג)
    if (!dry) {
      await fetch(MAIL_WEBHOOK_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: REPORT_TO, subject: '⚠️ הדוח החודשי של מייק למטלפרס לא יצא',
          html: `<div dir="rtl">הדוח של ${month} נכשל: <span dir="ltr">${message.replace(/[<>&]/g, '')}</span>.`
            + ' פונקציה api/make-usage-report במערכת הצי.</div>' }),
      }).catch(() => undefined);
    }
    return res.status(500).json({ error: message });
  }
}
