import { useEffect, useState } from 'react';
import { Card, Button, Input, Textarea, Modal, Badge, EmptyState, PageHeader, Select } from '@/components/ui';
import {
  fetchSalaryLabour, createSalaryLabour, updateSalaryLabour, deleteSalaryLabour,
  addSalaryPayment, fetchSalaryPayments,
  fetchContractLabour, createContractLabour, updateContractLabour, deleteContractLabour, payContractLabour,
} from '@/lib/data';
import type { SalaryLabour, SalaryPayment, ContractLabour } from '@/lib/types';
import { WORK_TYPES } from '@/lib/types';
import { fmtMoney, fmtDate, todayISO } from '@/lib/format';
import { HardHat, Plus, Search, Trash2, CreditCard, User } from 'lucide-react';

type Tab = 'salary' | 'contract';

export function LabourPage() {
  const [tab, setTab] = useState<Tab>('salary');
  const [search, setSearch] = useState('');
  const [salaryList, setSalaryList] = useState<SalaryLabour[]>([]);
  const [contractList, setContractList] = useState<ContractLabour[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSalaryForm, setShowSalaryForm] = useState(false);
  const [showContractForm, setShowContractForm] = useState(false);
  const [salaryDetail, setSalaryDetail] = useState<SalaryLabour | null>(null);
  const [contractDetail, setContractDetail] = useState<ContractLabour | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([fetchSalaryLabour(search), fetchContractLabour(search)]).then(([s, c]) => {
      setSalaryList(s); setContractList(c);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Labour Management"
        subtitle="Salary labour (weekly) and contract labour (piece-rate)"
        action={tab === 'salary'
          ? <Button onClick={() => setShowSalaryForm(true)}><Plus className="w-4 h-4" /> Add Salary Worker</Button>
          : <Button onClick={() => setShowContractForm(true)}><Plus className="w-4 h-4" /> Add Contract Work</Button>}
      />

      <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-4 max-w-xs">
        <button onClick={() => setTab('salary')} className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${tab === 'salary' ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm' : 'text-slate-500'}`}>Salary Labour</button>
        <button onClick={() => setTab('contract')} className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${tab === 'contract' ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm' : 'text-slate-500'}`}>Contract Labour</button>
      </div>

      <div className="mb-4 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search workers..." className="pl-10" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" /></div>
      ) : tab === 'salary' ? (
        salaryList.length === 0 ? (
          <Card className="p-6"><EmptyState icon={<HardHat className="w-12 h-12" />} title="No salary workers yet" /></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {salaryList.map((s) => (
              <Card key={s.id} className="p-5 hover:shadow-card-hover transition cursor-pointer" >
                <div onClick={() => setSalaryDetail(s)}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center"><User className="w-5 h-5 text-purple-600" /></div>
                      <div><h3 className="font-semibold text-slate-900 dark:text-white">{s.employee_name}</h3></div>
                    </div>
                    {s.remaining_salary > 0 ? <Badge color="yellow">Due</Badge> : <Badge color="green">Clear</Badge>}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><p className="text-xs text-slate-400">Monthly Salary</p><p className="font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(s.monthly_salary)}</p></div>
                    <div><p className="text-xs text-slate-400">Total Paid</p><p className="font-semibold text-green-600">PKR {fmtMoney(s.total_paid)}</p></div>
                    <div><p className="text-xs text-slate-400">Advance</p><p className="font-semibold text-amber-600">PKR {fmtMoney(s.advance_salary)}</p></div>
                    <div><p className="text-xs text-slate-400">Remaining</p><p className={`font-semibold ${s.remaining_salary > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(s.remaining_salary)}</p></div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        contractList.length === 0 ? (
          <Card className="p-6"><EmptyState icon={<HardHat className="w-12 h-12" />} title="No contract labour yet" /></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {contractList.map((c) => (
              <Card key={c.id} className="p-5 hover:shadow-card-hover transition cursor-pointer" onClick={() => setContractDetail(c)}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">{c.worker_name}</h3>
                    <p className="text-xs text-slate-400 capitalize">{c.work_type}</p>
                  </div>
                  {c.remaining > 0 ? <Badge color="yellow">Due</Badge> : <Badge color="green">Clear</Badge>}
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><p className="text-xs text-slate-400">Total Amount</p><p className="font-semibold text-slate-900 dark:text-white">PKR {fmtMoney(c.total_amount)}</p></div>
                  <div><p className="text-xs text-slate-400">Paid</p><p className="font-semibold text-green-600">PKR {fmtMoney(c.paid_amount)}</p></div>
                  <div><p className="text-xs text-slate-400">Remaining</p><p className={`font-semibold ${c.remaining > 0 ? 'text-red-600' : 'text-green-600'}`}>PKR {fmtMoney(c.remaining)}</p></div>
                  <div><p className="text-xs text-slate-400">Date</p><p className="font-medium text-slate-600 dark:text-slate-300">{fmtDate(c.payment_date)}</p></div>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {showSalaryForm && <SalaryFormModal onClose={() => setShowSalaryForm(false)} onSaved={() => { setShowSalaryForm(false); load(); }} />}
      {showContractForm && <ContractFormModal onClose={() => setShowContractForm(false)} onSaved={() => { setShowContractForm(false); load(); }} />}
      {salaryDetail && <SalaryDetailModal worker={salaryDetail} onClose={() => setSalaryDetail(null)} onUpdated={() => { load(); }} />}
      {contractDetail && <ContractDetailModal labour={contractDetail} onClose={() => setContractDetail(null)} onUpdated={() => { load(); }} />}
    </div>
  );
}

function SalaryFormModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<Partial<SalaryLabour>>({});
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await createSalaryLabour({
        employee_name: form.employee_name || 'Untitled',
        monthly_salary: Number(form.monthly_salary ?? 0),
        remarks: form.remarks ?? '',
      });
      onSaved();
    } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Add Salary Worker">
      <div className="space-y-4">
        <Input label="Employee Name" value={form.employee_name ?? ''} onChange={(e) => setForm((f) => ({ ...f, employee_name: e.target.value }))} required />
        <Input label="Monthly Salary (PKR)" type="number" value={form.monthly_salary ?? 0} onChange={(e) => setForm((f) => ({ ...f, monthly_salary: Number(e.target.value) }))} />
        <Textarea label="Remarks" value={form.remarks ?? ''} onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))} rows={2} />
      </div>
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} loading={saving}>Add</Button>
      </div>
    </Modal>
  );
}

function SalaryDetailModal({ worker, onClose, onUpdated }: { worker: SalaryLabour; onClose: () => void; onUpdated: () => void }) {
  const [payments, setPayments] = useState<SalaryPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPay, setShowPay] = useState(false);
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [isAdvance, setIsAdvance] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPayments = () => fetchSalaryPayments(worker.id).then(setPayments).finally(() => setLoading(false));
  useEffect(() => { loadPayments(); }, [worker.id]);

  const handlePay = async () => {
    if (amount <= 0) return;
    setSaving(true);
    try {
      await addSalaryPayment(worker.id, amount, date, isAdvance, notes);
      setAmount(0); setNotes(''); setShowPay(false); setIsAdvance(false);
      loadPayments(); onUpdated();
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this worker and all payments?')) return;
    await deleteSalaryLabour(worker.id);
    onUpdated(); onClose();
  };

  return (
    <Modal open onClose={onClose} title={worker.employee_name} size="lg">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800"><p className="text-xs text-slate-400">Monthly Salary</p><p className="font-bold text-slate-900 dark:text-white">PKR {fmtMoney(worker.monthly_salary)}</p></div>
        <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20"><p className="text-xs text-slate-400">Total Paid</p><p className="font-bold text-green-600">PKR {fmtMoney(worker.total_paid)}</p></div>
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20"><p className="text-xs text-slate-400">Advance</p><p className="font-bold text-amber-600">PKR {fmtMoney(worker.advance_salary)}</p></div>
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20"><p className="text-xs text-slate-400">Remaining</p><p className="font-bold text-red-600">PKR {fmtMoney(worker.remaining_salary)}</p></div>
      </div>

      {worker.remarks && <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 mb-4 text-sm"><p className="text-xs text-slate-400 mb-1">Remarks</p>{worker.remarks}</div>}

      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Weekly Payments</h3>
        <Button size="sm" onClick={() => setShowPay((v) => !v)}><Plus className="w-4 h-4" /> Add Payment</Button>
      </div>

      {showPay && (
        <Card className="p-4 mb-3 space-y-3">
          <Input label="Amount (PKR)" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><input type="checkbox" checked={isAdvance} onChange={(e) => setIsAdvance(e.target.checked)} /> Advance payment</label>
          <Input label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Button onClick={handlePay} loading={saving} className="w-full">Save Payment</Button>
        </Card>
      )}

      {loading ? <div className="py-8 text-center text-sm text-slate-400">Loading...</div>
        : payments.length === 0 ? <EmptyState icon={<CreditCard className="w-10 h-10" />} title="No payments recorded" />
        : <div className="space-y-2 max-h-60 overflow-y-auto">
          {payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              <div><p className="font-semibold text-red-600">PKR {fmtMoney(p.amount)} {p.is_advance && <Badge color="yellow">Advance</Badge>}</p><p className="text-xs text-slate-400">{fmtDate(p.payment_date)} {p.notes && `· ${p.notes}`}</p></div>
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

function ContractFormModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<Partial<ContractLabour>>({ payment_date: todayISO() });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await createContractLabour({
        worker_name: form.worker_name || 'Untitled',
        work_type: form.work_type || 'other',
        quantity: Number(form.quantity ?? 0),
        unit: form.unit ?? '',
        rate: Number(form.rate ?? 0),
        paid_amount: Number(form.paid_amount ?? 0),
        payment_date: form.payment_date ?? todayISO(),
        remarks: form.remarks ?? '',
      });
      onSaved();
    } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title="Add Contract Work">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input label="Worker Name" value={form.worker_name ?? ''} onChange={(e) => setForm((f) => ({ ...f, worker_name: e.target.value }))} required />
        <Select label="Work Type" value={form.work_type ?? ''} onChange={(e) => setForm((f) => ({ ...f, work_type: e.target.value }))}>
          {WORK_TYPES.map((w) => <option key={w} value={w}>{w}</option>)}
        </Select>
        <Input label="Quantity" type="number" value={form.quantity ?? 0} onChange={(e) => setForm((f) => ({ ...f, quantity: Number(e.target.value) }))} />
        <Input label="Unit" value={form.unit ?? ''} onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))} placeholder="sqft, fit, piece..." />
        <Input label="Rate (PKR)" type="number" value={form.rate ?? 0} onChange={(e) => setForm((f) => ({ ...f, rate: Number(e.target.value) }))} />
        <Input label="Paid Amount (PKR)" type="number" value={form.paid_amount ?? 0} onChange={(e) => setForm((f) => ({ ...f, paid_amount: Number(e.target.value) }))} />
        <Input label="Date" type="date" value={form.payment_date ?? todayISO()} onChange={(e) => setForm((f) => ({ ...f, payment_date: e.target.value }))} />
        <div className="sm:col-span-2"><Textarea label="Remarks" value={form.remarks ?? ''} onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))} rows={2} /></div>
      </div>
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} loading={saving}>Add</Button>
      </div>
    </Modal>
  );
}

function ContractDetailModal({ labour, onClose, onUpdated }: { labour: ContractLabour; onClose: () => void; onUpdated: () => void }) {
  const [showPay, setShowPay] = useState(false);
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  const handlePay = async () => {
    if (amount <= 0) return;
    setSaving(true);
    try {
      await payContractLabour(labour.id, amount, date);
      setAmount(0); setShowPay(false);
      onUpdated(); onClose();
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this contract work entry?')) return;
    await deleteContractLabour(labour.id);
    onUpdated(); onClose();
  };

  return (
    <Modal open onClose={onClose} title={`${labour.worker_name} — ${labour.work_type}`}>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800"><p className="text-xs text-slate-400">Total Amount</p><p className="font-bold text-slate-900 dark:text-white">PKR {fmtMoney(labour.total_amount)}</p></div>
        <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20"><p className="text-xs text-slate-400">Paid</p><p className="font-bold text-green-600">PKR {fmtMoney(labour.paid_amount)}</p></div>
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20"><p className="text-xs text-slate-400">Remaining</p><p className="font-bold text-red-600">PKR {fmtMoney(labour.remaining)}</p></div>
      </div>

      {labour.quantity > 0 && <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 mb-4 text-sm"><p className="text-xs text-slate-400 mb-1">Work Details</p>{labour.quantity} {labour.unit} @ PKR {fmtMoney(labour.rate)}/{labour.unit || 'unit'}</div>}
      {labour.remarks && <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 mb-4 text-sm"><p className="text-xs text-slate-400 mb-1">Remarks</p>{labour.remarks}</div>}

      {labour.remaining > 0 && (
        <>
          <Button onClick={() => setShowPay((v) => !v)} className="w-full mb-3"><Plus className="w-4 h-4" /> Add Payment</Button>
          {showPay && (
            <Card className="p-4 space-y-3">
              <Input label="Amount (PKR)" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
              <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <Button onClick={handlePay} loading={saving} className="w-full">Save Payment</Button>
            </Card>
          )}
        </>
      )}

      <div className="flex justify-between mt-6">
        <Button variant="danger" size="sm" onClick={handleDelete}><Trash2 className="w-4 h-4" /> Delete</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}
