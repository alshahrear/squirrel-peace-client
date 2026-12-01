// PurCompanyLedgerRepo.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBook } from 'react-icons/fa';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    company: '',
    companyContact: '',
    source: '',
    method: '',
    account: '',
    dueStatus: '',
};

const sumItems = (items) =>
    (items || []).reduce((s, it) => s + (Number(it.itemTotal ?? it.subtotal) || 0), 0);

const idTimeOf = (id) => {
    const t = parseInt(String(id || '').slice(0, 8), 16) * 1000;
    return isNaN(t) ? 0 : t;
};

const parseToLocalDate = (dateStr) => {
    if (!dateStr) return null;
    const datePart = String(dateStr).split(',')[0].trim();
    if (datePart.includes('/')) {
        const [d, m, y] = datePart.split('/');
        if (!d || !m || !y) return null;
        return new Date(Number(y), Number(m) - 1, Number(d));
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(datePart)) {
        const [y, m, d] = datePart.slice(0, 10).split('-');
        return new Date(Number(y), Number(m) - 1, Number(d));
    }
    const parsed = new Date(datePart);
    return isNaN(parsed) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

// Shudhu date dekhabe (time chara)
const fmtDateOnly = (v) => {
    if (!v) return '';
    if (/^\d{4}-\d{2}-\d{2}T/.test(String(v))) {
        const d = new Date(v);
        if (isNaN(d)) return String(v);
        return d.toLocaleString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    }
    const d = parseToLocalDate(v);
    if (!d) return String(v).split(',')[0].trim();
    return d.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

// ISO hole format kore dekhabe, noyto jemon ase temon
const fmtDateTime = (v) => {
    if (!v) return '';
    if (/^\d{4}-\d{2}-\d{2}T/.test(String(v))) {
        const d = new Date(v);
        if (isNaN(d)) return String(v);
        return d.toLocaleString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
    }
    return String(v);
};

const getTime = (v) => {
    if (!v) return 0;
    if (/^\d{4}-\d{2}-\d{2}T/.test(String(v))) {
        const t = new Date(v).getTime();
        return isNaN(t) ? 0 : t;
    }
    const d = parseToLocalDate(v);
    return d ? d.getTime() : 0;
};

const rowTimeOf = (createdAt, id, dateVal) => {
    if (createdAt) {
        const c = new Date(createdAt).getTime();
        if (!isNaN(c)) return c;
    }
    const it = idTimeOf(id);
    if (it > 0) return it;
    return getTime(dateVal);
};

const accountLabel = (method, acc = {}) => {
    if (method === 'Purchase Adjustment') return 'Adjusted in Purchase Bill';
    if (method === 'Bank') {
        return (
            [acc.bankName, acc.accountNumber].filter(Boolean).join(' - ') +
            (acc.accountBranch ? ` (${acc.accountBranch})` : '')
        );
    }
    if (method === 'Mobile Banking') return [acc.accountName, acc.accountNumber].filter(Boolean).join(' - ');
    return acc.accountName || 'Cash';
};

const SOURCES = ['Purchase', 'Purchase Return', 'Bulk Return', 'Damage Return', 'Due Payment'];

const SOURCE_BADGE = {
    'Purchase': 'bg-indigo-50 text-indigo-700',
    'Purchase Return': 'bg-orange-50 text-orange-700',
    'Bulk Return': 'bg-violet-50 text-violet-700',
    'Damage Return': 'bg-rose-50 text-rose-700',
    'Due Payment': 'bg-emerald-50 text-emerald-700',
};

const SOURCE_BAR = {
    'Purchase': 'bg-indigo-500',
    'Purchase Return': 'bg-orange-500',
    'Bulk Return': 'bg-violet-500',
    'Damage Return': 'bg-rose-500',
    'Due Payment': 'bg-emerald-500',
};

const SourcePill = ({ source }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${SOURCE_BADGE[source] || 'bg-slate-100 text-slate-600'}`}
    >
        {source}
    </span>
);

const Dash = () => <span className="text-slate-300 font-semibold">—</span>;

// Amount cell (desktop table)
const Amt = ({ v, cls, always = false }) =>
    v > 0 || always ? <span className={cls}>৳{fmt(v)}</span> : <Dash />;

// Mobile e ছোট amount box
const MiniAmt = ({ label, value, cls, always = false }) => (
    <div className="flex items-center justify-between gap-3 leading-tight">
        <span className="text-[8.5px] font-bold text-slate-400 uppercase">{label}</span>
        <span className={`text-[12px] font-bold whitespace-nowrap ${value > 0 || always ? cls : 'text-slate-300'}`}>
            {value > 0 || always ? `৳${fmt(value)}` : '—'}
        </span>
    </div>
);

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const SOURCE_OPTIONS = [{ value: '', label: 'All' }, ...SOURCES.map((s) => ({ value: s, label: s }))];

const DUE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Due', label: 'Has Due' },
    { value: 'NoDue', label: 'Fully Paid' },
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

const PurCompanyLedgerRepo = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const [purchases, setPurchases] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damageReturns, setDamageReturns] = useState([]);
    const [duePayments, setDuePayments] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [investments, setInvestments] = useState([]);
    const [loading, setLoading] = useState(true);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const [pRes, cRes, bRes, dRes, dpRes, iRes] = await Promise.all([
                fetch('http://localhost:5000/purchase'),
                fetch('http://localhost:5000/company'),
                fetch('http://localhost:5000/purchase-bulk-return'),
                fetch('http://localhost:5000/damage-return'),
                fetch('http://localhost:5000/purchase-due-payment'),
                fetch('http://localhost:5000/investment'),
            ]);
            const pData = await pRes.json();
            const cData = await cRes.json();
            const bData = await bRes.json();
            const dData = await dRes.json();
            const dpData = await dpRes.json();
            const iData = await iRes.json().catch(() => []);
            setPurchases(Array.isArray(pData) ? pData : []);
            setCompanies(Array.isArray(cData) ? cData : []);
            setInvestments(Array.isArray(iData) ? iData : []);
            setBulkReturns(Array.isArray(bData) ? bData : []);
            setDamageReturns(Array.isArray(dData) ? dData : []);
            setDuePayments(Array.isArray(dpData) ? dpData : []);
        } catch (error) {
            console.error('Error fetching ledger data:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load, location.pathname]);

    const setF = (patch) => {
        setFilters((prev) => ({ ...prev, ...patch }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setF({ [e.target.name]: e.target.value });
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = [
        filters.startDate,
        filters.endDate,
        filters.invoiceNo,
        filters.company,
        filters.source,
        filters.method,
        filters.account,
        filters.dueStatus,
    ].filter(Boolean).length;

    // ===== Build rows (sob source) =====
    const rows = useMemo(() => {
        const phoneByName = new Map();
        companies.forEach((c) => phoneByName.set((c.businessName || '').trim().toLowerCase(), c.contactNumber || ''));
        const getPhoneByName = (name) => phoneByName.get((name || '').trim().toLowerCase()) || '';

        // Return type row: company amake dibe (Receivable), ami pabo (Receive)
        const makeRow = (base, amt, payment) => {
            const received = payment ? n(payment.amount) : 0;
            return {
                ...base,
                phone: base.phone || getPhoneByName(base.company),
                method: payment?.method || '',
                account: payment ? accountLabel(payment.method, payment.account || {}) : '',
                payable: 0,
                receivable: amt,
                paid: 0,
                received,
                pay: Math.max(r2(received - amt), 0),
                get: Math.max(r2(amt - received), 0),
            };
        };

        // 1) Purchase payments
        const purchaseRows = purchases
            .filter((p) => p.paidAmount !== undefined && p.paidAmount !== null && p.paidAmount !== '' && n(p.paidAmount) > 0)
            .map((p) => {
                const payDate = p.paymentDate || p.receiveDate || p.purchaseDate || '';
                const fullPayable = n(p.payableAmount);
                const paidRaw = n(p.paidAmount);
                const isRecv = p.receiveStatus === 'Received' || p.receiveStatus === 'Yes';
                const isReceivable = fullPayable < 0;
                const payAmt = isReceivable
                    ? Math.max(r2(paidRaw + fullPayable), 0)
                    : !isRecv ? 0 : Math.max(r2(fullPayable - paidRaw), 0);
                const getAmt = isReceivable
                    ? Math.max(r2(-fullPayable - paidRaw), 0)
                    : !isRecv ? paidRaw : Math.max(r2(paidRaw - fullPayable), 0);
                return {
                    rowId: `p-${p._id}`,
                    source: 'Purchase',
                    nav: { path: `/purchase-details/${p._id}`, state: { fromReport: true } },
                    payDate,
                    payTime: getTime(payDate) || idTimeOf(p._id),
                    editedAt: p.paymentEditedAt || '',
                    invoiceNo: p.invoiceNo,
                    company: p.company || '',
                    phone: p.companyContact || p.phone || getPhoneByName(p.company),
                    method: p.paymentMethod || '',
                    account: accountLabel(p.paymentMethod, p.paymentAccount || {}),
                    payable: isReceivable ? 0 : fullPayable,
                    receivable: isReceivable ? -fullPayable : 0,
                    paid: isReceivable ? 0 : paidRaw,
                    received: isReceivable ? paidRaw : 0,
                    pay: payAmt,
                    get: getAmt,
                };
            });

        // 2) Purchase return
        const purReturnRows = [];
        purchases.forEach((order) => {
            (order.returnHistory || []).forEach((ret) => {
                if ((ret.status || 'Approved') === 'Pending') return;
                const idMatch = String(ret.returnId || '').match(/\d{13}/);
                const time = rowTimeOf(ret.createdAt, '', ret.returnDate) || (idMatch ? Number(idMatch[0]) : 0);
                purReturnRows.push(
                    makeRow(
                        {
                            rowId: `pr-${order._id}-${ret.returnId}`,
                            source: 'Purchase Return',
                            nav: { path: `/purchase-return-view/${order._id}?returnId=${ret.returnId}` },
                            payDate: ret.returnDate || '',
                            payTime: time,
                            editedAt: ret.editedAt || '',
                            invoiceNo: order.invoiceNo,
                            company: order.company || '',
                            phone: order.phone || order.companyContact || '',
                        },
                        n(ret.totalReturnAmount),
                        ret.payment || null
                    )
                );
            });
        });

        // 3) Bulk return
        const bulkRows = bulkReturns
            .filter((b) => b.fromPurchase === true || (b.status || 'Approved') !== 'Pending')
            .map((b) => {
                const adj =
                    b.fromPurchase === true
                        ? n(purchases.find((p) => String(p._id) === String(b.purchaseId))?.returnAdjustmentAmount)
                        : 0;
                const payment = adj > 0 ? { amount: adj, method: 'Purchase Adjustment', account: {} } : b.payment || null;
                const fromPurchase = b.fromPurchase === true;
                return makeRow(
                    {
                        rowId: `bk-${b._id}`,
                        source: 'Bulk Return',
                        nav: fromPurchase && b.purchaseId
                            ? { path: `/purchase-details/${b.purchaseId}`, state: { scrollToReturn: true } }
                            : { path: `/purchase-bulk-return-view/${b._id}` },
                        payDate: b.returnDate || '',
                        payTime: rowTimeOf(b.createdAt, b._id, b.returnDate),
                        editedAt: b.editedAt || '',
                        invoiceNo: b.invoiceNo,
                        company: b.company || '',
                        phone: b.phone || b.companyContact || '',
                    },
                    n(b.returnAmount),
                    payment
                );
            });

        // 4) Damage return (standalone Approved + purchase theke)
        const damageRows = [
            ...damageReturns
                .filter((d) => d.status === 'Approved')
                .map((d) =>
                    makeRow(
                        {
                            rowId: `dr-${d._id}`,
                            source: 'Damage Return',
                            nav: { path: `/damage-return-details/${d._id}` },
                            payDate: d.returnDate || '',
                            payTime: rowTimeOf(d.createdAt, d._id, d.returnDate),
                            phone: d.phone || d.companyContact || '',
                            editedAt: d.editedAt || '',
                            invoiceNo: d.invoiceNo,
                            company: d.company || '',
                        },
                        n(d.damageAmount) || n(d.returnAmount) || sumItems(d.items),
                        d.payment || null
                    )
                ),
            ...purchases
                .filter(
                    (p) =>
                        (p.receiveStatus === 'Received' || p.receiveStatus === 'Yes') &&
                        (p.damageItems || []).length > 0 &&
                        (n(p.damageAdjustmentAmount) > 0 || p.damageStatus === 'Approved')
                )
                .map((p) => {
                    const adj = n(p.damageAdjustmentAmount);
                    return makeRow(
                        {
                            rowId: `pu-${p._id}`,
                            source: 'Damage Return',
                            nav: { path: `/purchase-details/${p._id}`, state: { scrollTo: 'damage-products-section' } },
                            payDate: p.receiveDate || p.purchaseDate || '',
                            payTime: rowTimeOf(p.damageAt || p.createdAt, p._id, p.receiveDate || p.purchaseDate),
                            phone: p.phone || p.companyContact || '',
                            editedAt: '',
                            invoiceNo: p.invoiceNo,
                            company: p.company || '',
                        },
                        sumItems(p.damageItems),
                        adj > 0 ? { amount: adj, method: 'Purchase Adjustment', account: {} } : null
                    );
                }),
        ];

        // 5) Company due payment
        const duePayRows = duePayments.map((d) => {
            const amt = Math.round(n(d.amount) * 100) / 100;
            const isGet = d.type === 'Get' || d.status === 'Get' || d.paymentAccount?.dueType === 'Get';
            return {
                rowId: `dp-${d._id}`,
                source: 'Due Payment',
                nav: null,
                payDate: d.date || '',
                payTime: idTimeOf(d._id) || getTime(d.date),
                editedAt: '',
                invoiceNo: d.invoiceNo || '',
                company: d.company || '',
                phone: d.companyContact || getPhoneByName(d.company),
                method: d.paymentMethod || '',
                account: accountLabel(d.paymentMethod, d.paymentAccount || {}),
                payable: 0,
                receivable: 0,
                paid: isGet ? 0 : amt,
                received: isGet ? amt : 0,
                pay: 0,
                get: 0,
            };
        });

        // Sob mile, jekhane payment/adjustment hoyeche sheguloi ledger e (notun age)
        return [...purchaseRows, ...purReturnRows, ...bulkRows, ...damageRows, ...duePayRows]
            .filter((r) => r.paid > 0 || r.payable > 0 || r.received > 0 || r.receivable > 0)
            .sort((a, b) => b.payTime - a.payTime);
    }, [purchases, companies, bulkReturns, damageReturns, duePayments]);

    // ===== Dropdown options =====
    // ---------- Options (database থেকে: সব company / invoice / method / account) ----------
    const methodOptions = useMemo(() => {
        const types = [...new Set([...investments.map((i) => i.accountType), 'Purchase Adjustment'].filter(Boolean))];
        return [{ value: '', label: 'All' }, ...types.map((m) => ({ value: m, label: m }))];
    }, [investments]);

    const companyOptions = useMemo(
        () =>
            companies
                .map((c) => ({
                    key: `co-${c._id}`,
                    title: (c.businessName || '').trim(),
                    sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                    raw: { name: (c.businessName || '').trim(), phone: c.contactNumber || '' },
                }))
                .filter((o) => o.title),
        [companies]
    );

    const invoiceOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        const add = (v, sub) => {
            const x = String(v || '').trim();
            if (!x || seen.has(x)) return;
            seen.add(x);
            out.push({ key: `inv-${x}`, title: x, sub: sub || '', raw: x });
        };
        purchases.forEach((p) => add(p.invoiceNo, p.company));
        bulkReturns.forEach((b) => add(b.invoiceNo, b.company));
        damageReturns.forEach((d) => add(d.invoiceNo, d.company));
        duePayments.forEach((d) => add(d.invoiceNo, d.company));
        return out;
    }, [purchases, bulkReturns, damageReturns, duePayments]);

    const accountOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        investments.forEach((inv) => {
            if (filters.method && inv.accountType !== filters.method) return;
            const label = accountLabel(inv.accountType, inv);
            if (!label || seen.has(label)) return;
            seen.add(label);
            out.push({ key: `ac-${inv._id}`, title: label, sub: inv.accountType || '', raw: label });
        });
        return out;
    }, [investments, filters.method]);

    // ===== Filtering =====
    const filteredRows = useMemo(() => {
        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;
        const inv = filters.invoiceNo.trim().toLowerCase();
        const comp = filters.company.trim().toLowerCase();
        const acc = filters.account.trim().toLowerCase();
        return rows.filter((r) => {
            if (st || en) {
                const d = parseToLocalDate(r.payDate);
                if (!d) return false;
                if (st && d < st) return false;
                if (en && d > en) return false;
            }
            if (inv && !String(r.invoiceNo || '').toLowerCase().includes(inv)) return false;
            if (comp && !r.company?.toLowerCase().includes(comp)) return false;
            if (filters.companyContact && r.phone && r.phone !== filters.companyContact) return false;
            if (filters.source && r.source !== filters.source) return false;
            if (filters.method && r.method !== filters.method) return false;
            if (acc && !r.account?.toLowerCase().includes(acc)) return false;
            if (filters.dueStatus === 'Due' && !(r.pay > 0)) return false;
            if (filters.dueStatus === 'NoDue' && !(r.pay <= 0)) return false;
            return true;
        });
    }, [rows, filters]);

    // ===== Pagination =====
    const totalPages = Math.ceil(filteredRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filteredRows.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    // ===== Selection =====
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.rowId));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.rowId);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const selectedRows = filteredRows.filter((r) => selectedIds.includes(r.rowId));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRows;

    const sum = (key) => summaryRows.reduce((s, r) => s + r[key], 0);
    const summaryPayable = sum('payable');
    const summaryReceivable = sum('receivable');
    const summaryPaid = sum('paid');
    const summaryReceived = sum('received');
    const summaryPay = sum('pay');
    const summaryGet = sum('get');

    const handleInvoiceClick = (r) => {
        if (!r.nav) return;
        navigate(r.nav.path, r.nav.state ? { state: r.nav.state } : undefined);
    };

    const invoiceBtn = (r, cls) =>
        r.nav ? (
            <button type="button" onClick={() => handleInvoiceClick(r)} title="View Invoice" className={cls}>
                {r.invoiceNo || 'N/A'}
            </button>
        ) : (
            <span className={`${cls} cursor-default`}>{r.invoiceNo || 'N/A'}</span>
        );

    const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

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
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Purchase Company Ledger</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Purchase, Return, Bulk Return, Damage Return ও Due Payment — সব payment এর হিসাব
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={load}
                        aria-label="Refresh"
                        className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                        <FaSyncAlt size={12} className={loading ? 'animate-spin' : ''} />
                        <span className="hidden sm:inline">Refresh</span>
                    </button>
                </div>

                {/* Filter */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            aria-expanded={showFilters}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <span className="text-xs font-medium text-brand-600">{showFilters ? 'Hide' : 'Show'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                            <FaRedo size={11} /> Clear
                        </button>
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
                                <span className={labelCls}>Company</span>
                                <ComboBox
                                    value={filters.company}
                                    placeholder="Search or select company..."
                                    options={matchOpts(companyOptions, filters.company)}
                                    emptyText="No company found"
                                    onType={(v) => setF({ company: v, companyContact: '' })}
                                    onPick={(o) => setF({ company: o.raw.name, companyContact: o.raw.phone || '' })}
                                    onClear={() => setF({ company: '', companyContact: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Invoice Number</span>
                                <ComboBox
                                    value={filters.invoiceNo}
                                    placeholder="Search or select invoice..."
                                    options={matchOpts(invoiceOptions, filters.invoiceNo)}
                                    emptyText="No invoice found"
                                    onType={(v) => setF({ invoiceNo: v })}
                                    onPick={(o) => setF({ invoiceNo: o.raw })}
                                    onClear={() => setF({ invoiceNo: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Source</span>
                                <SelectBox value={filters.source} options={SOURCE_OPTIONS} onChange={(v) => setF({ source: v })} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Payment Method</span>
                                <SelectBox
                                    value={filters.method}
                                    options={methodOptions}
                                    onChange={(v) => setF({ method: v, account: '' })}
                                    placeholder="All"
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Account</span>
                                <ComboBox
                                    value={filters.account}
                                    placeholder="Search or select account..."
                                    options={matchOpts(accountOptions, filters.account)}
                                    emptyText="No account found"
                                    onType={(v) => setF({ account: v })}
                                    onPick={(o) => setF({ account: o.raw })}
                                    onClear={() => setF({ account: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Due Status</span>
                                <SelectBox value={filters.dueStatus} options={DUE_OPTIONS} onChange={(v) => setF({ dueStatus: v })} placeholder="All" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Ledger</span>
                            <span className="hidden sm:inline">Company Ledger</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Payable: </span>
                                <span className="hidden sm:inline">Payable: </span>
                                ৳{fmt(summaryPayable)}
                            </span>
                            <span className={`${chip} bg-sky-50 text-sky-700`}>
                                <span className="sm:hidden">Recv.ble: </span>
                                <span className="hidden sm:inline">Receivable: </span>
                                ৳{fmt(summaryReceivable)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                Paid: ৳{fmt(summaryPaid)}
                            </span>
                            <span className={`${chip} bg-teal-50 text-teal-700`}>
                                Receive: ৳{fmt(summaryReceived)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                Pay: ৳{fmt(summaryPay)}
                            </span>
                            <span className={`${chip} bg-cyan-50 text-cyan-700`}>
                                Get: ৳{fmt(summaryGet)}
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
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filteredRows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No payments found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden space-y-1.5">
                                <label className="flex items-center gap-2 px-2 py-1 text-[11px] font-semibold text-slate-500 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={isAllSelected}
                                        onChange={handleSelectAll}
                                        className="w-4 h-4 accent-brand-600 cursor-pointer"
                                    />
                                    Select all on this page
                                </label>

                                {current.map((r) => {
                                    const checked = selectedIds.includes(r.rowId);
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${SOURCE_BAR[r.source] || 'bg-slate-400'}`} />
                                            <div className="flex items-start gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(r.rowId)}
                                                    aria-label="Select"
                                                    className="w-4 h-4 mt-0.5 accent-brand-600 cursor-pointer shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{r.company || 'N/A'}</p>
                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] text-slate-500 leading-tight">
                                                        {r.phone && <span className="whitespace-nowrap">📞 {r.phone}</span>}
                                                        <span className="whitespace-nowrap">
                                                            <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                            {fmtDateOnly(r.payDate) || 'N/A'}
                                                        </span>
                                                    </div>
                                                    {r.editedAt && (
                                                        <p className="text-[10px] text-amber-600 font-semibold leading-tight mt-0.5">
                                                            Edited: {fmtDateTime(r.editedAt)}
                                                        </p>
                                                    )}
                                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                        {invoiceBtn(r, 'inline-block bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer')}
                                                        <SourcePill source={r.source} />
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[10px] text-slate-500 leading-tight">
                                                        <span className="whitespace-nowrap font-semibold">
                                                            <span className="uppercase text-slate-400 font-bold">Method: </span>
                                                            {r.method || 'N/A'}
                                                        </span>
                                                        {r.account && (
                                                            <span className="whitespace-nowrap">
                                                                <span className="uppercase text-slate-400 font-bold">Account: </span>
                                                                {r.account}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="shrink-0 flex flex-col gap-0.5 min-w-[100px]">
                                                    <MiniAmt label="Payable" value={r.payable} cls="text-indigo-600" />
                                                    <MiniAmt label="Receivable" value={r.receivable} cls="text-sky-600" />
                                                    <MiniAmt label="Paid" value={r.paid} cls="text-emerald-600" />
                                                    <MiniAmt label="Receive" value={r.received} cls="text-teal-600" />
                                                    <MiniAmt label="Pay" value={r.pay} cls="text-rose-600" always />
                                                    <MiniAmt label="Get" value={r.get} cls="text-sky-600" always />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-hidden rounded-xl border border-slate-200">
                                <table className="w-full table-auto text-left text-[11px] xl:text-xs [&_th]:!px-1 [&_td]:!px-1 [&_th]:!whitespace-normal [&_td]:!whitespace-normal [&_th:nth-child(n+9)]:!px-3 [&_td:nth-child(n+9)]:!px-3">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-1 py-3 w-6 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isAllSelected}
                                                    onChange={handleSelectAll}
                                                    aria-label="Select all"
                                                    className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                />
                                            </th>
                                            <th className="px-1 py-3 w-5">#</th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Company</th>
                                            <th className="px-3 py-3">Source</th>
                                            <th className="px-3 py-3">Method</th>
                                            <th className="px-3 py-3">Account</th>
                                            <th className="px-3 py-3 text-right w-[8%]">Payable</th>
                                            <th className="px-3 py-3 text-right w-[8%]">Receivable</th>
                                            <th className="px-3 py-3 text-right w-[8%]">Paid</th>
                                            <th className="px-3 py-3 text-right w-[8%]">Receive</th>
                                            <th className="px-3 py-3 text-right w-[7%]">Pay</th>
                                            <th className="px-3 py-3 text-right w-[7%]">Get</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const checked = selectedIds.includes(r.rowId);
                                            return (
                                                <tr key={r.rowId} className={`align-top ${checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}`}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.rowId)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400">{start + i + 1}</td>
                                                    <td className="px-3 py-3 text-xs text-slate-600">
                                                        <div className="font-medium">{fmtDateOnly(r.payDate) || 'N/A'}</div>
                                                        {r.editedAt && (
                                                            <div className="text-[11px] text-amber-600 font-semibold mt-0.5">
                                                                Edited: {fmtDateTime(r.editedAt)}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 break-all">
                                                        {invoiceBtn(
                                                            r,
                                                            r.nav
                                                                ? 'font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer'
                                                                : 'font-mono text-[11px] font-semibold text-slate-600'
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <div className="font-bold text-slate-800">{r.company || 'N/A'}</div>
                                                        {r.phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {r.phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <SourcePill source={r.source} />
                                                    </td>
                                                    <td className="px-3 py-3 font-semibold text-slate-700">{r.method || 'N/A'}</td>
                                                    <td className="px-3 py-3 text-slate-600">
                                                        {(() => {
                                                            const acc = r.account || '';
                                                            const idx = acc.indexOf(' - ');
                                                            if (idx === -1) return acc || 'N/A';
                                                            return (
                                                                <>
                                                                    <div>{acc.slice(0, idx)} -</div>
                                                                    <div>{acc.slice(idx + 3)}</div>
                                                                </>
                                                            );
                                                        })()}
                                                    </td>
                                                    <td className="px-3 py-3 text-right whitespace-nowrap font-semibold">
                                                        <Amt v={r.payable} cls="text-indigo-600" />
                                                    </td>
                                                    <td className="px-3 py-3 text-right whitespace-nowrap font-semibold">
                                                        <Amt v={r.receivable} cls="text-sky-600" />
                                                    </td>
                                                    <td className="px-3 py-3 text-right whitespace-nowrap font-bold">
                                                        <Amt v={r.paid} cls="text-emerald-600" />
                                                    </td>
                                                    <td className="px-3 py-3 text-right whitespace-nowrap font-bold">
                                                        <Amt v={r.received} cls="text-teal-600" />
                                                    </td>
                                                    <td className={`px-3 py-3 text-right font-extrabold ${r.pay > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                        ৳{fmt(r.pay)}
                                                    </td>
                                                    <td className={`px-3 py-3 text-right font-extrabold ${r.get > 0 ? 'text-sky-600' : 'text-slate-400'}`}>
                                                        ৳{fmt(r.get)}
                                                    </td>
                                                </tr>
                                            );
                                        })}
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

export default PurCompanyLedgerRepo;