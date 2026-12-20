// StockDamageSummeryRepo.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaExclamationTriangle, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { labelCls, Pager, ComboBox } from '../../Product/ProductUi';

const fmt = (v) => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

const EMPTY_FILTERS = { product: '', company: '', companyContact: '' };

const PRINT_COL_KEYS = ['product', 'company', 'qty', 'totalQty', 'totalPcs', 'amount'];
const DEFAULT_PRINT_COLS = {
    product: true,
    company: true,
    qty: true,
    totalQty: true,
    totalPcs: true,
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

const splitQty = (total, per, perSub = 0) => {
    if (per > 0) {
        const u = Math.floor(total / per);
        let rest = total - u * per;
        let s = 0;
        if (perSub > 0) {
            s = Math.floor(rest / perSub);
            rest = rest - s * perSub;
        }
        return [u, s, Math.round(rest * 100) / 100];
    }
    return [0, 0, total];
};

const TONES = {
    orange: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    emerald: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    violet: { l: 'text-violet-500', v: 'text-violet-700', c: 'bg-violet-50 text-violet-600' },
};

// 0 hole bad dibe: "2 Bundle", "2 Bundle 5 Pcs"
const QtyLine = ({ label, tone, total, info, showLabel = true }) => {
    const c = TONES[tone];
    const t = Number(total) || 0;
    let u = 0;
    let s = 0;
    let p = t;
    if (info && info.per > 0) [u, s, p] = splitQty(t, info.per, info.perSub);
    const parts = [];
    if (u > 0) parts.push(`${u} ${info?.unit || 'Unit'}`);
    if (s > 0) parts.push(`${s} ${info?.subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    return (
        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
            {showLabel && <span className={`text-[9px] font-extrabold uppercase ${c.l}`}>{label}</span>}
            <span className={`text-[11px] font-bold ${c.v}`}>{parts.length ? parts.join(' ') : '0 Pcs'}</span>
            <span className={`rounded-full px-1 py-px text-[10px] font-extrabold ${c.c}`}>({fmt(t)})</span>
        </div>
    );
};

const keyOf = (name, company, phone) =>
    `${(name || '').toString().trim().toLowerCase()}|${(company || '').toString().trim().toLowerCase()}|${(phone || '').toString().trim().toLowerCase()}`;

const StockDamageSummeryRepo = () => {
    const [orders, setOrders] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [damageReturns, setDamageReturns] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [productList, setProductList] = useState([]);
    const [loading, setLoading] = useState(true);

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedKeys, setSelectedKeys] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const get = async (url) => {
                const res = await fetch(url);
                const data = await res.json().catch(() => []);
                return Array.isArray(data) ? data : [];
            };
            const [sales, dmg, pur, dr, comp, prod] = await Promise.all([
                get('http://localhost:5000/sales'),
                get('http://localhost:5000/sales-damage'),
                get('http://localhost:5000/purchase'),
                get('http://localhost:5000/damage-return'),
                get('http://localhost:5000/company'),
                get('http://localhost:5000/product'),
            ]);
            setOrders([...sales, ...dmg.map((d) => ({ ...d, status: 'Delivered', damageItems: d.items || [] }))]);
            setPurchases(pur);
            setDamageReturns(dr);
            setCompanies(comp);
            setProductList(prod);
        } catch (error) {
            console.error('Error fetching damage summary:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // Company te damage return hoye jawa qty (stock theke kome)
    const returnedMap = useMemo(() => {
        const m = new Map();
        const add = (it) => {
            const k = keyOf(it.productName, it.company, it.companyContact);
            const cur = m.get(k) || { main: 0, free: 0 };
            cur.main += Number(it.totalQty) || 0;
            cur.free += Number(it.freeQty) || 0;
            m.set(k, cur);
        };
        purchases.forEach((p) => {
            if (!(p.receiveStatus === 'Received' || p.receiveStatus === 'Yes')) return;
            (p.damageItems || []).forEach(add);
        });
        damageReturns.forEach((r) => (r.items || []).forEach(add));
        return m;
    }, [purchases, damageReturns]);

    // Same product + same company = ekta row (sum)
    const products = useMemo(() => {
        const map = new Map();
        orders
            .filter((o) => o.status === 'Delivered')
            .forEach((o, oi) => {
                (o.damageItems || []).forEach((it) => {
                    const name = (it.productName || '').toString().trim();
                    const company = (it.company || '').toString().trim();
                    const key = keyOf(name, company, it.companyContact);
                    if (!map.has(key)) {
                        map.set(key, {
                            key,
                            productName: name || 'N/A',
                            company: company || 'N/A',
                            companyPhone: '',
                            main: 0,
                            free: 0,
                            amount: 0,
                            lastIdx: -1,
                            info: null,
                        });
                    }
                    const g = map.get(key);
                    if (!g.companyPhone) {
                        g.companyPhone = (
                            it.companyContact ||
                            companies.find((c) => (c.businessName || '').trim().toLowerCase() === company.toLowerCase())?.contactNumber ||
                            ''
                        )
                            .toString()
                            .trim();
                    }
                    g.main += Number(it.totalQty) || 0;
                    g.free += Number(it.freeQty) || 0;
                    g.amount += Number(it.itemTotal ?? it.subtotal) || 0;
                    g.lastIdx = oi;
                    const per = Number(it.pcsPerUnit) || 0;
                    if (per > 0 && (!g.info || per > 1)) {
                        g.info = {
                            per,
                            perSub: it.parentMode === true ? Number(it.pcsPerSub) || 0 : 0,
                            unit: it.unit,
                            subUnit: it.subUnit,
                        };
                    }
                });
            });

        return Array.from(map.values())
            .map((g) => {
                const r = returnedMap.get(g.key) || { main: 0, free: 0 };
                const main = Math.max(g.main - r.main, 0);
                const free = Math.max(g.free - r.free, 0);
                const oldTotal = g.main + g.free;
                return {
                    ...g,
                    main,
                    free,
                    total: main + free,
                    amount: oldTotal > 0 ? g.amount * ((main + free) / oldTotal) : 0,
                };
            })
            .filter((g) => g.total > 0)
            .sort((a, b) => b.lastIdx - a.lastIdx);
    }, [orders, returnedMap, companies]);

    // ===== Dropdown options =====
    const companyPhoneMap = useMemo(() => {
        const m = new Map();
        companies.forEach((c) => m.set((c.businessName || '').trim().toLowerCase(), c.contactNumber || ''));
        return m;
    }, [companies]);
    const phoneOfCompany = useCallback(
        (name, own) => own || companyPhoneMap.get((name || '').trim().toLowerCase()) || '',
        [companyPhoneMap]
    );

    const productOptions = useMemo(() => {
        const s = filters.product.trim().toLowerCase();
        return productList
            .filter((p) => {
                if (!p.productName || p.isActive === false) return false;
                const ph = phoneOfCompany(p.company, p.companyContact);
                return (
                    p.productName.toLowerCase().includes(s) ||
                    (p.company || '').toLowerCase().includes(s) ||
                    ph.toLowerCase().includes(s)
                );
            })
            .slice(0, 50)
            .map((p) => {
                const ph = phoneOfCompany(p.company, p.companyContact);
                return {
                    key: p._id,
                    title: p.productName,
                    sub: `🏢 ${p.company || 'N/A'}${ph ? ` | 📞 ${ph}` : ''}`,
                    value: p,
                };
            });
    }, [productList, filters.product, phoneOfCompany]);

    const companyOptions = useMemo(() => {
        const s = filters.company.trim().toLowerCase();
        return companies
            .filter((c) => (c.businessName || '').toLowerCase().includes(s) || (c.contactNumber || '').toLowerCase().includes(s))
            .slice(0, 50)
            .map((c) => ({ key: c._id, title: c.businessName, sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', value: c }));
    }, [companies, filters.company]);

    const setF = (patch) => {
        setFilters((prev) => ({ ...prev, ...patch }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedKeys([]);
        setCurrentPage(1);
    };
    const activeCount = [filters.product, filters.company].filter(Boolean).length;

    const filtered = useMemo(() => {
        const pq = filters.product.trim().toLowerCase();
        const cq = filters.company.trim().toLowerCase();
        return products.filter((p) => {
            if (pq && !p.productName.toLowerCase().includes(pq)) return false;
            if (cq && !p.company.toLowerCase().includes(cq)) return false;
            if (filters.companyContact && p.companyPhone && p.companyPhone !== filters.companyContact) return false;
            return true;
        });
    }, [products, filters]);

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
    const isAllSelected = current.length > 0 && current.every((p) => selectedKeys.includes(p.key));
    const handleSelectAll = () => {
        const keys = current.map((p) => p.key);
        if (isAllSelected) setSelectedKeys((prev) => prev.filter((k) => !keys.includes(k)));
        else setSelectedKeys((prev) => [...new Set([...prev, ...keys])]);
    };
    const handleSelectRow = (key) =>
        setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

    const selectedRows = sortedRows.filter((p) => selectedKeys.includes(p.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;
    const printRows = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = { pcs: printCols.totalPcs };
    const grandMain = summaryRows.reduce((s, p) => s + p.main, 0);
    const grandFree = summaryRows.reduce((s, p) => s + p.free, 0);
    const grandQty = summaryRows.reduce((s, p) => s + p.total, 0);
    const grandAmount = summaryRows.reduce((s, p) => s + p.amount, 0);

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <FaExclamationTriangle size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Damage Summary Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                বর্তমান Damage Stock এর product ও company অনুযায়ী মোট হিসাব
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
                            <WhatsAppButton page="stockDamageSummaryReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="stockDamageSummaryReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <span className={labelCls}>Product</span>
                            <ComboBox
                                value={filters.product}
                                placeholder="Search or select product..."
                                options={productOptions}
                                emptyText="No product found"
                                onType={(v) => setF({ product: v, company: '', companyContact: '' })}
                                onPick={(o) =>
                                    setF({
                                        product: o.value.productName?.trim() || '',
                                        company: o.value.company?.trim() || '',
                                        companyContact: phoneOfCompany(o.value.company, o.value.companyContact),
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
                                onPick={(o) =>
                                    setF({
                                        company: o.value.businessName || '',
                                        companyContact: o.value.contactNumber || '',
                                    })
                                }
                                onClear={() => setF({ company: '', companyContact: '' })}
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Damages</span>
                            <span className="hidden sm:inline">Damage Summary</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {products.length}
                        </span>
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
                                {fmt(grandMain)}
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Free: </span>
                                <span className="hidden sm:inline">Free Qty: </span>
                                {fmt(grandFree)}
                            </span>
                            <span className="bg-violet-50 text-violet-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Total Qty: </span>
                                {fmt(grandQty)} pcs
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Sell: </span>
                                <span className="hidden sm:inline">Total Sell: </span>
                                ৳{fmt(grandAmount)}
                            </span>
                        </div>
                        {isSelectionMode && (
                            <button
                                type="button"
                                onClick={() => setSelectedKeys([])}
                                className="ml-auto lg:order-last h-7 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                                Clear Selection ({selectedRows.length})
                            </button>
                        )}
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No damage product found!</div>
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

                                {current.map((p) => {
                                    const checked = selectedKeys.includes(p.key);
                                    return (
                                        <div
                                            key={p.key}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-rose-500" />
                                            <div className="flex items-start gap-2">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(p.key)}
                                                            aria-label="Select"
                                                            className="w-3.5 h-3.5 accent-brand-600 cursor-pointer shrink-0"
                                                        />
                                                        <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{p.productName}</p>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight truncate">
                                                        🏢 {p.company}
                                                        {p.companyPhone && <span> · 📞 {p.companyPhone}</span>}
                                                    </p>
                                                </div>
                                                <div className="shrink-0 flex flex-col gap-0 leading-tight">
                                                    <QtyLine compact label="Main" tone="orange" total={p.main} info={p.info} />
                                                    <QtyLine compact label="Free" tone="emerald" total={p.free} info={p.info} />
                                                    <QtyLine compact label="Total" tone="violet" total={p.total} info={p.info} />
                                                </div>
                                            </div>
                                            <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-2 py-1">
                                                <span className="text-[9px] font-bold text-slate-500 uppercase">Sell Total</span>
                                                <span className="text-[13px] font-extrabold text-rose-600 whitespace-nowrap">৳{fmt(p.amount)}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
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
                                            <PrintTh label="Sell Total" align="text-center" on={printCols.amount} onToggle={() => togglePrintCol('amount')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((p, i) => {
                                            const checked = selectedKeys.includes(p.key);
                                            return (
                                                <tr key={p.key} className={checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(p.key)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap font-bold text-slate-800">{p.productName}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-medium text-slate-700">{p.company}</div>
                                                        {p.companyPhone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {p.companyPhone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                            {(p.main > 0 || p.free === 0) && (
                                                                <QtyLine label="Main" tone="orange" total={p.main} info={p.info} showLabel={p.free > 0} />
                                                            )}
                                                            {p.free > 0 && <QtyLine label="Free" tone="emerald" total={p.free} info={p.info} />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyLine label="Total" tone="violet" total={p.total} info={p.info} showLabel={false} />
                                                    </td>
                                                    <td className="px-3 py-3 text-center font-extrabold text-rose-600 whitespace-nowrap">৳{fmt(p.amount)}</td>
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

export default StockDamageSummeryRepo;