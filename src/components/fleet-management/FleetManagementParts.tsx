import { AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import type { UrgencyLevel } from '@/types/fleet';
import { getUrgencyColor, getUrgencyLevel, getDaysUntil, formatDateHebrew, getDaysLabel, URGENCY_LABELS } from '@/lib/fleetDates';
import { YEARLY_DOC_MAX_DAYS } from '@/lib/vehicleExpiry';

// פוצל מ-FleetManagementPage.tsx (16/12/2026) לפני הוספת לשונית הביטוח, כדי שהקובץ יישאר מתחת ל-400 שורות.

/** yearly: רישיון או ביטוח, שמתחדשים כל שנה. תאריך רחוק מזה הוא תאריך דמה בפריוריטי, לא "תקין" */
export function DateCell({ dateStr, yearly = false }: { dateStr: string; yearly?: boolean }) {
  if (!dateStr) return <span className="text-[#c7c7cc]">-</span>;

  const days = getDaysUntil(dateStr);
  if (yearly && days > YEARLY_DOC_MAX_DAYS) {
    return (
      <div className="flex flex-col gap-0.5">
        <span className="text-[#1d1d1f] text-sm">{formatDateHebrew(dateStr)}</span>
        <span className="text-xs font-bold text-[#c93400]">תאריך לא תקין בפריוריטי</span>
      </div>
    );
  }
  const level = getUrgencyLevel(dateStr);
  const color = getUrgencyColor(level);

  return (
    <div className="flex items-center gap-2">
      <span className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${color.dot}`} />
      <div className="flex flex-col gap-0.5">
        <span className="text-[#1d1d1f] text-sm">{formatDateHebrew(dateStr)}</span>
        <span className={`text-xs font-bold ${color.text}`}>
          {level === 'expired' && (
            <span className={`inline-block px-1.5 py-0.5 rounded-md text-[10px] ml-1 ${color.badge}`}>
              {URGENCY_LABELS.expired}
            </span>
          )}
          {getDaysLabel(days)}
        </span>
      </div>
    </div>
  );
}

export function UrgencySummaryCards({ counts }: { counts: Record<UrgencyLevel, number> }) {
  const summaryCards = [
    {
      key: 'expired',
      label: 'פג תוקף',
      value: counts.expired,
      icon: AlertTriangle,
      iconBg: 'bg-[#ff3b30]/10',
      iconColor: 'text-[#ff3b30]',
    },
    {
      key: 'critical',
      label: 'עד 30 יום',
      value: counts.critical,
      icon: AlertTriangle,
      iconBg: 'bg-[#ff3b30]/10',
      iconColor: 'text-[#ff3b30]',
    },
    {
      key: 'warning-soon',
      label: '30 עד 90 יום',
      value: counts.warning + counts.soon,
      icon: Clock,
      iconBg: 'bg-[#ffcc00]/10',
      iconColor: 'text-[#b38600]',
    },
    {
      key: 'ok',
      label: 'תקין (90+ יום)',
      value: counts.ok,
      icon: ShieldCheck,
      iconBg: 'bg-[#34c759]/10',
      iconColor: 'text-[#248a3d]',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-6">
      {summaryCards.map((card, i) => {
        const Icon = card.icon;
        return (
          <motion.div
            key={card.key}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, duration: 0.4 }}
          >
            <div className="glass-card p-4 lg:p-6 hover:translate-y-[-8px] transition-all duration-300 cursor-default">
              <div className={`w-10 h-10 rounded-2xl ${card.iconBg} flex items-center justify-center mb-4`}>
                <Icon className={`w-5 h-5 ${card.iconColor}`} />
              </div>
              <span className="text-3xl font-extrabold text-[#1d1d1f]">{card.value}</span>
              <p className="text-sm text-[#86868b] mt-1">{card.label}</p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
