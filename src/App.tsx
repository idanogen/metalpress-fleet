import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sidebar, type ViewType } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { SyncHealthBanner } from '@/components/layout/SyncHealthBanner';
import { KpiCards } from '@/components/dashboard/KpiCards';
import { ReportStatus } from '@/components/dashboard/ReportStatus';
import { AnomalyAlerts } from '@/components/dashboard/AnomalyAlerts';
import { ExpiryAlertsCard } from '@/components/dashboard/ExpiryAlertsCard';
import { FleetCharts } from '@/components/dashboard/FleetCharts';
import { FleetTable } from '@/components/dashboard/FleetTable';
import { DriverDetail } from '@/components/dashboard/DriverDetail';
import { FleetManagementPage } from '@/components/fleet-management/FleetManagementPage';
import { InventoryPage } from '@/components/inventory/InventoryPage';
import { FuelExpensesPage } from '@/components/fuel-expenses/FuelExpensesPage';
import { FleetExpensesPage } from '@/components/fleet-expenses/FleetExpensesPage';
import { OverheadExpensesPage } from '@/components/overhead-expenses/OverheadExpensesPage';
import { DriverRemindersPage } from '@/components/driver-reminders/DriverRemindersPage';
import { MessageTrackingPage } from '@/components/message-tracking/MessageTrackingPage';
import { DriversDetailPage } from '@/components/drivers-detail/DriversDetailPage';
import { AnomaliesReviewPage } from '@/components/anomalies-review/AnomaliesReviewPage';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { ReportsPage } from '@/components/reports/ReportsPage';
import { useFleetData } from '@/hooks/useFleetData';
import { fetchPendingAnomalies } from '@/lib/anomalies';
import type { Vehicle } from '@/types/fleet';

function LoadingSkeleton() {
  return (
    <div className="lg:mr-[300px] pt-[80px] lg:pt-[110px] px-3 lg:px-5 pb-10 space-y-6 animate-pulse">
      {/* KPI Cards skeleton */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="glass-card h-[140px] rounded-[24px]" />
        ))}
      </div>
      {/* Content skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card h-[400px] rounded-[24px]" />
        <div className="glass-card h-[400px] rounded-[24px]" />
      </div>
      <div className="glass-card h-[350px] rounded-[24px]" />
    </div>
  );
}

export default function App() {
  const fleet = useFleetData();
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');

  const { data: pendingAnomalies = [] } = useQuery({
    queryKey: ['pending-anomalies'],
    queryFn: fetchPendingAnomalies,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });

  return (
    <div className="min-h-screen text-[#1d1d1f]" dir="rtl">
      {/* Floating Sidebar */}
      <Sidebar
        currentView={currentView}
        onNavigate={setCurrentView}
        unreportedCount={fleet.unreportedVehicles.length}
        anomaliesCount={pendingAnomalies.length}
      />

      {/* Floating Header */}
      <Header
        selectedYear={fleet.selectedYear}
        selectedMonth={fleet.selectedMonth}
        onYearChange={fleet.setSelectedYear}
        onMonthChange={fleet.setSelectedMonth}
        isLoading={fleet.isLoading}
        hideControls={currentView === 'fuel-expenses'}
      />

      {/* Loading State */}
      {fleet.isLoading && !fleet.vehicles.length ? (
        <LoadingSkeleton />
      ) : (
        /* Main Content — offset for sidebar */
        <main className="lg:mr-[300px] pt-[80px] lg:pt-[110px] px-3 lg:px-5 pb-10 space-y-6">
          {/* גיל הסנכרון מפריוריטי — מוצג בכל הדפים, כי נתונים מיושנים
              פוגעים בכל מסך ולא רק בדשבורד הראשי. */}
          <SyncHealthBanner />

          {currentView === 'dashboard' && (
            <>
              {/* KPI Cards */}
              <KpiCards stats={fleet.stats} inventoryCount={fleet.inventoryCount} />

              {/* Report Status + Anomalies */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ReportStatus
                  stats={fleet.stats}
                  reportedVehicles={fleet.reportedVehicles}
                  unreportedVehicles={fleet.unreportedVehicles}
                  selectedYear={fleet.selectedYear}
                  selectedMonth={fleet.selectedMonth}
                  onSelectVehicle={setSelectedVehicle}
                />
                <AnomalyAlerts
                  anomalies={fleet.anomalies}
                  onSelectVehicle={setSelectedVehicle}
                />
              </div>

              {/* Lease ending + private-car license/insurance (Maayan, 16/12/2026) */}
              <ExpiryAlertsCard vehicles={fleet.allVehicles} onSelectVehicle={setSelectedVehicle} />

              {/* Charts */}
              <FleetCharts
                vehicles={fleet.vehicles}
                selectedYear={fleet.selectedYear}
                selectedMonth={fleet.selectedMonth}
              />

              {/* Fleet Table */}
              <FleetTable
                vehicles={fleet.vehicles}
                selectedYear={fleet.selectedYear}
                selectedMonth={fleet.selectedMonth}
                onSelectVehicle={setSelectedVehicle}
              />
            </>
          )}

          {currentView === 'fleet-management' && (
            <FleetManagementPage
              vehicles={fleet.allVehicles}
              onSelectVehicle={setSelectedVehicle}
            />
          )}

          {currentView === 'inventory' && (
            <InventoryPage
              vehicles={fleet.inventoryVehicles}
              onSelectVehicle={setSelectedVehicle}
            />
          )}

          {currentView === 'fuel-expenses' && (
            <FuelExpensesPage
              vehicles={fleet.allVehicles}
              selectedYear={fleet.selectedYear}
            />
          )}

          {currentView === 'fleet-expenses' && (
            <FleetExpensesPage
              vehicles={fleet.vehicles}
              selectedYear={fleet.selectedYear}
              selectedMonth={fleet.selectedMonth}
            />
          )}

          {currentView === 'overhead-expenses' && (
            <OverheadExpensesPage
              overheadAccounts={fleet.overheadAccounts}
              selectedYear={fleet.selectedYear}
              selectedMonth={fleet.selectedMonth}
            />
          )}

          {currentView === 'driver-reminders' && (
            <DriverRemindersPage
              vehicles={fleet.vehicles}
              selectedYear={fleet.selectedYear}
              selectedMonth={fleet.selectedMonth}
            />
          )}

          {currentView === 'message-tracking' && (
            <MessageTrackingPage
              vehicles={fleet.vehicles}
              selectedYear={fleet.selectedYear}
              selectedMonth={fleet.selectedMonth}
            />
          )}

          {currentView === 'drivers-detail' && (
            <DriversDetailPage vehicles={fleet.vehicles} />
          )}

          {currentView === 'anomalies-review' && (
            <AnomaliesReviewPage />
          )}

          {currentView === 'reports' && (
            <ReportsPage
              vehicles={fleet.vehicles}
              allVehicles={fleet.allVehicles}
              selectedYear={fleet.selectedYear}
              selectedMonth={fleet.selectedMonth}
            />
          )}

          {currentView === 'settings' && (
            <SettingsPage
              allVehicles={fleet.allVehicles}
            />
          )}
        </main>
      )}

      {/* Driver Detail Drawer */}
      {selectedVehicle && (
        <DriverDetail
          vehicle={selectedVehicle}
          onClose={() => setSelectedVehicle(null)}
        />
      )}
    </div>
  );
}
