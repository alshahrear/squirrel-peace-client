import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaTrophy, FaCrown, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiPhone, FiMapPin, FiUser, FiNavigation } from 'react-icons/fi';
import { inputCls, labelCls, Pager, ComboBox, DateInput } from '../../../Software/Product/ProductUi';
import { inRange } from '../Profit/profitCalc';

const POLL_INTERVAL = 5000;
const API = 'http://localhost:5000';

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => Number(v || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const sameName = (a, b) =>
    String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

const safe = (url) =>
    fetch(url).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);

const itemAmt = (it) =>
    Number(it.itemTotal ?? it.subtotal ?? (num(it.sellPricePcs ?? it.sellPrice) * num(it.totalQty))) || 0;
const sumItems = (items) => (items || []).reduce((s, it) => s + itemAmt(it), 0);

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    businessName: '',
    contactName: '',
    businessNumber: '',
    contactNumber: '',
    address: '',
    route: '',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['rank', 'customer', 'contact', 'numbers', 'address', 'route', 'buy'];
const DEFAULT_PRINT_COLS = {
    rank: true,
    customer: true,
    contact: true,
    numbers: true,
    address: true,
    route: true,
    buy: true,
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
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s));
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

const AcTopBuyPayCustomers = () => {
    const [customers, setCustomers] = useState([]);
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

    const [routes, setRoutes] = useState([]);

    const fetchData = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [c, s, b, d, rt] = await Promise.all([
                safe(`${API}/customer`),
                safe(`${API}/sales`),
                safe(`${API}/sales-bulk-return`),
                safe(`${API}/sales-damage`),
                safe(`${API}/route`),
            ]);
            setCustomers(c);
            setRoutes(rt);
            setSales(s);
            setBulkReturns(b);
            setDamages(d);
        } catch (e) {
            console.error('Error fetching top buy/pay data:', e);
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

    // ---------- Per customer buy calculation ----------
    // Buy = Delivered sales - sales return - bulk return - damage return
    const rows = useMemo(() => {
        return customers.map((c) => {
            const name = c.businessName;
            const same = (x, ph, id) =>
                id
                    ? String(id) === String(c._id)
                    : sameName(x, name) && (!ph || String(ph).trim() === String(c.contactNumber || '').trim());

            let buy = 0;

            sales.forEach((s) => {
                if (!same(s.customer, s.phone, s.customerId)) return;
                if (s.status !== 'Delivered') return;
                if (!inRange(s.deliveryDate || s.orderDate || s.createdAt, filters.startDate, filters.endDate)) return;

                const prev = num(s.previousBalanceAmount);
                const payableFull = num(s.payableAmount);
                const ownPayable =
                    payableFull -
                    (s.previousBalanceType === 'Due' ? prev : 0) +
                    (s.previousBalanceType === 'Get' ? prev : 0);

                const gross = ownPayable + num(s.damageAdjustmentAmount) + num(s.returnAdjustmentAmount);
                if (gross > 0) buy += gross;

                (s.returnHistory || []).forEach((ret) => {
                    buy -= num(ret.totalReturnAmount);
                });

                if ((s.damageItems || []).length > 0) {
                    buy -= sumItems(s.damageItems);
                }
            });

            bulkReturns.forEach((b) => {
                if (!same(b.customer, b.phone, b.customerId)) return;
                if (!inRange(b.returnDate || b.createdAt, filters.startDate, filters.endDate)) return;
                buy -= num(b.returnAmount);
            });

            damages.forEach((d) => {
                if (!d.customer || !same(d.customer, d.phone, d.customerId)) return;
                if (!inRange(d.damageDate || d.createdAt, filters.startDate, filters.endDate)) return;
                const amt = num(d.damageAmount) || num(d.returnAmount) || sumItems(d.items);
                buy -= amt;
            });

            buy = Math.max(r2(buy), 0);

            return {
                _id: c._id,
                businessName: c.businessName || '',
                contactName: c.contactName || '',
                businessNumber: c.businessNumber || '',
                contactNumber: c.contactNumber || '',
                address: c.address || '',
                route: c.route || '',
                buy,
            };
        });
    }, [customers, sales, bulkReturns, damages, filters.startDate, filters.endDate]);


    // ---------- Filters ----------
    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };

    const activeCount = Object.values(filters).filter(Boolean).length;

    const filtered = useMemo(() => {
        const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());
        return rows
            .filter((r) => {
                if (filters.businessName && !has(r.businessName, filters.businessName) && !has(r.contactNumber, filters.businessName)) return false;
                if (filters.contactName && !has(r.contactName, filters.contactName)) return false;
                if (filters.businessNumber && !has(r.businessNumber, filters.businessNumber)) return false;
                if (filters.contactNumber && !has(r.contactNumber, filters.contactNumber)) return false;
                if (filters.address && !has(r.address, filters.address)) return false;
                if (filters.route && !has(r.route, filters.route)) return false;
                return true;
            })
            .sort((a, b) => b.buy - a.buy || a.businessName.localeCompare(b.businessName));
    }, [rows, filters]);

    // ---------- Options (database থেকে: সব customer / contact / number / address / route) ----------
    const filterOpts = useMemo(() => {
        const mk = (field, subFn) => {
            const out = [];
            customers.forEach((c) => {
                const v = String(c[field] || '').trim();
                if (!v) return;
                out.push({ key: `${field}-${c._id}`, title: v, sub: subFn(c), value: v });
            });
            return out;
        };
        const phoneSub = (c) => (c.contactNumber ? `📞 ${c.contactNumber}` : '');
        const nameSub = (c) => {
            const parts = [];
            if (c.businessName) parts.push(`🏢 ${c.businessName}`);
            if (c.contactNumber) parts.push(`📞 ${c.contactNumber}`);
            return parts.join(' | ');
        };
        return {
            businessName: mk('businessName', phoneSub),
            contactName: mk('contactName', nameSub),
            businessNumber: mk('businessNumber', nameSub),
            contactNumber: mk('contactNumber', (c) => (c.businessName ? `🏢 ${c.businessName}` : '')),
            address: mk('address', nameSub),
        };
    }, [customers]);

    const routeOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        routes.forEach((r) => {
            if (r.isActive === false || r.status === 'Inactive') return;
            const name = String(r.routeName || r.name || '').trim();
            if (!name || seen.has(name.toLowerCase())) return;
            seen.add(name.toLowerCase());
            out.push({ key: `rt-${r._id || name}`, title: name, sub: '', value: name });
        });
        return out;
    }, [routes]);

    const sortedRows = useMemo(() => (reversed ? [...filtered].reverse() : filtered), [filtered, reversed]);
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;
    const grandTotal = r2(summaryRows.reduce((s, r) => s + r.buy, 0));
    const topCustomer = filtered.length > 0 && filtered[0].buy > 0 ? filtered[0] : null;
    const maxBuy = topCustomer ? topCustomer.buy : 0;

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
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Top Buy Customers</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                যে customer বেশি টাকার product কিনেছে (Return / Bulk Return / Damage বাদ দিয়ে)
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
                            <WhatsAppButton page="acTopBuyCustomersReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="acTopBuyCustomersReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                                <span className={labelCls}>Customer Name</span>
                                <ComboBox
                                    value={filters.businessName}
                                    placeholder="Search or select customer..."
                                    options={matchOpts(filterOpts.businessName, filters.businessName)}
                                    emptyText="No customer found"
                                    onType={(v) => setFilter('businessName', v)}
                                    onPick={(o) => setFilter('businessName', o.value)}
                                    onClear={() => setFilter('businessName', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Contact Name</span>
                                <ComboBox
                                    value={filters.contactName}
                                    placeholder="Search or select contact name..."
                                    options={matchOpts(filterOpts.contactName, filters.contactName)}
                                    emptyText="No contact name found"
                                    onType={(v) => setFilter('contactName', v)}
                                    onPick={(o) => setFilter('contactName', o.value)}
                                    onClear={() => setFilter('contactName', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Business Number</span>
                                <ComboBox
                                    value={filters.businessNumber}
                                    placeholder="Search or select business no..."
                                    options={matchOpts(filterOpts.businessNumber, filters.businessNumber)}
                                    emptyText="No business number found"
                                    onType={(v) => setFilter('businessNumber', v)}
                                    onPick={(o) => setFilter('businessNumber', o.value)}
                                    onClear={() => setFilter('businessNumber', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Contact Number</span>
                                <ComboBox
                                    value={filters.contactNumber}
                                    placeholder="Search or select contact no..."
                                    options={matchOpts(filterOpts.contactNumber, filters.contactNumber)}
                                    emptyText="No contact number found"
                                    onType={(v) => setFilter('contactNumber', v)}
                                    onPick={(o) => setFilter('contactNumber', o.value)}
                                    onClear={() => setFilter('contactNumber', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Address</span>
                                <ComboBox
                                    value={filters.address}
                                    placeholder="Search or select address..."
                                    options={matchOpts(filterOpts.address, filters.address)}
                                    emptyText="No address found"
                                    onType={(v) => setFilter('address', v)}
                                    onPick={(o) => setFilter('address', o.value)}
                                    onClear={() => setFilter('address', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Route</span>
                                <ComboBox
                                    value={filters.route}
                                    placeholder="Search or select route..."
                                    options={matchOpts(routeOptions, filters.route)}
                                    emptyText="No route found"
                                    onType={(v) => setFilter('route', v)}
                                    onPick={(o) => setFilter('route', o.value)}
                                    onClear={() => setFilter('route', '')}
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
                            <span className="hidden sm:inline">Customer Ranking</span>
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
                                <span className="hidden sm:inline">Total Buy: </span>
                                ৳{fmt(grandTotal)}
                            </span>
                            <span className={`${chip} bg-amber-50 text-amber-700 inline-flex items-center gap-1 max-w-full`}>
                                <FaCrown size={10} className="shrink-0" />
                                <span className="truncate max-w-[160px] sm:max-w-[240px]">
                                    <span className="hidden sm:inline">Top: </span>
                                    {topCustomer ? topCustomer.businessName : 'N/A'}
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
                        <div className="text-center py-16 text-slate-400 text-sm">No customer found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((r, i) => {
                                    const rank = rankMap.get(r._id);
                                    const isTop = rank <= 3 && r.buy > 0;
                                    const pct = maxBuy > 0 ? Math.max((r.buy / maxBuy) * 100, r.buy > 0 ? 3 : 0) : 0;
                                    return (
                                        <div key={r._id} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${isTop ? RANK_BAR[rank] : 'bg-indigo-400'}`} />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <RankBadge rank={rank} top={isTop} />
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">
                                                            {r.businessName}
                                                        </p>
                                                    </div>
                                                    {r.contactName && (
                                                        <p className="text-[10.5px] text-slate-600 font-semibold flex items-center gap-1 min-w-0">
                                                            <FiUser className="w-3 h-3 text-slate-400 shrink-0" />
                                                            <span className="truncate">{r.contactName}</span>
                                                        </p>
                                                    )}
                                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                        {r.contactNumber && (
                                                            <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-px rounded text-[10px] font-semibold text-slate-700">
                                                                <FiPhone className="w-2.5 h-2.5" /> {r.contactNumber}
                                                            </span>
                                                        )}
                                                        {r.route && (
                                                            <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-1.5 py-px rounded-full text-[10px] font-bold">
                                                                <FiNavigation className="w-2.5 h-2.5" /> {r.route}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {(r.address || r.businessNumber) && (
                                                        <p className="text-[10px] text-slate-500 leading-tight flex items-start gap-1 min-w-0">
                                                            {r.address && (
                                                                <>
                                                                    <FiMapPin className="w-3 h-3 mt-px shrink-0" />
                                                                    <span className="truncate">{r.address}</span>
                                                                </>
                                                            )}
                                                        </p>
                                                    )}
                                                    {r.businessNumber && (
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                            <span className="uppercase text-slate-400 font-bold">Biz: </span>
                                                            {r.businessNumber}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="shrink-0 w-[100px]">
                                                    <div className="rounded-md bg-indigo-50 px-1.5 py-1 text-right">
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Total Buy</p>
                                                        <p className="text-[12px] font-extrabold text-indigo-600 whitespace-nowrap leading-tight mt-0.5">
                                                            ৳{fmt(r.buy)}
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
                                            <PrintTh label="Customer" on={printCols.customer} onToggle={() => togglePrintCol('customer')} />
                                            <PrintTh label="Contact" on={printCols.contact} onToggle={() => togglePrintCol('contact')} />
                                            <PrintTh label="Numbers" on={printCols.numbers} onToggle={() => togglePrintCol('numbers')} />
                                            <PrintTh label="Address" on={printCols.address} onToggle={() => togglePrintCol('address')} />
                                            <PrintTh label="Route" on={printCols.route} onToggle={() => togglePrintCol('route')} />
                                            <PrintTh label="Total Buy" align="text-right" on={printCols.buy} onToggle={() => togglePrintCol('buy')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const rank = rankMap.get(r._id);
                                            const isTop = rank <= 3 && r.buy > 0;
                                            const pct = maxBuy > 0 ? Math.max((r.buy / maxBuy) * 100, r.buy > 0 ? 3 : 0) : 0;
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
                                                    <td className="px-3 py-3 font-bold text-slate-800 whitespace-nowrap">{r.businessName}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-700">
                                                        {r.contactName || <NA />}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-start gap-1">
                                                            {r.contactNumber ? (
                                                                <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded text-xs font-semibold text-slate-700">
                                                                    <FiPhone className="w-3 h-3" /> {r.contactNumber}
                                                                </span>
                                                            ) : (
                                                                <NA />
                                                            )}
                                                            {r.businessNumber && (
                                                                <span className="text-[11px] text-slate-500">
                                                                    <span className="uppercase text-slate-400 font-bold">Biz: </span>
                                                                    {r.businessNumber}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 text-xs text-slate-600 min-w-[160px]">
                                                        {r.address ? (
                                                            <span className="flex items-start gap-1">
                                                                <FiMapPin className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                                                                <span>{r.address}</span>
                                                            </span>
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        {r.route ? (
                                                            <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                                                                <FiNavigation className="w-3 h-3" /> {r.route}
                                                            </span>
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-right whitespace-nowrap min-w-[140px]">
                                                        <p className="font-bold text-indigo-600">৳{fmt(r.buy)}</p>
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

export default AcTopBuyPayCustomers;