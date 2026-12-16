import { useState, useMemo } from 'react';
import { Search } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Vehicle } from '@/types/fleet';
import { getDriverAvgUsage } from '@/lib/analytics';
import { DriverRow } from './DriverRow';

interface DriversDetailPageProps {
  vehicles: Vehicle[];
}

export function DriversDetailPage({ vehicles }: DriversDetailPageProps) {
  const [search, setSearch] = useState('');
  const [openDriverId, setOpenDriverId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'name' | 'avg' | 'reports'>('name');

  const sorted = useMemo(() => {
    const list = [...vehicles];
    switch (sortBy) {
      case 'name':
        return list.sort((a, b) => a.driverName.localeCompare(b.driverName, 'he'));
      case 'avg':
        return list.sort((a, b) => getDriverAvgUsage(b) - getDriverAvgUsage(a));
      case 'reports': {
        const countReports = (v: Vehicle) => {
          const usage = Array.isArray(v.monthlyUsage) ? v.monthlyUsage : [];
          return usage.slice(-12).filter(m => m.mileage > 0).length;
        };
        return list.sort((a, b) => countReports(a) - countReports(b));
      }
      default:
        return list;
    }
  }, [vehicles, sortBy]);

  const filtered = useMemo(() => {
    if (!search) return sorted;
    const s = search.toLowerCase();
    return sorted.filter(v =>
      v.driverName.includes(s) ||
      v.model.toLowerCase().includes(s) ||
      v.plateNumber.includes(s) ||
      v.phone.includes(s)
    );
  }, [sorted, search]);

  const sortOptions: { value: typeof sortBy; label: string }[] = [
    { value: 'name', label: 'שם' },
    { value: 'avg', label: 'ק״מ ממוצע' },
    { value: 'reports', label: 'מעט דיווחים' },
  ];

  return (
    <div className="space-y-6">
      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-5"
      >
        <div className="flex flex-wrap items-center gap-3 lg:gap-4">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-[300px]">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#86868b]" />
            <input
              type="text"
              placeholder="חיפוש נהג, דגם, לוחית, טלפון..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-black/5 border-none rounded-xl pr-9 pl-3 py-2.5 text-sm
                text-[#1d1d1f] placeholder:text-[#86868b] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30"
            />
          </div>

          <div className="h-8 w-px bg-black/10 hidden lg:block" />

          {/* Sort */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#86868b]">מיון:</span>
            {sortOptions.map(opt => (
              <button
                key={opt.value}
                onClick={() => setSortBy(opt.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  sortBy === opt.value
                    ? 'bg-[#007AFF]/10 text-[#007AFF]'
                    : 'bg-black/5 text-[#424245] hover:bg-black/[0.08]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="mr-auto text-sm text-[#86868b]">{filtered.length} נהגים</span>
        </div>
      </motion.div>

      {/* Drivers List */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="glass-card overflow-hidden"
      >
        <div className="p-6 border-b border-white/30">
          <h2 className="text-lg font-bold text-[#1d1d1f]">נהגים מפורט — 12 חודשים אחרונים</h2>
        </div>

        <div className="max-h-[650px] overflow-y-auto">
          {filtered.map(vehicle => (
            <DriverRow
              key={vehicle.id}
              vehicle={vehicle}
              isOpen={openDriverId === vehicle.id}
              onToggle={() => setOpenDriverId(openDriverId === vehicle.id ? null : vehicle.id)}
            />
          ))}
          {filtered.length === 0 && (
            <div className="px-4 py-12 text-center text-[#86868b]">
              לא נמצאו תוצאות
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
