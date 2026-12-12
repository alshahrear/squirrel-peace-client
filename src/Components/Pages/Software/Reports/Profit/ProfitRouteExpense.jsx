import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Swal from 'sweetalert2';
import { FiEye, FiPieChart, FiX } from 'react-icons/fi';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaRoute } from 'react-icons/fa';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';
const fmt = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

const parseDate = (d) => {
    if (!d) return 0;
    const s = String(d).trim();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]).getTime();
    const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]).getTime();
    const t = Date.parse(s);
    return !isNaN(t) ? t : 0;
};
const dayOnly = (ts) => {
    if (!ts) return 0;
    const dt = new Date(ts);
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
};

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoice: '',
    deliveredBy: '',
    deliveredById: '',
    routeName: '',
    category: '',
    accountType: '',
};

const TYPE_TONE = {
    'Mobile Banking': 'bg-amber-50 text-amber-700',
    Bank: 'bg-indigo-50 text-indigo-700',
    Cash: 'bg-emerald-50 text-emerald-700',
};

const TypePill = ({ type }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${TYPE_TONE[type] || 'bg-slate-100 text-slate-600'}`}
    >
        {type || 'N/A'}
    </span>
);

const accountTitle = (i) =>
    i.accountType === 'Mobile Banking' ? i.accountName : i.accountType === 'Bank' ? i.bankName : '';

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

const ACCOUNT_TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Cash', label: 'Cash' },
    { value: 'Mobile Banking', label: 'Mobile Banking' },
    { value: 'Bank', label: 'Bank' },
];

const ProfitRouteExpense = () => {
    const [routeExpenses, setRouteExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);

    const [deliveryMen, setDeliveryMen] = useState([]);
    const [routes, setRoutes] = useState([]);

    const [showBreakdown, setShowBreakdown] = useState(false);
    const [breakdownVisible, setBreakdownVisible] = useState(false);

    const fetchRouteExpenses = useCallback(async () => {
        try {
            setLoading(true);
            const res = await fetch('http://localhost:5000/routeExpense');
            const data = await res.json();
            setRouteExpenses(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching route expenses:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRouteExpenses();
    }, [fetchRouteExpenses]);

    useEffect(() => {
        fetch('http://localhost:5000/user')
            .then((res) => res.json())
            .then((data) =>
                setDeliveryMen(
                    Array.isArray(data) ? data.filter((u) => u.role === 'Delivery Man' && u.isActive === true) : []
                )
            )
            .catch((error) => console.error('Error fetching delivery men:', error));

        fetch('http://localhost:5000/route')
            .then((res) => res.json())
            .then((data) => setRoutes(Array.isArray(data) ? data.filter((r) => r.isActive === true) : []))
            .catch((error) => console.error('Error fetching routes:', error));
    }, []);

    // Shudhu Inside route expense (routeExpenseType na thakle Inside dhora hoy)
    const insideRouteExpenses = useMemo(
        () =>
            routeExpenses
                .filter((i) => (i.routeExpenseType || 'Inside') === 'Inside')
                .map((i) => ({ ...i, ts: parseDate(i.date) }))
                .sort((a, b) => b.ts - a.ts),
        [routeExpenses]
    );

    const deliveredByOptions = useMemo(() => {
        const q = filters.deliveredBy.trim().toLowerCase();
        return deliveryMen
            .filter((u) => (u.name || '').toLowerCase().includes(q) || String(u.phone || '').toLowerCase().includes(q))
            .map((u) => ({
                key: u._id,
                title: u.name,
                sub: u.phone ? `📞 ${u.phone}` : '',
                value: { id: u._id, name: u.name },
            }));
    }, [deliveryMen, filters.deliveredBy]);

    const routeNameOptions = useMemo(() => {
        const q = filters.routeName.trim().toLowerCase();
        return routes
            .filter((r) => (r.name || '').toLowerCase().includes(q))
            .map((r) => ({ key: r._id, title: r.name, sub: '', value: r.name }));
    }, [routes, filters.routeName]);

    const uniqueOpts = (getKey, getSub, query) => {
        const q = (query || '').trim().toLowerCase();
        const seen = new Set();
        const list = [];
        insideRouteExpenses.forEach((i) => {
            const k = (getKey(i) || '').toString().trim();
            if (!k || seen.has(k.toLowerCase())) return;
            if (q && !k.toLowerCase().includes(q)) return;
            seen.add(k.toLowerCase());
            list.push({ key: `${i._id}-${k}`, title: k, sub: getSub(i), value: k });
        });
        return list.slice(0, 200);
    };
    const invoiceOptions = uniqueOpts((i) => i.invoiceNumber, (i) => i.routeExpenseCategory || '', filters.invoice);
    const categoryOptions = uniqueOpts((i) => i.routeExpenseCategory, (i) => i.accountType || '', filters.category);

    const filtered = useMemo(() => {
        const st = filters.startDate ? dayOnly(parseDate(filters.startDate)) : 0;
        const en = filters.endDate ? dayOnly(parseDate(filters.endDate)) : 0;
        const inv = filters.invoice.trim().toLowerCase();
        return insideRouteExpenses.filter((i) => {
            const day = dayOnly(i.ts);
            if (st && day < st) return false;
            if (en && day > en) return false;
            if (inv && !String(i.invoiceNumber || '').toLowerCase().includes(inv)) return false;
            if (filters.deliveredById) {
                if (String(i.deliveredById || '') !== String(filters.deliveredById)) return false;
            } else if (filters.deliveredBy && !String(i.deliveredBy || '').toLowerCase().includes(filters.deliveredBy.toLowerCase())) return false;
            if (filters.routeName && !String(i.routeName || '').toLowerCase().includes(filters.routeName.toLowerCase())) return false;
            if (filters.category && !String(i.routeExpenseCategory || '').toLowerCase().includes(filters.category.trim().toLowerCase())) return false;
            if (filters.accountType && i.accountType !== filters.accountType) return false;
            return true;
        });
    }, [insideRouteExpenses, filters]);

    const totalAmount = useMemo(() => filtered.reduce((s, i) => s + (Number(i.amount) || 0), 0), [filtered]);

    const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filtered.slice(start, start + itemsPerPage);
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    // Selection
    const selectedRows = filtered.filter((i) => selectedIds.includes(i._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;
    const summaryTotal = summaryRows.reduce((s, i) => s + (Number(i.amount) || 0), 0);

    const isAllSelected = current.length > 0 && current.every((i) => selectedIds.includes(i._id));
    const handleSelectAll = () => {
        const ids = current.map((i) => i._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const handleFilterChange = (e) => {
        setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };
    const patch = (obj) => {
        setFilters((prev) => ({ ...prev, ...obj }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = Object.entries(filters).filter(([k, v]) => v && k !== 'deliveredById').length;

    const setFilter = (name, value) => patch({ [name]: value });

    const handleViewNote = (note) => {
        const safe = String(note || 'No note available for this record.')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        Swal.fire({
            title: '<span style="font-size:18px;font-weight:700;color:#1e293b">Route Expense Note</span>',
            html: `<div style="padding:12px;color:#475569;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;max-height:240px;overflow-y:auto;text-align:left;line-height:1.6;font-size:14px;word-break:break-word">${safe}</div>`,
            confirmButtonText: 'Close',
            confirmButtonColor: '#4a58e6',
            width: 420,
            customClass: { popup: 'rounded-2xl' },
        });
    };

    const hasAccountDetails = (i) => Boolean(i.bankName || i.accountNumber || i.accountBranch || i.accountName);

    // Breakdown
    const breakdown = useMemo(() => {
        const groups = {};
        summaryRows.forEach((i) => {
            const type = i.accountType?.trim() || 'Others';
            const amount = Number(i.amount) || 0;
            if (!groups[type]) groups[type] = { total: 0, subGroups: {} };
            groups[type].total += amount;

            const t = type.toLowerCase();
            let subKey = '';
            const number = i.accountNumber?.trim();
            if (t === 'mobile banking') {
                const provider = i.accountName?.trim();
                subKey = provider && number ? `${provider} (${number})` : provider || number || '';
            } else if (t === 'bank') {
                const bank = i.bankName?.trim();
                subKey = bank && number ? `${bank} (${number})` : bank || number || '';
            } else if (t !== 'cash') {
                const fb = i.bankName?.trim() || i.accountName?.trim();
                subKey = fb && number ? `${fb} (${number})` : fb || number || '';
            }
            if (subKey) groups[type].subGroups[subKey] = (groups[type].subGroups[subKey] || 0) + amount;
        });
        return groups;
    }, [summaryRows]);

    const openBreakdown = () => {
        setShowBreakdown(true);
        setTimeout(() => setBreakdownVisible(true), 10);
    };
    const closeBreakdown = () => {
        setBreakdownVisible(false);
        setTimeout(() => setShowBreakdown(false), 250);
    };

    const noteBtn = (routeExpense, full = false) => (
        <button
            type="button"
            onClick={() => handleViewNote(routeExpense.note)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold cursor-pointer whitespace-nowrap ${full ? 'h-9 px-3 text-xs' : 'h-6 px-2 text-[10px] w-full'
                }`}
        >
            <FiEye className={full ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
            Note
        </button>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            {/* Breakdown Modal */}
            {showBreakdown && (
                <div
                    className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 transition-all duration-300 ${breakdownVisible ? 'bg-black/40 opacity-100' : 'bg-black/0 opacity-0'
                        }`}
                    onClick={closeBreakdown}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`bg-white w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh] transform transition-all duration-300 ${breakdownVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                            }`}
                    >
                        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-slate-200 bg-brand-50/60">
                            <div className="min-w-0">
                                <h3 className="text-base font-bold text-slate-800">Route Expense Breakdown</h3>
                                <p className="text-xs text-slate-500">Inside route expense, account wise</p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={closeBreakdown}
                                className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-3 sm:p-4 space-y-2.5 overflow-y-auto">
                            {Object.keys(breakdown).length === 0 ? (
                                <div className="text-center py-10 text-slate-400 text-sm">No data to show!</div>
                            ) : (
                                Object.entries(breakdown).map(([type, data]) => (
                                    <div key={type} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <TypePill type={type} />
                                            <span className="font-extrabold text-sm text-rose-600 whitespace-nowrap">৳{fmt(data.total)}</span>
                                        </div>
                                        {Object.keys(data.subGroups).length > 0 && (
                                            <div className="mt-2.5 space-y-1">
                                                {Object.entries(data.subGroups).map(([k, v]) => (
                                                    <div key={k} className="flex items-center justify-between gap-3 p-2 rounded-lg bg-white border border-slate-100 text-xs">
                                                        <span className="font-semibold text-slate-700 break-words min-w-0">{k}</span>
                                                        <span className="font-bold text-slate-700 whitespace-nowrap">৳{fmt(v)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                        <div className="px-4 sm:px-5 py-3 bg-brand-50/60 border-t border-slate-200 flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-700">Grand Total</span>
                            <span className="text-base sm:text-lg font-extrabold text-rose-700">৳{fmt(summaryTotal)}</span>
                        </div>
                    </div>
                </div>
            )}

            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <FaRoute size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Route Expense Net</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">শুধু Inside route expense এর হিসাব</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={fetchRouteExpenses}
                        aria-label="Refresh"
                        className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                        <FaSyncAlt size={12} className={loading ? 'animate-spin' : ''} />
                        <span className="hidden sm:inline">Refresh</span>
                    </button>
                </div>

                {/* Filter */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            aria-expanded={showFilters}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <span className="text-xs font-medium text-brand-600">{showFilters ? 'Hide' : 'Show'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                            <FaRedo size={11} /> Clear
                        </button>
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
                                value={filters.invoice}
                                placeholder="Search or select invoice..."
                                options={invoiceOptions}
                                emptyText="No invoice found"
                                onType={(v) => setFilter('invoice', v)}
                                onPick={(o) => setFilter('invoice', o.value)}
                                onClear={() => setFilter('invoice', '')}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Delivered By</span>
                            <ComboBox
                                value={filters.deliveredBy}
                                placeholder="Search or select delivery man..."
                                options={deliveredByOptions}
                                onType={(v) => patch({ deliveredBy: v, deliveredById: '' })}
                                onPick={(o) => patch({ deliveredBy: o.value.name, deliveredById: o.value.id })}
                                onClear={() => patch({ deliveredBy: '', deliveredById: '' })}
                                emptyText="No delivery man found"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Route Name</span>
                            <ComboBox
                                value={filters.routeName}
                                placeholder="Search or select route..."
                                options={routeNameOptions}
                                onType={(v) => patch({ routeName: v })}
                                onPick={(o) => patch({ routeName: o.value })}
                                onClear={() => patch({ routeName: '' })}
                                emptyText="No route found"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Category</span>
                            <ComboBox
                                value={filters.category}
                                placeholder="Search or select category..."
                                options={categoryOptions}
                                emptyText="No category found"
                                onType={(v) => setFilter('category', v)}
                                onPick={(o) => setFilter('category', o.value)}
                                onClear={() => setFilter('category', '')}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Account Type</span>
                            <SelectBox
                                value={filters.accountType}
                                options={ACCOUNT_TYPE_OPTIONS}
                                onChange={(v) => setFilter('accountType', v)}
                                placeholder="All"
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Route Expenses</span>
                            <span className="hidden sm:inline">Route Expense Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {insideRouteExpenses.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Expense: </span>
                                <span className="hidden sm:inline">Total Route Expense (Inside): </span>
                                ৳{fmt(summaryTotal)}
                            </span>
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
                        <button
                            type="button"
                            onClick={openBreakdown}
                            className={`${isSelectionMode ? '' : 'ml-auto '}shrink-0 h-8 px-3 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer`}
                        >
                            <FiPieChart className="w-3.5 h-3.5" />
                            Breakdown
                        </button>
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
                            <div className="hidden space-y-1.5">
                                {current.map((routeExpense, index) => {
                                    const title = accountTitle(routeExpense);
                                    return (
                                        <div
                                            key={routeExpense._id || index}
                                            className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm"
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-rose-500" />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">
                                                            {routeExpense.routeExpenseCategory || 'N/A'}
                                                        </p>
                                                        {routeExpense.invoiceNumber && (
                                                            <span className="shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight">
                                                                #{routeExpense.invoiceNumber}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                        <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                        {routeExpense.date || 'N/A'}
                                                    </p>
                                                    <div className="flex items-center gap-x-2.5 gap-y-0.5 flex-wrap min-w-0">
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate max-w-full">
                                                            <span className="uppercase text-slate-400 font-bold">Route: </span>
                                                            {routeExpense.routeName || 'N/A'}
                                                        </p>
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate max-w-full">
                                                            <span className="uppercase text-slate-400 font-bold">By: </span>
                                                            {routeExpense.deliveredBy || 'N/A'}{routeExpense.deliveredByPhone ? ` (${routeExpense.deliveredByPhone})` : ''}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                        <TypePill type={routeExpense.accountType} />
                                                        {title && <span className="text-[10px] font-semibold text-slate-600 truncate">{title}</span>}
                                                    </div>
                                                    {hasAccountDetails(routeExpense) && (routeExpense.accountNumber || routeExpense.accountBranch) && (
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                            {routeExpense.accountNumber && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold">A/C: </span>
                                                                    {routeExpense.accountNumber}
                                                                </>
                                                            )}
                                                            {routeExpense.accountBranch && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold ml-2">Br: </span>
                                                                    {routeExpense.accountBranch}
                                                                </>
                                                            )}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="shrink-0 w-[108px] flex flex-col gap-1">
                                                    <div className="rounded-md bg-rose-50 px-1.5 py-1 text-right">
                                                        <p className="text-[12px] font-extrabold text-rose-600 whitespace-nowrap leading-tight">
                                                            ৳{fmt(routeExpense.amount)}
                                                        </p>
                                                    </div>
                                                    {noteBtn(routeExpense)}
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
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Delivered By</th>
                                            <th className="px-3 py-3">Route</th>
                                            <th className="px-3 py-3">Category</th>
                                            <th className="px-3 py-3">Account</th>
                                            <th className="px-3 py-3">Details</th>
                                            <th className="px-3 py-3 text-right">Amount</th>
                                            <th className="px-3 py-3 text-center">Note</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((routeExpense, index) => {
                                            const title = accountTitle(routeExpense);
                                            return (
                                                <tr key={routeExpense._id || index} className={selectedIds.includes(routeExpense._id) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(routeExpense._id)}
                                                            onChange={() => handleSelectRow(routeExpense._id)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + index + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{routeExpense.date || 'N/A'}</td>
                                                    <td className="px-3 py-3 font-mono text-[11px] font-semibold text-brand-700 whitespace-nowrap">
                                                        {routeExpense.invoiceNumber || 'N/A'}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-bold text-brand-700">{routeExpense.deliveredBy || 'N/A'}</div>
                                                        {routeExpense.deliveredByPhone && (
                                                            <div className="text-[11px] text-slate-500 mt-0.5">📞 {routeExpense.deliveredByPhone}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-600 whitespace-nowrap">{routeExpense.routeName || 'N/A'}</td>
                                                    <td className="px-3 py-3 font-bold text-slate-800">{routeExpense.routeExpenseCategory || 'N/A'}</td>
                                                    <td className="px-3 py-3">
                                                        <div className="flex flex-col items-start gap-1">
                                                            {title && <span className="font-semibold text-slate-700 text-xs">{title}</span>}
                                                            <TypePill type={routeExpense.accountType} />
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 text-xs text-slate-500">
                                                        {hasAccountDetails(routeExpense) ? (
                                                            <div className="space-y-0.5">
                                                                {routeExpense.accountNumber && (
                                                                    <p><b className="text-slate-700">A/C:</b> {routeExpense.accountNumber}</p>
                                                                )}
                                                                {routeExpense.accountBranch && (
                                                                    <p><b className="text-slate-700">Branch:</b> {routeExpense.accountBranch}</p>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span>Cash</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-bold text-rose-600 whitespace-nowrap">৳{fmt(routeExpense.amount)}</td>
                                                    <td className="px-3 py-3 text-center">{noteBtn(routeExpense, true)}</td>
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

export default ProfitRouteExpense;