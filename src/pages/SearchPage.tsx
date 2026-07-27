import { useEffect, useState } from 'react';
import { Card, EmptyState, Badge } from '@/components/ui';
import { globalSearch } from '@/lib/data';
import { fmtMoney, fmtDate } from '@/lib/format';
import { Search, Users, ShoppingCart, Receipt, HardHat, Truck } from 'lucide-react';
import type { PageKey } from '@/components/Layout';

export function SearchPage({ query, onNavigate }: { query: string; onNavigate: (page: PageKey) => void }) {
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    globalSearch(query).then(setResults).finally(() => setLoading(false));
  }, [query]);

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>;
  }

  const hasResults = results && (
    (results.customers?.length ?? 0) > 0 ||
    (results.purchases?.length ?? 0) > 0 ||
    (results.expenses?.length ?? 0) > 0 ||
    (results.salaryLabour?.length ?? 0) > 0 ||
    (results.contractLabour?.length ?? 0) > 0 ||
    (results.suppliers?.length ?? 0) > 0
  );

  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-2 mb-6">
        <Search className="w-5 h-5 text-slate-400" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Search: "{query}"</h1>
      </div>

      {!hasResults ? (
        <Card className="p-6"><EmptyState icon={<Search className="w-12 h-12" />} title="No results found" description="Try a different search term" /></Card>
      ) : (
        <div className="space-y-6">
          {results.customers?.length > 0 && (
            <ResultSection title="Customers" icon={<Users className="w-4 h-4" />} onNavigate={() => onNavigate('customers')}>
              {results.customers.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <div><p className="font-medium text-slate-900 dark:text-white">{c.name}</p><p className="text-xs text-slate-400">{c.mobile || c.invoice_number}</p></div>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">PKR {fmtMoney(c.total_bill)}</span>
                </div>
              ))}
            </ResultSection>
          )}
          {results.purchases?.length > 0 && (
            <ResultSection title="Purchases" icon={<ShoppingCart className="w-4 h-4" />} onNavigate={() => onNavigate('purchases')}>
              {results.purchases.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <div><p className="font-medium text-slate-900 dark:text-white">{p.material_name}</p><p className="text-xs text-slate-400">{p.supplier_name} · {p.supplier_city}</p></div>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">PKR {fmtMoney(p.total_cost)}</span>
                </div>
              ))}
            </ResultSection>
          )}
          {results.expenses?.length > 0 && (
            <ResultSection title="Expenses" icon={<Receipt className="w-4 h-4" />} onNavigate={() => onNavigate('expenses')}>
              {results.expenses.map((e: any) => (
                <div key={e.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <div><Badge color="blue">{e.category}</Badge><span className="text-sm text-slate-600 dark:text-slate-300 ml-2">{e.notes}</span></div>
                  <span className="text-sm font-semibold text-red-600">PKR {fmtMoney(e.amount)}</span>
                </div>
              ))}
            </ResultSection>
          )}
          {results.salaryLabour?.length > 0 && (
            <ResultSection title="Salary Labour" icon={<HardHat className="w-4 h-4" />} onNavigate={() => onNavigate('labour')}>
              {results.salaryLabour.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <p className="font-medium text-slate-900 dark:text-white">{s.employee_name}</p>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">PKR {fmtMoney(s.monthly_salary)}/mo</span>
                </div>
              ))}
            </ResultSection>
          )}
          {results.contractLabour?.length > 0 && (
            <ResultSection title="Contract Labour" icon={<HardHat className="w-4 h-4" />} onNavigate={() => onNavigate('labour')}>
              {results.contractLabour.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <div><p className="font-medium text-slate-900 dark:text-white">{c.worker_name}</p><p className="text-xs text-slate-400 capitalize">{c.work_type}</p></div>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">PKR {fmtMoney(c.total_amount)}</span>
                </div>
              ))}
            </ResultSection>
          )}
          {results.suppliers?.length > 0 && (
            <ResultSection title="Suppliers" icon={<Truck className="w-4 h-4" />} onNavigate={() => onNavigate('purchases')}>
              {results.suppliers.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <div><p className="font-medium text-slate-900 dark:text-white">{s.name}</p><p className="text-xs text-slate-400">{s.city} · {s.mobile}</p></div>
                </div>
              ))}
            </ResultSection>
          )}
        </div>
      )}
    </div>
  );
}

function ResultSection({ title, icon, children, onNavigate }: { title: string; icon: React.ReactNode; children: React.ReactNode; onNavigate: () => void }) {
  return (
    <div>
      <button onClick={onNavigate} className="flex items-center gap-2 mb-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-brand-600 transition">
        {icon} {title}
      </button>
      <div className="space-y-2">{children}</div>
    </div>
  );
}
