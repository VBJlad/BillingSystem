import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  Archive,
  RotateCcw,
  Receipt,
  History,
  ArrowRightLeft,
  Sliders,
  MoreHorizontal,
  LayoutGrid,
  List,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import CustomerDetailsPanel from '../components/customers/CustomerDetails';
import CustomerForm from '../components/customers/CustomerForm';
import BillingCard from '../components/billing/BillingCard';
import PaymentDialog from '../components/billing/PaymentDialog';
import {
  getBillPaidAmount,
  getBillRemainingBalance,
  getPriorOutstandingForBill,
} from '../services/billingService';
import {
  MONTH_NAMES,
  formatBillingMonth,
  formatCurrencyShort,
  formatDate,
  formatDateTime,
  isBillOverdue,
} from '../utils/formatters';

export default function CustomerDetails() {
  const { customerId } = useParams();
  const {
    customers,
    locations,
    plans,
    bills,
    paymentLogs,
    issues,
    issueAffected,
    settings,
    editCustomer,
    transferCustomerLocation,
    changeCustomerPlan,
    updateCustomerConnectionStatus,
    toggleCustomerAccountStatus,
    updateBillPaymentStatus,
    updateBillRemarks,
  } = useApp();

  const customer = customers.find((c) => c.customer_id === customerId);
  const sym = settings.currency_symbol;

  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);
  const [editOpen, setEditOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferLocId, setTransferLocId] = useState('');
  const [transferSubLoc, setTransferSubLoc] = useState('');
  const [planOpen, setPlanOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [customRate, setCustomRate] = useState('');
  const [archiveConfirm, setArchiveConfirm] = useState(false);
  const [paymentModal, setPaymentModal] = useState({
    open: false,
    bill: null,
    priorOutstanding: { total: 0, breakdown: [] },
    targetStatus: 'Paid',
  });
  const [remarksModal, setRemarksModal] = useState({ open: false, bill: null, value: '' });

  const [billView, setBillView] = useState('cards'); // cards | table
  const [historyYearFilter, setHistoryYearFilter] = useState('All');
  const [historyMonthFilter, setHistoryMonthFilter] = useState('All');

  useEffect(() => {
    const close = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const customerBills = useMemo(() => {
    return bills
      .filter((b) => b.customer_id === customerId)
      .sort((a, b) => b.billing_month.localeCompare(a.billing_month));
  }, [bills, customerId]);

  const filteredBills = useMemo(() => {
    return customerBills.filter((b) => {
      if (historyYearFilter !== 'All' && !b.billing_month.startsWith(historyYearFilter)) {
        return false;
      }
      if (historyMonthFilter !== 'All') {
        const m = Number(b.billing_month.split('-')[1]);
        if (m !== Number(historyMonthFilter)) return false;
      }
      return true;
    });
  }, [customerBills, historyYearFilter, historyMonthFilter]);

  const billYears = useMemo(() => {
    const set = new Set(customerBills.map((b) => b.billing_month.slice(0, 4)));
    return Array.from(set).sort().reverse();
  }, [customerBills]);

  const customerPaymentLogs = useMemo(() => {
    const billIds = new Set(customerBills.map((b) => b.bill_id));
    const billMap = new Map(customerBills.map((b) => [b.bill_id, b]));
    return paymentLogs
      .filter((log) => billIds.has(log.bill_id))
      .map((log) => ({ ...log, bill: billMap.get(log.bill_id) }))
      .sort((a, b) => b.changed_at.localeCompare(a.changed_at));
  }, [paymentLogs, customerBills]);

  const { ongoingIssues, pastIssues } = useMemo(() => {
    const affectedIssueIds = new Set(
      issueAffected.filter((a) => a.customer_id === customerId).map((a) => a.issue_id)
    );
    const matched = issues.filter((i) => affectedIssueIds.has(i.issue_id));
    return {
      ongoingIssues: matched.filter((i) => i.issue_status === 'Ongoing'),
      pastIssues: matched.filter((i) => i.issue_status === 'Resolved'),
    };
  }, [issues, issueAffected, customerId]);

  if (!customer) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-slate-900">Customer record not found</p>
        <Link
          to="/customers"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to All Customers
        </Link>
      </div>
    );
  }

  const location = locations.find((l) => l.location_id === customer.location_id);
  const plan = plans.find((p) => p.plan_id === customer.plan_id);

  const totalPaid = customerBills.reduce((s, b) => s + getBillPaidAmount(b), 0);
  const totalUnpaid = customerBills.reduce((s, b) => s + getBillRemainingBalance(b), 0);

  const openTransfer = () => {
    setTransferLocId(customer.location_id);
    setTransferSubLoc(customer.sub_location || '');
    setTransferOpen(true);
  };

  const openPlanChange = () => {
    setSelectedPlanId(customer.plan_id);
    setCustomRate(String(customer.monthly_rate));
    setPlanOpen(true);
  };

  const handlePlanSelect = (pid) => {
    setSelectedPlanId(pid);
    const p = plans.find((x) => x.plan_id === pid);
    if (p) setCustomRate(String(p.monthly_price));
  };

  return (
    <div className="space-y-6">
      {/* Clean Profile Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/customers"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-blue-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Customers
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              {customer.full_name}
            </h2>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
              {customer.customer_id}
            </span>
            <StatusBadge status={customer.account_status} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Customer
          </button>

          {/* More Actions Dropdown */}
          <div ref={moreRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-label="More actions"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {moreOpen && (
              <div className="absolute right-0 z-20 mt-1.5 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    openTransfer();
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5 text-slate-400" />
                  Transfer Location
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    openPlanChange();
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Sliders className="h-3.5 w-3.5 text-slate-400" />
                  Change Internet Plan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setArchiveConfirm(true);
                  }}
                  className="flex w-full items-center gap-2 border-t border-slate-100 px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  {customer.account_status === 'Active' ? (
                    <>
                      <Archive className="h-3.5 w-3.5" />
                      Archive Customer
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Reactivate Customer</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3 Info Cards */}
      <CustomerDetailsPanel
        customer={customer}
        location={location}
        plan={plan}
        ongoingIssues={ongoingIssues}
        pastIssues={pastIssues}
        currencySymbol={sym}
        onTransferLocation={openTransfer}
        onChangePlan={openPlanChange}
        onChangeConnectionStatus={(status) =>
          updateCustomerConnectionStatus(customer.customer_id, status)
        }
      />

      {/* Monthly Billing Section */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-blue-700" />
              <h3 className="text-sm font-semibold text-slate-900">Monthly Billing</h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Total Paid:{' '}
              <strong className="tabular-nums text-emerald-700">
                {formatCurrencyShort(totalPaid, sym)}
              </strong>{' '}
              · Outstanding:{' '}
              <strong
                className={`tabular-nums ${totalUnpaid > 0 ? 'text-rose-600' : 'text-slate-700'}`}
              >
                {formatCurrencyShort(totalUnpaid, sym)}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={historyMonthFilter}
              onChange={(e) => setHistoryMonthFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="All">All Months</option>
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={historyYearFilter}
              onChange={(e) => setHistoryYearFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="All">All Years</option>
              {billYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setBillView('cards')}
                aria-label="Cards view"
                className={`rounded-md p-1.5 ${
                  billView === 'cards' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setBillView('table')}
                aria-label="Table view"
                className={`rounded-md p-1.5 ${
                  billView === 'table' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {filteredBills.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
            No monthly billing records match the selected month/year filter.
          </div>
        ) : billView === 'cards' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBills.map((bill) => {
              const prior = getPriorOutstandingForBill(bill, bills);
              return (
                <BillingCard
                  key={bill.bill_id}
                  bill={bill}
                  priorOutstanding={prior}
                  currencySymbol={sym}
                  onAction={(targetBill, targetStatus) =>
                    setPaymentModal({
                      open: true,
                      bill: targetBill,
                      priorOutstanding: prior,
                      targetStatus,
                    })
                  }
                  onEditRemarks={(targetBill) =>
                    setRemarksModal({
                      open: true,
                      bill: targetBill,
                      value: targetBill.remarks || '',
                    })
                  }
                />
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Billing Month</th>
                  <th className="px-3 py-2.5">Amount Due</th>
                  <th className="px-3 py-2.5">Paid / Balance</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Due Date</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Remarks</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBills.map((bill) => {
                  const overdue = bill.payment_status !== 'Paid' && isBillOverdue(bill);
                  const isPaid = bill.payment_status === 'Paid';
                  const isPartial = bill.payment_status === 'Partial';
                  const paidAmt = getBillPaidAmount(bill);
                  const remAmt = getBillRemainingBalance(bill);
                  const prior = getPriorOutstandingForBill(bill, bills);
                  return (
                    <tr
                      key={bill.bill_id}
                      className={
                        prior.total > 0 || isPartial
                          ? 'bg-amber-50/40 hover:bg-amber-50/70'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        <div>{formatBillingMonth(bill.billing_month)}</div>
                        {prior.total > 0 && (
                          <span className="mt-0.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            + {formatCurrencyShort(prior.total, sym)} prev. bal
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 tabular-nums font-bold text-slate-900">
                        {formatCurrencyShort(bill.amount_due, sym)}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-xs">
                        <span className="font-semibold text-emerald-700">
                          {formatCurrencyShort(paidAmt, sym)}
                        </span>
                        <span className="mx-1 text-slate-300">/</span>
                        <span className={remAmt > 0 ? 'font-semibold text-orange-700' : 'text-slate-400'}>
                          {formatCurrencyShort(remAmt, sym)}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {bill.payment_method ? (
                          <StatusBadge status={bill.payment_method} size="xs" />
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className={`px-3 py-3 ${overdue ? 'font-medium text-rose-600' : 'text-slate-600'}`}>
                        {formatDate(bill.due_date)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          {overdue && <StatusBadge status="Overdue" size="xs" />}
                          <StatusBadge status={bill.payment_status} size="xs" />
                        </div>
                      </td>
                      <td className="max-w-[180px] px-3 py-3 text-slate-600">
                        {bill.remarks || '—'}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isPaid && (
                            <button
                              type="button"
                              onClick={() =>
                                setPaymentModal({
                                  open: true,
                                  bill,
                                  priorOutstanding: prior,
                                  targetStatus: 'Paid',
                                })
                              }
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold text-white ${
                                isPartial
                                  ? 'bg-orange-600 hover:bg-orange-700'
                                  : 'bg-emerald-600 hover:bg-emerald-700'
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              {isPartial ? 'Pay Balance' : 'Record'}
                            </button>
                          )}
                          {(isPaid || isPartial) && (
                            <button
                              type="button"
                              onClick={() =>
                                setPaymentModal({
                                  open: true,
                                  bill,
                                  priorOutstanding: prior,
                                  targetStatus: 'Unpaid',
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-amber-300 hover:bg-amber-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Revert
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment History Audit Section */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <History className="h-4 w-4 text-blue-700" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Payment History</h3>
            <p className="text-xs text-slate-500">
              Complete audit trail of payment confirmations and status reversions.
            </p>
          </div>
        </div>

        {customerPaymentLogs.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-6 text-center text-xs text-slate-500">
            No payment status updates logged for this customer yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Log ID</th>
                  <th className="px-3 py-2.5">Billing Month</th>
                  <th className="px-3 py-2.5">Amount</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Status Change</th>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customerPaymentLogs.map((log) => (
                  <tr key={log.log_id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-3 font-mono text-slate-500">{log.log_id}</td>
                    <td className="px-3 py-3 font-semibold text-slate-800">
                      {log.bill ? formatBillingMonth(log.bill.billing_month) : log.bill_id}
                    </td>
                    <td className="px-3 py-3 tabular-nums font-semibold text-slate-900">
                      {log.amount_paid < 0
                        ? `− ${formatCurrencyShort(Math.abs(log.amount_paid), sym)}`
                        : formatCurrencyShort(log.amount_paid || log.bill?.amount_due || 0, sym)}
                    </td>
                    <td className="px-3 py-3">
                      {log.payment_method ? (
                        <StatusBadge status={log.payment_method} size="xs" />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={log.previous_status} size="xs" />
                        <span className="text-slate-400">→</span>
                        <StatusBadge status={log.new_status} size="xs" />
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-500">{formatDateTime(log.changed_at)}</td>
                    <td className="px-3 py-3 text-slate-600">{log.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <CustomerForm
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initialData={customer}
        onSubmit={(payload) => editCustomer(customer.customer_id, payload)}
      />

      {/* Transfer Location Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Transfer Customer Location"
        subtitle="Move this subscriber to another active service area without deleting billing history."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Destination Location
            </label>
            <select
              value={transferLocId}
              onChange={(e) => {
                setTransferLocId(e.target.value);
                setTransferSubLoc('');
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {locations
                .filter((l) => l.status === 'Active' || l.location_id === customer.location_id)
                .map((l) => (
                  <option key={l.location_id} value={l.location_id}>
                    {l.location_name}
                  </option>
                ))}
            </select>
          </div>

          {(locations.find((l) => l.location_id === transferLocId)?.sub_locations || []).length >
            0 && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Sub-Location (Optional)
              </label>
              <select
                value={transferSubLoc}
                onChange={(e) => setTransferSubLoc(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">Unspecified</option>
                {(locations.find((l) => l.location_id === transferLocId)?.sub_locations || []).map(
                  (sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  )
                )}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setTransferOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                transferCustomerLocation(customer.customer_id, transferLocId, transferSubLoc);
                setTransferOpen(false);
              }}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Confirm Transfer
            </button>
          </div>
        </div>
      </Modal>

      {/* Change Plan Modal */}
      <Modal
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        title="Change Internet Plan"
        subtitle="Future monthly bills will use the updated rate. Historical billing records stay unchanged."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Internet Plan</label>
            <select
              value={selectedPlanId}
              onChange={(e) => handlePlanSelect(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {plans
                .filter((p) => p.status === 'Active' || p.plan_id === customer.plan_id)
                .map((p) => (
                  <option key={p.plan_id} value={p.plan_id}>
                    {p.plan_name} — {p.speed_mbps} Mbps ({formatCurrencyShort(p.monthly_price, sym)})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Agreed Monthly Rate ({sym})
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setPlanOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                changeCustomerPlan(customer.customer_id, selectedPlanId, customRate);
                setPlanOpen(false);
              }}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Save Subscription
            </button>
          </div>
        </div>
      </Modal>

      {/* Payment Confirmation Dialog */}
      <PaymentDialog
        open={paymentModal.open}
        onClose={() => setPaymentModal((prev) => ({ ...prev, open: false }))}
        bill={paymentModal.bill}
        customerName={customer.full_name}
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
            ? `${customer.full_name} · ${formatBillingMonth(remarksModal.bill.billing_month)}`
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
              placeholder="Add payment note, GCash reference, or balance agreement..."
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

      {/* Archive / Reactivate Confirm */}
      <ConfirmDialog
        open={archiveConfirm}
        onClose={() => setArchiveConfirm(false)}
        onConfirm={() => toggleCustomerAccountStatus(customer.customer_id)}
        variant={customer.account_status === 'Active' ? 'danger' : 'success'}
        title={
          customer.account_status === 'Active' ? 'Archive Customer Account?' : 'Reactivate Customer?'
        }
        confirmLabel={customer.account_status === 'Active' ? 'Archive Customer' : 'Reactivate'}
        message={
          customer.account_status === 'Active'
            ? `Archiving "${customer.full_name}" marks the account Inactive while retaining all historical billing records and payment history.`
            : `Reactivating "${customer.full_name}" restores the account to Active status for future monthly billing.`
        }
      />
    </div>
  );
}
