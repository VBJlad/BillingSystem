import React, { useState, useEffect } from 'react';
import { CheckCircle2, RotateCcw, Banknote, Smartphone, AlertCircle } from 'lucide-react';
import Modal from '../common/Modal';
import { getBillPaidAmount, getBillRemainingBalance } from '../../services/billingService';
import {
  formatBillingMonth,
  formatCurrency,
  formatDateLong,
  getTodayISO,
} from '../../utils/formatters';

export default function PaymentDialog({
  open,
  onClose,
  bill,
  customerName,
  priorOutstanding = { total: 0, breakdown: [] },
  targetStatus, // 'Paid' | 'Unpaid'
  currencySymbol = '₱',
  onConfirm,
}) {
  const [datePaid, setDatePaid] = useState(getTodayISO());
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  const amountDue = Number(bill?.amount_due || 0);
  const alreadyPaid = getBillPaidAmount(bill);
  const remaining = getBillRemainingBalance(bill);

  useEffect(() => {
    if (open && bill) {
      setError('');
      setDatePaid(getTodayISO());
      setPaymentAmount(String(remaining > 0 ? remaining : amountDue));
      setPaymentMethod(bill.payment_method || 'Cash');
      setRemarks(bill.remarks || '');
    }
  }, [open, bill, targetStatus, remaining, amountDue]);

  if (!bill) return null;
  const isMarkingPaid = targetStatus !== 'Unpaid';

  const enteredAmount = Number(paymentAmount || 0);
  const projectedTotalPaid = Math.min(amountDue, alreadyPaid + Math.max(0, enteredAmount));
  const projectedRemaining = Math.max(0, amountDue - projectedTotalPaid);
  const projectedStatus =
    projectedRemaining <= 0.001 ? 'Paid' : projectedTotalPaid > 0 ? 'Partial' : 'Unpaid';

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (isMarkingPaid) {
      if (!enteredAmount || enteredAmount <= 0) {
        return setError('Please enter a valid payment amount greater than zero.');
      }
      if (enteredAmount > remaining + 0.01) {
        return setError(
          `Payment amount cannot exceed this bill's remaining balance of ${formatCurrency(
            remaining,
            currencySymbol
          )}.`
        );
      }
    }

    onConfirm({
      billId: bill.bill_id,
      newStatus: isMarkingPaid ? projectedStatus : 'Unpaid',
      paymentAmount: isMarkingPaid ? enteredAmount : 0,
      paymentMethod: isMarkingPaid ? paymentMethod : null,
      datePaid: isMarkingPaid ? datePaid : null,
      remarks,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isMarkingPaid ? 'Record Payment' : 'Revert Payment Status'}
      subtitle={
        isMarkingPaid
          ? 'Enter full or staggered/partial payment details and payment method.'
          : "Are you sure you want to revert this bill's status to unpaid?"
      }
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {/* Bill Summary */}
        <div
          className={`rounded-xl border p-4 text-xs ${
            isMarkingPaid
              ? 'border-emerald-200/90 bg-emerald-50/40'
              : 'border-amber-200/90 bg-amber-50/60'
          }`}
        >
          <dl className="space-y-1.5">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Customer Name</dt>
              <dd className="font-semibold text-slate-900">{customerName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Billing Month</dt>
              <dd className="font-semibold text-slate-900">
                {formatBillingMonth(bill.billing_month)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Monthly Bill Amount</dt>
              <dd className="tabular-nums font-semibold text-slate-900">
                {formatCurrency(amountDue, currencySymbol)}
              </dd>
            </div>
            {alreadyPaid > 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Already Paid</dt>
                <dd className="tabular-nums font-semibold text-emerald-700">
                  {formatCurrency(alreadyPaid, currencySymbol)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2 border-t border-slate-200/70 pt-1.5">
              <dt className="font-semibold text-slate-700">Remaining on This Bill</dt>
              <dd className="tabular-nums font-bold text-slate-900">
                {formatCurrency(remaining, currencySymbol)}
              </dd>
            </div>
            {!isMarkingPaid && bill.date_paid && (
              <div className="flex justify-between gap-2 pt-1">
                <dt className="text-amber-800">Last Payment Date</dt>
                <dd className="font-medium text-amber-900">{formatDateLong(bill.date_paid)}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* Prior Outstanding Balance Notice */}
        {isMarkingPaid && priorOutstanding.total > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                Prior Unpaid Balance: {formatCurrency(priorOutstanding.total, currencySymbol)}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-800">
                From{' '}
                {priorOutstanding.breakdown
                  .map((b) => formatBillingMonth(b.billing_month))
                  .join(', ')}
                . Settle earlier bills individually if paying prior months.
              </p>
            </div>
          </div>
        )}

        {isMarkingPaid ? (
          <>
            {/* Payment Method Toggle */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Payment Method <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'Cash', label: 'Cash', icon: Banknote },
                  { id: 'Online Payment', label: 'Online Payment', icon: Smartphone },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600/20'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Amount + Date */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">
                    Payment Amount ({currencySymbol}) <span className="text-rose-500">*</span>
                  </label>
                </div>
                <input
                  type="number"
                  min="0.01"
                  max={remaining}
                  step="0.01"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Payment Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={datePaid}
                  onChange={(e) => setDatePaid(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            {/* Staggered Preview Banner */}
            {enteredAmount > 0 && enteredAmount <= remaining + 0.01 && (
              <div
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                  projectedStatus === 'Paid'
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                    : 'border-orange-200 bg-orange-50/70 text-orange-800'
                }`}
              >
                <span>
                  Resulting Status: <strong>{projectedStatus}</strong>
                </span>
                <span className="tabular-nums font-semibold">
                  {projectedRemaining > 0
                    ? `Balance left: ${formatCurrency(projectedRemaining, currencySymbol)}`
                    : 'Fully settled'}
                </span>
              </div>
            )}
          </>
        ) : (
          <p className="rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
            Reverting this bill resets paid amount to {formatCurrency(0, currencySymbol)} and clears
            the payment date and method, while preserving the previous transaction inside Payment
            History.
          </p>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Bill Remarks (Optional)
          </label>
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder={
              isMarkingPaid
                ? 'e.g., Staggered ₱1,000 cash; GCash Ref #1234'
                : 'e.g., Reverted due to unverified bank transfer'
            }
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-xs transition ${
              !isMarkingPaid
                ? 'bg-amber-600 hover:bg-amber-700'
                : projectedStatus === 'Partial'
                ? 'bg-orange-600 hover:bg-orange-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {!isMarkingPaid ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                Confirm Revert
              </>
            ) : projectedStatus === 'Partial' ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Save Partial Payment
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirm Payment
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
