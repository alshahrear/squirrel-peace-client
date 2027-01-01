import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBoxOpen } from 'react-icons/fa';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';
import { adjustmentRows } from './profitCalc';

const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round(num(n) * 100) / 100;
const fmt = (n) => num(n).toLocaleString('en-US', { maximumFractionDigits: 2 });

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

const EMPTY_FILTERS = { startDate: '', endDate: '', company: '', companyContact: '', invoice: '', result: '' };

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

const RESULT_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'profit', label: 'Profit' },
    { value: 'loss', label: 'Loss' },
];

const ProfitOthers = () => {
    const [returns, setReturns] = useState([]);
    const [adjustments, setAdjustments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [companies, setCompanies] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);

    const fetchAll = useCallback(async () => {
        try {
            setLoading(true);
            const [dRes, pRes] = await Promise.all([
                fetch('http://localhost:5000/damage-return'),
                fetch('http://localhost:5000/purchase'),
            ]);
            const [d, p] = await Promise.all([dRes.json().catch(() => []), pRes.json().catch(() => [])]);
            const list = (Array.isArray(d) ? d : [])
                .filter((x) => x.status === 'Approved')
                .map((x) => ({
                    id: String(x._id),
                    company: x.company,
                    companyPhone: x.phone || x.companyContact || '',
                    invoiceNo: x.invoiceNo,
                    dateRaw: x.returnDate,
                    ts: Date.parse(x.approvedAt || x.createdAt) || 0,
                    items: x.items || [],
                }));
            const fromPurchase = (Array.isArray(p) ? p : [])
                .filter(
                    (x) =>
                        (x.receiveStatus === 'Received' || x.receiveStatus === 'Yes') &&
                        (x.damageItems || []).length > 0 &&
                        (num(x.damageAdjustmentAmount) > 0 || x.damageStatus === 'Approved')
                )
                .map((x) => ({
                    id: `p-${x._id}`,
                    company: x.company,
                    companyPhone: x.phone || x.companyContact || '',
                    invoiceNo: x.invoiceNo,
                    dateRaw: x.receiveDate || x.purchaseDate,
                    ts: Date.parse(x.damageApprovedAt || x.damageAt || x.createdAt) || 0,
                    items: x.damageItems || [],
                }));
            setReturns([...list, ...fromPurchase]);
            const adj = await fetch('http://localhost:5000/stock-adjustment').then((r) => r.json()).catch(() => []);
            setAdjustments(Array.isArray(adj) ? adj : []);
        } catch (e) {
            console.error('Error fetching damage profit data:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    useEffect(() => {
        fetch('http://localhost:5000/company')
            .then((res) => res.json())
            .then((data) => setCompanies(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching companies:', error));
    }, []);

    // Sudhu profit / loss product row (even hole bad)
    const rows = useMemo(() => {
        const out = [];
        returns.forEach((r) => {
            const dateTs = parseDate(r.dateRaw) || r.ts;
            (r.items || []).forEach((it, idx) => {
                const bp = num(it.buyPrice);
                let qty = 0;
                let stockTotal = 0;
                (it.costBreakdown || []).forEach((l) => {
                    if (l.est) return;
                    qty += num(l.qty);
                    stockTotal += num(l.amount);
                });
                if (qty <= 0) return;
                stockTotal = r2(stockTotal);
                const retTotal = r2(bp * Math.min(qty, num(it.totalQty)));
                const profit = r2(retTotal - stockTotal);
                if (profit === 0) return;
                out.push({
                    key: `${r.id}-${idx}`,
                    dateRaw: r.dateRaw,
                    dateTs,
                    dayTs: dayOnly(dateTs),
                    company: r.company ? (r.companyPhone ? `${r.company} (${r.companyPhone})` : r.company) : 'N/A',
                    companyName: r.company || '',
                    companyPhone: r.companyPhone || '',
                    invoiceNo: r.invoiceNo,
                    product: it.productName,
                    qty,
                    stockPerPcs: r2(stockTotal / qty),
                    stockTotal,
                    retPerPcs: bp,
                    retTotal,
                    profit,
                });
            });
        });
        adjustmentRows(adjustments).forEach((a) => {
            const dateTs = parseDate(a.date);
            const isIn = a.profit > 0;
            out.push({
                key: a.key,
                dateRaw: a.date,
                dateTs,
                dayTs: dayOnly(dateTs),
                company: a.phone ? `${a.company} (${a.phone})` : a.company || 'N/A',
                companyName: a.company,
                companyPhone: a.phone,
                invoiceNo: a.invoiceNo,
                product: `${a.product} [Adjustment ${isIn ? 'In' : 'Out'}]`,
                qty: a.qty,
                stockPerPcs: isIn ? 0 : a.cost,
                stockTotal: isIn ? 0 : a.amount,
                retPerPcs: isIn ? a.cost : 0,
                retTotal: isIn ? a.amount : 0,
                profit: a.profit,
            });
        });
        return out.sort((a, b) => b.dateTs - a.dateTs);
    }, [returns, adjustments]);

    const filtered = useMemo(() => {
        const st = filters.startDate ? dayOnly(parseDate(filters.startDate)) : 0;
        const en = filters.endDate ? dayOnly(parseDate(filters.endDate)) : 0;
        const co = filters.company.trim().toLowerCase();
        const inv = filters.invoice.trim().toLowerCase();
        return rows.filter((r) => {
            if (st && r.dayTs < st) return false;
            if (en && r.dayTs > en) return false;
            if (co && !String(r.companyName || '').toLowerCase().includes(co)) return false;
            if (filters.companyContact && r.companyPhone && r.companyPhone !== filters.companyContact) return false;
            if (inv && !String(r.invoiceNo || '').toLowerCase().includes(inv)) return false;
            if (filters.result === 'profit' && r.profit < 0) return false;
            if (filters.result === 'loss' && r.profit > 0) return false;
            return true;
        });
    }, [rows, filters]);

    const selectedRows = filtered.filter((r) => selectedIds.includes(r.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;

    const totals = useMemo(() => {
        const t = { stock: 0, ret: 0, profit: 0 };
        summaryRows.forEach((r) => {
            t.stock += r.stockTotal;
            t.ret += r.retTotal;
            t.profit += r.profit;
        });
        return { stock: r2(t.stock), ret: r2(t.ret), profit: r2(t.profit) };
    }, [summaryRows]);

    const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filtered.slice(start, start + itemsPerPage);
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.key));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.key);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const handleFilterChange = (e) => {
        setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const companyOptions = useMemo(() => {
        const m = new Map();
        const add = (name, phone) => {
            if (!name) return;
            const k = `${name}|${phone || ''}`;
            if (!m.has(k)) m.set(k, { name, phone: phone || '' });
        };
        companies.forEach((c) => add(c.companyName || c.businessName || c.name, c.contactNumber || c.phone));
        returns.forEach((r) => add(r.company, r.companyPhone));
        const q = filters.company.trim().toLowerCase();
        return [...m.entries()]
            .filter(([, c]) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
            .map(([k, c]) => ({ key: k, title: c.name, sub: c.phone ? `📞 ${c.phone}` : '', value: c.name, phone: c.phone }));
    }, [companies, returns, filters.company]);

    const invoiceOptions = useMemo(() => {
        const q = filters.invoice.trim().toLowerCase();
        const seen = new Set();
        const list = [];
        returns.forEach((r) => {
            const no = String(r.invoiceNo || '').trim();
            if (!no || seen.has(no)) return;
            if (q && !no.toLowerCase().includes(q) && !String(r.company || '').toLowerCase().includes(q)) return;
            seen.add(no);
            list.push({
                key: `${r.id}-${no}`,
                title: `#${no}`,
                sub: `${r.company || 'N/A'}${r.companyPhone ? ` | 📞 ${r.companyPhone}` : ''}`,
                value: no,
            });
        });
        return list.slice(0, 200);
    }, [returns, filters.invoice]);

    const patch = (obj) => {
        setFilters((prev) => ({ ...prev, ...obj }));
        setCurrentPage(1);
    };

    const activeCount = Object.entries(filters).filter(([k, v]) => v && k !== 'companyContact').length;

    const setFilter = (name, value) => patch({ [name]: value });

    const isProfit = totals.profit >= 0;
    const pText = (v) => (v >= 0 ? 'text-emerald-600' : 'text-rose-600');
    const pSign = (v) => (v < 0 ? '-' : '+');

    const ResultPill = ({ profit }) => (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${profit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
        >
            {profit >= 0 ? 'Profit' : 'Loss'}
        </span>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                            <FaBoxOpen size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Others Profit</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Damage Return ও Stock Adjustment theke profit / loss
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
                            <span className={labelCls}>Company</span>
                            <ComboBox
                                value={filters.company}
                                placeholder="Search or select company..."
                                options={companyOptions}
                                onType={(v) => patch({ company: v, companyContact: '' })}
                                onPick={(o) => patch({ company: o.value, companyContact: o.phone || '' })}
                                onClear={() => patch({ company: '', companyContact: '' })}
                                emptyText="No company found"
                            />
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
                            <span className={labelCls}>Result</span>
                            <SelectBox
                                value={filters.result}
                                options={RESULT_OPTIONS}
                                onChange={(v) => setFilter('result', v)}
                                placeholder="All"
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Profits</span>
                            <span className="hidden sm:inline">Profit Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-violet-50 text-violet-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Stock: </span>
                                <span className="hidden sm:inline">Total Stock Cost: </span>
                                ৳{fmt(totals.stock)}
                            </span>
                            <span className="bg-amber-50 text-amber-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Return: </span>
                                <span className="hidden sm:inline">Total Return: </span>
                                ৳{fmt(totals.ret)}
                            </span>
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isProfit ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                                    }`}
                            >
                                <span className="sm:hidden">{isProfit ? 'Profit: ' : 'Loss: '}</span>
                                <span className="hidden sm:inline">{isProfit ? 'Net Profit: ' : 'Net Loss: '}</span>
                                ৳{fmt(Math.abs(totals.profit))}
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
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No profit record found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((r) => (
                                    <div
                                        key={r.key}
                                        className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm"
                                    >
                                        <span
                                            className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${r.profit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                                                }`}
                                        />
                                        <div className="flex items-start gap-1.5">
                                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">
                                                        {r.product || 'N/A'}
                                                    </p>
                                                    <span className="shrink-0 text-[10px] text-orange-600 font-bold">({fmt(r.qty)} pcs)</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <p className="text-[10px] text-slate-500 leading-tight truncate min-w-0">
                                                        <span className="uppercase text-slate-400 font-bold">Co: </span>
                                                        {r.company}
                                                    </p>
                                                    {r.invoiceNo && (
                                                        <span className="shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight">
                                                            #{r.invoiceNo}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                    <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                    {r.dateRaw || 'N/A'}
                                                </p>
                                                <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                    <span className="uppercase text-slate-400 font-bold">Stock: </span>
                                                    <span className="font-semibold text-violet-600">৳{fmt(r.stockPerPcs)}</span>
                                                    <span className="text-slate-400"> /pcs → </span>
                                                    <span className="font-semibold text-violet-700">৳{fmt(r.stockTotal)}</span>
                                                </p>
                                                <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                    <span className="uppercase text-slate-400 font-bold">Return: </span>
                                                    <span className="font-semibold text-amber-600">৳{fmt(r.retPerPcs)}</span>
                                                    <span className="text-slate-400"> /pcs → </span>
                                                    <span className="font-semibold text-amber-700">৳{fmt(r.retTotal)}</span>
                                                </p>
                                            </div>
                                            <div
                                                className={`shrink-0 w-[100px] rounded-md px-1.5 py-1 text-right ${r.profit >= 0 ? 'bg-emerald-50' : 'bg-rose-50'
                                                    }`}
                                            >
                                                <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">
                                                    {r.profit >= 0 ? 'Profit' : 'Loss'}
                                                </p>
                                                <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${pText(r.profit)}`}>
                                                    {pSign(r.profit)}৳{fmt(Math.abs(r.profit))}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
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
                                            <th className="px-3 py-3">Company</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Product</th>
                                            <th className="px-3 py-3 text-right">Stock / pcs</th>
                                            <th className="px-3 py-3 text-right">Stock Total</th>
                                            <th className="px-3 py-3 text-right">Return / pcs</th>
                                            <th className="px-3 py-3 text-right">Return Total</th>
                                            <th className="px-3 py-3 text-right">Profit / Loss</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => (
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
                                                <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{r.dateRaw || 'N/A'}</td>
                                                <td className="px-3 py-3 whitespace-nowrap font-bold text-slate-800">{r.company}</td>
                                                <td className="px-3 py-3 font-mono text-[11px] font-semibold text-brand-700 whitespace-nowrap">
                                                    #{r.invoiceNo}
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap font-semibold text-slate-800">
                                                    {r.product}{' '}
                                                    <span className="text-[11px] text-orange-600 font-bold">({fmt(r.qty)} pcs)</span>
                                                </td>
                                                <td className="px-3 py-3 text-right font-semibold text-violet-600 whitespace-nowrap">৳{fmt(r.stockPerPcs)}</td>
                                                <td className="px-3 py-3 text-right font-bold text-violet-700 whitespace-nowrap">৳{fmt(r.stockTotal)}</td>
                                                <td className="px-3 py-3 text-right font-semibold text-amber-600 whitespace-nowrap">৳{fmt(r.retPerPcs)}</td>
                                                <td className="px-3 py-3 text-right font-bold text-amber-700 whitespace-nowrap">৳{fmt(r.retTotal)}</td>
                                                <td className="px-3 py-3 text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <span className={`font-extrabold ${pText(r.profit)}`}>
                                                            {pSign(r.profit)}৳{fmt(Math.abs(r.profit))}
                                                        </span>
                                                        <ResultPill profit={r.profit} />
                                                    </div>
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

export default ProfitOthers;