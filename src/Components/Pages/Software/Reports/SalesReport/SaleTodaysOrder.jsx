import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaShoppingCart } from 'react-icons/fa';
import { inputCls, labelCls, Pager, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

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

const isToday = (dateStr) => {
    const d = parseToLocalDate(dateStr);
    if (!d) return false;
    const t = new Date();
    return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
};

const EMPTY_FILTERS = {
    invoiceNo: '',
    customer: '',
    customerContact: '',
    sr: '',
    srId: '',
    deliveredBy: '',
    deliveredById: '',
    address: '',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const getTotal = (o) => n(o.payableAmount ?? o.grandTotal);

const SaleTodaysOrder = () => {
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

    const load = useCallback(async (manual = false) => {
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
            setOrders(Array.isArray(oData) ? [...oData].reverse() : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setUsers(Array.isArray(uData) ? uData : []);
        } catch (error) {
            console.error('Error fetching todays order data:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load, location.pathname]);

    // ---------- Filters ----------
    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setCurrentPage(1);
    };
    const activeCount = Object.entries(filters).filter(
        ([k, v]) => v && !['customerContact', 'srId', 'deliveredById'].includes(k)
    ).length;

    const getPhoneByName = useCallback(
        (name) =>
            customers.find(
                (c) => (c.businessName || c.name || '').trim().toLowerCase() === (name || '').trim().toLowerCase()
            )?.contactNumber || '',
        [customers]
    );

    const srOptions = useMemo(
        () =>
            users
                .filter((u) => u.role === 'SR' && has(u.name, filters.sr))
                .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', value: u })),
        [users, filters.sr]
    );
    const deliveryOptions = useMemo(
        () =>
            users
                .filter((u) => u.role === 'Delivery Man' && has(u.name, filters.deliveredBy))
                .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', value: u })),
        [users, filters.deliveredBy]
    );

    const getUserPhone = (id, name, role, direct) =>
        direct ||
        users.find((u) => id && String(u._id) === String(id))?.phone ||
        users.find((u) => u.role === role && (u.name || '').trim().toLowerCase() === (name || '').trim().toLowerCase())
            ?.phone ||
        '';
    const getSrPhone = (o) => getUserPhone(o.srId, o.sr, 'SR', o.srPhone);
    const getDeliveryPhone = (o) => getUserPhone(o.deliveredById, o.deliveredBy, 'Delivery Man', o.deliveredByPhone);

    const customerOptions = useMemo(() => {
        const q = filters.customer.toLowerCase();
        return customers
            .filter(
                (c) =>
                    (c.businessName || c.name || '').toLowerCase().includes(q) ||
                    (c.contactNumber || '').toLowerCase().includes(q)
            )
            .slice(0, 50)
            .map((c) => ({
                key: c._id,
                title: c.businessName || c.name,
                sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                value: c,
            }));
    }, [customers, filters.customer]);

    // Shudhu ajker date er New Order (direct sales na, delivered na)
    const todaysOrders = useMemo(
        () => orders.filter((o) => !o.directSales && o.status !== 'Delivered' && isToday(o.orderDate)),
        [orders]
    );

    const filteredOrders = useMemo(
        () =>
            todaysOrders.filter((o) => {
                if (filters.invoiceNo && !has(o.invoiceNo || o.orderNo, filters.invoiceNo)) return false;
                if (filters.customer && !has(o.customer, filters.customer)) return false;
                if (filters.customerContact) {
                    const phone = (o.phone || (o.phone || getPhoneByName(o.customer)));
                    if (phone && phone !== filters.customerContact) return false;
                }
                if (filters.srId) {
                    if (String(o.srId) !== String(filters.srId)) return false;
                } else if (filters.sr && !has(o.sr, filters.sr)) return false;
                if (filters.deliveredById) {
                    if (String(o.deliveredById) !== String(filters.deliveredById)) return false;
                } else if (filters.deliveredBy && !has(o.deliveredBy, filters.deliveredBy)) return false;
                if (filters.address && !has(o.shippingAddress || o.address, filters.address)) return false;
                return true;
            }),
        [todaysOrders, filters, getPhoneByName]
    );

    // ---------- Pagination ----------
    const totalPages = Math.ceil(filteredOrders.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filteredOrders.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    const summaryTotal = filteredOrders.reduce((s, o) => s + getTotal(o), 0);

    const handleInvoiceClick = (id) => navigate(`/sales-details/${id}`, { state: { fromReport: true } });

    const todayLabel = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });

    const NA = <span className="text-slate-300 font-semibold">N/A</span>;

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1700px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaShoppingCart size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Todays Sale</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                আজকের ({todayLabel}) সব New Order — যেগুলো এখনো Delivered হয়নি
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

                    <div className={`${showFilters ? 'grid' : 'hidden'} lg:grid grid-cols-2 lg:grid-cols-5 gap-x-2.5 gap-y-3 sm:gap-3 mt-3`}>
                        <div>
                            <label className={labelCls}>Invoice</label>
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
                            <label className={labelCls}>Customer</label>
                            <ComboBox
                                value={filters.customer}
                                placeholder="Search or select customer..."
                                options={customerOptions}
                                emptyText="No customer found"
                                onType={(v) => setFilters((prev) => ({ ...prev, customer: v, customerContact: '' })) || setCurrentPage(1)}
                                onPick={(o) => {
                                    setFilters((prev) => ({
                                        ...prev,
                                        customer: o.value.businessName || o.value.name,
                                        customerContact: o.value.contactNumber || '',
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
                            <label className={labelCls}>SR</label>
                            <ComboBox
                                value={filters.sr}
                                placeholder="Search SR..."
                                options={srOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, sr: v, srId: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, sr: o.value.name, srId: o.value._id }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, sr: '', srId: '' }));
                                    setCurrentPage(1);
                                }}
                                emptyText="No SR found"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Delivery Man</label>
                            <ComboBox
                                value={filters.deliveredBy}
                                placeholder="Search delivery man..."
                                options={deliveryOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: v, deliveredById: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: o.value.name, deliveredById: o.value._id }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: '', deliveredById: '' }));
                                    setCurrentPage(1);
                                }}
                                emptyText="No delivery man found"
                            />
                        </div>
                        <div className="col-span-2 lg:col-span-1">
                            <label className={labelCls}>Delivery Address</label>
                            <input
                                type="text"
                                name="address"
                                placeholder="Search address..."
                                value={filters.address}
                                onChange={handleFilterChange}
                                className={inputCls}
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">New Orders</span>
                            <span className="hidden sm:inline">Todays New Orders</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredOrders.length} of {todaysOrders.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>Today: {todayLabel}</span>
                            <span className={`${chip} bg-slate-100 text-slate-700`}>Orders: {filteredOrders.length}</span>
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Total: </span>
                                <span className="hidden sm:inline">Total Amount: </span>
                                ৳{fmt(summaryTotal)}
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
                        <div className="text-center py-16 text-slate-400 text-sm">আজকের কোনো new order নেই!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden space-y-1.5">
                                {current.map((o, i) => {
                                    const total = getTotal(o);
                                    const phone = (o.phone || (o.phone || getPhoneByName(o.customer)));
                                    const addr = o.shippingAddress || o.address;
                                    return (
                                        <div
                                            key={o._id || i}
                                            className="relative rounded-xl border border-slate-200 bg-white pl-3 pr-2 py-2 shadow-sm"
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-amber-500" />
                                            <div className="flex items-start gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">
                                                            {o.customer || 'N/A'}
                                                        </p>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleInvoiceClick(o._id)}
                                                            className="shrink-0 bg-indigo-50 text-indigo-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer"
                                                        >
                                                            {o.invoiceNo || o.orderNo}
                                                        </button>
                                                    </div>
                                                    <p className="text-[10px] text-slate-500 leading-tight mt-0.5 flex items-center gap-1.5 whitespace-nowrap min-w-0">
                                                        <span className="shrink-0">
                                                            <span className="uppercase text-slate-400 font-bold">Order: </span>
                                                            {o.orderDate || 'N/A'}
                                                        </span>
                                                        {phone && (
                                                            <>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <span className="text-slate-400 truncate">📞 {phone}</span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5 truncate">
                                                        {addr || 'N/A'}
                                                        {o.route && <span className="text-slate-400"> ({o.route})</span>}
                                                    </p>
                                                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5 flex items-start gap-1.5 min-w-0">
                                                        <div className="min-w-0 max-w-[48%] shrink-0">
                                                            <p className="truncate">
                                                                <span className="uppercase text-slate-400 font-bold">SR: </span>
                                                                {o.sr || NA}
                                                            </p>
                                                            {o.sr && getSrPhone(o) && (
                                                                <p className="text-slate-400 truncate">📞 {getSrPhone(o)}</p>
                                                            )}
                                                        </div>
                                                        <span className="text-slate-300 shrink-0">|</span>
                                                        <div className="min-w-0">
                                                            <p className="truncate">
                                                                <span className="uppercase text-slate-400 font-bold">Delivery: </span>
                                                                {o.deliveredBy || NA}
                                                            </p>
                                                            {o.deliveredBy && getDeliveryPhone(o) && (
                                                                <p className="text-slate-400 truncate">📞 {getDeliveryPhone(o)}</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="shrink-0 text-right leading-tight whitespace-nowrap">
                                                    <p className="text-[8.5px] font-bold text-slate-400 uppercase">Total</p>
                                                    <p className="text-[13px] font-extrabold text-indigo-700 mt-0.5 tabular-nums">
                                                        ৳{fmt(Math.abs(total))}
                                                    </p>
                                                    {total < 0 && <p className="text-[9.5px] font-bold text-rose-600">Payable</p>}
                                                    <span className="inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700">
                                                        New Order
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1000px] text-left text-sm">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Delivery Address</th>
                                            <th className="px-3 py-3">SR</th>
                                            <th className="px-3 py-3">Delivery Man</th>
                                            <th className="px-3 py-3 text-right">Total Amount</th>
                                            <th className="px-3 py-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((o, i) => {
                                            const total = getTotal(o);
                                            const phone = (o.phone || (o.phone || getPhoneByName(o.customer)));
                                            return (
                                                <tr key={o._id || i} className="hover:bg-slate-50">
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600 font-medium">
                                                        Order: {o.orderDate || 'N/A'}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-bold text-slate-800">{o.customer || 'N/A'}</div>
                                                        {phone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleInvoiceClick(o._id)}
                                                            className="font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer"
                                                        >
                                                            {o.invoiceNo || o.orderNo}
                                                        </button>
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-600 max-w-[220px]">
                                                        <div className="truncate text-xs">{o.shippingAddress || o.address || 'N/A'}</div>
                                                        {o.route && <div className="text-[11px] text-slate-400 mt-0.5">({o.route})</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                        {o.sr || NA}
                                                        {o.sr && getSrPhone(o) && (
                                                            <div className="text-[11px] text-slate-400 mt-0.5">📞 {getSrPhone(o)}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                        {o.deliveredBy || NA}
                                                        {o.deliveredBy && getDeliveryPhone(o) && (
                                                            <div className="text-[11px] text-slate-400 mt-0.5">📞 {getDeliveryPhone(o)}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-right font-bold text-indigo-700">
                                                        ৳{fmt(Math.abs(total))}
                                                        {total < 0 && <div className="text-[10px] font-bold text-rose-600">Payable</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700">
                                                            New Order
                                                        </span>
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

export default SaleTodaysOrder;