import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBook, FaBuilding, FaSortAmountDown, FaSortAmountUp, FaListUl, FaUndoAlt } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiPhone } from 'react-icons/fi';
import { inputCls, labelCls, Pager, ComboBox, DateInput } from '../../Product/ProductUi';

const API = 'http://localhost:5000';

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => Number(v || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const norm = (v) => String(v || '').trim().toLowerCase();
const sameCompany = (a, b) => norm(a) === norm(b);
const sumItems = (items) =>
    (items || []).reduce((s, it) => s + (Number(it.itemTotal ?? it.subtotal) || 0), 0);

const idTimeOf = (id) => {
    const t = parseInt(String(id || '').slice(0, 8), 16) * 1000;
    return isNaN(t) ? 0 : t;
};

const parseToLocalDate = (dateStr) => {
    if (!dateStr) return null;
    const str = String(dateStr);
    if (str.includes('T')) {
        const t = new Date(str);
        return isNaN(t) ? null : new Date(t.getFullYear(), t.getMonth(), t.getDate());
    }
    const datePart = str.split(',')[0].trim();
    if (datePart.includes('/')) {
        const [d, m, y] = datePart.split('/');
        if (!d || !m || !y) return null;
        return new Date(Number(y), Number(m) - 1, Number(d));
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(datePart)) {
        const [y, m, d] = datePart.split('-');
        return new Date(Number(y), Number(m) - 1, Number(d.slice(0, 2)));
    }
    const parsed = new Date(datePart);
    return isNaN(parsed) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const showDate = (raw) => {
    const d = parseToLocalDate(raw);
    if (!d) return raw ? String(raw) : 'N/A';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const rowTimeOf = (createdAt, id, dateRaw) => {
    if (createdAt) {
        const c = new Date(createdAt).getTime();
        if (!isNaN(c)) return c;
    }
    const it = idTimeOf(id);
    if (it > 0) return it;
    const d = parseToLocalDate(dateRaw);
    return d ? d.getTime() : 0;
};

const accountText = (method, acc = {}) => {
    if (method === 'Purchase Adjustment') return 'Adjusted in Purchase Bill';
    if (method === 'Bank') {
        const numBranch =
            (acc.accountNumber || '') + (acc.accountBranch ? ` (${acc.accountBranch})` : '');
        return [acc.bankName, numBranch.trim()].filter(Boolean).join('\n');
    }
    if (method === 'Mobile Banking') return [acc.accountName, acc.accountNumber].filter(Boolean).join(' - ');
    return acc.accountName || 'Cash';
};

const TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Opening', label: 'Opening Balance' },
    { value: 'Purchase', label: 'Purchase' },
    { value: 'Purchase Return', label: 'Purchase Return' },
    { value: 'Bulk Return', label: 'Bulk Return' },
    { value: 'Damage Return', label: 'Damage Return' },
    { value: 'Due Payment', label: 'Due Payment' },
];

const STATUS_OPTIONS = [
    { value: 'all', label: 'All' },
    { value: 'getpay', label: 'Get & Pay' },
    { value: 'get', label: 'Get' },
    { value: 'pay', label: 'Pay' },
    { value: 'none', label: 'None' },
];

const TYPE_TONE = {
    Opening: 'bg-slate-100 text-slate-700',
    Purchase: 'bg-brand-50 text-brand-700',
    'Purchase Return': 'bg-amber-50 text-amber-700',
    'Bulk Return': 'bg-violet-50 text-violet-700',
    'Damage Return': 'bg-rose-50 text-rose-700',
    'Due Payment': 'bg-emerald-50 text-emerald-700',
};

const EMPTY_FILTERS = { startDate: '', endDate: '', invoiceNo: '', type: '', status: 'all', accountMethod: 'all' };

const ACCOUNT_OPTIONS = [
    { value: 'all', label: 'All' },
    { value: 'Cash', label: 'Cash' },
    { value: 'Mobile Banking', label: 'Mobile Banking' },
    { value: 'Bank', label: 'Bank' },
];

const ACCOUNT_TONE = {
    Cash: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Mobile Banking': 'bg-violet-50 text-violet-700 border-violet-200',
    Bank: 'bg-sky-50 text-sky-700 border-sky-200',
    'Purchase Adjustment': 'bg-amber-50 text-amber-700 border-amber-200',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['date', 'invoice', 'type', 'account', 'debit', 'credit', 'pay', 'get'];
const DEFAULT_PRINT_COLS = {
    date: true,
    invoice: true,
    type: true,
    account: true,
    debit: true,
    credit: true,
    pay: true,
    get: true,
};

// column name er niche ekta soto dag: dag thakle print e ashbe, click korle on/off
const PrintTh = ({ on, onToggle, label, align = '', extra }) => (
    <th className={`px-3 py-3 ${align}`}>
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

const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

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

const TypePill = ({ type }) => (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${TYPE_TONE[type] || 'bg-slate-100 text-slate-700'}`}>
        {type}
    </span>
);

const Amt = ({ value, tone }) => (
    <span className={`font-extrabold whitespace-nowrap ${num(value) !== 0 ? tone : 'text-slate-300'}`}>
        {num(value) < 0 ? '-' : ''}৳{fmt(Math.abs(num(value)))}
    </span>
);

const PurCompanyLedgerRepo = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const [purchases, setPurchases] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damageReturns, setDamageReturns] = useState([]);
    const [duePayments, setDuePayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // company selector
    const [query, setQuery] = useState('');
    const [selectedCompany, setSelectedCompany] = useState('');
    const [selectedPhone, setSelectedPhone] = useState('');

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
    const [selectedIds, setSelectedIds] = useState([]);
    const [reversed, setReversed] = useState(false);
    const [showAll, setShowAll] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [pRes, cRes, bRes, dRes, dpRes] = await Promise.all([
                fetch(`${API}/purchase`),
                fetch(`${API}/company`),
                fetch(`${API}/purchase-bulk-return`),
                fetch(`${API}/damage-return`),
                fetch(`${API}/purchase-due-payment`),
            ]);
            const pData = await pRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const bData = await bRes.json().catch(() => []);
            const dData = await dRes.json().catch(() => []);
            const dpData = await dpRes.json().catch(() => []);
            setPurchases(Array.isArray(pData) ? pData : []);
            setCompanies(Array.isArray(cData) ? cData : []);
            setBulkReturns(Array.isArray(bData) ? bData : []);
            setDamageReturns(Array.isArray(dData) ? dData : []);
            setDuePayments(Array.isArray(dpData) ? dpData : []);
        } catch (error) {
            console.error('Error fetching company ledger data:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load, location.pathname]);

    useEffect(() => {
        setCurrentPage(1);
        setSelectedIds([]);
        setFilters(EMPTY_FILTERS);
    }, [selectedCompany, selectedPhone]);

    // ---------- Company options ----------
    const companyOptions = useMemo(() => {
        const list = [];
        const seen = new Set();
        const known = new Set();
        const put = (n, ph = '') => {
            const name = String(n || '').trim();
            const phone = String(ph || '').trim();
            const k = `${name.toLowerCase()}|${phone}`;
            if (name && !seen.has(k)) {
                seen.add(k);
                list.push({ key: k, title: name, sub: phone ? `📞 ${phone}` : '', raw: { name, phone } });
            }
        };
        companies.forEach((c) => {
            put(c.businessName, c.contactNumber);
            known.add(norm(c.businessName));
        });
        const putExtra = (n) => {
            const name = String(n || '').trim();
            if (name && !known.has(name.toLowerCase())) {
                known.add(name.toLowerCase());
                put(name, '');
            }
        };
        duePayments.forEach((d) => putExtra(d.company));
        purchases.forEach((p) => putExtra(p.company));
        bulkReturns.forEach((b) => putExtra(b.company));
        damageReturns.forEach((d) => putExtra(d.company));
        return list;
    }, [companies, purchases, bulkReturns, damageReturns, duePayments]);

    const companyInfo = companies.find(
        (c) =>
            sameCompany(c.businessName, selectedCompany) &&
            (!selectedPhone || String(c.contactNumber || '').trim() === selectedPhone)
    );

    const hasCompany = !!selectedCompany;

    // ---------- Ledger rows (Company Account er hisab er moto, kintu ekta ekta kore) ----------
    const allRows = useMemo(() => {
        if (!hasCompany) return [];

        const keep = (n, ph) =>
            !sameCompany(n, selectedCompany) ||
            !selectedPhone ||
            !String(ph || '').trim() ||
            String(ph).trim() === selectedPhone;
        const same = (a) => sameCompany(a, selectedCompany);
        const isRecv = (p) => p.receiveStatus === 'Received' || p.receiveStatus === 'Yes';

        const pList = purchases.filter((p) => keep(p.company, p.phone));
        const bList = bulkReturns.filter((b) => keep(b.company, b.phone));
        const dList = damageReturns.filter((d) => keep(d.company, d.phone));
        const dpList = duePayments.filter((d) => keep(d.company, d.companyContact));

        const out = [];

        // 1) Opening balance
        const openAmt = r2(num(companyInfo?.openingBalance));
        const openType = norm(companyInfo?.openingBalanceType);
        if (openAmt > 0 && (openType === 'pay' || openType === 'get')) {
            const isPay = openType === 'pay';
            out.push({
                key: 'opening',
                dateRaw: '',
                dateLabel: 'Opening',
                time: 0,
                invoiceNo: 'Opening',
                type: 'Opening',
                account: '—',
                debit: isPay ? openAmt : 0,
                credit: isPay ? 0 : openAmt,
                pay: isPay ? openAmt : 0,
                get: isPay ? 0 : openAmt,
                nav: null,
            });
        }

        // 2) Purchase (payment thaka purchase)
        pList.forEach((p) => {
            if (!same(p.company)) return;
            if (p.paidAmount === undefined || p.paidAmount === null || p.paidAmount === '' || !p.paymentMethod) return;
            const prev = num(p.previousBalanceAmount);
            let payable = num(p.payableAmount);
            if (p.previousBalanceType === 'Due') payable -= prev;
            else if (p.previousBalanceType === 'Get') payable += prev;
            const paid = num(p.paidAmount);
            const recvd = isRecv(p);
            let debit = 0;
            let credit = 0;
            let pay = 0;
            let get = 0;
            if (num(p.payableAmount) < 0) {
                debit = (recvd ? Math.max(payable, 0) : 0) + paid;
                credit = Math.max(-payable, 0);
                pay = (recvd ? Math.max(payable, 0) : 0) + paid;
                get = Math.max(-payable, 0);
            } else {
                if (recvd) {
                    if (payable >= 0) debit = payable;
                    else credit = -payable;
                }
                credit += paid;
                pay = recvd ? Math.max(payable - paid, 0) : 0;
                get = recvd ? Math.max(paid - payable, 0) : paid;
            }
            const dateRaw = p.paymentDate || p.receiveDate || p.purchaseDate || '';
            out.push({
                key: `pu-${p._id}`,
                dateRaw,
                time: p.paymentDate && !isNaN(new Date(p.paymentDate).getTime()) ? new Date(p.paymentDate).getTime() : idTimeOf(p._id),
                invoiceNo: p.invoiceNo,
                type: 'Purchase',
                account: accountText(p.paymentMethod, p.paymentAccount || {}),
                method: p.paymentMethod || '',
                debit: r2(debit),
                credit: r2(credit),
                pay: r2(pay),
                get: r2(get),
                nav: { path: `/purchase-details/${p._id}` },
            });
        });

        // 3) Purchase return
        pList.forEach((order) => {
            if (!same(order.company)) return;
            (order.returnHistory || []).forEach((ret) => {
                if ((ret.status || 'Approved') === 'Pending') return;
                const amt = num(ret.totalReturnAmount);
                const rec = ret.payment ? num(ret.payment.amount) : 0;
                const createdMs = ret.createdAt ? new Date(ret.createdAt).getTime() : NaN;
                const idMatch = String(ret.returnId || '').match(/\d{13}/);
                const d = parseToLocalDate(ret.returnDate);
                const time = !isNaN(createdMs) ? createdMs : idMatch ? Number(idMatch[0]) : d ? d.getTime() : 0;
                out.push({
                    key: `pr-${order._id}-${ret.returnId}`,
                    dateRaw: ret.returnDate,
                    time,
                    invoiceNo: order.invoiceNo,
                    type: 'Purchase Return',
                    account: ret.payment ? accountText(ret.payment.method, ret.payment.account || {}) : '—',
                    method: ret.payment?.method || '',
                    debit: r2(-amt),
                    credit: r2(-rec),
                    pay: r2(Math.max(rec - amt, 0)),
                    get: r2(Math.max(amt - rec, 0)),
                    nav: { path: `/purchase-return-view/${order._id}?returnId=${ret.returnId}` },
                });
            });
        });

        // 4) Bulk return
        bList.forEach((b) => {
            if (!same(b.company)) return;
            if (b.fromPurchase !== true && (b.status || 'Approved') === 'Pending') return;
            const fromPurchase = b.fromPurchase === true;
            const adj = fromPurchase
                ? num(pList.find((p) => String(p._id) === String(b.purchaseId))?.returnAdjustmentAmount)
                : 0;
            const amt = num(b.returnAmount);
            const rec = adj > 0 ? adj : b.payment ? num(b.payment.amount) : 0;
            const debit = adj > 0 ? -Math.max(amt - adj, 0) : -amt;
            const credit = adj > 0 ? 0 : -(b.payment ? num(b.payment.amount) : 0);
            out.push({
                key: `br-${b._id}`,
                dateRaw: b.returnDate,
                time: rowTimeOf(b.createdAt, b._id, b.returnDate),
                invoiceNo: b.invoiceNo,
                type: 'Bulk Return',
                account: adj > 0 ? 'Adjusted in Purchase Bill' : b.payment ? accountText(b.payment.method, b.payment.account || {}) : '—',
                method: adj > 0 ? 'Purchase Adjustment' : b.payment?.method || '',
                debit: r2(debit),
                credit: r2(credit),
                pay: r2(Math.max(rec - amt, 0)),
                get: r2(Math.max(amt - rec, 0)),
                nav:
                    fromPurchase && b.purchaseId
                        ? { path: `/purchase-details/${b.purchaseId}`, state: { scrollToReturn: true } }
                        : { path: `/purchase-bulk-return-view/${b._id}` },
            });
        });

        // 5) Damage return (standalone, Approved)
        dList.forEach((d) => {
            if (!same(d.company)) return;
            if (d.status !== 'Approved') return;
            const amt = num(d.damageAmount) || num(d.returnAmount) || sumItems(d.items);
            const rec = d.payment ? num(d.payment.amount) : 0;
            out.push({
                key: `dr-${d._id}`,
                dateRaw: d.returnDate,
                time: rowTimeOf(d.createdAt, d._id, d.returnDate),
                invoiceNo: d.invoiceNo,
                type: 'Damage Return',
                account: d.payment ? accountText(d.payment.method, d.payment.account || {}) : '—',
                method: d.payment?.method || '',
                debit: r2(-amt),
                credit: r2(-rec),
                pay: r2(Math.max(rec - amt, 0)),
                get: r2(Math.max(amt - rec, 0)),
                nav: { path: `/damage-return-details/${d._id}` },
            });
        });

        // 6) Damage return (purchase theke)
        pList.forEach((p) => {
            if (!same(p.company)) return;
            if (!isRecv(p)) return;
            if (!(p.damageItems || []).length) return;
            if (!(num(p.damageAdjustmentAmount) > 0 || p.damageStatus === 'Approved')) return;
            const amt = sumItems(p.damageItems);
            const adj = num(p.damageAdjustmentAmount);
            const dateRaw = p.receiveDate || p.purchaseDate;
            out.push({
                key: `pd-${p._id}`,
                dateRaw,
                time: rowTimeOf(p.damageAt || p.createdAt, p._id, dateRaw),
                invoiceNo: p.invoiceNo,
                type: 'Damage Return',
                account: adj > 0 ? 'Adjusted in Purchase Bill' : '—',
                method: adj > 0 ? 'Purchase Adjustment' : '',
                debit: r2(-Math.max(amt - adj, 0)),
                credit: 0,
                pay: r2(Math.max(adj - amt, 0)),
                get: r2(Math.max(amt - adj, 0)),
                nav: { path: `/purchase-details/${p._id}`, state: { scrollTo: 'damage-products-section' } },
            });
        });

        // 7) Company due payment
        dpList.forEach((d) => {
            if (!same(d.company)) return;
            const amt = r2(num(d.amount));
            const isGet = d.type === 'Get' || d.status === 'Get' || d.paymentAccount?.dueType === 'Get';
            out.push({
                key: `dp-${d._id}`,
                dateRaw: d.date,
                time: idTimeOf(d._id) || (parseToLocalDate(d.date)?.getTime() || 0),
                invoiceNo: d.invoiceNo || '',
                type: 'Due Payment',
                account: accountText(d.paymentMethod, d.paymentAccount || {}),
                method: d.paymentMethod || '',
                debit: isGet ? amt : 0,
                credit: isGet ? 0 : amt,
                pay: isGet ? amt : 0,
                get: isGet ? 0 : amt,
                nav: null,
            });
        });

        return out.sort((a, b) => b.time - a.time);
    }, [hasCompany, selectedCompany, selectedPhone, companyInfo, purchases, bulkReturns, damageReturns, duePayments]);

    // ---------- Invoice options ----------
    const invoiceOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        allRows.forEach((r) => {
            const v = String(r.invoiceNo || '');
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({ key: v, title: v, value: v });
        });
        return out.slice(0, 100);
    }, [allRows]);

    // ---------- Filtering ----------
    const filteredRows = useMemo(() => {
        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;
        return allRows.filter((r) => {
            if (st || en) {
                const d = parseToLocalDate(r.dateRaw);
                if (!d) return false;
                if (st && d < st) return false;
                if (en && d > en) return false;
            }
            if (filters.invoiceNo && !String(r.invoiceNo || '').toLowerCase().includes(filters.invoiceNo.toLowerCase())) return false;
            if (filters.type && r.type !== filters.type) return false;
            if (filters.accountMethod !== 'all' && r.method !== filters.accountMethod) return false;
            if (filters.status === 'get' && !(r.get > 0)) return false;
            if (filters.status === 'pay' && !(r.pay > 0)) return false;
            if (filters.status === 'getpay' && !(r.get > 0 || r.pay > 0)) return false;
            if (filters.status === 'none' && (r.get > 0 || r.pay > 0)) return false;
            return true;
        });
    }, [allRows, filters]);

    // ---------- Pagination ----------
    const sortedRows = useMemo(() => (reversed ? [...filteredRows].reverse() : filteredRows), [filteredRows, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const handlePageChange = (p) => {
        if (p >= 1 && p <= totalPages) setCurrentPage(p);
    };

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.key));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.key);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    // ---------- Summary ----------
    const selectedRows = filteredRows.filter((r) => selectedIds.includes(r.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRows;
    const hasActiveFilter =
        [filters.startDate, filters.endDate, filters.invoiceNo, filters.type].some(Boolean) ||
        filters.status !== 'all' ||
        filters.accountMethod !== 'all';
    const printSource = isSelectionMode
        ? sortedRows.filter((r) => selectedIds.includes(r.key))
        : showAll || hasActiveFilter
            ? sortedRows
            : current;
    const printRows = printSource.map((r) => ({
        ...r,
        company: selectedCompany,
        printDate: r.dateLabel || showDate(r.dateRaw),
    }));
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const sDebit = r2(summaryRows.reduce((s, r) => s + r.debit, 0));
    const sCredit = r2(summaryRows.reduce((s, r) => s + r.credit, 0));
    const sPay = r2(summaryRows.reduce((s, r) => s + r.pay, 0));
    const sGet = r2(summaryRows.reduce((s, r) => s + r.get, 0));

    // ---------- Handlers ----------
    const setFilter = (key, value) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount =
        [filters.startDate, filters.endDate, filters.invoiceNo, filters.type].filter(Boolean).length +
        (filters.status !== 'all' ? 1 : 0) +
        (filters.accountMethod !== 'all' ? 1 : 0);

    const handleSelectCompany = (o) => {
        setSelectedCompany(o.raw.name);
        setSelectedPhone(o.raw.phone || '');
        setQuery(o.raw.name);
    };
    const handleClearCompany = () => {
        setSelectedCompany('');
        setSelectedPhone('');
        setQuery('');
    };
    const handleQuery = (v) => {
        setQuery(v);
        if (selectedCompany) {
            setSelectedCompany('');
            setSelectedPhone('');
        }
    };

    const goInvoice = (r) => {
        if (!r.nav) return;
        navigate(r.nav.path, r.nav.state ? { state: r.nav.state } : undefined);
    };

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="relative z-20 bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaBook size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight whitespace-nowrap">Purchase Company Ledger</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Company select করে লেনদেনের হিসাব দেখুন
                            </p>
                        </div>
                    </div>
                    <div className="ml-auto order-last basis-full sm:order-none sm:basis-auto sm:w-80 lg:w-96">
                        <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0">
                                <ComboBox
                                    value={query}
                                    placeholder="Select company (search by name or phone)..."
                                    options={matchOpts(companyOptions, query)}
                                    emptyText="No company found"
                                    onType={handleQuery}
                                    onPick={handleSelectCompany}
                                    onClear={handleClearCompany}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => load(true)}
                                aria-label="Refresh"
                                className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                                <FaSyncAlt size={12} className={refreshing || loading ? 'animate-spin' : ''} />
                                <span className="hidden sm:inline">Refresh</span>
                            </button>
                        </div>
                        {hasCompany && (
                            <div className="mt-1.5 px-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-500">
                                <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                                    <FaBuilding className="text-brand-600" size={10} /> {selectedCompany}
                                </span>
                                {(companyInfo?.contactNumber || selectedPhone) && (
                                    <span className="inline-flex items-center gap-1">
                                        <FiPhone className="w-2.5 h-2.5 text-slate-400" /> {companyInfo?.contactNumber || selectedPhone}
                                    </span>
                                )}
                                {companyInfo?.address && <span className="break-words max-w-full">📍 {companyInfo.address}</span>}
                            </div>
                        )}
                    </div>
                </div>

                {/* Company select + Filter */}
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
                            <WhatsAppButton page="purCompanyLedgerReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="purCompanyLedgerReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>
                    </div>

                    {hasCompany && (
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
                                    <span className={labelCls}>Invoice Number</span>
                                    <ComboBox
                                        value={filters.invoiceNo}
                                        placeholder="Search or select invoice..."
                                        options={matchOpts(invoiceOptions, filters.invoiceNo)}
                                        emptyText="No invoice found"
                                        onType={(v) => setFilter('invoiceNo', v)}
                                        onPick={(o) => setFilter('invoiceNo', o.value)}
                                        onClear={() => setFilter('invoiceNo', '')}
                                    />
                                </div>
                                <div>
                                    <span className={labelCls}>Type</span>
                                    <SelectBox value={filters.type} options={TYPE_OPTIONS} onChange={(v) => setFilter('type', v)} placeholder="All" />
                                </div>
                                <div>
                                    <span className={labelCls}>Account</span>
                                    <SelectBox value={filters.accountMethod} options={ACCOUNT_OPTIONS} onChange={(v) => setFilter('accountMethod', v)} placeholder="All" />
                                </div>
                                <div>
                                    <span className={labelCls}>Status</span>
                                    <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setFilter('status', v)} placeholder="All" />
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {!hasCompany ? (
                    <div className="bg-white rounded-2xl border border-slate-200 text-center py-16 text-slate-400 text-sm">
                        Select a company to see the ledger
                    </div>
                ) : (
                    <>

                        {/* List */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                            <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                                <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                                    <span className="sm:hidden">Ledger</span>
                                    <span className="hidden sm:inline">Company Ledger</span>
                                </h2>
                                <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                                    {filteredRows.length} of {allRows.length}
                                </span>
                                <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                                    <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                        {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                                    </span>
                                    <span className={`${chip} bg-amber-50 text-amber-700`}>
                                        <span className="sm:hidden">Debit: </span>
                                        <span className="hidden sm:inline">Total Debit: </span>
                                        {sDebit < 0 ? '-' : ''}৳{fmt(Math.abs(sDebit))}
                                    </span>
                                    <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                        <span className="sm:hidden">Credit: </span>
                                        <span className="hidden sm:inline">Total Credit: </span>
                                        {sCredit < 0 ? '-' : ''}৳{fmt(Math.abs(sCredit))}
                                    </span>
                                    <span className={`${chip} bg-sky-50 text-sky-700`}>
                                        <span className="sm:hidden">Get: </span>
                                        <span className="hidden sm:inline">Get Amount: </span>
                                        ৳{fmt(sGet)}
                                    </span>
                                    <span className={`${chip} bg-rose-50 text-rose-700`}>
                                        <span className="sm:hidden">Pay: </span>
                                        <span className="hidden sm:inline">Pay Amount: </span>
                                        ৳{fmt(sPay)}
                                    </span>
                                </div>
                                {isSelectionMode && (
                                    <button
                                        type="button"
                                        onClick={() => setSelectedIds([])}
                                        className="ml-auto lg:order-last h-7 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                    >
                                        Clear Selection ({selectedRows.length})
                                    </button>
                                )}
                                <div className={`${isSelectionMode ? '' : 'ml-auto'} lg:order-last flex items-center gap-1 sm:gap-2`}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setReversed((v) => !v);
                                            setCurrentPage(1);
                                        }}
                                        title={reversed ? 'Showing oldest first' : 'Showing newest first'}
                                        aria-label="Reverse order"
                                        className={`h-8 px-2.5 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${reversed ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                                    >
                                        {reversed ? <FaSortAmountUp size={12} /> : <FaSortAmountDown size={12} />}
                                        <span className="hidden sm:inline">{reversed ? 'Oldest' : 'Newest'}</span>
                                    </button>
                                </div>
                            </div>

                            {loading ? (
                                <div className="space-y-3">
                                    {Array.from({ length: 5 }).map((_, i) => (
                                        <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                                    ))}
                                </div>
                            ) : filteredRows.length === 0 ? (
                                <div className="text-center py-16 text-slate-400 text-sm">No records found!</div>
                            ) : (
                                <>
                                    <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                        <table className="w-full text-left text-xs [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2.5">
                                            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                                <tr>
                                                    <th className="px-3 py-3 w-10 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={isAllSelected}
                                                            onChange={handleSelectAll}
                                                            aria-label="Select all"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </th>
                                                    <th className="px-3 py-3 hidden md:table-cell">#</th>
                                                    <PrintTh label="Date" on={printCols.date} onToggle={() => togglePrintCol('date')} />
                                                    <PrintTh label="Invoice" on={printCols.invoice} onToggle={() => togglePrintCol('invoice')} />
                                                    <PrintTh label="Type" on={printCols.type} onToggle={() => togglePrintCol('type')} />
                                                    <PrintTh label="Account" on={printCols.account} onToggle={() => togglePrintCol('account')} />
                                                    <PrintTh label="Debit" align="text-right" on={printCols.debit} onToggle={() => togglePrintCol('debit')} />
                                                    <PrintTh label="Credit" align="text-right" on={printCols.credit} onToggle={() => togglePrintCol('credit')} />
                                                    <PrintTh label="Pay" align="text-right" on={printCols.pay} onToggle={() => togglePrintCol('pay')} />
                                                    <PrintTh label="Get" align="text-right" on={printCols.get} onToggle={() => togglePrintCol('get')} />
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                                {current.map((r, i) => (
                                                    <tr key={r.key} className={selectedIds.includes(r.key) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                        <td className="px-3 py-3 text-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedIds.includes(r.key)}
                                                                onChange={() => handleSelectRow(r.key)}
                                                                aria-label="Select row"
                                                                className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                            />
                                                        </td>
                                                        <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                        <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">
                                                            {r.dateLabel || showDate(r.dateRaw)}
                                                        </td>
                                                        <td className="px-3 py-3 whitespace-nowrap">
                                                            {r.nav && r.invoiceNo ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => goInvoice(r)}
                                                                    className="inline-block bg-brand-50 text-brand-700 px-1.5 py-0.5 rounded-md text-xs font-semibold hover:underline cursor-pointer"
                                                                >
                                                                    {r.invoiceNo}
                                                                </button>
                                                            ) : (
                                                                <span className="text-xs font-semibold text-slate-600">
                                                                    {r.invoiceNo || <span className="text-slate-300">—</span>}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-3 whitespace-nowrap">
                                                            <TypePill type={r.type} />
                                                        </td>
                                                        <td className="px-3 py-3 text-xs text-slate-600">
                                                            {r.method && (
                                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${ACCOUNT_TONE[r.method] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                                                                    {r.method === 'Purchase Adjustment' ? 'Adjustment' : r.method}
                                                                </span>
                                                            )}
                                                            <div className={`whitespace-pre-line ${r.method ? 'mt-1' : ''}`}>{r.account}</div>
                                                        </td>
                                                        <td className="px-3 py-3 text-right">
                                                            <Amt value={r.debit} tone="text-amber-600" />
                                                        </td>
                                                        <td className="px-3 py-3 text-right">
                                                            <Amt value={r.credit} tone="text-emerald-600" />
                                                        </td>
                                                        <td className="px-3 py-3 text-right">
                                                            <Amt value={r.pay} tone="text-rose-600" />
                                                        </td>
                                                        <td className="px-3 py-3 text-right">
                                                            <Amt value={r.get} tone="text-sky-600" />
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
                    </>
                )}
            </div>
        </div>
    );
};

export default PurCompanyLedgerRepo;