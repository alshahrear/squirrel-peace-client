// PurVsRecDateRepo.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaCalendarAlt, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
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
    remaining: '',
};

const PRINT_COL_KEYS = ['date', 'product', 'company', 'status', 'ordered', 'received', 'remaining'];
const DEFAULT_PRINT_COLS = {
    date: true,
    product: true,
    company: true,
    status: false,
    ordered: true,
    received: true,
    remaining: true,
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

// (P) button: ekshathe shudhu ekta column er Pcs alada column e ashbe
const PcsBtn = ({ on, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        title={on ? 'Pcs alada column e print hobe - click kore bad din' : 'Pcs print e alada column e ashbe na (Qty te () e dekhabe) - click kore add korun'}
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

const getPerUnit = (it, total) => {
    if (!it) return 0;
    if (n(it.pcsPerUnit) > 0) return n(it.pcsPerUnit);
    const unitQty = n(it.unitQty);
    return unitQty > 0 ? (total - n(it.pcsQty) - n(it.subQty) * n(it.pcsPerSub)) / unitQty : 0;
};

const mainTuple = (it) => (it ? [n(it.unitQty), n(it.subQty), n(it.pcsQty), n(it.totalPcs)] : [0, 0, 0, 0]);
const freeTuple = (it) =>
    it
        ? [n(it.freeUnitQty), n(it.freeSubQty), n(it.freePcsQty), n(it.freeTotalQty ?? it.freeQty)]
        : [0, 0, 0, 0];
const othersTuple = (it) => (it ? [n(it.unitQty), n(it.subQty), n(it.pcsQty), n(it.totalQty)] : [0, 0, 0, 0]);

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

const NotReceivePill = () => (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold whitespace-nowrap">
        Not Rec
    </span>
);

const QtyCell = ({ lines, unit, subUnit, parentMode, remaining = false, notReceived = false, compact = false }) => {
    if (notReceived) return <NotReceivePill />;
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

const StatusPill = ({ received }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${received ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
    >
        {received ? 'Received' : 'New Order'}
    </span>
);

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

const PurVsRecDateRepo = () => {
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
    // proti group: 'qty' (column, default) | 'pcs' (shudhu Pcs column) | '' (off)
    const [grp, setGrp] = useState({ ord: 'qty', rec: 'qty', rem: 'qty' });
    const toggleGrp = (k, mode) => setGrp((g) => ({ ...g, [k]: g[k] === mode ? '' : mode }));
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

    // ===== Row build: Ordered vs Received vs Remaining =====
    const rows = useMemo(() => {
        const out = [];
        purchases.forEach((p) => {
            const received = isReceived(p);

            // Order er somoyer data: orderSnapshot thakle seta, na thakle items
            const ordItems = p.orderSnapshot?.items || p.items || [];
            const ordFree = p.orderSnapshot?.freeItems || p.freeItems || [];

            // Receive er data (shudhu Received hole)
            const recItems = received ? p.items || [] : [];
            const recFree = received ? p.freeItems || [] : [];

            // Main products
            const mainNames = [...new Set([...ordItems, ...recItems].map((i) => i.productName).filter(Boolean))];
            mainNames.forEach((name, idx) => {
                const o = ordItems.find((i) => i.productName === name);
                const r = recItems.find((i) => i.productName === name);
                const base = o || r;

                const oMain = mainTuple(o);
                const oFree = freeTuple(o);
                const rMain = mainTuple(r);
                const rFree = freeTuple(r);

                const parentMode = base.parentMode === true;
                const perSub = n(base.pcsPerSub);
                const perUnit = getPerUnit(base, n(base.totalPcs));

                const remMainTotal = Math.max(oMain[3] - rMain[3], 0);
                const remFreeTotal = Math.max(oFree[3] - rFree[3], 0);
                const remMain = [...splitQty(remMainTotal, perUnit, perSub, parentMode), remMainTotal];
                const remFree = [...splitQty(remFreeTotal, perUnit, perSub, parentMode), remFreeTotal];

                out.push({
                    rowId: `${p._id}-m-${idx}`,
                    purchase: p,
                    kind: 'main',
                    productName: name,
                    unit: base.unit,
                    subUnit: base.subUnit,
                    parentMode,
                    ordered: [
                        { label: 'Main', tuple: oMain },
                        { label: 'Free', tuple: oFree },
                    ],
                    receivedLines: [
                        { label: 'Main', tuple: rMain },
                        { label: 'Free', tuple: rFree },
                    ],
                    remaining: [
                        { label: 'Main', tuple: remMain },
                        { label: 'Free', tuple: remFree },
                    ],
                    ordTotal: oMain[3] + oFree[3],
                    recTotal: rMain[3] + rFree[3],
                    remTotal: remMainTotal + remFreeTotal,
                });
            });

            // Others Free products
            const freeNames = [...new Set([...ordFree, ...recFree].map((i) => i.productName).filter(Boolean))];
            freeNames.forEach((name, idx) => {
                const o = ordFree.find((i) => i.productName === name);
                const r = recFree.find((i) => i.productName === name);
                const base = o || r;

                const oT = othersTuple(o);
                const rT = othersTuple(r);

                const parentMode = base.parentMode === true;
                const perSub = n(base.pcsPerSub);
                const perUnit = getPerUnit(base, n(base.totalQty));

                const remTotal = Math.max(oT[3] - rT[3], 0);
                const remT = [...splitQty(remTotal, perUnit, perSub, parentMode), remTotal];

                out.push({
                    rowId: `${p._id}-f-${idx}`,
                    purchase: p,
                    kind: 'others',
                    productName: name,
                    unit: base.unit,
                    subUnit: base.subUnit,
                    parentMode,
                    ordered: [{ label: 'Others Free', tuple: oT }],
                    receivedLines: [{ label: 'Others Free', tuple: rT }],
                    remaining: [{ label: 'Others Free', tuple: remT }],
                    ordTotal: oT[3],
                    recTotal: rT[3],
                    remTotal,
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
        filters.remaining,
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
            const rec = isReceived(item);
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
            if (filters.status === 'Received' && !rec) return false;
            if (filters.status === 'New Order' && rec) return false;
            if (filters.status === 'Remaining' && !(rec && r.remTotal > 0)) return false;
            if (filters.remaining === 'has' && !(rec && r.remTotal > 0)) return false;
            if (filters.remaining === 'no' && !(rec && r.remTotal <= 0)) return false;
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
    const grpKeys = (mode, qtyKey, pcsKey) => (mode === 'qty' ? [qtyKey] : mode === 'pcs' ? [pcsKey] : []);
    const printColKeys = PRINT_COL_KEYS.flatMap((k) => {
        if (k === 'ordered') return grpKeys(grp.ord, 'ordered', 'ordPcs');
        if (k === 'received') return grpKeys(grp.rec, 'received', 'recPcs');
        if (k === 'remaining') return grpKeys(grp.rem, 'remaining', 'remPcs');
        return printCols[k] ? [k] : [];
    });
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = { ...dateParts };

    const summaryOrdered = summaryRows.reduce((s, r) => s + r.ordTotal, 0);
    const summaryReceived = summaryRows.reduce((s, r) => s + r.recTotal, 0);
    const summaryRemaining = summaryRows.reduce((s, r) => s + r.remTotal, 0);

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
                            <FaCalendarAlt size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight whitespace-nowrap">Purchase & Receive Date Wise</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                কত Order দিয়েছি, কত Receive করেছি এবং কত Remaining আছে — প্রতিটি product অনুযায়ী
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
                            <WhatsAppButton page="purVsRecDateReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="purVsRecDateReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                        <div>
                            <span className={labelCls}>Remaining</span>
                            <SelectBox
                                value={filters.remaining}
                                options={REMAINING_OPTIONS}
                                onChange={(v) => setF({ remaining: v })}
                                placeholder="All"
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Products</span>
                            <span className="hidden sm:inline">Purchase & Receive Report</span>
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
                                    const rec = isReceived(item);
                                    const phone = phoneOf(item);
                                    const qp = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode, compact: true };
                                    const hasRem = rec && r.remTotal > 0;
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${!rec ? 'bg-amber-500' : hasRem ? 'bg-rose-500' : 'bg-emerald-500'}`} />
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
                                                    {invoiceBtn(item, 'shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer')}
                                                    <span className="ml-auto shrink-0 flex items-center gap-1">
                                                        {r.kind === 'others' && <OthersPill />}
                                                        <StatusPill received={rec} />
                                                    </span>
                                                </div>
                                                <p className="text-[10.5px] text-slate-500 leading-tight truncate">
                                                    🏢 {item.company || 'N/A'}
                                                    {phone && <span> · 📞 {phone}</span>}
                                                </p>
                                                <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                    <span className="uppercase text-slate-400 font-bold">Order: </span>
                                                    {item.purchaseDate || 'N/A'}
                                                    <span className="uppercase text-slate-400 font-bold ml-2">Rec: </span>
                                                    {item.receiveDate || <span className="text-slate-300 font-semibold">N/A</span>}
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
                                                        {rec ? (
                                                            <div className="space-y-1">
                                                                {r.receivedLines.map((l) => (
                                                                    <MiniQty key={l.label} line={l} {...qp} />
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <NotReceivePill />
                                                        )}
                                                    </div>
                                                </div>
                                                {rec && !hasRem ? (
                                                    <p className="text-[10.5px] font-semibold text-slate-400 leading-tight text-center">No Remaining</p>
                                                ) : (
                                                    <div className={`rounded-lg px-2 py-1 ${hasRem ? 'bg-rose-50' : 'bg-slate-50'}`}>
                                                        <SectionLabel tone={hasRem ? 'text-rose-500' : 'text-slate-400'}>Remaining</SectionLabel>
                                                        {rec ? (
                                                            <div className="grid grid-cols-2 gap-2">
                                                                {r.remaining
                                                                    .filter((l) => l.tuple[3] > 0)
                                                                    .map((l) => (
                                                                        <MiniQty key={l.label} line={l} remaining {...qp} />
                                                                    ))}
                                                            </div>
                                                        ) : (
                                                            <NotReceivePill />
                                                        )}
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
                                            <PrintTh label="Date" on={printCols.date} onToggle={() => togglePrintCol('date')} />
                                            <PrintTh label="Product" on={printCols.product} onToggle={() => togglePrintCol('product')} />
                                            <PrintTh label="Company" on={printCols.company} onToggle={() => togglePrintCol('company')} />
                                            <PrintTh label="Status" on={printCols.status} onToggle={() => togglePrintCol('status')} />
                                            <GroupTh label="Ordered" mode={grp.ord} onQty={() => toggleGrp('ord', 'qty')} onPcs={() => toggleGrp('ord', 'pcs')} />
                                            <GroupTh label="Received" mode={grp.rec} onQty={() => toggleGrp('rec', 'qty')} onPcs={() => toggleGrp('rec', 'pcs')} />
                                            <GroupTh label="Remaining" mode={grp.rem} onQty={() => toggleGrp('rem', 'qty')} onPcs={() => toggleGrp('rem', 'pcs')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const item = r.purchase;
                                            const checked = selectedIds.includes(r.rowId);
                                            const rec = isReceived(item);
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
                                                    <td className="px-3 py-3 text-slate-400 align-top hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-[10px] md:text-xs text-slate-600 align-top">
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
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <div className="font-bold text-slate-800">{r.productName}</div>
                                                        <div className="flex flex-col items-start gap-0.5 mt-0.5">
                                                            {invoiceBtn(item, 'font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer')}
                                                            {r.kind === 'others' && <OthersPill />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <div className="font-medium text-slate-700">{item.company || 'N/A'}</div>
                                                        {phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <StatusPill received={rec} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <QtyCell lines={r.ordered} {...qp} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <QtyCell lines={r.receivedLines} notReceived={!rec} {...qp} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap align-top">
                                                        <QtyCell lines={r.remaining} remaining notReceived={!rec} {...qp} />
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

export default PurVsRecDateRepo;