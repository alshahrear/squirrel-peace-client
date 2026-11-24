import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaTimes, FaRoute } from 'react-icons/fa';
import { FiDollarSign, FiSmartphone, FiCreditCard, FiHash, FiMapPin, FiEye } from 'react-icons/fi';
import Swal from 'sweetalert2';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const POLL_INTERVAL = 5000;
const API = 'http://localhost:5000';

const fmt = (v) => Number(v || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

const safe = (url) =>
    fetch(url).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);

const oidTime = (id) => (/^[0-9a-f]{24}$/i.test(String(id)) ? parseInt(String(id).slice(0, 8), 16) * 1000 : 0);

// Different date formats (ISO / dd/mm/yyyy / dd Mon yyyy / yyyy-mm-dd) -> timestamp
const toTs = (v) => {
    if (!v) return 0;
    const str = String(v).trim();
    if (/^\d{2}\/\d{2}\/\d{4}/.test(str)) {
        const [d, m, rest] = str.split('/');
        const y = rest.slice(0, 4);
        const t = new Date(Number(y), Number(m) - 1, Number(d)).getTime();
        return isNaN(t) ? 0 : t;
    }
    const t = Date.parse(str);
    return isNaN(t) ? 0 : t;
};

const toDayKey = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    routeExpenseType: '',
    deliveredBy: '',
    routeName: '',
    category: '',
    accountType: '',
    account: '',
    search: '',
};

const TYPE_TONE = {
    'Mobile Banking': 'bg-amber-50 text-amber-700',
    Bank: 'bg-indigo-50 text-indigo-700',
    Cash: 'bg-emerald-50 text-emerald-700',
};

const typeIcon = (t) =>
    t === 'Cash' ? <FiDollarSign className="w-3 h-3" /> : t === 'Mobile Banking' ? <FiSmartphone className="w-3 h-3" /> : <FiCreditCard className="w-3 h-3" />;

const TypePill = ({ type }) => (
    <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${TYPE_TONE[type] || 'bg-slate-100 text-slate-600'}`}
    >
        {typeIcon(type)}
        {type || 'N/A'}
    </span>
);

const RouteTypePill = ({ type }) => (
    <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${type === 'Outside' ? 'bg-orange-50 text-orange-700' : 'bg-teal-50 text-teal-700'
            }`}
    >
        <span className={`w-1.5 h-1.5 rounded-full ${type === 'Outside' ? 'bg-orange-500' : 'bg-teal-500'}`} />
        {type}
    </span>
);

const StatementPill = ({ value }) =>
    value ? (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${value === 'Yes' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
        >
            Statement: {value}
        </span>
    ) : null;

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const handleViewNote = (note) => {
    const safeNote = String(note || 'No note available for this record.')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    Swal.fire({
        title: '<span style="font-size:18px;font-weight:700;color:#1e293b">Route Expense Note</span>',
        html: `<div style="padding:12px;color:#475569;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;max-height:240px;overflow-y:auto;text-align:left;line-height:1.6;font-size:14px;word-break:break-word">${safeNote}</div>`,
        confirmButtonText: 'Close',
        confirmButtonColor: '#4a58e6',
        width: 420,
        customClass: { popup: 'rounded-2xl' },
    });
};

const noteBtn = (r, full = false) => (
    <button
        type="button"
        onClick={() => handleViewNote(r.note)}
        className={`inline-flex items-center justify-center gap-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold cursor-pointer whitespace-nowrap ${full ? 'h-9 px-3 text-xs' : 'h-6 px-2 text-[10px] w-full'
            }`}
    >
        <FiEye className={full ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
        Note
    </button>
);

const accNameOf = (r) =>
    r.accountType === 'Bank' ? r.bankName : r.accountType === 'Mobile Banking' ? r.accountName : '';

const AcRouteExpenseRepo = () => {
    const [routeExpenses, setRouteExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);

    const fetchData = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const data = await safe(`${API}/routeExpense`);
            setRouteExpenses(data);
        } catch (e) {
            console.error('Error fetching route expense data:', e);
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

    // ---------- Build rows ----------
    const rows = useMemo(
        () =>
            routeExpenses
                .map((i) => ({
                    ...i,
                    ts: toTs(i.date) || toTs(i.createdAt) || oidTime(i._id),
                    deliveredByLabel: i.deliveredBy ? `${i.deliveredBy}${i.deliveredByPhone ? ` (${i.deliveredByPhone})` : ''}` : '',
                    ord: oidTime(i._id),
                }))
                .sort((a, b) => (b.ts - a.ts) || (b.ord - a.ord)),
        [routeExpenses]
    );

    const categories = useMemo(
        () => [...new Set(rows.map((r) => r.routeExpenseCategory).filter(Boolean))].sort(),
        [rows]
    );
    const deliveryOptions = useMemo(() => {
        const m = new Map();
        rows.forEach((r) => {
            if (r.deliveredByLabel && !m.has(r.deliveredByLabel)) {
                m.set(r.deliveredByLabel, { name: r.deliveredBy, phone: r.deliveredByPhone || '', label: r.deliveredByLabel });
            }
        });
        return [...m.values()]
            .filter((p) => has(p.label, filters.deliveredBy))
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((p) => ({ key: p.label, title: p.name, sub: p.phone ? `📞 ${p.phone}` : '', value: p.label }));
    }, [rows, filters.deliveredBy]);

    const routeOptions = useMemo(() => {
        const m = new Map();
        rows.forEach((r) => {
            if (r.routeName) m.set(r.routeName, (m.get(r.routeName) || 0) + 1);
        });
        return [...m.entries()]
            .filter(([name]) => has(name, filters.routeName))
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([name, c]) => ({ key: name, title: name, sub: `🛣️ ${c} record${c > 1 ? 's' : ''}`, value: name }));
    }, [rows, filters.routeName]);

    // ---------- Filters ----------
    const handleFilterChange = (e) => {
        setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };
    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setCurrentPage(1);
    };
    const activeCount = Object.values(filters).filter(Boolean).length;

    const filtered = useMemo(() => {
        const acc = filters.account.toLowerCase();
        const search = filters.search.toLowerCase();
        return rows.filter((r) => {
            const day = toDayKey(r.ts);
            if (filters.startDate && (!day || day < filters.startDate)) return false;
            if (filters.endDate && (!day || day > filters.endDate)) return false;
            if (filters.routeExpenseType && (r.routeExpenseType || 'Inside') !== filters.routeExpenseType) return false;
            if (filters.deliveredBy && !has(r.deliveredByLabel, filters.deliveredBy)) return false;
            if (filters.routeName && !has(r.routeName, filters.routeName)) return false;
            if (filters.category && r.routeExpenseCategory !== filters.category) return false;
            if (filters.accountType && r.accountType !== filters.accountType) return false;
            if (acc && ![r.bankName, r.accountName, r.accountNumber, r.accountBranch].some((v) => String(v || '').toLowerCase().includes(acc))) return false;
            if (search && ![r.invoiceNumber, r.note, r.routeExpenseCategory, r.deliveredByLabel, r.routeName].some((v) => String(v || '').toLowerCase().includes(search))) return false;
            return true;
        });
    }, [rows, filters]);

    const sumBy = (type) =>
        r2(filtered.filter((r) => !type || r.accountType === type).reduce((s, r) => s + (Number(r.amount) || 0), 0));
    const totalAmount = useMemo(() => sumBy(), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps
    const cashTotal = useMemo(() => sumBy('Cash'), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps
    const mobileTotal = useMemo(() => sumBy('Mobile Banking'), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps
    const bankTotal = useMemo(() => sumBy('Bank'), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps

    // ---------- Pagination ----------
    const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filtered.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <FaRoute size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Route Expense Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">সব Route Expense এর তারিখ অনুযায়ী হিসাব</p>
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
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            aria-expanded={showFilters}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer lg:cursor-default"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <FaChevronDown size={10} className={`lg:hidden text-slate-400 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                            <FaRedo size={11} /> Clear
                        </button>
                    </div>

                    <div className={`${showFilters ? 'grid' : 'hidden'} lg:grid grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-3`}>
                        <div>
                            <span className={labelCls}>Start Date</span>
                            <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                        </div>
                        <div>
                            <span className={labelCls}>End Date</span>
                            <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                        </div>
                        <div>
                            <label className={labelCls}>Route Expense Type</label>
                            <select name="routeExpenseType" value={filters.routeExpenseType} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                <option value="Inside">Inside</option>
                                <option value="Outside">Outside</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Delivered By</label>
                            <ComboBox
                                value={filters.deliveredBy}
                                placeholder="Search delivery man..."
                                options={deliveryOptions}
                                onType={(v) => setFilter('deliveredBy', v)}
                                onPick={(o) => setFilter('deliveredBy', o.value)}
                                onClear={() => setFilter('deliveredBy', '')}
                                emptyText="No delivery man found"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Route Name</label>
                            <ComboBox
                                value={filters.routeName}
                                placeholder="Search route..."
                                options={routeOptions}
                                onType={(v) => setFilter('routeName', v)}
                                onPick={(o) => setFilter('routeName', o.value)}
                                onClear={() => setFilter('routeName', '')}
                                emptyText="No route found"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Category</label>
                            <select name="category" value={filters.category} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                {categories.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Account Type</label>
                            <select name="accountType" value={filters.accountType} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                <option value="Cash">Cash</option>
                                <option value="Mobile Banking">Mobile Banking</option>
                                <option value="Bank">Bank</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Account</label>
                            <input
                                type="text"
                                name="account"
                                placeholder="Name / number / branch..."
                                value={filters.account}
                                onChange={handleFilterChange}
                                className={inputCls}
                            />
                        </div>
                        <div className="col-span-2 lg:col-span-4">
                            <label className={labelCls}>Search</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="search"
                                    placeholder="Invoice / note / category / route..."
                                    value={filters.search}
                                    onChange={handleFilterChange}
                                    className={`${inputCls} pr-8`}
                                />
                                {filters.search && (
                                    <button
                                        type="button"
                                        aria-label="Clear search"
                                        onClick={() => {
                                            setFilters((prev) => ({ ...prev, search: '' }));
                                            setCurrentPage(1);
                                        }}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                                    >
                                        <FaTimes size={11} />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Route Expenses</span>
                            <span className="hidden sm:inline">Route Expense Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Total: </span>
                                <span className="hidden sm:inline">Total Route Expense: </span>
                                ৳{fmt(totalAmount)}
                            </span>
                            <span className={`${chip} bg-sky-50 text-sky-700`}>Cash: ৳{fmt(cashTotal)}</span>
                            <span className={`${chip} bg-amber-50 text-amber-700`}>
                                <span className="sm:hidden">Mobile: </span>
                                <span className="hidden sm:inline">Mobile Banking: </span>
                                ৳{fmt(mobileTotal)}
                            </span>
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>Bank: ৳{fmt(bankTotal)}</span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No route expense record found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden space-y-1.5">
                                {current.map((r, i) => {
                                    const type = r.routeExpenseType || 'Inside';
                                    const accName = accNameOf(r);
                                    return (
                                        <div key={r._id || i} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-rose-500" />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">
                                                            {r.routeExpenseCategory || 'N/A'}
                                                        </p>
                                                        {r.invoiceNumber && (
                                                            <span className="shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight">
                                                                #{r.invoiceNumber}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                                        <RouteTypePill type={type} />
                                                        <StatementPill value={r.dailyStatementCollection} />
                                                        <span className="text-[10px] text-slate-500 whitespace-nowrap">
                                                            <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                            {r.date || 'N/A'}
                                                        </span>
                                                    </div>
                                                    {(r.deliveredBy || r.routeName) && (
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                            {r.deliveredBy && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold">By: </span>
                                                                    <span className="font-semibold text-sky-700">{r.deliveredByLabel}</span>
                                                                </>
                                                            )}
                                                            {r.routeName && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold ml-2">Route: </span>
                                                                    {r.routeName}
                                                                </>
                                                            )}
                                                        </p>
                                                    )}
                                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                        <TypePill type={r.accountType} />
                                                        {accName && <span className="text-[10px] font-semibold text-slate-600 truncate">{accName}</span>}
                                                    </div>
                                                    {(r.accountNumber || r.accountBranch) && (
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                            {r.accountNumber && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold">A/C: </span>
                                                                    {r.accountNumber}
                                                                </>
                                                            )}
                                                            {r.accountBranch && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold ml-2">Br: </span>
                                                                    {r.accountBranch}
                                                                </>
                                                            )}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="shrink-0 w-[100px] flex flex-col gap-1">
                                                    <div className="rounded-md bg-rose-50 px-1.5 py-1 text-right">
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Expense</p>
                                                        <p className="text-[12px] font-extrabold text-rose-600 whitespace-nowrap leading-tight mt-0.5">
                                                            ৳{fmt(r.amount)}
                                                        </p>
                                                    </div>
                                                    {noteBtn(r)}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1200px] text-left text-sm">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-3 py-3">#</th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Type</th>
                                            <th className="px-3 py-3">Statement</th>
                                            <th className="px-3 py-3">Delivered By</th>
                                            <th className="px-3 py-3">Route</th>
                                            <th className="px-3 py-3">Category</th>
                                            <th className="px-3 py-3">Account</th>
                                            <th className="px-3 py-3">Details</th>
                                            <th className="px-3 py-3 text-center">Note</th>
                                            <th className="px-3 py-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const type = r.routeExpenseType || 'Inside';
                                            const accName = accNameOf(r);
                                            return (
                                                <tr key={r._id || i} className="hover:bg-slate-50">
                                                    <td className="px-3 py-3 text-slate-400">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{r.date || 'N/A'}</td>
                                                    <td className="px-3 py-3 font-mono text-[11px] font-semibold text-brand-700 whitespace-nowrap">
                                                        {r.invoiceNumber || 'N/A'}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <RouteTypePill type={type} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        {r.dailyStatementCollection ? (
                                                            <span
                                                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${r.dailyStatementCollection === 'Yes'
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-rose-50 text-rose-700'
                                                                    }`}
                                                            >
                                                                {r.dailyStatementCollection}
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-300 text-xs">N/A</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <span className="inline-flex px-2 py-0.5 bg-sky-50 text-sky-700 rounded-full font-bold text-[10px]">
                                                            {r.deliveredByLabel || 'N/A'}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">{r.routeName || 'N/A'}</td>
                                                    <td className="px-3 py-3 font-bold text-slate-800">{r.routeExpenseCategory || 'N/A'}</td>
                                                    <td className="px-3 py-3">
                                                        <div className="flex flex-col items-start gap-1">
                                                            <TypePill type={r.accountType} />
                                                            {accName && <span className="font-semibold text-slate-700 text-xs">{accName}</span>}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 text-[11px] text-slate-500">
                                                        {r.accountNumber || r.accountBranch ? (
                                                            <div className="space-y-0.5">
                                                                {r.accountNumber && (
                                                                    <p className="flex items-center gap-1"><FiHash className="w-3 h-3" /> {r.accountNumber}</p>
                                                                )}
                                                                {r.accountBranch && (
                                                                    <p className="flex items-center gap-1"><FiMapPin className="w-3 h-3" /> {r.accountBranch}</p>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span>Cash</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-center">{noteBtn(r, true)}</td>
                                                    <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-rose-600">
                                                        ৳{fmt(r.amount)}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <div className="px-1 py-1">
                                <Pager page={safePage} total={totalPages} onChange={handlePageChange} />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AcRouteExpenseRepo;