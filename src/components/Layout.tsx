import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import {
  LayoutDashboard, Users, ShoppingCart, Receipt, HardHat, BookOpen,
  TrendingUp, Settings, Search, Moon, Sun, LogOut, Menu, X, Mic, Bell,
  ChevronDown, Gem,
} from 'lucide-react';
import { Badge } from '@/components/ui';
import { fetchDashboardData } from '@/lib/data';
import { fmtMoney } from '@/lib/format';

export type PageKey =
  | 'dashboard' | 'customers' | 'purchases' | 'expenses'
  | 'labour' | 'cashbook' | 'reports' | 'settings';

interface NavItem {
  key: PageKey;
  label: string;
  icon: ReactNode;
}

const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
  { key: 'customers', label: 'Customers', icon: <Users className="w-5 h-5" /> },
  { key: 'purchases', label: 'Purchases', icon: <ShoppingCart className="w-5 h-5" /> },
  { key: 'expenses', label: 'Expenses', icon: <Receipt className="w-5 h-5" /> },
  { key: 'labour', label: 'Labour', icon: <HardHat className="w-5 h-5" /> },
  { key: 'cashbook', label: 'Cash Book', icon: <BookOpen className="w-5 h-5" /> },
  { key: 'reports', label: 'Profit & Loss', icon: <TrendingUp className="w-5 h-5" /> },
  { key: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
];

interface LayoutProps {
  current: PageKey;
  onNavigate: (page: PageKey) => void;
  children: ReactNode;
  onVoiceClick: () => void;
  onSearch: (query: string) => void;
}

export function Layout({ current, onNavigate, children, onVoiceClick, onSearch }: LayoutProps) {
  const { profile, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifData, setNotifData] = useState<{ pendingCust: number; pendingSupp: number; salaryDue: number; contractDue: number } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchDashboardData().then((d) => {
      setNotifData({
        pendingCust: d.month.pendingCustomerPayments,
        pendingSupp: d.month.pendingSupplierPayments,
        salaryDue: d.month.salaryLabourDue,
        contractDue: d.month.contractLabourDue,
      });
    }).catch(() => {});
  }, [current]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onSearch(searchQuery);
      setSearchOpen(false);
    }
  };

  const notifCount = notifData ? [notifData.pendingCust, notifData.pendingSupp, notifData.salaryDue, notifData.contractDue].filter((v) => v > 0).length : 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Sidebar - desktop */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transform transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-200 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center">
            <Gem className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">MOM Modern</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-tight">Interior ERP</p>
          </div>
        </div>
        <nav className="p-3 space-y-1">
          {NAV.map((item) => (
            <button
              key={item.key}
              onClick={() => { onNavigate(item.key); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${current === item.key ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main content */}
      <div className="lg:ml-64">
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/80 dark:bg-slate-900/80 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 gap-3">
          <div className="flex items-center gap-2">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
              <Menu className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Voice button */}
            <button
              onClick={onVoiceClick}
              className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-brand-600 text-white hover:bg-brand-700 transition shadow-sm text-sm font-medium"
            >
              <Mic className="w-4 h-4" />
              <span className="hidden sm:inline">Voice Entry</span>
            </button>

            {/* Search */}
            <button onClick={() => setSearchOpen(true)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition">
              <Search className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </button>

            {/* Notifications */}
            <div className="relative">
              <button onClick={() => setNotifOpen((v) => !v)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition relative">
                <Bell className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                {notifCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center">{notifCount}</span>
                )}
              </button>
              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 z-40 animate-slide-up">
                    <div className="p-3 border-b border-slate-200 dark:border-slate-800">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</p>
                    </div>
                    <div className="p-2 space-y-1">
                      {notifData && [
                        { label: 'Pending customer payments', value: notifData.pendingCust, color: 'yellow' as const },
                        { label: 'Pending supplier payments', value: notifData.pendingSupp, color: 'red' as const },
                        { label: 'Salary labour due', value: notifData.salaryDue, color: 'yellow' as const },
                        { label: 'Contract labour due', value: notifData.contractDue, color: 'yellow' as const },
                      ].map((n) => (
                        <div key={n.label} className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                          <span className="text-sm text-slate-600 dark:text-slate-300">{n.label}</span>
                          {n.value > 0 ? (
                            <Badge color={n.color}>PKR {fmtMoney(n.value)}</Badge>
                          ) : (
                            <Badge color="green">Clear</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Theme toggle */}
            <button onClick={toggle} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition">
              {theme === 'light' ? <Moon className="w-5 h-5 text-slate-600" /> : <Sun className="w-5 h-5 text-amber-400" />}
            </button>

            {/* Profile */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-900 flex items-center justify-center text-sm font-semibold text-brand-700 dark:text-brand-400">
                {(profile?.full_name?.[0] ?? 'O').toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-tight">{profile?.full_name || 'Owner'}</p>
                <p className="text-xs text-slate-400 leading-tight capitalize">{profile?.role || 'admin'}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Search overlay */}
        {searchOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 animate-fade-in">
            <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setSearchOpen(false)} />
            <form onSubmit={handleSearch} className="relative w-full max-w-xl">
              <div className="flex items-center gap-2 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 px-4">
                <Search className="w-5 h-5 text-slate-400" />
                <input
                  ref={searchRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search customers, suppliers, purchases, expenses..."
                  className="flex-1 py-4 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
                />
                <button type="button" onClick={() => setSearchOpen(false)}>
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
            </form>
          </div>
        )}

        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
