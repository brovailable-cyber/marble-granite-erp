import { useEffect, useState } from 'react';
import { Card, Button, Input, Textarea, Modal, EmptyState, PageHeader, Select, Badge } from '@/components/ui';
import { fetchExpenses, createExpense, deleteExpense, fetchExpenseCategories, createExpenseCategory } from '@/lib/data';
import type { Expense, ExpenseCategory } from '@/lib/types';
import { fmtMoney, fmtDate, todayISO } from '@/lib/format';
import { Receipt, Plus, Search, Trash2, Tag } from 'lucide-react';

export function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showCatForm, setShowCatForm] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([fetchExpenses(search), fetchExpenseCategories()]).then(([e, c]) => {
      setExpenses(e); setCategories(c);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search]);

  const totalToday = expenses.filter((e) => e.expense_date === todayISO()).reduce((s, e) => s + e.amount, 0);
  const totalMonth = expenses.filter((e) => e.expense_date?.startsWith(todayISO().slice(0, 7))).reduce((s, e) => s + e.amount, 0);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Daily Expenses"
        subtitle="Track tea, fuel, rent, electricity, and custom categories"
        action={<div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowCatForm(true)}><Tag className="w-4 h-4" /> Categories</Button>
          <Button onClick={() => setShowForm(true)}><Plus className="w-4 h-4" /> New Expense</Button>
        </div>}
      />

      <div className="grid grid-cols-2 gap-4 mb-6">
        <Card className="p-4"><p className="text-xs text-slate-400 mb-1">Today's Expenses</p><p className="text-xl font-bold text-red-600">PKR {fmtMoney(totalToday)}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-400 mb-1">This Month</p><p className="text-xl font-bold text-slate-900 dark:text-white">PKR {fmtMoney(totalMonth)}</p></Card>
      </div>

      <div className="mb-4 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search expenses..." className="pl-10" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>
      ) : expenses.length === 0 ? (
        <Card className="p-6"><EmptyState icon={<Receipt className="w-12 h-12" />} title="No expenses yet" description="Record your daily business expenses" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium text-slate-500">Date</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Category</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Notes</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Amount</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {expenses.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{fmtDate(e.expense_date)}</td>
                    <td className="px-4 py-3"><Badge color="blue">{e.category}</Badge></td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">{e.notes || '—'}</td>
                    <td className="px-4 py-3 font-semibold text-red-600 text-right">PKR {fmtMoney(e.amount)}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => deleteExpense(e.id).then(load)} className="text-slate-400 hover:text-red-500 transition"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showForm && <ExpenseFormModal categories={categories} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
      {showCatForm && <CategoryFormModal onClose={() => setShowCatForm(false)} onSaved={() => { setShowCatForm(false); load(); }} />}
    </div>
  );
}

function ExpenseFormModal({ categories, onClose, onSaved }: { categories: ExpenseCategory[]; onClose: () => void; onSaved: () => void }) {
  const [category, setCategory] = useState(categories[0]?.name ?? '');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    if (amount <= 0) { setError('Amount must be greater than 0'); return; }
    setSaving(true); setError('');
    try {
      await createExpense({ category, amount, expense_date: date, notes });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="New Expense">
      <div className="space-y-4">
        <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
        </Select>
        <Input label="Amount (PKR)" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        {error && <p className="text-sm text-red-500">{error}</p>}
      </div>
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} loading={saving}>Save</Button>
      </div>
    </Modal>
  );
}

function CategoryFormModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createExpenseCategory(name.trim());
      onSaved();
    } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Add Expense Category">
      <Input label="Category Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. advertising, transport..." />
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} loading={saving}>Add</Button>
      </div>
    </Modal>
  );
}
