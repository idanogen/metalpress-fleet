import { useMemo, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, ShieldAlert, FileWarning } from 'lucide-react';
import type { Vehicle } from '@/types/fleet';
import {
  getLeaseEndingAlerts, getPrivateExpiryReport, israelToday, EXPIRY_LABEL,
  LEASE_ALERT_DAYS, PRIVATE_ALERT_DAYS, type ExpiryAlert,
} from '@/lib/vehicleExpiry';
import { formatDateHebrew, getDaysLabel } from '@/lib/fleetDates';

interface ExpiryAlertsCardProps {
  /** כל רכבי הצי כולל מלאי: רכב פרטי בלי טלפון לנהג נספר במלאי, והביטוח שלו עדיין חשוב */
  vehicles: Vehicle[];
  onSelectVehicle: (vehicle: Vehicle) => void;
}

const who = (v: Vehicle) => v.driverName || v.plateNumber;

function AlertRow({ a, onSelect }: { a: ExpiryAlert<Vehicle>; onSelect: (v: Vehicle) => void }) {
  const urgent = a.days <= 30;
  const color = a.days < 0 ? 'text-[#ff3b30]' : urgent ? 'text-[#c93400]' : 'text-[#86868b]';
  return (
    <button
      onClick={() => onSelect(a.vehicle)}
      className="w-full px-5 py-2.5 hover:bg-white/40 transition-colors flex items-center gap-3 text-start"
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[#1d1d1f] truncate">{who(a.vehicle)}</p>
        <p className="text-xs text-[#86868b] truncate">
          {a.kind === 'lease' ? a.vehicle.supplier || a.vehicle.model : EXPIRY_LABEL[a.kind]} · <bdi>{a.vehicle.plateNumber}</bdi>
        </p>
      </div>
      <div className="text-end shrink-0">
        <p className={`text-sm font-bold ${color}`}>{getDaysLabel(a.days)}</p>
        <p className="text-xs text-[#86868b]"><bdi>{formatDateHebrew(a.date)}</bdi></p>
      </div>
    </button>
  );
}

function Section({ icon: Icon, title, hint, children, empty }: {
  icon: typeof CalendarClock; title: string; hint: string; children: ReactNode; empty: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="px-5 pt-4 pb-2 flex items-center gap-2">
        <Icon className="w-4 h-4 text-[#86868b]" />
        <h3 className="text-sm font-bold text-[#1d1d1f]">{title}</h3>
        <span className="text-xs text-[#86868b]">{hint}</span>
      </div>
      {empty ? <p className="px-5 pb-4 text-xs text-[#86868b]">אין כרגע</p> : <div className="pb-2">{children}</div>}
    </div>
  );
}

/** בקשות מעיין מ-16/12/2026: ליסינג שמסתיים בתוך 100 יום, ורישיון וביטוח של רכב פרטי בתוך 30 יום */
export function ExpiryAlertsCard({ vehicles, onSelectVehicle }: ExpiryAlertsCardProps) {
  const { lease, priv } = useMemo(() => {
    const today = israelToday();
    return { lease: getLeaseEndingAlerts(vehicles, today), priv: getPrivateExpiryReport(vehicles, today) };
  }, [vehicles]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.45 }}
      className="glass-card overflow-hidden"
    >
      <div className="p-6 border-b border-white/30">
        <h2 className="text-lg font-bold text-[#1d1d1f]">תוקף מתקרב</h2>
        <p className="text-xs text-[#86868b] mt-1">סיום ליסינג, ורישיון וביטוח של רכבים בבעלות פרטית</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-black/[0.05]">
        <Section icon={CalendarClock} title="ליסינג מסתיים" hint={`בתוך ${LEASE_ALERT_DAYS} יום`} empty={lease.length === 0}>
          {lease.map(a => <AlertRow key={`l-${a.vehicle.id}`} a={a} onSelect={onSelectVehicle} />)}
        </Section>
        <Section
          icon={ShieldAlert}
          title="רכב פרטי: רישיון וביטוח"
          hint={`בתוך ${PRIVATE_ALERT_DAYS} יום`}
          empty={priv.due.length === 0 && priv.invalid.length === 0}
        >
          {priv.due.map(a => <AlertRow key={`${a.kind}-${a.vehicle.id}`} a={a} onSelect={onSelectVehicle} />)}
          {priv.invalid.length > 0 && (
            <div className="mx-5 mt-2 mb-2 rounded-xl bg-[#ff9500]/10 border border-[#ff9500]/20 p-3">
              <p className="text-xs font-bold text-[#c93400] flex items-center gap-1.5">
                <FileWarning className="w-3.5 h-3.5" />
                תאריך חסר או לא תקין בפריוריטי ({priv.invalid.length})
              </p>
              <ul className="mt-1.5 space-y-0.5">
                {priv.invalid.map(x => (
                  <li key={`${x.kind}-${x.vehicle.id}`}>
                    <button onClick={() => onSelectVehicle(x.vehicle)} className="text-xs text-[#424245] hover:underline text-start">
                      {who(x.vehicle)} · {EXPIRY_LABEL[x.kind]}: <bdi>{x.date ? formatDateHebrew(x.date) : 'אין תאריך'}</bdi>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>
      </div>
    </motion.div>
  );
}
