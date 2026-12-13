import React from 'react';
import { Calendar, CheckCircle2, RotateCcw, Clock, AlertCircle, MessageSquareText, Edit3 } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import { getBillPaidAmount, getBillRemainingBalance } from '../../services/billingService';
import {
  formatBillingMonth,
  formatCurrencyShort,
  formatDateLong,
  isBillOverdue,
} from '../../utils/formatters';

export default function BillingCard({
  bill,
  priorOutstanding = { total: 0, breakdown: [] },
  currencySymbol = '₱',
  onAction,
  onEditRemarks,
}) {
  const isPaid = bill.payment_status === 'Paid';
  const isPartial = bill.payment_status === 'Partial';
  const overdue = isBillOverdue(bill);
  const amountPaid = getBillPaidAmount(bill);
  const remaining = getBillRemainingBalance(bill);
  const hasPrior = priorOutstanding.total > 0;

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:shadow-md ${
        hasPrior || isPartial
          ? 'border-orange-200 ring-1 ring-orange-100'
          : overdue
          ? 'border-rose-200 ring-1 ring-rose-100'
          : isPaid
          ? 'border-emerald-200/80'
          : 'border-slate-200'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="text-base font-bold text-slate-900">
              {formatBillingMonth(bill.billing_month)}
            </h4>
            <p className="font-mono text-[11px] text-slate-400">{bill.bill_id}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {overdue && <StatusBadge status="Overdue" size="xs" />}
            <StatusBadge status={bill.payment_status} size="xs" />
          </div>
        </div>

        {/* Highlighted Prior Balance Carry-Over */}
        {hasPrior && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                + {formatCurrencyShort(priorOutstanding.total, currencySymbol)} Prior Balance
              </p>
              <p className="text-[11px] text-amber-800">
                From{' '}
                {priorOutstanding.breakdown
                  .map((b) => formatBillingMonth(b.billing_month))
                  .join(', ')}
              </p>
            </div>
          </div>
        )}

        <div className="mt-3.5 space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Amount Due</span>
            <span className="tabular-nums text-base font-bold text-slate-900">
              {formatCurrencyShort(bill.amount_due, currencySymbol)}
            </span>
          </div>

          {(isPartial || isPaid) && (
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Amount Paid</span>
              <span className="tabular-nums font-semibold text-emerald-700">
                {formatCurrencyShort(amountPaid, currencySymbol)}
              </span>
            </div>
          )}

          {isPartial && (
            <div className="flex items-center justify-between">
              <span className="font-medium text-orange-700">Remaining Balance</span>
              <span className="tabular-nums font-bold text-orange-700">
                {formatCurrencyShort(remaining, currencySymbol)}
              </span>
            </div>
          )}

          {bill.payment_method && (
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Method</span>
              <StatusBadge status={bill.payment_method} size="xs" />
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 text-slate-500">
              <Calendar className="h-3.5 w-3.5" /> Due Date
            </span>
            <span className={`font-medium ${overdue ? 'text-rose-600' : 'text-slate-800'}`}>
              {formatDateLong(bill.due_date)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 text-slate-500">
              <Clock className="h-3.5 w-3.5" /> Date Paid
            </span>
            <span
              className={`font-medium ${
                isPaid || isPartial ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              {(isPaid || isPartial) && bill.date_paid
                ? formatDateLong(bill.date_paid)
                : 'Not yet paid'}
            </span>
          </div>
        </div>

        {/* Bill Remarks */}
        {(bill.remarks || onEditRemarks) && (
          <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs">
            <div className="flex items-start gap-1.5 min-w-0">
              <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <p className="text-slate-600 break-words">
                {bill.remarks || <span className="italic text-slate-400">No remarks</span>}
              </p>
            </div>
            {onEditRemarks && (
              <button
                type="button"
                onClick={() => onEditRemarks(bill)}
                title="Edit bill remarks"
                className="shrink-0 rounded p-1 text-slate-400 hover:bg-white hover:text-blue-700"
              >
                <Edit3 className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-2 pt-1">
        {!isPaid && (
          <button
            type="button"
            onClick={() => onAction(bill, 'Paid')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white shadow-xs transition ${
              isPartial
                ? 'bg-orange-600 hover:bg-orange-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isPartial ? 'Pay Balance' : 'Record Payment'}
          </button>
        )}
        {(isPaid || isPartial) && (
          <button
            type="button"
            onClick={() => onAction(bill, 'Unpaid')}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Revert Unpaid
          </button>
        )}
      </div>
    </div>
  );
}
