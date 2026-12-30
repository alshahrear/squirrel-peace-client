import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaTrophy, FaCrown, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiTag, FiBriefcase, FiGrid, FiPhone } from 'react-icons/fi';
import { inputCls, labelCls, Pager, ComboBox, DateInput } from '../../../Software/Product/ProductUi';
import { inRange } from '../Profit/profitCalc';

const POLL_INTERVAL = 5000;
const API = 'http://localhost:5000';

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => Number(v || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });

const safe = (url) =>
    fetch(url).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);

const itemAmt = (it) =>
    Number(it.itemTotal ?? it.subtotal ?? (num(it.sellPricePcs ?? it.sellPrice) * num(it.totalQty ?? it.totalPcs))) || 0;

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    productName: '',
    sku: '',
    company: '',
    category: '',
    customer: '',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['rank', 'product', 'sku', 'company', 'category', 'total'];
const DEFAULT_PRINT_COLS = {
    rank: true,
    product: true,
    sku: true,
    company: true,
    category: true,
    total: true,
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

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list.filter(
        (o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s)
    );
};

const RANK_TONE = {
    1: 'bg-amber-100 text-amber-700',
    2: 'bg-slate-200 text-slate-700',
    3: 'bg-orange-100 text-orange-700',
};

const RANK_BAR = {
    1: 'bg-amber-500',
    2: 'bg-slate-400',
    3: 'bg-orange-500',
};

const RankBadge = ({ rank, top }) =>
    top ? (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${RANK_TONE[rank]}`}>
            <FaTrophy size={10} /> {rank}
        </span>
    ) : (
        <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-slate-100 text-slate-500 text-[11px] font-bold">
            {rank}
        </span>
    );

const NA = () => <span className="text-slate-400 italic text-xs">N/A</span>;

const AcTopSellProductRepo = () => {
    const [products, setProducts] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [sales, setSales] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damages, setDamages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

    const [categories, setCategories] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [customerId, setCustomerId] = useState('');

    const fetchData = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [p, s, b, d, co, cat, cus] = await Promise.all([
                safe(`${API}/product`),
                safe(`${API}/sales`),
                safe(`${API}/sales-bulk-return`),
                safe(`${API}/sales-damage`),
                safe(`${API}/company`),
                safe(`${API}/category`),
                safe(`${API}/customer`),
            ]);
            setCustomers(cus);
            setCompanies(co);
            setCategories(cat);
            setProducts(p);
            setSales(s);
            setBulkReturns(b);
            setDamages(d);
        } catch (e) {
            console.error('Error fetching top sell product data:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
        const id = setInterval(fetchData, POLL_INTERVAL);
        return () => clearInterval(id);
    }, [fetchData]);

    // ---------- Per product total sales (price based) ----------
    // Total Sales = Delivered sales item total - sales return - bulk return - damage
    const rows = useMemo(() => {
        const totals = new Map();
        const add = (pid, name, amount) => {
            const key = pid ? String(pid) : `name:${name}`;
            totals.set(key, (totals.get(key) || 0) + amount);
        };

        // customer সিলেক্ট থাকলে শুধু তার হিসাব ধরা হবে
        const picked = customers.find((c) => String(c._id) === customerId);
        const isCustomer = (x) => {
            if (!filters.customer) return true;
            if (picked) {
                if (x.customerId) return String(x.customerId) === customerId;
                return (
                    x.customer === picked.businessName &&
                    (!x.phone || !picked.contactNumber || x.phone === picked.contactNumber)
                );
            }
            return String(x.customer || '').toLowerCase().includes(filters.customer.toLowerCase());
        };

        sales.forEach((s) => {
            if (s.status !== 'Delivered' || !isCustomer(s)) return;
            if (!inRange(s.deliveryDate || s.orderDate || s.createdAt, filters.startDate, filters.endDate)) return;

            // overall discount ও adjustment পণ্যের দাম অনুযায়ী ভাগ হবে
            const sub = (s.items || []).reduce((t, x) => t + num(x.itemTotal ?? x.subtotal), 0);
            const disc = (s.overallDiscountValue ?? '') !== ''
                ? num(s.overallDiscountValue)
                : s.overallDiscountType === 'percent' ? (sub * num(s.overallDiscount)) / 100 : num(s.overallDiscount);
            const adj = num(s.adjustment?.amount) * (s.adjustment?.type === '-' ? -1 : 1);
            const share = sub > 0 ? Math.max(sub - disc + adj, 0) / sub : 1;

            const priceMap = new Map();
            (s.items || []).forEach((it) => {
                const amt = num(it.itemTotal ?? it.subtotal) * share;
                add(it.productId, it.productName, amt);
                const qty = num(it.totalPcs ?? it.totalQty);
                priceMap.set(String(it.productId), qty > 0 ? amt / qty : 0);
            });

            (s.returnHistory || []).forEach((ret) => {
                (ret.items || []).forEach((it) => {
                    const perPcs = priceMap.get(String(it.productId)) || 0;
                    add(it.productId, it.productName, -(num(it.returnTotalQty) * perPcs));
                });
            });

            (s.damageItems || []).forEach((it) => {
                add(it.productId, it.productName, -itemAmt(it));
            });
        });

        bulkReturns.forEach((b) => {
            if (!isCustomer(b)) return;
            if (!inRange(b.returnDate || b.createdAt, filters.startDate, filters.endDate)) return;
            (b.items || []).forEach((it) => {
                add(it.productId, it.productName, -itemAmt(it));
            });
        });

        damages.forEach((d) => {
            if (!d.customer || !isCustomer(d)) return;
            if (!inRange(d.damageDate || d.createdAt, filters.startDate, filters.endDate)) return;
            (d.items || []).forEach((it) => {
                add(it.productId, it.productName, -itemAmt(it));
            });
        });

        return products.map((p) => {
            const byId = totals.get(String(p._id)) || 0;
            const byName = totals.get(`name:${p.productName}`) || 0;
            return {
                _id: p._id,
                productName: p.productName || '',
                sku: p.sku || '',
                company: p.company || '',
                category: p.category || '',
                total: Math.max(r2(byId + byName), 0),
            };
        });
    }, [products, sales, bulkReturns, damages, customers, customerId, filters.customer, filters.startDate, filters.endDate]);

    // ---------- Filters ----------
    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setCustomerId('');
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = Object.values(filters).filter(Boolean).length;

    const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

    const getCompanyPhone = (name) =>
        companies.find((c) => String(c.businessName || '').trim().toLowerCase() === String(name || '').trim().toLowerCase())
            ?.contactNumber || '';

    const filtered = useMemo(
        () =>
            rows
                .filter((r) => {
                    if (filters.productName && !has(r.productName, filters.productName) && !has(r.sku, filters.productName) && !has(r.company, filters.productName)) return false;
                    if (filters.sku && !has(r.sku, filters.sku)) return false;
                    if (filters.company && !has(r.company, filters.company)) return false;
                    if (filters.category && !has(r.category, filters.category)) return false;
                    // customer সিলেক্ট থাকলে সে যেগুলো নেয়নি সেগুলো দেখাবে না
                    if (filters.customer && r.total <= 0) return false;
                    return true;
                })
                .sort((a, b) => b.total - a.total || a.productName.localeCompare(b.productName)),
        [rows, filters]
    );

    // ---------- Options (database থেকে: সব product / SKU / company / category) ----------
    const productOptions = useMemo(
        () =>
            products
                .filter((p) => String(p.productName || '').trim())
                .map((p) => {
                    const ph = p.companyContact || getCompanyPhone(p.company);
                    return {
                        key: `p-${p._id}`,
                        title: String(p.productName).trim(),
                        sub: `🏢 ${p.company || 'N/A'}${ph ? ` | 📞 ${ph}` : ''}`,
                        value: String(p.productName).trim(),
                        company: p.company || '',
                    };
                }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [products, companies]
    );

    const skuOptions = useMemo(
        () =>
            products
                .filter((p) => String(p.sku || '').trim())
                .map((p) => ({
                    key: `sku-${p._id}`,
                    title: String(p.sku).trim(),
                    sub: `📦 ${p.productName || 'N/A'}`,
                    value: String(p.sku).trim(),
                })),
        [products]
    );

    const companyOptions = useMemo(
        () =>
            companies
                .filter((c) => String(c.businessName || '').trim())
                .map((c) => ({
                    key: `co-${c._id}`,
                    title: String(c.businessName).trim(),
                    sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                    value: String(c.businessName).trim(),
                })),
        [companies]
    );

    const customerOptions = useMemo(
        () =>
            customers
                .filter((c) => String(c.businessName || '').trim())
                .map((c) => ({
                    key: `cu-${c._id}`,
                    id: String(c._id),
                    title: String(c.businessName).trim(),
                    sub: [c.contactNumber && `📞 ${c.contactNumber}`, c.route && `📍 ${c.route}`].filter(Boolean).join(' | '),
                    value: String(c.businessName).trim(),
                })),
        [customers]
    );

    const categoryOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        categories.forEach((c) => {
            if (c.isActive === false) return;
            const name = String(c.name || '').trim();
            if (!name || seen.has(name.toLowerCase())) return;
            seen.add(name.toLowerCase());
            const count = products.filter((p) => String(p.category || '').trim().toLowerCase() === name.toLowerCase()).length;
            out.push({ key: `cat-${c._id || name}`, title: name, sub: `📦 ${count} product${count === 1 ? '' : 's'}`, value: name });
        });
        return out;
    }, [categories, products]);

    const sortedRows = useMemo(() => (reversed ? [...filtered].reverse() : filtered), [filtered, reversed]);
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;
    const grandTotal = r2(summaryRows.reduce((s, r) => s + r.total, 0));
    const topProduct = filtered.length > 0 && filtered[0].total > 0 ? filtered[0] : null;
    const maxTotal = topProduct ? topProduct.total : 0;

    // ---------- Pagination ----------
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const printSource = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const rankMap = new Map(filtered.map((r, idx) => [r._id, idx + 1]));
    const printRows = printSource.map((r) => ({ ...r, rank: rankMap.get(r._id) }));
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r._id));
    const handleSelectAll = () => {
        const ids = current.map((r) => r._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <FaTrophy size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Top Sell Products</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                যে product বেশি টাকার বিক্রি হয়েছে (Return / Bulk Return / Damage বাদ দিয়ে)
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline-flex items-center gap-2 px-3 h-10 bg-emerald-50 border border-emerald-100 text-emerald-600 font-semibold text-xs rounded-xl">
                            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            Live
                        </span>
                        <button
                            type="button"
                            onClick={() => fetchData(true)}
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
                            <WhatsAppButton page="acTopSellProductReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="acTopSellProductReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>
                    </div>

                    <div className={`${showFilters ? 'block' : 'hidden'} mt-4 pt-4 border-t border-slate-100`}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-2.5 gap-y-3 sm:gap-3">
                            <div>
                                <span className={labelCls}>Start Date</span>
                                <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                            </div>
                            <div>
                                <span className={labelCls}>End Date</span>
                                <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                            </div>
                            <div>
                                <span className={labelCls}>Product Name</span>
                                <ComboBox
                                    value={filters.productName}
                                    placeholder="Search or select product..."
                                    options={matchOpts(productOptions, filters.productName)}
                                    emptyText="No product found"
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, productName: v, company: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({ ...prev, productName: o.value, company: o.company }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, productName: '', company: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>SKU</span>
                                <ComboBox
                                    value={filters.sku}
                                    placeholder="Search or select SKU..."
                                    options={matchOpts(skuOptions, filters.sku)}
                                    emptyText="No SKU found"
                                    onType={(v) => setFilter('sku', v)}
                                    onPick={(o) => setFilter('sku', o.value)}
                                    onClear={() => setFilter('sku', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Company</span>
                                <ComboBox
                                    value={filters.company}
                                    placeholder="Search or select company..."
                                    options={matchOpts(companyOptions, filters.company)}
                                    emptyText="No company found"
                                    onType={(v) => setFilter('company', v)}
                                    onPick={(o) => setFilter('company', o.value)}
                                    onClear={() => setFilter('company', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Customer Name</span>
                                <ComboBox
                                    value={filters.customer}
                                    placeholder="Search or select customer..."
                                    options={matchOpts(customerOptions, filters.customer)}
                                    emptyText="No customer found"
                                    onType={(v) => {
                                        setCustomerId('');
                                        setFilter('customer', v);
                                    }}
                                    onPick={(o) => {
                                        setCustomerId(o.id);
                                        setFilter('customer', o.value);
                                    }}
                                    onClear={() => {
                                        setCustomerId('');
                                        setFilter('customer', '');
                                    }}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Category</span>
                                <ComboBox
                                    value={filters.category}
                                    placeholder="Search or select category..."
                                    options={matchOpts(categoryOptions, filters.category)}
                                    emptyText="No category found"
                                    onType={(v) => setFilter('category', v)}
                                    onPick={(o) => setFilter('category', o.value)}
                                    onClear={() => setFilter('category', '')}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Ranking</span>
                            <span className="hidden sm:inline">Product Ranking</span>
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
                            title={reversed ? 'Showing lowest first' : 'Showing top first'}
                            aria-label="Reverse order"
                            className={`ml-auto lg:order-last h-8 px-2.5 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${reversed ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                        >
                            {reversed ? <FaSortAmountUp size={12} /> : <FaSortAmountDown size={12} />}
                            <span className="hidden sm:inline">{reversed ? 'Lowest' : 'Top'}</span>
                        </button>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Total: </span>
                                <span className="hidden sm:inline">Total Sales: </span>
                                ৳{fmt(grandTotal)}
                            </span>
                            <span className={`${chip} bg-amber-50 text-amber-700 inline-flex items-center gap-1 max-w-full`}>
                                <FaCrown size={10} className="shrink-0" />
                                <span className="truncate max-w-[160px] sm:max-w-[240px]">
                                    <span className="hidden sm:inline">Top: </span>
                                    {topProduct ? topProduct.productName : 'N/A'}
                                </span>
                            </span>
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            {isSelectionMode && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="h-7 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                    Clear Selection ({selectedRows.length})
                                </button>
                            )}
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No product found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((r, i) => {
                                    const rank = rankMap.get(r._id);
                                    const isTop = rank <= 3 && r.total > 0;
                                    const pct = maxTotal > 0 ? Math.max((r.total / maxTotal) * 100, r.total > 0 ? 3 : 0) : 0;
                                    return (
                                        <div key={r._id} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${isTop ? RANK_BAR[rank] : 'bg-indigo-400'}`} />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <RankBadge rank={rank} top={isTop} />
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">
                                                            {r.productName}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                        {r.sku && (
                                                            <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-px rounded text-[10px] font-semibold text-slate-700">
                                                                <FiTag className="w-2.5 h-2.5" /> {r.sku}
                                                            </span>
                                                        )}
                                                        {r.category && (
                                                            <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-1.5 py-px rounded-full text-[10px] font-bold">
                                                                <FiGrid className="w-2.5 h-2.5" /> {r.category}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {r.company && (
                                                        <p className="text-[10.5px] text-slate-500 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                            <FiBriefcase className="w-3 h-3 text-slate-400 shrink-0" />
                                                            <span className="truncate">{r.company}</span>
                                                            {getCompanyPhone(r.company) && (
                                                                <>
                                                                    <span className="text-slate-300 shrink-0">|</span>
                                                                    <FiPhone className="w-3 h-3 text-slate-400 shrink-0" />
                                                                    <span className="shrink-0">{getCompanyPhone(r.company)}</span>
                                                                </>
                                                            )}
                                                        </p>
                                                    )}                                                </div>
                                                <div className="shrink-0 w-[100px]">
                                                    <div className="rounded-md bg-indigo-50 px-1.5 py-1 text-right">
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Total Sales</p>
                                                        <p className="text-[12px] font-extrabold text-indigo-600 whitespace-nowrap leading-tight mt-0.5">
                                                            ৳{fmt(r.total)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="mt-1.5 h-1 rounded-full bg-slate-100 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${isTop ? RANK_BAR[rank] : 'bg-indigo-400'}`}
                                                    style={{ width: `${pct}%` }}
                                                />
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
                                            <PrintTh label="Rank" on={printCols.rank} onToggle={() => togglePrintCol('rank')} />
                                            <PrintTh label="Product Name" on={printCols.product} onToggle={() => togglePrintCol('product')} />
                                            <PrintTh label="SKU" on={printCols.sku} onToggle={() => togglePrintCol('sku')} />
                                            <PrintTh label="Company" on={printCols.company} onToggle={() => togglePrintCol('company')} />
                                            <PrintTh label="Category" on={printCols.category} onToggle={() => togglePrintCol('category')} />
                                            <PrintTh label="Total Sales" align="text-right" on={printCols.total} onToggle={() => togglePrintCol('total')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const rank = rankMap.get(r._id);
                                            const isTop = rank <= 3 && r.total > 0;
                                            const pct = maxTotal > 0 ? Math.max((r.total / maxTotal) * 100, r.total > 0 ? 3 : 0) : 0;
                                            return (
                                                <tr key={r._id} className={selectedIds.includes(r._id) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(r._id)}
                                                            onChange={() => handleSelectRow(r._id)}
                                                            aria-label="Select row"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <RankBadge rank={rank} top={isTop} />
                                                    </td>
                                                    <td className="px-3 py-3 font-bold text-slate-800 whitespace-nowrap">{r.productName}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        {r.sku ? (
                                                            <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded text-xs font-semibold text-slate-700">
                                                                <FiTag className="w-3 h-3" /> {r.sku}
                                                            </span>
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        {r.company ? (
                                                            <>
                                                                <p className="text-xs font-semibold text-slate-700">{r.company}</p>
                                                                {getCompanyPhone(r.company) && (
                                                                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                        <FiPhone className="w-3 h-3" /> {getCompanyPhone(r.company)}
                                                                    </p>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        {r.category ? (
                                                            <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                                                                <FiGrid className="w-3 h-3" /> {r.category}
                                                            </span>
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-right whitespace-nowrap min-w-[140px]">
                                                        <p className="font-bold text-indigo-600">৳{fmt(r.total)}</p>
                                                        <div className="mt-1 h-1 rounded-full bg-slate-100 overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full ${isTop ? RANK_BAR[rank] : 'bg-indigo-400'}`}
                                                                style={{ width: `${pct}%` }}
                                                            />
                                                        </div>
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

export default AcTopSellProductRepo;