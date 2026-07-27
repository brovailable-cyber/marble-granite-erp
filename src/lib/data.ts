import { supabase } from './supabase';
import type {
  Customer, CustomerPayment, Supplier, Purchase, PurchasePayment,
  Expense, ExpenseCategory, SalaryLabour, SalaryPayment, ContractLabour,
  CashBookEntry, Settings, Profile,
} from './types';
import { DEFAULT_EXPENSE_CATEGORIES } from './types';
import type { ParsedIntent } from './voiceParser';

// ---- Cash Book helper ----
async function getLastBalance(): Promise<number> {
  const { data } = await supabase
    .from('cash_book')
    .select('balance')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.balance ?? 0;
}

async function addCashEntry(opts: {
  cashIn?: number;
  cashOut?: number;
  source: string;
  referenceId?: string;
  remarks?: string;
}) {
  const balance = await getLastBalance();
  const newBalance = balance + (opts.cashIn ?? 0) - (opts.cashOut ?? 0);
  const { data, error } = await supabase
    .from('cash_book')
    .insert({
      cash_in: opts.cashIn ?? 0,
      cash_out: opts.cashOut ?? 0,
      balance: newBalance,
      source: opts.source,
      reference_id: opts.referenceId ?? null,
      remarks: opts.remarks ?? '',
    })
    .select()
    .single();
  if (error) throw error;
  return data as CashBookEntry;
}

// ---- Profile ----
export async function ensureProfile(userId: string, email: string, fullName: string, role: 'admin' | 'staff' = 'admin') {
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (data) return data as Profile;
  const { data: created, error } = await supabase
    .from('profiles')
    .insert({ id: userId, email, full_name: fullName, role })
    .select()
    .single();
  if (error) throw error;
  return created as Profile;
}

export async function getProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateProfile(userId: string, updates: Partial<Pick<Profile, 'full_name' | 'role' | 'permissions'>>) {
  const { data, error } = await supabase.from('profiles').update(updates).eq('id', userId).select().single();
  if (error) throw error;
  return data as Profile;
}

// ---- Settings ----
export async function getSettings() {
  const { data, error } = await supabase.from('settings').select('*').maybeSingle();
  if (error) throw error;
  return data as Settings | null;
}

export async function upsertSettings(updates: Partial<Settings>) {
  const existing = await getSettings();
  if (existing) {
    const { data, error } = await supabase.from('settings').update(updates).eq('id', existing.id).select().single();
    if (error) throw error;
    return data as Settings;
  }
  const { data, error } = await supabase.from('settings').insert(updates).select().single();
  if (error) throw error;
  return data as Settings;
}

export async function ensureDefaultCategories(userId: string) {
  const { count } = await supabase.from('expense_categories').select('*', { count: 'exact', head: true }).eq('user_id', userId);
  if (count && count > 0) return;
  const rows = DEFAULT_EXPENSE_CATEGORIES.map((name) => ({ user_id: userId, name, is_default: true }));
  await supabase.from('expense_categories').insert(rows);
}

// ---- Customers ----
export async function fetchCustomers(search?: string) {
  let q = supabase.from('customers').select('*').order('created_at', { ascending: false });
  if (search) {
    q = q.or(`name.ilike.%${search}%,mobile.ilike.%${search}%,invoice_number.ilike.%${search}%`);
  }
  const { data, error } = await q;
  if (error) throw error;
  return data as Customer[];
}

export async function fetchCustomer(id: string) {
  const { data, error } = await supabase.from('customers').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as Customer | null;
}

export async function createCustomer(input: Partial<Customer>) {
  const { data, error } = await supabase.from('customers').insert(input).select().single();
  if (error) throw error;
  return data as Customer;
}

export async function updateCustomer(id: string, updates: Partial<Customer>) {
  const { data, error } = await supabase.from('customers').update(updates).eq('id', id).select().single();
  if (error) throw error;
  return data as Customer;
}

export async function deleteCustomer(id: string) {
  const { error } = await supabase.from('customers').delete().eq('id', id);
  if (error) throw error;
}

// ---- Customer Payments (with automation) ----
export async function fetchCustomerPayments(customerId: string) {
  const { data, error } = await supabase
    .from('customer_payments')
    .select('*')
    .eq('customer_id', customerId)
    .order('payment_date', { ascending: false });
  if (error) throw error;
  return data as CustomerPayment[];
}

export async function addCustomerPayment(customerId: string, amount: number, paymentDate: string, notes?: string) {
  const { data, error } = await supabase
    .from('customer_payments')
    .insert({ customer_id: customerId, amount, payment_date: paymentDate, notes: notes ?? '' })
    .select()
    .single();
  if (error) throw error;

  // Update customer balances
  const customer = await fetchCustomer(customerId);
  if (customer) {
    const totalReceived = (customer.total_received ?? 0) + amount;
    const remaining = (customer.total_bill ?? 0) - totalReceived;
    let status: Customer['payment_status'] = 'pending';
    if (remaining <= 0) status = 'paid';
    else if (totalReceived > 0) status = 'partial';
    await updateCustomer(customerId, {
      total_received: totalReceived,
      remaining_balance: remaining,
      advance_received: customer.advance_received === 0 ? amount : customer.advance_received,
      payment_status: status,
    });
  }

  // Cash book entry
  await addCashEntry({ cashIn: amount, source: 'customer_payment', referenceId: data.id, remarks: `Customer payment` });

  return data as CustomerPayment;
}

// ---- Suppliers ----
export async function fetchSuppliers(search?: string) {
  let q = supabase.from('suppliers').select('*').order('created_at', { ascending: false });
  if (search) q = q.or(`name.ilike.%${search}%,mobile.ilike.%${search}%,city.ilike.%${search}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data as Supplier[];
}

export async function createSupplier(input: Partial<Supplier>) {
  const { data, error } = await supabase.from('suppliers').insert(input).select().single();
  if (error) throw error;
  return data as Supplier;
}

// ---- Purchases ----
export async function fetchPurchases(search?: string) {
  let q = supabase.from('purchases').select('*').order('created_at', { ascending: false });
  if (search) {
    q = q.or(`supplier_name.ilike.%${search}%,material_name.ilike.%${search}%,supplier_city.ilike.%${search}%`);
  }
  const { data, error } = await q;
  if (error) throw error;
  return data as Purchase[];
}

export async function fetchPurchase(id: string) {
  const { data, error } = await supabase.from('purchases').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as Purchase | null;
}

export async function createPurchase(input: Partial<Purchase>) {
  const totalCost = (input.purchase_amount ?? 0) + (input.transport_cost ?? 0) + (input.other_charges ?? 0);
  const paid = input.paid_amount ?? 0;
  const remaining = totalCost - paid;
  let status: Purchase['payment_status'] = 'pending';
  if (remaining <= 0) status = 'paid';
  else if (paid > 0) status = 'partial';

  const { data, error } = await supabase
    .from('purchases')
    .insert({ ...input, total_cost: totalCost, paid_amount: paid, remaining_amount: remaining, payment_status: status })
    .select()
    .single();
  if (error) throw error;

  // Cash book entry for the paid amount
  if (paid > 0) {
    await addCashEntry({ cashOut: paid, source: 'purchase', referenceId: data.id, remarks: `Purchase: ${input.material_name ?? ''}` });
  }

  // Auto-create supplier if name provided
  if (input.supplier_name && !input.supplier_id) {
    const existing = await supabase.from('suppliers').select('id').ilike('name', input.supplier_name).maybeSingle();
    if (!existing.data) {
      await createSupplier({
        name: input.supplier_name,
        mobile: input.supplier_mobile ?? '',
        city: input.supplier_city ?? '',
      });
    }
  }

  return data as Purchase;
}

export async function updatePurchase(id: string, updates: Partial<Purchase>) {
  const { data, error } = await supabase.from('purchases').update(updates).eq('id', id).select().single();
  if (error) throw error;
  return data as Purchase;
}

export async function deletePurchase(id: string) {
  const { error } = await supabase.from('purchases').delete().eq('id', id);
  if (error) throw error;
}

export async function addPurchasePayment(purchaseId: string, amount: number, paymentDate: string, notes?: string) {
  const { data, error } = await supabase
    .from('purchase_payments')
    .insert({ purchase_id: purchaseId, amount, payment_date: paymentDate, notes: notes ?? '' })
    .select()
    .single();
  if (error) throw error;

  const purchase = await fetchPurchase(purchaseId);
  if (purchase) {
    const paid = (purchase.paid_amount ?? 0) + amount;
    const remaining = (purchase.total_cost ?? 0) - paid;
    let status: Purchase['payment_status'] = 'pending';
    if (remaining <= 0) status = 'paid';
    else if (paid > 0) status = 'partial';
    await updatePurchase(purchaseId, { paid_amount: paid, remaining_amount: remaining, payment_status: status });
  }

  await addCashEntry({ cashOut: amount, source: 'purchase_payment', referenceId: data.id, remarks: 'Supplier payment' });
  return data as PurchasePayment;
}

export async function fetchPurchasePayments(purchaseId: string) {
  const { data, error } = await supabase
    .from('purchase_payments')
    .select('*')
    .eq('purchase_id', purchaseId)
    .order('payment_date', { ascending: false });
  if (error) throw error;
  return data as PurchasePayment[];
}

// ---- Customer Ledger ----
export interface LedgerEntry {
  id: string;
  date: string;
  description: string;
  debit: number;  // amount billed / added to balance
  credit: number; // amount received / reduces balance
  balance: number; // running balance (remaining)
}

export async function fetchCustomerLedger(customerId: string): Promise<LedgerEntry[]> {
  const customer = await fetchCustomer(customerId);
  if (!customer) return [];

  const { data: payments } = await supabase
    .from('customer_payments')
    .select('*')
    .eq('customer_id', customerId)
    .order('payment_date', { ascending: true });

  const entries: LedgerEntry[] = [];

  // Opening entry: the order/bill
  entries.push({
    id: 'order-' + customer.id,
    date: customer.order_date ?? customer.created_at,
    description: `Order invoice${customer.invoice_number ? ` #${customer.invoice_number}` : ''}${customer.material_required ? ` — ${customer.material_required}` : ''}`,
    debit: customer.total_bill ?? 0,
    credit: 0,
    balance: customer.total_bill ?? 0,
  });

  // Advance received (if recorded separately on the customer record)
  if ((customer.advance_received ?? 0) > 0) {
    entries.push({
      id: 'advance-' + customer.id,
      date: customer.order_date ?? customer.created_at,
      description: 'Advance received',
      debit: 0,
      credit: customer.advance_received ?? 0,
      balance: (customer.total_bill ?? 0) - (customer.advance_received ?? 0),
    });
  }

  // Additional payments (if recorded on the customer record, not as individual payments)
  if ((customer.additional_payments ?? 0) > 0) {
    entries.push({
      id: 'additional-' + customer.id,
      date: customer.created_at,
      description: 'Additional payment',
      debit: 0,
      credit: customer.additional_payments ?? 0,
      balance: (customer.total_bill ?? 0) - (customer.advance_received ?? 0) - (customer.additional_payments ?? 0),
    });
  }

  // Individual payment records
  let runningBalance = (customer.total_bill ?? 0) - (customer.advance_received ?? 0) - (customer.additional_payments ?? 0);
  for (const p of (payments ?? [])) {
    runningBalance -= p.amount;
    entries.push({
      id: p.id,
      date: p.payment_date,
      description: `Payment received${p.notes ? ` — ${p.notes}` : ''}`,
      debit: 0,
      credit: p.amount,
      balance: runningBalance,
    });
  }

  return entries;
}

// ---- Supplier Ledger ----
export async function fetchSupplierLedger(supplierName: string): Promise<{
  supplier: Supplier | null;
  entries: LedgerEntry[];
  totalBilled: number;
  totalPaid: number;
  balance: number;
}> {
  const { data: supplier } = await supabase
    .from('suppliers')
    .select('*')
    .ilike('name', supplierName)
    .maybeSingle();

  const { data: purchases } = await supabase
    .from('purchases')
    .select('*')
    .ilike('supplier_name', supplierName)
    .order('purchase_date', { ascending: true });

  const entries: LedgerEntry[] = [];
  let totalBilled = 0;
  let totalPaid = 0;

  for (const p of (purchases ?? [])) {
    totalBilled += p.total_cost ?? 0;
    entries.push({
      id: 'purchase-' + p.id,
      date: p.purchase_date,
      description: `Purchase: ${p.material_name}${p.quantity ? ` (${p.quantity} ${p.unit || ''})` : ''}`,
      debit: p.total_cost ?? 0,
      credit: 0,
      balance: totalBilled - totalPaid,
    });

    if ((p.paid_amount ?? 0) > 0) {
      totalPaid += p.paid_amount ?? 0;
      entries.push({
        id: 'paid-' + p.id,
        date: p.purchase_date,
        description: `Payment for ${p.material_name}`,
        debit: 0,
        credit: p.paid_amount ?? 0,
        balance: totalBilled - totalPaid,
      });
    }

    // Fetch individual purchase payments
    const { data: payHistory } = await supabase
      .from('purchase_payments')
      .select('*')
      .eq('purchase_id', p.id)
      .order('payment_date', { ascending: true });

    for (const pp of (payHistory ?? [])) {
      totalPaid += pp.amount;
      entries.push({
        id: pp.id,
        date: pp.payment_date,
        description: `Payment${pp.notes ? ` — ${pp.notes}` : ''}`,
        debit: 0,
        credit: pp.amount,
        balance: totalBilled - totalPaid,
      });
    }
  }

  return {
    supplier: supplier as Supplier | null,
    entries,
    totalBilled,
    totalPaid,
    balance: totalBilled - totalPaid,
  };
}

// ---- Supplier outstanding balance (all suppliers) ----
export async function fetchSupplierBalances(): Promise<{ name: string; city: string; mobile: string; totalBilled: number; totalPaid: number; balance: number }[]> {
  const { data: purchases } = await supabase
    .from('purchases')
    .select('supplier_name, supplier_city, supplier_mobile, total_cost, paid_amount')
    .order('supplier_name');

  const map: Record<string, { name: string; city: string; mobile: string; totalBilled: number; totalPaid: number }> = {};
  for (const p of (purchases ?? [])) {
    const name = p.supplier_name || 'Unknown';
    if (!map[name]) {
      map[name] = { name, city: p.supplier_city ?? '', mobile: p.supplier_mobile ?? '', totalBilled: 0, totalPaid: 0 };
    }
    map[name].totalBilled += p.total_cost ?? 0;
    map[name].totalPaid += p.paid_amount ?? 0;
  }

  return Object.values(map).map((s) => ({ ...s, balance: s.totalBilled - s.totalPaid }));
}

// ---- Expenses ----
export async function fetchExpenseCategories() {
  const { data, error } = await supabase.from('expense_categories').select('*').order('name');
  if (error) throw error;
  return data as ExpenseCategory[];
}

export async function createExpenseCategory(name: string) {
  const { data, error } = await supabase.from('expense_categories').insert({ name }).select().single();
  if (error) throw error;
  return data as ExpenseCategory;
}

export async function fetchExpenses(search?: string) {
  let q = supabase.from('expenses').select('*').order('expense_date', { ascending: false });
  if (search) q = q.or(`category.ilike.%${search}%,notes.ilike.%${search}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data as Expense[];
}

export async function createExpense(input: Partial<Expense>) {
  const { data, error } = await supabase.from('expenses').insert(input).select().single();
  if (error) throw error;
  await addCashEntry({ cashOut: input.amount ?? 0, source: 'expense', referenceId: data.id, remarks: `Expense: ${input.category}` });
  return data as Expense;
}

export async function deleteExpense(id: string) {
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw error;
}

// ---- Salary Labour ----
export async function fetchSalaryLabour(search?: string) {
  let q = supabase.from('salary_labour').select('*').order('created_at', { ascending: false });
  if (search) q = q.ilike('employee_name', `%${search}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data as SalaryLabour[];
}

export async function createSalaryLabour(input: Partial<SalaryLabour>) {
  const { data, error } = await supabase
    .from('salary_labour')
    .insert({ ...input, remaining_salary: input.monthly_salary ?? 0 })
    .select()
    .single();
  if (error) throw error;
  return data as SalaryLabour;
}

export async function updateSalaryLabour(id: string, updates: Partial<SalaryLabour>) {
  const { data, error } = await supabase.from('salary_labour').update(updates).eq('id', id).select().single();
  if (error) throw error;
  return data as SalaryLabour;
}

export async function deleteSalaryLabour(id: string) {
  const { error } = await supabase.from('salary_labour').delete().eq('id', id);
  if (error) throw error;
}

export async function addSalaryPayment(labourId: string, amount: number, paymentDate: string, isAdvance: boolean, notes?: string) {
  const { data, error } = await supabase
    .from('salary_payments')
    .insert({ salary_labour_id: labourId, amount, payment_date: paymentDate, is_advance: isAdvance, notes: notes ?? '' })
    .select()
    .single();
  if (error) throw error;

  const { data: labour } = await supabase.from('salary_labour').select('*').eq('id', labourId).maybeSingle();
  if (labour) {
    const totalPaid = (labour.total_paid ?? 0) + amount;
    const advance = isAdvance ? (labour.advance_salary ?? 0) + amount : (labour.advance_salary ?? 0);
    const remaining = (labour.monthly_salary ?? 0) - totalPaid;
    await updateSalaryLabour(labourId, { total_paid: totalPaid, advance_salary: advance, remaining_salary: remaining });
  }

  await addCashEntry({ cashOut: amount, source: 'salary_payment', referenceId: data.id, remarks: 'Salary payment' });
  return data as SalaryPayment;
}

export async function fetchSalaryPayments(labourId: string) {
  const { data, error } = await supabase
    .from('salary_payments')
    .select('*')
    .eq('salary_labour_id', labourId)
    .order('payment_date', { ascending: false });
  if (error) throw error;
  return data as SalaryPayment[];
}

// ---- Contract Labour ----
export async function fetchContractLabour(search?: string) {
  let q = supabase.from('contract_labour').select('*').order('created_at', { ascending: false });
  if (search) q = q.or(`worker_name.ilike.%${search}%,work_type.ilike.%${search}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data as ContractLabour[];
}

export async function createContractLabour(input: Partial<ContractLabour>) {
  const total = (input.quantity ?? 0) * (input.rate ?? 0);
  const paid = input.paid_amount ?? 0;
  const remaining = total - paid;
  const { data, error } = await supabase
    .from('contract_labour')
    .insert({ ...input, total_amount: total, paid_amount: paid, remaining })
    .select()
    .single();
  if (error) throw error;

  if (paid > 0) {
    await addCashEntry({ cashOut: paid, source: 'contract_labour', referenceId: data.id, remarks: `Contract: ${input.work_type}` });
  }
  return data as ContractLabour;
}

export async function updateContractLabour(id: string, updates: Partial<ContractLabour>) {
  const { data, error } = await supabase.from('contract_labour').update(updates).eq('id', id).select().single();
  if (error) throw error;
  return data as ContractLabour;
}

export async function payContractLabour(id: string, amount: number, paymentDate: string) {
  const { data: labour } = await supabase.from('contract_labour').select('*').eq('id', id).maybeSingle();
  if (!labour) throw new Error('Worker not found');
  const paid = (labour.paid_amount ?? 0) + amount;
  const remaining = (labour.total_amount ?? 0) - paid;
  await updateContractLabour(id, { paid_amount: paid, remaining, payment_date: paymentDate });
  await addCashEntry({ cashOut: amount, source: 'contract_labour', referenceId: id, remarks: `Contract payment: ${labour.worker_name}` });
}

export async function deleteContractLabour(id: string) {
  const { error } = await supabase.from('contract_labour').delete().eq('id', id);
  if (error) throw error;
}

// ---- Cash Book ----
export async function fetchCashBook(fromDate?: string, toDate?: string) {
  let q = supabase.from('cash_book').select('*').order('created_at', { ascending: true });
  if (fromDate) q = q.gte('entry_date', fromDate);
  if (toDate) q = q.lte('entry_date', toDate);
  const { data, error } = await q;
  if (error) throw error;
  return data as CashBookEntry[];
}

export async function addManualCashEntry(cashIn: number, cashOut: number, remarks: string) {
  return addCashEntry({ cashIn, cashOut, source: 'manual', remarks });
}

// ---- Dashboard aggregation ----
export async function fetchDashboardData() {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`;

  const [customers, purchases, expenses, salaryPays, contractLab, cashBook, customerPays, purchasePays] = await Promise.all([
    supabase.from('customers').select('total_bill, total_received, remaining_balance, created_at, order_date'),
    supabase.from('purchases').select('total_cost, paid_amount, remaining_amount, purchase_date, supplier_name'),
    supabase.from('expenses').select('amount, expense_date, category'),
    supabase.from('salary_payments').select('amount, payment_date'),
    supabase.from('contract_labour').select('total_amount, paid_amount, remaining, payment_date, created_at'),
    supabase.from('cash_book').select('*').order('created_at', { ascending: true }),
    supabase.from('customer_payments').select('amount, payment_date'),
    supabase.from('purchase_payments').select('amount, payment_date'),
  ]);

  const todaysSales = (customers.data ?? []).filter((c) => c.order_date === today).reduce((s, c) => s + (c.total_bill ?? 0), 0);
  const todaysCustPayments = (customerPays.data ?? []).filter((p) => p.payment_date === today).reduce((s, p) => s + p.amount, 0);
  const todaysPurchases = (purchases.data ?? []).filter((p) => p.purchase_date === today).reduce((s, p) => s + (p.total_cost ?? 0), 0);
  const todaysExpenses = (expenses.data ?? []).filter((e) => e.expense_date === today).reduce((s, e) => s + e.amount, 0);
  const todaysSalary = (salaryPays.data ?? []).filter((p) => p.payment_date === today).reduce((s, p) => s + p.amount, 0);
  const todaysContract = (contractLab.data ?? []).filter((c) => c.payment_date === today).reduce((s, c) => s + (c.paid_amount ?? 0), 0);

  const cashIn = (cashBook.data ?? []).filter((e) => e.entry_date === today).reduce((s, e) => s + (e.cash_in ?? 0), 0);
  const cashOut = (cashBook.data ?? []).filter((e) => e.entry_date === today).reduce((s, e) => s + (e.cash_out ?? 0), 0);
  const cashBalance = (cashBook.data ?? []).length > 0 ? (cashBook.data ?? [])[0].balance : 0;
  // Note: cash_book ordered ascending by created_at, so last entry has latest balance
  const latestBalance = (cashBook.data ?? []).length > 0 ? (cashBook.data ?? [])[(cashBook.data ?? []).length - 1].balance : 0;

  const monthSales = (customers.data ?? []).filter((c) => c.order_date >= monthStart).reduce((s, c) => s + (c.total_bill ?? 0), 0);
  const monthCustPayments = (customerPays.data ?? []).filter((p) => p.payment_date >= monthStart).reduce((s, p) => s + p.amount, 0);
  const monthPurchases = (purchases.data ?? []).filter((p) => p.purchase_date >= monthStart).reduce((s, p) => s + (p.total_cost ?? 0), 0);
  const monthExpenses = (expenses.data ?? []).filter((e) => e.expense_date >= monthStart).reduce((s, e) => s + e.amount, 0);
  const monthSalary = (salaryPays.data ?? []).filter((p) => p.payment_date >= monthStart).reduce((s, p) => s + p.amount, 0);
  const monthContract = (contractLab.data ?? []).filter((c) => c.payment_date >= monthStart).reduce((s, c) => s + (c.paid_amount ?? 0), 0);
  const monthProfit = monthCustPayments - monthPurchases - monthExpenses - monthSalary - monthContract;

  const pendingCustomerPayments = (customers.data ?? []).reduce((s, c) => s + (c.remaining_balance ?? 0), 0);
  const pendingSupplierPayments = (purchases.data ?? []).reduce((s, p) => s + (p.remaining_amount ?? 0), 0);
  const salaryLabourDue = (await supabase.from('salary_labour').select('remaining_salary')).data?.reduce((s: number, l: any) => s + (l.remaining_salary ?? 0), 0) ?? 0;
  const contractLabourDue = (contractLab.data ?? []).reduce((s, c) => s + (c.remaining ?? 0), 0);

  // Recent transactions
  const recentCash = (cashBook.data ?? []).slice(-10).reverse();

  // Monthly graph data (last 6 months)
  const months: { key: string; sales: number; profit: number; expenses: number }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const mSales = (customers.data ?? []).filter((c) => c.order_date?.startsWith(key)).reduce((s, c) => s + (c.total_bill ?? 0), 0);
    const mPurch = (purchases.data ?? []).filter((p) => p.purchase_date?.startsWith(key)).reduce((s, p) => s + (p.total_cost ?? 0), 0);
    const mExp = (expenses.data ?? []).filter((e) => e.expense_date?.startsWith(key)).reduce((s, e) => s + e.amount, 0);
    const mSal = (salaryPays.data ?? []).filter((p) => p.payment_date?.startsWith(key)).reduce((s, p) => s + p.amount, 0);
    const mCon = (contractLab.data ?? []).filter((c) => c.payment_date?.startsWith(key)).reduce((s, c) => s + (c.paid_amount ?? 0), 0);
    const mPay = (customerPays.data ?? []).filter((p) => p.payment_date?.startsWith(key)).reduce((s, p) => s + p.amount, 0);
    months.push({ key, sales: mSales, expenses: mExp + mPurch + mSal + mCon, profit: mPay - mPurch - mExp - mSal - mCon });
  }

  // Expense pie chart
  const expenseByCategory: Record<string, number> = {};
  (expenses.data ?? []).forEach((e) => {
    expenseByCategory[e.category] = (expenseByCategory[e.category] ?? 0) + e.amount;
  });

  // Top customers
  const topCustomers = (customers.data ?? [])
    .sort((a, b) => (b.total_bill ?? 0) - (a.total_bill ?? 0))
    .slice(0, 5);

  // Top suppliers
  const supplierTotals: Record<string, number> = {};
  (purchases.data ?? []).forEach((p) => {
    const name = p.supplier_name || 'Unknown';
    supplierTotals[name] = (supplierTotals[name] ?? 0) + (p.total_cost ?? 0);
  });
  const topSuppliers = Object.entries(supplierTotals).sort(([, a], [, b]) => b - a).slice(0, 5);

  return {
    today: {
      sales: todaysSales,
      customerPayments: todaysCustPayments,
      purchases: todaysPurchases,
      expenses: todaysExpenses,
      labourCost: todaysSalary + todaysContract,
      cashIn,
      cashOut,
      cashBalance: latestBalance,
    },
    month: {
      sales: monthSales,
      profit: monthProfit,
      pendingCustomerPayments,
      pendingSupplierPayments,
      salaryLabourDue,
      contractLabourDue,
    },
    months,
    expenseByCategory,
    recentTransactions: recentCash,
    topCustomers,
    topSuppliers,
  };
}

// ---- Voice Assistant Queries ----

export async function queryCashBalance(): Promise<string> {
  const { data } = await supabase
    .from('cash_book')
    .select('balance')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  const balance = data?.balance ?? 0;
  return `Your current cash balance is PKR ${balance.toLocaleString('en-PK')}.`;
}

export async function queryCustomerBalance(name: string): Promise<string> {
  const { data: customers } = await supabase
    .from('customers')
    .select('name, total_bill, total_received, remaining_balance, payment_status')
    .ilike('name', `%${name}%`)
    .limit(5);

  if (!customers || customers.length === 0) {
    return `I couldn't find any customer named "${name}".`;
  }

  if (customers.length === 1) {
    const c = customers[0];
    return `${c.name}: Total bill PKR ${(c.total_bill ?? 0).toLocaleString()}, received PKR ${(c.total_received ?? 0).toLocaleString()}, remaining balance PKR ${(c.remaining_balance ?? 0).toLocaleString()} (${c.payment_status}).`;
  }

  const lines = customers.map((c) => `${c.name}: PKR ${(c.remaining_balance ?? 0).toLocaleString()} remaining`);
  return `Found ${customers.length} customers:\n${lines.join('\n')}`;
}

export async function querySupplierBalance(name: string): Promise<string> {
  const result = await fetchSupplierLedger(name);
  if (result.entries.length === 0) {
    return `I couldn't find any supplier named "${name}".`;
  }
  return `Supplier ${name}: Total billed PKR ${result.totalBilled.toLocaleString()}, paid PKR ${result.totalPaid.toLocaleString()}, balance due PKR ${result.balance.toLocaleString()}.`;
}

export async function queryTodaySales(): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: customers } = await supabase
    .from('customers')
    .select('name, total_bill')
    .eq('order_date', today);
  const sales = (customers ?? []).reduce((s, c) => s + (c.total_bill ?? 0), 0);
  const count = customers?.length ?? 0;
  return `Today's sales: PKR ${sales.toLocaleString('en-PK')} from ${count} order${count !== 1 ? 's' : ''}.`;
}

export async function queryMonthProfit(): Promise<string> {
  const monthStart = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`;
  const [custPays, purchases, expenses, salaryPays, contractLab] = await Promise.all([
    supabase.from('customer_payments').select('amount').gte('payment_date', monthStart),
    supabase.from('purchases').select('total_cost').gte('purchase_date', monthStart),
    supabase.from('expenses').select('amount').gte('expense_date', monthStart),
    supabase.from('salary_payments').select('amount').gte('payment_date', monthStart),
    supabase.from('contract_labour').select('paid_amount').gte('payment_date', monthStart),
  ]);

  const income = (custPays.data ?? []).reduce((s: number, p: any) => s + p.amount, 0);
  const purchCost = (purchases.data ?? []).reduce((s: number, p: any) => s + (p.total_cost ?? 0), 0);
  const expTotal = (expenses.data ?? []).reduce((s: number, e: any) => s + e.amount, 0);
  const salTotal = (salaryPays.data ?? []).reduce((s: number, p: any) => s + p.amount, 0);
  const conTotal = (contractLab.data ?? []).reduce((s: number, c: any) => s + (c.paid_amount ?? 0), 0);
  const profit = income - purchCost - expTotal - salTotal - conTotal;

  return `This month: Income PKR ${income.toLocaleString()}, Expenses PKR ${(purchCost + expTotal + salTotal + conTotal).toLocaleString()}, Net profit PKR ${profit.toLocaleString()}.`;
}

export async function queryTodayExpenses(): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: expenses } = await supabase
    .from('expenses')
    .select('amount, category')
    .eq('expense_date', today);
  const total = (expenses ?? []).reduce((s, e) => s + e.amount, 0);
  if (expenses && expenses.length > 0) {
    const breakdown = expenses.map((e) => `${e.category}: PKR ${e.amount.toLocaleString()}`).join(', ');
    return `Today's expenses: PKR ${total.toLocaleString()} (${breakdown}).`;
  }
  return `Today's expenses: PKR 0. No expenses recorded today.`;
}

export async function queryPendingPayments(): Promise<string> {
  const [customers, purchases, salaryLab, contractLab] = await Promise.all([
    supabase.from('customers').select('name, remaining_balance').gt('remaining_balance', 0),
    supabase.from('purchases').select('supplier_name, remaining_amount').gt('remaining_amount', 0),
    supabase.from('salary_labour').select('employee_name, remaining_salary').gt('remaining_salary', 0),
    supabase.from('contract_labour').select('worker_name, remaining').gt('remaining', 0),
  ]);

  const lines: string[] = [];
  const custTotal = (customers.data ?? []).reduce((s: number, c: any) => s + (c.remaining_balance ?? 0), 0);
  const suppTotal = (purchases.data ?? []).reduce((s: number, p: any) => s + (p.remaining_amount ?? 0), 0);
  const salTotal = (salaryLab.data ?? []).reduce((s: number, l: any) => s + (l.remaining_salary ?? 0), 0);
  const conTotal = (contractLab.data ?? []).reduce((s: number, c: any) => s + (c.remaining ?? 0), 0);

  if (custTotal > 0) lines.push(`Customer dues: PKR ${custTotal.toLocaleString()} (${(customers.data ?? []).length} customers)`);
  if (suppTotal > 0) lines.push(`Supplier dues: PKR ${suppTotal.toLocaleString()} (${(purchases.data ?? []).length} purchases)`);
  if (salTotal > 0) lines.push(`Salary labour due: PKR ${salTotal.toLocaleString()}`);
  if (conTotal > 0) lines.push(`Contract labour due: PKR ${conTotal.toLocaleString()}`);

  if (lines.length === 0) return `All clear! No pending payments.`;
  return `Pending payments:\n${lines.join('\n')}`;
}

export async function answerVoiceQuery(intent: ParsedIntent): Promise<string> {
  switch (intent.type) {
    case 'query_cash': return queryCashBalance();
    case 'query_customer_balance': return queryCustomerBalance(intent.customer ?? '');
    case 'query_supplier_balance': return querySupplierBalance(intent.supplier ?? '');
    case 'query_today_sales': return queryTodaySales();
    case 'query_month_profit': return queryMonthProfit();
    case 'query_today_expenses': return queryTodayExpenses();
    case 'query_pending_payments': return queryPendingPayments();
    case 'query_help': return getHelpText();
    default: return "I didn't understand that query.";
  }
}

function getHelpText(): string {
  return `Here's what I can do:

PAYMENTS: "Arsalan has paid 50,000" or "Ali ne 20 hazaar advance diya"
PURCHASES: "Purchased marble worth 500,000 from Ahmad Marble" or "Lahore se granite kharida 2 lakh"
EXPENSES: "I spent 800 on tea" or "Chai pe 200 kharch hue"
LABOUR: "Aamir should receive 1,000" or "Raza ko 5000 salary diya"
CONTRACT: "Side polish 100 sqft, rate 50, Raza"

QUERIES:
"How much cash do we have?"
"Show Arsalan's balance"
"What are today's sales?"
"What is this month's profit?"
"What are today's expenses?"
"What are the pending payments?"

You can also combine actions: "Arsalan paid 50000 and I spent 800 on tea."`;
}

// ---- Global search ----
export async function globalSearch(query: string) {
  if (!query.trim()) return { customers: [], purchases: [], expenses: [], labour: [], suppliers: [] };
  const [cust, purch, exp, sal, con, supp] = await Promise.all([
    supabase.from('customers').select('*').or(`name.ilike.%${query}%,mobile.ilike.%${query}%,invoice_number.ilike.%${query}%`).limit(5),
    supabase.from('purchases').select('*').or(`supplier_name.ilike.%${query}%,material_name.ilike.%${query}%,supplier_city.ilike.%${query}%`).limit(5),
    supabase.from('expenses').select('*').or(`category.ilike.%${query}%,notes.ilike.%${query}%`).limit(5),
    supabase.from('salary_labour').select('*').ilike('employee_name', `%${query}%`).limit(5),
    supabase.from('contract_labour').select('*').or(`worker_name.ilike.%${query}%,work_type.ilike.%${query}%`).limit(5),
    supabase.from('suppliers').select('*').or(`name.ilike.%${query}%,city.ilike.%${query}%`).limit(5),
  ]);
  return {
    customers: cust.data ?? [],
    purchases: purch.data ?? [],
    expenses: exp.data ?? [],
    salaryLabour: sal.data ?? [],
    contractLabour: con.data ?? [],
    suppliers: supp.data ?? [],
  };
}

// ---- Voice Assistant: Entity Resolution ----

export interface ResolvedEntity {
  found: boolean;
  id?: string;
  name: string;
  isNew: boolean;
  matches?: { id: string; name: string; extra?: string }[];
}

export async function resolveCustomer(name: string): Promise<ResolvedEntity> {
  const { data } = await supabase
    .from('customers')
    .select('id, name, mobile, remaining_balance')
    .ilike('name', `%${name}%`)
    .limit(5);
  if (data && data.length === 1) {
    return { found: true, id: data[0].id, name: data[0].name, isNew: false };
  }
  if (data && data.length > 1) {
    return {
      found: true, name, isNew: false,
      matches: data.map((c) => ({ id: c.id, name: c.name, extra: c.mobile || undefined })),
    };
  }
  return { found: false, name, isNew: true };
}

export async function resolveSupplier(name: string): Promise<ResolvedEntity> {
  const { data } = await supabase
    .from('suppliers')
    .select('id, name, city, mobile')
    .ilike('name', `%${name}%`)
    .limit(5);
  if (data && data.length === 1) {
    return { found: true, id: data[0].id, name: data[0].name, isNew: false };
  }
  if (data && data.length > 1) {
    return {
      found: true, name, isNew: false,
      matches: data.map((s) => ({ id: s.id, name: s.name, extra: s.city || undefined })),
    };
  }
  // Also check purchases table for supplier names that haven't been saved to suppliers table
  const { data: purchSuppliers } = await supabase
    .from('purchases')
    .select('supplier_name')
    .ilike('supplier_name', `%${name}%`)
    .limit(1);
  if (purchSuppliers && purchSuppliers.length > 0) {
    return { found: true, name: purchSuppliers[0].supplier_name, isNew: false };
  }
  return { found: false, name, isNew: true };
}

export async function resolveWorker(name: string): Promise<ResolvedEntity> {
  const { data } = await supabase
    .from('salary_labour')
    .select('id, employee_name, monthly_salary')
    .ilike('employee_name', `%${name}%`)
    .limit(5);
  if (data && data.length === 1) {
    return { found: true, id: data[0].id, name: data[0].employee_name, isNew: false };
  }
  if (data && data.length > 1) {
    return {
      found: true, name, isNew: false,
      matches: data.map((w) => ({ id: w.id, name: w.employee_name, extra: `PKR ${w.monthly_salary ?? 0}/mo` })),
    };
  }
  return { found: false, name, isNew: true };
}

// ---- Voice Assistant: Duplicate Detection ----

export async function checkDuplicatePayment(
  type: 'customer' | 'supplier' | 'salary',
  entityId: string,
  amount: number,
  date: string,
): Promise<boolean> {
  const table = type === 'customer' ? 'customer_payments' : type === 'supplier' ? 'purchase_payments' : 'salary_payments';
  const col = type === 'customer' ? 'customer_id' : type === 'supplier' ? 'purchase_id' : 'salary_labour_id';
  const { data } = await supabase
    .from(table)
    .select('id')
    .eq(col, entityId)
    .eq('amount', amount)
    .gte('payment_date', date)
    .lte('payment_date', date + '\x7f')
    .limit(1);
  return (data?.length ?? 0) > 0;
}

export async function checkDuplicateExpense(amount: number, category: string, date: string): Promise<boolean> {
  const { data } = await supabase
    .from('expenses')
    .select('id')
    .eq('amount', amount)
    .eq('category', category)
    .gte('expense_date', date)
    .lte('expense_date', date + '\x7f')
    .limit(1);
  return (data?.length ?? 0) > 0;
}

export async function checkDuplicatePurchase(amount: number, supplierName: string, date: string): Promise<boolean> {
  const { data } = await supabase
    .from('purchases')
    .select('id')
    .eq('purchase_amount', amount)
    .ilike('supplier_name', `%${supplierName}%`)
    .gte('purchase_date', date)
    .lte('purchase_date', date + '\x7f')
    .limit(1);
  return (data?.length ?? 0) > 0;
}
