// PurVsRecSumRepo.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaClipboardList, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';

const n = (v) => Number(v) || 0;
const round2 = (v) => Math.round(n(v) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    product: '',
    company: '',
    companyContact: '',
    remaining: '',
    status: '',
};

const PRINT_COL_KEYS = ['product', 'company', 'ordered', 'received', 'remaining'];
const DEFAULT_PRINT_COLS = { product: true, company: true };

// column name er niche ekta soto dag: dag thakle print e ashbe, click korle on/off
const PrintTh = ({ on, onToggle, label, align = '' }) => (
    <th className={`px-3 py-3 ${align}`}>
        <button
            type="button"
            onClick={onToggle}
            title={on ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun'}
            className={`inline-block uppercase tracking-wide cursor-pointer select-none leading-tight pb-px border-b ${on ? 'border-brand-300' : 'border-transparent'}`}
        >
            {label}
        </button>
    </th>
);

// (P) button
const PcsBtn = ({ on, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        title={on ? 'Pcs alada column e print hobe - click kore bad din' : 'Pcs print e ashbe na - click kore add korun'}
        className={`ml-1 px-1.5 py-px rounded-full text-[10px] font-bold normal-case tracking-normal cursor-pointer select-none ${on ? 'bg-brand-50 text-brand-600' : 'bg-slate-100 text-slate-400'}`}
    >
        (P)
    </button>
);

// Ordered / Received / Remaining: column (underline) ba (P), ekshathe shudhu ekta on thakbe
const GroupTh = ({ label, mode, onQty, onPcs }) => (
    <th className="px-3 py-3">
        <button
            type="button"
            onClick={onQty}
            title={mode === 'qty' ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun'}
            className={`inline-block uppercase tracking-wide cursor-pointer select-none leading-tight pb-px border-b ${mode === 'qty' ? 'border-brand-300' : 'border-transparent'}`}
        >
            {label}
        </button>
        <PcsBtn on={mode === 'pcs'} onClick={onPcs} />
    </th>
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

const getPerUnit = (it, total) => {
    if (!it) return 0;
    if (n(it.pcsPerUnit) > 0) return n(it.pcsPerUnit);
    const unitQty = n(it.unitQty);
    return unitQty > 0 ? (total - n(it.pcsQty) - n(it.subQty) * n(it.pcsPerSub)) / unitQty : 0;
};

const LINE_TONES = {
    Main: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    Free: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    'Others Free': { l: 'text-amber-500', v: 'text-amber-700', c: 'bg-amber-50 text-amber-600' },
};
const REM_ON = { l: 'text-rose-400', v: 'text-rose-600', c: 'bg-rose-50 text-rose-600' };
const REM_OFF = { l: 'text-slate-300', v: 'text-slate-400', c: 'bg-slate-100 text-slate-400' };

// "Main  2 Bundle 1 Pcs (7)"
// 0 hole bad dibe: "2 Bundle", "2 Bundle 5 Pcs"
const qtyText = (tuple, unit, subUnit, parentMode) => {
    const [u, s, p] = tuple;
    const parts = [];
    if (u > 0) parts.push(`${u} ${unit || 'Unit'}`);
    if (parentMode && s > 0) parts.push(`${s} ${subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const QtyLine = ({ line, unit, subUnit, parentMode, remaining = false, compact = false, showLabel = true }) => {
    const t = line.tuple[3];
    const c = remaining ? (t > 0 ? REM_ON : REM_OFF) : LINE_TONES[line.label];
    const short = compact && line.label === 'Others Free' ? 'Others' : line.label;
    const stacked = !compact && line.label === 'Others Free';
    return (
        <div className={`flex items-center whitespace-nowrap ${stacked && showLabel ? 'flex-wrap gap-x-1.5' : compact ? 'gap-1' : 'gap-1.5'}`}>
            {showLabel && (
                <span className={`font-extrabold uppercase ${compact ? 'text-[8px] w-9' : stacked ? 'text-[9px] w-full' : 'text-[9px]'} ${c.l}`}>{short}</span>
            )}
            <span className={`${compact ? 'text-[10px] font-semibold' : 'text-[11px] font-bold'} ${c.v}`}>
                {qtyText(line.tuple, unit, subUnit, parentMode)}
            </span>
            <span className={`rounded-full font-bold ${compact ? 'px-1 text-[9px]' : 'px-1 py-px text-[10px] font-extrabold'} ${c.c}`}>({fmt(t)})</span>
        </div>
    );
};

const QtyCell = ({ lines, unit, subUnit, parentMode, remaining = false, compact = false }) => {
    const nonZero = lines.filter((l) => l.tuple[3] > 0);
    if (remaining && nonZero.length === 0) {
        return <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">No</span>;
    }
    const shown = nonZero.length > 0 ? nonZero : lines.slice(0, 1);
    const hideLabel = shown.length === 1 && shown[0].label === 'Main';
    return (
        <div className="flex flex-col gap-0.5">
            {shown.map((l) => (
                <QtyLine
                    key={l.label}
                    line={l}
                    unit={unit}
                    subUnit={subUnit}
                    parentMode={parentMode}
                    remaining={remaining}
                    compact={compact}
                    showLabel={!hideLabel}
                />
            ))}
        </div>
    );
};

// Mobile: upore label (total), niche Unit / Sub / Pcs
const MiniQty = ({ line, unit, subUnit, parentMode, remaining = false }) => {
    const [u, s, p, t] = line.tuple;
    const c = remaining ? (t > 0 ? REM_ON : REM_OFF) : LINE_TONES[line.label];
    const short = line.label === 'Others Free' ? 'Others' : line.label;
    return (
        <div className="leading-tight min-w-0">
            <div className="flex items-center gap-1 whitespace-nowrap">
                <span className={`text-[8.5px] font-extrabold uppercase ${c.l}`}>{short}</span>
                <span className={`text-[9px] font-bold ${c.v}`}>({fmt(t)})</span>
            </div>
            <p className={`text-[10.5px] font-semibold whitespace-nowrap ${c.v}`}>
                {u} {unit || 'Unit'} {parentMode && <>{s} {subUnit || 'Sub'} </>}{p} Pcs
            </p>
        </div>
    );
};

const STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'New Order', label: 'New Order' },
    { value: 'Received', label: 'Received' },
    { value: 'Remaining', label: 'Received (Remaining আছে)' },
];

const REMAINING_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'has', label: 'Has' },
    { value: 'no', label: 'No' },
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

const SectionLabel = ({ children, tone }) => (
    <p className={`text-[8.5px] font-extrabold uppercase leading-none mb-1 ${tone}`}>{children}</p>
);

const PurVsRecSumRepo = () => {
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
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));
    // proti group: 'qty' (column, default) | 'pcs' (shudhu Pcs column) | '' (off)
    const [grp, setGrp] = useState({ ord: 'qty', rec: 'qty', rem: 'qty' });
    const toggleGrp = (k, mode) => setGrp((g) => ({ ...g, [k]: g[k] === mode ? '' : mode }));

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
            setPurchases(Array.isArray(pData) ? pData : []);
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

    const phoneMapByName = useMemo(() => {
        const m = new Map();
        companies.forEach((c) => m.set((c.businessName || '').trim().toLowerCase(), c.contactNumber || ''));
        return m;
    }, [companies]);
    const phoneOfPurchase = useCallback(
        (p) => p.companyContact || p.phone || phoneMapByName.get((p.company || '').trim().toLowerCase()) || '',
        [phoneMapByName]
    );

    // ===== Same product + same company = ek row, sob purchase er total ekshathe =====
    const rows = useMemo(() => {
        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;

        const dateFiltered = purchases.filter((p) => {
            if (filters.status === 'Received' && !isReceived(p)) return false;
            if (filters.status === 'New Order' && isReceived(p)) return false;
            if (filters.status === 'Remaining' && !isReceived(p)) return false;
            if (!st && !en) return true;
            const d = parseToLocalDate(p.purchaseDate);
            if (!d) return false;
            if (st && d < st) return false;
            if (en && d > en) return false;
            return true;
        });

        const map = new Map();
        let curPhone = '';
        const phoneByKey = new Map();
        const getEntry = (key0, name, company, kind, base) => {
            const key = `${key0}|${curPhone}`;
            phoneByKey.set(key, curPhone);
            if (!map.has(key)) {
                map.set(key, {
                    rowId: key,
                    productName: name,
                    company,
                    kind,
                    unit: base?.unit,
                    subUnit: base?.subUnit,
                    parentMode: base?.parentMode === true,
                    perUnit: 0,
                    perSub: n(base?.pcsPerSub),
                    ordMain: 0,
                    ordFree: 0,
                    recMain: 0,
                    recFree: 0,
                });
            }
            const e = map.get(key);
            if (!e.perUnit) {
                const total = kind === 'others' ? n(base?.totalQty) : n(base?.totalPcs);
                e.perUnit = getPerUnit(base, total);
            }
            return e;
        };

        const phoneMap = new Map();

        dateFiltered.forEach((p) => {
            const received = isReceived(p);
            const company = p.company || '';
            curPhone = phoneOfPurchase(p);

            const ordItems = p.orderSnapshot?.items || p.items || [];
            const ordFree = p.orderSnapshot?.freeItems || p.freeItems || [];
            const recItems = received ? p.items || [] : [];
            const recFree = received ? p.freeItems || [] : [];

            // Main products
            ordItems.forEach((it) => {
                if (!it.productName) return;
                const e = getEntry(`m|${company}|${it.productName}`, it.productName, company, 'main', it);
                e.ordMain += n(it.totalPcs);
                e.ordFree += n(it.freeTotalQty ?? it.freeQty);
            });
            recItems.forEach((it) => {
                if (!it.productName) return;
                const e = getEntry(`m|${company}|${it.productName}`, it.productName, company, 'main', it);
                e.recMain += n(it.totalPcs);
                e.recFree += n(it.freeTotalQty ?? it.freeQty);
            });

            // Others Free products
            ordFree.forEach((it) => {
                if (!it.productName) return;
                const e = getEntry(`f|${company}|${it.productName}`, it.productName, company, 'others', it);
                e.ordMain += n(it.totalQty);
            });
            recFree.forEach((it) => {
                if (!it.productName) return;
                const e = getEntry(`f|${company}|${it.productName}`, it.productName, company, 'others', it);
                e.recMain += n(it.totalQty);
            });
        });

        return Array.from(map.values())
            .map((e) => ({ ...e, phone: phoneByKey.get(e.rowId) || '' }))
            .map((e) => {
                const remMainTotal = Math.max(e.ordMain - e.recMain, 0);
                const remFreeTotal = Math.max(e.ordFree - e.recFree, 0);
                const mk = (total) => [...splitQty(total, e.perUnit, e.perSub, e.parentMode), total];

                if (e.kind === 'others') {
                    return {
                        ...e,
                        ordered: [{ label: 'Others Free', tuple: mk(e.ordMain) }],
                        receivedLines: [{ label: 'Others Free', tuple: mk(e.recMain) }],
                        remaining: [{ label: 'Others Free', tuple: mk(remMainTotal) }],
                        ordTotal: e.ordMain,
                        recTotal: e.recMain,
                        remTotal: remMainTotal,
                    };
                }
                return {
                    ...e,
                    ordered: [
                        { label: 'Main', tuple: mk(e.ordMain) },
                        { label: 'Free', tuple: mk(e.ordFree) },
                    ],
                    receivedLines: [
                        { label: 'Main', tuple: mk(e.recMain) },
                        { label: 'Free', tuple: mk(e.recFree) },
                    ],
                    remaining: [
                        { label: 'Main', tuple: mk(remMainTotal) },
                        { label: 'Free', tuple: mk(remFreeTotal) },
                    ],
                    ordTotal: e.ordMain + e.ordFree,
                    recTotal: e.recMain + e.recFree,
                    remTotal: remMainTotal + remFreeTotal,
                };
            })
            .sort((a, b) => a.productName.localeCompare(b.productName));
    }, [purchases, filters.startDate, filters.endDate, filters.status, phoneOfPurchase]);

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
        filters.product,
        filters.company,
        filters.status,
        filters.remaining,
    ].filter(Boolean).length;

    // ===== Dropdown options =====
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
                phoneMapByName.get(String(company).trim().toLowerCase()) ||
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
    }, [products, filters.product, phoneMapByName]);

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
        return rows.filter((r) => {
            if (filters.product && !has(r.productName, filters.product)) return false;
            if (filters.company && !has(r.company, filters.company)) return false;
            if (filters.companyContact && r.phone && r.phone !== filters.companyContact) return false;
            if (filters.status === 'Remaining' && !(r.remTotal > 0)) return false;
            if (filters.remaining === 'has' && !(r.remTotal > 0)) return false;
            if (filters.remaining === 'no' && !(r.remTotal <= 0)) return false;
            return true;
        });
    }, [rows, filters]);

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
    const grpKeys = (mode, qtyKey, pcsKey) => (mode === 'qty' ? [qtyKey] : mode === 'pcs' ? [pcsKey] : []);
    const printColKeys = PRINT_COL_KEYS.flatMap((k) => {
        if (k === 'ordered') return grpKeys(grp.ord, 'ordered', 'ordPcs');
        if (k === 'received') return grpKeys(grp.rec, 'received', 'recPcs');
        if (k === 'remaining') return grpKeys(grp.rem, 'remaining', 'remPcs');
        return printCols[k] ? [k] : [];
    });
    const printDisabled = loading || printColKeys.length === 0;

    const summaryOrdered = summaryRows.reduce((s, r) => s + r.ordTotal, 0);
    const summaryReceived = summaryRows.reduce((s, r) => s + r.recTotal, 0);
    const summaryRemaining = summaryRows.reduce((s, r) => s + r.remTotal, 0);

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaClipboardList size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight whitespace-nowrap">Purchase vs Receive Summary</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                প্রতিটি product (company সহ) একবারই দেখাবে — মোট কত Order, কত Receive এবং কত Remaining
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
                            <WhatsAppButton page="purVsRecSumReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="purVsRecSumReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <span className={labelCls}>Status</span>
                            <SelectBox
                                value={filters.status}
                                options={STATUS_OPTIONS}
                                onChange={(v) => setF({ status: v })}
                                placeholder="All"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Remaining</span>
                            <SelectBox
                                value={filters.remaining}
                                options={REMAINING_OPTIONS}
                                onChange={(v) => setF({ remaining: v })}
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
                            <span className="sm:hidden">Summary</span>
                            <span className="hidden sm:inline">Purchase vs Receive Summary</span>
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
                                <span className="sm:hidden">Ord: </span>
                                <span className="hidden sm:inline">Total Ordered: </span>
                                {fmt(summaryOrdered)}
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Rec: </span>
                                <span className="hidden sm:inline">Total Received: </span>
                                {fmt(summaryReceived)}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Rem: </span>
                                <span className="hidden sm:inline">Total Remaining: </span>
                                {fmt(summaryRemaining)}
                            </span>
                        </div>
                        <div className={`${isSelectionMode ? '' : 'ml-auto'} lg:order-last flex items-center gap-1 sm:gap-2`}>
                            <button
                                type="button"
                                onClick={() => {
                                    setReversed((v) => !v);
                                    setCurrentPage(1);
                                }}
                                title={reversed ? 'Showing A-Z first' : 'Showing Z-A first'}
                                aria-label="Reverse order"
                                className={`h-8 px-2.5 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${reversed ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                            >
                                {reversed ? <FaSortAmountUp size={12} /> : <FaSortAmountDown size={12} />}
                                <span className="hidden sm:inline">{reversed ? 'Z-A' : 'A-Z'}</span>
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
                                    const checked = selectedIds.includes(r.rowId);
                                    const hasRem = r.remTotal > 0;
                                    const qp = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode, compact: true };
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${hasRem ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                                            <div className="flex flex-col gap-0.5">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => handleSelectRow(r.rowId)}
                                                        aria-label="Select"
                                                        className="w-3.5 h-3.5 accent-brand-600 cursor-pointer shrink-0"
                                                    />
                                                    <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{r.productName}</p>
                                                    {r.kind === 'others' && (
                                                        <span className="ml-auto shrink-0">
                                                            <OthersPill />
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[10.5px] text-slate-500 leading-tight truncate">
                                                    🏢 {r.company || 'N/A'}
                                                    {r.phone && <span> · 📞 {r.phone}</span>}
                                                </p>
                                            </div>

                                            <div className="mt-1.5 pt-1.5 border-t border-dashed border-slate-200 space-y-1.5">
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div>
                                                        <SectionLabel tone="text-orange-500">Ordered</SectionLabel>
                                                        <div className="space-y-1">
                                                            {r.ordered.map((l) => (
                                                                <MiniQty key={l.label} line={l} {...qp} />
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <SectionLabel tone="text-emerald-500">Received</SectionLabel>
                                                        <div className="space-y-1">
                                                            {r.receivedLines.map((l) => (
                                                                <MiniQty key={l.label} line={l} {...qp} />
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                                {!hasRem ? (
                                                    <p className="text-[10.5px] font-semibold text-slate-400 leading-tight text-center">No Remaining</p>
                                                ) : (
                                                    <div className="rounded-lg px-2 py-1 bg-rose-50">
                                                        <SectionLabel tone="text-rose-500">Remaining</SectionLabel>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            {r.remaining
                                                                .filter((l) => l.tuple[3] > 0)
                                                                .map((l) => (
                                                                    <MiniQty key={l.label} line={l} remaining {...qp} />
                                                                ))}
                                                        </div>
                                                    </div>
                                                )}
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
                                            <PrintTh label="Product" on={printCols.product} onToggle={() => togglePrintCol('product')} />
                                            <PrintTh label="Company" on={printCols.company} onToggle={() => togglePrintCol('company')} />
                                            <GroupTh label="Ordered" mode={grp.ord} onQty={() => toggleGrp('ord', 'qty')} onPcs={() => toggleGrp('ord', 'pcs')} />
                                            <GroupTh label="Received" mode={grp.rec} onQty={() => toggleGrp('rec', 'qty')} onPcs={() => toggleGrp('rec', 'pcs')} />
                                            <GroupTh label="Remaining" mode={grp.rem} onQty={() => toggleGrp('rem', 'qty')} onPcs={() => toggleGrp('rem', 'pcs')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const checked = selectedIds.includes(r.rowId);
                                            const qp = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
                                            return (
                                                <tr key={r.rowId} className={checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center align-top">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.rowId)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 align-top hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <div className="font-bold text-slate-800">{r.productName}</div>
                                                        {r.kind === 'others' && (
                                                            <div className="flex flex-col items-start gap-0.5 mt-0.5">
                                                                <OthersPill />
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <div className="font-medium text-slate-700">{r.company || 'N/A'}</div>
                                                        {r.phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {r.phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <QtyCell lines={r.ordered} {...qp} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <QtyCell lines={r.receivedLines} {...qp} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <QtyCell lines={r.remaining} remaining {...qp} />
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

export default PurVsRecSumRepo;