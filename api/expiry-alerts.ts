import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { isAuthorized } from './_lib/monthly-messaging.js';
import { collectExpiryAlerts, buildExpiryMail } from './_lib/expiry-alerts.js';
import { israelToday } from '../src/lib/vehicleExpiry.js';

/**
 * מייל יומי: רישיון וביטוח של רכבים בבעלות פרטית שפגים בתוך 30 יום (בקשת מעיין, 16/12/2026).
 *
 * תזמון: Vercel Cron כל יום ב-05:00 UTC (07:00 או 08:00 בישראל). ביום בלי פריט חדש לא יוצא מייל.
 * נמענים: EXPIRY_ALERT_TO, מופרד בפסיקים. ברירת המחדל היא עידן בלבד, עד שעידן מאשר את הנוסח ואת הנמענים.
 * כשל במייל משחרר את השורות שנתפסו ומחזיר 500, כך שהריצה הבאה (או הרצה ידנית) תשלח.
 * הרצה ידנית: x-sync-secret, עם ?dry=1 שמחזיר מה היה נשלח, בלי לכתוב ליומן ובלי לשלוח.
 */

const MAIL_WEBHOOK_URL = process.env.MAIL_WEBHOOK_URL || 'https://hook.us1.make.com/q03exyxcibffnuvzm2hbyxuj1h22oitl';
const ALERT_TO = process.env.EXPIRY_ALERT_TO || 'idan@ogensolutions.biz';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!isAuthorized(req)) return res.status(401).json({ error: 'unauthorized' });
  if (!SUPABASE_URL || !SERVICE_KEY) return res.status(500).json({ error: 'Supabase env missing' });

  const dry = req.query.dry === '1';
  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { db: { schema: 'fleet' }, auth: { persistSession: false } });

  try {
    const { result, fresh, claimedIds } = await collectExpiryAlerts(sb, israelToday(), dry);
    if (fresh.length === 0) return res.status(200).json({ ok: true, sent: false, ...result });

    const mail = buildExpiryMail(fresh, result.invalid);
    if (dry) return res.status(200).json({ ok: true, dryRun: true, to: ALERT_TO, subject: mail.subject, ...result });

    // כל כשל בשליחה (גם שגיאת רשת שנזרקת) משחרר את השורות שנתפסו, אחרת ההתראה הזו לא תצא לעולם
    let mailError: string | null = null;
    try {
      const r = await fetch(MAIL_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: ALERT_TO, subject: mail.subject, html: mail.html }),
      });
      if (!r.ok) mailError = `mail webhook HTTP ${r.status}`;
    } catch (e) {
      mailError = `mail webhook: ${e instanceof Error ? e.message : String(e)}`;
    }
    if (mailError) {
      const { error: relErr } = await sb.from('expiry_alert_log').delete().in('id', claimedIds);
      const release = relErr ? `; release failed: ${relErr.message}` : '';
      return res.status(500).json({ error: mailError + release, ...result });
    }
    await sb.from('expiry_alert_log').update({ mail_ok: true }).in('id', claimedIds);
    return res.status(200).json({ ok: true, sent: true, to: ALERT_TO, subject: mail.subject, ...result });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}
