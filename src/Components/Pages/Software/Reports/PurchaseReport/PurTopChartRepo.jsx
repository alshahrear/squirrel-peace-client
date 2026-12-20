// PurTopChartRepo.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaTrophy, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, DateInput, ComboBox, Switch } from '../../Product/ProductUi';

const n = (v) => Number(v) || 0;
const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    product: '',
    company: '',
    companyContact: '',
    status: '',
};

const PRINT_COL_KEYS = ['product', 'company', 'qty', 'totalPcs', 'cost', 'subtotal', 'discount', 'grand'];
const DEFAULT_PRINT_COLS = {
    product: true,
    company: true,
    qty: true,
    totalPcs: true,
    cost: true,
    subtotal: true,
    discount: true,
    grand: true,
};

// column name er niche ekta soto dag: dag thakle print e ashbe, click korle on/off
const PrintTh = ({ on, onToggle, label, align = '', extra, className = '', title }) => (
    <th className={`px-3 py-3 ${align} ${className}`}>
        <button
            type="button"
            onClick={onToggle}
            title={title || (on ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun')}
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

const TONES = {
    Main: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    Free: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    'Others Free': { l: 'text-amber-500', v: 'text-amber-700', c: 'bg-amber-50 text-amber-600' },
};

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

const QtyCell = ({ lines, unit, subUnit, parentMode, compact = false, part = 'main' }) => {
    if (compact) {
        const shown = lines.filter((l) => (part === 'others' ? l.label === 'Others Free' : l.label !== 'Others Free'));
        return (
            <div className="flex flex-col gap-1.5">
                {shown.map((l) => {
                    const t = TONES[l.label];
                    const [u, s, p, total] = l.tuple;
                    return (
                        <div key={l.label} className="leading-tight whitespace-nowrap">
                            <div className="flex items-center gap-1">
                                <span className={`text-[8.5px] font-extrabold uppercase ${t.l}`}>{l.label}</span>
                                <span className={`text-[9px] font-bold ${t.v}`}>({fmt(total)})</span>
                            </div>
                            <p className={`text-[10.5px] font-semibold ${t.v}`}>
                                {u} {unit || 'Unit'} {parentMode && <>{s} {subUnit || 'Sub'} </>}
                                {p} Pcs
                            </p>
                        </div>
                    );
                })}
            </div>
        );
    }
    const nonZero = lines.filter((l) => l.tuple[3] > 0);
    const shown = nonZero.length > 0 ? nonZero : lines.slice(0, 1);
    const hideLabel = shown.length === 1 && shown[0].label === 'Main';
    return (
        <div className="flex flex-col gap-1">
            {shown.map((l) => {
                const t = TONES[l.label];
                const total = l.tuple[3];
                return (
                    <div key={l.label} className="flex items-center whitespace-nowrap gap-1.5">
                        {!hideLabel && (
                            <span className={`font-extrabold uppercase text-[9px] ${t.l}`}>{l.label}</span>
                        )}
                        <span className={`text-[11px] font-bold ${t.v}`}>
                            {qtyText(l.tuple, unit, subUnit, parentMode)}
                        </span>
                        <span className={`rounded-full font-extrabold px-1 py-px text-[10px] ${t.c}`}>
                            ({fmt(total)})
                        </span>
                    </div>
                );
            })}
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

const PurTopChartRepo = () => {
    const location = useLocation();

    const [purchases, setPurchases] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [products, setProducts] = useState([]);
    const [isCostView, setIsCostView] = useState(false);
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
    const activeCount = [filters.startDate, filters.endDate, filters.product, filters.company, filters.status].filter(Boolean).length;

    const toggleCostView = () => {
        setIsCostView((v) => !v);
        setSelectedIds([]);
        setCurrentPage(1);
    };

    // ===== Same product + same company = ek row =====
    const rows = useMemo(() => {
        const getPhoneByName = (name) =>
            companies.find((c) => (c.businessName || '').trim().toLowerCase() === (name || '').trim().toLowerCase())?.contactNumber || '';
        const getPurchasePhone = (p) => p.companyContact || p.phone || getPhoneByName(p.company);

        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;

        const dateFiltered = purchases.filter((p) => {
            if (filters.status === 'Received' && !isReceived(p)) return false;
            if (filters.status === 'New Order' && isReceived(p)) return false;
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
        const getEntry = (company, name, base, total) => {
            const key = `${company}|${curPhone}|${name}`;
            phoneByKey.set(key, curPhone);
            if (!map.has(key)) {
                map.set(key, {
                    rowId: key,
                    productName: name,
                    company,
                    unit: base?.unit,
                    subUnit: base?.subUnit,
                    parentMode: base?.parentMode === true,
                    perUnit: getPerUnit(base, total),
                    perSub: n(base?.pcsPerSub),
                    buyPrice: 0,
                    productId: base?.productId,
                    byCost: new Map(),
                    mainQty: 0,
                    freeQty: 0,
                    othersQty: 0,
                    subtotal: 0,
                    discount: 0,
                    grandTotal: 0,
                });
            }
            const e = map.get(key);
            if (!e.perUnit) e.perUnit = getPerUnit(base, total);
            return e;
        };

        const phoneMap = new Map();

        dateFiltered.forEach((p) => {
            const company = p.company || '';
            curPhone = getPurchasePhone(p);

            // Main products
            (p.items || []).forEach((it) => {
                if (!it.productName) return;
                const totalPcs = n(it.totalPcs);
                const e = getEntry(company, it.productName, it, totalPcs);

                const buy = n(it.buyPrice);
                const gross = buy * totalPcs;
                const amountRaw = it.itemTotal ?? it.subtotal;
                const itemSub = n(amountRaw);
                let disc = n(
                    it.discountAmount ??
                    (it.discountType === 'percent' ? (gross * n(it.discount)) / 100 : it.discount)
                );
                if (!disc && itemSub > 0 && gross > itemSub) disc = gross - itemSub;
                const amount = amountRaw !== undefined && amountRaw !== null ? itemSub : gross - disc;

                if (!e.buyPrice && buy > 0) e.buyPrice = buy;
                e.mainQty += totalPcs;
                e.freeQty += n(it.freeTotalQty ?? it.freeQty);
                e.subtotal += gross;
                e.discount += disc;
                e.grandTotal += amount;

                const c = e.byCost.get(buy) || { buyPrice: buy, mainQty: 0, freeQty: 0, othersQty: 0, subtotal: 0, discount: 0, grandTotal: 0 };
                c.mainQty += totalPcs;
                c.freeQty += n(it.freeTotalQty ?? it.freeQty);
                c.subtotal += gross;
                c.discount += disc;
                c.grandTotal += amount;
                e.byCost.set(buy, c);
            });

            // Others Free products
            (p.freeItems || []).forEach((it) => {
                if (!it.productName) return;
                const qty = n(it.totalQty);
                const e = getEntry(company, it.productName, it, qty);
                e.othersQty += qty;

                const c = e.byCost.get(0) || { buyPrice: 0, mainQty: 0, freeQty: 0, othersQty: 0, subtotal: 0, discount: 0, grandTotal: 0 };
                c.othersQty += qty;
                e.byCost.set(0, c);
            });
        });

        const productPriceById = new Map(products.map((p) => [String(p._id), n(p.purchasePrice)]));
        const productPriceByName = new Map(products.map((p) => [p.productName, n(p.purchasePrice)]));

        return Array.from(map.values())
            .map((e) => {
                const mk = (total) => [...splitQty(total, e.perUnit, e.perSub, e.parentMode), total];
                const lines = [{ label: 'Main', tuple: mk(e.mainQty) }];
                if (e.freeQty > 0) lines.push({ label: 'Free', tuple: mk(e.freeQty) });
                if (e.othersQty > 0) lines.push({ label: 'Others Free', tuple: mk(e.othersQty) });
                return {
                    ...e,
                    phone: phoneByKey.get(e.rowId) || '',
                    lines,
                    buyPrice: productPriceById.get(String(e.productId)) ?? productPriceByName.get(e.productName) ?? e.buyPrice,
                    costRows: Array.from(e.byCost.values())
                        .sort((a, b) => b.buyPrice - a.buyPrice)
                        .map((c) => {
                            const cl = [];
                            if (c.mainQty > 0) cl.push({ label: 'Main', tuple: mk(c.mainQty) });
                            if (c.freeQty > 0) cl.push({ label: 'Free', tuple: mk(c.freeQty) });
                            if (c.othersQty > 0) cl.push({ label: 'Others Free', tuple: mk(c.othersQty) });
                            return {
                                ...c,
                                lines: cl,
                                subtotal: round2(c.subtotal),
                                discount: round2(c.discount),
                                grandTotal: round2(c.grandTotal),
                            };
                        }),
                    totalQty: e.mainQty + e.freeQty + e.othersQty,
                    subtotal: round2(e.subtotal),
                    discount: round2(e.discount),
                    grandTotal: round2(e.grandTotal),
                };
            })
            .sort((a, b) => b.grandTotal - a.grandTotal || a.productName.localeCompare(b.productName));
    }, [purchases, companies, products, filters.startDate, filters.endDate, filters.status]);

    // ===== Dropdown options =====
    const productOptions = useMemo(() => {
        const s = filters.product.toLowerCase();
        const phoneByName = new Map();
        companies.forEach((c) => phoneByName.set((c.businessName || '').trim().toLowerCase(), c.contactNumber || ''));
        const m = new Map();
        products.forEach((p) => {
            const name = p.productName || p.name || '';
            if (!name) return;
            const company = p.company || p.companyName || p.businessName || p.supplier || '';
            const phone =
                p.companyContact ||
                p.contactNumber ||
                p.phone ||
                phoneByName.get(String(company).trim().toLowerCase()) ||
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
    }, [products, companies, filters.product]);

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

    // ===== Filtering =====
    const baseFilteredRows = useMemo(
        () =>
            rows.filter((r) => {
                if (filters.product && !r.productName?.toLowerCase().includes(filters.product.toLowerCase())) return false;
                if (filters.company && !r.company?.toLowerCase().includes(filters.company.toLowerCase())) return false;
                if (filters.companyContact && r.phone && r.phone !== filters.companyContact) return false;
                return true;
            }),
        [rows, filters.product, filters.company, filters.companyContact]
    );

    // Cost view on thakle proti cost price er jonno alada row
    const filteredRows = useMemo(
        () =>
            isCostView
                ? baseFilteredRows.flatMap((r) =>
                    r.costRows.map((c) => ({
                        ...r,
                        rowId: `${r.rowId}|${c.buyPrice}`,
                        lines: c.lines,
                        buyPrice: c.buyPrice,
                        subtotal: c.subtotal,
                        discount: c.discount,
                        grandTotal: c.grandTotal,
                        totalQty: c.mainQty + c.freeQty + c.othersQty,
                    }))
                )
                : baseFilteredRows,
        [baseFilteredRows, isCostView]
    );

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
    const printOptions = { pcs: printCols.totalPcs };

    const summaryQty = summaryRows.reduce((s, r) => s + r.totalQty, 0);
    const summarySubtotal = summaryRows.reduce((s, r) => s + r.subtotal, 0);
    const summaryDiscount = summaryRows.reduce((s, r) => s + r.discount, 0);
    const summaryGrand = summaryRows.reduce((s, r) => s + r.grandTotal, 0);

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaTrophy size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight whitespace-nowrap">Purchase Top Chart</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                প্রতিটি product (company সহ) একবারই দেখাবে — মোট Qty, Subtotal, Discount এবং Grand Total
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
                            <WhatsAppButton page="purTopChartReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="purTopChartReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <span className={labelCls}>Status</span>
                            <SelectBox
                                value={filters.status}
                                options={STATUS_OPTIONS}
                                onChange={(v) => setF({ status: v })}
                                placeholder="All"
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Top Chart</span>
                            <span className="hidden sm:inline">Purchase Top Chart</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
                        </span>

                        <button
                            type="button"
                            onClick={() => {
                                setReversed((v) => !v);
                                setCurrentPage(1);
                            }}
                            title={reversed ? 'Showing oldest first' : 'Showing newest first'}
                            aria-label="Reverse order"
                            className={`ml-auto h-8 px-2.5 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${reversed ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                        >
                            {reversed ? <FaSortAmountUp size={12} /> : <FaSortAmountDown size={12} />}
                            <span className="hidden sm:inline">{reversed ? 'Oldest' : 'Newest'}</span>
                        </button>

                        <label className="flex items-center gap-2 cursor-pointer select-none">
                            <span className="text-[11px] sm:text-xs font-semibold text-slate-600 whitespace-nowrap">Cost wise</span>
                            <span className="inline-flex origin-right scale-75 -ml-2">
                                <Switch checked={isCostView} onChange={toggleCostView} label="Cost price wise view" />
                            </span>
                        </label>

                        <div className="order-last basis-full flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-orange-50 text-orange-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Total Qty: </span>
                                {fmt(summaryQty)}
                            </span>
                            <span className="bg-slate-100 text-slate-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Sub: </span>
                                <span className="hidden sm:inline">Subtotal: </span>
                                ৳{fmt(summarySubtotal)}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Disc: </span>
                                <span className="hidden sm:inline">Total Discount: </span>
                                ৳{fmt(summaryDiscount)}
                            </span>
                            <span className="bg-indigo-50 text-indigo-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Total: </span>
                                <span className="hidden sm:inline">Grand Total: </span>
                                ৳{fmt(summaryGrand)}
                            </span>
                            {isSelectionMode && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="ml-auto h-7 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                    Clear Selection ({selectedRows.length})
                                </button>
                            )}
                        </div>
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

                                {current.map((r, i) => {
                                    const checked = selectedIds.includes(r.rowId);
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-brand-500" />
                                            <div className="flex items-start gap-2">
                                                <div className="shrink-0 flex flex-col items-center gap-1">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => handleSelectRow(r.rowId)}
                                                        aria-label="Select"
                                                        className="w-4 h-4 mt-0.5 accent-brand-600 cursor-pointer shrink-0"
                                                    />
                                                    <span className="bg-slate-100 text-slate-500 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight">
                                                        #{start + i + 1}
                                                    </span>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{r.productName}</p>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight truncate mt-0.5">
                                                        🏢 {r.company || 'N/A'}
                                                    </p>
                                                    {r.phone && <p className="text-[10.5px] text-slate-500 leading-tight truncate mt-0.5">📞 {r.phone}</p>}
                                                    <div className="mt-1.5">
                                                        <QtyCell lines={r.lines} unit={r.unit} subUnit={r.subUnit} parentMode={r.parentMode} compact part="main" />
                                                    </div>
                                                </div>
                                                <div className="shrink-0 flex flex-col gap-0.5 min-w-[100px] whitespace-nowrap">
                                                    <div className="flex items-center justify-between gap-3 leading-tight">
                                                        <span className="text-[8.5px] font-normal text-slate-400 uppercase">Cost</span>
                                                        <span className="text-[12px] font-normal text-slate-700">৳{fmt(r.buyPrice)}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3 leading-tight">
                                                        <span className="text-[8.5px] font-normal text-slate-400 uppercase">Subtotal</span>
                                                        <span className="text-[12px] font-normal text-slate-700">৳{fmt(r.subtotal)}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3 leading-tight">
                                                        <span className="text-[8.5px] font-normal text-slate-400 uppercase">Discount</span>
                                                        <span className="text-[12px] font-normal text-rose-600">৳{fmt(r.discount)}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3 leading-tight">
                                                        <span className="text-[8.5px] font-normal text-slate-400 uppercase">Total</span>
                                                        <span className="text-[12px] font-normal text-indigo-700">৳{fmt(r.grandTotal)}</span>
                                                    </div>
                                                    <div className="mt-1.5">
                                                        <QtyCell lines={r.lines} unit={r.unit} subUnit={r.subUnit} parentMode={r.parentMode} compact part="others" />
                                                    </div>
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
                                            <PrintTh label="Product" on={printCols.product} onToggle={() => togglePrintCol('product')} />
                                            <PrintTh label="Company" on={printCols.company} onToggle={() => togglePrintCol('company')} />
                                            <PrintTh
                                                label="Qty"
                                                on={printCols.qty}
                                                onToggle={() => togglePrintCol('qty')}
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
                                            <th className="px-3 py-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => togglePrintCol('cost')}
                                                    title={printCols.cost ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun'}
                                                    className={`inline-block uppercase tracking-wide cursor-pointer select-none leading-tight pb-px border-b ${printCols.cost ? 'border-brand-300' : 'border-transparent'}`}
                                                >
                                                    Cost Price
                                                </button>
                                                <span
                                                    onClick={toggleCostView}
                                                    title="Click to see purchase wise cost prices"
                                                    className="ml-1 cursor-pointer select-none hover:text-brand-700"
                                                >
                                                    {isCostView ? '●' : '○'}
                                                </span>
                                            </th>
                                            <PrintTh label="Subtotal" align="text-right" on={printCols.subtotal} onToggle={() => togglePrintCol('subtotal')} />
                                            <PrintTh label="Discount" align="text-right" on={printCols.discount} onToggle={() => togglePrintCol('discount')} />
                                            <PrintTh label="Grand Total" align="text-right" on={printCols.grand} onToggle={() => togglePrintCol('grand')} />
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
                                                    <td className="px-3 py-3 whitespace-nowrap font-bold text-slate-800">{r.productName}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-medium text-slate-700">{r.company || 'N/A'}</div>
                                                        {r.phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {r.phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyCell lines={r.lines} unit={r.unit} subUnit={r.subUnit} parentMode={r.parentMode} />
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-medium text-slate-600 whitespace-nowrap">৳{fmt(r.buyPrice)}</td>
                                                    <td className="px-3 py-3 text-right font-semibold text-slate-700 whitespace-nowrap">৳{fmt(r.subtotal)}</td>
                                                    <td className="px-3 py-3 text-right font-semibold text-rose-600 whitespace-nowrap">৳{fmt(r.discount)}</td>
                                                    <td className="px-3 py-3 text-right font-extrabold text-indigo-700 whitespace-nowrap">৳{fmt(r.grandTotal)}</td>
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

export default PurTopChartRepo;