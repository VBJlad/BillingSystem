import React, { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  PlusCircle,
  CheckCircle2,
  RotateCcw,
  Calendar,
  AlertCircle,
  Wallet,
  Receipt,
  Clock,
  Sparkles,
  Edit3,
  MessageSquareText,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import SearchBar from '../components/common/SearchBar';
import StatusBadge from '../components/common/StatusBadge';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PaymentDialog from '../components/billing/PaymentDialog';
import {
  previewMonthlyBillGeneration,
  getBillPaidAmount,
  getBillRemainingBalance,
  getPriorOutstandingForBill,
} from '../services/billingService';
import {
  MONTH_NAMES,
  getBillingMonthKey,
  formatBillingMonth,
  formatCurrency,
  formatCurrencyShort,
  formatDate,
  formatDateTime,
  isBillOverdue,
} from '../utils/formatters';

export default function Billing() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    bills,
    customers,
    locations,
    paymentLogs,
    settings,
    generateMonthlyBills,
    updateBillPaymentStatus,
    updateBillRemarks,
  } = useApp();

  const initialTab = searchParams.get('tab') || 'all';
  const [activeTab, setActiveTab] = useState(initialTab); // all | paid | partial | unpaid | overdue | history
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(10); // Nov 2026
  const [selectedYear, setSelectedYear] = useState(2026);
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [locationFilter, setLocationFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [genOpen, setGenOpen] = useState(false);
  const [genMonthIdx, setGenMonthIdx] = useState(11); // December 2026
  const [genYear, setGenYear] = useState(2026);

  const [paymentModal, setPaymentModal] = useState({
    open: false,
    bill: null,
    customerName: '',
    priorOutstanding: { total: 0, breakdown: [] },
    targetStatus: 'Paid',
  });

  const [remarksModal, setRemarksModal] = useState({
    open: false,
    bill: null,
    customerName: '',
    value: '',
  });

  const sym = settings.currency_symbol;
  const selectedMonthKey = getBillingMonthKey(selectedYear, selectedMonthIdx);
  const genMonthKey = getBillingMonthKey(genYear, genMonthIdx);

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.customer_id, c])),
    [customers]
  );
  const locationMap = useMemo(
    () => new Map(locations.map((l) => [l.location_id, l])),
    [locations]
  );

  const enrichedBills = useMemo(() => {
    return bills
      .map((bill) => {
        const customer = customerMap.get(bill.customer_id);
        const location = customer ? locationMap.get(customer.location_id) : null;
        const amountPaid = getBillPaidAmount(bill);
        const remaining = getBillRemainingBalance(bill);
        const priorOutstanding = getPriorOutstandingForBill(bill, bills);
        return {
          ...bill,
          customerName: customer?.full_name || 'Unknown Customer',
          locationId: customer?.location_id || '',
          locationName: location?.location_name || 'Unassigned',
          amountPaid,
          remaining,
          priorOutstanding,
          overdue: bill.payment_status !== 'Paid' && isBillOverdue(bill),
        };
      })
      .sort((a, b) => {
        const monthCmp = b.billing_month.localeCompare(a.billing_month);
        if (monthCmp !== 0) return monthCmp;
        return a.customerName.localeCompare(b.customerName);
      });
  }, [bills, customerMap, locationMap]);

  const periodScopedBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedBills.filter((b) => {
      if (!showAllMonths && b.billing_month !== selectedMonthKey) return false;
      if (locationFilter !== 'All' && b.locationId !== locationFilter) return false;
      if (statusFilter === 'Paid' && b.payment_status !== 'Paid') return false;
      if (statusFilter === 'Partial' && b.payment_status !== 'Partial') return false;
      if (statusFilter === 'Unpaid' && b.payment_status !== 'Unpaid') return false;
      if (statusFilter === 'Overdue' && !b.overdue) return false;
      if (methodFilter !== 'All' && (b.payment_method || '') !== methodFilter) return false;
      if (q) {
        const match =
          b.customerName.toLowerCase().includes(q) ||
          b.customer_id.toLowerCase().includes(q) ||
          b.bill_id.toLowerCase().includes(q) ||
          (b.remarks || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [enrichedBills, showAllMonths, selectedMonthKey, locationFilter, statusFilter, methodFilter, search]);

  const tabBills = useMemo(() => {
    if (activeTab === 'paid') return periodScopedBills.filter((b) => b.payment_status === 'Paid');
    if (activeTab === 'partial')
      return periodScopedBills.filter((b) => b.payment_status === 'Partial');
    if (activeTab === 'unpaid')
      return periodScopedBills.filter((b) => b.payment_status === 'Unpaid');
    if (activeTab === 'overdue') return periodScopedBills.filter((b) => b.overdue);
    return periodScopedBills;
  }, [periodScopedBills, activeTab]);

  const summary = useMemo(() => {
    const paid = periodScopedBills.filter((b) => b.payment_status === 'Paid');
    const partial = periodScopedBills.filter((b) => b.payment_status === 'Partial');
    const unpaid = periodScopedBills.filter((b) => b.payment_status === 'Unpaid');
    const overdue = periodScopedBills.filter((b) => b.overdue);
    const totalBilledAmount = periodScopedBills.reduce((s, b) => s + Number(b.amount_due), 0);
    const collectedAmount = periodScopedBills.reduce((s, b) => s + b.amountPaid, 0);
    const unpaidAmount = periodScopedBills.reduce((s, b) => s + b.remaining, 0);
    const overdueAmount = overdue.reduce((s, b) => s + b.remaining, 0);
    return {
      total: periodScopedBills.length,
      paidCount: paid.length,
      partialCount: partial.length,
      unpaidCount: unpaid.length,
      overdueCount: overdue.length,
      totalBilledAmount,
      collectedAmount,
      unpaidAmount,
      overdueAmount,
    };
  }, [periodScopedBills]);

  const enrichedLogs = useMemo(() => {
    const billMap = new Map(enrichedBills.map((b) => [b.bill_id, b]));
    const q = search.trim().toLowerCase();
    return paymentLogs
      .map((log) => ({
        ...log,
        bill: billMap.get(log.bill_id) || null,
      }))
      .filter((log) => {
        if (locationFilter !== 'All' && log.bill?.locationId !== locationFilter) return false;
        if (methodFilter !== 'All' && (log.payment_method || '') !== methodFilter) return false;
        if (q) {
          return (
            (log.bill?.customerName || '').toLowerCase().includes(q) ||
            log.bill_id.toLowerCase().includes(q) ||
            (log.remarks || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.changed_at.localeCompare(a.changed_at));
  }, [paymentLogs, enrichedBills, locationFilter, methodFilter, search]);

  const generationPreview = useMemo(
    () => previewMonthlyBillGeneration(customers, bills, genMonthKey),
    [customers, bills, genMonthKey]
  );

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'all' ? {} : { tab });
  };

  const billColumns = [
    {
      key: 'customerName',
      label: 'Customer',
      render: (b) => (
        <div>
          <div className="flex items-center gap-1.5">
            <Link
              to={`/customers/${b.customer_id}`}
              className="font-semibold text-slate-900 hover:text-blue-700 hover:underline"
            >
              {b.customerName}
            </Link>
          </div>
          <p className="font-mono text-[11px] text-slate-400">
            {b.customer_id} · {b.locationName}
          </p>
          {b.priorOutstanding.total > 0 && (
            <div className="mt-1 inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              <AlertCircle className="h-3 w-3 shrink-0 text-amber-600" />
              <span>
                + {formatCurrencyShort(b.priorOutstanding.total, sym)} Prev. Balance (
                {b.priorOutstanding.breakdown
                  .map((x) => formatBillingMonth(x.billing_month).slice(0, 3))
                  .join(', ')}
                )
              </span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'billing_month',
      label: 'Billing Month',
      render: (b) => (
        <span className="text-xs font-medium text-slate-800">
          {formatBillingMonth(b.billing_month)}
        </span>
      ),
    },
    {
      key: 'amount_due',
      label: 'Bill / Paid / Bal',
      render: (b) => (
        <div className="text-xs">
          <p className="tabular-nums font-bold text-slate-900">
            {formatCurrencyShort(b.amount_due, sym)}
          </p>
          {b.payment_status === 'Partial' ? (
            <p className="tabular-nums text-[11px] font-medium text-orange-700">
              {formatCurrencyShort(b.amountPaid, sym)} paid ·{' '}
              <strong>{formatCurrencyShort(b.remaining, sym)} left</strong>
            </p>
          ) : b.payment_status === 'Paid' ? (
            <p className="tabular-nums text-[11px] text-emerald-700">Paid in full</p>
          ) : (
            <p className="tabular-nums text-[11px] text-slate-400">
              {formatCurrencyShort(b.remaining, sym)} due
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'due_date',
      label: 'Due Date',
      render: (b) => (
        <span className={`text-xs font-medium ${b.overdue ? 'text-rose-600' : 'text-slate-600'}`}>
          {formatDate(b.due_date)}
        </span>
      ),
    },
    {
      key: 'payment_status',
      label: 'Status',
      render: (b) => (
        <div className="flex flex-wrap items-center gap-1">
          {b.overdue && <StatusBadge status="Overdue" size="xs" />}
          <StatusBadge status={b.payment_status} size="xs" />
        </div>
      ),
    },
    {
      key: 'payment_method',
      label: 'Method',
      render: (b) =>
        b.payment_method ? (
          <StatusBadge status={b.payment_method} size="xs" />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'remarks',
      label: 'Remarks',
      cellClassName: 'max-w-[200px] whitespace-normal',
      render: (b) => (
        <button
          type="button"
          onClick={() =>
            setRemarksModal({
              open: true,
              bill: b,
              customerName: b.customerName,
              value: b.remarks || '',
            })
          }
          className="group flex items-start gap-1.5 text-left text-xs text-slate-600 hover:text-blue-700"
          title="Click to edit remarks"
        >
          <span className="line-clamp-2">
            {b.remarks ? (
              b.remarks
            ) : (
              <span className="inline-flex items-center gap-1 italic text-slate-400 group-hover:text-blue-600">
                <MessageSquareText className="h-3 w-3" /> Add note
              </span>
            )}
          </span>
          {b.remarks && (
            <Edit3 className="mt-0.5 h-3 w-3 shrink-0 opacity-0 transition group-hover:opacity-100" />
          )}
        </button>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (b) => (
        <div className="flex items-center justify-end gap-1.5">
          {b.payment_status !== 'Paid' && (
            <button
              type="button"
              onClick={() =>
                setPaymentModal({
                  open: true,
                  bill: b,
                  customerName: b.customerName,
                  priorOutstanding: b.priorOutstanding,
                  targetStatus: 'Paid',
                })
              }
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition ${
                b.payment_status === 'Partial'
                  ? 'bg-orange-600 hover:bg-orange-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {b.payment_status === 'Partial' ? 'Pay Balance' : 'Record Payment'}
            </button>
          )}
          {(b.payment_status === 'Paid' || b.payment_status === 'Partial') && (
            <button
              type="button"
              onClick={() =>
                setPaymentModal({
                  open: true,
                  bill: b,
                  customerName: b.customerName,
                  priorOutstanding: b.priorOutstanding,
                  targetStatus: 'Unpaid',
                })
              }
              title="Revert to Unpaid"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
            >
              <RotateCcw className="h-3 w-3" />
              Revert
            </button>
          )}
        </div>
      ),
    },
  ];

  const logColumns = [
    {
      key: 'log_id',
      label: 'Log ID',
      render: (l) => <span className="font-mono text-xs text-slate-500">{l.log_id}</span>,
    },
    {
      key: 'customer',
      label: 'Customer & Bill',
      render: (l) => (
        <div>
          {l.bill ? (
            <Link
              to={`/customers/${l.bill.customer_id}`}
              className="font-semibold text-slate-900 hover:text-blue-700 hover:underline"
            >
              {l.bill.customerName}
            </Link>
          ) : (
            <span className="font-semibold text-slate-700">{l.bill_id}</span>
          )}
          <p className="text-[11px] text-slate-400">
            {l.bill ? `${formatBillingMonth(l.bill.billing_month)} · ${l.bill_id}` : l.bill_id}
          </p>
        </div>
      ),
    },
    {
      key: 'amount_paid',
      label: 'Amount',
      render: (l) => (
        <span
          className={`tabular-nums text-xs font-bold ${
            l.amount_paid < 0 ? 'text-amber-700' : 'text-emerald-700'
          }`}
        >
          {l.amount_paid < 0
            ? `− ${formatCurrencyShort(Math.abs(l.amount_paid), sym)}`
            : formatCurrencyShort(l.amount_paid || l.bill?.amount_due || 0, sym)}
        </span>
      ),
    },
    {
      key: 'payment_method',
      label: 'Method',
      render: (l) =>
        l.payment_method ? (
          <StatusBadge status={l.payment_method} size="xs" />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'transition',
      label: 'Status Change',
      render: (l) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge status={l.previous_status} size="xs" />
          <span className="text-slate-400">→</span>
          <StatusBadge status={l.new_status} size="xs" />
        </div>
      ),
    },
    {
      key: 'changed_at',
      label: 'Timestamp',
      render: (l) => <span className="text-xs text-slate-500">{formatDateTime(l.changed_at)}</span>,
    },
    {
      key: 'remarks',
      label: 'Remarks',
      cellClassName: 'max-w-xs whitespace-normal',
      render: (l) => <span className="text-xs text-slate-600">{l.remarks || '—'}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Billing Management
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Record full or staggered payments, track Cash vs. Online Payment, and monitor carried
            balances.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setGenOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800"
        >
          <PlusCircle className="h-4 w-4" />
          Generate Monthly Bills
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Billed</span>
            <Receipt className="h-4 w-4 text-blue-700" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold text-slate-900">
            {formatCurrency(summary.totalBilledAmount, sym)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">{summary.total} bill(s) in period</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Collected</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold text-emerald-700">
            {formatCurrency(summary.collectedAmount, sym)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {summary.paidCount} paid · {summary.partialCount} partial
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Unpaid Balance</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold text-amber-600">
            {formatCurrency(summary.unpaidAmount, sym)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {summary.unpaidCount} unpaid · {summary.partialCount} partial
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Overdue Amount</span>
            <AlertCircle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold text-rose-600">
            {formatCurrency(summary.overdueAmount, sym)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">{summary.overdueCount} past due date</p>
        </div>
      </div>

      {/* Filters & Quick Tabs */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
            {[
              { id: 'all', label: `All (${summary.total})` },
              { id: 'paid', label: `Paid (${summary.paidCount})` },
              { id: 'partial', label: `Partial (${summary.partialCount})` },
              { id: 'unpaid', label: `Unpaid (${summary.unpaidCount})` },
              { id: 'overdue', label: `Overdue (${summary.overdueCount})` },
              { id: 'history', label: `Payment History (${enrichedLogs.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabChange(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === t.id
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search customer, bill ID, or remarks..."
            className="w-full lg:w-64"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
          <div className="flex items-center gap-1.5 text-slate-500">
            <Calendar className="h-3.5 w-3.5" />
            <span>Period:</span>
          </div>
          <select
            disabled={showAllMonths}
            value={selectedMonthIdx}
            onChange={(e) => setSelectedMonthIdx(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800 disabled:opacity-50"
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
          <select
            disabled={showAllMonths}
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800 disabled:opacity-50"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showAllMonths}
              onChange={(e) => setShowAllMonths(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
            />
            All Months
          </label>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700"
          >
            <option value="All">All Locations</option>
            {locations.map((l) => (
              <option key={l.location_id} value={l.location_id}>
                {l.location_name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700"
          >
            <option value="All">Status: All</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Overdue">Overdue</option>
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700"
          >
            <option value="All">Method: All</option>
            <option value="Cash">Cash</option>
            <option value="Online Payment">Online Payment</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      {activeTab === 'history' ? (
        <DataTable
          columns={logColumns}
          data={enrichedLogs}
          keyField="log_id"
          emptyTitle="No payment history logs found"
          emptyDescription="Payment status confirmations, partial payments, and reversions will be listed here."
        />
      ) : (
        <DataTable
          columns={billColumns}
          data={tabBills}
          keyField="bill_id"
          rowClassName={(b) =>
            b.priorOutstanding.total > 0 || b.payment_status === 'Partial'
              ? 'bg-amber-50/40 hover:bg-amber-50/70'
              : ''
          }
          emptyTitle="No billing records found"
          emptyDescription="Try another billing month or click 'Generate Monthly Bills' to create bills for active customers."
        />
      )}

      {/* Generate Monthly Bills Modal */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Generate Monthly Bills"
        subtitle="Generates Unpaid monthly bills for active customers while preventing duplicates."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Billing Month
              </label>
              <select
                value={genMonthIdx}
                onChange={(e) => setGenMonthIdx(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Year</label>
              <select
                value={genYear}
                onChange={(e) => setGenYear(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <p className="font-semibold text-slate-800">
              Preview for {formatBillingMonth(genMonthKey)}
            </p>
            <dl className="mt-2.5 space-y-1.5">
              <div className="flex justify-between">
                <dt className="text-slate-500">New bills to generate (Active customers)</dt>
                <dd className="font-bold text-blue-700">
                  {generationPreview.eligible.length} customer(s)
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Already billed (duplicate prevention)</dt>
                <dd className="font-semibold text-slate-700">
                  {generationPreview.skippedDuplicate.length} skipped
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Not yet installed in this period</dt>
                <dd className="font-semibold text-slate-700">
                  {generationPreview.skippedNotInstalled.length} skipped
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <dt className="font-semibold text-slate-700">Projected Billing Total</dt>
                <dd className="tabular-nums font-bold text-slate-900">
                  {formatCurrency(
                    generationPreview.eligible.reduce((s, c) => s + Number(c.monthly_rate), 0),
                    sym
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setGenOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={generationPreview.eligible.length === 0}
              onClick={() => {
                const count = generateMonthlyBills(genMonthKey);
                if (count > 0) {
                  setSelectedMonthIdx(genMonthIdx);
                  setSelectedYear(genYear);
                  setShowAllMonths(false);
                }
                setGenOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate {generationPreview.eligible.length} Bill(s)
            </button>
          </div>
        </div>
      </Modal>

      {/* Payment Confirmation Dialog */}
      <PaymentDialog
        open={paymentModal.open}
        onClose={() => setPaymentModal((prev) => ({ ...prev, open: false }))}
        bill={paymentModal.bill}
        customerName={paymentModal.customerName}
        priorOutstanding={paymentModal.priorOutstanding}
        targetStatus={paymentModal.targetStatus}
        currencySymbol={sym}
        onConfirm={({ billId, newStatus, paymentAmount, paymentMethod, datePaid, remarks }) =>
          updateBillPaymentStatus(billId, {
            newStatus,
            paymentAmount,
            paymentMethod,
            datePaid,
            remarks,
          })
        }
      />

      {/* Edit Bill Remarks Modal */}
      <Modal
        open={remarksModal.open}
        onClose={() => setRemarksModal((prev) => ({ ...prev, open: false }))}
        title="Edit Monthly Bill Remarks"
        subtitle={
          remarksModal.bill
            ? `${remarksModal.customerName} · ${formatBillingMonth(remarksModal.bill.billing_month)}`
            : ''
        }
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (remarksModal.bill) {
              updateBillRemarks(remarksModal.bill.bill_id, remarksModal.value);
            }
            setRemarksModal((prev) => ({ ...prev, open: false }));
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Remarks</label>
            <textarea
              rows={3}
              value={remarksModal.value}
              onChange={(e) => setRemarksModal((prev) => ({ ...prev, value: e.target.value }))}
              placeholder="Add payment note, collector name, GCash reference, or balance agreement..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setRemarksModal((prev) => ({ ...prev, open: false }))}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Save Remarks
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
