import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaUsers, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import InvoicePrintButton, { mergeOrders } from '../Print/InvoicePrintButton';
import { FiPhone } from 'react-icons/fi';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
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

const getReturnAmt = (o) => n(o.returnAdjustmentAmount);
const getDamageAmt = (o) => n(o.damageAdjustmentAmount);

// Grand Total = Payable Amount (na thakle Subtotal - Discount ± Adjustment - Return - Damage)
const getGrandTotal = (o) => {
    if (o.payableAmount !== undefined && o.payableAmount !== null && o.payableAmount !== '') {
        return Math.max(n(o.payableAmount), 0);
    }
    return Math.max(
        r2(getSubTotal(o) - getDiscount(o) + getAdjustment(o) - getReturnAmt(o) - getDamageAmt(o)),
        0
    );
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

const dateKeyOf = (d) =>
    d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : 'nodate';

const fmtDate = (d) =>
    d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A';

const getCustomerName = (c) => c.businessName || c.name || '';

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['date', 'customer', 'route', 'subtotal', 'discount', 'adjustment', 'return', 'damage', 'total'];
const DEFAULT_PRINT_COLS = {
    date: true,
    customer: true,
    route: true,
    subtotal: true,
    discount: true,
    adjustment: true,
    return: true,
    damage: true,
    total: true,
};

// column name er niche ekta soto dag: dag thakle print e ashbe, click korle on/off
const PrintTh = ({ on, onToggle, label, align = '', extra }) => (
    <th className={`px-3 py-3 ${align}`}>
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

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    customer: '',
    customerContact: '',
    createdByRole: '',
    createdByUser: '',
    createdByUserId: '',
    deliveredBy: '',
    deliveredById: '',
    route: '',
    status: '',
};

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'New Order', label: 'New Order' },
    { value: 'Delivered', label: 'Delivered' },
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

const Dash = () => <span className="text-slate-300">—</span>;

const DirectBadge = ({ count }) => (
    <span className="inline-block px-1.5 py-0.5 rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 text-white font-bold text-[9px] leading-none whitespace-nowrap">
        ⚡ Direct Sales{count > 1 ? ` (${count})` : ''}
    </span>
);

const AdjCell = ({ value }) =>
    Math.abs(value) < 0.005 ? (
        <Dash />
    ) : (
        <span className={`font-bold ${value > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
            {value > 0 ? '+' : '-'}৳{fmt(Math.abs(value))}
        </span>
    );

const MinusCell = ({ value, cls }) =>
    value <= 0 ? <Dash /> : <span className={`font-bold ${cls}`}>-৳{fmt(value)}</span>;

const SaleCustomerWiseInvoiceRepo = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [directOnly, setDirectOnly] = useState(false);

    const [selectedIds, setSelectedIds] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [oRes, cRes, uRes, rRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/customer`),
                fetch(`${API}/user`),
                fetch(`${API}/route`),
            ]);
            const oData = await oRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            const rData = await rRes.json().catch(() => []);
            setOrders(Array.isArray(oData) ? oData : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setUsers(Array.isArray(uData) ? uData : []);
            setRoutes(Array.isArray(rData) ? rData : []);
            fetch(`${API}/userRole`)
                .then((r) => r.json())
                .then((d) => setRoles(Array.isArray(d) ? d : []))
                .catch(() => { });
        } catch (error) {
            console.error('Error fetching customer wise invoice data:', error);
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
            ([k, v]) => v && !['customerContact', 'createdByUserId', 'deliveredById'].includes(k)
        ).length + (directOnly ? 1 : 0);

    const getPhoneByName = useCallback(
        (name) =>
            customers.find((c) => getCustomerName(c).trim().toLowerCase() === (name || '').trim().toLowerCase())
                ?.contactNumber || '',
        [customers]
    );

    // ---------- Options (database থেকে: সব customer / SR / delivery man / route) ----------
    const customerOptions = useMemo(
        () =>
            customers
                .map((c) => ({
                    key: `c-${c._id}`,
                    title: getCustomerName(c).trim(),
                    sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                    value: { name: getCustomerName(c).trim(), phone: c.contactNumber || '' },
                }))
                .filter((o) => o.title),
        [customers]
    );

    const invoiceOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        orders.forEach((o) => {
            const v = String(o.invoiceNo || o.orderNo || '').trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({ key: `inv-${v}`, title: v, sub: o.customer || '', value: v });
        });
        return out;
    }, [orders]);

    const roleUsers = (role) =>
        users
            .filter((u) => String(u.role || '').trim().toLowerCase() === role)
            .map((u) => ({
                key: `u-${u._id}`,
                title: (u.name || '').trim(),
                sub: u.phone ? `📞 ${u.phone}` : '',
                value: { name: (u.name || '').trim(), id: String(u._id) },
            }))
            .filter((o) => o.title);

    const createdByRoleOptions = (() => {
        const out = [
            { value: '', label: 'All' },
            { value: 'Super Admin', label: 'Super Admin' },
        ];
        const seen = new Set(['superadmin']);
        roles.forEach((r) => {
            const name = String(r.role || '').trim();
            if (!name || seen.has(roleKey(name))) return;
            seen.add(roleKey(name));
            out.push({ value: name, label: name });
        });
        return out;
    })();

    const showCreatedUser = !!filters.createdByRole && roleKey(filters.createdByRole) !== 'superadmin';

    const createdUserList = showCreatedUser
        ? users
            .filter((u) => roleKey(u.role) === roleKey(filters.createdByRole))
            .map((u) => ({
                key: `cu-${u._id}`,
                title: (u.name || '').trim(),
                sub: u.phone ? `📞 ${u.phone}` : '',
                value: { name: (u.name || '').trim(), id: String(u._id) },
            }))
            .filter((o) => o.title)
        : [];
    const deliveryOptions = useMemo(() => roleUsers('delivery man'), [users]); // eslint-disable-line react-hooks/exhaustive-deps

    const routeOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        routes.forEach((r) => {
            if (r.isActive === false || r.status === 'Inactive') return;
            const name = String(r.routeName || r.name || '').trim();
            if (!name || seen.has(name.toLowerCase())) return;
            seen.add(name.toLowerCase());
            out.push({ key: `rt-${r._id || name}`, title: name, sub: '', value: name });
        });
        return out;
    }, [routes]);

    // ---------- Invoice level filter ----------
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
                    const phone = (o.phone || (o.phone || getPhoneByName(o.customer)));
                    if (phone && phone !== filters.customerContact) return false;
                }
                if (filters.createdByRole) {
                    if (roleKey(o.createdByRole) !== roleKey(filters.createdByRole)) return false;
                    if (roleKey(filters.createdByRole) !== 'superadmin') {
                        if (filters.createdByUserId) {
                            if (String(o.createdById) !== String(filters.createdByUserId)) return false;
                        } else if (filters.createdByUser && !has(o.createdBy, filters.createdByUser)) {
                            return false;
                        }
                    }
                }
                if (filters.deliveredById) {
                    if (String(o.deliveredById) !== String(filters.deliveredById)) return false;
                } else if (filters.deliveredBy && !has(o.deliveredBy, filters.deliveredBy)) return false;
                if (filters.route && !has(o.route, filters.route)) return false;
                if (filters.status && getStatus(o) !== filters.status) return false;
                return true;
            }),
        [orders, filters, directOnly, getPhoneByName]
    );

    // ---------- Same date + same customer = ek row ----------
    const rows = useMemo(() => {
        const groupMap = new Map();
        filteredOrders.forEach((o) => {
            const d = parseToLocalDate(o.orderDate);
            const key = `${dateKeyOf(d)}|${o.customerId || o.customer || 'unknown'}`;
            if (!groupMap.has(key)) {
                groupMap.set(key, {
                    key,
                    date: d,
                    customer: o.customer || 'N/A',
                    phone: o.phone || '',
                    routes: [],
                    directCount: 0,
                    invoiceCount: 0,
                    orderIds: [],
                    subTotal: 0,
                    discount: 0,
                    adjustment: 0,
                    returnAmt: 0,
                    damageAmt: 0,
                    grand: 0,
                });
            }
            const g = groupMap.get(key);
            g.invoiceCount += 1;
            g.orderIds.push(o._id);
            if (o.directSales === true) g.directCount += 1;
            else if (o.route && !g.routes.includes(o.route)) g.routes.push(o.route);
            g.subTotal += getSubTotal(o);
            g.discount += getDiscount(o);
            g.adjustment += getAdjustment(o);
            g.returnAmt += getReturnAmt(o);
            g.damageAmt += getDamageAmt(o);
            g.grand += getGrandTotal(o);
        });

        return Array.from(groupMap.values()).sort((a, b) => {
            const ta = a.date ? a.date.getTime() : 0;
            const tb = b.date ? b.date.getTime() : 0;
            if (tb !== ta) return tb - ta;
            return a.customer.localeCompare(b.customer);
        });
    }, [filteredOrders]);

    // ---------- Pagination ----------
    const sortedRows = useMemo(() => (reversed ? [...rows].reverse() : rows), [rows, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.key));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.key);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (key) =>
        setSelectedIds((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]));

    // ---------- Summary ----------
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : rows;
    const printRows = (isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current).map((r) => ({
        ...r,
        printDate: fmtDate(r.date),
        printRoute: [...r.routes, r.directCount > 0 ? 'Direct Sales' : ''].filter(Boolean).join(', '),
    }));

    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;

    const sum = (field) => summaryRows.reduce((s, r) => s + r[field], 0);
    const summaryInvoices = sum('invoiceCount');
    const summarySubTotal = sum('subTotal');
    const summaryDiscount = sum('discount');
    const summaryAdjustment = sum('adjustment');
    const summaryReturn = sum('returnAmt');
    const summaryDamage = sum('damageAmt');
    const summaryGrand = sum('grand');

    const openDetails = (r) => navigate('/sale-customer-sum-details', { state: { ids: r.orderIds } });

    const customerBtn = (r, cls) => (
        <button type="button" onClick={() => openDetails(r)} title="View Details" className={cls}>
            {r.customer}
        </button>
    );

    const adjChipCls =
        Math.abs(summaryAdjustment) < 0.005
            ? 'bg-slate-100 text-slate-500'
            : summaryAdjustment > 0
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-rose-50 text-rose-700';

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaUsers size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Customer Wise Invoice Summary</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                একই তারিখে একই customer এর সব invoice মিলিয়ে একটি row
                            </p>
                        </div>
                    </div>
                    <div className="ml-auto shrink-0 flex items-center gap-1.5 sm:gap-2">
                        <InvoicePrintButton
                            disabled={loading || !printRows.length}
                            getInvoices={() =>
                                printRows.map((r) => mergeOrders(orders.filter((o) => r.orderIds.includes(o._id))))
                            }
                        />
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
                            <WhatsAppButton page="saleCustomerWiseInvoiceReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="saleCustomerWiseInvoiceReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                                        setFilters((prev) => ({ ...prev, customer: o.value.name, customerContact: o.value.phone || '' }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, customer: '', customerContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            <div>
                                <div className="flex items-center justify-between">
                                    <span className={labelCls}>Invoice / Order No</span>
                                    <label className="flex items-center gap-1 text-[11px] font-semibold text-teal-700 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={directOnly}
                                            onChange={(e) => {
                                                setDirectOnly(e.target.checked);
                                                setCurrentPage(1);
                                            }}
                                            className="w-3.5 h-3.5 accent-teal-600 cursor-pointer"
                                        />
                                        Direct
                                    </label>
                                </div>
                                <ComboBox
                                    value={filters.invoiceNo}
                                    placeholder="Search or select invoice..."
                                    options={matchOpts(invoiceOptions, filters.invoiceNo)}
                                    emptyText="No invoice found"
                                    onType={(v) => setFilter('invoiceNo', v)}
                                    onPick={(o) => setFilter('invoiceNo', o.value)}
                                    onClear={() => setFilter('invoiceNo', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Created By</span>
                                <SelectBox
                                    value={filters.createdByRole}
                                    options={createdByRoleOptions}
                                    onChange={(v) => {
                                        setFilters((prev) => ({ ...prev, createdByRole: v, createdByUser: '', createdByUserId: '' }));
                                        setCurrentPage(1);
                                    }}
                                    placeholder="All"
                                />
                            </div>
                            {showCreatedUser && (
                                <div>
                                    <span className={labelCls}>{filters.createdByRole} Name</span>
                                    <ComboBox
                                        value={filters.createdByUser}
                                        placeholder={`Search or select ${filters.createdByRole}...`}
                                        options={matchOpts(createdUserList, filters.createdByUser)}
                                        emptyText={`No ${filters.createdByRole} found`}
                                        onType={(v) => {
                                            setFilters((prev) => ({ ...prev, createdByUser: v, createdByUserId: '' }));
                                            setCurrentPage(1);
                                        }}
                                        onPick={(o) => {
                                            setFilters((prev) => ({ ...prev, createdByUser: o.value.name, createdByUserId: o.value.id }));
                                            setCurrentPage(1);
                                        }}
                                        onClear={() => {
                                            setFilters((prev) => ({ ...prev, createdByUser: '', createdByUserId: '' }));
                                            setCurrentPage(1);
                                        }}
                                    />
                                </div>
                            )}
                            <div>
                                <span className={labelCls}>Delivered By</span>
                                <ComboBox
                                    value={filters.deliveredBy}
                                    placeholder="Search or select delivery man..."
                                    options={matchOpts(deliveryOptions, filters.deliveredBy)}
                                    emptyText="No delivery man found"
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, deliveredBy: v, deliveredById: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({ ...prev, deliveredBy: o.value.name, deliveredById: o.value.id }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, deliveredBy: '', deliveredById: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Route</span>
                                <ComboBox
                                    value={filters.route}
                                    placeholder="Search or select route..."
                                    options={matchOpts(routeOptions, filters.route)}
                                    emptyText="No route found"
                                    onType={(v) => setFilter('route', v)}
                                    onPick={(o) => setFilter('route', o.value)}
                                    onClear={() => setFilter('route', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Status</span>
                                <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setFilter('status', v)} placeholder="All" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Summary</span>
                            <span className="hidden sm:inline">Customer Summary</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {rows.length} rows · {filteredOrders.length} invoices
                        </span>
                        <div className={`${isSelectionMode ? '' : 'ml-auto'} lg:order-last flex items-center gap-1 sm:gap-2`}>
                            <button
                                type="button"
                                onClick={() => {
                                    setReversed((v) => !v);
                                    setCurrentPage(1);
                                }}
                                title={reversed ? 'Showing oldest first' : 'Showing newest first'}
                                aria-label="Reverse order"
                                className={`h-8 px-2.5 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${reversed ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                            >
                                {reversed ? <FaSortAmountUp size={12} /> : <FaSortAmountDown size={12} />}
                                <span className="hidden sm:inline">{reversed ? 'Oldest' : 'Newest'}</span>
                            </button>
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
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-slate-100 text-slate-700`}>
                                <span className="sm:hidden">Inv: </span>
                                <span className="hidden sm:inline">Invoices: </span>
                                {summaryInvoices}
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
                            <span className={`${chip} ${adjChipCls}`}>
                                <span className="sm:hidden">Adj: </span>
                                <span className="hidden sm:inline">Adjustment: </span>
                                {Math.abs(summaryAdjustment) < 0.005
                                    ? 'N/A'
                                    : `${summaryAdjustment > 0 ? '+' : '-'}৳${fmt(Math.abs(summaryAdjustment))}`}
                            </span>
                            <span className={`${chip} bg-violet-50 text-violet-700`}>
                                <span className="sm:hidden">Ret: </span>
                                <span className="hidden sm:inline">Return: </span>
                                ৳{fmt(summaryReturn)}
                            </span>
                            <span className={`${chip} bg-red-50 text-red-700`}>
                                <span className="sm:hidden">Dmg: </span>
                                <span className="hidden sm:inline">Damage: </span>
                                ৳{fmt(summaryDamage)}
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
                    ) : rows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No data found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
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
                                    const checked = selectedIds.includes(r.key);
                                    const phone = (r.phone || (r.phone || getPhoneByName(r.customer)));
                                    return (
                                        <div
                                            key={r.key}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-pink-200 bg-pink-50/50' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-indigo-500" />
                                            <div className="flex items-start gap-1.5">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(r.key)}
                                                    aria-label="Select row"
                                                    className="w-3.5 h-3.5 mt-0.5 accent-pink-500 cursor-pointer shrink-0"
                                                />
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        {customerBtn(r, 'font-bold text-[12.5px] text-indigo-700 hover:underline cursor-pointer truncate leading-tight min-w-0 text-left')}
                                                        <span className="shrink-0 px-1.5 py-px rounded-full bg-indigo-50 text-indigo-700 text-[9.5px] font-bold leading-tight">
                                                            {r.invoiceCount} inv
                                                        </span>
                                                    </div>
                                                    {phone && (
                                                        <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1">
                                                            <FiPhone className="w-3 h-3 text-slate-400 shrink-0" /> {phone}
                                                        </p>
                                                    )}
                                                    <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                        <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                        {fmtDate(r.date)}
                                                    </p>
                                                    {(r.routes.length > 0 || r.directCount > 0) && (
                                                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                            {r.routes.length > 0 && (
                                                                <span className="text-[10px] text-slate-500 truncate">
                                                                    <span className="uppercase text-slate-400 font-bold">Route: </span>
                                                                    {r.routes.join(', ')}
                                                                </span>
                                                            )}
                                                            {r.directCount > 0 && <DirectBadge count={r.directCount} />}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="shrink-0 text-right text-[11px] leading-snug whitespace-nowrap tabular-nums">
                                                    <p className="text-slate-700 font-semibold">
                                                        <span className="text-slate-500 font-normal">Sub: </span>৳{fmt(r.subTotal)}
                                                    </p>
                                                    {r.discount > 0 && (
                                                        <p className="text-rose-600 font-semibold">
                                                            <span className="text-slate-500 font-normal">Disc: </span>৳{fmt(r.discount)}
                                                        </p>
                                                    )}
                                                    {Math.abs(r.adjustment) >= 0.005 && (
                                                        <p className={`font-semibold ${r.adjustment > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                                                            <span className="text-slate-500 font-normal">Adj: </span>
                                                            {r.adjustment > 0 ? '+' : '-'}৳{fmt(Math.abs(r.adjustment))}
                                                        </p>
                                                    )}
                                                    {r.returnAmt > 0 && (
                                                        <p className="text-violet-600 font-semibold">
                                                            <span className="text-slate-500 font-normal">Return: </span>-৳{fmt(r.returnAmt)}
                                                        </p>
                                                    )}
                                                    {r.damageAmt > 0 && (
                                                        <p className="text-red-600 font-semibold">
                                                            <span className="text-slate-500 font-normal">Damage: </span>-৳{fmt(r.damageAmt)}
                                                        </p>
                                                    )}
                                                    <div className="mt-1 rounded-md px-1.5 py-1 bg-indigo-50">
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Grand Total</p>
                                                        <p className="text-[12px] font-extrabold text-indigo-600 leading-tight mt-0.5">
                                                            ৳{fmt(r.grand)}
                                                        </p>
                                                    </div>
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
                                            <PrintTh label="Customer" on={printCols.customer} onToggle={() => togglePrintCol('customer')} />
                                            <PrintTh label="Route" on={printCols.route} onToggle={() => togglePrintCol('route')} />
                                            <PrintTh label="Subtotal" align="text-right" on={printCols.subtotal} onToggle={() => togglePrintCol('subtotal')} />
                                            <PrintTh label="Discount" align="text-right" on={printCols.discount} onToggle={() => togglePrintCol('discount')} />
                                            <PrintTh label="Adjustment" align="text-right" on={printCols.adjustment} onToggle={() => togglePrintCol('adjustment')} />
                                            <PrintTh label="Return" align="text-right" on={printCols.return} onToggle={() => togglePrintCol('return')} />
                                            <PrintTh label="Damage" align="text-right" on={printCols.damage} onToggle={() => togglePrintCol('damage')} />
                                            <PrintTh label="Grand Total" align="text-right" on={printCols.total} onToggle={() => togglePrintCol('total')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const checked = selectedIds.includes(r.key);
                                            const phone = (r.phone || getPhoneByName(r.customer));
                                            return (
                                                <tr key={r.key} className={checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.key)}
                                                            aria-label="Select row"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs font-medium text-slate-600">
                                                        {fmtDate(r.date)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        {customerBtn(r, 'text-xs font-bold text-indigo-700 hover:underline cursor-pointer text-left')}
                                                        {phone && (
                                                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {phone}
                                                            </div>
                                                        )}
                                                        <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                                                            {r.invoiceCount} invoice{r.invoiceCount > 1 ? 's' : ''}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs text-slate-600">
                                                        {r.routes.length === 0 && r.directCount === 0 && <Dash />}
                                                        {r.routes.length > 0 && <div>{r.routes.join(', ')}</div>}
                                                        {r.directCount > 0 && (
                                                            <div className={r.routes.length > 0 ? 'mt-1' : ''}>
                                                                <DirectBadge count={r.directCount} />
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold text-slate-700">
                                                        ৳{fmt(r.subTotal)}
                                                    </td>
                                                    <td className={`px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold ${r.discount > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                        ৳{fmt(r.discount)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs">
                                                        <AdjCell value={r.adjustment} />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs">
                                                        <MinusCell value={r.returnAmt} cls="text-violet-600" />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs">
                                                        <MinusCell value={r.damageAmt} cls="text-red-600" />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-bold text-indigo-600">
                                                        ৳{fmt(r.grand)}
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

export default SaleCustomerWiseInvoiceRepo;