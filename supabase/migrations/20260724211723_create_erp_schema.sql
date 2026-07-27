/*
# MOM Modern Interior ERP - Core Schema

## Overview
Creates the full database schema for a marble & granite ERP focused on
order-based workflows. Owner receives customer orders, then purchases material
from suppliers. Tracks customers, purchases, expenses, labour (salary + contract),
cash book, and computes profit & loss.

## Tables
1. profiles — extends auth.users with role (admin/staff), full name, permissions
2. customers — customer + order info, billing, payment status
3. customer_payments — payment history per customer
4. suppliers — supplier directory (city-based)
5. purchases — material purchases (NOT permanently linked to a customer)
6. purchase_payments — payment history per purchase
7. expense_categories — custom + default expense categories
8. expenses — daily expense entries
9. salary_labour — monthly salaried workers with weekly payments
10. salary_payments — weekly payment history per salary worker
11. contract_labour — piece-rate workers by work type
12. contract_payments — payment history per contract worker (kept as payments on contract_labour row)
13. cash_book — automatic ledger of every cash in/out with running balance
14. settings — business profile (name, logo, currency, language)

## Security
- RLS enabled on every table.
- Owner-scoped CRUD: each authenticated user accesses only their tenant's rows.
- All owner columns default to auth.uid().
*/

-- PROFILES
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('admin','staff')),
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT TO authenticated USING (auth.uid() = id);
DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- CUSTOMERS
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  mobile text DEFAULT '',
  whatsapp text DEFAULT '',
  address text DEFAULT '',
  project_address text DEFAULT '',
  invoice_number text DEFAULT '',
  order_date date DEFAULT now(),
  order_details text DEFAULT '',
  material_required text DEFAULT '',
  total_bill numeric(14,2) DEFAULT 0,
  advance_received numeric(14,2) DEFAULT 0,
  additional_payments numeric(14,2) DEFAULT 0,
  total_received numeric(14,2) DEFAULT 0,
  remaining_balance numeric(14,2) DEFAULT 0,
  payment_status text DEFAULT 'pending' CHECK (payment_status IN ('paid','partial','pending')),
  order_status text DEFAULT 'pending' CHECK (order_status IN ('completed','pending')),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_customers" ON customers;
CREATE POLICY "select_own_customers" ON customers FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_customers" ON customers;
CREATE POLICY "insert_own_customers" ON customers FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_customers" ON customers;
CREATE POLICY "update_own_customers" ON customers FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_customers" ON customers;
CREATE POLICY "delete_own_customers" ON customers FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_customers_user ON customers(user_id);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
CREATE INDEX IF NOT EXISTS idx_customers_invoice ON customers(invoice_number);

-- CUSTOMER PAYMENTS
CREATE TABLE IF NOT EXISTS customer_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL,
  payment_date date DEFAULT now(),
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE customer_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_customer_payments" ON customer_payments;
CREATE POLICY "select_own_customer_payments" ON customer_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_customer_payments" ON customer_payments;
CREATE POLICY "insert_own_customer_payments" ON customer_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_customer_payments" ON customer_payments;
CREATE POLICY "update_own_customer_payments" ON customer_payments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_customer_payments" ON customer_payments;
CREATE POLICY "delete_own_customer_payments" ON customer_payments FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_cp_user ON customer_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_cp_customer ON customer_payments(customer_id);

-- SUPPLIERS
CREATE TABLE IF NOT EXISTS suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  mobile text DEFAULT '',
  city text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_suppliers" ON suppliers;
CREATE POLICY "select_own_suppliers" ON suppliers FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_suppliers" ON suppliers;
CREATE POLICY "insert_own_suppliers" ON suppliers FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_suppliers" ON suppliers;
CREATE POLICY "update_own_suppliers" ON suppliers FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_suppliers" ON suppliers;
CREATE POLICY "delete_own_suppliers" ON suppliers FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_user ON suppliers(user_id);

-- PURCHASES
CREATE TABLE IF NOT EXISTS purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES suppliers(id) ON DELETE SET NULL,
  purchase_date date DEFAULT now(),
  supplier_name text DEFAULT '',
  supplier_mobile text DEFAULT '',
  supplier_city text DEFAULT '',
  material_name text NOT NULL DEFAULT '',
  quantity numeric(14,2) DEFAULT 0,
  unit text DEFAULT '',
  purchase_amount numeric(14,2) DEFAULT 0,
  transport_cost numeric(14,2) DEFAULT 0,
  other_charges numeric(14,2) DEFAULT 0,
  total_cost numeric(14,2) DEFAULT 0,
  paid_amount numeric(14,2) DEFAULT 0,
  remaining_amount numeric(14,2) DEFAULT 0,
  payment_status text DEFAULT 'pending' CHECK (payment_status IN ('paid','partial','pending')),
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_purchases" ON purchases;
CREATE POLICY "select_own_purchases" ON purchases FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_purchases" ON purchases;
CREATE POLICY "insert_own_purchases" ON purchases FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_purchases" ON purchases;
CREATE POLICY "update_own_purchases" ON purchases FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_purchases" ON purchases;
CREATE POLICY "delete_own_purchases" ON purchases FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_purchases_user ON purchases(user_id);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier ON purchases(supplier_id);

-- PURCHASE PAYMENTS
CREATE TABLE IF NOT EXISTS purchase_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  purchase_id uuid NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL,
  payment_date date DEFAULT now(),
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE purchase_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_purchase_payments" ON purchase_payments;
CREATE POLICY "select_own_purchase_payments" ON purchase_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_purchase_payments" ON purchase_payments;
CREATE POLICY "insert_own_purchase_payments" ON purchase_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_purchase_payments" ON purchase_payments;
CREATE POLICY "update_own_purchase_payments" ON purchase_payments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_purchase_payments" ON purchase_payments;
CREATE POLICY "delete_own_purchase_payments" ON purchase_payments FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_pp_user ON purchase_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_pp_purchase ON purchase_payments(purchase_id);

-- EXPENSE CATEGORIES
CREATE TABLE IF NOT EXISTS expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_expense_categories" ON expense_categories;
CREATE POLICY "select_own_expense_categories" ON expense_categories FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_expense_categories" ON expense_categories;
CREATE POLICY "insert_own_expense_categories" ON expense_categories FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_expense_categories" ON expense_categories;
CREATE POLICY "update_own_expense_categories" ON expense_categories FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_expense_categories" ON expense_categories;
CREATE POLICY "delete_own_expense_categories" ON expense_categories FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_ec_user ON expense_categories(user_id);

-- EXPENSES
CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'miscellaneous',
  amount numeric(14,2) NOT NULL,
  expense_date date DEFAULT now(),
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_expenses" ON expenses;
CREATE POLICY "select_own_expenses" ON expenses FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_expenses" ON expenses;
CREATE POLICY "insert_own_expenses" ON expenses FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_expenses" ON expenses;
CREATE POLICY "update_own_expenses" ON expenses FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_expenses" ON expenses;
CREATE POLICY "delete_own_expenses" ON expenses FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_exp_user ON expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_exp_date ON expenses(expense_date);

-- SALARY LABOUR
CREATE TABLE IF NOT EXISTS salary_labour (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_name text NOT NULL,
  monthly_salary numeric(14,2) DEFAULT 0,
  total_paid numeric(14,2) DEFAULT 0,
  remaining_salary numeric(14,2) DEFAULT 0,
  advance_salary numeric(14,2) DEFAULT 0,
  remarks text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE salary_labour ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_salary_labour" ON salary_labour;
CREATE POLICY "select_own_salary_labour" ON salary_labour FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_salary_labour" ON salary_labour;
CREATE POLICY "insert_own_salary_labour" ON salary_labour FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_salary_labour" ON salary_labour;
CREATE POLICY "update_own_salary_labour" ON salary_labour FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_salary_labour" ON salary_labour;
CREATE POLICY "delete_own_salary_labour" ON salary_labour FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_sl_user ON salary_labour(user_id);

-- SALARY PAYMENTS
CREATE TABLE IF NOT EXISTS salary_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  salary_labour_id uuid NOT NULL REFERENCES salary_labour(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL,
  payment_date date DEFAULT now(),
  is_advance boolean DEFAULT false,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE salary_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_salary_payments" ON salary_payments;
CREATE POLICY "select_own_salary_payments" ON salary_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_salary_payments" ON salary_payments;
CREATE POLICY "insert_own_salary_payments" ON salary_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_salary_payments" ON salary_payments;
CREATE POLICY "update_own_salary_payments" ON salary_payments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_salary_payments" ON salary_payments;
CREATE POLICY "delete_own_salary_payments" ON salary_payments FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_sp_user ON salary_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_sp_labour ON salary_payments(salary_labour_id);

-- CONTRACT LABOUR
CREATE TABLE IF NOT EXISTS contract_labour (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  worker_name text NOT NULL,
  work_type text NOT NULL DEFAULT '',
  quantity numeric(14,2) DEFAULT 0,
  unit text DEFAULT '',
  rate numeric(14,2) DEFAULT 0,
  total_amount numeric(14,2) DEFAULT 0,
  paid_amount numeric(14,2) DEFAULT 0,
  remaining numeric(14,2) DEFAULT 0,
  payment_date date DEFAULT now(),
  remarks text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE contract_labour ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_contract_labour" ON contract_labour;
CREATE POLICY "select_own_contract_labour" ON contract_labour FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_contract_labour" ON contract_labour;
CREATE POLICY "insert_own_contract_labour" ON contract_labour FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_contract_labour" ON contract_labour;
CREATE POLICY "update_own_contract_labour" ON contract_labour FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_contract_labour" ON contract_labour;
CREATE POLICY "delete_own_contract_labour" ON contract_labour FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_cl_user ON contract_labour(user_id);

-- CASH BOOK
CREATE TABLE IF NOT EXISTS cash_book (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date date DEFAULT now(),
  cash_in numeric(14,2) DEFAULT 0,
  cash_out numeric(14,2) DEFAULT 0,
  balance numeric(14,2) DEFAULT 0,
  source text DEFAULT '',
  reference_id uuid,
  remarks text DEFAULT '',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE cash_book ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_cash_book" ON cash_book;
CREATE POLICY "select_own_cash_book" ON cash_book FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_cash_book" ON cash_book;
CREATE POLICY "insert_own_cash_book" ON cash_book FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_cash_book" ON cash_book;
CREATE POLICY "update_own_cash_book" ON cash_book FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_cash_book" ON cash_book;
CREATE POLICY "delete_own_cash_book" ON cash_book FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_cb_user ON cash_book(user_id);
CREATE INDEX IF NOT EXISTS idx_cb_date ON cash_book(entry_date);

-- SETTINGS (single row per user)
CREATE TABLE IF NOT EXISTS settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name text DEFAULT 'MOM Modern Interior',
  logo_url text DEFAULT '',
  currency text DEFAULT 'PKR',
  language text DEFAULT 'en',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_own_settings" ON settings;
CREATE POLICY "select_own_settings" ON settings FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_settings" ON settings;
CREATE POLICY "insert_own_settings" ON settings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_settings" ON settings;
CREATE POLICY "update_own_settings" ON settings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_settings" ON settings;
CREATE POLICY "delete_own_settings" ON settings FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_settings_user ON settings(user_id);
