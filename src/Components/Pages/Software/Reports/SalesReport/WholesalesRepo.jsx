import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaStore } from 'react-icons/fa';
import { FiPhone } from 'react-icons/fi';
import { DateInput } from '../../../Software/Product/ProductUi';
import { inputCls, labelCls, Pager, ComboField } from '../../../Software/Purchase/PurchaseUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const uniq = (arr) => [...new Set(arr.filter(Boolean))];
const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

const getRowGross = (it) =>
    n(it.unitQty) * n(it.sellPriceUnit) + n(it.subQty) * n(it.sellPriceSub) + n(it.pcsQty) * n(it.sellPricePcs);

// Subtotal (discount er age)
const getSubTotal = (o) => {
    if (o.subTotal !== undefined && o.subTotal !== null && o.subTotal !== '') return n(o.subTotal);
    if (o.grandTotal !== undefined && o.grandTotal !== null && o.grandTotal !== '') return n(o.grandTotal);
    return (o.items || []).reduce((s, it) => s + getRowGross(it), 0);
};

// Product wise discount + Overall discount
const getDiscount = (o) => {
    const subTotal = getSubTotal(o);
    let pwd;
    if (o.productWiseDiscount !== undefined && o.productWiseDiscount !== null && o.productWiseDiscount !== '') {
        pwd = n(o.productWiseDiscount);
    } else {
        pwd = (o.items || []).reduce((s, it) => {
            if (it.discountAmount !== undefined && it.discountAmount !== null) return s + n(it.discountAmount);
            const gross = getRowGross(it);
            return s + (it.discountType === 'percent' ? (gross * n(it.discount)) / 100 : n(it.discount));
        }, 0);
    }
    const afterProduct = subTotal - pwd;
    let overall;
    if (o.overallDiscountValue !== undefined && o.overallDiscountValue !== null && o.overallDiscountValue !== '') {
        overall = n(o.overallDiscountValue);
    } else {
        overall =
            o.overallDiscountType === 'percent'
                ? (afterProduct * n(o.overallDiscount)) / 100
                : n(o.overallDiscount);
    }
    return r2(pwd + overall);
};

// Normal adjustment (+ hole add, - hole minus)
const getAdjustment = (o) => {
    const amt = n(o.adjustment?.amount);
    return o.adjustment?.type === '-' ? -amt : amt;
};

// Adjustment er sob line (Normal + Return + Damage)
const getAdjustmentLines = (o) => {
    const lines = [];
    const adj = getAdjustment(o);
    if (adj !== 0) lines.push({ label: o.adjustment?.text || 'Adjustment', value: adj });
    const ret = n(o.returnAdjustmentAmount);
    if (ret > 0) lines.push({ label: 'Return Adj', value: -ret });
    const dmg = n(o.damageAdjustmentAmount);
    if (dmg > 0) lines.push({ label: 'Damage Adj', value: -dmg });
    return lines;
};

const getTotalAdjustment = (o) => r2(getAdjustmentLines(o).reduce((s, l) => s + l.value, 0));

// Grand Total = Payable Amount (na thakle Subtotal - Discount ± Adjustment)
const getGrandTotal = (o) => {
    if (o.payableAmount !== undefined && o.payableAmount !== null && o.payableAmount !== '') {
        return Math.max(n(o.payableAmount), 0);
    }
    return Math.max(r2(getSubTotal(o) - getDiscount(o) + getTotalAdjustment(o)), 0);
};

const getStatus = (o) => (o.status === 'Delivered' ? 'Delivered' : 'New Order');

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

const getCustomerName = (c) => c.businessName || c.name || '';

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    customer: '',
    customerContact: '',
    sr: '',
    srId: '',
    deliveredBy: '',
    deliveredById: '',
    route: '',
    status: '',
};

const toOpts = (list, q) =>
    list
        .filter((o) => o.toLowerCase().includes(String(q || '').toLowerCase()))
        .map((o) => ({ key: o, title: o, sub: '', raw: o }));

const Dash = () => <span className="text-slate-300">—</span>;
const NA = () => <span className="text-slate-400 italic text-xs">N/A</span>;

const StatusPill = ({ status }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${status === 'Delivered' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
    >
        {status}
    </span>
);

const DirectBadge = () => (
    <span className="inline-block px-1.5 py-0.5 rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 text-white font-bold text-[9px] leading-none whitespace-nowrap">
        ⚡ Direct Sales
    </span>
);

const WholesalesRepo = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [orders, setOrders] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [directOnly, setDirectOnly] = useState(false);

    const [selectedIds, setSelectedIds] = useState([]);

    const load = async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [oRes, cRes, uRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/customer`),
                fetch(`${API}/user`),
            ]);
            const oData = await oRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            // নতুন order সবার উপরে
            setOrders(Array.isArray(oData) ? [...oData].reverse() : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setUsers(Array.isArray(uData) ? uData : []);
        } catch (error) {
            console.error('Error fetching wholesale report data:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname]);

    // ---------- Filters ----------
    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setDirectOnly(false);
        setCurrentPage(1);
    };
    const activeCount =
        Object.entries(filters).filter(([k, v]) => v && !['customerContact', 'srId', 'deliveredById'].includes(k)).length +
        (directOnly ? 1 : 0);

    const getPhoneByName = (name) =>
        customers.find((c) => getCustomerName(c).trim().toLowerCase() === (name || '').trim().toLowerCase())
            ?.contactNumber || '';

    const getSrPhone = (o) =>
        o.srPhone ||
        users.find((u) => o.srId && String(u._id) === String(o.srId))?.phone ||
        users.find(
            (u) => u.role === 'SR' && (u.name || '').trim().toLowerCase() === (o.sr || '').trim().toLowerCase()
        )?.phone ||
        '';

    const getDeliveryPhone = (o) =>
        o.deliveredByPhone ||
        users.find((u) => o.deliveredById && String(u._id) === String(o.deliveredById))?.phone ||
        users.find(
            (u) => u.role === 'Delivery Man' && (u.name || '').trim().toLowerCase() === (o.deliveredBy || '').trim().toLowerCase()
        )?.phone ||
        '';

    // ---------- Options ----------
    const srOptions = useMemo(
        () =>
            users
                .filter((u) => u.role === 'SR' && (u.name || '').toLowerCase().includes(filters.sr.toLowerCase()))
                .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', raw: u })),
        [users, filters.sr]
    );
    const deliveryOptions = useMemo(
        () =>
            users
                .filter((u) => u.role === 'Delivery Man' && (u.name || '').toLowerCase().includes(filters.deliveredBy.toLowerCase()))
                .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', raw: u })),
        [users, filters.deliveredBy]
    );
    const routeOptions = useMemo(() => uniq(orders.map((o) => o.route)), [orders]);

    const customerOptions = useMemo(() => {
        const q = filters.customer.toLowerCase();
        return customers
            .filter(
                (c) =>
                    getCustomerName(c).toLowerCase().includes(q) ||
                    (c.contactNumber || '').toLowerCase().includes(q)
            )
            .slice(0, 50)
            .map((c) => ({
                key: c._id,
                title: getCustomerName(c),
                sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                raw: c,
            }));
    }, [customers, filters.customer]);

    // ---------- Filtering ----------
    const filteredOrders = useMemo(
        () =>
            orders.filter((o) => {
                if (directOnly && !o.directSales) return false;

                if (filters.startDate || filters.endDate) {
                    const d = parseToLocalDate(o.orderDate);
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

                if (filters.invoiceNo && !has(o.invoiceNo || o.orderNo, filters.invoiceNo)) return false;
                if (filters.customer && !has(o.customer, filters.customer)) return false;
                if (filters.customerContact) {
                    const phone = (o.phone || getPhoneByName(o.customer));
                    if (phone && phone !== filters.customerContact) return false;
                }
                if (filters.srId) {
                    if (String(o.srId) !== String(filters.srId)) return false;
                } else if (filters.sr && !has(o.sr, filters.sr)) return false;
                if (filters.deliveredById) {
                    if (String(o.deliveredById) !== String(filters.deliveredById)) return false;
                } else if (filters.deliveredBy && !has(o.deliveredBy, filters.deliveredBy)) return false;
                if (filters.route && !has(o.route, filters.route)) return false;
                if (filters.status && getStatus(o) !== filters.status) return false;
                return true;
            }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [orders, filters, directOnly, customers]
    );

    // ---------- Pagination ----------
    const totalPages = Math.ceil(filteredOrders.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filteredOrders.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((o) => selectedIds.includes(o._id));
    const handleSelectAll = () => {
        const ids = current.map((o) => o._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    // ---------- Summary ----------
    const selectedRows = filteredOrders.filter((o) => selectedIds.includes(o._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredOrders;

    const summarySubTotal = summaryRows.reduce((s, o) => s + getSubTotal(o), 0);
    const summaryDiscount = summaryRows.reduce((s, o) => s + getDiscount(o), 0);
    const summaryGrand = summaryRows.reduce((s, o) => s + getGrandTotal(o), 0);
    const summaryAdjustment = summaryRows.reduce((s, o) => s + getTotalAdjustment(o), 0);
    const summaryDelivered = summaryRows.filter((o) => getStatus(o) === 'Delivered').length;
    const summaryNew = summaryRows.length - summaryDelivered;

    const handleInvoiceClick = (id) => {
        navigate(`/sales-details/${id}`, { state: { fromReport: true } });
    };

    const invoiceBtn = (o, cls) => (
        <button type="button" onClick={() => handleInvoiceClick(o._id)} title="View Invoice" className={cls}>
            {o.invoiceNo || o.orderNo || 'N/A'}
        </button>
    );

    const adjText = (l) => `${l.value > 0 ? '+' : '-'}৳${fmt(Math.abs(l.value))}`;

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1700px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaStore size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Wholesales Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Order ও Delivery এর সময়ের হিসাব অনুযায়ী সব wholesale invoice
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => load(true)}
                        aria-label="Refresh"
                        className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                        <FaSyncAlt size={12} className={refreshing ? 'animate-spin' : ''} />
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
                        <div className="col-span-2 lg:col-span-1">
                            <div className="flex items-center justify-between">
                                <label className={labelCls}>Invoice</label>
                                <label className="flex items-center gap-1 text-[10px] font-semibold text-teal-700 cursor-pointer select-none mb-1.5">
                                    <input
                                        type="checkbox"
                                        checked={directOnly}
                                        onChange={(e) => {
                                            setDirectOnly(e.target.checked);
                                            setCurrentPage(1);
                                        }}
                                        className="w-3 h-3 accent-teal-600 cursor-pointer"
                                    />
                                    Direct Sales
                                </label>
                            </div>
                            <input
                                type="text"
                                name="invoiceNo"
                                placeholder="Search invoice..."
                                value={filters.invoiceNo}
                                onChange={handleFilterChange}
                                className={inputCls}
                            />
                        </div>
                        <div className="col-span-2 lg:col-span-1">
                            <ComboField
                                label="Customer"
                                value={filters.customer}
                                placeholder="Search or select customer..."
                                options={customerOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, customer: v, customerContact: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({
                                        ...prev,
                                        customer: getCustomerName(o.raw),
                                        customerContact: o.raw.contactNumber || '',
                                    }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, customer: '', customerContact: '' }));
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div>
                            <ComboField
                                label="SR"
                                value={filters.sr}
                                placeholder="Search SR..."
                                options={srOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, sr: v, srId: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, sr: o.raw.name, srId: o.raw._id }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, sr: '', srId: '' }));
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div>
                            <ComboField
                                label="Delivered By"
                                value={filters.deliveredBy}
                                placeholder="Search delivery man..."
                                options={deliveryOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: v, deliveredById: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: o.raw.name, deliveredById: o.raw._id }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: '', deliveredById: '' }));
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div>
                            <ComboField
                                label="Route"
                                value={filters.route}
                                placeholder="Search route..."
                                options={toOpts(routeOptions, filters.route)}
                                onType={(v) => setFilter('route', v)}
                                onPick={(o) => setFilter('route', o.raw)}
                                onClear={() => setFilter('route', '')}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Status</label>
                            <select name="status" value={filters.status} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                <option value="New Order">New Order</option>
                                <option value="Delivered">Delivered</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Wholesale</span>
                            <span className="hidden sm:inline">Wholesale Invoices</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredOrders.length} of {orders.length}
                        </span>
                        {isSelectionMode && (
                            <button
                                type="button"
                                onClick={() => setSelectedIds([])}
                                className="h-7 px-2.5 inline-flex items-center gap-1 rounded-full text-[10px] sm:text-xs font-bold bg-pink-50 text-pink-700 hover:bg-pink-100 cursor-pointer"
                            >
                                Clear Selection ({selectedRows.length})
                            </button>
                        )}
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Del: </span>
                                <span className="hidden sm:inline">Delivered: </span>
                                {summaryDelivered}
                            </span>
                            <span className={`${chip} bg-amber-50 text-amber-700`}>
                                <span className="sm:hidden">New: </span>
                                <span className="hidden sm:inline">New Order: </span>
                                {summaryNew}
                            </span>
                            <span className={`${chip} bg-slate-100 text-slate-700`}>
                                <span className="sm:hidden">Sub: </span>
                                <span className="hidden sm:inline">Subtotal: </span>
                                ৳{fmt(summarySubTotal)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Disc: </span>
                                <span className="hidden sm:inline">Discount: </span>
                                ৳{fmt(summaryDiscount)}
                            </span>
                            <span
                                className={`${chip} ${summaryAdjustment === 0
                                    ? 'bg-slate-100 text-slate-500'
                                    : summaryAdjustment > 0
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-rose-50 text-rose-700'
                                    }`}
                            >
                                <span className="sm:hidden">Adj: </span>
                                <span className="hidden sm:inline">Adjustment: </span>
                                {summaryAdjustment === 0
                                    ? 'N/A'
                                    : `${summaryAdjustment > 0 ? '+' : '-'}৳${fmt(Math.abs(summaryAdjustment))}`}
                            </span>
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Total: </span>
                                <span className="hidden sm:inline">Grand Total: </span>
                                ৳{fmt(summaryGrand)}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filteredOrders.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No orders found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden space-y-1.5">
                                <label className="flex items-center gap-2 px-2 py-1 text-[11px] font-semibold text-slate-500 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={isAllSelected}
                                        onChange={handleSelectAll}
                                        className="w-3.5 h-3.5 accent-pink-500 cursor-pointer"
                                    />
                                    Select all on this page
                                </label>
                                {current.map((o, idx) => {
                                    const status = getStatus(o);
                                    const isDel = status === 'Delivered';
                                    const direct = o.directSales === true;
                                    const checked = selectedIds.includes(o._id);
                                    const phone = (o.phone || getPhoneByName(o.customer));
                                    const adjLines = getAdjustmentLines(o);
                                    const discount = getDiscount(o);
                                    return (
                                        <div
                                            key={o._id || idx}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-pink-200 bg-pink-50/50' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${isDel ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                            <div className="flex items-start gap-1.5">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(o._id)}
                                                    aria-label="Select row"
                                                    className="w-3.5 h-3.5 mt-0.5 accent-pink-500 cursor-pointer shrink-0"
                                                />
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        {invoiceBtn(o, 'font-bold text-[12.5px] text-indigo-700 hover:underline cursor-pointer truncate leading-tight min-w-0')}
                                                        <StatusPill status={status} />
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-600 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                        <span className="truncate font-semibold">{o.customer || 'N/A'}</span>
                                                        {phone && (
                                                            <>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <FiPhone className="w-3 h-3 text-slate-400 shrink-0" />
                                                                <span className="shrink-0 text-slate-400">{phone}</span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                        <span className="uppercase text-slate-400 font-bold">Order: </span>
                                                        {o.orderDate || 'N/A'}
                                                        <span className="text-slate-300"> | </span>
                                                        <span className="uppercase text-slate-400 font-bold">Del: </span>
                                                        {o.deliveryDate || 'N/A'}
                                                    </p>
                                                    {direct ? (
                                                        <span className="self-start"><DirectBadge /></span>
                                                    ) : (
                                                        (o.sr || o.deliveredBy || o.route) && (
                                                            <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                                <span className="truncate">
                                                                    <span className="uppercase text-slate-400 font-bold">SR: </span>
                                                                    {o.sr || 'N/A'}
                                                                </span>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <span className="truncate">
                                                                    <span className="uppercase text-slate-400 font-bold">By: </span>
                                                                    {o.deliveredBy || 'N/A'}
                                                                </span>
                                                                {o.route && (
                                                                    <>
                                                                        <span className="text-slate-300 shrink-0">|</span>
                                                                        <span className="truncate">{o.route}</span>
                                                                    </>
                                                                )}
                                                            </p>
                                                        )
                                                    )}
                                                </div>
                                                <div className="shrink-0 text-right text-[11px] leading-snug whitespace-nowrap tabular-nums">
                                                    <p className="text-slate-700 font-semibold">
                                                        <span className="text-slate-500 font-normal">Sub: </span>৳{fmt(getSubTotal(o))}
                                                    </p>
                                                    {discount > 0 && (
                                                        <p className="text-rose-600 font-semibold">
                                                            <span className="text-slate-500 font-normal">Disc: </span>৳{fmt(discount)}
                                                        </p>
                                                    )}
                                                    {adjLines.map((l, i) => (
                                                        <p key={i} className={`font-semibold ${l.value > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                                                            <span className="text-slate-500 font-normal">{l.label}: </span>
                                                            {adjText(l)}
                                                        </p>
                                                    ))}
                                                    <div className="mt-1 rounded-md px-1.5 py-1 bg-indigo-50">
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Grand Total</p>
                                                        <p className="text-[12px] font-extrabold text-indigo-600 leading-tight mt-0.5">
                                                            ৳{fmt(getGrandTotal(o))}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1300px] text-left text-sm">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-3 py-3 w-8">
                                                <input
                                                    type="checkbox"
                                                    checked={isAllSelected}
                                                    onChange={handleSelectAll}
                                                    aria-label="Select all"
                                                    className="w-3.5 h-3.5 accent-pink-500 cursor-pointer"
                                                />
                                            </th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">SR</th>
                                            <th className="px-3 py-3">Delivered By</th>
                                            <th className="px-3 py-3">Route</th>
                                            <th className="px-3 py-3 text-right">Subtotal</th>
                                            <th className="px-3 py-3 text-right">Discount</th>
                                            <th className="px-3 py-3">Adjustment</th>
                                            <th className="px-3 py-3 text-right">Grand Total</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-3 py-3">Created By</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((o, idx) => {
                                            const status = getStatus(o);
                                            const direct = o.directSales === true;
                                            const checked = selectedIds.includes(o._id);
                                            const phone = (o.phone || getPhoneByName(o.customer));
                                            const adjLines = getAdjustmentLines(o);
                                            const discount = getDiscount(o);
                                            return (
                                                <tr key={o._id || idx} className={checked ? 'bg-pink-50/60' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 align-top">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(o._id)}
                                                            aria-label="Select row"
                                                            className="w-3.5 h-3.5 accent-pink-500 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs text-slate-600">
                                                        <div className="font-medium">Order: {o.orderDate || 'N/A'}</div>
                                                        <div className={`mt-0.5 ${o.deliveryDate ? '' : 'text-slate-400'}`}>
                                                            Delivered: {o.deliveryDate || 'N/A'}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        {invoiceBtn(o, 'font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer')}
                                                        {direct && (
                                                            <div className="mt-1"><DirectBadge /></div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <div className="text-xs font-bold text-slate-800">{o.customer || 'N/A'}</div>
                                                        {phone && (
                                                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {phone}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs text-slate-600">
                                                        {direct ? (
                                                            <NA />
                                                        ) : o.sr ? (
                                                            <>
                                                                <div>{o.sr}</div>
                                                                {getSrPhone(o) && (
                                                                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                        <FiPhone className="w-3 h-3" /> {getSrPhone(o)}
                                                                    </div>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs text-slate-600">
                                                        {direct ? (
                                                            <NA />
                                                        ) : o.deliveredBy ? (
                                                            <>
                                                                <div>{o.deliveredBy}</div>
                                                                {getDeliveryPhone(o) && (
                                                                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                        <FiPhone className="w-3 h-3" /> {getDeliveryPhone(o)}
                                                                    </div>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs text-slate-600">
                                                        {direct ? <NA /> : o.route || <NA />}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold text-slate-700">
                                                        ৳{fmt(getSubTotal(o))}
                                                    </td>
                                                    <td className={`px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold ${discount > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                        ৳{fmt(discount)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        {adjLines.length === 0 ? (
                                                            <Dash />
                                                        ) : (
                                                            <div className="space-y-0.5">
                                                                {adjLines.map((l, i) => (
                                                                    <div
                                                                        key={i}
                                                                        className={`text-[11px] font-bold ${l.value > 0 ? 'text-emerald-600' : 'text-rose-500'}`}
                                                                    >
                                                                        <span className="text-slate-500 font-semibold">{l.label}: </span>
                                                                        {adjText(l)}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-bold text-indigo-600">
                                                        ৳{fmt(getGrandTotal(o))}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <StatusPill status={status} />
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs font-medium text-slate-600">Admin</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <div className="px-1 py-1">
                                <Pager
                                    page={safePage}
                                    totalPages={totalPages}
                                    onChange={handlePageChange}
                                    from={filteredOrders.length ? start + 1 : 0}
                                    to={Math.min(start + itemsPerPage, filteredOrders.length)}
                                    total={filteredOrders.length}
                                />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default WholesalesRepo;