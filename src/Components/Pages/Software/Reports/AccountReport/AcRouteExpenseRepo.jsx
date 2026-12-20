import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaRoute, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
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

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const ROUTE_TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Inside', label: 'Inside' },
    { value: 'Outside', label: 'Outside' },
];

const ACCOUNT_TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Cash', label: 'Cash' },
    { value: 'Mobile Banking', label: 'Mobile Banking' },
    { value: 'Bank', label: 'Bank' },
];

const accLabelOf = (a) => {
    if (a.accountType === 'Cash') return 'Cash';
    if (a.accountType === 'Mobile Banking') return `${a.accountName} (${a.accountNumber})`;
    if (a.accountType === 'Bank') return `${a.bankName} - ${a.accountNumber} (${a.accountBranch || 'Main'})`;
    return a.accountNumber || a.accountType;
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

const PRINT_COL_KEYS = ['date', 'invoice', 'type', 'statement', 'delivered', 'route', 'category', 'account', 'amount'];
const DEFAULT_PRINT_COLS = {
    date: true,
    invoice: true,
    type: true,
    statement: true,
    delivered: true,
    route: true,
    category: true,
    account: true,
    amount: true,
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
        className={`inline-flex items-center justify-center gap-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold cursor-pointer whitespace-nowrap ${full ? 'h-6 px-2 text-[10px]' : 'h-6 px-2 text-[10px] w-full'
            }`}
    >
        <FiEye className={full ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
        Note
    </button>
);

const accNameOf = (r) =>
    r.accountType === 'Bank' ? r.bankName : r.accountType === 'Mobile Banking' ? r.accountName : '';

const formatDate = (ts) => {
    if (!ts) return 'N/A';
    const dt = new Date(ts);
    if (isNaN(dt)) return 'N/A';
    return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const AcRouteExpenseRepo = () => {
    const [routeExpenses, setRouteExpenses] = useState([]);
    const [investments, setInvestments] = useState([]);
    const [users, setUsers] = useState([]);
    const [routes, setRoutes] = useState([]);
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

    const fetchData = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [data, inv, usr, rt] = await Promise.all([
                safe(`${API}/routeExpense`),
                safe(`${API}/investment`),
                safe(`${API}/user`),
                safe(`${API}/route`),
            ]);
            setRouteExpenses(data);
            setInvestments(inv);
            setUsers(usr);
            setRoutes(rt);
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

    // ---------- Options (database থেকে: সব delivery man / route / category / account / search) ----------
    const categoryOptions = useMemo(
        () =>
            [...new Set(rows.map((r) => String(r.routeExpenseCategory || '').trim()).filter(Boolean))]
                .sort()
                .map((c) => ({ key: `cat-${c}`, title: c, sub: '', raw: c })),
        [rows]
    );

    const deliveryOptions = useMemo(
        () =>
            users
                .filter((u) => String(u.role || '').trim().toLowerCase() === 'delivery man')
                .map((u) => {
                    const name = (u.name || '').trim();
                    return {
                        key: `u-${u._id}`,
                        title: name,
                        sub: u.phone ? `📞 ${u.phone}` : '',
                        raw: u.phone ? `${name} (${u.phone})` : name,
                    };
                })
                .filter((o) => o.title),
        [users]
    );

    const routeOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        routes.forEach((r) => {
            if (r.isActive === false || r.status === 'Inactive') return;
            const name = String(r.routeName || r.name || '').trim();
            if (!name || seen.has(name.toLowerCase())) return;
            seen.add(name.toLowerCase());
            out.push({ key: `rt-${r._id || name}`, title: name, sub: '', raw: name });
        });
        return out;
    }, [routes]);

    const accountOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        investments.forEach((i) => {
            if (filters.accountType && i.accountType !== filters.accountType) return;
            const label = accLabelOf(i);
            if (!label || seen.has(label)) return;
            seen.add(label);
            out.push({
                key: `ac-${i._id}`,
                title: label,
                sub: i.accountType || '',
                raw: i.accountNumber || i.accountName || i.bankName || 'Cash',
            });
        });
        return out;
    }, [investments, filters.accountType]);

    const searchOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        const add = (v, sub) => {
            const x = String(v || '').trim();
            if (!x || x.length > 60 || seen.has(x.toLowerCase())) return;
            seen.add(x.toLowerCase());
            out.push({ key: `s-${x}`, title: x, sub, raw: x });
        };
        rows.forEach((r) => {
            add(r.invoiceNumber, 'Invoice');
            add(r.routeExpenseCategory, 'Category');
            add(r.routeName, 'Route');
        });
        return out;
    }, [rows]);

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
        setSelectedIds([]);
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

    const sortedRows = useMemo(() => (reversed ? [...filtered].reverse() : filtered), [filtered, reversed]);
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;

    const sumBy = (type) =>
        r2(summaryRows.filter((r) => !type || r.accountType === type).reduce((s, r) => s + (Number(r.amount) || 0), 0));
    const totalAmount = sumBy();
    const cashTotal = sumBy('Cash');
    const mobileTotal = sumBy('Mobile Banking');
    const bankTotal = sumBy('Bank');

    // ---------- Pagination ----------
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const printSource = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printRows = printSource.map((r) => ({ ...r, printDate: formatDate(r.ts) }));

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r._id));
    const handleSelectAll = () => {
        const ids = current.map((r) => r._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <FaRoute size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Route Expense Report</h1>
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
                            <WhatsAppButton page="acRouteExpenseReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="acRouteExpenseReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                                <span className={labelCls}>Route Expense Type</span>
                                <SelectBox value={filters.routeExpenseType} options={ROUTE_TYPE_OPTIONS} onChange={(v) => setFilter('routeExpenseType', v)} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Delivered By</span>
                                <ComboBox
                                    value={filters.deliveredBy}
                                    placeholder="Search or select delivery man..."
                                    options={matchOpts(deliveryOptions, filters.deliveredBy)}
                                    emptyText="No delivery man found"
                                    onType={(v) => setFilter('deliveredBy', v)}
                                    onPick={(o) => setFilter('deliveredBy', o.raw)}
                                    onClear={() => setFilter('deliveredBy', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Route Name</span>
                                <ComboBox
                                    value={filters.routeName}
                                    placeholder="Search or select route..."
                                    options={matchOpts(routeOptions, filters.routeName)}
                                    emptyText="No route found"
                                    onType={(v) => setFilter('routeName', v)}
                                    onPick={(o) => setFilter('routeName', o.raw)}
                                    onClear={() => setFilter('routeName', '')}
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
                                    onPick={(o) => setFilter('category', o.raw)}
                                    onClear={() => setFilter('category', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Account Type</span>
                                <SelectBox
                                    value={filters.accountType}
                                    options={ACCOUNT_TYPE_OPTIONS}
                                    onChange={(v) => setFilters((prev) => ({ ...prev, accountType: v, account: '' }))}
                                    placeholder="All"
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Account</span>
                                <ComboBox
                                    value={filters.account}
                                    placeholder="Search or select account..."
                                    options={matchOpts(accountOptions, filters.account)}
                                    emptyText="No account found"
                                    onType={(v) => setFilter('account', v)}
                                    onPick={(o) => setFilter('account', o.raw)}
                                    onClear={() => setFilter('account', '')}
                                />
                            </div>
                            <div className="sm:col-span-2 lg:col-span-4">
                                <span className={labelCls}>Search</span>
                                <ComboBox
                                    value={filters.search}
                                    placeholder="Invoice / note / category / route..."
                                    options={matchOpts(searchOptions, filters.search)}
                                    emptyText="No match found"
                                    onType={(v) => setFilter('search', v)}
                                    onPick={(o) => setFilter('search', o.raw)}
                                    onClear={() => setFilter('search', '')}
                                />
                            </div>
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
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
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
                        <div className="text-center py-16 text-slate-400 text-sm">No route expense record found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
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
                                                            {formatDate(r.ts)}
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
                                            <PrintTh label="Invoice" on={printCols.invoice} onToggle={() => togglePrintCol('invoice')} />
                                            <PrintTh label="Type" on={printCols.type} onToggle={() => togglePrintCol('type')} />
                                            <PrintTh label="Statement" on={printCols.statement} onToggle={() => togglePrintCol('statement')} />
                                            <PrintTh label="Delivered By" on={printCols.delivered} onToggle={() => togglePrintCol('delivered')} />
                                            <PrintTh label="Route" on={printCols.route} onToggle={() => togglePrintCol('route')} />
                                            <PrintTh label="Category" on={printCols.category} onToggle={() => togglePrintCol('category')} />
                                            <PrintTh label="Account" on={printCols.account} onToggle={() => togglePrintCol('account')} />
                                            <th className="px-3 py-3 text-center">Note</th>
                                            <PrintTh label="Amount" align="text-right" on={printCols.amount} onToggle={() => togglePrintCol('amount')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const type = r.routeExpenseType || 'Inside';
                                            const accName = accNameOf(r);
                                            return (
                                                <tr key={r._id || i} className={selectedIds.includes(r._id) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(r._id)}
                                                            onChange={() => handleSelectRow(r._id)}
                                                            aria-label="Select row"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-[10px] md:text-xs font-medium text-slate-600">{formatDate(r.ts)}</td>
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
                                                    <td className="px-3 py-3 whitespace-nowrap font-bold text-slate-800">{r.routeExpenseCategory || 'N/A'}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-start gap-1">
                                                            <TypePill type={r.accountType} />
                                                            {accName && <span className="font-semibold text-slate-700 text-xs">{accName}</span>}
                                                            {(r.accountNumber || r.accountBranch) && (
                                                                <p className="text-[11px] text-slate-500 flex items-center gap-x-2 flex-wrap">
                                                                    {r.accountNumber && (
                                                                        <span className="flex items-center gap-1"><FiHash className="w-3 h-3" /> {r.accountNumber}</span>
                                                                    )}
                                                                    {r.accountBranch && (
                                                                        <span className="flex items-center gap-1"><FiMapPin className="w-3 h-3" /> {r.accountBranch}</span>
                                                                    )}
                                                                </p>
                                                            )}
                                                        </div>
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

export default AcRouteExpenseRepo;