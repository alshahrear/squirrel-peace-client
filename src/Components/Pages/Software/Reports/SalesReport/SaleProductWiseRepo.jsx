import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBoxOpen } from 'react-icons/fa';
import { FiPhone, FiBriefcase } from 'react-icons/fi';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const round2 = (v) => Math.round(n(v) * 100) / 100;
const getStatus = (o) => (o.status === 'Delivered' ? 'Delivered' : 'New Order');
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

// total pcs ke Unit / Sub Unit / Pcs e bhangar helper
const splitQty = (total, perUnit, perSub, parentMode) => {
    if (perUnit > 0) {
        const u = Math.floor(total / perUnit);
        let rest = total - u * perUnit;
        let s = 0;
        if (parentMode && perSub > 0) {
            s = Math.floor(rest / perSub);
            rest = rest - s * perSub;
        }
        return [u, s, round2(rest)];
    }
    return [0, 0, total];
};

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    product: '',
    company: '',
    companyContact: '',
    customer: '',
    customerContact: '',
    sr: '',
    srId: '',
    deliveredBy: '',
    deliveredById: '',
    route: '',
    status: '',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

// "2 Bundle 1 Pcs"
const QtyText = ({ unit, subUnit, parentMode, u, s, p }) => (
    <>
        {u} {unit || 'Unit'} {parentMode && <>{s} {subUnit} </>}{p} Pcs
    </>
);

// Main (11 Pcs) / 2 Bundle 0 Pcs
const QtyLine = ({ label, color, t, small = false, ...q }) => (
    <div className={`leading-snug ${small ? 'text-[10.5px]' : 'text-xs'} ${color}`}>
        <div className="font-semibold">{label} ({t} Pcs)</div>
        <div className="font-normal">
            <QtyText {...q} />
        </div>
    </div>
);

const SaleProductWiseRepo = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [orders, setOrders] = useState([]);
    const [users, setUsers] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [directOnly, setDirectOnly] = useState(false);

    const [selectedIds, setSelectedIds] = useState([]);

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [res, uRes, cRes, coRes, pRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/user`),
                fetch(`${API}/customer`),
                fetch(`${API}/company`),
                fetch(`${API}/product`),
            ]);
            const data = await res.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const coData = await coRes.json().catch(() => []);
            const pData = await pRes.json().catch(() => []);
            setUsers(Array.isArray(uData) ? uData : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setCompanies(Array.isArray(coData) ? coData : []);
            setProducts(Array.isArray(pData) ? pData : []);
            setOrders(Array.isArray(data) ? [...data].reverse() : []);
        } catch (error) {
            console.error('Error fetching product wise sales data:', error);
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
        setDirectOnly(false);
        setCurrentPage(1);
    };
    const activeCount =
        Object.entries(filters).filter(
            ([k, v]) => v && !['companyContact', 'customerContact', 'srId', 'deliveredById'].includes(k)
        ).length + (directOnly ? 1 : 0);

    // ---------- Row build (proti product alada row) ----------
    const rows = useMemo(() => {
        const list = [];
        orders.forEach((o) => {
            (o.items || []).forEach((it, idx) => {
                const totalPcs = n(it.totalPcs ?? it.totalQty);
                const freeTotal = n(it.freeQty);
                const unitQty = n(it.unitQty);
                const subQty = n(it.subQty);
                const pcsQty = n(it.pcsQty);
                const perSub = n(it.pcsPerSub);
                const parentMode = it.parentMode === true;
                const perUnit = n(it.pcsPerUnit) > 0
                    ? n(it.pcsPerUnit)
                    : (unitQty > 0 ? (totalPcs - pcsQty - subQty * perSub) / unitQty : 0);

                const all = totalPcs + freeTotal;
                const [tu, ts, tp] = splitQty(all, perUnit, perSub, parentMode);

                const gross = unitQty * n(it.sellPriceUnit) + subQty * n(it.sellPriceSub) + pcsQty * n(it.sellPricePcs);
                let disc = n(
                    it.discountAmount ??
                    (it.discountType === 'percent' ? (gross * n(it.discount)) / 100 : it.discount)
                );
                const itemTotal = n(it.itemTotal ?? it.subtotal);
                if (!disc && itemTotal > 0 && gross > itemTotal) disc = gross - itemTotal;

                list.push({
                    rowId: `${o._id}-m-${idx}`,
                    order: o,
                    kind: 'main',
                    productName: it.productName,
                    company: it.company,
                    companyContact: it.companyContact || '',
                    unit: it.unit,
                    subUnit: it.subUnit,
                    parentMode,
                    main: [unitQty, subQty, pcsQty, totalPcs],
                    free: [n(it.freeUnitQty), n(it.freeSubQty), n(it.freePcsQty), freeTotal],
                    total: [tu, ts, tp, all],
                    totalQty: all,
                    sellPrice: n(it.sellPricePcs),
                    disc: round2(disc),
                    amount: round2(itemTotal),
                });
            });

            // Others Free product
            (o.freeItems || []).forEach((it, idx) => {
                const qty = n(it.totalQty);
                const unitQty = n(it.unitQty);
                const subQty = n(it.subQty);
                const pcsQty = n(it.pcsQty);
                const perSub = n(it.pcsPerSub);
                const parentMode = it.parentMode === true;
                const perUnit = n(it.pcsPerUnit) > 0
                    ? n(it.pcsPerUnit)
                    : (unitQty > 0 ? (qty - pcsQty - subQty * perSub) / unitQty : 0);
                const [tu, ts, tp] = splitQty(qty, perUnit, perSub, parentMode);

                list.push({
                    rowId: `${o._id}-f-${idx}`,
                    order: o,
                    kind: 'others',
                    productName: it.productName,
                    company: it.company,
                    companyContact: it.companyContact || '',
                    unit: it.unit,
                    subUnit: it.subUnit,
                    parentMode,
                    main: [0, 0, 0, 0],
                    free: [unitQty, subQty, pcsQty, qty],
                    total: [tu, ts, tp, qty],
                    totalQty: qty,
                    sellPrice: 0,
                    disc: 0,
                    amount: 0,
                });
            });
        });
        return list;
    }, [orders]);

    // ---------- Options ----------
    const customerItems = useMemo(
        () => customers.map((c) => ({ _id: c._id, name: c.businessName || c.name || '', phone: c.contactNumber || '' })),
        [customers]
    );
    const companyItems = useMemo(
        () => companies.map((c) => ({ _id: c._id, name: c.businessName || '', phone: c.contactNumber || '' })),
        [companies]
    );
    const getCustomerPhone = useCallback(
        (name) =>
            customerItems.find((c) => c.name.trim().toLowerCase() === (name || '').trim().toLowerCase())?.phone || '',
        [customerItems]
    );
    const getCompanyPhone = useCallback(
        (name) =>
            companyItems.find((c) => c.name.trim().toLowerCase() === (name || '').trim().toLowerCase())?.phone || '',
        [companyItems]
    );

    const productOpts = useMemo(() => {
        const s = filters.product.toLowerCase();
        return products
            .filter((p) => {
                if (!p.productName || p.isActive === false) return false;
                const ph = p.companyContact || getCompanyPhone(p.company);
                return has(p.productName, s) || has(p.company, s) || has(ph, s);
            })
            .slice(0, 50)
            .map((p) => {
                const ph = p.companyContact || getCompanyPhone(p.company);
                return {
                    key: p._id,
                    title: p.productName,
                    sub: `🏢 ${p.company || 'N/A'}${ph ? ` | 📞 ${ph}` : ''}`,
                    value: p,
                };
            });
    }, [products, filters.product, getCompanyPhone]);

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
    const routeOpts = useMemo(() => {
        const map = new Map();
        orders.forEach((o) => {
            if (o.route) map.set(o.route, (map.get(o.route) || 0) + 1);
        });
        return [...map.entries()]
            .filter(([r]) => has(r, filters.route))
            .map(([r, c]) => ({ key: r, title: r, sub: `🛣️ ${c} invoice${c > 1 ? 's' : ''}`, value: r }));
    }, [orders, filters.route]);

    const companyOptions = useMemo(() => {
        const q = filters.company.toLowerCase();
        return companyItems
            .filter((it) => it.name.toLowerCase().includes(q) || it.phone.toLowerCase().includes(q))
            .map((it) => ({ key: it._id, title: it.name, sub: it.phone ? `📞 ${it.phone}` : '', value: it.name, phone: it.phone }));
    }, [companyItems, filters.company]);

    const customerOptions = useMemo(() => {
        const q = filters.customer.toLowerCase();
        return customerItems
            .filter((it) => it.name.toLowerCase().includes(q) || it.phone.toLowerCase().includes(q))
            .slice(0, 50)
            .map((it) => ({ key: it._id, title: it.name, sub: it.phone ? `📞 ${it.phone}` : '', value: it.name, phone: it.phone }));
    }, [customerItems, filters.customer]);

    // ---------- Filtering ----------
    const filteredRows = useMemo(
        () =>
            rows.filter((r) => {
                const o = r.order;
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
                if (filters.product && !has(r.productName, filters.product)) return false;
                if (filters.company && !has(r.company, filters.company)) return false;
                if (filters.companyContact) {
                    const phone = (r.companyContact || getCompanyPhone(r.company));
                    if (phone && phone !== filters.companyContact) return false;
                }
                if (filters.customer && !has(o.customer, filters.customer)) return false;
                if (filters.customerContact) {
                    const phone = (o.phone || getCustomerPhone(o.customer));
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
        [rows, filters, directOnly, getCompanyPhone, getCustomerPhone]
    );

    // ---------- Pagination ----------
    const totalPages = Math.ceil(filteredRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filteredRows.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.rowId));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.rowId);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    // ---------- Summary ----------
    const selectedRows = filteredRows.filter((r) => selectedIds.includes(r.rowId));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRows;

    const summaryMain = summaryRows.reduce((s, r) => s + r.main[3], 0);
    const summaryFree = summaryRows.reduce((s, r) => s + r.free[3], 0);
    const summaryQty = summaryRows.reduce((s, r) => s + r.totalQty, 0);
    const summaryDiscount = summaryRows.reduce((s, r) => s + r.disc, 0);
    const summaryTotal = summaryRows.reduce((s, r) => s + r.amount, 0);

    const handleInvoiceClick = (id) => navigate(`/sales-details/${id}`, { state: { fromReport: true } });

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1700px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaBoxOpen size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Product Wise Sales Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Order / Delivery এর সময়ের হিসাব অনুযায়ী প্রতিটি invoice এর product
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
                            <label className={labelCls}>Product</label>
                            <ComboBox
                                value={filters.product}
                                placeholder="Search product..."
                                options={productOpts}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, product: v, company: '', companyContact: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({
                                        ...prev,
                                        product: o.value.productName?.trim() || '',
                                        company: o.value.company?.trim() || '',
                                        companyContact: o.value.companyContact || getCompanyPhone(o.value.company),
                                    }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, product: '', company: '', companyContact: '' }));
                                    setCurrentPage(1);
                                }}
                                emptyText="No product found"
                            />
                        </div>
                        <div className="col-span-2 lg:col-span-1">
                            <label className={labelCls}>Company</label>
                            <ComboBox
                                value={filters.company}
                                placeholder="Search company..."
                                options={companyOptions}
                                emptyText="No company found"
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, company: v, companyContact: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, company: o.value, companyContact: o.phone || '' }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, company: '', companyContact: '' }));
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div className="col-span-2 lg:col-span-1">
                            <label className={labelCls}>Customer</label>
                            <ComboBox
                                value={filters.customer}
                                placeholder="Search customer..."
                                options={customerOptions}
                                emptyText="No customer found"
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, customer: v, customerContact: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, customer: o.value, customerContact: o.phone || '' }));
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
                            <label className={labelCls}>Delivered By</label>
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
                        <div>
                            <label className={labelCls}>Route</label>
                            <ComboBox
                                value={filters.route}
                                placeholder="Search route..."
                                options={routeOpts}
                                onType={(v) => setFilter('route', v)}
                                onPick={(o) => setFilter('route', o.value)}
                                onClear={() => setFilter('route', '')}
                                emptyText="No route found"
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
                            <span className="sm:hidden">Products</span>
                            <span className="hidden sm:inline">Product Sales Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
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
                            <span className={`${chip} bg-orange-50 text-orange-700`}>
                                <span className="sm:hidden">Main: </span>
                                <span className="hidden sm:inline">Main Qty: </span>
                                {fmt(summaryMain)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Free: </span>
                                <span className="hidden sm:inline">Free Qty: </span>
                                {fmt(summaryFree)}
                            </span>
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Total Qty: </span>
                                {fmt(summaryQty)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Disc: </span>
                                <span className="hidden sm:inline">Total Discount: </span>
                                ৳{fmt(summaryDiscount)}
                            </span>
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
                    ) : filteredRows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No products found!</div>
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
                                {current.map((r) => {
                                    const o = r.order;
                                    const checked = selectedIds.includes(r.rowId);
                                    const showMain = r.kind === 'main';
                                    const showFree = r.free[3] > 0 || r.kind === 'others';
                                    const qtyProps = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
                                    const cPhone = (r.companyContact || getCompanyPhone(r.company));
                                    const custPhone = (o.phone || getCustomerPhone(o.customer));
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-pink-200 bg-pink-50/50' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${getStatus(o) === 'Delivered' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                            <div className="flex items-start gap-1.5">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(r.rowId)}
                                                    aria-label="Select row"
                                                    className="w-3.5 h-3.5 mt-0.5 accent-pink-500 cursor-pointer shrink-0"
                                                />
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">{r.productName}</p>
                                                        {r.kind === 'others' && (
                                                            <span className="shrink-0 px-1.5 py-px rounded bg-amber-100 text-amber-700 text-[9px] font-bold leading-tight">Others Free</span>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleInvoiceClick(o._id)}
                                                            className="shrink-0 bg-indigo-50 text-indigo-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer"
                                                        >
                                                            {o.invoiceNo || o.orderNo}
                                                        </button>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                        <FiBriefcase className="w-3 h-3 text-slate-400 shrink-0" />
                                                        <span className="truncate">{r.company || 'N/A'}</span>
                                                        {cPhone && (
                                                            <>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <FiPhone className="w-3 h-3 text-slate-400 shrink-0" />
                                                                <span className="shrink-0">{cPhone}</span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <p className="text-[10.5px] text-slate-600 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                        <span className="uppercase text-slate-400 font-bold text-[9px] shrink-0">Cust:</span>
                                                        <span className="truncate font-medium">{o.customer || 'N/A'}</span>
                                                        {custPhone && (
                                                            <>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <span className="shrink-0 text-slate-400">📞 {custPhone}</span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <div className="mt-0.5 space-y-1">
                                                        {showMain && (
                                                            <QtyLine label="Main" color="text-orange-600" t={r.main[3]} small {...qtyProps} u={r.main[0]} s={r.main[1]} p={r.main[2]} />
                                                        )}
                                                        {showFree && (
                                                            <QtyLine label="Free" color="text-emerald-600" t={r.free[3]} small {...qtyProps} u={r.free[0]} s={r.free[1]} p={r.free[2]} />
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="shrink-0 flex flex-col gap-0.5 items-end">
                                                    <div className="text-right text-[11px] leading-snug text-slate-600 whitespace-nowrap tabular-nums">
                                                        <p>Sell Price: ৳{fmt(r.sellPrice)}</p>
                                                        <p className="text-rose-600">Discount: ৳{fmt(r.disc)}</p>
                                                        <p className="text-indigo-700">Total: ৳{fmt(r.amount)}</p>
                                                    </div>
                                                    <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap text-right">
                                                        <span className="uppercase text-slate-400 font-bold">Order: </span>
                                                        {o.orderDate || 'N/A'}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap text-right">
                                                        <span className="uppercase text-slate-400 font-bold">Delivered: </span>
                                                        {o.deliveryDate || <span className="text-slate-300">N/A</span>}
                                                    </p>
                                                    <div className="mt-0.5 text-right">
                                                        <QtyLine label="Total" color="text-indigo-600" t={r.total[3]} small {...qtyProps} u={r.total[0]} s={r.total[1]} p={r.total[2]} />
                                                    </div>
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
                                            <th className="px-3 py-3">Product</th>
                                            <th className="px-3 py-3">Company</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Qty</th>
                                            <th className="px-3 py-3">Total Qty</th>
                                            <th className="px-3 py-3 text-right">Sell Price (PCS)</th>
                                            <th className="px-3 py-3 text-right">Discount</th>
                                            <th className="px-3 py-3 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r) => {
                                            const o = r.order;
                                            const checked = selectedIds.includes(r.rowId);
                                            const showMain = r.kind === 'main';
                                            const qtyProps = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
                                            const cPhone = (r.companyContact || getCompanyPhone(r.company));
                                            const custPhone = (o.phone || getCustomerPhone(o.customer));
                                            return (
                                                <tr key={r.rowId} className={checked ? 'bg-pink-50/60' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 align-top">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.rowId)}
                                                            aria-label="Select row"
                                                            className="w-3.5 h-3.5 accent-pink-500 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs text-slate-600">
                                                        <div className="font-medium">Order: {o.orderDate || 'N/A'}</div>
                                                        <div className="mt-0.5">
                                                            {o.deliveryDate ? `Delivered: ${o.deliveryDate}` : <span className="text-slate-400">Delivered: N/A</span>}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <div className="font-bold text-slate-800">{r.productName}</div>
                                                        {r.kind === 'others' && (
                                                            <span className="inline-block mt-0.5 mr-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-bold">Others Free</span>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleInvoiceClick(o._id)}
                                                            className="font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer"
                                                        >
                                                            {o.invoiceNo || o.orderNo}
                                                        </button>
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <p className="text-xs font-semibold text-slate-700">{r.company || 'N/A'}</p>
                                                        {cPhone && (
                                                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {cPhone}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <p className="text-xs font-semibold text-slate-700">{o.customer || 'N/A'}</p>
                                                        {custPhone && (
                                                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {custPhone}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <div className="space-y-1">
                                                            {showMain && (
                                                                <QtyLine label="Main" color="text-orange-600" t={r.main[3]} {...qtyProps} u={r.main[0]} s={r.main[1]} p={r.main[2]} />
                                                            )}
                                                            <QtyLine label="Free" color="text-emerald-600" t={r.free[3]} {...qtyProps} u={r.free[0]} s={r.free[1]} p={r.free[2]} />
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <QtyLine label="Total" color="text-indigo-600" t={r.total[3]} {...qtyProps} u={r.total[0]} s={r.total[1]} p={r.total[2]} />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold text-slate-600">
                                                        ৳{r.sellPrice.toFixed(2)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold text-rose-600">
                                                        ৳{r.disc.toFixed(2)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap font-bold text-indigo-700">
                                                        ৳{r.amount.toFixed(2)}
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

export default SaleProductWiseRepo;