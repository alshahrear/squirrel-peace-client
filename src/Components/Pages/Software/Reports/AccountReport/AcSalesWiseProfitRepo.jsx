import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaTimes, FaChartLine, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiPhone, FiBriefcase, FiArrowUpRight, FiArrowDownRight } from 'react-icons/fi';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round(n(v) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-BD', { maximumFractionDigits: 2 });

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

const getPool = (a) => a.pool || ((a.kind || 'main') === 'main' ? 'paid' : 'free');

// Purchase item net cost (product subtotal - overall discount +/- adjustment)
const getPurchaseItemNetCost = (purchase, item) => {
    const pItems = purchase?.items || [];
    const sumSub = pItems.reduce((s, x) => s + (n(x.itemTotal ?? x.subtotal)), 0);
    if (!item || sumSub <= 0) return null;
    const ov =
        purchase.overallDiscountValue !== undefined && purchase.overallDiscountValue !== null && purchase.overallDiscountValue !== ''
            ? n(purchase.overallDiscountValue)
            : purchase.overallDiscountType === 'percent'
                ? (sumSub * n(purchase.overallDiscount)) / 100
                : n(purchase.overallDiscount);
    const adj = n(purchase.adjustment?.amount);
    const pay = Math.max(sumSub - ov + (purchase.adjustment?.type === '-' ? -adj : adj), 0);
    return r2((pay * n(item.itemTotal ?? item.subtotal)) / sumSub);
};

const getBatchCostPerPcs = (batch, purchase) => {
    if (!batch || batch.isFreeProduct) return 0;
    let netCost = n(batch.netCost);
    if (purchase) {
        const pIt = (purchase.items || []).find((x) => String(x.productId) === String(batch.productId));
        const nc = pIt ? getPurchaseItemNetCost(purchase, pIt) : null;
        if (nc !== null) netCost = nc;
    }
    const origPaid = n(batch.paidQty);
    return origPaid > 0 ? r2(netCost / origPaid) : 0;
};

const getSaleItemNetPricePerPcs = (sale, item) => {
    const sItems = sale?.items || [];
    const sumSub = sItems.reduce((s, x) => s + n(x.itemTotal ?? x.subtotal), 0);
    const paidQty = n(item?.totalPcs);
    if (!item || sumSub <= 0 || paidQty <= 0) return n(item?.sellPricePcs ?? item?.sellPrice);
    const ov =
        sale.overallDiscountValue !== undefined && sale.overallDiscountValue !== null && sale.overallDiscountValue !== ''
            ? n(sale.overallDiscountValue)
            : sale.overallDiscountType === 'percent'
                ? (sumSub * n(sale.overallDiscount)) / 100
                : n(sale.overallDiscount);
    const adj = n(sale.adjustment?.amount);
    const pay = Math.max(sumSub - ov + (sale.adjustment?.type === '-' ? -adj : adj), 0);
    const net = (pay * n(item.itemTotal ?? item.subtotal)) / sumSub;
    return r2(net / paidQty);
};

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    customer: '',
    product: '',
    company: '',
    companyContact: '',
    result: '',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['date', 'product', 'company', 'qty', 'totalQty', 'totalPcs', 'sale', 'profit'];
const DEFAULT_PRINT_COLS = {
    date: true,
    product: true,
    company: true,
    qty: true,
    totalQty: true,
    totalPcs: true,
    sale: true,
    profit: true,
};

// column name er niche ekta soto dag: dag thakle print e ashbe, click korle on/off
const PrintTh = ({ on, onToggle, label, align = '', className = '', extra }) => (
    <th className={`px-3 py-3 ${align} ${className}`}>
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

const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list.filter(
        (o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s)
    );
};

const RESULT_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'profit', label: 'Profit' },
    { value: 'loss', label: 'Loss' },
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


const ResultPill = ({ profit }) => (
    <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${profit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
    >
        {profit >= 0 ? <FiArrowUpRight className="w-3 h-3" /> : <FiArrowDownRight className="w-3 h-3" />}
        {profit >= 0 ? 'Profit' : 'Loss'}
    </span>
);

// Name + phone searchable dropdown (Company)
const ContactSelect = ({ label, placeholder, value, items, onType, onSelect, onClear, emptyText }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    const s = (value || '').toLowerCase();
    const list = items.filter(
        (it) => (it.name || '').toLowerCase().includes(s) || (it.phone || '').toLowerCase().includes(s)
    );

    return (
        <div className="relative" ref={ref}>
            <label className={labelCls}>{label}</label>
            <div className="relative">
                <input
                    type="text"
                    placeholder={placeholder}
                    value={value}
                    autoComplete="off"
                    onFocus={() => setOpen(true)}
                    onChange={(e) => {
                        onType(e.target.value);
                        setOpen(true);
                    }}
                    className={`${inputCls} pr-8`}
                />
                {value && (
                    <button
                        type="button"
                        aria-label="Clear company"
                        onClick={() => {
                            onClear();
                            setOpen(false);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                        <FaTimes size={11} />
                    </button>
                )}
            </div>
            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-2xl border border-slate-200 max-h-60 overflow-y-auto">
                    {list.length > 0 ? (
                        list.map((it) => (
                            <div
                                key={it._id}
                                onClick={() => {
                                    onSelect(it);
                                    setOpen(false);
                                }}
                                className="px-3 py-2 hover:bg-slate-50 cursor-pointer border-b border-slate-50 last:border-none"
                            >
                                <p className="text-xs font-semibold text-slate-800">{it.name}</p>
                                {it.phone && (
                                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                        <FiPhone className="w-3 h-3" /> {it.phone}
                                    </p>
                                )}
                            </div>
                        ))
                    ) : (
                        <div className="px-3 py-2 text-xs text-slate-400 text-center">{emptyText}</div>
                    )}
                </div>
            )}
        </div>
    );
};

const TONES = {
    orange: { l: 'text-orange-500', v: 'text-orange-600' },
    emerald: { l: 'text-emerald-500', v: 'text-emerald-700' },
    violet: { l: 'text-violet-500', v: 'text-violet-700' },
};

const QtyLine = ({ label, tone, value, showLabel = true }) => {
    const c = TONES[tone];
    return (
        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
            {showLabel && <span className={`text-[9px] font-extrabold uppercase ${c.l}`}>{label}</span>}
            <span className={`text-[11px] font-bold ${c.v}`}>{fmt(value)} pcs</span>
        </div>
    );
};

const OthersPill = () => (
    <span className="inline-flex items-center px-1.5 py-px rounded-full bg-amber-50 text-amber-700 text-[9.5px] font-bold whitespace-nowrap">
        Others Free
    </span>
);

const AcSalesWiseProfitRepo = () => {
    const [sales, setSales] = useState([]);
    const [batches, setBatches] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [products, setProducts] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
    const [selectedIds, setSelectedIds] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [sRes, bRes, pRes, coRes, prRes, cuRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/stock-purchase`),
                fetch(`${API}/purchase`),
                fetch(`${API}/company`),
                fetch(`${API}/product`),
                fetch(`${API}/customer`),
            ]);
            const s = await sRes.json().catch(() => []);
            const b = await bRes.json().catch(() => []);
            const p = await pRes.json().catch(() => []);
            const co = await coRes.json().catch(() => []);
            const pr = await prRes.json().catch(() => []);
            const cu = await cuRes.json().catch(() => []);
            setProducts(Array.isArray(pr) ? pr : []);
            setCustomers(Array.isArray(cu) ? cu : []);
            setSales(Array.isArray(s) ? s : []);
            setBatches(Array.isArray(b) ? b : []);
            setPurchases(Array.isArray(p) ? p : []);
            setCompanies(Array.isArray(co) ? co : []);
        } catch (e) {
            console.error('Error fetching profit report:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // Product + Company wise profit
    const rows = useMemo(() => {
        const batchMap = new Map(batches.map((b) => [String(b._id), b]));
        const purchaseMap = new Map(purchases.map((p) => [String(p._id), p]));
        const costCache = new Map();
        const costOf = (b) => {
            const k = String(b._id);
            if (!costCache.has(k)) costCache.set(k, getBatchCostPerPcs(b, purchaseMap.get(String(b.purchaseId))));
            return costCache.get(k);
        };

        const sd = parseToLocalDate(filters.startDate);
        const ed = parseToLocalDate(filters.endDate);

        const map = new Map();
        sales.forEach((s) => {
            if (s.status !== 'Delivered') return;
            if (sd || ed) {
                const d = parseToLocalDate(s.deliveryDate || s.orderDate);
                if (!d) return;
                if (sd && d < sd) return;
                if (ed && d > ed) return;
            }
            (s.stockAllocations || []).forEach((a) => {
                const b = batchMap.get(String(a.batchId));
                if (!b) return;
                const net = Math.max(n(a.qty) - n(a.returned), 0);
                if (net <= 0) return;

                const kind = a.kind || 'main';
                let revenue = 0;
                if (kind === 'main') {
                    const it = (s.items || []).find((x) => String(x.productId) === String(a.productId));
                    if (it) revenue = r2(getSaleItemNetPricePerPcs(s, it) * net);
                }
                const cost = getPool(a) === 'paid' && !b.isFreeProduct ? r2(costOf(b) * net) : 0;

                const key = `${s._id}|${b.productName}|${b.company || ''}`;
                if (!map.has(key)) {
                    map.set(key, {
                        key,
                        saleId: s._id,
                        orderNo: s.invoiceNo || s.orderNo,
                        customer: s.customer,
                        date: s.deliveryDate || s.orderDate,
                        product: b.productName,
                        company: b.company || '',
                        companyContact:
                            (s.items || []).find((x) => String(x.productId) === String(a.productId))?.companyContact ||
                            b.companyContact ||
                            '',
                        qty: 0,
                        mainQty: 0,
                        freeQty: 0,
                        others: kind !== 'main',
                        revenue: 0,
                        cost: 0,
                    });
                }
                const g = map.get(key);
                g.qty += net;
                if (getPool(a) === 'paid') g.mainQty += net;
                else g.freeQty += net;
                g.revenue += revenue;
                g.cost += cost;
            });
        });

        return Array.from(map.values())
            .map((g) => ({ ...g, revenue: r2(g.revenue), cost: r2(g.cost), profit: r2(g.revenue - g.cost) }))
            .reverse();
    }, [sales, batches, purchases, filters.startDate, filters.endDate]);

    const companyItems = useMemo(
        () => companies.map((c) => ({ _id: c._id, name: c.businessName || '', phone: c.contactNumber || '' })),
        [companies]
    );

    // ---------- Options (database থেকে: সব invoice / customer / product / company) ----------
    const invoiceOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        sales.forEach((s) => {
            const v = String(s.invoiceNo || s.orderNo || '').trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({ key: `inv-${v}`, title: v, sub: s.customer || '', value: v });
        });
        return out;
    }, [sales]);

    const customerOptions = useMemo(
        () =>
            customers
                .map((c) => ({
                    key: `c-${c._id}`,
                    title: String(c.businessName || c.name || '').trim(),
                    sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                    value: String(c.businessName || c.name || '').trim(),
                }))
                .filter((o) => o.title),
        [customers]
    );

    const productOptions = useMemo(
        () =>
            products
                .filter((p) => String(p.productName || '').trim())
                .map((p) => {
                    const ph =
                        p.companyContact ||
                        companyItems.find((c) => c.name.trim().toLowerCase() === String(p.company || '').trim().toLowerCase())?.phone ||
                        '';
                    return {
                        key: `p-${p._id}`,
                        title: String(p.productName).trim(),
                        sub: `🏢 ${p.company || 'N/A'}${ph ? ` | 📞 ${ph}` : ''}`,
                        value: { name: String(p.productName).trim(), company: p.company || '', phone: ph },
                    };
                }),
        [products, companyItems]
    );

    const companyOptions = useMemo(
        () =>
            companyItems
                .filter((it) => it.name.trim())
                .map((it) => ({ key: `co-${it._id}`, title: it.name.trim(), sub: it.phone ? `📞 ${it.phone}` : '', value: it })),
        [companyItems]
    );
    const getCompanyPhone = (name, row) => row?.companyContact ||
        companyItems.find((c) => c.name.trim().toLowerCase() === (name || '').trim().toLowerCase())?.phone || '';

    const activeCount = Object.entries(filters).filter(([k, v]) => v && k !== 'companyContact').length;

    const filtered = useMemo(
        () =>
            rows.filter((r) => {
                if (filters.invoiceNo && !has(r.orderNo, filters.invoiceNo)) return false;
                if (filters.customer && !has(r.customer, filters.customer)) return false;
                if (filters.product && !has(r.product, filters.product)) return false;
                if (filters.company && !has(r.company, filters.company)) return false;
                if (filters.companyContact) {
                    const phone = getCompanyPhone(r.company, r);
                    if (phone && phone !== filters.companyContact) return false;
                }
                if (filters.result === 'profit' && r.profit <= 0) return false;
                if (filters.result === 'loss' && r.profit >= 0) return false;
                return true;
            }),
        [rows, filters, companyItems] // eslint-disable-line react-hooks/exhaustive-deps
    );

    const sortedRows = useMemo(() => (reversed ? [...filtered].reverse() : filtered), [filtered, reversed]);
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;

    const sumMain = summaryRows.reduce((s, r) => s + r.mainQty, 0);
    const sumFree = summaryRows.reduce((s, r) => s + r.freeQty, 0);
    const sumQty = summaryRows.reduce((s, r) => s + r.qty, 0);
    const sumRevenue = r2(summaryRows.reduce((s, r) => s + r.revenue, 0));
    const sumProfit = r2(summaryRows.reduce((s, r) => s + r.profit, 0));

    // ---------- Pagination ----------
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const printRows = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = { pcs: printCols.totalPcs };
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.key));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.key);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const clearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <FaChartLine size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Sales Wise Profit</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Delivered sales থেকে product অনুযায়ী profit এর হিসাব</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => load(true)}
                            aria-label="Refresh"
                            className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                            <FaSyncAlt size={12} className={refreshing ? 'animate-spin' : ''} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                    </div>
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
                            <WhatsAppButton page="acSalesWiseProfitReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="acSalesWiseProfitReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>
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
                                <span className={labelCls}>Invoice / Order No</span>
                                <ComboBox
                                    value={filters.invoiceNo}
                                    placeholder="Search or select invoice..."
                                    options={matchOpts(invoiceOptions, filters.invoiceNo)}
                                    emptyText="No invoice found"
                                    onType={(v) => setFilter('invoiceNo', v)}
                                    onPick={(o) => setFilter('invoiceNo', o.value)}
                                    onClear={() => setFilter('invoiceNo', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Customer</span>
                                <ComboBox
                                    value={filters.customer}
                                    placeholder="Search or select customer..."
                                    options={matchOpts(customerOptions, filters.customer)}
                                    emptyText="No customer found"
                                    onType={(v) => setFilter('customer', v)}
                                    onPick={(o) => setFilter('customer', o.value)}
                                    onClear={() => setFilter('customer', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Product</span>
                                <ComboBox
                                    value={filters.product}
                                    placeholder="Search or select product..."
                                    options={matchOpts(productOptions, filters.product)}
                                    emptyText="No product found"
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, product: v, company: '', companyContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({
                                            ...prev,
                                            product: o.value.name,
                                            company: o.value.company,
                                            companyContact: o.value.phone || '',
                                        }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, product: '', company: '', companyContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Company</span>
                                <ComboBox
                                    value={filters.company}
                                    placeholder="Search or select company..."
                                    options={matchOpts(companyOptions, filters.company)}
                                    emptyText="No company found"
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, company: v, companyContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({ ...prev, company: o.value.name, companyContact: o.value.phone || '' }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, company: '', companyContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Result</span>
                                <SelectBox value={filters.result} options={RESULT_OPTIONS} onChange={(v) => setFilter('result', v)} placeholder="All" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Profit</span>
                            <span className="hidden sm:inline">Product Profit</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {rows.length}
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                setReversed((v) => !v);
                                setCurrentPage(1);
                            }}
                            title={reversed ? 'Showing oldest first' : 'Showing newest first'}
                            aria-label="Reverse order"
                            className={`ml-auto lg:order-last h-8 px-2.5 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${reversed ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                        >
                            {reversed ? <FaSortAmountUp size={12} /> : <FaSortAmountDown size={12} />}
                            <span className="hidden sm:inline">{reversed ? 'Oldest' : 'Newest'}</span>
                        </button>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-orange-50 text-orange-700`}>
                                <span className="sm:hidden">Main: </span>
                                <span className="hidden sm:inline">Main Qty: </span>
                                {fmt(sumMain)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Free: </span>
                                <span className="hidden sm:inline">Free Qty: </span>
                                {fmt(sumFree)}
                            </span>
                            <span className={`${chip} bg-violet-50 text-violet-700`}>
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Total Qty: </span>
                                {fmt(sumQty)}
                            </span>
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Sale: </span>
                                <span className="hidden sm:inline">Sale Amount: </span>
                                ৳{fmt(sumRevenue)}
                            </span>
                            <span className={`${chip} ${sumProfit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                                <span className="sm:hidden">{sumProfit >= 0 ? 'Profit: ' : 'Loss: '}</span>
                                <span className="hidden sm:inline">{sumProfit >= 0 ? 'Total Profit: ' : 'Total Loss: '}</span>
                                {sumProfit < 0 ? '-' : ''}৳{fmt(Math.abs(sumProfit))}
                            </span>
                        </div>
                        {isSelectionMode && (
                            <button
                                type="button"
                                onClick={() => setSelectedIds([])}
                                className="lg:order-last h-7 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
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
                        <div className="text-center py-16 text-slate-400 text-sm">No data found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((r) => {
                                    const phone = getCompanyPhone(r.company, r);
                                    const isProfit = r.profit >= 0;
                                    return (
                                        <div key={r.key} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${isProfit ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">{r.product}</p>
                                                        {r.orderNo && (
                                                            <span className="shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight">
                                                                #{r.orderNo}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                                        <ResultPill profit={r.profit} />
                                                        <span className="text-[10px] text-slate-500 whitespace-nowrap">
                                                            <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                            {r.date || 'N/A'}
                                                        </span>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight flex items-center gap-1 min-w-0">
                                                        <FiBriefcase className="w-3 h-3 text-slate-400 shrink-0" />
                                                        <span className="truncate">{r.company || 'N/A'}</span>
                                                    </p>
                                                    {phone && (
                                                        <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1">
                                                            <FiPhone className="w-3 h-3 text-slate-400 shrink-0" /> {phone}
                                                        </p>
                                                    )}
                                                    <p className="text-[10px] text-slate-500 leading-tight">
                                                        <span className="uppercase text-slate-400 font-bold">Qty: </span>
                                                        <span className="font-bold text-orange-600">{fmt(r.qty)} pcs</span>
                                                    </p>
                                                </div>
                                                <div className="shrink-0 w-[100px] flex flex-col gap-1">
                                                    <div className="rounded-md bg-indigo-50 px-1.5 py-1 text-right">
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Sale Price</p>
                                                        <p className="text-[12px] font-extrabold text-indigo-600 whitespace-nowrap leading-tight mt-0.5">
                                                            ৳{fmt(r.revenue)}
                                                        </p>
                                                    </div>
                                                    <div className={`rounded-md px-1.5 py-1 text-right ${isProfit ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">{isProfit ? 'Profit' : 'Loss'}</p>
                                                        <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${isProfit ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                            {isProfit ? '+' : '-'}৳{fmt(Math.abs(r.profit))}
                                                        </p>
                                                    </div>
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
                                            <PrintTh label="Sale Price" align="text-right" on={printCols.sale} onToggle={() => togglePrintCol('sale')} />
                                            <PrintTh label="Profit" align="text-right" on={printCols.profit} onToggle={() => togglePrintCol('profit')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const phone = getCompanyPhone(r.company, r);
                                            const isProfit = r.profit >= 0;
                                            return (
                                                <tr key={r.key} className={selectedIds.includes(r.key) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(r.key)}
                                                            onChange={() => handleSelectRow(r.key)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{r.date || 'N/A'}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <p className="font-bold text-slate-800">{r.product}</p>
                                                        {r.orderNo && (
                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                <p className="font-mono text-[11px] font-semibold text-brand-700">#{r.orderNo}</p>
                                                                {r.others && <OthersPill />}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <p className="text-xs font-semibold text-slate-700">{r.company || 'N/A'}</p>
                                                        {phone && (
                                                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {phone}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                            {(r.mainQty > 0 || r.freeQty === 0) && (
                                                                <QtyLine label="Main" tone="orange" value={r.mainQty} showLabel={r.freeQty > 0} />
                                                            )}
                                                            {r.freeQty > 0 && <QtyLine label="Free" tone="emerald" value={r.freeQty} />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyLine tone="violet" value={r.qty} showLabel={false} />
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-bold text-indigo-600 whitespace-nowrap">৳{fmt(r.revenue)}</td>
                                                    <td className="px-3 py-3 text-right whitespace-nowrap">
                                                        <span className={`inline-flex items-center gap-1 font-bold ${isProfit ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                            {isProfit ? <FiArrowUpRight /> : <FiArrowDownRight />}
                                                            {isProfit ? '+' : '-'}৳{fmt(Math.abs(r.profit))}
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

export default AcSalesWiseProfitRepo;