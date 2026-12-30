import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaTimes, FaBook, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiDollarSign, FiSmartphone, FiCreditCard, FiHash, FiMapPin, FiArrowDownLeft, FiArrowUpRight } from 'react-icons/fi';
import { buildBatchCostMap, getBulkReturnEffect, getDamageReturnEffect } from '../../../Software/Account/AccountBalance';
// ProductUi path jodi alada hoy, ei line ta tomar folder onujayi thik koro
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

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

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const SOURCE_OPTIONS = [{ value: '', label: 'All' }, ...SOURCES.map((s) => ({ value: s, label: s }))];

const TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Cash', label: 'Cash' },
    { value: 'Mobile Banking', label: 'Mobile Banking' },
    { value: 'Bank', label: 'Bank' },
];

const DIRECTION_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'in', label: 'Received (In)' },
    { value: 'out', label: 'Payment (Out)' },
];

const SelectBox = ({ value, options, onChange, placeholder = 'All' }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    const cur = options.find((o) => o.value === value);
    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={`${inputCls} flex items-center justify-between text-left cursor-pointer`}
            >
                <span className={value === '' ? 'text-slate-500' : 'text-slate-800'}>{cur ? cur.label : placeholder}</span>
                <FaChevronDown size={11} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 max-h-60 overflow-y-auto">
                    {options.map((o) => (
                        <div
                            key={o.value}
                            onClick={() => {
                                onChange(o.value);
                                setOpen(false);
                            }}
                            className={`px-3 py-2.5 text-sm font-semibold cursor-pointer border-b border-slate-100 last:border-none hover:bg-brand-50 ${value === o.value ? 'bg-brand-50 text-brand-700' : 'text-slate-800'}`}
                        >
                            {o.label}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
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

const PRINT_COL_KEYS = ['date', 'invoice', 'source', 'account', 'description', 'amount', 'balance'];
const DEFAULT_PRINT_COLS = {
    date: true,
    invoice: true,
    source: true,
    account: true,
    description: true,
    amount: true,
    balance: true,
};

// column name er niche ekta soto dag: dag thakle print e ashbe, click korle on/off
const PrintTh = ({ on, onToggle, label, align = '', className = '', extra }) => (
    <th className={`px-3 py-3 ${align} ${className}`}>
        <button
            type="button"
            onClick={onToggle}
            title={on ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun'}
            className={`inline-block uppercase tracking-wide cursor-pointer select-none leading-tight pb-px border-b ${on ? 'border-brand-300' : 'border-transparent'}`}
        >
            {label}
        </button>
        {extra}
    </th>
);

const parseDesc = (text) => {
    let s = String(text || '');
    let invoice = '';
    const im = s.match(/\s*-?\s*\(?Invoice:\s*([^)\s]+)\)?/);
    if (im) {
        invoice = im[1];
        s = s.replace(im[0], '');
    }
    let phone = '';
    const pm = s.match(/\s*\((\+?\d[\d\s-]{5,})\)/);
    if (pm) {
        phone = pm[1].trim();
        s = s.replace(pm[0], '');
    }
    return { main: s.replace(/\s+/g, ' ').trim(), phone, invoice };
};

const Desc = ({ text, className = '' }) => {
    const { main, phone } = parseDesc(text);
    return (
        <div className={className}>
            <p>{main}</p>
            {phone && <p className="text-slate-500">{phone}</p>}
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
    const [selectedIds, setSelectedIds] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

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

        return list.sort((a, b) => toDayKey(b.ts).localeCompare(toDayKey(a.ts)) || (b.ord - a.ord) || (b.ts - a.ts));
    }, [data]);

    // ---------- Filters ----------
    const handleFilterChange = (e) => {
        setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };
    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = Object.values(filters).filter(Boolean).length;

    // ---------- Options (database থেকে: সব account / description) ----------
    const accountOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        (data.inv || []).forEach((i) => {
            const label = getLabel(i);
            if (!label || seen.has(label)) return;
            seen.add(label);
            out.push({
                key: `ac-${i._id}`,
                title: label,
                sub: i.accountType || '',
                raw: label,
            });
        });
        return out;
    }, [data.inv]);

    const descOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        const add = (v, sub) => {
            const x = String(v || '').trim();
            if (!x || seen.has(x.toLowerCase())) return;
            seen.add(x.toLowerCase());
            out.push({ key: `d-${x}`, title: x, sub: sub || '', raw: x });
        };
        (data.pur || []).forEach((p) => {
            add(p.company, 'Company');
            add(p.invoiceNo, 'Purchase Invoice');
        });
        (data.sales || []).forEach((s) => {
            add(s.customer, 'Customer');
            add(s.invoiceNo || s.orderNo, 'Sales Invoice');
        });
        (data.inc || []).forEach((i) => add(i.name, 'Income'));
        (data.exp || []).forEach((i) => add(i.name, 'Expense'));
        (data.rexp || []).forEach((i) => add(i.name, 'Route Expense'));
        return out;
    }, [data]);

    const accRows = useMemo(() => {
        const acc = filters.account.toLowerCase();
        const picked = (data.inv || []).find((i) => getLabel(i).toLowerCase() === acc);
        const list = rows.filter((r) => {
            if (filters.type && r.accType !== filters.type) return false;
            if (!acc) return true;
            if (picked) {
                const a = accOfItem(picked);
                if (r.accType !== a.accType) return false;
                if (a.accType === 'Cash') return true;
                return r.accNumber === a.accNumber && r.accBranch === a.accBranch && (a.accType !== 'Mobile Banking' || r.accName === a.accName);
            }
            return [r.accName, r.accNumber, r.accBranch].some((v) => String(v || '').toLowerCase().includes(acc));
        });
        let bal = 0;
        const out = [...list];
        for (let i = out.length - 1; i >= 0; i--) {
            bal = r2(bal + (out[i].isIn ? out[i].amount : -out[i].amount));
            out[i] = { ...out[i], balance: bal };
        }
        return out;
    }, [rows, filters.account, filters.type, data.inv]);

    const filtered = useMemo(() => {
        const search = filters.search.toLowerCase();
        return accRows.filter((r) => {
            const day = toDayKey(r.ts);
            if (filters.startDate && (!day || day < filters.startDate)) return false;
            if (filters.endDate && (!day || day > filters.endDate)) return false;
            if (filters.source && r.source !== filters.source) return false;
            if (filters.type && r.accType !== filters.type) return false;
            if (filters.direction === 'in' && !r.isIn) return false;
            if (filters.direction === 'out' && r.isIn) return false;
            if (search && !String(r.description || '').toLowerCase().includes(search)) return false;
            return true;
        });
    }, [accRows, filters]);

    const sortedRows = useMemo(() => (reversed ? [...filtered].reverse() : filtered), [filtered, reversed]);
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r.id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;

    const totalIn = r2(summaryRows.filter((r) => r.isIn).reduce((s, r) => s + r.amount, 0));
    const totalOut = r2(summaryRows.filter((r) => !r.isIn).reduce((s, r) => s + r.amount, 0));
    const net = r2(totalIn - totalOut);
    const sumSigned = (list) => r2(list.reduce((s, r) => s + (r.isIn ? r.amount : -r.amount), 0));
    const openingBal = filters.startDate ? sumSigned(accRows.filter((r) => toDayKey(r.ts) < filters.startDate)) : 0;
    const closingBal = sumSigned(accRows.filter((r) => !filters.endDate || toDayKey(r.ts) <= filters.endDate));
    const money = (v) => `${v < 0 ? '-' : ''}৳${fmt(Math.abs(v))}`;

    // ---------- Pagination ----------
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const printSource = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printRows = printSource.map((r) => {
        const d = parseDesc(r.description);
        return { ...r, printDate: formatDate(r.ts), invoice: d.invoice, descText: d.main, openingBal, closingBal };
    });

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.id));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaBook size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Day Book</h1>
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            aria-expanded={showFilters}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            <span className="hidden sm:inline">Filter & Search</span>
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <span className="text-xs font-medium text-brand-600">{showFilters ? 'Hide' : 'Show'}</span>
                        </button>
                        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2 ml-auto">
                            <WhatsAppButton page="acDayBookReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
                            <button
                                type="button"
                                onClick={() => setShowAll(true)}
                                className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${showAll ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'}`}
                            >
                                <FaListUl size={11} /> Show All
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowAll(false);
                                    setCurrentPage(1);
                                }}
                                disabled={!showAll}
                                title="Reset"
                                aria-label="Reset"
                                className="h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <FaUndoAlt size={10} /> <span className="hidden sm:inline">Reset</span>
                            </button>
                            <PrintButton page="acDayBookReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>
                    </div>

                    <div className={`${showFilters ? 'block' : 'hidden'} mt-4 pt-4 border-t border-slate-100`}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3">
                            <div>
                                <span className={labelCls}>Start Date</span>
                                <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                            </div>
                            <div>
                                <span className={labelCls}>End Date</span>
                                <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                            </div>
                            <div>
                                <span className={labelCls}>Source</span>
                                <SelectBox value={filters.source} options={SOURCE_OPTIONS} onChange={(v) => setFilter('source', v)} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Account Type</span>
                                <SelectBox value={filters.type} options={TYPE_OPTIONS} onChange={(v) => setFilter('type', v)} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>In / Out</span>
                                <SelectBox value={filters.direction} options={DIRECTION_OPTIONS} onChange={(v) => setFilter('direction', v)} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Account</span>
                                <ComboBox
                                    value={filters.account}
                                    placeholder="Search or select account..."
                                    options={matchOpts(accountOptions, filters.account)}
                                    emptyText="No account found"
                                    onType={(v) => setFilter('account', v)}
                                    onPick={(o) => setFilter('account', o.raw)}
                                    onClear={() => setFilter('account', '')}
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <span className={labelCls}>Description</span>
                                <ComboBox
                                    value={filters.search}
                                    placeholder="Search name / invoice..."
                                    options={matchOpts(descOptions, filters.search)}
                                    emptyText="No match found"
                                    onType={(v) => setFilter('search', v)}
                                    onPick={(o) => setFilter('search', o.raw)}
                                    onClear={() => setFilter('search', '')}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Day Book</span>
                            <span className="hidden sm:inline">Day Book Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {rows.length}
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                setReversed((v) => !v);
                                setCurrentPage(1);
                            }}
                            title={reversed ? 'Showing oldest first' : 'Showing newest first'}
                            aria-label="Reverse order"
                            className={`ml-auto lg:order-last h-8 px-2.5 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${reversed ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                        >
                            {reversed ? <FaSortAmountUp size={12} /> : <FaSortAmountDown size={12} />}
                            <span className="hidden sm:inline">{reversed ? 'Oldest' : 'Newest'}</span>
                        </button>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-slate-100 text-slate-700`}>Opening: {money(openingBal)}</span>
                            <span className={`${chip} bg-sky-50 text-sky-700`}>Closing: {money(closingBal)}</span>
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
                            {isSelectionMode && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="h-7 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                    Clear Selection ({selectedRows.length})
                                </button>
                            )}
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
                            <div className="hidden space-y-1.5">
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
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1000px] text-left text-xs [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-3 md:[&_td]:!px-3 md:[&_th]:!py-2 md:[&_td]:!py-2">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-3 py-3 w-[4%] text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isAllSelected}
                                                    onChange={handleSelectAll}
                                                    aria-label="Select all"
                                                    className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                />
                                            </th>
                                            <th className="px-3 py-3 w-[4%] hidden md:table-cell">#</th>
                                            <PrintTh label="Date" className="w-[10%]" on={printCols.date} onToggle={() => togglePrintCol('date')} />
                                            <PrintTh label="Source" className="w-[17%]" on={printCols.source} onToggle={() => togglePrintCol('source')} />
                                            <PrintTh label="Invoice" className="w-[13%]" on={printCols.invoice} onToggle={() => togglePrintCol('invoice')} />
                                            <PrintTh label="Account" className="w-[13%]" on={printCols.account} onToggle={() => togglePrintCol('account')} />
                                            <PrintTh label="Description" className="w-[29%]" on={printCols.description} onToggle={() => togglePrintCol('description')} />
                                            <PrintTh label="Debit" align="text-right" on={printCols.amount} onToggle={() => togglePrintCol('amount')} />
                                            <PrintTh label="Credit" align="text-right" on={printCols.amount} onToggle={() => togglePrintCol('amount')} />
                                            <PrintTh label="Balance" align="text-right" on={printCols.balance} onToggle={() => togglePrintCol('balance')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => (
                                            <tr key={r.id} className={selectedIds.includes(r.id) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                <td className="px-3 py-3 text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedIds.includes(r.id)}
                                                        onChange={() => handleSelectRow(r.id)}
                                                        aria-label="Select row"
                                                        className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                    />
                                                </td>
                                                <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                <td className="px-3 py-3 whitespace-nowrap text-[10px] md:text-xs font-medium text-slate-600">{formatDate(r.ts)}</td>
                                                <td className="px-3 py-3">
                                                    <SourcePill source={r.source} />
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap text-xs font-semibold text-slate-600">
                                                    {parseDesc(r.description).invoice || <span className="text-slate-300">—</span>}
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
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
                                                <td className="px-3 py-3">
                                                    <Desc text={r.description} className="text-xs font-medium text-slate-700 space-y-0.5" />
                                                </td>
                                                <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-emerald-600">
                                                    {r.isIn ? <span className="inline-flex items-center gap-1"><FiArrowDownLeft />৳{fmt(r.amount)}</span> : <span className="text-slate-300">—</span>}
                                                </td>
                                                <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-rose-600">
                                                    {!r.isIn ? <span className="inline-flex items-center gap-1"><FiArrowUpRight />৳{fmt(r.amount)}</span> : <span className="text-slate-300">—</span>}
                                                </td>
                                                <td className={`px-3 py-3 text-right font-extrabold whitespace-nowrap ${r.balance < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                                                    {money(r.balance)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {!showAll && (
                                <div className="px-1 py-1">
                                    <Pager page={safePage} total={totalPages} onChange={handlePageChange} />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AcDayBookRepo;