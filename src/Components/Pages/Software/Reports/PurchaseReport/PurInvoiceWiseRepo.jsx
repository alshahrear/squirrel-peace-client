// PurInvoiceWiseRepo.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaFileInvoice, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';
import { Pill } from '../../Purchase/PurchaseUi';

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    company: '',
    companyContact: '',
    status: '',
};

const fmt = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

const PRINT_COL_KEYS = ['date', 'invoice', 'company', 'subtotal', 'discount', 'extra', 'total', 'status'];
const DEFAULT_PRINT_COLS = {
    date: true,
    invoice: true,
    company: true,
    subtotal: true,
    discount: true,
    extra: true,
    total: true,
    status: false,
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

// first row er Ord / Rec lekhar upor click korle print e date ashbe / ashbe na
const DateTag = ({ label, on, onToggle, active }) =>
    active ? (
        <button
            type="button"
            onClick={onToggle}
            title={on ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun'}
            className={`inline-block leading-tight pb-px border-b cursor-pointer select-none font-bold ${on ? 'text-brand-600 border-brand-300' : 'text-slate-400 border-transparent'}`}
        >
            {label}
        </button>
    ) : (
        <span>{label}</span>
    );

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

const isReceived = (item) => item.receiveStatus === 'Received' || item.receiveStatus === 'Yes';

// Product wise discount + Overall discount milie mot discount
const getTotalDiscount = (item) => {
    let grand = 0;
    let pwd = 0;
    (item.items || []).forEach((it) => {
        const gross = (Number(it.buyPrice) || 0) * (Number(it.totalPcs) || 0);
        const disc =
            it.discountType === 'percent' ? (gross * (Number(it.discount) || 0)) / 100 : Number(it.discount) || 0;
        grand += gross;
        pwd += disc;
    });
    const afterProduct = grand - pwd;
    const overall =
        item.overallDiscountType === 'percent'
            ? (afterProduct * (Number(item.overallDiscount) || 0)) / 100
            : Number(item.overallDiscount) || 0;
    return Math.round((pwd + overall) * 100) / 100;
};

// Purchase/Receive er somoyer Total Amount
const getTotal = (item) => Number(item.payableAmount) || 0;

// Subtotal (discount er age)
const getSubTotal = (item) => {
    if (item.subTotal !== undefined && item.subTotal !== null && item.subTotal !== '') return Number(item.subTotal) || 0;
    return (item.items || []).reduce((s, it) => s + (Number(it.buyPrice) || 0) * (Number(it.totalPcs) || 0), 0);
};

// Adjustment er sob line (Normal + Return + Damage + Previous)
const getAdjustmentLines = (item) => {
    const lines = [];
    const amt = Number(item.adjustment?.amount) || 0;
    if (amt > 0) {
        lines.push({
            label: item.adjustment?.text || 'Adjustment',
            value: item.adjustment?.type === '-' ? -amt : amt,
        });
    }
    const ret = Number(item.returnAdjustmentAmount) || 0;
    if (ret > 0) lines.push({ label: 'Return Adj', value: -ret });
    const dmg = Number(item.damageAdjustmentAmount) || 0;
    if (dmg > 0) lines.push({ label: 'Damage Adj', value: -dmg });
    const prev = Number(item.previousBalanceAmount) || 0;
    if (prev > 0) {
        const prevType = String(item.previousBalanceType || '').trim().toLowerCase();
        if (prevType === 'get') lines.push({ label: 'Previous Get', value: -prev });
        else lines.push({ label: 'Previous Pay', value: prev });
    }
    return lines;
};

const getTotalAdjustment = (item) =>
    Math.round(getAdjustmentLines(item).reduce((s, l) => s + l.value, 0) * 100) / 100;

const StatusPill = ({ received }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${received ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
    >
        {received ? 'Received' : 'New Order'}
    </span>
);

const EXTRA_OPTIONS = ['Free', 'Others Free', 'Purchase Return', 'Bulk Return', 'Damage', 'Previous Pay', 'Previous Get'];

const EXTRA_TONE = {
    Free: 'green',
    'Others Free': 'amber',
    'Purchase Return': 'orange',
    'Bulk Return': 'orange',
    Damage: 'rose',
    'Previous Pay': 'rose',
    'Previous Get': 'brand',
};

const hasReturned = (item) =>
    (item.returnHistory || []).some(
        (r) =>
            (Number(r.totalReturnPcs) || 0) > 0 ||
            (Number(r.totalReturnFreeQty) || 0) > 0 ||
            (Number(r.totalReturnFreeItemsQty) || 0) > 0
    );

const getItemExtras = (item) => {
    const list = [];
    if ((item.items || []).some((p) => (Number(p.freeTotalQty ?? p.freeQty) || 0) > 0)) list.push('Free');
    if ((item.freeItems || []).length > 0) list.push('Others Free');
    if (hasReturned(item)) list.push('Purchase Return');
    if ((item.returnItems || []).length > 0) list.push('Bulk Return');
    if ((item.damageItems || []).length > 0) list.push('Damage');
    if (Number(item.previousBalanceAmount) > 0 && item.previousBalanceType === 'Due') list.push('Previous Pay');
    if (Number(item.previousBalanceAmount) > 0 && item.previousBalanceType === 'Get') list.push('Previous Get');
    return list;
};

const extraTags = (item) => getItemExtras(item).map((label) => ({ label, tone: EXTRA_TONE[label] }));

const ExtraDropdown = ({ tags, compact = false }) => {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ left: 0, top: 0, bottom: undefined });
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return;
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        const close = () => setOpen(false);
        document.addEventListener('mousedown', h);
        document.addEventListener('touchstart', h);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('mousedown', h);
            document.removeEventListener('touchstart', h);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [open]);

    if (tags.length === 0) return <span className="text-xs text-slate-300">N/A</span>;

    return (
        <div className="relative inline-block" ref={ref}>
            <button
                type="button"
                onClick={(e) => {
                    if (!open) {
                        const r = e.currentTarget.getBoundingClientRect();
                        const h = tags.length * 34 + 16;
                        const up = r.bottom + h > window.innerHeight;
                        setPos({
                            left: Math.max(8, Math.min(r.left, window.innerWidth - 230)),
                            top: up ? undefined : r.bottom + 4,
                            bottom: up ? window.innerHeight - r.top + 4 : undefined,
                        });
                    }
                    setOpen((p) => !p);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer ${compact ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-xs'}`}
            >
                Extra
                <span className={`rounded-full bg-brand-50 text-brand-700 font-bold ${compact ? 'px-1 text-[8px]' : 'px-1.5 text-[10px]'}`}>{tags.length}</span>
                <FaChevronDown size={compact ? 7 : 9} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div
                    style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom }}
                    className="z-[100] min-w-[150px] max-w-[220px] bg-white rounded-xl border border-slate-200 shadow-lg p-2 flex flex-col gap-1.5"
                >
                    {tags.map((t) => (
                        <Pill key={t.label} tone={t.tone}>{t.label}</Pill>
                    ))}
                </div>
            )}
        </div>
    );
};

const STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'New Order', label: 'New Order' },
    { value: 'Received', label: 'Received' },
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

const PurInvoiceWiseRepo = () => {
    const navigate = useNavigate();

    const [purchases, setPurchases] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [loading, setLoading] = useState(true);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const [dateParts, setDateParts] = useState({ ord: true, rec: true });
    const togglePrintCol = (k) => {
        // Date column abar on korle ord + rec duita-i ashbe
        if (k === 'date' && !printCols.date) setDateParts({ ord: true, rec: true });
        setPrintCols((p) => ({ ...p, [k]: !p[k] }));
    };
    const toggleDatePart = (k) => {
        const other = k === 'ord' ? 'rec' : 'ord';
        const next = { ...dateParts, [k]: !dateParts[k] };
        // duita ekshathe off hole, Date column nijei off hoye jabe
        if (!next.ord && !next.rec) {
            setDateParts({ ord: true, rec: true });
            setPrintCols((p) => ({ ...p, date: false }));
            return;
        }
        // Date column off thakle, ord/rec e click korle abar on hobe (shudhu oi ta)
        if (!printCols.date) {
            setDateParts({ [k]: true, [other]: false });
            setPrintCols((p) => ({ ...p, date: true }));
            return;
        }
        setDateParts(next);
    };

    const [extraFilter, setExtraFilter] = useState([]);
    const [isExtraOpen, setIsExtraOpen] = useState(false);
    const extraRef = useRef(null);
    useEffect(() => {
        const h = (e) => {
            if (extraRef.current && !extraRef.current.contains(e.target)) setIsExtraOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    const handleToggleExtra = (opt) => {
        setExtraFilter((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
        setCurrentPage(1);
    };

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const [pRes, cRes] = await Promise.all([
                fetch('http://localhost:5000/purchase'),
                fetch('http://localhost:5000/company'),
            ]);
            const pData = await pRes.json();
            const cData = await cRes.json();
            // notun purchase sobar upore
            setPurchases(Array.isArray(pData) ? [...pData].reverse() : []);
            setCompanies(Array.isArray(cData) ? cData : []);
        } catch (error) {
            console.error('Error fetching report data:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const phoneMap = useMemo(() => {
        const m = new Map();
        companies.forEach((c) => m.set((c.businessName || '').trim().toLowerCase(), c.contactNumber || ''));
        return m;
    }, [companies]);
    const phoneOf = useCallback(
        (item) => item.companyContact || item.phone || phoneMap.get((item.company || '').trim().toLowerCase()) || '',
        [phoneMap]
    );

    const setF = (patch) => {
        setFilters((prev) => ({ ...prev, ...patch }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setF({ [e.target.name]: e.target.value });
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setExtraFilter([]);
        setIsExtraOpen(false);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = [
        filters.startDate,
        filters.endDate,
        filters.invoiceNo,
        filters.company,
        filters.status,
    ].filter(Boolean).length + (extraFilter.length > 0 ? 1 : 0);

    const invoiceOptions = useMemo(() => {
        const q = filters.invoiceNo.trim().toLowerCase();
        const seen = new Set();
        const list = [];
        purchases.forEach((p) => {
            const k = String(p.invoiceNo || '').trim();
            if (!k || seen.has(k.toLowerCase())) return;
            if (q && !k.toLowerCase().includes(q)) return;
            seen.add(k.toLowerCase());
            list.push({ key: `${p._id}-${k}`, title: k, sub: p.company || '', value: k });
        });
        return list.slice(0, 200);
    }, [purchases, filters.invoiceNo]);

    const companyOptions = useMemo(() => {
        const s = filters.company.toLowerCase();
        return companies
            .filter(
                (c) =>
                    (c.businessName || '').toLowerCase().includes(s) ||
                    (c.contactNumber || '').toLowerCase().includes(s)
            )
            .slice(0, 50)
            .map((c) => ({
                key: c._id,
                title: c.businessName,
                sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                value: c,
            }));
    }, [companies, filters.company]);

    const filtered = useMemo(() => {
        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;
        const inv = filters.invoiceNo.trim().toLowerCase();
        const comp = filters.company.trim().toLowerCase();
        return purchases.filter((item) => {
            if (st || en) {
                const d = parseToLocalDate(item.purchaseDate);
                if (!d) return false;
                if (st && d < st) return false;
                if (en && d > en) return false;
            }
            if (inv && !String(item.invoiceNo || '').toLowerCase().includes(inv)) return false;
            if (comp && !String(item.company || '').toLowerCase().includes(comp)) return false;
            { const ph = item.companyContact || item.phone || ''; if (filters.companyContact && ph && ph !== filters.companyContact) return false; }
            if (filters.status === 'Received' && !isReceived(item)) return false;
            if (filters.status === 'New Order' && isReceived(item)) return false;
            if (extraFilter.length > 0) {
                const itemExtras = getItemExtras(item);
                if (!extraFilter.some((opt) => itemExtras.includes(opt))) return false;
            }
            return true;
        });
    }, [purchases, filters, extraFilter]);

    // ===== Pagination =====
    const sortedRows = useMemo(() => (reversed ? [...filtered].reverse() : filtered), [filtered, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    // ===== Selection =====
    const isAllSelected = current.length > 0 && current.every((i) => selectedIds.includes(i._id));
    const handleSelectAll = () => {
        const ids = current.map((i) => i._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const selectedRows = sortedRows.filter((i) => selectedIds.includes(i._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;
    const printRows = (isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current).map((item) => ({
        ...item,
        printPhone: phoneOf(item),
        printSubTotal: getSubTotal(item),
        printDiscount: getTotalDiscount(item),
        printTotal: getTotal(item),
        printExtras: getItemExtras(item),
    }));

    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = { ...dateParts };

    const summaryTotal = summaryRows.reduce((s, i) => s + getTotal(i), 0);
    const summaryDiscount = summaryRows.reduce((s, i) => s + getTotalDiscount(i), 0);
    const summarySubTotal = summaryRows.reduce((s, i) => s + getSubTotal(i), 0);
    const summaryAdjustment = summaryRows.reduce((s, i) => s + getTotalAdjustment(i), 0);

    const handleInvoiceClick = (id) => navigate(`/purchase-details/${id}`, { state: { fromReport: true } });

    const invoiceBtn = (item, cls) => (
        <button type="button" onClick={() => handleInvoiceClick(item._id)} title="View Invoice" className={cls}>
            {item.invoiceNo || 'N/A'}
        </button>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaFileInvoice size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight whitespace-nowrap">All Purchase Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Purchase / Receive এর সময়ের হিসাব অনুযায়ী সব invoice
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
                            <WhatsAppButton page="purInvoiceWiseReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="purInvoiceWiseReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>
                    </div>

                    <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-4 pt-4 border-t border-slate-100`}>
                        <div>
                            <span className={labelCls}>Start Date</span>
                            <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                        </div>
                        <div>
                            <span className={labelCls}>End Date</span>
                            <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                        </div>
                        <div>
                            <span className={labelCls}>Invoice</span>
                            <ComboBox
                                value={filters.invoiceNo}
                                placeholder="Search or select invoice..."
                                options={invoiceOptions}
                                emptyText="No invoice found"
                                onType={(v) => setF({ invoiceNo: v })}
                                onPick={(o) => setF({ invoiceNo: o.value })}
                                onClear={() => setF({ invoiceNo: '' })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Status</span>
                            <SelectBox
                                value={filters.status}
                                options={STATUS_OPTIONS}
                                onChange={(v) => setF({ status: v })}
                                placeholder="All"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Company</span>
                            <ComboBox
                                value={filters.company}
                                placeholder="Search or select company..."
                                options={companyOptions}
                                emptyText="No company found"
                                onType={(v) => setF({ company: v, companyContact: '' })}
                                onPick={(o) => setF({ company: o.value.businessName, companyContact: o.value.contactNumber || '' })}
                                onClear={() => setF({ company: '', companyContact: '' })}
                            />
                        </div>
                        <div className="relative" ref={extraRef}>
                            <span className={labelCls}>Extra</span>
                            <button
                                type="button"
                                onClick={() => setIsExtraOpen((p) => !p)}
                                className={`${inputCls} flex items-center justify-between gap-2 text-left cursor-pointer`}
                            >
                                <span className="truncate">
                                    {extraFilter.length === 0 ? 'All' : extraFilter.join(', ')}
                                </span>
                                <FaChevronDown size={10} className={`shrink-0 transition-transform ${isExtraOpen ? 'rotate-180' : ''}`} />
                            </button>
                            {isExtraOpen && (
                                <div className="absolute z-40 left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg py-1">
                                    {EXTRA_OPTIONS.map((opt) => (
                                        <label key={opt} className="flex items-center gap-2.5 px-3 h-10 hover:bg-brand-50 cursor-pointer text-sm font-medium text-slate-700">
                                            <input type="checkbox" checked={extraFilter.includes(opt)} onChange={() => handleToggleExtra(opt)} className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                            {opt}
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Purchases</span>
                            <span className="hidden sm:inline">Purchase Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {purchases.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-slate-100 text-slate-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Sub: </span>
                                <span className="hidden sm:inline">Subtotal: </span>
                                ৳{fmt(summarySubTotal)}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Disc: </span>
                                <span className="hidden sm:inline">Total Discount: </span>
                                ৳{fmt(summaryDiscount)}
                            </span>
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${summaryAdjustment === 0
                                    ? 'bg-slate-100 text-slate-500'
                                    : summaryAdjustment > 0
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-rose-50 text-rose-700'
                                    }`}
                            >
                                <span className="sm:hidden">Adj: </span>
                                <span className="hidden sm:inline">Total Adjustment: </span>
                                {summaryAdjustment === 0 ? 'N/A' : `${summaryAdjustment > 0 ? '+' : '-'}৳${fmt(Math.abs(summaryAdjustment))}`}
                            </span>
                            <span className="bg-indigo-50 text-indigo-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Total: </span>
                                <span className="hidden sm:inline">Grand Total: </span>
                                ৳{fmt(summaryTotal)}
                            </span>
                        </div>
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
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No purchases found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                <label className="flex items-center gap-2 px-2 py-1 text-[11px] font-semibold text-slate-500 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={isAllSelected}
                                        onChange={handleSelectAll}
                                        className="w-4 h-4 accent-brand-600 cursor-pointer"
                                    />
                                    Select all on this page
                                </label>

                                {current.map((item) => {
                                    const checked = selectedIds.includes(item._id);
                                    const received = isReceived(item);
                                    const phone = phoneOf(item);
                                    const adj = getAdjustmentLines(item);
                                    return (
                                        <div
                                            key={item._id}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${received ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                            <div className="flex items-start gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(item._id)}
                                                    aria-label="Select"
                                                    className="w-4 h-4 mt-0.5 accent-brand-600 cursor-pointer shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{item.company || 'N/A'}</p>
                                                        {invoiceBtn(item, 'shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer')}
                                                    </div>
                                                    {phone && <p className="text-[10.5px] text-slate-500 leading-tight truncate mt-0.5">📞 {phone}</p>}
                                                    <div className="mt-0.5 text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                        <span className="uppercase text-slate-400 font-bold">Order: </span>
                                                        {item.purchaseDate || 'N/A'}
                                                    </div>
                                                    <div className="mt-0.5 text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                        <span className="uppercase text-slate-400 font-bold">Received: </span>
                                                        {item.receiveDate || <span className="text-slate-300 font-semibold">N/A</span>}
                                                    </div>
                                                </div>
                                                <div className="shrink-0 flex flex-col gap-0.5 min-w-[100px] whitespace-nowrap">
                                                    <div className="flex items-center justify-between gap-3 leading-tight">
                                                        <span className="text-[8.5px] font-normal text-slate-400 uppercase">Subtotal</span>
                                                        <span className="text-[12px] font-normal text-slate-700">৳{fmt(getSubTotal(item))}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3 leading-tight">
                                                        <span className="text-[8.5px] font-normal text-slate-400 uppercase">Discount</span>
                                                        <span className="text-[12px] font-normal text-rose-600">৳{fmt(getTotalDiscount(item))}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3 leading-tight">
                                                        <span className="text-[8.5px] font-normal text-slate-400 uppercase">Total</span>
                                                        <span className="text-[12px] font-normal text-indigo-700">৳{fmt(getTotal(item))}</span>
                                                    </div>
                                                    <div className="flex items-center justify-end gap-1.5 mt-0.5 leading-tight">
                                                        <StatusPill received={received} />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="mt-1 flex items-center justify-between leading-tight">
                                                <span className="text-[8.5px] font-bold text-slate-400 uppercase">Extra</span>
                                                <ExtraDropdown tags={extraTags(item)} compact />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-[11px] md:text-xs [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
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
                                            <PrintTh label="Company" on={printCols.company} onToggle={() => togglePrintCol('company')} />
                                            <PrintTh label="Subtotal" align="text-right" on={printCols.subtotal} onToggle={() => togglePrintCol('subtotal')} />
                                            <PrintTh label="Discount" align="text-right" on={printCols.discount} onToggle={() => togglePrintCol('discount')} />
                                            <PrintTh label="Extra" align="text-center" on={printCols.extra} onToggle={() => togglePrintCol('extra')} />
                                            <PrintTh label="Grand Total" align="text-right" on={printCols.total} onToggle={() => togglePrintCol('total')} />
                                            <PrintTh label="Status" on={printCols.status} onToggle={() => togglePrintCol('status')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((item, i) => {
                                            const checked = selectedIds.includes(item._id);
                                            const phone = phoneOf(item);
                                            const adj = getAdjustmentLines(item);
                                            return (
                                                <tr key={item._id || i} className={checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(item._id)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-[10px] md:text-xs text-slate-600">
                                                        <div className="font-medium">
                                                            <DateTag label="Ord:" on={dateParts.ord} onToggle={() => toggleDatePart('ord')} active={i === 0} /> {item.purchaseDate || 'N/A'}
                                                        </div>
                                                        <div className="mt-0.5">
                                                            {item.receiveDate ? (
                                                                <span>
                                                                    <DateTag label="Rec:" on={dateParts.rec} onToggle={() => toggleDatePart('rec')} active={i === 0} /> {item.receiveDate}
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400">
                                                                    <DateTag label="Rec:" on={dateParts.rec} onToggle={() => toggleDatePart('rec')} active={i === 0} /> N/A
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        {invoiceBtn(item, 'font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer')}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-bold text-slate-800">{item.company || 'N/A'}</div>
                                                        {phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-semibold text-slate-700 whitespace-nowrap">৳{fmt(getSubTotal(item))}</td>
                                                    <td className="px-3 py-3 text-right font-semibold text-rose-600 whitespace-nowrap">৳{fmt(getTotalDiscount(item))}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-center">
                                                        <ExtraDropdown tags={extraTags(item)} />
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-extrabold text-indigo-700 whitespace-nowrap">৳{fmt(getTotal(item))}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <StatusPill received={isReceived(item)} />
                                                    </td>
                                                </tr>
                                            );
                                        })}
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

export default PurInvoiceWiseRepo;