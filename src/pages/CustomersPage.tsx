import { useEffect, useMemo, useState } from 'react';
import { Card, Button, Input, Textarea, Modal, Badge, EmptyState, PageHeader, Select } from '@/components/ui';
import { fetchCustomers, createCustomer, updateCustomer, deleteCustomer, fetchCustomerPayments, addCustomerPayment, fetchCustomerLedger, type LedgerEntry } from '@/lib/data';
import type { Customer, CustomerPayment } from '@/lib/types';
import { fmtMoney, fmtDate, todayISO } from '@/lib/format';
import { exportCSV } from '@/lib/export';
import { Users, Plus, Search, Trash2, Phone, MessageCircle, MapPin, FileText, CreditCard, ChevronRight, Download, LayoutGrid, Table as TableIcon, BookOpen, TrendingUp, TrendingDown, Wallet } from 'lucide-react';

type ViewMode = 'card' | 'table';
type DetailTab = 'payments' | 'ledger';
type FilterStatus = 'all' | 'paid' | 'partial' | 'pending';
type FilterOrder = 'all' | 'completed' | 'pending';

export function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [detail, setDetail] = useState<Customer | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('card');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterOrder, setFilterOrder] = useState<FilterOrder>('all');

  const load = () => {
    setLoading(true);
    fetchCustomers(search).then(setCustomers).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search]);

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (filterStatus !== 'all' && c.payment_status !== filterStatus) return false;
      if (filterOrder !== 'all' && c.order_status !== filterOrder) return false;
      return true;
    });
  }, [customers, filterStatus, filterOrder]);

  const stats = useMemo(() => {
    const totalBill = filtered.reduce((s, c) => s + (c.total_bill ?? 0), 0);
    const totalReceived = filtered.reduce((s, c) => s + (c.total_received ?? 0), 0);
    const totalRemaining = filtered.reduce((s, c) => s + (c.remaining_balance ?? 0), 0);
    return { count: filtered.length, totalBill, totalReceived, totalRemaining };
  }, [filtered]);

  const handleExport = () => {
    exportCSV(
      `customers-${todayISO()}.csv`,
      ['Name', 'Mobile', 'WhatsApp', 'Invoice', 'Order Date', 'Material', 'Total Bill', 'Advance', 'Additional', 'Total Received', 'Remaining', 'Payment Status', 'Order Status'],
      filtered.map((c) => [c.name, c.mobile, c.whatsapp, c.invoice_number, c.order_date, c.material_required, c.total_bill, c.advance_received, c.additional_payments, c.total_received, c.remaining_balance, c.payment_status, c.order_status]),
    );
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Customers"
        subtitle="Manage customer orders, billing, payments, and ledgers"
        action={<div className="flex gap-2">
          <Button variant="outline" onClick={handleExport}><Download className="w-4 h-4" /> Export</Button>
          <Button onClick={() => { setEditing(null); setShowForm(true); }}><Plus className="w-4 h-4" /> New Customer</Button>
        </div>}
      />

      {/* Summary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card className="p-4">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center"><Users className="w-5 h-5 text-brand-600" /></div><div><p className="text-xs text-slate-400">Total Customers</p><p className="text-lg font-bold text-slate-900 dark:text-white">{stats.count}</p></div></div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center"><TrendingUp className="w-5 h-5 text-green-600" /></div><div><p className="text-xs text-slate-400">Total Billed</p><p className="text-lg font-bold text-slate-900 dark:text-white">PKR {fmtMoney(stats.totalBill)}</p></div></div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center"><Wallet className="w-5 h-5 text-blue-600" /></div><div><p className="text-xs text-slate-400">Total Received</p><p className="text-lg font-bold text-green-600">PKR {fmtMoney(stats.totalReceived)}</p></div></div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center"><TrendingDown className="w-5 h-5 text-red-600" /></div><div><p className="text-xs text-slate-400">Outstanding</p><p className="text-lg font-bold text-red-600">PKR {fmtMoney(stats.totalRemaining)}</p></div></div>
        </Card>
      </div>

      {/* Search + filters + view toggle */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, phone, or invoice..." className="pl-10" />
        </div>
        <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as FilterStatus)} className="sm:w-40">
          <option value="all">All Payment</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="pending">Pending</option>
        </Select>
        <Select value={filterOrder} onChange={(e) => setFilterOrder(e.target.value as FilterOrder)} className="sm:w-40">
          <option value="all">All Orders</option>
          <option value="completed">Completed</option>
          <option value="pending">Pending</option>
        </Select>
        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button onClick={() => setViewMode('card')} className={`p-2 rounded-lg transition ${viewMode === 'card' ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm' : 'text-slate-400'}`}><LayoutGrid className="w-4 h-4" /></button>
          <button onClick={() => setViewMode('table')} className={`p-2 rounded-lg transition ${viewMode === 'table' ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm' : 'text-slate-400'}`}><TableIcon className="w-4 h-4" /></button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <Card className="p-6"><EmptyState icon={<Users className="w-12 h-12" />} title="No customers found" description={customers.length === 0 ? "Add your first customer order to get started" : "Try adjusting your filters"} /></Card>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <Card key={c.id} className="p-5 hover:shadow-card-hover transition cursor-pointer">
              <div onClick={() => setDetail(c)}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{c.name}</h3>
                    {c.invoice_number && <p className="text-xs text-slate-400">Invoice: {c.invoice_number}</p>}
                  </div>
                  <div className="flex gap-1">
                    <StatusBadge status={c.payment_status} />
                    {c.order_status === 'completed' && <Badge color="blue">Done</Badge>}
                  </div>
                </div>
                <div className="space-y-1.5 text-sm">
                  {c.mobile && <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400"><Phone className="w-3.5 h-3.5" /> {c.mobile}</div>}
                  {c.material_required && <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400"><FileText className="w-3.5 h-3.5" /> {c.material_required}</div>}
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2 text-sm">
                  <div><p className="text-xs text-slate-400">Total Bill</p><p className="font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(c.total_bill)}</p></div>
                  <div><p className="text-xs text-slate-400">Received</p><p className="font-semibold text-green-600">PKR {fmtMoney(c.total_received)}</p></div>
                  <div><p className="text-xs text-slate-400">Remaining</p><p className={`font-semibold ${c.remaining_balance > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(c.remaining_balance)}</p></div>
                  <div><p className="text-xs text-slate-400">Order Date</p><p className="font-medium text-slate-600 dark:text-slate-300">{fmtDate(c.order_date)}</p></div>
                </div>
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button onClick={() => { setEditing(c); setShowForm(true); }} className="text-xs text-brand-600 hover:underline">Edit</button>
                <button onClick={() => setDetail(c)} className="flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600">Details <ChevronRight className="w-3 h-3" /></button>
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
                  <th className="px-4 py-3 font-medium text-slate-500">Name</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Mobile</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Invoice</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Total Bill</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Received</th>
                  <th className="px-4 py-3 font-medium text-slate-500 text-right">Remaining</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Status</th>
                  <th className="px-4 py-3 font-medium text-slate-500">Order Date</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer" onClick={() => setDetail(c)}>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{c.mobile || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{c.invoice_number || '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(c.total_bill)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-green-600">PKR {fmtMoney(c.total_received)}</td>
                    <td className={`px-4 py-3 text-right font-semibold ${c.remaining_balance > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(c.remaining_balance)}</td>
                    <td className="px-4 py-3"><StatusBadge status={c.payment_status} /></td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{fmtDate(c.order_date)}</td>
                    <td className="px-4 py-3"><ChevronRight className="w-4 h-4 text-slate-400" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showForm && <CustomerFormModal customer={editing} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
      {detail && <CustomerDetailModal customer={detail} onClose={() => setDetail(null)} onUpdated={() => { load(); }} />}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'paid') return <Badge color="green">Paid</Badge>;
  if (status === 'partial') return <Badge color="yellow">Partial</Badge>;
  return <Badge color="red">Pending</Badge>;
}

function CustomerFormModal({ customer, onClose, onSaved }: { customer: Customer | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<Partial<Customer>>(customer ?? {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (k: keyof Customer, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const totalBill = Number(form.total_bill ?? 0);
      const advance = Number(form.advance_received ?? 0);
      const additional = Number(form.additional_payments ?? 0);
      const totalReceived = advance + additional;
      const remaining = totalBill - totalReceived;
      let status: Customer['payment_status'] = 'pending';
      if (remaining <= 0) status = 'paid';
      else if (totalReceived > 0) status = 'partial';

      const payload = {
        ...form,
        name: form.name || 'Untitled',
        total_bill: totalBill,
        advance_received: advance,
        additional_payments: additional,
        total_received: totalReceived,
        remaining_balance: remaining,
        payment_status: status,
      };

      if (customer) {
        await updateCustomer(customer.id, payload);
      } else {
        await createCustomer(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={customer ? 'Edit Customer' : 'New Customer'} size="lg">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input label="Customer Name" value={form.name ?? ''} onChange={(e) => set('name', e.target.value)} required />
        <Input label="Invoice Number" value={form.invoice_number ?? ''} onChange={(e) => set('invoice_number', e.target.value)} />
        <Input label="Mobile" value={form.mobile ?? ''} onChange={(e) => set('mobile', e.target.value)} />
        <Input label="WhatsApp" value={form.whatsapp ?? ''} onChange={(e) => set('whatsapp', e.target.value)} />
        <Input label="Address" value={form.address ?? ''} onChange={(e) => set('address', e.target.value)} />
        <Input label="Project Address" value={form.project_address ?? ''} onChange={(e) => set('project_address', e.target.value)} />
        <Input label="Order Date" type="date" value={form.order_date ?? todayISO()} onChange={(e) => set('order_date', e.target.value)} />
        <Input label="Material Required" value={form.material_required ?? ''} onChange={(e) => set('material_required', e.target.value)} />
        <Input label="Total Bill (PKR)" type="number" value={form.total_bill ?? 0} onChange={(e) => set('total_bill', Number(e.target.value))} />
        <Input label="Advance Received (PKR)" type="number" value={form.advance_received ?? 0} onChange={(e) => set('advance_received', Number(e.target.value))} />
        <Input label="Additional Payments (PKR)" type="number" value={form.additional_payments ?? 0} onChange={(e) => set('additional_payments', Number(e.target.value))} />
        <Select label="Order Status" value={form.order_status ?? 'pending'} onChange={(e) => set('order_status', e.target.value)}>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
        </Select>
        <div className="sm:col-span-2"><Textarea label="Order Details" value={form.order_details ?? ''} onChange={(e) => set('order_details', e.target.value)} rows={2} /></div>
      </div>
      {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} loading={saving}>{customer ? 'Update' : 'Create'}</Button>
      </div>
    </Modal>
  );
}

function CustomerDetailModal({ customer, onClose, onUpdated }: { customer: Customer; onClose: () => void; onUpdated: () => void }) {
  const [tab, setTab] = useState<DetailTab>('payments');
  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPayment, setShowPayment] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState(todayISO());
  const [payNotes, setPayNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = () => {
    Promise.all([fetchCustomerPayments(customer.id), fetchCustomerLedger(customer.id)]).then(([p, l]) => {
      setPayments(p); setLedger(l);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { loadAll(); }, [customer.id]);

  const handlePayment = async () => {
    if (payAmount <= 0) return;
    setSaving(true);
    try {
      await addCustomerPayment(customer.id, payAmount, payDate, payNotes);
      setPayAmount(0); setPayNotes(''); setShowPayment(false);
      loadAll(); onUpdated();
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this customer and all their payments?')) return;
    await deleteCustomer(customer.id);
    onUpdated(); onClose();
  };

  const handleExportLedger = () => {
    exportCSV(
      `ledger-${customer.name}-${todayISO()}.csv`,
      ['Date', 'Description', 'Debit (Billed)', 'Credit (Received)', 'Balance'],
      ledger.map((e) => [fmtDate(e.date), e.description, e.debit, e.credit, e.balance]),
    );
  };

  return (
    <Modal open onClose={onClose} title={customer.name} size="lg">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800"><p className="text-xs text-slate-400">Total Bill</p><p className="font-bold text-slate-900 dark:text-white">PKR {fmtMoney(customer.total_bill)}</p></div>
        <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20"><p className="text-xs text-slate-400">Received</p><p className="font-bold text-green-600">PKR {fmtMoney(customer.total_received)}</p></div>
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20"><p className="text-xs text-slate-400">Remaining</p><p className="font-bold text-red-600">PKR {fmtMoney(customer.remaining_balance)}</p></div>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800"><p className="text-xs text-slate-400">Status</p><div className="mt-0.5"><StatusBadge status={customer.payment_status} /></div></div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4 text-sm">
        {customer.mobile && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><Phone className="w-4 h-4" /> {customer.mobile}</div>}
        {customer.whatsapp && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><MessageCircle className="w-4 h-4" /> {customer.whatsapp}</div>}
        {customer.address && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><MapPin className="w-4 h-4" /> {customer.address}</div>}
        {customer.material_required && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><FileText className="w-4 h-4" /> {customer.material_required}</div>}
      </div>

      {customer.order_details && <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 mb-4 text-sm text-slate-600 dark:text-slate-300"><p className="text-xs text-slate-400 mb-1">Order Details</p>{customer.order_details}</div>}

      {/* Tabs */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button onClick={() => setTab('payments')} className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg transition ${tab === 'payments' ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm' : 'text-slate-500'}`}><CreditCard className="w-4 h-4" /> Payments</button>
          <button onClick={() => setTab('ledger')} className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg transition ${tab === 'ledger' ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm' : 'text-slate-500'}`}><BookOpen className="w-4 h-4" /> Ledger</button>
        </div>
        {tab === 'payments' ? (
          <Button size="sm" onClick={() => setShowPayment((v) => !v)}><Plus className="w-4 h-4" /> Add Payment</Button>
        ) : (
          <Button size="sm" variant="outline" onClick={handleExportLedger}><Download className="w-4 h-4" /> Export</Button>
        )}
      </div>

      {tab === 'payments' && showPayment && (
        <Card className="p-4 mb-3 space-y-3">
          <Input label="Amount (PKR)" type="number" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} />
          <Input label="Date" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
          <Input label="Notes" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
          <Button onClick={handlePayment} loading={saving} className="w-full">Save Payment</Button>
        </Card>
      )}

      {loading ? (
        <div className="py-8 text-center text-sm text-slate-400">Loading...</div>
      ) : tab === 'payments' ? (
        payments.length === 0 ? (
          <EmptyState icon={<CreditCard className="w-10 h-10" />} title="No payments recorded" />
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <div><p className="font-semibold text-green-600">PKR {fmtMoney(p.amount)}</p><p className="text-xs text-slate-400">{fmtDate(p.payment_date)} {p.notes && `· ${p.notes}`}</p></div>
              </div>
            ))}
          </div>
        )
      ) : ledger.length === 0 ? (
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
                {ledger.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">{fmtDate(e.date)}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{e.description}</td>
                    <td className="px-3 py-2 text-right font-medium text-red-600">{e.debit > 0 ? fmtMoney(e.debit) : '—'}</td>
                    <td className="px-3 py-2 text-right font-medium text-green-600">{e.credit > 0 ? fmtMoney(e.credit) : '—'}</td>
                    <td className={`px-3 py-2 text-right font-bold ${e.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(e.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="flex justify-between mt-6">
        <Button variant="danger" size="sm" onClick={handleDelete}><Trash2 className="w-4 h-4" /> Delete</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}
