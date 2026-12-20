// PurCompanyReturnRepo.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaUndoAlt, FaListUl, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';

const n = (v) => Number(v) || 0;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    company: '',
    companyContact: '',
    type: '',
};

const PRINT_COL_KEYS = ['date', 'invoice', 'company', 'type', 'qty', 'retPcs', 'amount'];
const DEFAULT_PRINT_COLS = {
    date: true,
    invoice: true,
    company: true,
    type: true,
    qty: true,
    retPcs: true,
    amount: true,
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

const LINE_TONES = {
    Main: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    Free: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    'Others Free': { l: 'text-amber-500', v: 'text-amber-700', c: 'bg-amber-50 text-amber-700' },
};

// "Main  2 Bundle 1 Pcs (11)"
// 0 hole bad dibe: "2 Bundle", "2 Bundle 5 Pcs"
const qtyText = (l) => {
    const parts = [];
    if (l.u > 0) parts.push(`${l.u} ${l.unit || 'Unit'}`);
    if (l.parentMode && l.s > 0) parts.push(`${l.s} ${l.subUnit || 'Sub'}`);
    if (l.p > 0) parts.push(`${l.p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const QtyCell = ({ lines, compact = false }) => {
    if (!lines || lines.length === 0) return <span className="text-slate-300">N/A</span>;
    if (compact) {
        return (
            <div className="flex flex-col gap-1">
                {lines.map((l, i) => {
                    const c = LINE_TONES[l.label] || LINE_TONES.Main;
                    return (
                        <div key={i} className="flex items-center gap-1.5 whitespace-nowrap min-w-0">
                            <span className={`text-[9px] font-extrabold uppercase leading-none shrink-0 ${c.l}`}>{l.label}</span>
                            <span className={`text-[12px] font-bold ${c.v}`}>
                                {l.u} {l.unit || 'Unit'} {l.parentMode && <>{l.s} {l.subUnit || 'Sub'} </>}{l.p} Pcs
                            </span>
                            <span className={`rounded-full px-1.5 py-px text-[10px] font-extrabold leading-tight shrink-0 ${c.c}`}>({fmt(l.t)})</span>
                            {l.product && (
                                <span className="text-[10px] text-slate-400 font-medium truncate max-w-[90px]">- {l.product}</span>
                            )}
                        </div>
                    );
                })}
            </div>
        );
    }
    const hideLabel = lines.every((l) => l.label === 'Main');
    return (
        <div className="flex flex-col gap-1">
            {lines.map((l, i) => {
                const c = LINE_TONES[l.label] || LINE_TONES.Main;
                return (
                    <div key={i} className="flex items-center gap-1.5 whitespace-nowrap">
                        {!hideLabel && (
                            <span className={`font-extrabold uppercase text-[9px] ${c.l}`}>{l.label}</span>
                        )}
                        <span className={`text-[11px] font-bold ${c.v}`}>{qtyText(l)}</span>
                        <span className={`rounded-full font-extrabold px-1 py-px text-[10px] ${c.c}`}>({fmt(l.t)})</span>
                    </div>
                );
            })}
        </div>
    );
};

const TYPE_BADGE = {
    purchase: 'bg-violet-50 text-violet-700',
    bulk: 'bg-fuchsia-50 text-fuchsia-700',
    damage: 'bg-rose-50 text-rose-700',
};

const TYPE_BAR = {
    purchase: 'bg-violet-500',
    bulk: 'bg-fuchsia-500',
    damage: 'bg-rose-500',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const TypePill = ({ kind, label }) => (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${TYPE_BADGE[kind]}`}>
        {label}
    </span>
);

const TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Purchase Return', label: 'Purchase Return' },
    { value: 'Bulk Return', label: 'Bulk Return' },
    { value: 'Damage Return', label: 'Damage Return' },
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

const PurCompanyReturnRepo = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const [purchases, setPurchases] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damageReturns, setDamageReturns] = useState([]);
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
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const [pRes, bRes, cRes, dRes] = await Promise.all([
                fetch('http://localhost:5000/purchase'),
                fetch('http://localhost:5000/purchase-bulk-return'),
                fetch('http://localhost:5000/company'),
                fetch('http://localhost:5000/damage-return'),
            ]);
            const pData = await pRes.json();
            const bData = await bRes.json();
            const cData = await cRes.json();
            const dData = await dRes.json().catch(() => []);
            setPurchases(Array.isArray(pData) ? pData : []);
            setBulkReturns(Array.isArray(bData) ? bData : []);
            setCompanies(Array.isArray(cData) ? cData : []);
            setDamageReturns(Array.isArray(dData) ? dData : []);
        } catch (error) {
            console.error('Error fetching return report data:', error);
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
        filters.type,
    ].filter(Boolean).length;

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

    const phoneMap = useMemo(() => {
        const m = new Map();
        companies.forEach((c) => m.set((c.businessName || '').trim().toLowerCase(), c.contactNumber || ''));
        return m;
    }, [companies]);

    const invoiceOptions = useMemo(() => {
        const q = filters.invoiceNo.trim().toLowerCase();
        const seen = new Set();
        const list = [];
        const add = (inv, company, id) => {
            const k = String(inv || '').trim();
            if (!k || seen.has(k.toLowerCase())) return;
            if (q && !k.toLowerCase().includes(q)) return;
            seen.add(k.toLowerCase());
            list.push({ key: `${id}-${k}`, title: k, sub: company || '', value: k });
        };
        purchases.forEach((p) => add(p.invoiceNo, p.company, p._id));
        bulkReturns.forEach((b) => add(b.invoiceNo, b.company, b._id));
        damageReturns.forEach((d) => add(d.invoiceNo, d.company, d._id));
        return list.slice(0, 200);
    }, [purchases, bulkReturns, damageReturns, filters.invoiceNo]);

    // ---------- Row build ----------
    const rows = useMemo(() => {
        const buildLine = (label, it, src, uK, sK, pK, tK) => {
            const u = n(it[uK]);
            const s = n(it[sK]);
            const p = n(it[pK]);
            const t = n(it[tK]);
            if (u <= 0 && s <= 0 && p <= 0 && t <= 0) return null;
            return {
                label,
                product: it.productName,
                unit: src?.unit || it.unit,
                subUnit: src?.subUnit || it.subUnit,
                parentMode: (src?.parentMode ?? it.parentMode) === true,
                u,
                s,
                p,
                t,
            };
        };

        const buildDamageLines = (items) => {
            const lines = [];
            (items || []).forEach((it) => {
                const main = buildLine('Main', it, null, 'unitQty', 'subQty', 'pcsQty', 'totalQty');
                if (main) lines.push(main);
                const free = buildLine('Free', it, null, 'freeUnitQty', 'freeSubQty', 'freePcsQty', 'freeQty');
                if (free) lines.push(free);
            });
            return lines;
        };

        const out = [];

        // Purchase Return (returnHistory theke)
        purchases.forEach((order) => {
            (order.returnHistory || []).forEach((ret) => {
                const lines = [];
                (ret.items || []).forEach((it) => {
                    const src = (order.items || []).find((oi) => oi.productId === it.productId);
                    const main = buildLine('Main', it, src, 'returnUnitQty', 'returnSubQty', 'returnPcsQty', 'returnTotalQty');
                    if (main) lines.push(main);
                    const free = buildLine('Free', it, src, 'returnFreeUnitQty', 'returnFreeSubQty', 'returnFreePcsQty', 'returnFreeTotalQty');
                    if (free) lines.push(free);
                });
                (ret.freeItems || []).forEach((it) => {
                    const src = (order.freeItems || []).find((oi) => oi.productId === it.productId);
                    const oth = buildLine('Others Free', it, src, 'returnUnitQty', 'returnSubQty', 'returnPcsQty', 'returnTotalQty');
                    if (oth) lines.push(oth);
                });

                const stamp = ret.createdAt || (String(ret.returnId || '').match(/\d{13}/) || [])[0];
                const time = getTime(ret.createdAt) || (stamp ? Number(stamp) : 0) || getTime(ret.returnDate);

                out.push({
                    rowId: `pr|${order._id}|${ret.returnId}`,
                    kind: 'purchase',
                    orderId: order._id,
                    returnId: ret.returnId,
                    date: ret.returnDate || '',
                    time,
                    editedAt: ret.editedAt || '',
                    invoiceNo: order.invoiceNo,
                    company: order.company || '',
                    phone: order.phone || order.companyContact || '',
                    typeLabel: 'Purchase Return',
                    lines,
                    amount: n(ret.totalReturnAmount),
                });
            });
        });

        // Bulk Return
        bulkReturns.forEach((r) => {
            const lines = [];
            (r.items || []).forEach((it) => {
                const main = buildLine('Main', it, null, 'unitQty', 'subQty', 'pcsQty', 'totalPcs');
                if (main) lines.push(main);
                const free = buildLine('Free', it, null, 'freeUnitQty', 'freeSubQty', 'freePcsQty', 'freeTotalQty');
                if (free) lines.push(free);
            });

            out.push({
                rowId: `bk|${r._id}`,
                kind: 'bulk',
                bulkId: r._id,
                fromPurchase: r.fromPurchase === true,
                purchaseId: r.purchaseId,
                date: r.returnDate || '',
                time: getTime(r.createdAt) || getTime(r.returnDate),
                editedAt: r.editedAt || '',
                invoiceNo: r.invoiceNo,
                company: r.company || '',
                phone: r.phone || r.companyContact || '',
                typeLabel: 'Bulk Return',
                lines,
                amount: n(r.returnAmount),
            });
        });

        // Damage Return (DamageReturnAdd theke - standalone)
        damageReturns.forEach((d) => {
            const lines = buildDamageLines(d.items);
            const amount =
                n(d.damageAmount) || (d.items || []).reduce((s, it) => s + n(it.itemTotal ?? it.subtotal), 0);
            out.push({
                rowId: `dm|${d._id}`,
                kind: 'damage',
                damageId: d._id,
                fromPurchase: false,
                date: d.returnDate || '',
                time: getTime(d.createdAt) || getTime(d.returnDate),
                editedAt: d.editedAt || '',
                invoiceNo: d.invoiceNo,
                company: d.company || '',
                phone: d.phone || d.companyContact || '',
                typeLabel: 'Damage Return',
                lines,
                amount,
            });
        });

        // Damage Return (PurchaseAdd theke - Received purchase er damageItems)
        purchases.forEach((p) => {
            const received = p.receiveStatus === 'Received' || p.receiveStatus === 'Yes';
            if (!received || (p.damageItems || []).length === 0) return;
            const lines = buildDamageLines(p.damageItems);
            const amount = (p.damageItems || []).reduce((s, it) => s + n(it.itemTotal ?? it.subtotal), 0);
            const date = p.receiveDate || p.purchaseDate || '';
            out.push({
                rowId: `dp|${p._id}`,
                kind: 'damage',
                fromPurchase: true,
                purchaseId: p._id,
                date,
                time: getTime(p.damageAt) || getTime(p.createdAt) || getTime(date),
                editedAt: '',
                invoiceNo: p.invoiceNo,
                company: p.company || '',
                phone: p.phone || p.companyContact || '',
                typeLabel: 'Damage Return',
                lines,
                amount,
            });
        });

        out.forEach((r) => {
            r.phone = r.phone || phoneMap.get((r.company || '').trim().toLowerCase()) || '';
        });

        out.sort((a, b) => b.time - a.time);
        return out;
    }, [purchases, bulkReturns, damageReturns, phoneMap]);

    // ---------- Filtering ----------
    const filteredRows = useMemo(() => {
        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;
        const inv = filters.invoiceNo.trim().toLowerCase();
        const comp = filters.company.trim().toLowerCase();
        return rows.filter((r) => {
            if (st || en) {
                const d = parseToLocalDate(r.date);
                if (!d) return false;
                if (st && d < st) return false;
                if (en && d > en) return false;
            }
            if (inv && !String(r.invoiceNo || '').toLowerCase().includes(inv)) return false;
            if (comp && !r.company?.toLowerCase().includes(comp)) return false;
            if (filters.companyContact && r.phone && r.phone !== filters.companyContact) return false;
            if (filters.type && r.typeLabel !== filters.type) return false;
            return true;
        });
    }, [rows, filters]);

    // ---------- Pagination ----------
    const sortedRows = useMemo(() => (reversed ? [...filteredRows].reverse() : filteredRows), [filteredRows, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    // ---------- Selection ----------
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
    const printOptions = { pcs: printCols.retPcs };

    const summaryAmount = summaryRows.reduce((s, r) => s + r.amount, 0);
    const summaryPurchaseRet = summaryRows.filter((r) => r.kind === 'purchase').length;
    const summaryBulkRet = summaryRows.filter((r) => r.kind === 'bulk').length;
    const summaryDamageRet = summaryRows.filter((r) => r.kind === 'damage').length;

    const handleInvoiceClick = (r) => {
        if (r.kind === 'purchase') {
            navigate(`/purchase-return-view/${r.orderId}?returnId=${r.returnId}`);
        } else if (r.kind === 'damage') {
            if (r.fromPurchase) {
                navigate(`/purchase-details/${r.purchaseId}`, { state: { scrollTo: 'damage-products-section', fromReport: true } });
            } else {
                navigate(`/damage-return-details/${r.damageId}`);
            }
        } else if (r.fromPurchase) {
            navigate(`/purchase-details/${r.purchaseId}`, { state: { scrollToReturn: true, fromReport: true } });
        } else {
            navigate(`/purchase-bulk-return-view/${r.bulkId}`);
        }
    };

    const invoiceBtn = (r, cls) => (
        <button type="button" onClick={() => handleInvoiceClick(r)} title="View Details" className={cls}>
            {r.invoiceNo || 'N/A'}
        </button>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaUndoAlt size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight whitespace-nowrap">Purchase Return Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Purchase Return, Bulk Return ও Damage Return এর হিসাব — নতুন return সবার উপরে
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
                            <WhatsAppButton page="purCompanyReturnReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="purCompanyReturnReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <span className={labelCls}>Return Type</span>
                            <SelectBox
                                value={filters.type}
                                options={TYPE_OPTIONS}
                                onChange={(v) => setF({ type: v })}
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
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Returns</span>
                            <span className="hidden sm:inline">Return Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-violet-50 text-violet-700`}>
                                <span className="sm:hidden">Purchase: </span>
                                <span className="hidden sm:inline">Purchase Return: </span>
                                {summaryPurchaseRet}
                            </span>
                            <span className={`${chip} bg-fuchsia-50 text-fuchsia-700`}>
                                <span className="sm:hidden">Bulk: </span>
                                <span className="hidden sm:inline">Bulk Return: </span>
                                {summaryBulkRet}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Damage: </span>
                                <span className="hidden sm:inline">Damage Return: </span>
                                {summaryDamageRet}
                            </span>
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Amount: </span>
                                <span className="hidden sm:inline">Total Return Amount: </span>
                                ৳{fmt(summaryAmount)}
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
                        <div className="text-center py-16 text-slate-400 text-sm">No returns found!</div>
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
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${TYPE_BAR[r.kind]}`} />

                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(r.rowId)}
                                                    aria-label="Select"
                                                    className="w-3.5 h-3.5 accent-brand-600 cursor-pointer shrink-0"
                                                />
                                                <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{r.company || 'N/A'}</p>
                                                {r.phone && (
                                                    <span className="shrink-0 text-[10.5px] text-slate-500 whitespace-nowrap">📞 {r.phone}</span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-1.5 mt-1.5 min-w-0">
                                                {invoiceBtn(r, 'shrink-0 bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full text-[11px] font-bold leading-tight cursor-pointer')}
                                                <TypePill kind={r.kind} label={r.typeLabel} />
                                                <span className="ml-auto text-[10.5px] text-slate-500 font-medium whitespace-nowrap">{r.date || 'N/A'}</span>
                                            </div>


                                            {r.editedAt && (
                                                <p className="text-[10px] text-amber-600 font-semibold leading-tight mt-1">
                                                    Edited: {fmtDateTime(r.editedAt)}
                                                </p>
                                            )}

                                            <div className="mt-1 flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1 overflow-x-auto">
                                                    <QtyCell lines={r.lines} compact />
                                                </div>
                                                <div className="shrink-0 flex items-center gap-1.5 whitespace-nowrap">
                                                    <span className="text-[9px] font-bold text-slate-400 uppercase">Return</span>
                                                    <span className="text-[13px] font-extrabold text-rose-600">৳{fmt(r.amount)}</span>
                                                </div>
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
                                            <PrintTh label="Return Type" on={printCols.type} onToggle={() => togglePrintCol('type')} />
                                            <PrintTh
                                                label="Return Qty"
                                                on={printCols.qty}
                                                onToggle={() => togglePrintCol('qty')}
                                                extra={
                                                    <button
                                                        type="button"
                                                        onClick={() => togglePrintCol('retPcs')}
                                                        title={printCols.retPcs ? 'Ret Pcs print e ashbe - click kore bad din' : 'Ret Pcs print e ashbe na (Qty te () e dekhabe) - click kore add korun'}
                                                        className={`ml-1 px-1.5 py-px rounded-full text-[10px] font-bold normal-case tracking-normal cursor-pointer select-none ${printCols.retPcs ? 'bg-brand-50 text-brand-600' : 'bg-slate-100 text-slate-400'}`}
                                                    >
                                                        (P)
                                                    </button>
                                                }
                                            />
                                            <PrintTh label="Return Amount" align="text-right" on={printCols.amount} onToggle={() => togglePrintCol('amount')} />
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
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-[10px] md:text-xs text-slate-600">
                                                        <div className="font-medium">{r.date || 'N/A'}</div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        {invoiceBtn(r, 'font-mono text-xs font-semibold text-brand-700 hover:underline cursor-pointer')}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-medium text-slate-700">{r.company || 'N/A'}</div>
                                                        {r.phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {r.phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <TypePill kind={r.kind} label={r.typeLabel} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyCell lines={r.lines} />
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-extrabold text-rose-600 whitespace-nowrap">৳{fmt(r.amount)}</td>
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

export default PurCompanyReturnRepo;