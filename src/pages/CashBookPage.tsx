import { useEffect, useState } from 'react';
import { Card, Button, Input, Modal, Badge, EmptyState, PageHeader } from '@/components/ui';
import { fetchCashBook, addManualCashEntry } from '@/lib/data';
import type { CashBookEntry } from '@/lib/types';
import { fmtMoney, fmtDate, todayISO } from '@/lib/format';
import { BookOpen, Plus, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

export function CashBookPage() {
  const [entries, setEntries] = useState<CashBookEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const load = () => {
    setLoading(true);
    fetchCashBook(fromDate || undefined, toDate || undefined).then(setEntries).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [fromDate, toDate]);

  const totalIn = entries.reduce((s, e) => s + (e.cash_in ?? 0), 0);
  const totalOut = entries.reduce((s, e) => s + (e.cash_out ?? 0), 0);
  const currentBalance = entries.length > 0 ? entries[entries.length - 1].balance : 0;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Cash Book"
        subtitle="Automatic ledger of every cash transaction"
        action={<Button onClick={() => setShowForm(true)}><Plus className="w-4 h-4" /> Manual Entry</Button>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card className="p-4"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center"><ArrowDownLeft className="w-5 h-5 text-green-600" /></div><div><p className="text-xs text-slate-400">Total Cash In</p><p className="text-lg font-bold text-green-600">PKR {fmtMoney(totalIn)}</p></div></div></Card>
        <Card className="p-4"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center"><ArrowUpRight className="w-5 h-5 text-red-600" /></div><div><p className="text-xs text-slate-400">Total Cash Out</p><p className="text-lg font-bold text-red-600">PKR {fmtMoney(totalOut)}</p></div></div></Card>
        <Card className="p-4"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center"><BookOpen className="w-5 h-5 text-brand-600" /></div><div><p className="text-xs text-slate-400">Current Balance</p><p className="text-lg font-bold text-slate-900 dark:text-white">PKR {fmtMoney(currentBalance)}</p></div></div></Card>
      </div>

      <div className="flex gap-2 mb-4">
        <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} placeholder="From" />
        <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} placeholder="To" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>
      ) : entries.length === 0 ? (
        <Card className="p-6"><EmptyState icon={<BookOpen className="w-12 h-12" />} title="No cash entries yet" description="Entries are created automatically when you add payments, purchases, or expenses" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium text-slate-500">Date</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Source</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Remarks</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Cash In</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Cash Out</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {entries.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{fmtDate(e.entry_date)}</td>
                    <td className="px-4 py-3"><Badge color="blue">{e.source.replace(/_/g, ' ')}</Badge></td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">{e.remarks || '—'}</td>
                    <td className="px-4 py-3 text-right font-medium text-green-600">{e.cash_in > 0 ? `+${fmtMoney(e.cash_in)}` : '—'}</td>
                    <td className="px-4 py-3 text-right font-medium text-red-600">{e.cash_out > 0 ? `-${fmtMoney(e.cash_out)}` : '—'}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 dark:text-white">PKR {fmtMoney(e.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showForm && <ManualEntryModal onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
    </div>
  );
}

function ManualEntryModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [type, setType] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState(0);
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (amount <= 0) return;
    setSaving(true);
    try {
      await addManualCashEntry(type === 'in' ? amount : 0, type === 'out' ? amount : 0, remarks);
      onSaved();
    } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Manual Cash Entry">
      <div className="space-y-4">
        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button onClick={() => setType('in')} className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${type === 'in' ? 'bg-white dark:bg-slate-900 text-green-600 shadow-sm' : 'text-slate-500'}`}>Cash In</button>
          <button onClick={() => setType('out')} className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${type === 'out' ? 'bg-white dark:bg-slate-900 text-red-600 shadow-sm' : 'text-slate-500'}`}>Cash Out</button>
        </div>
        <Input label="Amount (PKR)" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        <Input label="Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
      </div>
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} loading={saving}>Save</Button>
      </div>
    </Modal>
  );
}
