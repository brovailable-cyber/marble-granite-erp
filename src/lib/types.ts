export type Role = 'admin' | 'staff';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  permissions: Record<string, boolean>;
  created_at: string;
}

export interface Customer {
  id: string;
  user_id: string;
  name: string;
  mobile: string;
  whatsapp: string;
  address: string;
  project_address: string;
  invoice_number: string;
  order_date: string;
  order_details: string;
  material_required: string;
  total_bill: number;
  advance_received: number;
  additional_payments: number;
  total_received: number;
  remaining_balance: number;
  payment_status: 'paid' | 'partial' | 'pending';
  order_status: 'completed' | 'pending';
  created_at: string;
}

export interface CustomerPayment {
  id: string;
  user_id: string;
  customer_id: string;
  amount: number;
  payment_date: string;
  notes: string;
  created_at: string;
}

export interface Supplier {
  id: string;
  user_id: string;
  name: string;
  mobile: string;
  city: string;
  created_at: string;
}

export interface Purchase {
  id: string;
  user_id: string;
  supplier_id: string | null;
  purchase_date: string;
  supplier_name: string;
  supplier_mobile: string;
  supplier_city: string;
  material_name: string;
  quantity: number;
  unit: string;
  purchase_amount: number;
  transport_cost: number;
  other_charges: number;
  total_cost: number;
  paid_amount: number;
  remaining_amount: number;
  payment_status: 'paid' | 'partial' | 'pending';
  notes: string;
  created_at: string;
}

export interface PurchasePayment {
  id: string;
  user_id: string;
  purchase_id: string;
  amount: number;
  payment_date: string;
  notes: string;
  created_at: string;
}

export interface ExpenseCategory {
  id: string;
  user_id: string;
  name: string;
  is_default: boolean;
  created_at: string;
}

export interface Expense {
  id: string;
  user_id: string;
  category: string;
  amount: number;
  expense_date: string;
  notes: string;
  created_at: string;
}

export interface SalaryLabour {
  id: string;
  user_id: string;
  employee_name: string;
  monthly_salary: number;
  total_paid: number;
  remaining_salary: number;
  advance_salary: number;
  remarks: string;
  created_at: string;
}

export interface SalaryPayment {
  id: string;
  user_id: string;
  salary_labour_id: string;
  amount: number;
  payment_date: string;
  is_advance: boolean;
  notes: string;
  created_at: string;
}

export interface ContractLabour {
  id: string;
  user_id: string;
  worker_name: string;
  work_type: string;
  quantity: number;
  unit: string;
  rate: number;
  total_amount: number;
  paid_amount: number;
  remaining: number;
  payment_date: string;
  remarks: string;
  created_at: string;
}

export interface CashBookEntry {
  id: string;
  user_id: string;
  entry_date: string;
  cash_in: number;
  cash_out: number;
  balance: number;
  source: string;
  reference_id: string | null;
  remarks: string;
  created_at: string;
}

export interface Settings {
  id: string;
  user_id: string;
  business_name: string;
  logo_url: string;
  currency: string;
  language: string;
  created_at: string;
}

export const DEFAULT_EXPENSE_CATEGORIES = [
  'tea', 'water', 'customer refreshments', 'fuel', 'office expense',
  'shop rent', 'electricity bill', 'home expense', 'miscellaneous',
];

export const CITIES = [
  'Lahore', 'Karachi', 'Faisalabad', 'Islamabad', 'Rawalpindi', 'Multan', 'Other',
];

export const WORK_TYPES = [
  'side polish', 'gola', 'lattar', 'cutting', 'grinding', 'fitting', 'other',
];
