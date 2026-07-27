import { useEffect, useState } from 'react';
import { Card, Button, Badge, PageHeader, Select } from '@/components/ui';
import { fmtMoney, fmtDate, monthLabel, lastNMonthKeys } from '@/lib/format';
import { Download, Printer, TrendingUp, TrendingDown, FileText } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { exportCSV } from '@/lib/export';

type Period = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface PLRow {
  label: string;
  amount: number;
  type: 'income' | 'expense';
}

export function ReportsPage() {
  const [period, setPeriod] = useState<Period>('monthly');
  const [report, setReport] = useState<{ rows: PLRow[]; totalIncome: number; totalExpense: number; netProfit: number; months: { key: string; income: number; expense: number; profit: number }[] } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    buildReport(period).then(setReport).finally(() => setLoading(false));
  }, [period]);

  const handleExportCSV = () => {
    if (!report) return;
    exportCSV(
      `pnl-report-${period}.csv`,
      ['Description', 'Type', 'Amount (PKR)'],
      [
        ...report.rows.map((r) => [r.label, r.type, r.amount]),
        ['Total Income', '', report.totalIncome],
        ['Total Expense', '', report.totalExpense],
        ['Net Profit', '', report.netProfit],
      ],
    );
  };

  const handlePrint = () => window.print();

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Profit & Loss"
        subtitle="Income minus all expenses = net profit"
        action={<div className="flex gap-2">
          <Button variant="outline" onClick={handlePrint}><Printer className="w-4 h-4" /> Print</Button>
          <Button variant="outline" onClick={handleExportCSV}><Download className="w-4 h-4" /> Export CSV</Button>
        </div>}
      />

      <div className="mb-6 max-w-xs">
        <Select label="Period" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </Select>
      </div>

      {loading || !report ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <div className="space-y-6">
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-5">
              <div className="flex items-center gap-3 mb-2"><div className="w-10 h-10 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center"><TrendingUp className="w-5 h-5 text-green-600" /></div><p className="text-sm text-slate-500">Total Income</p></div>
              <p className="text-2xl font-bold text-green-600">PKR {fmtMoney(report.totalIncome)}</p>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-3 mb-2"><div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center"><TrendingDown className="w-5 h-5 text-red-600" /></div><p className="text-sm text-slate-500">Total Expenses</p></div>
              <p className="text-2xl font-bold text-red-600">PKR {fmtMoney(report.totalExpense)}</p>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-3 mb-2"><div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center"><FileText className="w-5 h-5 text-brand-600" /></div><p className="text-sm text-slate-500">Net Profit</p></div>
              <p className={`text-2xl font-bold ${report.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>PKR {fmtMoney(report.netProfit)}</p>
            </Card>
          </div>

          {/* Monthly chart */}
          {report.months.length > 0 && (
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-4">Profit Trend (Last 6 Months)</h3>
              <div className="flex items-end justify-between gap-2 h-40">
                {report.months.map((m) => {
                  const max = Math.max(...report.months.map((x) => Math.abs(x.profit)), 1);
                  return (
                    <div key={m.key} className="flex-1 flex flex-col items-center gap-1">
                      <div className={`w-full rounded-t-lg transition-all ${m.profit >= 0 ? 'bg-green-500' : 'bg-red-500'}`} style={{ height: `${(Math.abs(m.profit) / max) * 100}%` }} />
                      <span className="text-[10px] text-slate-400">{monthLabel(m.key)}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Detailed table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium text-slate-500">Description</th>
                    <th className="px-4 py-3 font-medium text-slate-500">Type</th>
                    <th className="px-4 py-3 font-medium text-slate-500 text-right">Amount (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.rows.map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{r.label}</td>
                      <td className="px-4 py-3"><Badge color={r.type === 'income' ? 'green' : 'red'}>{r.type}</Badge></td>
                      <td className={`px-4 py-3 text-right font-semibold ${r.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>{r.type === 'income' ? '+' : '-'}{fmtMoney(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-800">
                  <tr className="font-bold">
                    <td className="px-4 py-3 text-slate-900 dark:text-white" colSpan={2}>Net Profit</td>
                    <td className={`px-4 py-3 text-right ${report.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>PKR {fmtMoney(report.netProfit)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

async function buildReport(period: Period) {
  const now = new Date();
  let fromDate: string;
  switch (period) {
    case 'daily': fromDate = now.toISOString().slice(0, 10); break;
    case 'weekly': { const d = new Date(now); d.setDate(d.getDate() - 7); fromDate = d.toISOString().slice(0, 10); break; }
    case 'monthly': { const d = new Date(now.getFullYear(), now.getMonth(), 1); fromDate = d.toISOString().slice(0, 10); break; }
    case 'yearly': { const d = new Date(now.getFullYear(), 0, 1); fromDate = d.toISOString().slice(0, 10); break; }
  }

  const [custPays, purchases, expenses, salaryPays, contractLab, customers] = await Promise.all([
    supabase.from('customer_payments').select('amount, payment_date').gte('payment_date', fromDate),
    supabase.from('purchases').select('total_cost, purchase_date').gte('purchase_date', fromDate),
    supabase.from('expenses').select('amount, category, expense_date').gte('expense_date', fromDate),
    supabase.from('salary_payments').select('amount, payment_date').gte('payment_date', fromDate),
    supabase.from('contract_labour').select('total_amount, paid_amount, payment_date, created_at').gte('created_at', fromDate),
    supabase.from('customers').select('total_bill, order_date').gte('order_date', fromDate),
  ]);

  const customerPayments = (custPays.data ?? []).reduce((s: number, p: any) => s + p.amount, 0);
  const sales = (customers.data ?? []).reduce((s: number, c: any) => s + (c.total_bill ?? 0), 0);
  const purchaseCost = (purchases.data ?? []).reduce((s: number, p: any) => s + (p.total_cost ?? 0), 0);
  const expenseTotal = (expenses.data ?? []).reduce((s: number, e: any) => s + e.amount, 0);
  const salaryTotal = (salaryPays.data ?? []).reduce((s: number, p: any) => s + p.amount, 0);
  const contractTotal = (contractLab.data ?? []).reduce((s: number, c: any) => s + (c.paid_amount ?? 0), 0);

  // Expense breakdown
  const expenseByCat: Record<string, number> = {};
  (expenses.data ?? []).forEach((e: any) => { expenseByCat[e.category] = (expenseByCat[e.category] ?? 0) + e.amount; });

  const rows: PLRow[] = [
    { label: 'Customer Payments Received', amount: customerPayments, type: 'income' },
    { label: 'Sales (Orders)', amount: sales, type: 'income' },
    { label: 'Purchases (Material)', amount: purchaseCost, type: 'expense' },
    ...Object.entries(expenseByCat).map(([cat, amt]) => ({ label: `Expense: ${cat}`, amount: amt, type: 'expense' as const })),
    { label: 'Salary Labour', amount: salaryTotal, type: 'expense' },
    { label: 'Contract Labour', amount: contractTotal, type: 'expense' },
  ];

  const totalIncome = rows.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0);
  const totalExpense = rows.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
  const netProfit = totalIncome - totalExpense;

  // Monthly trend
  const monthKeys = lastNMonthKeys(6);
  const months = monthKeys.map((key) => {
    const income = (custPays.data ?? []).filter((p: any) => p.payment_date?.startsWith(key)).reduce((s: number, p: any) => s + p.amount, 0);
    const expense = (purchases.data ?? []).filter((p: any) => p.purchase_date?.startsWith(key)).reduce((s: number, p: any) => s + (p.total_cost ?? 0), 0)
      + (expenses.data ?? []).filter((e: any) => e.expense_date?.startsWith(key)).reduce((s: number, e: any) => s + e.amount, 0)
      + (salaryPays.data ?? []).filter((p: any) => p.payment_date?.startsWith(key)).reduce((s: number, p: any) => s + p.amount, 0)
      + (contractLab.data ?? []).filter((c: any) => c.payment_date?.startsWith(key)).reduce((s: number, c: any) => s + (c.paid_amount ?? 0), 0);
    return { key, income, expense, profit: income - expense };
  });

  return { rows, totalIncome, totalExpense, netProfit, months };
}

