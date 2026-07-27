import { useEffect, useMemo, useState } from 'react';
import { Card, Button, Input, Textarea, Modal, Badge, EmptyState, PageHeader, Select } from '@/components/ui';
import {
  fetchPurchases, createPurchase, updatePurchase, deletePurchase,
  fetchPurchasePayments, addPurchasePayment, fetchSuppliers,
  fetchSupplierLedger, fetchSupplierBalances, type LedgerEntry,
} from '@/lib/data';
import type { Purchase, PurchasePayment, Supplier } from '@/lib/types';
import { CITIES } from '@/lib/types';
import { fmtMoney, fmtDate, todayISO } from '@/lib/format';
import { exportCSV } from '@/lib/export';
import {
  ShoppingCart, Plus, Search, Trash2, MapPin, Phone, FileText, CreditCard,
  ChevronRight, Download, LayoutGrid, Table as TableIcon, BookOpen,
  TrendingUp, TrendingDown, Wallet, Truck,
} from 'lucide-react';

type ViewMode = 'card' | 'table';
type FilterStatus = 'all' | 'paid' | 'partial' | 'pending';
type RightPanel = { type: 'purchase'; data: Purchase } | { type: 'supplierLedger'; data: string } | null;

export function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Purchase | null>(null);
  const [panel, setPanel] = useState<RightPanel>(null);
  const [showSupplierList, setShowSupplierList] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('card');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterCity, setFilterCity] = useState<string>('all');

  const load = () => {
    setLoading(true);
    fetchPurchases(search).then(setPurchases).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search]);

  const filtered = useMemo(() => {
    return purchases.filter((p) => {
      if (filterStatus !== 'all' && p.payment_status !== filterStatus) return false;
      if (filterCity !== 'all' && p.supplier_city !== filterCity) return false;
      return true;
    });
  }, [purchases, filterStatus, filterCity]);

  const stats = useMemo(() => {
    const totalCost = filtered.reduce((s, p) => s + (p.total_cost ?? 0), 0);
    const totalPaid = filtered.reduce((s, p) => s + (p.paid_amount ?? 0), 0);
    const totalRemaining = filtered.reduce((s, p) => s + (p.remaining_amount ?? 0), 0);
    return { count: filtered.length, totalCost, totalPaid, totalRemaining };
  }, [filtered]);

  const handleExport = () => {
    exportCSV(
      `purchases-${todayISO()}.csv`,
      ['Date', 'Supplier', 'Mobile', 'City', 'Material', 'Quantity', 'Unit', 'Purchase Amount', 'Transport', 'Other', 'Total Cost', 'Paid', 'Remaining', 'Status'],
      filtered.map((p) => [p.purchase_date, p.supplier_name, p.supplier_mobile, p.supplier_city, p.material_name, p.quantity, p.unit, p.purchase_amount, p.transport_cost, p.other_charges, p.total_cost, p.paid_amount, p.remaining_amount, p.payment_status]),
    );
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Purchases"
        subtitle="Material purchases from suppliers — not linked to customers"
        action={<div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowSupplierList(true)}><Truck className="w-4 h-4" /> Suppliers</Button>
          <Button variant="outline" onClick={handleExport}><Download className="w-4 h-4" /> Export</Button>
          <Button onClick={() => { setEditing(null); setShowForm(true); }}><Plus className="w-4 h-4" /> New Purchase</Button>
        </div>}
      />

      {/* Summary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card className="p-4">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center"><ShoppingCart className="w-5 h-5 text-brand-600" /></div><div><p className="text-xs text-slate-400">Total Purchases</p><p className="text-lg font-bold text-slate-900 dark:text-white">{stats.count}</p></div></div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center"><TrendingUp className="w-5 h-5 text-amber-600" /></div><div><p className="text-xs text-slate-400">Total Cost</p><p className="text-lg font-bold text-slate-900 dark:text-white">PKR {fmtMoney(stats.totalCost)}</p></div></div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center"><Wallet className="w-5 h-5 text-green-600" /></div><div><p className="text-xs text-slate-400">Total Paid</p><p className="text-lg font-bold text-green-600">PKR {fmtMoney(stats.totalPaid)}</p></div></div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center"><TrendingDown className="w-5 h-5 text-red-600" /></div><div><p className="text-xs text-slate-400">Outstanding</p><p className="text-lg font-bold text-red-600">PKR {fmtMoney(stats.totalRemaining)}</p></div></div>
        </Card>
      </div>

      {/* Search + filters + view toggle */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by supplier, material, or city..." className="pl-10" />
        </div>
        <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as FilterStatus)} className="sm:w-40">
          <option value="all">All Payment</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="pending">Pending</option>
        </Select>
        <Select value={filterCity} onChange={(e) => setFilterCity(e.target.value)} className="sm:w-40">
          <option value="all">All Cities</option>
          {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button onClick={() => setViewMode('card')} className={`p-2 rounded-lg transition ${viewMode === 'card' ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm' : 'text-slate-400'}`}><LayoutGrid className="w-4 h-4" /></button>
          <button onClick={() => setViewMode('table')} className={`p-2 rounded-lg transition ${viewMode === 'table' ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm' : 'text-slate-400'}`}><TableIcon className="w-4 h-4" /></button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <Card className="p-6"><EmptyState icon={<ShoppingCart className="w-12 h-12" />} title="No purchases found" description={purchases.length === 0 ? "Record material bought from suppliers" : "Try adjusting your filters"} /></Card>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <Card key={p.id} className="p-5 hover:shadow-card-hover transition cursor-pointer">
              <div onClick={() => setPanel({ type: 'purchase', data: p })}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{p.material_name || 'Unknown Material'}</h3>
                    {p.supplier_name && <button onClick={(e) => { e.stopPropagation(); setPanel({ type: 'supplierLedger', data: p.supplier_name }); }} className="text-xs text-brand-600 hover:underline">{p.supplier_name}</button>}
                  </div>
                  <PurchaseStatusBadge status={p.payment_status} />
                </div>
                <div className="space-y-1.5 text-sm">
                  {p.supplier_city && <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400"><MapPin className="w-3.5 h-3.5" /> {p.supplier_city}</div>}
                  {p.supplier_mobile && <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400"><Phone className="w-3.5 h-3.5" /> {p.supplier_mobile}</div>}
                  {p.quantity > 0 && <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400"><FileText className="w-3.5 h-3.5" /> {p.quantity} {p.unit}</div>}
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2 text-sm">
                  <div><p className="text-xs text-slate-400">Total Cost</p><p className="font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(p.total_cost)}</p></div>
                  <div><p className="text-xs text-slate-400">Paid</p><p className="font-semibold text-green-600">PKR {fmtMoney(p.paid_amount)}</p></div>
                  <div><p className="text-xs text-slate-400">Remaining</p><p className={`font-semibold ${p.remaining_amount > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(p.remaining_amount)}</p></div>
                  <div><p className="text-xs text-slate-400">Date</p><p className="font-medium text-slate-600 dark:text-slate-300">{fmtDate(p.purchase_date)}</p></div>
                </div>
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button onClick={() => { setEditing(p); setShowForm(true); }} className="text-xs text-brand-600 hover:underline">Edit</button>
                <button onClick={() => setPanel({ type: 'purchase', data: p })} className="flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600">Details <ChevronRight className="w-3 h-3" /></button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium text-slate-500">Date</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Material</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Supplier</th>
                  <th className="px-4 py-3 font-medium text-slate-500">City</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Total Cost</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Paid</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Remaining</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer" onClick={() => setPanel({ type: 'purchase', data: p })}>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">{fmtDate(p.purchase_date)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{p.material_name || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{p.supplier_name || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{p.supplier_city || '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(p.total_cost)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-green-600">PKR {fmtMoney(p.paid_amount)}</td>
                    <td className={`px-4 py-3 text-right font-semibold ${p.remaining_amount > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(p.remaining_amount)}</td>
                    <td className="px-4 py-3"><PurchaseStatusBadge status={p.payment_status} /></td>
                    <td className="px-4 py-3"><ChevronRight className="w-4 h-4 text-slate-400" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showForm && <PurchaseFormModal purchase={editing} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
      {panel?.type === 'purchase' && <PurchaseDetailModal purchase={panel.data} onClose={() => setPanel(null)} onUpdated={() => { load(); }} onViewSupplier={(name) => setPanel({ type: 'supplierLedger', data: name })} />}
      {panel?.type === 'supplierLedger' && <SupplierLedgerModal supplierName={panel.data} onClose={() => setPanel(null)} />}
      {showSupplierList && <SupplierListModal onClose={() => setShowSupplierList(false)} onViewLedger={(name) => { setShowSupplierList(false); setPanel({ type: 'supplierLedger', data: name }); }} />}
    </div>
  );
}

function PurchaseStatusBadge({ status }: { status: string }) {
  if (status === 'paid') return <Badge color="green">Paid</Badge>;
  if (status === 'partial') return <Badge color="yellow">Partial</Badge>;
  return <Badge color="red">Pending</Badge>;
}

function PurchaseFormModal({ purchase, onClose, onSaved }: { purchase: Purchase | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<Partial<Purchase>>(purchase ?? { purchase_date: todayISO() });
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { fetchSuppliers().then(setSuppliers).catch(() => {}); }, []);

  const set = (k: keyof Purchase, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        material_name: form.material_name || 'Unknown',
        supplier_name: form.supplier_name ?? '',
        supplier_mobile: form.supplier_mobile ?? '',
        supplier_city: form.supplier_city ?? '',
        purchase_amount: Number(form.purchase_amount ?? 0),
        transport_cost: Number(form.transport_cost ?? 0),
        other_charges: Number(form.other_charges ?? 0),
        paid_amount: Number(form.paid_amount ?? 0),
        quantity: Number(form.quantity ?? 0),
      };

      if (purchase) {
        const totalCost = payload.purchase_amount! + payload.transport_cost! + payload.other_charges!;
        const remaining = totalCost - payload.paid_amount!;
        let status: Purchase['payment_status'] = 'pending';
        if (remaining <= 0) status = 'paid';
        else if (payload.paid_amount! > 0) status = 'partial';
        await updatePurchase(purchase.id, { ...payload, total_cost: totalCost, remaining_amount: remaining, payment_status: status });
      } else {
        await createPurchase(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={purchase ? 'Edit Purchase' : 'New Purchase'} size="lg">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select label="Supplier (existing)" value={form.supplier_id ?? ''} onChange={(e) => {
          const s = suppliers.find((x) => x.id === e.target.value);
          setForm((f) => ({ ...f, supplier_id: e.target.value || null, supplier_name: s?.name ?? f.supplier_name, supplier_mobile: s?.mobile ?? f.supplier_mobile, supplier_city: s?.city ?? f.supplier_city }));
        }}>
          <option value="">— New / Manual —</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.city})</option>)}
        </Select>
        <Input label="Supplier Name" value={form.supplier_name ?? ''} onChange={(e) => set('supplier_name', e.target.value)} />
        <Input label="Supplier Mobile" value={form.supplier_mobile ?? ''} onChange={(e) => set('supplier_mobile', e.target.value)} />
        <Select label="Supplier City" value={form.supplier_city ?? ''} onChange={(e) => set('supplier_city', e.target.value)}>
          <option value="">Select city</option>
          {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Input label="Material Name" value={form.material_name ?? ''} onChange={(e) => set('material_name', e.target.value)} required />
        <Input label="Quantity" type="number" value={form.quantity ?? 0} onChange={(e) => set('quantity', Number(e.target.value))} />
        <Input label="Unit" value={form.unit ?? ''} onChange={(e) => set('unit', e.target.value)} placeholder="sqft, piece, slab..." />
        <Input label="Purchase Amount (PKR)" type="number" value={form.purchase_amount ?? 0} onChange={(e) => set('purchase_amount', Number(e.target.value))} />
        <Input label="Transport Cost (PKR)" type="number" value={form.transport_cost ?? 0} onChange={(e) => set('transport_cost', Number(e.target.value))} />
        <Input label="Other Charges (PKR)" type="number" value={form.other_charges ?? 0} onChange={(e) => set('other_charges', Number(e.target.value))} />
        <Input label="Paid Amount (PKR)" type="number" value={form.paid_amount ?? 0} onChange={(e) => set('paid_amount', Number(e.target.value))} />
        <Input label="Purchase Date" type="date" value={form.purchase_date ?? todayISO()} onChange={(e) => set('purchase_date', e.target.value)} />
        <div className="sm:col-span-2"><Textarea label="Notes" value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} rows={2} /></div>
      </div>
      {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} loading={saving}>{purchase ? 'Update' : 'Create'}</Button>
      </div>
    </Modal>
  );
}

function PurchaseDetailModal({ purchase, onClose, onUpdated, onViewSupplier }: { purchase: Purchase; onClose: () => void; onUpdated: () => void; onViewSupplier: (name: string) => void }) {
  const [payments, setPayments] = useState<PurchasePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPayment, setShowPayment] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState(todayISO());
  const [payNotes, setPayNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPayments = () => fetchPurchasePayments(purchase.id).then(setPayments).finally(() => setLoading(false));
  useEffect(() => { loadPayments(); }, [purchase.id]);

  const handlePayment = async () => {
    if (payAmount <= 0) return;
    setSaving(true);
    try {
      await addPurchasePayment(purchase.id, payAmount, payDate, payNotes);
      setPayAmount(0); setPayNotes(''); setShowPayment(false);
      loadPayments(); onUpdated();
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this purchase and all its payments?')) return;
    await deletePurchase(purchase.id);
    onUpdated(); onClose();
  };

  return (
    <Modal open onClose={onClose} title={purchase.material_name || 'Purchase'} size="lg">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800"><p className="text-xs text-slate-400">Total Cost</p><p className="font-bold text-slate-900 dark:text-white">PKR {fmtMoney(purchase.total_cost)}</p></div>
        <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20"><p className="text-xs text-slate-400">Paid</p><p className="font-bold text-green-600">PKR {fmtMoney(purchase.paid_amount)}</p></div>
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20"><p className="text-xs text-slate-400">Remaining</p><p className="font-bold text-red-600">PKR {fmtMoney(purchase.remaining_amount)}</p></div>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800"><p className="text-xs text-slate-400">Status</p><div className="mt-0.5"><PurchaseStatusBadge status={purchase.payment_status} /></div></div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4 text-sm">
        {purchase.supplier_name && <button onClick={() => onViewSupplier(purchase.supplier_name)} className="flex items-center gap-2 text-brand-600 hover:underline"><FileText className="w-4 h-4" /> {purchase.supplier_name} (View Ledger)</button>}
        {purchase.supplier_city && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><MapPin className="w-4 h-4" /> {purchase.supplier_city}</div>}
        {purchase.supplier_mobile && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><Phone className="w-4 h-4" /> {purchase.supplier_mobile}</div>}
        {purchase.quantity > 0 && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><FileText className="w-4 h-4" /> {purchase.quantity} {purchase.unit}</div>}
      </div>

      {purchase.notes && <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 mb-4 text-sm text-slate-600 dark:text-slate-300"><p className="text-xs text-slate-400 mb-1">Notes</p>{purchase.notes}</div>}

      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Payment History</h3>
        <Button size="sm" onClick={() => setShowPayment((v) => !v)}><Plus className="w-4 h-4" /> Add Payment</Button>
      </div>

      {showPayment && (
        <Card className="p-4 mb-3 space-y-3">
          <Input label="Amount (PKR)" type="number" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} />
          <Input label="Date" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
          <Input label="Notes" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
          <Button onClick={handlePayment} loading={saving} className="w-full">Save Payment</Button>
        </Card>
      )}

      {loading ? <div className="py-8 text-center text-sm text-slate-400">Loading...</div>
        : payments.length === 0 ? <EmptyState icon={<CreditCard className="w-10 h-10" />} title="No payments recorded" />
        : <div className="space-y-2 max-h-60 overflow-y-auto">
          {payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              <div><p className="font-semibold text-red-600">PKR {fmtMoney(p.amount)}</p><p className="text-xs text-slate-400">{fmtDate(p.payment_date)} {p.notes && `· ${p.notes}`}</p></div>
            </div>
          ))}
        </div>}

      <div className="flex justify-between mt-6">
        <Button variant="danger" size="sm" onClick={handleDelete}><Trash2 className="w-4 h-4" /> Delete</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}

function SupplierLedgerModal({ supplierName, onClose }: { supplierName: string; onClose: () => void }) {
  const [data, setData] = useState<{ supplier: Supplier | null; entries: LedgerEntry[]; totalBilled: number; totalPaid: number; balance: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSupplierLedger(supplierName).then(setData).finally(() => setLoading(false));
  }, [supplierName]);

  const handleExport = () => {
    if (!data) return;
    exportCSV(
      `supplier-ledger-${supplierName}-${todayISO()}.csv`,
      ['Date', 'Description', 'Debit (Billed)', 'Credit (Paid)', 'Balance'],
      data.entries.map((e) => [fmtDate(e.date), e.description, e.debit, e.credit, e.balance]),
    );
  };

  return (
    <Modal open onClose={onClose} title={`Supplier Ledger — ${supplierName}`} size="lg">
      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>
      ) : data ? (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800"><p className="text-xs text-slate-400">Total Billed</p><p className="font-bold text-slate-900 dark:text-white">PKR {fmtMoney(data.totalBilled)}</p></div>
            <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20"><p className="text-xs text-slate-400">Total Paid</p><p className="font-bold text-green-600">PKR {fmtMoney(data.totalPaid)}</p></div>
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20"><p className="text-xs text-slate-400">Balance Due</p><p className="font-bold text-red-600">PKR {fmtMoney(data.balance)}</p></div>
          </div>

          {data.supplier && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4 text-sm">
              {data.supplier.city && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><MapPin className="w-4 h-4" /> {data.supplier.city}</div>}
              {data.supplier.mobile && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><Phone className="w-4 h-4" /> {data.supplier.mobile}</div>}
            </div>
          )}

          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2"><BookOpen className="w-4 h-4" /> Ledger Entries</h3>
            <Button size="sm" variant="outline" onClick={handleExport}><Download className="w-4 h-4" /> Export</Button>
          </div>

          {data.entries.length === 0 ? (
            <EmptyState icon={<BookOpen className="w-10 h-10" />} title="No ledger entries" />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-left sticky top-0">
                    <tr>
                      <th className="px-3 py-2 font-medium text-slate-500">Date</th>
                      <th className="px-3 py-2 font-medium text-slate-500">Description</th>
                      <th className="px-3 py-2 font-medium text-slate-500 text-right">Debit</th>
                      <th className="px-3 py-2 font-medium text-slate-500 text-right">Credit</th>
                      <th className="px-3 py-2 font-medium text-slate-500 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.entries.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">{fmtDate(e.date)}</td>
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{e.description}</td>
                        <td className="px-3 py-2 text-right font-medium text-amber-600">{e.debit > 0 ? fmtMoney(e.debit) : '—'}</td>
                        <td className="px-3 py-2 text-right font-medium text-green-600">{e.credit > 0 ? fmtMoney(e.credit) : '—'}</td>
                        <td className={`px-3 py-2 text-right font-bold ${e.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(e.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      ) : (
        <EmptyState icon={<BookOpen className="w-10 h-10" />} title="No data found" />
      )}

      <div className="flex justify-end mt-6">
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}

function SupplierListModal({ onClose, onViewLedger }: { onClose: () => void; onViewLedger: (name: string) => void }) {
  const [suppliers, setSuppliers] = useState<{ name: string; city: string; mobile: string; totalBilled: number; totalPaid: number; balance: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSupplierBalances().then(setSuppliers).finally(() => setLoading(false));
  }, []);

  const handleExport = () => {
    exportCSV(
      `suppliers-${todayISO()}.csv`,
      ['Name', 'City', 'Mobile', 'Total Billed', 'Total Paid', 'Balance Due'],
      suppliers.map((s) => [s.name, s.city, s.mobile, s.totalBilled, s.totalPaid, s.balance]),
    );
  };

  return (
    <Modal open onClose={onClose} title="Supplier Directory" size="lg">
      <div className="flex justify-end mb-3">
        <Button size="sm" variant="outline" onClick={handleExport}><Download className="w-4 h-4" /> Export</Button>
      </div>
      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>
      ) : suppliers.length === 0 ? (
        <EmptyState icon={<Truck className="w-10 h-10" />} title="No suppliers yet" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left sticky top-0">
                <tr>
                  <th className="px-4 py-3 font-medium text-slate-500">Supplier</th>
                  <th className="px-4 py-3 font-medium text-slate-500">City</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Billed</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Paid</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Balance</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {suppliers.map((s) => (
                  <tr key={s.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{s.name}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.city || '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(s.totalBilled)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-green-600">PKR {fmtMoney(s.totalPaid)}</td>
                    <td className={`px-4 py-3 text-right font-semibold ${s.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(s.balance)}</td>
                    <td className="px-4 py-3"><button onClick={() => onViewLedger(s.name)} className="text-xs text-brand-600 hover:underline flex items-center gap-1"><BookOpen className="w-3 h-3" /> Ledger</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <div className="flex justify-end mt-6">
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}
