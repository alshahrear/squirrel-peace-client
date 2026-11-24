import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaTimes, FaExchangeAlt } from 'react-icons/fa';
import { FiDollarSign, FiSmartphone, FiCreditCard, FiArrowRight, FiEye } from 'react-icons/fi';
import Swal from 'sweetalert2';
import { inputCls, labelCls, Pager, DateInput } from '../../../Software/Product/ProductUi';

const POLL_INTERVAL = 5000;
const API = 'http://localhost:5000';

const fmt = (v) => Number(v || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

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
    transferFrom: '',
    transferTo: '',
    fromAccount: '',
    toAccount: '',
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

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const handleViewNote = (note) => {
    const safeNote = String(note || 'No note available for this record.')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    Swal.fire({
        title: '<span style="font-size:18px;font-weight:700;color:#1e293b">Transfer Note</span>',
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

const AcTransferRepo = () => {
    const [transfers, setTransfers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);

    const fetchData = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const data = await safe(`${API}/transfer`);
            setTransfers(data);
        } catch (e) {
            console.error('Error fetching transfer data:', e);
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
            transfers
                .map((i) => ({
                    ...i,
                    ts: toTs(i.date) || toTs(i.createdAt) || oidTime(i._id),
                    ord: oidTime(i._id),
                }))
                .sort((a, b) => (b.ts - a.ts) || (b.ord - a.ord)),
        [transfers]
    );

    const fromTypes = useMemo(() => [...new Set(rows.map((r) => r.transferFrom).filter(Boolean))].sort(), [rows]);
    const toTypes = useMemo(() => [...new Set(rows.map((r) => r.transferTo).filter(Boolean))].sort(), [rows]);

    // ---------- Filters ----------
    const handleFilterChange = (e) => {
        setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setCurrentPage(1);
    };
    const activeCount = Object.values(filters).filter(Boolean).length;

    const filtered = useMemo(() => {
        const fromAcc = filters.fromAccount.toLowerCase();
        const toAcc = filters.toAccount.toLowerCase();
        const search = filters.search.toLowerCase();
        return rows.filter((r) => {
            const day = toDayKey(r.ts);
            if (filters.startDate && (!day || day < filters.startDate)) return false;
            if (filters.endDate && (!day || day > filters.endDate)) return false;
            if (filters.transferFrom && r.transferFrom !== filters.transferFrom) return false;
            if (filters.transferTo && r.transferTo !== filters.transferTo) return false;
            if (fromAcc && !String(r.fromAccount || '').toLowerCase().includes(fromAcc)) return false;
            if (toAcc && !String(r.toAccount || '').toLowerCase().includes(toAcc)) return false;
            if (search && ![r.transferFrom, r.transferTo, r.fromAccount, r.toAccount, r.note, r.amount].some((v) => String(v || '').toLowerCase().includes(search))) return false;
            return true;
        });
    }, [rows, filters]);

    const sumFrom = (type) =>
        r2(filtered.filter((r) => !type || r.transferFrom === type).reduce((s, r) => s + (Number(r.amount) || 0), 0));
    const totalAmount = useMemo(() => sumFrom(), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps
    const cashOut = useMemo(() => sumFrom('Cash'), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps
    const mobileOut = useMemo(() => sumFrom('Mobile Banking'), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps
    const bankOut = useMemo(() => sumFrom('Bank'), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps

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
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaExchangeAlt size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Transfer Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">সব Transfer এর তারিখ অনুযায়ী হিসাব</p>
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
                            <label className={labelCls}>Transfer From</label>
                            <select name="transferFrom" value={filters.transferFrom} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                {fromTypes.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>Transfer To</label>
                            <select name="transferTo" value={filters.transferTo} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                {toTypes.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>From Account</label>
                            <input
                                type="text"
                                name="fromAccount"
                                placeholder="Name / number..."
                                value={filters.fromAccount}
                                onChange={handleFilterChange}
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>To Account</label>
                            <input
                                type="text"
                                name="toAccount"
                                placeholder="Name / number..."
                                value={filters.toAccount}
                                onChange={handleFilterChange}
                                className={inputCls}
                            />
                        </div>
                        <div className="col-span-2">
                            <label className={labelCls}>Search</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="search"
                                    placeholder="Account / note / amount..."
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
                            <span className="sm:hidden">Transfers</span>
                            <span className="hidden sm:inline">Transfer Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Total: </span>
                                <span className="hidden sm:inline">Total Transferred: </span>
                                ৳{fmt(totalAmount)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Cash: </span>
                                <span className="hidden sm:inline">From Cash: </span>
                                ৳{fmt(cashOut)}
                            </span>
                            <span className={`${chip} bg-amber-50 text-amber-700`}>
                                <span className="sm:hidden">Mobile: </span>
                                <span className="hidden sm:inline">From Mobile Banking: </span>
                                ৳{fmt(mobileOut)}
                            </span>
                            <span className={`${chip} bg-sky-50 text-sky-700`}>
                                <span className="sm:hidden">Bank: </span>
                                <span className="hidden sm:inline">From Bank: </span>
                                ৳{fmt(bankOut)}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No transfer record found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden space-y-1.5">
                                {current.map((r, i) => (
                                    <div key={r._id || i} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                        <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-indigo-500" />
                                        <div className="flex items-start gap-1.5">
                                            <div className="min-w-0 flex-1 flex flex-col gap-1">
                                                <span className="text-[10px] text-slate-500 whitespace-nowrap">
                                                    <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                    {r.date || 'N/A'}
                                                </span>
                                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                                    <TypePill type={r.transferFrom} />
                                                    <FiArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                                                    <TypePill type={r.transferTo} />
                                                </div>
                                                <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold text-slate-700">
                                                    <span className="truncate min-w-0">{r.fromAccount || r.transferFrom || 'N/A'}</span>
                                                    <FiArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                                                    <span className="truncate min-w-0">{r.toAccount || r.transferTo || 'N/A'}</span>
                                                </div>
                                            </div>
                                            <div className="shrink-0 w-[100px] flex flex-col gap-1">
                                                <div className="rounded-md bg-indigo-50 px-1.5 py-1 text-right">
                                                    <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Transfer</p>
                                                    <p className="text-[12px] font-extrabold text-indigo-600 whitespace-nowrap leading-tight mt-0.5">
                                                        ৳{fmt(r.amount)}
                                                    </p>
                                                </div>
                                                {noteBtn(r)}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[900px] text-left text-sm">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-3 py-3">#</th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">From Account</th>
                                            <th className="px-3 py-3">To Account</th>
                                            <th className="px-3 py-3 text-center">Note</th>
                                            <th className="px-3 py-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => (
                                            <tr key={r._id || i} className="hover:bg-slate-50">
                                                <td className="px-3 py-3 text-slate-400">{start + i + 1}</td>
                                                <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{r.date || 'N/A'}</td>
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <TypePill type={r.transferFrom} />
                                                        {r.fromAccount && <span className="font-semibold text-slate-700 text-xs">{r.fromAccount}</span>}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <TypePill type={r.transferTo} />
                                                        {r.toAccount && <span className="font-semibold text-slate-700 text-xs">{r.toAccount}</span>}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 text-center">{noteBtn(r, true)}</td>
                                                <td className="px-3 py-3 text-right font-bold whitespace-nowrap text-indigo-600">
                                                    ৳{fmt(r.amount)}
                                                </td>
                                            </tr>
                                        ))}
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

export default AcTransferRepo;