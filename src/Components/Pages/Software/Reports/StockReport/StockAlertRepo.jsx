// StockAlertRepo.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBell, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, ComboBox } from '../../Product/ProductUi';

const API = 'http://localhost:5000';

const fmt = (v) => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

const EMPTY_FILTERS = { product: '', company: '', companyContact: '', status: '' };

const PRINT_COL_KEYS = ['product', 'company', 'qty', 'totalQty', 'totalPcs', 'alertQty', 'status', 'value'];
const DEFAULT_PRINT_COLS = {
    product: true,
    company: true,
    qty: true,
    totalQty: true,
    totalPcs: true,
    alertQty: true,
    status: true,
    value: true,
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

const getPerSub = (b) => (b.parentMode === true ? Number(b.pcsPerSub) || 0 : 0);

const getPerUnit = (b) => {
    if (Number(b.pcsPerUnit) > 0) return Number(b.pcsPerUnit);
    const uq = Number(b.unitQty) || 0;
    const sq = Number(b.subQty) || 0;
    const pq = Number(b.pcsQty) || 0;
    if (uq <= 0) return 0;
    const total = b.isFreeProduct ? Number(b.origFreeQty) || 0 : Number(b.origPaidQty) || 0;
    const per = (total - pq - sq * getPerSub(b)) / uq;
    return per > 0 ? per : 0;
};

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

const getCost = (b) => {
    if (b.isFreeProduct) return 0;
    const origPaid = Number(b.origPaidQty ?? b.paidQty) || 0;
    return origPaid > 0 ? (Number(b.netCost) || 0) / origPaid : 0;
};
const getValue = (b) => {
    if (b.isFreeProduct) return 0;
    return getCost(b) * (Number(b.availPaidQty) || 0);
};

const keyOf = (name, company) =>
    `${(name || '').toString().trim().toLowerCase()}|${(company || '').toString().trim().toLowerCase()}`;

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

const STATUS = {
    out: { label: 'Out of Stock', cls: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500' },
    low: { label: 'Low Stock', cls: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
    level: { label: 'At Alert Level', cls: 'bg-sky-50 text-sky-700', dot: 'bg-sky-500' },
};
const ORDER = { out: 0, low: 1, level: 2 };

const STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'low', label: 'Low Stock' },
    { value: 'level', label: 'At Alert Level' },
    { value: 'out', label: 'Out of Stock' },
];

const StatusPill = ({ status }) => {
    const st = STATUS[status];
    return (
        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${st.cls}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
            {st.label}
        </span>
    );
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

const StockAlertRepo = () => {
    const [batches, setBatches] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [sales, setSales] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [salesBulkReturns, setSalesBulkReturns] = useState([]);
    const [damages, setDamages] = useState([]);
    const [adjustments, setAdjustments] = useState([]);
    const [productMaster, setProductMaster] = useState([]);
    const [companies, setCompanies] = useState([]);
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
            const get = async (path) => {
                const res = await fetch(`${API}${path}`, { cache: 'no-store' });
                const data = await res.json().catch(() => []);
                return Array.isArray(data) ? data : [];
            };
            const [b, p, s, br, sbr, d, a, pm, cm] = await Promise.all([
                get('/stock-purchase'),
                get('/purchase'),
                get('/sales'),
                get('/purchase-bulk-return'),
                get('/sales-bulk-return'),
                get('/sales-damage'),
                get('/stock-adjustment'),
                get('/product'),
                get('/company'),
            ]);
            setBatches(b);
            setPurchases(p);
            setSales(s);
            setBulkReturns(br);
            setSalesBulkReturns(sbr);
            setDamages(d);
            setAdjustments(a);
            setProductMaster(pm);
            setCompanies(cm);
        } catch (error) {
            console.error('Error fetching stock alert report:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // Batch wise available qty
    const stockRows = useMemo(() => {
        const purchaseMap = new Map(purchases.map((p) => [String(p._id), p]));
        const buildMap = (list, signFn) => {
            const m = new Map();
            list.forEach((r) =>
                (r.stockAllocations || []).forEach((a) => {
                    const k = String(a.batchId);
                    const cur = m.get(k) || { paid: 0, free: 0 };
                    cur[a.pool === 'paid' ? 'paid' : 'free'] += signFn(a) * (Number(a.qty) || 0);
                    m.set(k, cur);
                })
            );
            return m;
        };
        const bulkMap = buildMap(bulkReturns, () => 1);
        const sbMap = buildMap(salesBulkReturns, () => 1);
        const dmgMap = buildMap(damages, () => 1);
        const adjMap = buildMap(adjustments, (a) => (a.direction === 'out' ? 1 : -1));
        const soldMap = new Map();
        sales.forEach((s) =>
            (s.stockAllocations || []).forEach((a) => {
                const k = String(a.batchId);
                const cur = soldMap.get(k) || { paid: 0, free: 0 };
                const net = Math.max((Number(a.qty) || 0) - (Number(a.returned) || 0), 0);
                const pool = a.pool || ((a.kind || 'main') === 'main' ? 'paid' : 'free');
                cur[pool] += net;
                soldMap.set(k, cur);
            })
        );

        return batches.map((b) => {
            const purchase = purchaseMap.get(String(b.purchaseId));
            let retPaid = 0;
            let retFree = 0;
            (purchase?.returnHistory || []).forEach((ret) => {
                if (b.isFreeProduct) {
                    (ret.freeItems || []).forEach((it) => {
                        if (it.productId === b.productId) retFree += Number(it.returnTotalQty) || 0;
                    });
                } else {
                    (ret.items || []).forEach((it) => {
                        if (it.productId === b.productId) {
                            retPaid += Number(it.returnTotalQty) || 0;
                            retFree += Number(it.returnFreeTotalQty ?? it.returnFreeQty) || 0;
                        }
                    });
                }
            });
            const bulk = bulkMap.get(String(b._id));
            if (bulk) {
                retPaid += bulk.paid;
                retFree += bulk.free;
            }
            const origPaid = Number(b.paidQty) || 0;
            const origFree = Number(b.freeQty) || 0;
            const sold0 = soldMap.get(String(b._id)) || { paid: 0, free: 0 };
            const sb = sbMap.get(String(b._id)) || { paid: 0, free: 0 };
            const dm = dmgMap.get(String(b._id)) || { paid: 0, free: 0 };
            const ad = adjMap.get(String(b._id)) || { paid: 0, free: 0 };
            const sold = {
                paid: sold0.paid - sb.paid + dm.paid + ad.paid,
                free: sold0.free - sb.free + dm.free + ad.free,
            };
            const curPaid = Math.max(origPaid - retPaid, 0);
            const curFree = Math.max(origFree - retFree, 0);
            let availPaid = 0;
            let availFree = 0;
            if (b.isFreeProduct) {
                availFree = Math.max(curFree - (sold.paid + sold.free), 0);
            } else {
                availPaid = Math.max(curPaid - sold.paid, 0);
                availFree = Math.max(curFree - sold.free, 0);
            }
            return {
                ...b,
                origPaidQty: origPaid,
                origFreeQty: origFree,
                availPaidQty: availPaid,
                availFreeQty: availFree,
                companyContact: (b.companyContact || purchase?.phone || purchase?.companyContact || '').toString().trim(),
            };
        });
    }, [batches, purchases, sales, bulkReturns, salesBulkReturns, damages, adjustments]);

    // Product wise group
    const products = useMemo(() => {
        const map = new Map();
        stockRows.forEach((b) => {
            const name = (b.productName || '').toString().trim();
            const company = (b.company || '').toString().trim();
            const phone = (b.companyContact || '').toString().trim();
            const key = `${keyOf(name, company)}|${phone.toLowerCase()}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    productName: name || 'N/A',
                    company: company || 'N/A',
                    companyContact: phone,
                    main: 0,
                    free: 0,
                    value: 0,
                    info: null,
                    productIds: new Set(),
                });
            }
            const g = map.get(key);
            g.main += Number(b.availPaidQty) || 0;
            g.free += Number(b.availFreeQty) || 0;
            g.value += getValue(b);
            if (b.productId) g.productIds.add(String(b.productId));
            const per = getPerUnit(b);
            if (per > 1) g.info = { per, perSub: getPerSub(b), unit: b.unit, subUnit: b.subUnit };
        });
        return Array.from(map.values()).map((g) => ({ ...g, total: g.main + g.free }));
    }, [stockRows]);

    const phoneByName = useMemo(() => {
        const m = new Map();
        companies.forEach((c) => {
            const k = (c.businessName || '').toString().trim().toLowerCase();
            if (k && !m.has(k)) m.set(k, c.contactNumber || '');
        });
        return m;
    }, [companies]);

    const phoneOfCompany = useCallback(
        (name, own) => own || phoneByName.get((name || '').trim().toLowerCase()) || '',
        [phoneByName]
    );

    // Alert qty (product master) er sathe milano
    const alertRows = useMemo(() => {
        const byId = new Map(productMaster.map((p) => [String(p._id), p]));
        const byKey = new Map(
            productMaster.map((p) => [
                `${keyOf(p.productName, p.company)}|${(p.companyContact || '').toString().trim().toLowerCase()}`,
                p,
            ])
        );
        const out = [];
        products.forEach((p) => {
            let master = null;
            for (const id of p.productIds) {
                if (byId.has(id)) {
                    master = byId.get(id);
                    break;
                }
            }
            if (!master) master = byKey.get(p.key) || null;
            if (!master || master.isActive === false) return;

            const alertQty = Number(master.alertQuantity) || 0;
            if (alertQty <= 0) return;
            const total = p.total;
            if (total > alertQty) return;

            let status = 'low';
            if (total <= 0) status = 'out';
            else if (total === alertQty) status = 'level';

            out.push({
                ...p,
                alertQty,
                status,
                phone: p.companyContact || phoneByName.get(p.company.trim().toLowerCase()) || '',
            });
        });
        return out.sort(
            (a, b) => ORDER[a.status] - ORDER[b.status] || a.total - b.total || a.productName.localeCompare(b.productName)
        );
    }, [products, productMaster, phoneByName]);

    // ===== Dropdown options =====
    const productOptions = useMemo(() => {
        const s = filters.product.trim().toLowerCase();
        return productMaster
            .filter((p) => {
                if (!p.productName || p.isActive === false) return false;
                const ph = phoneOfCompany(p.company, p.companyContact);
                return (
                    !s ||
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
    }, [productMaster, filters.product, phoneOfCompany]);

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
    const activeCount = [filters.product, filters.company, filters.status].filter(Boolean).length;

    const filtered = useMemo(() => {
        const pq = filters.product.trim().toLowerCase();
        const cq = filters.company.trim().toLowerCase();
        return alertRows.filter((r) => {
            if (filters.status && r.status !== filters.status) return false;
            if (pq && !r.productName.toLowerCase().includes(pq)) return false;
            if (cq && !r.company.toLowerCase().includes(cq) && !(r.phone || '').toLowerCase().includes(cq)) return false;
            if (filters.companyContact && r.phone && r.phone !== filters.companyContact) return false;
            return true;
        });
    }, [alertRows, filters]);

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
    const grandValue = summaryRows.reduce((s, p) => s + p.value, 0);

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <FaBell size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Stock Alert Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Alert quantity বা তার নিচে থাকা product এর হিসাব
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
                            <WhatsAppButton page="stockAlertReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="stockAlertReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <span className="sm:hidden">Alerts</span>
                            <span className="hidden sm:inline">Stock Alert List</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {alertRows.length}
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
                            <span className="bg-indigo-50 text-indigo-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Value: </span>
                                <span className="hidden sm:inline">Stock Value: </span>
                                ৳{fmt(grandValue)}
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
                        <div className="text-center py-16 text-slate-400 text-sm">
                            {alertRows.length === 0 ? '✅ No product is at alert level, stock is fine!' : 'No product found!'}
                        </div>
                    ) : (
                        <>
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
                                            <PrintTh
                                                label="Status"
                                                align="text-center"
                                                on={printCols.status}
                                                onToggle={() => togglePrintCol('status')}
                                                extra={
                                                    <button
                                                        type="button"
                                                        onClick={() => togglePrintCol('alertQty')}
                                                        title={printCols.alertQty ? 'Alert Qty print e ashbe - click kore bad din' : 'Alert Qty print e ashbe na - click kore add korun'}
                                                        className={`ml-1 px-1.5 py-px rounded-full text-[10px] font-bold normal-case tracking-normal cursor-pointer select-none ${printCols.alertQty ? 'bg-brand-50 text-brand-600' : 'bg-slate-100 text-slate-400'}`}
                                                    >
                                                        (A)
                                                    </button>
                                                }
                                            />
                                            <PrintTh label="Stock Value" align="text-right" on={printCols.value} onToggle={() => togglePrintCol('value')} />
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
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-bold text-slate-800">{p.productName}</div>
                                                        <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
                                                            Alert Qty: {fmt(p.alertQty)} pcs
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-medium text-slate-700">{p.company}</div>
                                                        {p.phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {p.phone}</div>}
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
                                                    <td className="px-3 py-3 text-center whitespace-nowrap">
                                                        <StatusPill status={p.status} />
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-extrabold text-indigo-700 whitespace-nowrap">৳{fmt(p.value)}</td>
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

export default StockAlertRepo;