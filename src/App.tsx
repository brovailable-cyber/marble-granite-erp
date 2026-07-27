import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LoginPage } from '@/pages/LoginPage';
import { Layout, type PageKey } from '@/components/Layout';
import { DashboardPage } from '@/pages/DashboardPage';
import { CustomersPage } from '@/pages/CustomersPage';
import { PurchasesPage } from '@/pages/PurchasesPage';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { LabourPage } from '@/pages/LabourPage';
import { CashBookPage } from '@/pages/CashBookPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SearchPage } from '@/pages/SearchPage';
import { VoiceModal } from '@/components/VoiceModal';
import { ensureDefaultCategories } from '@/lib/data';

function AppContent() {
  const { session, loading } = useAuth();
  const [page, setPage] = useState<PageKey>('dashboard');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (session?.user) {
      ensureDefaultCategories(session.user.id).catch(() => {});
    }
  }, [session?.user?.id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  const handleNavigate = (p: PageKey) => {
    setPage(p);
    setSearchQuery('');
  };

  const handleSearch = (q: string) => {
    setSearchQuery(q);
    setPage('dashboard'); // Will be overridden by searchQuery check below
  };

  const handleVoiceSaved = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <>
      <Layout current={page} onNavigate={handleNavigate} onVoiceClick={() => setVoiceOpen(true)} onSearch={handleSearch}>
        {searchQuery ? (
          <SearchPage query={searchQuery} onNavigate={handleNavigate} />
        ) : page === 'dashboard' ? (
          <DashboardPage key={refreshKey} onVoiceClick={() => setVoiceOpen(true)} onNewSale={() => handleNavigate('customers')} />
        ) : page === 'customers' ? (
          <CustomersPage key={refreshKey} />
        ) : page === 'purchases' ? (
          <PurchasesPage key={refreshKey} />
        ) : page === 'expenses' ? (
          <ExpensesPage key={refreshKey} />
        ) : page === 'labour' ? (
          <LabourPage key={refreshKey} />
        ) : page === 'cashbook' ? (
          <CashBookPage key={refreshKey} />
        ) : page === 'reports' ? (
          <ReportsPage />
        ) : page === 'settings' ? (
          <SettingsPage />
        ) : null}
      </Layout>
      <VoiceModal open={voiceOpen} onClose={() => setVoiceOpen(false)} onSaved={handleVoiceSaved} />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}
