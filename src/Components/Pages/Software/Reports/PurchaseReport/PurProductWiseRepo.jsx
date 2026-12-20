// PurProductWiseRepo.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBoxes, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';

const n = (v) => Number(v) || 0;
const round2 = (v) => Math.round(n(v) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    product: '',
    company: '',
    companyContact: '',
    status: '',
};

const PRINT_COL_KEYS = ['date', 'product', 'company', 'qty', 'totalQty', 'totalPcs', 'cost', 'discount', 'total', 'status'];
const DEFAULT_PRINT_COLS = {
    date: true,
    product: true,
    company: true,
    qty: true,
    totalQty: true,
    totalPcs: true,
    cost: true,
    discount: true,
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

// total pcs ke Unit / Sub Unit / Pcs e bhangar helper
const splitQty = (total, perUnit, perSub, parentMode) => {
    if (perUnit > 0) {
        const u = Math.floor(total / perUnit);
        let rest = total - u * perUnit;
        let s = 0;
        if (parentMode && perSub > 0) {
            s = Math.floor(rest / perSub);
            rest = rest - s * perSub;
        }
        return [u, s, round2(rest)];
    }
    return [0, 0, total];
};

const TONES = {
    orange: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    emerald: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    violet: { l: 'text-violet-500', v: 'text-violet-700', c: 'bg-violet-50 text-violet-600' },
};

// "Main  2 Bundle 1 Pcs (7)"
// 0 hole bad dibe: "2 Bundle", "2 Bundle 5 Pcs"
const qtyText = (q, unit, subUnit, parentMode) => {
    const [u, s, p] = q;
    const parts = [];
    if (u > 0) parts.push(`${u} ${unit || 'Unit'}`);
    if (parentMode && s > 0) parts.push(`${s} ${subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const showMainOf = (r) => r.kind === 'main' && (r.main[3] > 0 || r.free[3] === 0);

const QtyLine = ({ label, tone, q, unit, subUnit, parentMode, showLabel = true }) => {
    const c = TONES[tone];
    return (
        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
            {showLabel && (
                <span className={`text-[9px] font-extrabold uppercase ${c.l}`}>{label}</span>
            )}
            <span className={`text-[11px] font-bold ${c.v}`}>
                {qtyText(q, unit, subUnit, parentMode)}
            </span>
            <span className={`rounded-full px-1 py-px text-[10px] font-extrabold ${c.c}`}>({fmt(q[3])})</span>
        </div>
    );
};

const StatusPill = ({ received }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${received ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
    >
        {received ? 'Received' : 'New Order'}
    </span>
);

// Mobile: upore label (total), niche Unit / Sub / Pcs
const MiniQty = ({ label, tone, q, unit, subUnit, parentMode }) => {
    const c = TONES[tone];
    return (
        <div className="leading-tight text-right whitespace-nowrap">
            <div className="flex items-center justify-end gap-1">
                <span className={`text-[8.5px] font-extrabold uppercase ${c.l}`}>{label}</span>
                <span className={`text-[9px] font-bold ${c.v}`}>({fmt(q[3])})</span>
            </div>
            <p className={`text-[10.5px] font-semibold ${c.v}`}>
                {qtyText(q, unit, subUnit, parentMode)}
            </p>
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

const OthersPill = () => (
    <span className="inline-flex items-center px-1.5 py-px rounded-full bg-amber-50 text-amber-700 text-[9.5px] font-bold whitespace-nowrap">
        Others Free
    </span>
);

const PurProductWiseRepo = () => {
    const navigate = useNavigate();

    const [purchases, setPurchases] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [products, setProducts] = useState([]);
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

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const [pRes, cRes, prRes] = await Promise.all([
                fetch('http://localhost:5000/purchase'),
                fetch('http://localhost:5000/company'),
                fetch('http://localhost:5000/product'),
            ]);
            const pData = await pRes.json();
            const cData = await cRes.json();
            const prData = await prRes.json();
            setPurchases(Array.isArray(pData) ? [...pData].reverse() : []);
            setCompanies(Array.isArray(cData) ? cData : []);
            setProducts(Array.isArray(prData) ? prData : []);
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
        (p) => p.companyContact || p.phone || phoneMap.get((p.company || '').trim().toLowerCase()) || '',
        [phoneMap]
    );

    // ===== Row build (proti product alada row) =====
    const rows = useMemo(() => {
        const out = [];
        purchases.forEach((p) => {
            (p.items || []).forEach((it, idx) => {
                const totalPcs = n(it.totalPcs);
                const freeTotal = n(it.freeTotalQty ?? it.freeQty);
                const buy = n(it.buyPrice);
                const gross = buy * totalPcs;
                const itemSub = n(it.itemTotal ?? it.subtotal);
                let disc =
                    n(
                        it.discountAmount ??
                        (it.discountType === 'percent' ? (gross * n(it.discount)) / 100 : it.discount)
                    ) || 0;
                if (!disc && itemSub > 0 && gross > itemSub) disc = gross - itemSub;
                const subQty = n(it.subQty);
                const perSub = n(it.pcsPerSub);
                const unitQty = n(it.unitQty);
                const pcsQty = n(it.pcsQty);
                const perUnit =
                    n(it.pcsPerUnit) > 0
                        ? n(it.pcsPerUnit)
                        : unitQty > 0
                            ? (totalPcs - pcsQty - subQty * perSub) / unitQty
                            : 0;
                const parentMode = it.parentMode === true;
                const all = totalPcs + freeTotal;
                const [tu, ts, tp] = splitQty(all, perUnit, perSub, parentMode);

                out.push({
                    rowId: `${p._id}-m-${idx}`,
                    purchase: p,
                    kind: 'main',
                    productName: it.productName,
                    unit: it.unit,
                    subUnit: it.subUnit,
                    parentMode,
                    main: [unitQty, subQty, pcsQty, totalPcs],
                    free: [n(it.freeUnitQty), n(it.freeSubQty), n(it.freePcsQty), freeTotal],
                    total: [tu, ts, tp, all],
                    totalQty: all,
                    buy,
                    disc: round2(disc),
                    amount: round2(itemSub),
                });
            });

            // Others Free product
            (p.freeItems || []).forEach((it, idx) => {
                const qty = n(it.totalQty);
                const unitQty = n(it.unitQty);
                const subQty = n(it.subQty);
                const pcsQty = n(it.pcsQty);
                const perSub = n(it.pcsPerSub);
                const perUnit =
                    n(it.pcsPerUnit) > 0
                        ? n(it.pcsPerUnit)
                        : unitQty > 0
                            ? (qty - pcsQty - subQty * perSub) / unitQty
                            : 0;
                const parentMode = it.parentMode === true;
                const [tu, ts, tp] = splitQty(qty, perUnit, perSub, parentMode);

                out.push({
                    rowId: `${p._id}-f-${idx}`,
                    purchase: p,
                    kind: 'others',
                    productName: it.productName,
                    unit: it.unit,
                    subUnit: it.subUnit,
                    parentMode,
                    main: [0, 0, 0, 0],
                    free: [unitQty, subQty, pcsQty, qty],
                    total: [tu, ts, tp, qty],
                    totalQty: qty,
                    buy: 0,
                    disc: 0,
                    amount: 0,
                });
            });
        });
        return out;
    }, [purchases]);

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
        filters.product,
        filters.company,
        filters.status,
    ].filter(Boolean).length;

    // ===== Dropdown options =====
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

    const productOptions = useMemo(() => {
        const s = filters.product.toLowerCase();
        const m = new Map();
        products.forEach((p) => {
            const name = p.productName || p.name || '';
            if (!name) return;
            const company = p.company || p.companyName || p.businessName || p.supplier || '';
            const phone =
                p.companyContact ||
                p.contactNumber ||
                p.phone ||
                phoneMap.get(String(company).trim().toLowerCase()) ||
                '';
            const key = `${p._id || name}|${company}|${phone}`;
            if (m.has(key)) return;
            const search = `${name} ${company} ${phone}`.toLowerCase();
            if (s && !search.includes(s)) return;
            m.set(key, {
                key,
                title: name,
                sub: `🏢 ${company || 'N/A'}${phone ? ` | 📞 ${phone}` : ''}`,
                value: { name, company, phone },
            });
        });
        return Array.from(m.values()).slice(0, 50);
    }, [products, filters.product, phoneMap]);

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

    // ===== Filter =====
    const filteredRows = useMemo(() => {
        const has = (val, q) => String(val || '').toLowerCase().includes(String(q).trim().toLowerCase());
        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;
        return rows.filter((r) => {
            const item = r.purchase;
            if (st || en) {
                const d = parseToLocalDate(item.purchaseDate);
                if (!d) return false;
                if (st && d < st) return false;
                if (en && d > en) return false;
            }
            if (filters.invoiceNo && !has(item.invoiceNo, filters.invoiceNo)) return false;
            if (filters.product && !has(r.productName, filters.product)) return false;
            if (filters.company && !has(item.company, filters.company)) return false;
            if (filters.companyContact) {
                const ph = phoneOf(item);
                if (ph && ph !== filters.companyContact) return false;
            }
            if (filters.status === 'Received' && !isReceived(item)) return false;
            if (filters.status === 'New Order' && isReceived(item)) return false;
            return true;
        });
    }, [rows, filters, phoneOf]);

    // ===== Pagination =====
    const sortedRows = useMemo(() => (reversed ? [...filteredRows].reverse() : filteredRows), [filteredRows, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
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

    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r.rowId));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRows;
    const printRows = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = { ...dateParts, pcs: printCols.totalPcs };

    const summaryMain = summaryRows.reduce((s, r) => s + r.main[3], 0);
    const summaryFree = summaryRows.reduce((s, r) => s + r.free[3], 0);
    const summaryQty = summaryRows.reduce((s, r) => s + r.totalQty, 0);
    const summaryDiscount = summaryRows.reduce((s, r) => s + r.disc, 0);
    const summaryTotal = summaryRows.reduce((s, r) => s + r.amount, 0);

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
                            <FaBoxes size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Product Wise Purchase Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Purchase / Receive এর সময়ের হিসাব অনুযায়ী প্রতিটি invoice এর product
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
                        <div className="flex items-center gap-1.5 sm:gap-2">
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
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2 ml-auto">
                            <WhatsAppButton page="purchaseProductReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="purchaseProductReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <span className={labelCls}>Product</span>
                            <ComboBox
                                value={filters.product}
                                placeholder="Search or select product..."
                                options={productOptions}
                                emptyText="No product found"
                                onType={(v) => setF({ product: v, company: '', companyContact: '' })}
                                onPick={(o) =>
                                    setF({
                                        product: o.value.name,
                                        company: o.value.company,
                                        companyContact: o.value.phone,
                                    })
                                }
                                onClear={() => setF({ product: '', company: '', companyContact: '' })}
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
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Products</span>
                            <span className="hidden sm:inline">Product Purchase Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-orange-50 text-orange-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Main: </span>
                                <span className="hidden sm:inline">Main Qty: </span>
                                {fmt(summaryMain)}
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Free: </span>
                                <span className="hidden sm:inline">Free Qty: </span>
                                {fmt(summaryFree)}
                            </span>
                            <span className="bg-violet-50 text-violet-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Total Qty: </span>
                                {fmt(summaryQty)}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Disc: </span>
                                <span className="hidden sm:inline">Total Discount: </span>
                                ৳{fmt(summaryDiscount)}
                            </span>
                            <span className="bg-indigo-50 text-indigo-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Amount: </span>
                                <span className="hidden sm:inline">Total Amount: </span>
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
                    ) : filteredRows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No products found!</div>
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

                                {current.map((r) => {
                                    const item = r.purchase;
                                    const checked = selectedIds.includes(r.rowId);
                                    const received = isReceived(item);
                                    const phone = phoneOf(item);
                                    const qp = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${received ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                            <div className="flex items-start gap-2">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.rowId)}
                                                            aria-label="Select"
                                                            className="w-3.5 h-3.5 accent-brand-600 cursor-pointer shrink-0"
                                                        />
                                                        <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{r.productName}</p>
                                                        {invoiceBtn(item, 'shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer')}
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight truncate">
                                                        🏢 {item.company || 'N/A'}
                                                        {phone && <span> · 📞 {phone}</span>}
                                                    </p>
                                                    <div className="flex items-center gap-1.5 min-w-0 text-[10px] text-slate-500 leading-tight">
                                                        <span className="whitespace-nowrap">
                                                            <span className="uppercase text-slate-400 font-bold">Ord: </span>
                                                            {item.purchaseDate || 'N/A'}
                                                        </span>
                                                        <StatusPill received={received} />
                                                        {r.kind === 'others' && <OthersPill />}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 min-w-0 text-[10px] text-slate-500 leading-tight">
                                                        <span className="whitespace-nowrap">
                                                            <span className="uppercase text-slate-400 font-bold">Rec: </span>
                                                            {item.receiveDate || <span className="text-slate-300 font-semibold">N/A</span>}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="shrink-0 flex flex-col gap-1">
                                                    {showMainOf(r) && <MiniQty label="Main" tone="orange" q={r.main} {...qp} />}
                                                    {r.free[3] > 0 && <MiniQty label="Free" tone="emerald" q={r.free} {...qp} />}
                                                    <MiniQty label="Total" tone="violet" q={r.total} {...qp} />
                                                </div>
                                            </div>

                                            <div className="mt-1 flex items-center gap-3 whitespace-nowrap text-[10px] font-semibold text-slate-500">
                                                <span>
                                                    Cost <span className="text-slate-700">৳{fmt(r.buy)}</span>
                                                </span>
                                                <span>
                                                    Disc <span className="text-rose-600">৳{fmt(r.disc)}</span>
                                                </span>
                                                <span>
                                                    Total <span className="text-indigo-700">৳{fmt(r.amount)}</span>
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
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
                                            <PrintTh label="Product" on={printCols.product} onToggle={() => togglePrintCol('product')} />
                                            <PrintTh label="Company" on={printCols.company} onToggle={() => togglePrintCol('company')} />
                                            <PrintTh label="Qty" align="text-center" on={printCols.qty} onToggle={() => togglePrintCol('qty')} />
                                            <PrintTh
                                                label="Total Qty"
                                                align="text-center"
                                                on={printCols.totalQty}
                                                onToggle={() => togglePrintCol('totalQty')}
                                                extra={
                                                    <button
                                                        type="button"
                                                        onClick={() => togglePrintCol('totalPcs')}
                                                        title={printCols.totalPcs ? 'Total Pcs print e ashbe - click kore bad din' : 'Total Pcs print e ashbe na (Qty te () e dekhabe) - click kore add korun'}
                                                        className={`ml-1 px-1.5 py-px rounded-full text-[10px] font-bold normal-case tracking-normal cursor-pointer select-none ${printCols.totalPcs ? 'bg-brand-50 text-brand-600' : 'bg-slate-100 text-slate-400'}`}
                                                    >
                                                        (P)
                                                    </button>
                                                }
                                            />
                                            <PrintTh label="Cost Price" align="text-right" on={printCols.cost} onToggle={() => togglePrintCol('cost')} />
                                            <PrintTh label="Discount" align="text-right" on={printCols.discount} onToggle={() => togglePrintCol('discount')} />
                                            <PrintTh label="Total" align="text-right" on={printCols.total} onToggle={() => togglePrintCol('total')} />
                                            <PrintTh label="Status" on={printCols.status} onToggle={() => togglePrintCol('status')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const item = r.purchase;
                                            const checked = selectedIds.includes(r.rowId);
                                            const phone = phoneOf(item);
                                            const qp = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
                                            return (
                                                <tr key={r.rowId} className={checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.rowId)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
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
                                                        <div className="font-bold text-slate-800">{r.productName}</div>
                                                        <div className="flex items-center gap-1.5 mt-0.5">
                                                            {invoiceBtn(item, 'font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer')}
                                                            {r.kind === 'others' && <OthersPill />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-medium text-slate-700">{item.company || 'N/A'}</div>
                                                        {phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                            {showMainOf(r) && (
                                                                <QtyLine label="Main" tone="orange" q={r.main} showLabel={r.free[3] > 0} {...qp} />
                                                            )}
                                                            {r.free[3] > 0 && <QtyLine label="Free" tone="emerald" q={r.free} {...qp} />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyLine label="Total" tone="violet" q={r.total} showLabel={false} {...qp} />
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-medium text-slate-600 whitespace-nowrap">৳{fmt(r.buy)}</td>
                                                    <td className="px-3 py-3 text-right font-semibold text-rose-600 whitespace-nowrap">৳{fmt(r.disc)}</td>
                                                    <td className="px-3 py-3 text-right font-extrabold text-indigo-700 whitespace-nowrap">৳{fmt(r.amount)}</td>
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

export default PurProductWiseRepo;