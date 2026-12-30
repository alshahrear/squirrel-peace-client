import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaUndoAlt } from 'react-icons/fa';
import { labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';

const fmt = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round(num(v) * 100) / 100;
const has = (v) => v !== undefined && v !== null;
const lower = (v) => String(v || '').trim().toLowerCase();

const parseDate = (d) => {
    if (!d) return 0;
    const s = String(d).split(',')[0].trim();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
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
const idTs = (id) => parseInt(String(id || '').slice(0, 8), 16) * 1000 || 0;

const EMPTY_FILTERS = { startDate: '', endDate: '', customer: '', customerContact: '', invoice: '', collectedBy: '', collectedById: '' };
const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');
const ITEMS_PER_PAGE = 30;

const ProfitDamageReturn = () => {
    const navigate = useNavigate();
    const handleView = (item) => {
        if (item.fromSales) {
            navigate(`/sales-details/${item.saleId}`, { state: { scrollTo: 'damage-section' } });
            return;
        }
        navigate(`/damage-details/${item._id}`, { state: { fromProfit: true } });
    };

    const [damages, setDamages] = useState([]);
    const [sales, setSales] = useState([]);
    const [users, setUsers] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);

    const fetchAll = useCallback(async () => {
        const get = (u) =>
            fetch(`http://localhost:5000/${u}`)
                .then((r) => r.json())
                .then((d) => (Array.isArray(d) ? d : []))
                .catch(() => []);
        try {
            setLoading(true);
            const [d, s, u, c] = await Promise.all([get('sales-damage'), get('sales'), get('user'), get('customer')]);
            setDamages(d);
            setSales(s);
            setUsers(u);
            setCustomers(c);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    // Damage form (customer) + Sales order er damage, duitai ek list e
    const records = useMemo(() => {
        const fromForm = damages
            .filter((d) => d.customer)
            .map((d) => ({
                key: `damage-${d._id}`,
                _id: d._id,
                fromSales: false,
                invoiceNo: d.invoiceNo || '',
                customer: d.customer,
                phone: d.phone || '',
                date: d.damageDate || '',
                sell: num(d.damageAmount),
                cost: has(d.damageCostAmount) ? num(d.damageCostAmount) : null,
                collector: { name: d.collectedBy, id: d.collectedById, role: d.collectedByRole },
                createdTs: Date.parse(d.createdAt) || idTs(d._id),
            }));

        const fromOrders = [];
        sales.forEach((s) => {
            if (s.status !== 'Delivered') return;
            const list = (s.damageItems || []).filter((it) => num(it.totalQty) > 0 || num(it.freeQty) > 0);
            if (list.length === 0) return;
            const hasCost = list.some((it) => has(it.itemCostTotal));
            fromOrders.push({
                key: `sale-${s._id}`,
                _id: s._id,
                saleId: s._id,
                fromSales: true,
                invoiceNo: s.invoiceNo || s.orderNo || '',
                customer: s.customer,
                phone: s.phone || '',
                date: s.deliveryDate || s.orderDate || '',
                sell: r2(list.reduce((t, it) => t + num(it.itemTotal ?? it.subtotal), 0)),
                lossSell: r2(list.filter((it) => has(it.itemCostTotal)).reduce((t, it) => t + num(it.itemTotal ?? it.subtotal), 0)),
                cost: hasCost ? r2(list.reduce((t, it) => t + num(it.itemCostTotal), 0)) : null,
                collector: s.deliveredBy
                    ? { name: s.deliveredBy, id: s.deliveredById, role: 'Delivery Man' }
                    : { name: '', id: '', role: '' },
                createdTs: Date.parse(s.damageAt || s.createdAt) || idTs(s._id),
            });
        });

        return [...fromForm, ...fromOrders];
    }, [damages, sales]);

    const getCollectorPhone = useCallback(
        (c) => {
            const u =
                users.find((x) => c.id && String(x._id) === String(c.id)) ||
                users.find((x) => c.name && lower(x.name) === lower(c.name));
            return u?.phone || '';
        },
        [users]
    );

    const getPhone = useCallback(
        (item) => item.phone || customers.find((c) => lower(c.businessName) === lower(item.customer))?.contactNumber || '',
        [customers]
    );

    // Notun gulo age
    const rows = useMemo(
        () =>
            records
                .map((r) => ({
                    ...r,
                    ts: parseDate(r.date),
                    loss: r.cost !== null ? r2((r.lossSell ?? r.sell) - r.cost) : 0,
                    colName: r.collector.name || '',
                    colId: r.collector.id || '',
                    colRole: r.collector.role || '',
                    colPhone: getCollectorPhone(r.collector),
                    phone: getPhone(r),
                }))
                .sort((a, b) => b.ts - a.ts || b.createdTs - a.createdTs),
        [records, getCollectorPhone, getPhone]
    );

    const customerOptions = customers
        .filter((c) => {
            const s = lower(filters.customer);
            return lower(c.businessName).includes(s) || lower(c.contactNumber).includes(s);
        })
        .slice(0, 200)
        .map((c) => ({ key: c._id, title: c.businessName || '', sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', value: c }));

    const invoiceOptions = useMemo(() => {
        const q = lower(filters.invoice);
        const seen = new Set();
        const list = [];
        rows.forEach((i) => {
            const k = String(i.invoiceNo || '').trim();
            if (!k || seen.has(k.toLowerCase())) return;
            if (q && !k.toLowerCase().includes(q)) return;
            seen.add(k.toLowerCase());
            list.push({ key: i.key, title: k, sub: i.customer || '', value: k });
        });
        return list.slice(0, 200);
    }, [rows, filters.invoice]);

    const collectedOptions = useMemo(() => {
        const map = new Map();
        users
            .filter((u) => roleKey(u.role) === 'deliveryman')
            .forEach((u) => map.set(String(u._id), { _id: u._id, name: u.name, phone: u.phone || '' }));
        rows.forEach((r) => {
            if (r.colId && r.colName && !map.has(String(r.colId))) {
                map.set(String(r.colId), { _id: r.colId, name: r.colName, phone: r.colPhone });
            }
        });
        const q = lower(filters.collectedBy);
        return Array.from(map.values())
            .filter((u) => lower(u.name).includes(q) || lower(u.phone).includes(q))
            .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', value: u }));
    }, [users, rows, filters.collectedBy]);

    const filtered = useMemo(() => {
        const st = filters.startDate ? dayOnly(parseDate(filters.startDate)) : 0;
        const en = filters.endDate ? dayOnly(parseDate(filters.endDate)) : 0;
        const cu = lower(filters.customer);
        const inv = lower(filters.invoice);
        const cb = lower(filters.collectedBy);
        return rows.filter((i) => {
            const day = dayOnly(i.ts);
            if (st && day < st) return false;
            if (en && day > en) return false;
            if (cu && !lower(i.customer).includes(cu) && !lower(i.phone).includes(cu)) return false;
            if (filters.customerContact && i.phone && i.phone !== filters.customerContact) return false;
            if (inv && !lower(i.invoiceNo).includes(inv)) return false;
            if (filters.collectedById) {
                if (String(i.colId) !== String(filters.collectedById)) return false;
            } else if (cb && !lower(i.colName).includes(cb) && !lower(i.colPhone).includes(cb)) return false;
            return true;
        });
    }, [rows, filters]);

    const selectedRows = filtered.filter((i) => selectedIds.includes(i.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;

    const totalSell = summaryRows.reduce((s, i) => s + i.sell, 0);
    const totalCost = summaryRows.reduce((s, i) => s + (i.cost !== null ? i.cost : 0), 0);
    const totalLoss = r2(summaryRows.reduce((s, i) => s + i.loss, 0));

    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    const current = filtered.slice(start, start + ITEMS_PER_PAGE);
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const isAllSelected = current.length > 0 && current.every((i) => selectedIds.includes(i.key));
    const handleSelectAll = () => {
        const ids = current.map((i) => i.key);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const patch = (obj) => {
        setFilters((prev) => ({ ...prev, ...obj }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => patch({ [e.target.name]: e.target.value });
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = Object.entries(filters).filter(([k, v]) => v && !['customerContact', 'collectedById'].includes(k)).length;

    const lossCls = (v) => (v > 0 ? 'text-rose-600' : v < 0 ? 'text-emerald-600' : 'text-slate-500');
    const lossText = (v) => `${v < 0 ? '+' : v > 0 ? '-' : ''}৳${fmt(Math.abs(v))}`;
    const amountText = (i) =>
        i.cost !== null ? `Cost ৳${i.cost.toFixed(2)} - Sell ৳${i.sell.toFixed(2)}` : `Sell ৳${i.sell.toFixed(2)}`;

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <FaUndoAlt size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Damage Return Net</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Damage return এর Profit / Loss এর হিসাব</p>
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
                            <span className={labelCls}>Customer</span>
                            <ComboBox
                                value={filters.customer}
                                placeholder="Search or select customer..."
                                options={customerOptions}
                                emptyText="No customer found"
                                onType={(v) => patch({ customer: v, customerContact: '' })}
                                onPick={(o) => patch({ customer: o.value.businessName || '', customerContact: o.value.contactNumber || '' })}
                                onClear={() => patch({ customer: '', customerContact: '' })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Invoice Number</span>
                            <ComboBox
                                value={filters.invoice}
                                placeholder="Search or select invoice..."
                                options={invoiceOptions}
                                emptyText="No invoice found"
                                onType={(v) => patch({ invoice: v })}
                                onPick={(o) => patch({ invoice: o.value })}
                                onClear={() => patch({ invoice: '' })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Collected By</span>
                            <ComboBox
                                value={filters.collectedBy}
                                placeholder="Search or select collector..."
                                options={collectedOptions}
                                emptyText="No collector found"
                                onType={(v) => patch({ collectedBy: v, collectedById: '' })}
                                onPick={(o) => patch({ collectedBy: o.value.name, collectedById: o.value._id })}
                                onClear={() => patch({ collectedBy: '', collectedById: '' })}
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">Damage Return Records</h2>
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
                            <span className="bg-orange-50 text-orange-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                Sell: ৳{fmt(totalSell)}
                            </span>
                            <span className="bg-slate-100 text-slate-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                Cost: ৳{fmt(totalCost)}
                            </span>
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${totalLoss > 0 ? 'bg-rose-50 text-rose-700' : totalLoss < 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
                            >
                                Profit Loss: {lossText(totalLoss)}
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
                        <div className="text-center py-16 text-slate-400 text-sm">No damage return record found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((item) => (
                                    <div
                                        key={item.key}
                                        className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm"
                                    >
                                        <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-rose-500" />
                                        <div className="flex items-start gap-1.5">
                                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">{item.customer}</p>
                                                    {item.invoiceNo && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleView(item)}
                                                            className="shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer"
                                                        >
                                                            #{item.invoiceNo}
                                                        </button>
                                                    )}
                                                </div>
                                                <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                    <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                    {item.date || 'N/A'}
                                                </p>
                                                {item.phone && <p className="text-[10px] text-slate-500 leading-tight truncate">📞 {item.phone}</p>}
                                                <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                    <span className="uppercase text-slate-400 font-bold">Collected By: </span>
                                                    {item.colName || 'N/A'}
                                                    {item.colRole && <span className="ml-1 font-semibold text-violet-600">({item.colRole})</span>}
                                                </p>
                                                {item.colPhone && <p className="text-[10px] text-slate-500 leading-tight truncate">📞 {item.colPhone}</p>}
                                            </div>
                                            <div className="shrink-0 w-[118px] flex flex-col gap-1">
                                                <div className="rounded-md bg-orange-50 px-1.5 py-1 text-right">
                                                    <p className="text-[9px] uppercase font-bold leading-none text-slate-400">Amount</p>
                                                    <p className="text-[10px] font-bold text-orange-600 leading-tight mt-0.5">{amountText(item)}</p>
                                                </div>
                                                <div className="rounded-md bg-slate-50 px-1.5 py-1 text-right">
                                                    <p className="text-[9px] uppercase font-bold leading-none text-slate-400">Profit Loss</p>
                                                    <p className={`text-[12px] font-extrabold leading-tight mt-0.5 whitespace-nowrap ${lossCls(item.loss)}`}>
                                                        {lossText(item.loss)}
                                                    </p>
                                                </div>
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
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Collected By</th>
                                            <th className="px-3 py-3">Invoice No</th>
                                            <th className="px-3 py-3">Amount</th>
                                            <th className="px-3 py-3 text-right">Profit Loss</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((item) => (
                                            <tr key={item.key} className={selectedIds.includes(item.key) ? 'bg-brand-50/50 align-middle' : 'hover:bg-slate-50 align-middle'}>
                                                <td className="px-3 py-3 text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedIds.includes(item.key)}
                                                        onChange={() => handleSelectRow(item.key)}
                                                        aria-label="Select"
                                                        className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                    />
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{item.date || 'N/A'}</td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <div className="font-bold text-slate-800">{item.customer}</div>
                                                    {item.phone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {item.phone}</div>}
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <div className="font-semibold text-slate-700">
                                                        {item.colName || 'N/A'}
                                                        {item.colRole && <span className="ml-1 font-semibold text-violet-600">({item.colRole})</span>}
                                                    </div>
                                                    {item.colPhone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {item.colPhone}</div>}
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap font-medium">
                                                    <button type="button" onClick={() => handleView(item)} className="text-brand-700 hover:underline cursor-pointer">
                                                        {item.invoiceNo}
                                                    </button>
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap font-bold text-orange-600">{amountText(item)}</td>
                                                <td className={`px-3 py-3 text-right whitespace-nowrap font-bold ${lossCls(item.loss)}`}>{lossText(item.loss)}</td>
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

export default ProfitDamageReturn;