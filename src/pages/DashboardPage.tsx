import { useEffect, useState } from 'react';
import { Card, Button, Badge, EmptyState } from '@/components/ui';
import { fetchDashboardData } from '@/lib/data';
import { fmtMoney, fmtDate, monthLabel } from '@/lib/format';
import {
  TrendingUp, TrendingDown, Wallet, ArrowDownLeft, ArrowUpRight,
  Users, ShoppingCart, Receipt, HardHat, Mic, Clock, Award, Truck, Plus,
} from 'lucide-react';

interface DashboardData {
  today: {
    sales: number; customerPayments: number; purchases: number; expenses: number;
    labourCost: number; cashIn: number; cashOut: number; cashBalance: number;
  };
  month: {
    sales: number; profit: number; pendingCustomerPayments: number;
    pendingSupplierPayments: number; salaryLabourDue: number; contractLabourDue: number;
  };
  months: { key: string; sales: number; profit: number; expenses: number }[];
  expenseByCategory: Record<string, number>;
  recentTransactions: any[];
  topCustomers: any[];
  topSuppliers: [string, number][];
}

export function DashboardPage({ onVoiceClick, onNewSale }: { onVoiceClick: () => void; onNewSale?: () => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetchDashboardData().then((d) => setData(d as DashboardData)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const kpis = [
    { label: "Today's Sales", value: data.today.sales, icon: <TrendingUp className="w-5 h-5" />, color: 'text-brand-600', bg: 'bg-brand-50 dark:bg-brand-900/20' },
    { label: "Customer Payments", value: data.today.customerPayments, icon: <ArrowDownLeft className="w-5 h-5" />, color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' },
    { label: "Today's Purchases", value: data.today.purchases, icon: <ShoppingCart className="w-5 h-5" />, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' },
    { label: "Today's Expenses", value: data.today.expenses, icon: <Receipt className="w-5 h-5" />, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20' },
    { label: "Labour Cost", value: data.today.labourCost, icon: <HardHat className="w-5 h-5" />, color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20' },
    { label: "Cash Balance", value: data.today.cashBalance, icon: <Wallet className="w-5 h-5" />, color: 'text-slate-700 dark:text-slate-200', bg: 'bg-slate-100 dark:bg-slate-800' },
  ];

  const maxSales = Math.max(...data.months.map((m) => m.sales), 1);
  const maxProfit = Math.max(...data.months.map((m) => Math.abs(m.profit)), 1);
  const totalExpense = Object.values(data.expenseByCategory).reduce((s, v) => s + v, 0);
  const pieColors = ['#2563eb', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={onNewSale} size="lg">
            <Plus className="w-5 h-5" />
            New Sale
          </Button>
          <Button onClick={onVoiceClick} size="lg" className="shadow-lg shadow-brand-600/30">
            <Mic className="w-5 h-5" />
            Quick Voice Entry
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-4 hover:shadow-card-hover transition">
            <div className={`w-10 h-10 rounded-xl ${kpi.bg} flex items-center justify-center mb-3 ${kpi.color}`}>
              {kpi.icon}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{kpi.label}</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white">PKR {fmtMoney(kpi.value)}</p>
          </Card>
        ))}
      </div>

      {/* Cash flow + Monthly profit */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4">Monthly Sales & Profit</h3>
          <div className="flex items-end justify-between gap-2 h-48">
            {data.months.map((m, i) => (
              <div key={m.key} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full flex items-end gap-1 h-40">
                  <div className="flex-1 bg-brand-500 rounded-t-lg transition-all hover:bg-brand-600 relative group" style={{ height: `${(m.sales / maxSales) * 100}%` }}>
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-medium text-slate-600 dark:text-slate-300 opacity-0 group-hover:opacity-100 transition whitespace-nowrap">{fmtMoney(m.sales)}</span>
                  </div>
                  <div className={`flex-1 rounded-t-lg transition-all ${m.profit >= 0 ? 'bg-green-500 hover:bg-green-600' : 'bg-red-500 hover:bg-red-600'}`} style={{ height: `${(Math.abs(m.profit) / maxProfit) * 100}%` }}>
                  </div>
                </div>
                <span className="text-[10px] text-slate-400">{monthLabel(m.key)}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 mt-3">
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-3 h-3 rounded bg-brand-500" /> Sales</span>
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-3 h-3 rounded bg-green-500" /> Profit</span>
          </div>
        </Card>

        {/* Cash summary */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4">Today's Cash Flow</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-green-50 dark:bg-green-900/20">
              <div className="flex items-center gap-2">
                <ArrowDownLeft className="w-5 h-5 text-green-600" />
                <span className="text-sm text-slate-600 dark:text-slate-300">Cash In</span>
              </div>
              <span className="font-bold text-green-600">PKR {fmtMoney(data.today.cashIn)}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-red-50 dark:bg-red-900/20">
              <div className="flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-red-600" />
                <span className="text-sm text-slate-600 dark:text-slate-300">Cash Out</span>
              </div>
              <span className="font-bold text-red-600">PKR {fmtMoney(data.today.cashOut)}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Balance</span>
              </div>
              <span className="font-bold text-slate-900 dark:text-white">PKR {fmtMoney(data.today.cashBalance)}</span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Monthly Profit</span>
              <span className={`font-bold ${data.month.profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>PKR {fmtMoney(data.month.profit)}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Pending dues + Expense pie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4">Pending Dues</h3>
          <div className="space-y-2">
            {[
              { label: 'Customer payments', value: data.month.pendingCustomerPayments, icon: <Users className="w-4 h-4" />, color: 'text-amber-600' },
              { label: 'Supplier payments', value: data.month.pendingSupplierPayments, icon: <Truck className="w-4 h-4" />, color: 'text-red-600' },
              { label: 'Salary labour', value: data.month.salaryLabourDue, icon: <HardHat className="w-4 h-4" />, color: 'text-purple-600' },
              { label: 'Contract labour', value: data.month.contractLabourDue, icon: <HardHat className="w-4 h-4" />, color: 'text-purple-600' },
            ].map((d) => (
              <div key={d.label} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <span className={d.color}>{d.icon}</span>
                  <span className="text-sm text-slate-600 dark:text-slate-300">{d.label}</span>
                </div>
                {d.value > 0 ? <Badge color="yellow">PKR {fmtMoney(d.value)}</Badge> : <Badge color="green">Clear</Badge>}
              </div>
            ))}
          </div>
        </Card>

        {/* Expense pie chart (CSS conic gradient) */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4">Expenses by Category</h3>
          {totalExpense > 0 ? (
            <div className="flex items-center gap-4">
              <div className="relative w-28 h-28 flex-shrink-0">
                <div className="w-full h-full rounded-full" style={{ background: buildConicGradient(data.expenseByCategory, pieColors) }} />
                <div className="absolute inset-3 bg-white dark:bg-slate-900 rounded-full flex items-center justify-center">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{fmtMoney(totalExpense)}</span>
                </div>
              </div>
              <div className="flex-1 space-y-1 max-h-28 overflow-y-auto">
                {Object.entries(data.expenseByCategory).sort(([, a], [, b]) => b - a).map(([cat, val], i) => (
                  <div key={cat} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: pieColors[i % pieColors.length] }} />
                      {cat}
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">{fmtMoney(val)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState icon={<Receipt className="w-10 h-10" />} title="No expenses yet" />
          )}
        </Card>

        {/* Recent transactions */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2"><Clock className="w-4 h-4" /> Recent Transactions</h3>
          {data.recentTransactions.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {data.recentTransactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-1.5 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    {t.cash_in > 0 ? <ArrowDownLeft className="w-4 h-4 text-green-600 flex-shrink-0" /> : <ArrowUpRight className="w-4 h-4 text-red-600 flex-shrink-0" />}
                    <span className="text-slate-600 dark:text-slate-300 truncate">{t.source.replace(/_/g, ' ')}</span>
                  </div>
                  <span className={`font-medium flex-shrink-0 ${t.cash_in > 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {t.cash_in > 0 ? '+' : '-'}{fmtMoney(t.cash_in || t.cash_out)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Clock className="w-10 h-10" />} title="No transactions yet" />
          )}
        </Card>
      </div>

      {/* Top customers + suppliers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2"><Award className="w-4 h-4" /> Top Customers</h3>
          {data.topCustomers.length > 0 ? (
            <div className="space-y-2">
              {data.topCustomers.map((c, i) => (
                <div key={c.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-brand-100 dark:bg-brand-900 text-brand-700 dark:text-brand-400 text-xs flex items-center justify-center font-semibold">{i + 1}</span>
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{c.name}</span>
                  </div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(c.total_bill)}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Users className="w-10 h-10" />} title="No customers yet" />
          )}
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2"><Truck className="w-4 h-4" /> Top Suppliers</h3>
          {data.topSuppliers.length > 0 ? (
            <div className="space-y-2">
              {data.topSuppliers.map(([name, total], i) => (
                <div key={name} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-400 text-xs flex items-center justify-center font-semibold">{i + 1}</span>
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{name}</span>
                  </div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(total)}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Truck className="w-10 h-10" />} title="No suppliers yet" />
          )}
        </Card>
      </div>
    </div>
  );
}

function buildConicGradient(data: Record<string, number>, colors: string[]): string {
  const total = Object.values(data).reduce((s, v) => s + v, 0);
  if (total === 0) return '#e2e8f0';
  let acc = 0;
  const stops: string[] = [];
  Object.values(data).forEach((val, i) => {
    const start = (acc / total) * 360;
    acc += val;
    const end = (acc / total) * 360;
    stops.push(`${colors[i % colors.length]} ${start}deg ${end}deg`);
  });
  return `conic-gradient(${stops.join(', ')})`;
}
