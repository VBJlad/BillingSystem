import { computeDueDate } from '../utils/formatters';

// Billing & Payment Logs domain operations (mock-backed, ready for Supabase RPC / transactions)

export function getBillPaidAmount(bill) {
  if (!bill) return 0;
  if (bill.amount_paid !== undefined && bill.amount_paid !== null) {
    return Number(bill.amount_paid);
  }
  return bill.payment_status === 'Paid' ? Number(bill.amount_due || 0) : 0;
}

export function getBillRemainingBalance(bill) {
  if (!bill) return 0;
  return Math.max(0, Number(bill.amount_due || 0) - getBillPaidAmount(bill));
}

export function getPriorOutstandingForBill(bill, allBills) {
  if (!bill || !Array.isArray(allBills)) return { total: 0, breakdown: [] };
  const breakdown = [];
  let total = 0;

  for (const other of allBills) {
    if (other.customer_id !== bill.customer_id) continue;
    if (other.billing_month >= bill.billing_month) continue;
    const remaining = getBillRemainingBalance(other);
    if (remaining > 0) {
      total += remaining;
      breakdown.push({
        bill_id: other.bill_id,
        billing_month: other.billing_month,
        remaining,
      });
    }
  }

  breakdown.sort((a, b) => a.billing_month.localeCompare(b.billing_month));
  return { total, breakdown };
}

export function createMonthlyBillRecord(customer, billingMonthStr, existingBills) {
  const duplicate = existingBills.some(
    (b) => b.customer_id === customer.customer_id && b.billing_month === billingMonthStr
  );
  if (duplicate) return null;

  const ym = billingMonthStr.slice(0, 7).replace('-', '');
  const custSuffix = customer.customer_id.replace('CUST-', '');
  const now = new Date().toISOString();

  return {
    bill_id: `BILL-${ym}-${custSuffix}`,
    customer_id: customer.customer_id,
    billing_month: billingMonthStr,
    amount_due: Number(customer.monthly_rate), // Independent of future plan price edits
    amount_paid: 0,
    due_date: computeDueDate(billingMonthStr, customer.billing_day),
    payment_status: 'Unpaid',
    payment_method: null,
    date_paid: null,
    remarks: '',
    created_at: now,
    updated_at: now,
  };
}

export function previewMonthlyBillGeneration(customers, existingBills, billingMonthStr) {
  const activeCustomers = customers.filter((c) => c.account_status === 'Active');
  const [billYear, billMonth] = billingMonthStr.split('-').map(Number);
  const billEndOfMonth = new Date(billYear, billMonth, 0).toISOString().slice(0, 10);

  const eligible = [];
  const skippedDuplicate = [];
  const skippedNotInstalled = [];

  for (const customer of activeCustomers) {
    const exists = existingBills.some(
      (b) => b.customer_id === customer.customer_id && b.billing_month === billingMonthStr
    );
    if (exists) {
      skippedDuplicate.push(customer);
      continue;
    }
    if (customer.installation_date && customer.installation_date > billEndOfMonth) {
      skippedNotInstalled.push(customer);
      continue;
    }
    eligible.push(customer);
  }

  return { eligible, skippedDuplicate, skippedNotInstalled };
}

export function createPaymentLogRecord(
  logs,
  { bill_id, admin_id, previous_status, new_status, amount_paid = 0, payment_method = null, remarks }
) {
  const maxNum = logs.reduce((acc, l) => {
    const match = l.log_id.match(/LOG-(\d+)/);
    return match ? Math.max(acc, Number(match[1])) : acc;
  }, 0);

  return {
    log_id: `LOG-${String(maxNum + 1).padStart(3, '0')}`,
    bill_id,
    admin_id,
    previous_status,
    new_status,
    amount_paid: Number(amount_paid || 0),
    payment_method: payment_method || null,
    changed_at: new Date().toISOString(),
    remarks: (remarks || '').trim(),
  };
}
