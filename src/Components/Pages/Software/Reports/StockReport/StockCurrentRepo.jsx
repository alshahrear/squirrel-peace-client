// StockCurrentRepo.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBoxes, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, ComboBox, DateInput } from '../../Product/ProductUi';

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

const fmt = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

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

// Cost shudhu paid qty diye hisab hobe
const getCost = (b) => {
    if (b.isFreeProduct) return 0;
    const origPaid = Number(b.origPaidQty ?? b.paidQty) || 0;
    return origPaid > 0 ? (Number(b.netCost) || 0) / origPaid : 0;
};
const getValue = (b) => {
    if (b.isFreeProduct) return 0;
    return getCost(b) * (Number(b.availPaidQty) || 0);
};

const EMPTY_FILTERS = { product: '', company: '', companyContact: '', asOfDate: '' };

const PRINT_COL_KEYS = ['product', 'company', 'qty', 'totalQty', 'totalPcs', 'value', 'status'];
const DEFAULT_PRINT_COLS = {
    product: true,
    company: true,
    qty: true,
    totalQty: true,
    totalPcs: true,
    value: true,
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

// 0 hole bad dibe: "2 Box", "2 Box 5 Pcs"
const QtyBlock = ({ label, total, info, tone = 'orange', showLabel = true }) => {
    const TONES = {
        orange: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
        indigo: { l: 'text-indigo-500', v: 'text-indigo-700', c: 'bg-indigo-50 text-indigo-600' },
        emerald: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
        violet: { l: 'text-violet-500', v: 'text-violet-700', c: 'bg-violet-50 text-violet-600' },
        rose: { l: 'text-rose-500', v: 'text-rose-600', c: 'bg-rose-50 text-rose-600' },
    };
    const t = Number(total) || 0;
    let u = 0;
    let s = 0;
    let p = t;
    if (info && info.per > 0) [u, s, p] = splitQty(t, info.per, info.perSub);
    const parts = [];
    if (u > 0) parts.push(`${u} ${info?.unit || 'Unit'}`);
    if (s > 0) parts.push(`${s} ${info?.subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    const c = TONES[tone];
    return (
        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
            {showLabel && <span className={`text-[9px] font-extrabold uppercase ${c.l}`}>{label}</span>}
            <span className={`text-[11px] font-bold ${c.v}`}>{parts.length ? parts.join(' ') : '0 Pcs'}</span>
            <span className={`rounded-full px-1 py-px text-[10px] font-extrabold ${c.c}`}>({fmt(t)})</span>
        </div>
    );
};

const StockCurrentRepo = () => {
    const [batches, setBatches] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [sales, setSales] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [salesBulkReturns, setSalesBulkReturns] = useState([]);
    const [damages, setDamages] = useState([]);
    const [adjustments, setAdjustments] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [productOptions, setProductOptions] = useState([]);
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

    useEffect(() => {
        fetch('http://localhost:5000/company')
            .then((res) => res.json())
            .then((data) => setCompanies(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching companies:', error));
        fetch('http://localhost:5000/product')
            .then((res) => res.json())
            .then((data) => setProductOptions(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching products:', error));
    }, []);

    const fetchAll = useCallback(async () => {
        try {
            setLoading(true);
            const get = async (url) => {
                const res = await fetch(url);
                const data = await res.json();
                return Array.isArray(data) ? data : [];
            };
            const [b, p, s, br, sbr, d, a] = await Promise.all([
                get('http://localhost:5000/stock-purchase'),
                get('http://localhost:5000/purchase'),
                get('http://localhost:5000/sales'),
                get('http://localhost:5000/purchase-bulk-return'),
                get('http://localhost:5000/sales-bulk-return'),
                get('http://localhost:5000/sales-damage'),
                get('http://localhost:5000/stock-adjustment'),
            ]);
            setBatches(b);
            setPurchases(p);
            setSales(s);
            setBulkReturns(br);
            setSalesBulkReturns(sbr);
            setDamages(d);
            setAdjustments(a);
        } catch (error) {
            console.error('Error fetching current stock:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    // company name => phone
    const phoneMap = useMemo(() => {
        const m = new Map();
        companies.forEach((c) => m.set((c.businessName || '').trim().toLowerCase(), c.contactNumber || ''));
        return m;
    }, [companies]);
    const phoneOf = (name, own) => own || phoneMap.get((name || '').trim().toLowerCase()) || '';

    // ===== Filter dropdown options =====
    const companyOptions = useMemo(() => {
        const s = filters.company.toLowerCase();
        return companies
            .filter((c) => (c.businessName || '').toLowerCase().includes(s) || (c.contactNumber || '').toLowerCase().includes(s))
            .slice(0, 50)
            .map((c) => ({ key: c._id, title: c.businessName, sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', value: c }));
    }, [companies, filters.company]);

    const productOpts = useMemo(() => {
        const s = filters.product.toLowerCase();
        return productOptions
            .filter((p) => {
                if (!p.productName || p.isActive === false) return false;
                const ph = phoneOf(p.company, p.companyContact);
                return (
                    p.productName.toLowerCase().includes(s) ||
                    (p.company || '').toLowerCase().includes(s) ||
                    ph.toLowerCase().includes(s)
                );
            })
            .slice(0, 50)
            .map((p) => {
                const ph = phoneOf(p.company, p.companyContact);
                return {
                    key: p._id,
                    title: p.productName,
                    sub: `🏢 ${p.company || 'N/A'}${ph ? ` | 📞 ${ph}` : ''}`,
                    value: p,
                };
            });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [productOptions, filters.product, phoneMap]);

    const setF = (patch) => {
        setFilters((prev) => ({ ...prev, ...patch }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedKeys([]);
        setCurrentPage(1);
    };
    const activeCount = [filters.product, filters.company, filters.asOfDate].filter(Boolean).length;

    // ===== Batch wise available qty =====
    const stockRows = useMemo(() => {
        const purchaseMap = new Map(purchases.map((p) => [String(p._id), p]));

        const asOf = filters.asOfDate ? parseToLocalDate(filters.asOfDate) : null;
        const ok = (v) => {
            if (!asOf) return true;
            const d = parseToLocalDate(v);
            return !d || d <= asOf;
        };

        const buildMap = (list, signFn, dateFn) => {
            const map = new Map();
            list.filter((r) => ok(dateFn(r))).forEach((r) =>
                (r.stockAllocations || []).forEach((a) => {
                    const k = String(a.batchId);
                    const cur = map.get(k) || { paid: 0, free: 0 };
                    cur[a.pool === 'paid' ? 'paid' : 'free'] += signFn(a) * (Number(a.qty) || 0);
                    map.set(k, cur);
                })
            );
            return map;
        };

        const bulkMap = buildMap(bulkReturns, () => 1, (r) => r.returnDate || r.createdAt);
        const sbMap = buildMap(salesBulkReturns, () => 1, (r) => r.returnDate || r.createdAt);
        const dmgMap = buildMap(damages, () => 1, (d) => d.damageDate || d.createdAt);
        const adjMap = buildMap(adjustments, (a) => (a.direction === 'out' ? 1 : -1), (a) => a.adjustmentDate || a.createdAt);

        const soldMap = new Map();
        sales.forEach((s) => {
            if (asOf && !ok(s.deliveryDate || s.deliveredAt || s.orderDate || s.createdAt)) return;
            const allocs = (s.stockAllocations || []).map((a) => ({ ...a, returned: Number(a.returned) || 0 }));
            if (asOf) {
                // ওই date পর্যন্ত হওয়া customer return দিয়ে returned নতুন করে হিসাব
                allocs.forEach((a) => { a.returned = 0; });
                const rm = new Map();
                const addR = (pid, kind, q) => {
                    const key = `${pid}|${kind}`;
                    rm.set(key, (rm.get(key) || 0) + q);
                };
                (s.returnHistory || [])
                    .filter((r) => ok(r.returnDate || r.date || r.createdAt))
                    .forEach((r) => {
                        (r.items || []).forEach((it) => {
                            addR(it.productId, 'main', Number(it.returnTotalQty) || 0);
                            addR(it.productId, 'free', Number(it.returnFreeTotalQty ?? it.returnFreeQty) || 0);
                        });
                        (r.freeItems || []).forEach((it) => addR(it.productId, 'others', Number(it.returnTotalQty) || 0));
                    });
                rm.forEach((q, key) => {
                    const i = key.lastIndexOf('|');
                    const pid = key.slice(0, i);
                    const kind = key.slice(i + 1);
                    let rem = q;
                    allocs
                        .filter((a) => String(a.productId) === pid && (a.kind || 'main') === kind)
                        .reverse()
                        .forEach((a) => {
                            if (rem <= 0) return;
                            const t = Math.min((Number(a.qty) || 0) - a.returned, rem);
                            if (t <= 0) return;
                            a.returned += t;
                            rem -= t;
                        });
                });
            }
            allocs.forEach((a) => {
                const k = String(a.batchId);
                const cur = soldMap.get(k) || { paid: 0, free: 0 };
                const net = Math.max((Number(a.qty) || 0) - a.returned, 0);
                const pool = a.pool || ((a.kind || 'main') === 'main' ? 'paid' : 'free');
                cur[pool] += net;
                soldMap.set(k, cur);
            });
        });

        return batches.filter((b) => ok(b.receiveDate || b.purchaseDate || b.createdAt)).map((b) => {
            const purchase = purchaseMap.get(String(b.purchaseId));
            let retPaid = 0;
            let retFree = 0;

            (purchase?.returnHistory || []).filter((ret) => ok(ret.returnDate || ret.date || ret.createdAt)).forEach((ret) => {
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
                companyContact: b.companyContact || purchase?.phone || purchase?.companyContact || '',
                origPaidQty: origPaid,
                origFreeQty: origFree,
                availPaidQty: availPaid,
                availFreeQty: availFree,
            };
        });
    }, [batches, purchases, sales, bulkReturns, salesBulkReturns, damages, adjustments, filters.asOfDate]);

    // Product name + company onujayi unique row
    const products = useMemo(() => {
        const map = new Map();
        stockRows.forEach((b, idx) => {
            const name = (b.productName || '').toString().trim();
            const company = (b.company || '').toString().trim();
           const cph = (b.companyContact || '').toString().trim().toLowerCase();
            const key = `${name.toLowerCase()}|${company.toLowerCase()}|${cph}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    productName: name || 'N/A',
                    company: company || 'N/A',
                    companyContact: (b.companyContact || '').toString().trim(),
                    main: 0,
                    free: 0,
                    value: 0,
                    batchCount: 0,
                    lastIdx: -1,
                    info: null,
                });
            }
            const g = map.get(key);
            g.main += Number(b.availPaidQty) || 0;
            g.free += Number(b.availFreeQty) || 0;
            g.value += getValue(b);
            g.batchCount += 1;
            g.lastIdx = idx;

            const per = getPerUnit(b);
            if (per > 1 || !g.info) {
                g.info = { per, perSub: getPerSub(b), unit: b.unit, subUnit: b.subUnit };
            }
        });

        return Array.from(map.values())
            .map((g) => ({ ...g, total: g.main + g.free }))
            .sort((a, b) => b.lastIdx - a.lastIdx);
    }, [stockRows]);

    const filtered = useMemo(() => {
        const pq = filters.product.trim().toLowerCase();
        const cq = filters.company.trim().toLowerCase();
        return products.filter((p) => {
            if (pq && !p.productName.toLowerCase().includes(pq)) return false;
            if (cq && !p.company.toLowerCase().includes(cq)) return false;
            if (filters.companyContact && p.companyContact && p.companyContact !== filters.companyContact) return false;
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

    // ===== Selection (Select All = current page) =====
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
    const grandTotal = summaryRows.reduce((s, p) => s + p.total, 0);
    const grandValue = summaryRows.reduce((s, p) => s + p.value, 0);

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
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Current Stock Report</h1>
                                {filters.asOfDate ? (
                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] sm:text-[11px] font-bold whitespace-nowrap">
                                        As of {filters.asOfDate}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 text-[10px] sm:text-[11px] font-bold">
                                        <span className="relative flex h-1.5 w-1.5">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                                        </span>
                                        Live
                                    </span>
                                )}
                            </div>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Batch এর হিসাব অনুযায়ী প্রতিটি product এর বর্তমান stock
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={fetchAll}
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
                            <WhatsAppButton page="stockCurrentReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="stockCurrentReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <span className={labelCls}>Stock As Of Date</span>
                            <DateInput
                                name="asOfDate"
                                value={filters.asOfDate}
                                onChange={(e) => setF({ asOfDate: e.target.value })}
                                placeholder="Select date"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Product</span>
                            <ComboBox
                                value={filters.product}
                                placeholder="Search or select product..."
                                options={productOpts}
                                emptyText="No product found"
                                onType={(v) => setF({ product: v, company: '', companyContact: '' })}
                                onPick={(o) =>
                                    setF({
                                        product: o.value.productName?.trim() || '',
                                        company: o.value.company?.trim() || '',
                                        companyContact: phoneOf(o.value.company, o.value.companyContact),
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
                                onPick={(o) => setF({ company: o.value.businessName, companyContact: o.value.contactNumber || '', product: '' })}
                                onClear={() => setF({ company: '', companyContact: '' })}
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Stocks</span>
                            <span className="hidden sm:inline">Product Stock Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {products.length}
                        </span>
                        {isSelectionMode && (
                            <button
                                type="button"
                                onClick={() => setSelectedKeys([])}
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
                                {fmt(grandTotal)} pcs
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Value: </span>
                                <span className="hidden sm:inline">Total Stock Value: </span>
                                ৳{fmt(grandValue)}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No product found!</div>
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
                                    const phone = phoneOf(p.company, p.companyContact);
                                    const out = p.total <= 0;
                                    return (
                                        <div
                                            key={p.key}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${out ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                                            <div className="flex items-start gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(p.key)}
                                                    aria-label="Select"
                                                    className="w-4 h-4 mt-0.5 accent-brand-600 cursor-pointer shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{p.productName}</p>
                                                        <span className="shrink-0 bg-slate-100 text-slate-500 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight">
                                                            {p.batchCount} batch
                                                        </span>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight truncate mt-0.5">
                                                        🏢 {p.company}
                                                        {phone && <span> · 📞 {phone}</span>}
                                                    </p>
                                                </div>
                                                <div className="shrink-0 text-right">
                                                    <p className="text-[8.5px] font-bold text-slate-400 uppercase leading-none">Value</p>
                                                    <p className="text-[12.5px] font-extrabold text-emerald-700 whitespace-nowrap leading-tight mt-0.5">৳{fmt(p.value)}</p>
                                                </div>
                                            </div>

                                            <div className="mt-1.5 pt-1.5 border-t border-dashed border-slate-200 flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex flex-col gap-1.5">
                                                    <QtyBlock compact label="Main" total={p.main} info={p.info} tone="indigo" />
                                                    <QtyBlock compact label="Free" total={p.free} info={p.info} tone="emerald" />
                                                </div>
                                                <div className="shrink-0 flex flex-col items-end gap-1">
                                                    <QtyBlock compact right label="Total" total={p.total} info={p.info} tone={out ? 'rose' : 'violet'} />
                                                    {out && (
                                                        <span className="px-1.5 py-px rounded-full bg-rose-50 text-rose-600 text-[9px] font-bold whitespace-nowrap">
                                                            Out of stock
                                                        </span>
                                                    )}
                                                </div>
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
                                            <PrintTh label="Stock Value" align="text-center" on={printCols.value} onToggle={() => togglePrintCol('value')} />
                                            <PrintTh label="Status" align="text-center" on={printCols.status} onToggle={() => togglePrintCol('status')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((p, i) => {
                                            const checked = selectedKeys.includes(p.key);
                                            const phone = phoneOf(p.company, p.companyContact);
                                            const out = p.total <= 0;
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
                                                        <div className="text-[11px] font-semibold text-brand-700 mt-0.5">
                                                            {p.batchCount} batch{p.batchCount > 1 ? 'es' : ''}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-medium text-slate-700">{p.company}</div>
                                                        {phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                            {(p.main > 0 || p.free === 0) && (
                                                                <QtyBlock label="Main" total={p.main} info={p.info} tone="orange" showLabel={p.free > 0} />
                                                            )}
                                                            {p.free > 0 && <QtyBlock label="Free" total={p.free} info={p.info} tone="emerald" />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyBlock label="Total" total={p.total} info={p.info} tone={out ? 'rose' : 'violet'} showLabel={false} />
                                                    </td>
                                                    <td className="px-3 py-3 text-center font-extrabold text-indigo-700 whitespace-nowrap">৳{fmt(p.value)}</td>
                                                    <td className="px-3 py-3 text-center whitespace-nowrap">
                                                        <span
                                                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${out ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}
                                                        >
                                                            {out ? 'Out of stock' : 'In Stock'}
                                                        </span>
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

export default StockCurrentRepo;