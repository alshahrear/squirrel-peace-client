import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaTimes, FaBook } from 'react-icons/fa';
import { FiDollarSign, FiSmartphone, FiCreditCard, FiHash, FiMapPin, FiArrowDownLeft, FiArrowUpRight } from 'react-icons/fi';
import { buildBatchCostMap, getBulkReturnEffect, getDamageReturnEffect } from '../../../Software/Account/AccountBalance';
// ProductUi path jodi alada hoy, ei line ta tomar folder onujayi thik koro
import { inputCls, labelCls, Pager, DateInput } from '../../../Software/Product/ProductUi';

const POLL_INTERVAL = 5000;
const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => Number(v || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });

const safe = (url) =>
    fetch(url).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);

const catOf = (t = '') => {
    const s = String(t).toLowerCase();
    if (s.includes('cash')) return 'Cash';
    if (s.includes('mobile')) return 'Mobile Banking';
    if (s.includes('bank')) return 'Bank';
    return 'Cash';
};

const oidTime = (id) => (/^[0-9a-f]{24}$/i.test(String(id)) ? parseInt(String(id).slice(0, 8), 16) * 1000 : 0);

// Different date formats (ISO / dd/mm/yyyy / yyyy-mm-dd) -> timestamp
const toTs = (v) => {
    if (!v) return 0;
    const str = String(v).trim();
    if (/^\d{2}\/\d{2}\/\d{4}/.test(str)) {
        const [d, m, rest] = str.split('/');
        const y = rest.slice(0, 4);
        const t = new Date(Number(y), Number(m) - 1, Number(d)).getTime();
        return isNaN(t) ? 0 : t;
    }
    const t = Date.parse(str);
    return isNaN(t) ? 0 : t;
};

const pickTs = (...vals) => {
    for (const v of vals) {
        const t = toTs(v);
        if (t) return t;
    }
    return 0;
};

const formatDate = (ts) => {
    if (!ts) return 'N/A';
    const dt = new Date(ts);
    if (isNaN(dt)) return 'N/A';
    return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const toDayKey = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const accOf = (method, a = {}) => ({
    accType: catOf(method),
    accName: (method === 'Bank' ? a.bankName : a.accountName) || a.accountName || a.bankName || 'Cash',
    accNumber: a.accountNumber || '',
    accBranch: a.accountBranch || '',
});

const accOfItem = (i = {}) => ({
    accType: catOf(i.accountType),
    accName: i.accountName || i.bankName || 'Cash',
    accNumber: i.accountNumber || '',
    accBranch: i.accountBranch || '',
});

const getLabel = (acc) => {
    if (acc.accountType === 'Cash') return 'Cash';
    if (acc.accountType === 'Mobile Banking') return `${acc.accountName} (${acc.accountNumber})`;
    if (acc.accountType === 'Bank') return `${acc.bankName} - ${acc.accountNumber} (${acc.accountBranch || 'Main'})`;
    return acc.accountNumber || acc.accountType;
};

const SOURCES = [
    'Opening Account',
    'Adjustment',
    'Income',
    'Expense',
    'Route Expense',
    'Transfer',
    'Purchase',
    'Purchase Return',
    'Purchase Bulk Return',
    'Purchase Damage Return',
    'Purchase Due Payment',
    'Sales',
    'Sales Return',
    'Sales Bulk Return',
    'Sales Damage Return',
    'Sales Due Payment',
];

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    source: '',
    type: '',
    direction: '',
    account: '',
    search: '',
};

const TYPE_TONE = {
    'Mobile Banking': 'bg-amber-50 text-amber-700',
    Bank: 'bg-indigo-50 text-indigo-700',
    Cash: 'bg-emerald-50 text-emerald-700',
};

const typeIcon = (t) =>
    t === 'Cash' ? <FiDollarSign className="w-3 h-3" /> : t === 'Mobile Banking' ? <FiSmartphone className="w-3 h-3" /> : <FiCreditCard className="w-3 h-3" />;

const TypePill = ({ type }) => (
    <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${TYPE_TONE[type] || 'bg-slate-100 text-slate-600'}`}
    >
        {typeIcon(type)}
        {type || 'N/A'}
    </span>
);

const SourcePill = ({ source }) => (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold whitespace-nowrap">
        {source}
    </span>
);

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const Desc = ({ text, className = '' }) => {
    const s = String(text || '');
    const m = s.match(/^(.*?)\s*(?:-\s*)?\(?(Invoice:\s*[^)\s]+)\)?(.*)$/);
    const main = m ? `${m[1]} ${m[3]}`.replace(/\s+/g, ' ').trim() : s;
    const invoice = m ? m[2] : '';
    return (
        <div className={className}>
            <p>{main}</p>
            {invoice && <p className="text-slate-500">({invoice})</p>}
        </div>
    );
};

const AcDayBookRepo = () => {
    const [data, setData] = useState({});
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);

    const fetchData = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [inv, adj, inc, exp, rexp, tr, pur, bulk, stk, dmg, dueP, sales, sBulk, sDmg, sDue] = await Promise.all([
                safe(`${API}/investment`),
                safe(`${API}/adjustment`),
                safe(`${API}/income`),
                safe(`${API}/expense`),
                safe(`${API}/routeExpense`),
                safe(`${API}/transfer`),
                safe(`${API}/purchase`),
                safe(`${API}/purchase-bulk-return`),
                safe(`${API}/stock-purchase`),
                safe(`${API}/damage-return`),
                safe(`${API}/purchase-due-payment`),
                safe(`${API}/sales`),
                safe(`${API}/sales-bulk-return`),
                safe(`${API}/sales-damage`),
                safe(`${API}/sales-due-payment`),
            ]);
            const ph = (list, nameKey, phoneKey) =>
                (Array.isArray(list) ? list : []).map((x) =>
                    x && x[phoneKey] ? { ...x, [nameKey]: `${x[nameKey] || 'N/A'} (${x[phoneKey]})` } : x
                );
            setData({
                inv, adj, inc, exp, tr, stk,
                rexp: ph(rexp, 'deliveredBy', 'deliveredByPhone'),
                pur: ph(pur, 'company', 'phone'),
                bulk: ph(bulk, 'company', 'phone'),
                dmg: ph(dmg, 'company', 'phone'),
                dueP: ph(dueP, 'company', 'companyContact'),
                sales: ph(sales, 'customer', 'phone'),
                sBulk: ph(sBulk, 'customer', 'phone'),
                sDmg: ph(sDmg, 'customer', 'phone'),
                sDue: ph(sDue, 'customer', 'customerContact'),
            });
        } catch (e) {
            console.error('Error fetching day book data:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
        const id = setInterval(fetchData, POLL_INTERVAL);
        return () => clearInterval(id);
    }, [fetchData]);

    // ---------- Build all transactions ----------
    const rows = useMemo(() => {
        const { inv = [], adj = [], inc = [], exp = [], rexp = [], tr = [], pur = [], bulk = [], stk = [], dmg = [], dueP = [], sales = [], sBulk = [], sDmg = [], sDue = [] } = data;
        const list = [];

        const push = (r) => {
            if (!r.amount) return;
            const m = String(r.id).match(/[0-9a-f]{24}/i);
            list.push({ ...r, ord: r.ord || (m ? oidTime(m[0]) : 0) });
        };

        // Opening Account (Investment)
        inv.forEach((i) => {
            push({
                id: `inv-${i._id}`,
                ts: pickTs(i.date, i.createdAt) || oidTime(i._id),
                source: 'Opening Account',
                ...accOfItem(i),
                description: `Opening balance - ${i.accountName || i.bankName || 'Cash'}${i.accountNumber ? ` (${i.accountNumber})` : ''}`,
                amount: n(i.amount),
                isIn: true,
            });
        });

        // Adjustment (Deposit / Withdraw)
        adj.forEach((a) => {
            const rel = inv.find((x) => x._id === a.adjustmentID);
            const acc = rel ? accOfItem(rel) : { accType: 'Cash', accName: 'Cash', accNumber: '', accBranch: '' };
            const isIn = a.mode === 'Deposit';
            push({
                id: `adj-${a._id}`,
                ts: pickTs(a.date, a.createdAt) || oidTime(a._id),
                source: 'Adjustment',
                ...acc,
                description: `Adjustment: ${isIn ? 'Deposit to' : 'Withdraw from'} ${acc.accName}${acc.accNumber ? ` (${acc.accNumber})` : ''}`,
                amount: n(a.amount),
                isIn,
            });
        });

        // Income
        inc.forEach((i) => {
            push({
                id: `inc-${i._id}`,
                ts: pickTs(i.date, i.createdAt) || oidTime(i._id),
                source: 'Income',
                ...accOfItem(i),
                description: `Received from ${i.name || 'N/A'} (${i.incomeCategory || 'Income'})${i.invoiceNumber ? ` - Invoice: ${i.invoiceNumber}` : ''}`,
                amount: n(i.amount),
                isIn: true,
            });
        });

        // Expense
        exp.forEach((i) => {
            push({
                id: `exp-${i._id}`,
                ts: pickTs(i.date, i.createdAt) || oidTime(i._id),
                source: 'Expense',
                ...accOfItem(i),
                description: `Payment to ${i.name || 'N/A'} (${i.expenseCategory || 'Expense'})${i.invoiceNumber ? ` - Invoice: ${i.invoiceNumber}` : ''}`,
                amount: n(i.amount),
                isIn: false,
            });
        });

        // Route Expense
        rexp.forEach((i) => {
            push({
                id: `rexp-${i._id}`,
                ts: pickTs(i.date, i.createdAt) || oidTime(i._id),
                source: 'Route Expense',
                ...accOfItem(i),
                description: `Payment to ${i.name || 'N/A'} (${i.routeExpenseCategory || 'Route Expense'}${i.routeName ? ` - Route: ${i.routeName}` : ''}${i.deliveredBy ? ` - ${i.deliveredBy}` : ''})${i.invoiceNumber ? ` - Invoice: ${i.invoiceNumber}` : ''}`,
                amount: n(i.amount),
                isIn: false,
            });
        });

        // Transfer (from account OUT, to account IN)
        const resolveAcc = (type, label) => {
            if (label === 'Cash') {
                const c = inv.find((x) => catOf(x.accountType) === 'Cash');
                return c ? accOfItem(c) : { accType: 'Cash', accName: 'Cash', accNumber: '', accBranch: '' };
            }
            const a = inv.find((x) => x.accountType === type && getLabel(x) === label);
            return a
                ? accOfItem(a)
                : { accType: catOf(type), accName: label || type || 'Cash', accNumber: '', accBranch: '' };
        };
        tr.forEach((t) => {
            const ts = pickTs(t.date, t.createdAt) || oidTime(t._id);
            const from = resolveAcc(t.transferFrom, t.fromAccount);
            const to = resolveAcc(t.transferTo, t.toAccount);
            const fromLabel = t.fromAccount || t.transferFrom || 'Cash';
            const toLabel = t.toAccount || t.transferTo || 'Cash';
            push({
                id: `tr-out-${t._id}`,
                ts,
                source: 'Transfer',
                ...from,
                description: `Transfer to ${toLabel}`,
                amount: n(t.amount),
                isIn: false,
            });
            push({
                id: `tr-in-${t._id}`,
                ts,
                source: 'Transfer',
                ...to,
                description: `Transfer from ${fromLabel}`,
                amount: n(t.amount),
                isIn: true,
            });
        });

        // Purchase payment (payable >= 0 : we paid, else received)
        pur.forEach((p) => {
            const paid = n(p.paidAmount);
            if (!(paid > 0) || !p.paymentMethod) return;
            const isOut = n(p.payableAmount) >= 0;
            push({
                id: `pur-${p._id}`,
                ord: Date.parse(p.paymentEditedAt || p.paymentDate) || 0,
                ts: pickTs(p.paymentDate, p.purchaseDate, p.createdAt) || oidTime(p._id),
                source: 'Purchase',
                ...accOf(p.paymentMethod, p.paymentAccount || {}),
                description: `${isOut ? 'Payment to' : 'Received from'} ${p.company || 'N/A'} (Invoice: ${p.invoiceNo || 'N/A'})`,
                amount: paid,
                isIn: !isOut,
            });

            // Purchase Return payment
            (p.returnHistory || []).forEach((ret) => {
                const pay = ret.payment;
                if (!pay || !(n(pay.amount) > 0) || !pay.method) return;
                push({
                    id: `pret-${p._id}-${ret.returnId}`,
                    ord: Date.parse(ret.createdAt) || 0,
                    ts: pickTs(ret.createdAt, ret.editedAt) || oidTime(p._id),
                    source: 'Purchase Return',
                    ...accOf(pay.method, pay.account || {}),
                    description: `Received from ${p.company || 'N/A'} (Invoice: ${p.invoiceNo || 'N/A'})`,
                    amount: n(pay.amount),
                    isIn: true,
                });
            });
        });

        // Purchase Bulk Return
        const costMap = buildBatchCostMap(stk, pur);
        bulk.forEach((r) => {
            const eff = getBulkReturnEffect(r, costMap);
            if (!eff) return;
            const note = eff.profit !== 0 ? ` (${fmt(eff.paid)}${eff.profit > 0 ? '+' : '-'}${fmt(Math.abs(eff.profit))} ${eff.profit > 0 ? 'Profit' : 'Loss'})` : '';
            push({
                id: `bulk-${r._id}`,
                ord: Date.parse(r.createdAt) || 0,
                ts: pickTs(r.createdAt, r.returnDate) || oidTime(r._id),
                source: 'Purchase Bulk Return',
                ...accOf(r.payment.method, r.payment.account || {}),
                description: `Received from ${r.company || 'N/A'} (Invoice: ${r.invoiceNo || 'N/A'})${note}`,
                amount: Math.abs(eff.total),
                isIn: eff.total >= 0,
            });
        });

        // Purchase Damage Return
        dmg.forEach((r) => {
            const eff = getDamageReturnEffect(r);
            if (!eff || eff.noAccount) return;
            const note = eff.profit !== 0 ? ` (${fmt(eff.paid)}${eff.profit > 0 ? '+' : '-'}${fmt(Math.abs(eff.profit))} ${eff.profit > 0 ? 'Profit' : 'Loss'})` : '';
            push({
                id: `dmg-${r._id}`,
                ord: Date.parse(r.createdAt) || 0,
                ts: pickTs(r.createdAt, r.returnDate) || oidTime(r._id),
                source: 'Purchase Damage Return',
                ...accOf(r.payment.method, r.payment.account || {}),
                description: `Received from ${r.company || 'N/A'} (Invoice: ${r.invoiceNo || 'N/A'})${note}`,
                amount: Math.abs(eff.total),
                isIn: eff.total >= 0,
            });
        });

        // Purchase Due Payment (Get = in, Pay = out)
        dueP.forEach((p) => {
            if (!(n(p.amount) > 0) || !p.paymentMethod) return;
            const isGet = p?.type === 'Get' || p?.status === 'Get' || p?.paymentAccount?.dueType === 'Get';
            push({
                id: `due-${p._id}`,
                ts: pickTs(p.date, p.createdAt) || oidTime(p._id),
                source: 'Purchase Due Payment',
                ...accOf(p.paymentMethod, p.paymentAccount || {}),
                description: `${isGet ? 'Received from' : 'Payment to'} ${p.company || 'N/A'}${p.invoiceNo ? ` (Invoice: ${p.invoiceNo})` : ''}`,
                amount: r2(p.amount),
                isIn: isGet,
            });
        });

        // Sales (Delivered): payable >= 0 -> received, payable < 0 -> paid
        sales.forEach((s) => {
            if (s.status === 'Delivered') {
                const paid = n(s.paidAmount);
                if (paid > 0 && s.paymentMethod) {
                    const isOut = n(s.payableAmount) < 0;
                    push({
                        id: `sale-${s._id}`,
                        ord: Date.parse(s.deliveredAt || s.createdAt) || 0,
                        ts: pickTs(s.deliveredAt, s.createdAt) || oidTime(s._id),
                        source: 'Sales',
                        ...accOf(s.paymentMethod, s.paymentAccount || {}),
                        description: `${isOut ? 'Payment to' : 'Received from'} ${s.customer || 'N/A'} (Invoice: ${s.invoiceNo || s.orderNo || 'N/A'})`,
                        amount: paid,
                        isIn: !isOut,
                    });
                }
            }

            // Sales Return payment (out)
            (s.returnHistory || []).forEach((ret) => {
                const pay = ret.payment;
                if (!pay || !(n(pay.amount) > 0) || !pay.method) return;
                push({
                    id: `sret-${s._id}-${ret.returnId}`,
                    ord: Date.parse(ret.createdAt) || 0,
                    ts: pickTs(ret.createdAt, ret.editedAt) || oidTime(s._id),
                    source: 'Sales Return',
                    ...accOf(pay.method, pay.account || {}),
                    description: `Payment to ${s.customer || 'N/A'} (Invoice: ${s.invoiceNo || s.orderNo || 'N/A'})`,
                    amount: n(pay.amount),
                    isIn: false,
                });
            });
        });

        // Sales Bulk Return (out)
        sBulk.forEach((r) => {
            const pay = r.payment;
            if (!pay || !(n(pay.amount) > 0) || !pay.method) return;
            push({
                id: `sbulk-${r._id}`,
                ord: Date.parse(r.createdAt) || 0,
                ts: pickTs(r.createdAt, r.returnDate) || oidTime(r._id),
                source: 'Sales Bulk Return',
                ...accOf(pay.method, pay.account || {}),
                description: `Payment to ${r.customer || 'N/A'} (Invoice: ${r.invoiceNo || r.orderNo || 'N/A'})`,
                amount: n(pay.amount),
                isIn: false,
            });
        });

        // Sales Damage Return (customer damage only, out)
        sDmg.forEach((d) => {
            if (!d.customerId) return;
            const pay = d.payment;
            if (!pay || !(n(pay.amount) > 0) || !pay.method) return;
            push({
                id: `sdmg-${d._id}`,
                ord: Date.parse(d.createdAt) || 0,
                ts: pickTs(d.createdAt, d.returnDate) || oidTime(d._id),
                source: 'Sales Damage Return',
                ...accOf(pay.method, pay.account || {}),
                description: `Payment to ${d.customer || 'N/A'} (Invoice: ${d.invoiceNo || 'N/A'})`,
                amount: n(pay.amount),
                isIn: false,
            });
        });

        // Sales Due Payment (Get = in, Pay = out)
        sDue.forEach((p) => {
            if (!(n(p.amount) > 0) || !p.paymentMethod) return;
            const isPay = p?.type === 'Pay' || p?.status === 'Pay' || p?.paymentAccount?.dueType === 'Pay';
            push({
                id: `sdue-${p._id}`,
                ts: pickTs(p.date, p.createdAt) || oidTime(p._id),
                source: 'Sales Due Payment',
                ...accOf(p.paymentMethod, p.paymentAccount || {}),
                description: `${isPay ? 'Payment to' : 'Received from'} ${p.customer || 'N/A'}${p.invoiceNo ? ` (Invoice: ${p.invoiceNo})` : ''}`,
                amount: r2(p.amount),
                isIn: !isPay,
            });
        });

        return list.sort((a, b) => (b.ord - a.ord) || (b.ts - a.ts));
    }, [data]);

    // ---------- Filters ----------
    const handleFilterChange = (e) => {
        setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setCurrentPage(1);
    };
    const activeCount = Object.values(filters).filter(Boolean).length;

    const filtered = useMemo(() => {
        const acc = filters.account.toLowerCase();
        const search = filters.search.toLowerCase();
        return rows.filter((r) => {
            const day = toDayKey(r.ts);
            if (filters.startDate && (!day || day < filters.startDate)) return false;
            if (filters.endDate && (!day || day > filters.endDate)) return false;
            if (filters.source && r.source !== filters.source) return false;
            if (filters.type && r.accType !== filters.type) return false;
            if (filters.direction === 'in' && !r.isIn) return false;
            if (filters.direction === 'out' && r.isIn) return false;
            if (acc && ![r.accName, r.accNumber, r.accBranch].some((v) => String(v || '').toLowerCase().includes(acc))) return false;
            if (search && !String(r.description || '').toLowerCase().includes(search)) return false;
            return true;
        });
    }, [rows, filters]);

    const totalIn = useMemo(() => r2(filtered.filter((r) => r.isIn).reduce((s, r) => s + r.amount, 0)), [filtered]);
    const totalOut = useMemo(() => r2(filtered.filter((r) => !r.isIn).reduce((s, r) => s + r.amount, 0)), [filtered]);
    const net = r2(totalIn - totalOut);

    // ---------- Pagination ----------
    const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filtered.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaBook size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Day Book</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Account এ আসা ও যাওয়া সব transaction এর তারিখ অনুযায়ী হিসাব
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline-flex items-center gap-2 px-3 h-10 bg-emerald-50 border border-emerald-100 text-emerald-600 font-semibold text-xs rounded-xl">
                            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            Live
                        </span>
                        <button
                            type="button"
                            onClick={() => fetchData(true)}
                            aria-label="Refresh"
                            className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                            <FaSyncAlt size={12} className={refreshing ? 'animate-spin' : ''} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                    </div>
                </div>

                {/* Filter */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            aria-expanded={showFilters}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer lg:cursor-default"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <FaChevronDown size={10} className={`lg:hidden text-slate-400 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                            <FaRedo size={11} /> Clear
                        </button>
                    </div>

                    <div className={`${showFilters ? 'grid' : 'hidden'} lg:grid grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-3`}>
                        <div>
                            <span className={labelCls}>Start Date</span>
                            <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                        </div>
                        <div>
                            <span className={labelCls}>End Date</span>
                            <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                        </div>
                        <div>
                            <label className={labelCls}>Source</label>
                            <select name="source" value={filters.source} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                {SOURCES.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Account Type</label>
                            <select name="type" value={filters.type} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                <option value="Cash">Cash</option>
                                <option value="Mobile Banking">Mobile Banking</option>
                                <option value="Bank">Bank</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>In / Out</label>
                            <select name="direction" value={filters.direction} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                <option value="in">Received (In)</option>
                                <option value="out">Payment (Out)</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Account</label>
                            <input
                                type="text"
                                name="account"
                                placeholder="Name / number / branch..."
                                value={filters.account}
                                onChange={handleFilterChange}
                                className={inputCls}
                            />
                        </div>
                        <div className="col-span-2">
                            <label className={labelCls}>Description</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="search"
                                    placeholder="Search name / invoice..."
                                    value={filters.search}
                                    onChange={handleFilterChange}
                                    className={`${inputCls} pr-8`}
                                />
                                {filters.search && (
                                    <button
                                        type="button"
                                        aria-label="Clear search"
                                        onClick={() => {
                                            setFilters((prev) => ({ ...prev, search: '' }));
                                            setCurrentPage(1);
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                                    >
                                        <FaTimes size={11} />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Day Book</span>
                            <span className="hidden sm:inline">Day Book Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">In: </span>
                                <span className="hidden sm:inline">Total In: </span>
                                ৳{fmt(totalIn)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Out: </span>
                                <span className="hidden sm:inline">Total Out: </span>
                                ৳{fmt(totalOut)}
                            </span>
                            <span className={`${chip} ${net < 0 ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'}`}>
                                <span className="sm:hidden">Net: </span>
                                <span className="hidden sm:inline">Net Effect: </span>
                                {net < 0 ? '-' : ''}৳{fmt(Math.abs(net))}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No transaction found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden space-y-1.5">
                                {current.map((r) => (
                                    <div key={r.id} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                        <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${r.isIn ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                        <div className="flex items-start gap-1.5">
                                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <SourcePill source={r.source} />
                                                    <span className="text-[10px] text-slate-500 whitespace-nowrap">{formatDate(r.ts)}</span>
                                                </div>
                                                <Desc text={r.description} className="text-[11.5px] font-semibold text-slate-800 leading-snug break-words" />
                                                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                    <TypePill type={r.accType} />
                                                    <span className="text-[10px] font-semibold text-slate-600 truncate">{r.accName}</span>
                                                </div>
                                                {(r.accNumber || r.accBranch) && (
                                                    <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                        {r.accNumber && (
                                                            <>
                                                                <span className="uppercase text-slate-400 font-bold">A/C: </span>
                                                                {r.accNumber}
                                                            </>
                                                        )}
                                                        {r.accBranch && (
                                                            <>
                                                                <span className="uppercase text-slate-400 font-bold ml-2">Br: </span>
                                                                {r.accBranch}
                                                            </>
                                                        )}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="shrink-0 w-[96px]">
                                                <div className={`rounded-md px-1.5 py-1 text-right ${r.isIn ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                                                    <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">{r.isIn ? 'In' : 'Out'}</p>
                                                    <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${r.isIn ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        {r.isIn ? '+' : '-'}৳{fmt(r.amount)}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1000px] text-left text-sm">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-3 py-3">#</th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Source</th>
                                            <th className="px-3 py-3">Account</th>
                                            <th className="px-3 py-3">Description</th>
                                            <th className="px-3 py-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => (
                                            <tr key={r.id} className="hover:bg-slate-50">
                                                <td className="px-3 py-3 text-slate-400">{start + i + 1}</td>
                                                <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{formatDate(r.ts)}</td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <SourcePill source={r.source} />
                                                </td>
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <TypePill type={r.accType} />
                                                        <span className="font-semibold text-slate-700 text-xs">{r.accName}</span>
                                                        {(r.accNumber || r.accBranch) && (
                                                            <p className="text-[11px] text-slate-500 flex items-center gap-x-2 flex-wrap">
                                                                {r.accNumber && (
                                                                    <span className="flex items-center gap-1">
                                                                        <FiHash className="w-3 h-3" /> {r.accNumber}
                                                                    </span>
                                                                )}
                                                                {r.accBranch && (
                                                                    <span className="flex items-center gap-1">
                                                                        <FiMapPin className="w-3 h-3" /> {r.accBranch}
                                                                    </span>
                                                                )}
                                                            </p>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 min-w-[260px]">
                                                    <Desc text={r.description} className="text-xs font-medium text-slate-700 space-y-0.5" />
                                                </td>
                                                <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${r.isIn ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                    <span className="inline-flex items-center gap-1">
                                                        {r.isIn ? <FiArrowDownLeft /> : <FiArrowUpRight />}
                                                        {r.isIn ? '+' : '-'}৳{fmt(r.amount)}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="px-1 py-1">
                                <Pager page={safePage} total={totalPages} onChange={handlePageChange} />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AcDayBookRepo;