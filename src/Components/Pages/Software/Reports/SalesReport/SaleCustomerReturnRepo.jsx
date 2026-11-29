import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaChevronDown } from 'react-icons/fa';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';

const n = (v) => Number(v) || 0;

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

const fmtDateTime = (v) => {
    if (!v) return '';
    if (/^\d{4}-\d{2}-\d{2}T/.test(String(v))) {
        const d = new Date(v);
        if (isNaN(d)) return String(v);
        return d.toLocaleString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
    }
    return String(v);
};

const getTime = (v) => {
    if (!v) return 0;
    if (/^\d{4}-\d{2}-\d{2}T/.test(String(v))) {
        const t = new Date(v).getTime();
        return isNaN(t) ? 0 : t;
    }
    const d = parseToLocalDate(v);
    return d ? d.getTime() : 0;
};

const LINE_COLORS = {
    Main: 'text-orange-600',
    Free: 'text-emerald-600',
    'Others Free': 'text-amber-600',
};

// "Main: 2 Bundle 1 Pcs (11)" format
const QtyCell = ({ lines, small = false }) => {
    if (!lines || lines.length === 0) return <span className="text-gray-300">N/A</span>;
    return (
        <div className="space-y-0.5">
            {lines.map((l, i) => (
                <div key={i} className={`font-semibold leading-snug ${small ? 'text-[11px]' : 'text-xs'} ${LINE_COLORS[l.label]}`}>
                    <span className="font-bold mr-1">{l.label}:</span>
                    {l.u} {l.unit || 'Unit'} {l.parentMode && <>{l.s} {l.subUnit} </>}{l.p} Pcs
                    <b className="ml-1 px-1.5 py-px rounded-md text-[10.5px] font-extrabold bg-indigo-100 text-indigo-700">({l.t})</b>
                    {l.product && <span className="ml-1 text-[10px] text-gray-400 font-medium">- {l.product}</span>}
                </div>
            ))}
        </div>
    );
};

const TYPE_BADGE = {
    sales: 'bg-violet-100 text-violet-700',
    bulk: 'bg-fuchsia-100 text-fuchsia-700',
    damage: 'bg-red-100 text-red-700',
};

const TYPE_BAR = {
    sales: 'bg-violet-500',
    bulk: 'bg-fuchsia-500',
    damage: 'bg-red-500',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Sales Return', label: 'Sales Return' },
    { value: 'Bulk Return', label: 'Bulk Return' },
    { value: 'Damage Return', label: 'Damage Return' },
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
                            className={`px-3 py-2.5 text-sm font-semibold cursor-pointer border-b border-slate-100 last:border-none hover:bg-indigo-50 ${value === o.value ? 'bg-indigo-50 text-indigo-700' : 'text-slate-800'}`}
                        >
                            {o.label}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const SaleCustomerReturnRepo = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const [sales, setSales] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damages, setDamages] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    // Filters
    const [filters, setFilters] = useState({
        startDate: '',
        endDate: '',
        invoiceNo: '',
        customer: '',
        customerContact: '',
        type: '',
    });
    const [showFilters, setShowFilters] = useState(false);

    // Checkbox selection
    const [selectedIds, setSelectedIds] = useState([]);

    useEffect(() => {
        const load = async () => {
            try {
                const [sRes, bRes, dRes, cRes] = await Promise.all([
                    fetch('http://localhost:5000/sales'),
                    fetch('http://localhost:5000/sales-bulk-return'),
                    fetch('http://localhost:5000/sales-damage'),
                    fetch('http://localhost:5000/customer'),
                ]);
                const sData = await sRes.json();
                const bData = await bRes.json().catch(() => []);
                const dData = await dRes.json().catch(() => []);
                const cData = await cRes.json().catch(() => []);
                setSales(Array.isArray(sData) ? sData : []);
                setBulkReturns(Array.isArray(bData) ? bData : []);
                setDamages(Array.isArray(dData) ? dData : []);
                setCustomers(Array.isArray(cData) ? cData : []);
            } catch (error) {
                console.error('Error fetching sales return report data:', error);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [location.pathname]);

    const handleFilterChange = (e) => {
        setFilters({ ...filters, [e.target.name]: e.target.value });
        setCurrentPage(1);
    };

    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };

    const handleClearFilters = () => {
        setFilters({ startDate: '', endDate: '', invoiceNo: '', customer: '', customerContact: '', type: '' });
        setCurrentPage(1);
    };

    const activeCount = [filters.startDate, filters.endDate, filters.invoiceNo, filters.customer, filters.type].filter(Boolean).length;

    const customerName = (c) => c.businessName || c.name || '';

    const getPhoneByName = (name) =>
        customers.find((c) => customerName(c).trim().toLowerCase() === (name || '').trim().toLowerCase())?.contactNumber || '';

    // ---------- Options (database থেকে: সব customer / invoice) ----------
    const customerOptions = useMemo(
        () =>
            customers
                .map((c) => ({
                    key: `c-${c._id}`,
                    title: customerName(c).trim(),
                    sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                    raw: { name: customerName(c).trim(), phone: c.contactNumber || '' },
                }))
                .filter((o) => o.title),
        [customers]
    );

    const invoiceOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        const add = (v, sub) => {
            const x = String(v || '').trim();
            if (!x || seen.has(x)) return;
            seen.add(x);
            out.push({ key: `inv-${x}`, title: x, sub: sub || '', raw: x });
        };
        sales.forEach((o) => {
            if ((o.returnHistory || []).length > 0 || (o.status === 'Delivered' && (o.damageItems || []).length > 0)) {
                add(o.invoiceNo || o.orderNo, o.customer);
            }
        });
        bulkReturns.forEach((r) => add(r.invoiceNo, r.customer));
        damages.forEach((d) => add(d.invoiceNo, d.customer));
        return out;
    }, [sales, bulkReturns, damages]);

    // ---------- Row build ----------
    const buildLine = (label, it, src, uK, sK, pK, tK) => {
        const u = n(it[uK]);
        const s = n(it[sK]);
        const p = n(it[pK]);
        const t = n(it[tK]);
        if (u <= 0 && s <= 0 && p <= 0 && t <= 0) return null;
        return {
            label,
            product: it.productName,
            unit: src?.unit || it.unit,
            subUnit: src?.subUnit || it.subUnit,
            parentMode: (src?.parentMode ?? it.parentMode) === true,
            u,
            s,
            p,
            t,
        };
    };

    // Bulk / Damage item: Main + Free
    const buildSimpleLines = (items, totalKey, freeTotalKey) => {
        const lines = [];
        (items || []).forEach((it) => {
            const main = buildLine('Main', it, null, 'unitQty', 'subQty', 'pcsQty', totalKey);
            if (main) lines.push(main);
            const free = buildLine('Free', it, null, 'freeUnitQty', 'freeSubQty', 'freePcsQty', freeTotalKey);
            if (free) lines.push(free);
        });
        return lines;
    };

    const rows = [];

    // Sales Return (returnHistory theke)
    sales.forEach((order) => {
        const invoice = order.invoiceNo || order.orderNo;
        (order.returnHistory || []).forEach((ret) => {
            const lines = [];
            (ret.items || []).forEach((it) => {
                const src = (order.items || []).find((oi) => oi.productId === it.productId);
                const main = buildLine('Main', it, src, 'returnUnitQty', 'returnSubQty', 'returnPcsQty', 'returnTotalQty');
                if (main) lines.push(main);
                const free = buildLine('Free', it, src, 'returnFreeUnitQty', 'returnFreeSubQty', 'returnFreePcsQty', 'returnFreeTotalQty');
                if (free) lines.push(free);
            });
            (ret.freeItems || []).forEach((it) => {
                const src = (order.freeItems || []).find((oi) => oi.productId === it.productId);
                const oth = buildLine('Others Free', it, src, 'returnUnitQty', 'returnSubQty', 'returnPcsQty', 'returnTotalQty');
                if (oth) lines.push(oth);
            });

            const stamp = (String(ret.returnId || '').match(/\d{13}/) || [])[0];
            const time = getTime(ret.createdAt) || (stamp ? Number(stamp) : 0) || getTime(ret.returnDate);

            rows.push({
                rowId: `sr|${order._id}|${ret.returnId}`,
                kind: 'sales',
                orderId: order._id,
                returnId: ret.returnId,
                date: ret.returnDate || '',
                time,
                editedAt: ret.editedAt || '',
                invoiceNo: invoice,
                customer: order.customer || '',
                phone: order.phone || '',
                typeLabel: 'Sales Return',
                lines,
                amount: n(ret.totalReturnAmount),
            });
        });
    });

    // Bulk Return
    bulkReturns.forEach((r) => {
        rows.push({
            rowId: `bk|${r._id}`,
            kind: 'bulk',
            bulkId: r._id,
            fromSales: r.fromSales === true,
            saleId: r.saleId,
            date: r.returnDate || '',
            time: getTime(r.createdAt) || getTime(r.returnDate),
            editedAt: r.editedAt || '',
            invoiceNo: r.invoiceNo,
            customer: r.customer || '',
            phone: r.phone || '',
            typeLabel: 'Bulk Return',
            lines: buildSimpleLines(r.items, 'totalQty', 'freeQty'),
            amount: n(r.returnAmount),
        });
    });

    // Damage Return (standalone - DamageStockAdd)
    damages.forEach((d) => {
        const amount =
            n(d.damageAmount) || (d.items || []).reduce((s, it) => s + n(it.itemTotal ?? it.subtotal), 0);
        rows.push({
            rowId: `dm|${d._id}`,
            kind: 'damage',
            damageId: d._id,
            fromSales: false,
            date: d.damageDate || '',
            time: getTime(d.createdAt) || getTime(d.damageDate),
            editedAt: d.editedAt || '',
            invoiceNo: d.invoiceNo,
            customer: d.customer || '',
            phone: d.phone || '',
            phone: d.phone || '',
            typeLabel: 'Damage Return',
            lines: buildSimpleLines(d.items, 'totalQty', 'freeQty'),
            amount,
        });
    });

    // Damage Return (OrderAdd theke - Delivered sales er damageItems)
    sales.forEach((s) => {
        if (s.status !== 'Delivered' || (s.damageItems || []).length === 0) return;
        const amount = (s.damageItems || []).reduce((sum, it) => sum + n(it.itemTotal ?? it.subtotal), 0);
        const date = s.deliveryDate || s.orderDate || '';
        rows.push({
            rowId: `ds|${s._id}`,
            kind: 'damage',
            fromSales: true,
            saleId: s._id,
            date,
            time: getTime(s.damageAt) || getTime(s.deliveredAt) || getTime(s.createdAt) || getTime(date),
            editedAt: s.damageEditedAt || '',
            invoiceNo: s.invoiceNo || s.orderNo,
            customer: s.customer || '',
            phone: s.phone || '',
            typeLabel: 'Damage Return',
            lines: buildSimpleLines(s.damageItems, 'totalQty', 'freeQty'),
            amount,
        });
    });

    rows.sort((a, b) => b.time - a.time);

    // Filtering
    const filteredRows = rows.filter((r) => {
        if (filters.startDate || filters.endDate) {
            const d = parseToLocalDate(r.date);
            if (!d) return false;
            if (filters.startDate) {
                const s = parseToLocalDate(filters.startDate);
                if (s && d < s) return false;
            }
            if (filters.endDate) {
                const e = parseToLocalDate(filters.endDate);
                if (e && d > e) return false;
            }
        }
        if (filters.invoiceNo && !String(r.invoiceNo || '').toLowerCase().includes(filters.invoiceNo.toLowerCase())) return false;
        if (filters.customer && !r.customer?.toLowerCase().includes(filters.customer.toLowerCase())) return false;
        if (filters.customerContact) {
            const phone = (r.phone || getPhoneByName(r.customer));
            if (phone && phone !== filters.customerContact) return false;
        }
        if (filters.type && r.typeLabel !== filters.type) return false;
        return true;
    });

    // Pagination
    const totalPages = Math.ceil(filteredRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentRows = filteredRows.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    // Checkbox
    const isAllSelected =
        currentRows.length > 0 && currentRows.every((r) => selectedIds.includes(r.rowId));

    const handleSelectAll = () => {
        const ids = currentRows.map((r) => r.rowId);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };

    const handleSelectRow = (id) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const selectedRows = filteredRows.filter((r) => selectedIds.includes(r.rowId));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRows;

    const summaryAmount = summaryRows.reduce((s, r) => s + r.amount, 0);
    const summarySalesRet = summaryRows.filter((r) => r.kind === 'sales').length;
    const summaryBulkRet = summaryRows.filter((r) => r.kind === 'bulk').length;
    const summaryDamageRet = summaryRows.filter((r) => r.kind === 'damage').length;
    const fmt = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 });

    const handleInvoiceClick = (r) => {
        if (r.kind === 'sales') {
            navigate(`/sales-return-view/${r.orderId}?returnId=${r.returnId}`);
        } else if (r.kind === 'damage') {
            if (r.fromSales) {
                navigate(`/sales-details/${r.saleId}`, { state: { scrollTo: 'damage-section' } });
            } else {
                navigate(`/damage-details/${r.damageId}`);
            }
        } else if (r.fromSales) {
            navigate(`/sales-details/${r.saleId}`, { state: { scrollTo: 'return-products-section' } });
        } else {
            navigate(`/sales-bulk-return-view/${r.bulkId}`);
        }
    };

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-6">
            <div className="max-w-[1700px] mx-auto space-y-3 sm:space-y-5">

                {/* Title */}
                <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl shadow-xl p-4 sm:p-6 md:p-8 border border-white">
                    <h2 className="text-xl sm:text-3xl font-extrabold bg-gradient-to-r from-indigo-600 to-pink-600 bg-clip-text text-transparent leading-tight">
                        Sales Return Report
                    </h2>
                    <p className="text-gray-500 text-xs sm:text-sm mt-1 leading-snug">
                        Sales Return, Bulk Return ও Damage Return এর হিসাব — নতুন return সবার উপরে
                    </p>
                </div>

                <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl shadow-xl p-2.5 sm:p-4 md:p-5 border border-white space-y-3 sm:space-y-4">

                    <div className="flex flex-wrap items-center gap-2 px-1 pt-1 sm:p-0">
                        <h3 className="text-base sm:text-xl font-bold text-gray-800">Return Report</h3>
                        <span className="px-2.5 sm:px-3 py-0.5 sm:py-1 bg-indigo-50 border border-indigo-100 text-indigo-700 font-semibold text-[10px] sm:text-xs rounded-full shadow-sm whitespace-nowrap">
                            Showing: {filteredRows.length > 0 ? `${indexOfFirstItem + 1}-${Math.min(indexOfLastItem, filteredRows.length)}` : 0} of {filteredRows.length} ({rows.length} total)
                        </span>
                    </div>

                    {/* Filter Panel */}
                    <div className="bg-white shadow-lg rounded-2xl p-3 sm:p-5 border border-indigo-100">
                        <div className="flex justify-between items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setShowFilters((v) => !v)}
                                aria-expanded={showFilters}
                                className="h-9 flex items-center gap-2 text-sm font-bold text-gray-700 cursor-pointer"
                            >
                                <FaFilter className="text-indigo-600" size={13} />
                                Filter & Search
                                {activeCount > 0 && (
                                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-bold">{activeCount}</span>
                                )}
                                <span className="text-xs font-medium text-indigo-600">{showFilters ? 'Hide' : 'Show'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="flex items-center gap-1.5 text-xs bg-gray-100 hover:bg-red-50 hover:text-red-600 text-gray-600 px-3 h-9 rounded-lg transition-all font-semibold cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>

                        <div className={`${showFilters ? 'block' : 'hidden'} mt-3 pt-3 border-t border-gray-100`}>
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
                                    <span className={labelCls}>Customer</span>
                                    <ComboBox
                                        value={filters.customer}
                                        placeholder="Search or select customer..."
                                        options={matchOpts(customerOptions, filters.customer)}
                                        emptyText="No customer found"
                                        onType={(v) => {
                                            setFilters((prev) => ({ ...prev, customer: v, customerContact: '' }));
                                            setCurrentPage(1);
                                        }}
                                        onPick={(o) => {
                                            setFilters((prev) => ({ ...prev, customer: o.raw.name, customerContact: o.raw.phone || '' }));
                                            setCurrentPage(1);
                                        }}
                                        onClear={() => {
                                            setFilters((prev) => ({ ...prev, customer: '', customerContact: '' }));
                                            setCurrentPage(1);
                                        }}
                                    />
                                </div>
                                <div>
                                    <span className={labelCls}>Invoice</span>
                                    <ComboBox
                                        value={filters.invoiceNo}
                                        placeholder="Search or select invoice..."
                                        options={matchOpts(invoiceOptions, filters.invoiceNo)}
                                        emptyText="No invoice found"
                                        onType={(v) => setFilter('invoiceNo', v)}
                                        onPick={(o) => setFilter('invoiceNo', o.raw)}
                                        onClear={() => setFilter('invoiceNo', '')}
                                    />
                                </div>
                                <div>
                                    <span className={labelCls}>Return Type</span>
                                    <SelectBox value={filters.type} options={TYPE_OPTIONS} onChange={(v) => setFilter('type', v)} placeholder="All" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Summary */}
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 bg-indigo-50/60 border border-indigo-100 rounded-xl px-2.5 sm:px-4 py-2 sm:py-3">
                        <span className={`${chip} ${isSelectionMode ? 'bg-pink-100 text-pink-700' : 'bg-indigo-100 text-indigo-700'}`}>
                            {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                        </span>
                        <span className={`${chip} bg-violet-50 text-violet-700`}>
                            <span className="sm:hidden">Sales: </span>
                            <span className="hidden sm:inline">Sales Return: </span>
                            {summarySalesRet}
                        </span>
                        <span className={`${chip} bg-fuchsia-50 text-fuchsia-700`}>
                            <span className="sm:hidden">Bulk: </span>
                            <span className="hidden sm:inline">Bulk Return: </span>
                            {summaryBulkRet}
                        </span>
                        <span className={`${chip} bg-red-50 text-red-700`}>
                            <span className="sm:hidden">Damage: </span>
                            <span className="hidden sm:inline">Damage Return: </span>
                            {summaryDamageRet}
                        </span>
                        <span className={`${chip} bg-rose-50 text-rose-700`}>
                            <span className="sm:hidden">Amount: </span>
                            <span className="hidden sm:inline">Total Return Amount: </span>
                            ৳{fmt(summaryAmount)}
                        </span>
                        {isSelectionMode && (
                            <button
                                type="button"
                                onClick={() => setSelectedIds([])}
                                className="ml-auto h-7 px-2.5 rounded-lg bg-white border border-gray-200 hover:bg-red-50 hover:text-red-600 text-gray-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                                Clear Selection ({selectedRows.length})
                            </button>
                        )}
                    </div>

                    {/* List */}
                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filteredRows.length === 0 ? (
                        <div className="text-center py-16 text-gray-400 text-sm font-medium">No returns found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden space-y-1.5">
                                <label className="flex items-center gap-2 px-2 py-1 text-[11px] font-semibold text-gray-500 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={isAllSelected}
                                        onChange={handleSelectAll}
                                        className="w-4 h-4 accent-pink-500 cursor-pointer"
                                    />
                                    Select all on this page
                                </label>

                                {currentRows.map((r) => {
                                    const checked = selectedIds.includes(r.rowId);
                                    const phone = (r.phone || getPhoneByName(r.customer));
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${checked ? 'border-pink-200 bg-pink-50/50' : 'border-gray-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${TYPE_BAR[r.kind]}`} />
                                            <div className="flex items-start gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(r.rowId)}
                                                    aria-label="Select row"
                                                    className="w-4 h-4 mt-0.5 accent-pink-500 cursor-pointer shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleInvoiceClick(r)}
                                                            className="font-bold text-[13px] text-indigo-700 hover:text-pink-600 hover:underline cursor-pointer truncate leading-tight"
                                                        >
                                                            {r.invoiceNo || 'N/A'}
                                                        </button>
                                                        <span className={`shrink-0 px-1.5 py-px rounded-full font-semibold text-[9.5px] leading-tight ${TYPE_BADGE[r.kind]}`}>
                                                            {r.typeLabel}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11.5px] font-semibold text-gray-700 truncate leading-tight mt-0.5">{r.customer || 'N/A'}</p>
                                                    <p className="text-[10px] text-gray-500 leading-tight mt-0.5 flex items-center gap-1.5 whitespace-nowrap min-w-0">
                                                        <span className="shrink-0">
                                                            <span className="uppercase text-gray-400 font-bold">Date: </span>
                                                            {r.date || 'N/A'}
                                                        </span>
                                                        {phone && (
                                                            <>
                                                                <span className="text-gray-300 shrink-0">|</span>
                                                                <span className="text-gray-400 truncate">📞 {phone}</span>
                                                            </>
                                                        )}
                                                    </p>
                                                    {r.editedAt && (
                                                        <p className="text-[10px] text-amber-600 font-semibold leading-tight mt-0.5">
                                                            Edited: {fmtDateTime(r.editedAt)}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="shrink-0 text-right leading-tight whitespace-nowrap">
                                                    <p className="text-[8.5px] font-bold text-gray-400 uppercase">Return Amount</p>
                                                    <p className="text-[13px] font-extrabold text-rose-600 mt-0.5">৳{r.amount.toFixed(2)}</p>
                                                    <p className="text-[9.5px] text-gray-400 font-semibold mt-0.5">By Admin</p>
                                                </div>
                                            </div>
                                            <div className="mt-1.5 pt-1.5 border-t border-gray-100">
                                                <QtyCell lines={r.lines} small />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-2xl border border-gray-100 shadow-sm">
                                <table className="w-full min-w-[950px] text-left border-collapse [&_th]:px-2 [&_th]:py-2.5 [&_th]:text-[11px] [&_td]:px-2 [&_td]:py-2.5 [&_td]:text-xs [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap [&_td]:align-top">
                                    <thead>
                                        <tr className="bg-gradient-to-r from-indigo-600 to-pink-600 text-white uppercase tracking-wide">
                                            <th className="w-7 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isAllSelected}
                                                    onChange={handleSelectAll}
                                                    aria-label="Select all"
                                                    className="w-3.5 h-3.5 accent-pink-500 cursor-pointer"
                                                />
                                            </th>
                                            <th>Date</th>
                                            <th>Invoice</th>
                                            <th>Customer</th>
                                            <th>Return Type</th>
                                            <th>Return Qty</th>
                                            <th>Return Amount</th>
                                            <th>Created By</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-gray-700">
                                        {currentRows.map((r) => (
                                            <tr
                                                key={r.rowId}
                                                className={`transition duration-150 ${selectedIds.includes(r.rowId) ? 'bg-pink-50/70' : 'hover:bg-indigo-50/40'}`}
                                            >
                                                <td className="text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedIds.includes(r.rowId)}
                                                        onChange={() => handleSelectRow(r.rowId)}
                                                        aria-label="Select row"
                                                        className="w-3.5 h-3.5 accent-pink-500 cursor-pointer"
                                                    />
                                                </td>
                                                <td className="text-gray-600">
                                                    <div className="font-medium">{r.date || 'N/A'}</div>
                                                    {r.editedAt && (
                                                        <div className="text-[11px] text-amber-600 font-semibold">
                                                            Edited: {fmtDateTime(r.editedAt)}
                                                        </div>
                                                    )}
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleInvoiceClick(r)}
                                                        className="text-indigo-700 hover:text-pink-600 hover:underline font-bold cursor-pointer transition-colors"
                                                    >
                                                        {r.invoiceNo}
                                                    </button>
                                                </td>
                                                <td className="text-gray-600">
                                                    <div>{r.customer || 'N/A'}</div>
                                                    {(r.phone || getPhoneByName(r.customer)) && (
                                                        <div className="text-[11px] text-gray-400 mt-0.5">📞 {(r.phone || getPhoneByName(r.customer))}</div>
                                                    )}
                                                </td>
                                                <td>
                                                    <span className={`inline-block px-2 py-0.5 rounded-full font-semibold text-[11px] ${TYPE_BADGE[r.kind]}`}>
                                                        {r.typeLabel}
                                                    </span>
                                                </td>
                                                <td><QtyCell lines={r.lines} /></td>
                                                <td className="font-bold text-rose-600">৳{r.amount.toFixed(2)}</td>
                                                <td className="text-gray-600 font-medium">Admin</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {/* Pagination */}
                    {!loading && filteredRows.length > 0 && (
                        <div className="px-1 py-1">
                            <Pager page={safePage} total={totalPages} onChange={handlePageChange} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SaleCustomerReturnRepo;