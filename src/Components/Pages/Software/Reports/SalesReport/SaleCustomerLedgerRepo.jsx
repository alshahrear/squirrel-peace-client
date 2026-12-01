import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBookOpen } from 'react-icons/fa';
import { FiPhone } from 'react-icons/fi';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

const itemAmt = (it) =>
    Number(it.itemTotal ?? it.subtotal ?? (n(it.sellPricePcs ?? it.sellPrice) * n(it.totalQty))) || 0;
const sumItems = (items) => (items || []).reduce((s, it) => s + itemAmt(it), 0);

const idTimeOf = (id) => {
    const t = parseInt(String(id || '').slice(0, 8), 16) * 1000;
    return isNaN(t) ? 0 : t;
};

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

// ISO hole format kore dekhabe, noyto jemon ase temon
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

const rowTimeOf = (createdAt, id, dateVal) => {
    if (createdAt) {
        const c = new Date(createdAt).getTime();
        if (!isNaN(c)) return c;
    }
    const it = idTimeOf(id);
    if (it > 0) return it;
    return getTime(dateVal);
};

const accountLabel = (method, acc = {}) => {
    if (method === 'Sales Adjustment') return 'Adjusted in Sales Bill';
    if (method === 'Bank') {
        return (
            [acc.bankName, acc.accountNumber].filter(Boolean).join(' - ') +
            (acc.accountBranch ? ` (${acc.accountBranch})` : '')
        );
    }
    if (method === 'Mobile Banking') return [acc.accountName, acc.accountNumber].filter(Boolean).join(' - ');
    return acc.accountName || 'Cash';
};

const getStatus = (o) => (o.status === 'Delivered' ? 'Delivered' : 'New Order');

const SOURCES = ['Sale', 'Sales Return', 'Bulk Return', 'Damage Return', 'Due Payment'];

const SOURCE_BADGE = {
    Sale: 'bg-indigo-50 text-indigo-700',
    'Sales Return': 'bg-orange-50 text-orange-700',
    'Bulk Return': 'bg-violet-50 text-violet-700',
    'Damage Return': 'bg-rose-50 text-rose-700',
    'Due Payment': 'bg-emerald-50 text-emerald-700',
};

const SOURCE_BAR = {
    Sale: 'bg-indigo-500',
    'Sales Return': 'bg-orange-500',
    'Bulk Return': 'bg-violet-500',
    'Damage Return': 'bg-rose-500',
    'Due Payment': 'bg-emerald-500',
};

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    customer: '',
    customerContact: '',
    source: '',
    method: '',
    account: '',
    dueStatus: '',
    createdByRole: '',
    createdByUser: '',
    createdByUserId: '',
    deliveredBy: '',
    deliveredById: '',
    route: '',
    status: 'Delivered', // default Delivered (shudhu Sale source er jonno)
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const Dash = () => <span className="text-slate-300">—</span>;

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
const DUE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Due', label: 'Has Pay / Get' },
    { value: 'NoDue', label: 'Settled' },
];
const METHOD_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Cash', label: 'Cash' },
    { value: 'Bank', label: 'Bank' },
    { value: 'Mobile Banking', label: 'Mobile Banking' },
    { value: 'Sales Adjustment', label: 'Sales Adjustment' },
];
const SOURCE_OPTIONS = [{ value: '', label: 'All' }, ...SOURCES.map((s) => ({ value: s, label: s }))];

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


const AMT_FIELDS = [
    { key: 'receivable', label: 'Receivable', cls: 'text-indigo-600' },
    { key: 'payable', label: 'Payable', cls: 'text-rose-600' },
    { key: 'received', label: 'Received', cls: 'text-emerald-600' },
    { key: 'paid', label: 'Paid', cls: 'text-orange-600' },
    { key: 'get', label: 'Get', cls: 'text-sky-600' },
    { key: 'pay', label: 'Pay', cls: 'text-rose-600' },
];

const SaleCustomerLedgerRepo = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damageReturns, setDamageReturns] = useState([]);
    const [duePayments, setDuePayments] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [roles, setRoles] = useState([]);
    const [investments, setInvestments] = useState([]);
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
            const [sRes, cRes, uRes, bRes, dRes, dpRes, rRes, iRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/customer`),
                fetch(`${API}/user`),
                fetch(`${API}/sales-bulk-return`),
                fetch(`${API}/sales-damage`),
                fetch(`${API}/sales-due-payment`),
                fetch(`${API}/route`),
                fetch(`${API}/investment`),
            ]);
            const rData = await rRes.json().catch(() => []);
            const iData = await iRes.json().catch(() => []);
            setRoutes(Array.isArray(rData) ? rData : []);
            setInvestments(Array.isArray(iData) ? iData : []);
            fetch(`${API}/userRole`)
                .then((r) => r.json())
                .then((d) => setRoles(Array.isArray(d) ? d : []))
                .catch(() => { });
            const sData = await sRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            const bData = await bRes.json().catch(() => []);
            const dData = await dRes.json().catch(() => []);
            const dpData = await dpRes.json().catch(() => []);
            setOrders(Array.isArray(sData) ? sData : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setUsers(Array.isArray(uData) ? uData : []);
            setBulkReturns(Array.isArray(bData) ? bData : []);
            setDamageReturns(Array.isArray(dData) ? dData : []);
            setDuePayments(Array.isArray(dpData) ? dpData : []);
        } catch (error) {
            console.error('Error fetching customer ledger data:', error);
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
            ([k, v]) =>
                v &&
                !['customerContact', 'createdByUserId', 'deliveredById'].includes(k) &&
                !(k === 'status' && v === 'Delivered')
        ).length + (directOnly ? 1 : 0);

    const getCustomerName = (c) => c.businessName || c.name || '';

    const getPhoneByName = useCallback(
        (name) =>
            customers.find((c) => getCustomerName(c).trim().toLowerCase() === (name || '').trim().toLowerCase())
                ?.contactNumber || '',
        [customers]
    );

    // ---------- Build rows (sob source) ----------
    const rows = useMemo(() => {
        // Return type row: amt = return value, payment = customer ke ferot dewa
        const makeReturnRow = (base, amt, payment) => {
            const refunded = payment ? n(payment.amount) : 0;
            return {
                ...base,
                phone: getPhoneByName(base.customer),
                method: payment?.method || '',
                account: payment ? accountLabel(payment.method, payment.account || {}) : '',
                receivable: 0,
                payable: amt,
                received: 0,
                paid: refunded,
                pay: Math.max(r2(amt - refunded), 0),
                get: Math.max(r2(refunded - amt), 0),
            };
        };

        // 1) Sales (Delivered payment + New Order)
        const saleRows = orders
            .map((o, idx) => ({ o, idx }))
            .filter(({ o }) => getStatus(o) === 'New Order' || n(o.paidAmount) > 0)
            .map(({ o, idx }) => {
                const status = getStatus(o);
                const isDel = status === 'Delivered';
                const payDate = isDel
                    ? o.paymentDate || o.deliveredAt || o.deliveryDate || o.orderDate || ''
                    : o.createdAt || o.orderDate || '';
                const fullPayable = n(o.payableAmount ?? o.grandTotal);
                const paidRaw = n(o.paidAmount);
                const isPayable = fullPayable < 0;
                const due = isPayable
                    ? Math.max(r2(paidRaw + fullPayable), 0)
                    : !isDel ? 0 : Math.max(r2(fullPayable - paidRaw), 0);
                const extra = isPayable
                    ? Math.max(r2(-fullPayable - paidRaw), 0)
                    : !isDel ? paidRaw : Math.max(r2(paidRaw - fullPayable), 0);
                return {
                    rowId: `s-${o._id}`,
                    source: 'Sale',
                    nav: { path: `/sales-details/${o._id}`, state: { fromReport: true } },
                    idx,
                    payDate,
                    payTime: getTime(payDate) || idTimeOf(o._id),
                    editedAt: o.paymentEditedAt || '',
                    invoiceNo: o.invoiceNo || o.orderNo || '',
                    customer: o.customer || '',
                    phone: o.phone || getPhoneByName(o.customer),
                    sr: o.sr || '',
                    srId: o.srId || '',
                    deliveredBy: o.deliveredBy || '',
                    deliveredById: o.deliveredById || '',
                    route: o.route || '',
                    createdBy: o.createdBy || '',
                    createdById: o.createdById || '',
                    createdByRole: o.createdByRole || '',
                    direct: o.directSales === true,
                    status,
                    method: o.paymentMethod || '',
                    account: o.paymentMethod ? accountLabel(o.paymentMethod, o.paymentAccount || {}) : '',
                    receivable: isPayable ? 0 : fullPayable,
                    payable: isPayable ? -fullPayable : 0,
                    received: isPayable ? 0 : paidRaw,
                    paid: isPayable ? paidRaw : 0,
                    get: due,
                    pay: extra,
                };
            });

        // 2) Sales return
        const saleReturnRows = [];
        orders.forEach((order) => {
            (order.returnHistory || []).forEach((ret) => {
                const idMatch = String(ret.returnId || '').match(/\d{13}/);
                const time = rowTimeOf(ret.createdAt, '', ret.returnDate) || (idMatch ? Number(idMatch[0]) : 0);
                saleReturnRows.push(
                    makeReturnRow(
                        {
                            rowId: `sr-${order._id}-${ret.returnId}`,
                            source: 'Sales Return',
                            nav: { path: `/sales-return-view/${order._id}?returnId=${ret.returnId}` },
                            payDate: ret.returnDate || '',
                            payTime: time,
                            editedAt: ret.editedAt || '',
                            invoiceNo: order.invoiceNo || order.orderNo || '',
                            customer: order.customer || '',
                            phone: order.phone || '',
                            sr: order.sr || '',
                            srId: order.srId || '',
                            deliveredBy: order.deliveredBy || '',
                            deliveredById: order.deliveredById || '',
                            route: order.route || '',
                            createdBy: order.createdBy || '',
                            createdById: order.createdById || '',
                            createdByRole: order.createdByRole || '',
                            direct: order.directSales === true,
                            status: '',
                        },
                        n(ret.totalReturnAmount),
                        ret.payment || null
                    )
                );
            });
        });

        // 3) Bulk return
        const bulkRows = bulkReturns.map((b) => {
            const adj =
                b.fromSales === true
                    ? n(orders.find((s) => String(s._id) === String(b.saleId))?.returnAdjustmentAmount)
                    : 0;
            const payment = adj > 0 ? { amount: adj, method: 'Sales Adjustment', account: {} } : b.payment || null;
            const fromSales = b.fromSales === true;
            return makeReturnRow(
                {
                    rowId: `bk-${b._id}`,
                    source: 'Bulk Return',
                    nav: fromSales && b.saleId
                        ? { path: `/sales-details/${b.saleId}`, state: { scrollToReturn: true } }
                        : { path: `/sales-bulk-return-view/${b._id}` },
                    payDate: b.returnDate || '',
                    payTime: rowTimeOf(b.createdAt, b._id, b.returnDate),
                    editedAt: b.editedAt || '',
                    invoiceNo: b.invoiceNo || '',
                    customer: b.customer || '',
                    phone: b.phone || '',
                    sr: '',
                    deliveredBy: '',
                    route: '',
                    direct: false,
                    status: '',
                },
                n(b.returnAmount),
                payment
            );
        });

        // 4) Damage return (standalone customer damage + sales theke damage)
        const damageRows = [
            ...damageReturns
                .filter((d) => d.customer)
                .map((d) =>
                    makeReturnRow(
                        {
                            rowId: `sd-${d._id}`,
                            source: 'Damage Return',
                            nav: { path: `/damage-details/${d._id}` },
                            payDate: d.returnDate || d.date || '',
                            payTime: rowTimeOf(d.createdAt, d._id, d.returnDate || d.date),
                            editedAt: d.editedAt || '',
                            invoiceNo: d.invoiceNo || '',
                            customer: d.customer || '',
                            phone: d.phone || '',
                            sr: '',
                            deliveredBy: '',
                            route: '',
                            direct: false,
                            status: '',
                        },
                        n(d.damageAmount) || n(d.returnAmount) || sumItems(d.items),
                        d.payment || null
                    )
                ),
            ...orders
                .filter((s) => s.status === 'Delivered' && (s.damageItems || []).length > 0)
                .map((s) => {
                    const adj = n(s.damageAdjustmentAmount);
                    return makeReturnRow(
                        {
                            rowId: `sa-${s._id}`,
                            source: 'Damage Return',
                            nav: { path: `/sales-details/${s._id}`, state: { scrollTo: 'damage-products-section' } },
                            payDate: s.deliveryDate || s.orderDate || '',
                            payTime: rowTimeOf(s.damageAt || s.createdAt, s._id, s.deliveryDate || s.orderDate),
                            editedAt: s.damageEditedAt || '',
                            invoiceNo: s.invoiceNo || s.orderNo || '',
                            customer: s.customer || '',
                            phone: s.phone || '',
                            sr: s.sr || '',
                            srId: s.srId || '',
                            deliveredBy: s.deliveredBy || '',
                            deliveredById: s.deliveredById || '',
                            route: s.route || '',
                            createdBy: s.createdBy || '',
                            createdById: s.createdById || '',
                            createdByRole: s.createdByRole || '',
                            direct: s.directSales === true,
                            status: '',
                        },
                        sumItems(s.damageItems),
                        adj > 0 ? { amount: adj, method: 'Sales Adjustment', account: {} } : s.damagePayment || null
                    );
                }),
        ];

        // 5) Customer due payment (Get = customer theke nilam, Pay = customer ke dilam)
        const duePayRows = duePayments.map((p) => {
            const amt = r2(n(p.amount));
            const isPay = p.type === 'Pay' || p.status === 'Pay' || p.paymentAccount?.dueType === 'Pay';
            return {
                rowId: `dp-${p._id}`,
                source: 'Due Payment',
                nav: null,
                payDate: p.date || '',
                payTime: idTimeOf(p._id) || getTime(p.date),
                editedAt: '',
                invoiceNo: p.invoiceNo || '',
                customer: p.customer || '',
                phone: p.customerContact || getPhoneByName(p.customer),
                sr: p.sr || '',
                deliveredBy: p.deliveredBy || '',
                route: '',
                direct: false,
                status: '',
                method: p.paymentMethod || '',
                account: accountLabel(p.paymentMethod, p.paymentAccount || {}),
                receivable: 0,
                payable: 0,
                received: isPay ? 0 : amt,
                paid: isPay ? amt : 0,
                pay: 0,
                get: 0,
            };
        });

        // Sob mile (notun age)
        return [...saleRows, ...saleReturnRows, ...bulkRows, ...damageRows, ...duePayRows]
            .filter((r) => r.receivable > 0 || r.payable > 0 || r.received > 0 || r.paid > 0)
            .sort((a, b) => b.payTime - a.payTime);
    }, [orders, bulkReturns, damageReturns, duePayments, getPhoneByName]);

    // ---------- Options (database থেকে: সব customer / SR / delivery man / route / account) ----------
    const accountOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        investments.forEach((inv) => {
            const label = accountLabel(inv.accountType, {
                bankName: inv.bankName,
                accountNumber: inv.accountNumber,
                accountBranch: inv.accountBranch,
                accountName: inv.accountName,
            });
            if (!label || seen.has(label.toLowerCase())) return;
            seen.add(label.toLowerCase());
            out.push({ key: `ac-${inv._id}`, title: label, sub: inv.accountType || '', value: label });
        });
        return out;
    }, [investments]);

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
        rows.forEach((r) => {
            const v = String(r.invoiceNo || '').trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({ key: `inv-${v}`, title: v, sub: r.customer || '', value: v });
        });
        return out;
    }, [rows]);

    // ---------- Filtering ----------
    const filteredRows = useMemo(
        () =>
            rows.filter((r) => {
                if (filters.startDate || filters.endDate) {
                    const d = parseToLocalDate(r.payDate);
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
                if (filters.customerContact && r.phone && r.phone !== filters.customerContact) return false;
                if (filters.source && r.source !== filters.source) return false;
                if (filters.method && r.method !== filters.method) return false;
                if (filters.account && !r.account?.toLowerCase().includes(filters.account.toLowerCase())) return false;
                if (filters.dueStatus === 'Due' && !(r.pay > 0 || r.get > 0)) return false;
                if (filters.dueStatus === 'NoDue' && (r.pay > 0 || r.get > 0)) return false;
                if (directOnly && !r.direct) return false;
                if (filters.createdByRole) {
                    if (roleKey(r.createdByRole) !== roleKey(filters.createdByRole)) return false;
                    if (roleKey(filters.createdByRole) !== 'superadmin') {
                        if (filters.createdByUserId) {
                            if (String(r.createdById) !== String(filters.createdByUserId)) return false;
                        } else if (filters.createdByUser && !has(r.createdBy, filters.createdByUser)) {
                            return false;
                        }
                    }
                }
                if (filters.deliveredById) {
                    if (String(r.deliveredById) !== String(filters.deliveredById)) return false;
                } else if (filters.deliveredBy && !r.deliveredBy?.toLowerCase().includes(filters.deliveredBy.toLowerCase())) return false;
                if (filters.route && !r.route?.toLowerCase().includes(filters.route.toLowerCase())) return false;
                if (filters.status && r.source === 'Sale' && r.status !== filters.status) return false;
                return true;
            }),
        [rows, filters, directOnly]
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

    const sum = (key) => summaryRows.reduce((s, r) => s + (r[key] || 0), 0);
    const summaryReceivable = sum('receivable');
    const summaryPayable = sum('payable');
    const summaryReceived = sum('received');
    const summaryPaid = sum('paid');
    const summaryGet = sum('get');
    const summaryPay = sum('pay');

    const handleInvoiceClick = (r) => {
        if (!r.nav) return;
        navigate(r.nav.path, r.nav.state ? { state: r.nav.state } : undefined);
    };

    const amtCell = (v, cls) => (v > 0 ? <span className={cls}>৳{fmt(v)}</span> : <Dash />);

    const InvoiceBtn = ({ r, cls }) =>
        r.nav ? (
            <button type="button" onClick={() => handleInvoiceClick(r)} title="View Invoice" className={cls}>
                {r.invoiceNo || 'N/A'}
            </button>
        ) : (
            <span className={cls.replace('cursor-pointer', '')}>{r.invoiceNo || 'N/A'}</span>
        );

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1700px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaBookOpen size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Sales Customer Ledger</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Sale, Sales Return, Bulk Return, Damage Return ও Due Payment — সব হিসাব, নতুন entry সবার উপরে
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
                                <span className={labelCls}>Source</span>
                                <SelectBox value={filters.source} options={SOURCE_OPTIONS} onChange={(v) => setFilter('source', v)} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Payment Method</span>
                                <SelectBox value={filters.method} options={METHOD_OPTIONS} onChange={(v) => setFilter('method', v)} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Account</span>
                                <ComboBox
                                    value={filters.account}
                                    placeholder="Search or select account..."
                                    options={matchOpts(accountOptions, filters.account)}
                                    emptyText="No account found"
                                    onType={(v) => setFilter('account', v)}
                                    onPick={(o) => setFilter('account', o.value)}
                                    onClear={() => setFilter('account', '')}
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
                                <span className={labelCls}>Sale Status</span>
                                <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setFilter('status', v)} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Due Status</span>
                                <SelectBox value={filters.dueStatus} options={DUE_OPTIONS} onChange={(v) => setFilter('dueStatus', v)} placeholder="All" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">Customer Ledger</h2>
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
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Recv'ble: </span>
                                <span className="hidden sm:inline">Receivable: </span>
                                ৳{fmt(summaryReceivable)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Pay'ble: </span>
                                <span className="hidden sm:inline">Payable: </span>
                                ৳{fmt(summaryPayable)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Recv: </span>
                                <span className="hidden sm:inline">Received: </span>
                                ৳{fmt(summaryReceived)}
                            </span>
                            <span className={`${chip} bg-orange-50 text-orange-700`}>Paid: ৳{fmt(summaryPaid)}</span>
                            <span className={`${chip} bg-sky-50 text-sky-700`}>Get: ৳{fmt(summaryGet)}</span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>Pay: ৳{fmt(summaryPay)}</span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filteredRows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No records found!</div>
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
                                    const checked = selectedIds.includes(r.rowId);
                                    const amts = AMT_FIELDS.filter((f) => r[f.key] > 0);
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-pink-200 bg-pink-50/50' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${SOURCE_BAR[r.source] || 'bg-slate-400'}`} />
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
                                                        <InvoiceBtn
                                                            r={r}
                                                            cls="font-bold text-[12.5px] text-indigo-700 hover:underline cursor-pointer truncate leading-tight min-w-0"
                                                        />
                                                        <span className={`shrink-0 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight ${SOURCE_BADGE[r.source] || 'bg-slate-100 text-slate-600'}`}>
                                                            {r.source}
                                                        </span>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-600 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                        <span className="truncate font-semibold">{r.customer || 'N/A'}</span>
                                                        {r.phone && (
                                                            <>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <FiPhone className="w-3 h-3 text-slate-400 shrink-0" />
                                                                <span className="shrink-0 text-slate-400">{r.phone}</span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                        <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                        {fmtDateTime(r.payDate) || 'N/A'}
                                                    </p>
                                                    {r.editedAt && (
                                                        <p className="text-[10px] text-amber-600 font-semibold leading-tight">
                                                            Edited: {fmtDateTime(r.editedAt)}
                                                        </p>
                                                    )}
                                                    {r.direct ? (
                                                        <span className="self-start inline-block px-1.5 py-0.5 rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 text-white font-bold text-[9px] leading-none">
                                                            ⚡ Direct Sales
                                                        </span>
                                                    ) : (
                                                        (r.sr || r.deliveredBy || r.route) && (
                                                            <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                                <span className="truncate">
                                                                    <span className="uppercase text-slate-400 font-bold">SR: </span>
                                                                    {r.sr || 'N/A'}
                                                                </span>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <span className="truncate">
                                                                    <span className="uppercase text-slate-400 font-bold">Del: </span>
                                                                    {r.deliveredBy || 'N/A'}
                                                                </span>
                                                                {r.route && (
                                                                    <>
                                                                        <span className="text-slate-300 shrink-0">|</span>
                                                                        <span className="truncate">{r.route}</span>
                                                                    </>
                                                                )}
                                                            </p>
                                                        )
                                                    )}
                                                    {(r.method || r.account) && (
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                            <span className="font-semibold text-slate-600">{r.method || 'N/A'}</span>
                                                            {r.account && <span className="text-slate-400"> · {r.account}</span>}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="shrink-0 text-right text-[11px] leading-snug whitespace-nowrap tabular-nums">
                                                    {amts.map((f) => (
                                                        <p key={f.key} className={`${f.cls} font-semibold`}>
                                                            <span className="text-slate-500 font-normal">{f.label}: </span>
                                                            ৳{fmt(r[f.key])}
                                                        </p>
                                                    ))}
                                                    {r.source === 'Sale' && (
                                                        <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${r.status === 'Delivered' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                                            {r.status}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1500px] text-left text-sm">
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
                                            <th className="px-3 py-3">Info</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Source</th>
                                            <th className="px-3 py-3">Method</th>
                                            <th className="px-3 py-3">Account</th>
                                            <th className="px-3 py-3 text-right">Receivable</th>
                                            <th className="px-3 py-3 text-right">Payable</th>
                                            <th className="px-3 py-3 text-right">Received</th>
                                            <th className="px-3 py-3 text-right">Paid</th>
                                            <th className="px-3 py-3 text-right">Get</th>
                                            <th className="px-3 py-3 text-right">Pay</th>
                                            <th className="px-3 py-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r) => {
                                            const checked = selectedIds.includes(r.rowId);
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
                                                        <div className="font-medium">{fmtDateTime(r.payDate) || 'N/A'}</div>
                                                        {r.editedAt && (
                                                            <div className="text-[11px] text-amber-600 font-semibold mt-0.5">
                                                                Edited: {fmtDateTime(r.editedAt)}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <InvoiceBtn
                                                            r={r}
                                                            cls="font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs text-slate-600">
                                                        {r.direct ? (
                                                            <span className="inline-block px-1.5 py-0.5 rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 text-white font-bold text-[9px] leading-none">
                                                                ⚡ Direct Sales
                                                            </span>
                                                        ) : r.sr || r.deliveredBy || r.route ? (
                                                            <div className="space-y-0.5 leading-tight">
                                                                <div>SR: <b className="text-slate-700">{r.sr || 'N/A'}</b></div>
                                                                <div>Delivery By: <b className="text-slate-700">{r.deliveredBy || 'N/A'}</b></div>
                                                                {r.route && <div>Route: <b className="text-slate-700">{r.route}</b></div>}
                                                            </div>
                                                        ) : (
                                                            <Dash />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <div className="text-xs font-semibold text-slate-700">{r.customer || 'N/A'}</div>
                                                        {r.phone && (
                                                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {r.phone}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${SOURCE_BADGE[r.source] || 'bg-slate-100 text-slate-600'}`}>
                                                            {r.source}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs font-semibold text-slate-700">{r.method || 'N/A'}</td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs text-slate-600">{r.account || 'N/A'}</td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold">{amtCell(r.receivable, 'text-indigo-600')}</td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold">{amtCell(r.payable, 'text-rose-600')}</td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-bold">{amtCell(r.received, 'text-emerald-600')}</td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-bold">{amtCell(r.paid, 'text-orange-600')}</td>
                                                    <td className={`px-3 py-3 align-top text-right whitespace-nowrap text-xs font-bold ${r.get > 0 ? 'text-sky-600' : 'text-slate-400'}`}>
                                                        ৳{fmt(r.get)}
                                                    </td>
                                                    <td className={`px-3 py-3 align-top text-right whitespace-nowrap text-xs font-bold ${r.pay > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                        ৳{fmt(r.pay)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        {r.source === 'Sale' ? (
                                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${r.status === 'Delivered' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                                                {r.status}
                                                            </span>
                                                        ) : (
                                                            <Dash />
                                                        )}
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

export default SaleCustomerLedgerRepo;