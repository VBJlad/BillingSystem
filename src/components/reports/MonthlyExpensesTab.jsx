import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Plus,
  Download,
  FileText,
  TrendingUp,
  TrendingDown,
  Receipt,
  Edit3,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import Modal from '../common/Modal';
import ConfirmDialog from '../common/ConfirmDialog';
import DataTable from '../common/DataTable';
import { getBillPaidAmount, getBillRemainingBalance } from '../../services/billingService';
import {
  MONTH_NAMES,
  getBillingMonthKey,
  formatBillingMonth,
  formatCurrency,
  formatCurrencyShort,
  formatDate,
  getTodayISO,
  exportToCSV,
} from '../../utils/formatters';

const EXPENSE_CATEGORIES = [
  'Upstream Bandwidth',
  'Equipment & Materials',
  'Field & Fiber Maintenance',
  'Utilities & Power',
  'Technician & Labor',
  'Office & Other',
];

export default function MonthlyExpensesTab({
  selectedMonthIdx,
  selectedYear,
  onChangeMonthYear,
  locationFilter,
}) {
  const {
    bills,
    customers,
    locations,
    expenses = [],
    settings,
    addExpense,
    editExpense,
    deleteExpense,
  } = useApp();

  const sym = settings.currency_symbol;
  const selectedMonthKey = getBillingMonthKey(selectedYear, selectedMonthIdx);
  const monthPrefix = selectedMonthKey.slice(0, 7); // YYYY-MM

  const [showDetails, setShowDetails] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    title: '',
    category: EXPENSE_CATEGORIES[0],
    amount: '',
    expense_date: getTodayISO(),
    location_id: '',
    remarks: '',
  });

  const custMap = useMemo(() => new Map(customers.map((c) => [c.customer_id, c])), [customers]);
  const locMap = useMemo(() => new Map(locations.map((l) => [l.location_id, l])), [locations]);

  // Month navigation (< >)
  const stepMonth = (delta) => {
    const d = new Date(selectedYear, selectedMonthIdx + delta, 1);
    onChangeMonthYear(d.getMonth(), d.getFullYear());
  };

  // Dropdown options (2025 - 2027)
  const monthOptions = useMemo(() => {
    const opts = [];
    for (const y of [2025, 2026, 2027]) {
      for (let m = 0; m < 12; m += 1) {
        opts.push({ value: `${y}-${m}`, label: `${MONTH_NAMES[m]} ${y}`, year: y, monthIdx: m });
      }
    }
    return opts;
  }, []);

  // Scoped bills for revenue
  const monthBills = useMemo(() => {
    return bills.filter((b) => {
      if (b.billing_month !== selectedMonthKey) return false;
      if (locationFilter !== 'All') {
        const c = custMap.get(b.customer_id);
        if (!c || c.location_id !== locationFilter) return false;
      }
      return true;
    });
  }, [bills, selectedMonthKey, locationFilter, custMap]);

  // Scoped expenses for the selected month
  const monthExpenses = useMemo(() => {
    return expenses
      .filter((e) => {
        if (!e.expense_date || !e.expense_date.startsWith(monthPrefix)) return false;
        if (locationFilter !== 'All' && e.location_id && e.location_id !== locationFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (b.expense_date || '').localeCompare(a.expense_date || ''));
  }, [expenses, monthPrefix, locationFilter]);

  const financials = useMemo(() => {
    const paidBills = monthBills.filter((b) => getBillPaidAmount(b) > 0);
    const unpaidBills = monthBills.filter((b) => b.payment_status !== 'Paid');
    const collectedRevenue = monthBills.reduce((s, b) => s + getBillPaidAmount(b), 0);
    const pendingReceivables = monthBills.reduce((s, b) => s + getBillRemainingBalance(b), 0);
    const totalExpenses = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);
    const netProfit = collectedRevenue - totalExpenses;
    const netMargin =
      collectedRevenue > 0 ? Math.round((netProfit / collectedRevenue) * 1000) / 10 : 0;

    return {
      paidCount: paidBills.length,
      unpaidCount: unpaidBills.length,
      collectedRevenue,
      pendingReceivables,
      expenseCount: monthExpenses.length,
      totalExpenses,
      netProfit,
      netMargin,
    };
  }, [monthBills, monthExpenses]);

  const openAddModal = () => {
    setEditingExpense(null);
    setFormError('');
    setForm({
      title: '',
      category: EXPENSE_CATEGORIES[0],
      amount: '',
      expense_date: `${monthPrefix}-01`,
      location_id: locationFilter !== 'All' ? locationFilter : '',
      remarks: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (exp) => {
    setEditingExpense(exp);
    setFormError('');
    setForm({
      title: exp.title,
      category: exp.category,
      amount: String(exp.amount),
      expense_date: exp.expense_date,
      location_id: exp.location_id || '',
      remarks: exp.remarks || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setFormError('Expense title is required.');
    if (!form.amount || Number(form.amount) <= 0) {
      return setFormError('Amount must be greater than zero.');
    }
    if (!form.expense_date) return setFormError('Expense date is required.');

    if (editingExpense) {
      editExpense(editingExpense.expense_id, form);
    } else {
      addExpense(form);
    }
    setModalOpen(false);
  };

  const handleExportCSV = () => {
    exportToCSV(
      `expenses-pnl-${monthPrefix}.csv`,
      ['Expense ID', 'Date', 'Title', 'Category', 'Location', 'Amount', 'Remarks'],
      [
        ...monthExpenses.map((e) => [
          e.expense_id,
          e.expense_date,
          e.title,
          e.category,
          e.location_id ? locMap.get(e.location_id)?.location_name || e.location_id : 'General',
          e.amount,
          e.remarks || '',
        ]),
        [],
        ['P&L SUMMARY', formatBillingMonth(selectedMonthKey), '', '', '', '', ''],
        ['Collected Billing Revenue', '', '', '', '', financials.collectedRevenue, `${financials.paidCount} paid bills`],
        ['Total Operating Expenses', '', '', '', '', financials.totalExpenses, `${financials.expenseCount} expenses`],
        ['Net Profit After Expenses', '', '', '', '', financials.netProfit, `${financials.netMargin}% margin`],
      ]
    );
  };

  const expenseColumns = [
    {
      key: 'expense_date',
      label: 'Date',
      render: (e) => <span className="text-xs text-slate-600">{formatDate(e.expense_date)}</span>,
    },
    {
      key: 'title',
      label: 'Expense Item',
      cellClassName: 'max-w-xs whitespace-normal',
      render: (e) => (
        <div>
          <p className="font-semibold text-slate-900">{e.title}</p>
          {e.remarks && <p className="text-[11px] text-slate-400">{e.remarks}</p>}
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (e) => (
        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
          {e.category}
        </span>
      ),
    },
    {
      key: 'location_id',
      label: 'Area',
      render: (e) => (
        <span className="text-xs text-slate-600">
          {e.location_id ? locMap.get(e.location_id)?.location_name || e.location_id : 'General / All'}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (e) => (
        <span className="tabular-nums text-xs font-bold text-amber-700">
          - {formatCurrency(e.amount, sym)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (e) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => openEditModal(e)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Edit Expense"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(e)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            title="Delete Expense"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const isProfit = financials.netProfit >= 0;

  return (
    <div className="space-y-5">
      {/* Top Month Navigation & Actions Bar (Matches reference screenshot) */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-semibold text-slate-900">Monthly Expenses</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <select
              value={`${selectedYear}-${selectedMonthIdx}`}
              onChange={(e) => {
                const [y, m] = e.target.value.split('-').map(Number);
                onChangeMonthYear(m, y);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {monthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Next month"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5 text-slate-500" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Expense
          </button>
        </div>
      </div>

      {/* PROFIT SUMMARY — MONTH YEAR */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Profit Summary — {formatBillingMonth(selectedMonthKey)}
          </p>
          <span className="text-xs text-slate-400">Monthly Overview</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Collected Revenue */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Collected Revenue
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-3 tabular-nums text-2xl font-bold tracking-tight text-slate-900">
              {formatCurrency(financials.collectedRevenue, sym)}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              From {financials.paidCount} paid monthly bill{financials.paidCount === 1 ? '' : 's'}
            </p>
          </div>

          {/* Card 2: Operating Expenses */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Expenses
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <TrendingDown className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-3 tabular-nums text-2xl font-bold tracking-tight text-amber-600">
              − {formatCurrency(financials.totalExpenses, sym)}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              {financials.expenseCount} operating expense{financials.expenseCount === 1 ? '' : 's'}
            </p>
          </div>

          {/* Card 3: Profit After Expenses */}
          <div
            className={`rounded-xl border p-5 ${
              isProfit
                ? 'border-emerald-300 bg-emerald-50/40'
                : 'border-rose-300 bg-rose-50/40'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                Profit After Expenses
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  isProfit
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {isProfit ? 'Profit' : 'Loss'}
              </span>
            </div>
            <p
              className={`mt-3 tabular-nums text-2xl font-bold tracking-tight ${
                isProfit ? 'text-slate-900' : 'text-rose-700'
              }`}
            >
              {financials.netProfit < 0 ? '− ' : ''}
              {formatCurrency(Math.abs(financials.netProfit), sym)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">Net take-home profit</p>
          </div>
        </div>
      </div>

      {/* Monthly Profit & Loss Statement */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Receipt className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Monthly Profit &amp; Loss Statement — {formatBillingMonth(selectedMonthKey)}
              </h3>
              <p className="text-xs text-slate-500">
                Reconciliation of monthly billing collections and operating expenses.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="no-print inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            {showDetails ? (
              <>
                Hide Details <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Show Details <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>

        {showDetails && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
              <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3">Line Item</th>
                  <th className="px-5 py-3">Calculation Basis</th>
                  <th className="px-5 py-3 text-right">Amount (PHP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    1. Collected Billing Revenue
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">
                    {financials.paidCount} paid monthly bill{financials.paidCount === 1 ? '' : 's'}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums font-bold text-slate-900">
                    {formatCurrency(financials.collectedRevenue, sym)}
                  </td>
                </tr>
                <tr className="bg-slate-50/30">
                  <td className="px-5 py-3 pl-8 text-slate-500">
                    Memo: Uncollected / Unpaid Receivables
                  </td>
                  <td className="px-5 py-3 text-slate-400">
                    {financials.unpaidCount} unpaid bill{financials.unpaidCount === 1 ? '' : 's'}{' '}
                    (not included in collected revenue)
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums text-slate-400">
                    {formatCurrencyShort(financials.pendingReceivables, sym)}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 font-semibold text-amber-700">
                    Less: Operating Expenses
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">
                    {financials.expenseCount} manually recorded operating expense
                    {financials.expenseCount === 1 ? '' : 's'}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums font-semibold text-amber-600">
                    − {formatCurrency(financials.totalExpenses, sym)}
                  </td>
                </tr>
                <tr className={isProfit ? 'bg-emerald-50/40' : 'bg-rose-50/40'}>
                  <td className="px-5 py-4 text-sm font-bold text-slate-900">
                    2. Net Profit After Expenses
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    Collected Revenue − Operating Expenses ({financials.netMargin}% net margin)
                  </td>
                  <td
                    className={`px-5 py-4 text-right tabular-nums text-sm font-bold ${
                      isProfit ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {financials.netProfit < 0 ? '− ' : ''}
                    {formatCurrency(Math.abs(financials.netProfit), sym)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Operating Expenses Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Recorded Operating Expenses — {formatBillingMonth(selectedMonthKey)}
            </h3>
            <p className="text-xs text-slate-500">
              Add bandwidth lease, equipment, maintenance, utility, or labor expenses for this
              month.
            </p>
          </div>
        </div>

        <DataTable
          columns={expenseColumns}
          data={monthExpenses}
          keyField="expense_id"
          emptyTitle={`No operating expenses for ${formatBillingMonth(selectedMonthKey)}`}
          emptyDescription="Click '+ Add Expense' above to record bandwidth, maintenance, or utility costs for this month."
        />
      </div>

      {/* Add / Edit Expense Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingExpense ? 'Edit Expense' : 'Add Operating Expense'}
        subtitle="Record an ISP operating cost to include it in the Monthly Profit & Loss Statement."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Expense Description / Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Upstream Fiber Lease, Drop Cable Roll, Office Power"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Amount ({sym}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Expense Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={form.expense_date}
                onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Service Location (Optional)
              </label>
              <select
                value={form.location_id}
                onChange={(e) => setForm({ ...form, location_id: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">General / Business-wide</option>
                {locations.map((l) => (
                  <option key={l.location_id} value={l.location_id}>
                    {l.location_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Remarks / Receipt Reference
            </label>
            <input
              type="text"
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              placeholder="Optional invoice number or notes..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-800"
            >
              {editingExpense ? 'Save Expense' : 'Add Expense'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteExpense(deleteTarget.expense_id)}
        variant="danger"
        title="Delete Expense Record?"
        confirmLabel="Delete Expense"
        message={`Are you sure you want to remove "${deleteTarget?.title}" (${formatCurrency(
          deleteTarget?.amount || 0,
          sym
        )}) from ${formatBillingMonth(selectedMonthKey)}?`}
      />
    </div>
  );
}
