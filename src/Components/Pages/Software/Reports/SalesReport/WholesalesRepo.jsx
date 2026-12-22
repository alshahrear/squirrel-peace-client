import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaStore, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton, printInvoices } from '../Print/PrintButton';
import { FaPrint, FaSpinner } from 'react-icons/fa';
// SalesDetails er path apnar folder onujayi thik kore nin
import SalesDetails from '../../Sales/SalesDetails';
import { FiPhone } from 'react-icons/fi';
import { DateInput, ComboBox } from '../../../Software/Product/ProductUi';
import { inputCls, labelCls, Pager, Pill } from '../../../Software/Purchase/PurchaseUi';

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
const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['date', 'invoice', 'customer', 'created', 'delivered', 'subtotal', 'discount', 'extra', 'total', 'status'];
const DEFAULT_PRINT_COLS = {
    date: true,
    invoice: true,
    customer: true,
    created: true,
    delivered: true,
    subtotal: true,
    discount: true,
    extra: true,
    total: true,
    status: false,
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

// first row er Ord / Del lekhar upor click korle print e date ashbe / ashbe na
const DateTag = ({ label, on, onToggle, active }) =>
    active ? (
        <button
            type="button"
            onClick={onToggle}
            title={on ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun'}
            className={`inline-block leading-tight pb-px border-b cursor-pointer select-none font-bold ${on ? 'text-brand-600 border-brand-300' : 'text-slate-400 border-transparent'}`}
        >
            {label}
        </button>
    ) : (
        <span>{label}</span>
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

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const EXTRA_OPTIONS = ['Free', 'Others Free', 'Damage', 'Sales Return', 'Bulk Return', 'Previous Get', 'Previous Pay'];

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

const EXTRA_TONE = {
    Free: 'green',
    'Others Free': 'amber',
    Damage: 'rose',
    'Sales Return': 'orange',
    'Bulk Return': 'orange',
    'Previous Get': 'brand',
    'Previous Pay': 'rose',
};

const hasReturned = (item) =>
    (item.returnHistory || []).some(
        (r) =>
            (Number(r.totalReturnPcs) || 0) > 0 ||
            (Number(r.totalReturnFreeQty) || 0) > 0 ||
            (Number(r.totalReturnFreeItemsQty) || 0) > 0
    );

const hasFreeQty = (item) => (item.items || []).some((p) => (Number(p.freeQty) || 0) > 0);

const extraTags = (item) => {
    const list = [];
    if (hasFreeQty(item)) list.push('Free');
    if ((item.freeItems || []).length > 0) list.push('Others Free');
    if ((item.damageItems || []).length > 0) list.push('Damage');
    if (hasReturned(item)) list.push('Sales Return');
    if ((item.returnItems || []).length > 0) list.push('Bulk Return');
    if (Number(item.previousBalanceAmount) > 0 && item.previousBalanceType === 'Due') list.push('Previous Get');
    if (Number(item.previousBalanceAmount) > 0 && item.previousBalanceType === 'Get') list.push('Previous Pay');
    return list.map((label) => ({ label, tone: EXTRA_TONE[label] }));
};

const ExtraDropdown = ({ tags }) => {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ left: 0, top: 0, bottom: undefined });
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return;
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        const close = () => setOpen(false);
        document.addEventListener('mousedown', h);
        document.addEventListener('touchstart', h);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('mousedown', h);
            document.removeEventListener('touchstart', h);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [open]);

    if (tags.length === 0) return <span className="text-xs text-slate-300">N/A</span>;

    return (
        <div className="relative inline-block" ref={ref}>
            <button
                type="button"
                onClick={(e) => {
                    if (!open) {
                        const r = e.currentTarget.getBoundingClientRect();
                        const h = tags.length * 34 + 16;
                        const up = r.bottom + h > window.innerHeight;
                        setPos({
                            left: Math.max(8, Math.min(r.left, window.innerWidth - 230)),
                            top: up ? undefined : r.bottom + 4,
                            bottom: up ? window.innerHeight - r.top + 4 : undefined,
                        });
                    }
                    setOpen((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer px-2.5 py-1 text-xs"
            >
                Extra
                <span className="rounded-full bg-brand-50 text-brand-700 font-bold px-1.5 text-[10px]">{tags.length}</span>
                <FaChevronDown size={9} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div
                    style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom }}
                    className="z-[100] min-w-[150px] max-w-[220px] bg-white rounded-xl border border-slate-200 shadow-lg p-2 flex flex-col gap-1.5"
                >
                    {tags.map((t) => (
                        <Pill key={t.label} tone={t.tone}>{t.label}</Pill>
                    ))}
                </div>
            )}
        </div>
    );
};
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

// Print cholar somoy ekoi data bar bar fetch na kore ekbar e ane
const cacheFetch = () => {
    const original = window.fetch;
    const cache = new Map();
    window.fetch = (url, options) => {
        if (typeof url !== 'string' || (options?.method && options.method !== 'GET')) return original(url, options);
        if (!cache.has(url)) {
            cache.set(
                url,
                original(url, options).then(async (res) => {
                    const data = await res.json();
                    return { ok: res.ok, status: res.status, json: async () => data };
                })
            );
        }
        return cache.get(url);
    };
    return () => {
        window.fetch = original;
    };
};

const WholesalesRepo = () => {
    const navigate = useNavigate();
    const location = useLocation();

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
    const [dateParts, setDateParts] = useState({ ord: true, del: true });
    const togglePrintCol = (k) => {
        // Date column abar on korle ord + del duita-i ashbe
        if (k === 'date' && !printCols.date) setDateParts({ ord: true, del: true });
        setPrintCols((p) => ({ ...p, [k]: !p[k] }));
    };
    const toggleDatePart = (k) => {
        const other = k === 'ord' ? 'del' : 'ord';
        const next = { ...dateParts, [k]: !dateParts[k] };
        // duita ekshathe off hole, Date column nijei off hoye jabe
        if (!next.ord && !next.del) {
            setDateParts({ ord: true, del: true });
            setPrintCols((p) => ({ ...p, date: false }));
            return;
        }
        // Date column off thakle, ord/del e click korle abar on hobe (shudhu oi ta)
        if (!printCols.date) {
            setDateParts({ [k]: true, [other]: false });
            setPrintCols((p) => ({ ...p, date: true }));
            return;
        }
        setDateParts(next);
    };

    const [extraFilter, setExtraFilter] = useState([]);
    const [isExtraOpen, setIsExtraOpen] = useState(false);
    const extraRef = useRef(null);
    useEffect(() => {
        const h = (e) => {
            if (extraRef.current && !extraRef.current.contains(e.target)) setIsExtraOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    const handleToggleExtra = (opt) => {
        setExtraFilter((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
        setCurrentPage(1);
    };

    const load = async (manual = false) => {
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
            // নতুন order সবার উপরে
            setOrders(Array.isArray(oData) ? [...oData].reverse() : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setUsers(Array.isArray(uData) ? uData : []);
            setRoutes(Array.isArray(rData) ? rData : []);
            fetch(`${API}/userRole`)
                .then((r) => r.json())
                .then((d) => setRoles(Array.isArray(d) ? d : []))
                .catch(() => { });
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
        setExtraFilter([]);
        setIsExtraOpen(false);
        setDirectOnly(false);
        setCurrentPage(1);
    };
    const activeCount =
        Object.entries(filters).filter(([k, v]) => v && !['customerContact', 'createdByUserId', 'deliveredById'].includes(k)).length +
        (directOnly ? 1 : 0) +
        (extraFilter.length > 0 ? 1 : 0);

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

    const getCreatorPhone = (o) =>
        users.find((u) => o.createdById && String(u._id) === String(o.createdById))?.phone ||
        users.find((u) => o.srId && String(u._id) === String(o.srId))?.phone ||
        '';

    const getDeliveryPhone = (o) =>
        o.deliveredByPhone ||
        users.find((u) => o.deliveredById && String(u._id) === String(o.deliveredById))?.phone ||
        users.find(
            (u) => u.role === 'Delivery Man' && (u.name || '').trim().toLowerCase() === (o.deliveredBy || '').trim().toLowerCase()
        )?.phone ||
        '';

    // ---------- Options (database থেকে: সব customer / SR / delivery man / route) ----------
    const customerOptions = useMemo(
        () =>
            customers
                .map((c) => ({
                    key: `c-${c._id}`,
                    title: getCustomerName(c).trim(),
                    sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                    raw: { name: getCustomerName(c).trim(), phone: c.contactNumber || '' },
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
            out.push({ key: `inv-${v}`, title: v, sub: o.customer || '', raw: v });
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
                raw: { name: (u.name || '').trim(), id: String(u._id) },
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
                raw: { name: (u.name || '').trim(), id: String(u._id) },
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
            out.push({ key: `rt-${r._id || name}`, title: name, sub: '', raw: name });
        });
        return out;
    }, [routes]);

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
                if (extraFilter.length > 0) {
                    const labels = extraTags(o).map((t) => t.label);
                    if (!extraFilter.some((opt) => labels.includes(opt))) return false;
                }
                return true;
            }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [orders, filters, directOnly, customers, extraFilter]
    );

    // ---------- Pagination ----------
    const sortedRows = useMemo(() => (reversed ? [...filteredOrders].reverse() : filteredOrders), [filteredOrders, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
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
    const selectedRows = sortedRows.filter((o) => selectedIds.includes(o._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredOrders;
    const printRows = (isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current).map((o) => ({
        ...o,
        printInvoice: o.invoiceNo || o.orderNo || '',
        printSubTotal: getSubTotal(o),
        printDiscount: getDiscount(o),
        printGrand: getGrandTotal(o),
        printExtras: extraTags(o).map((t) => t.label),
    }));

    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = { ...dateParts };

    // ---------- Invoice Print ----------
    const [withPrevDue, setWithPrevDue] = useState(true);
    const [job, setJob] = useState(null);
    const invoiceList = useRef([]);
    const restoreFetch = useRef(null);

    const startInvoicePrint = () => {
        if (job || !printRows.length) return;
        invoiceList.current = new Array(printRows.length);
        restoreFetch.current = cacheFetch();
        setJob({ orders: printRows, done: 0 });
    };

    const handleInvoiceData = (index, data) => {
        if (invoiceList.current[index] !== undefined) return;
        invoiceList.current[index] = data;
        setJob((j) => j && { ...j, done: j.done + 1 });
    };

    useEffect(() => {
        if (!job || job.done < job.orders.length) return;
        restoreFetch.current?.();
        printInvoices('salesInvoice', invoiceList.current.filter(Boolean))
            .catch((error) => console.error('Invoice print error:', error))
            .finally(() => setJob(null));
    }, [job]);

    useEffect(() => () => restoreFetch.current?.(), []);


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
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaStore size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Wholesales Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Order ও Delivery এর সময়ের হিসাব অনুযায়ী সব wholesale invoice
                            </p>
                        </div>
                    </div>
                    <div className="ml-auto shrink-0 flex items-center gap-1.5 sm:gap-2">
                        <button
                            type="button"
                            role="switch"
                            aria-checked={withPrevDue}
                            onClick={() => setWithPrevDue((v) => !v)}
                            disabled={!!job}
                            className="h-9 sm:h-10 px-2 sm:px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-[11px] sm:text-sm font-semibold text-slate-700 whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                            Previous Due
                            <span className={`relative shrink-0 w-9 h-5 rounded-full transition-colors ${withPrevDue ? 'bg-brand-500' : 'bg-slate-300'}`}>
                                <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${withPrevDue ? 'translate-x-4' : ''}`} />
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={startInvoicePrint}
                            disabled={loading || !!job || !printRows.length}
                            className="h-9 sm:h-10 px-2.5 sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 text-[11px] sm:text-sm font-semibold text-white whitespace-nowrap hover:bg-brand-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {job ? <FaSpinner size={12} className="animate-spin" /> : <FaPrint size={12} />}
                            {job ? `${job.done}/${job.orders.length}` : 'Invoice Print'}
                        </button>
                        <button
                            type="button"
                            onClick={() => load(true)}
                            aria-label="Refresh"
                            className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                            <FaSyncAlt size={12} className={refreshing ? 'animate-spin' : ''} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                        {job &&
                            job.orders.map((o, i) => (
                                <SalesDetails
                                    key={o._id}
                                    printOrder={o}
                                    withPrevDue={withPrevDue}
                                    onPrintData={(data) => handleInvoiceData(i, data)}
                                />
                            ))}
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
                            <WhatsAppButton page="wholesalesReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="wholesalesReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                                    onPick={(o) => setFilter('invoiceNo', o.raw)}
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
                                            setFilters((prev) => ({ ...prev, createdByUser: o.raw.name, createdByUserId: o.raw.id }));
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
                                        setFilters((prev) => ({ ...prev, deliveredBy: o.raw.name, deliveredById: o.raw.id }));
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
                                    onPick={(o) => setFilter('route', o.raw)}
                                    onClear={() => setFilter('route', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Status</span>
                                <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setFilter('status', v)} placeholder="All" />
                            </div>
                            <div className="relative" ref={extraRef}>
                                <span className={labelCls}>Extra</span>
                                <button
                                    type="button"
                                    onClick={() => setIsExtraOpen((p) => !p)}
                                    className={`${inputCls} flex items-center justify-between gap-2 text-left cursor-pointer`}
                                >
                                    <span className="truncate">
                                        {extraFilter.length === 0 ? 'All' : extraFilter.join(', ')}
                                    </span>
                                    <FaChevronDown size={10} className={`shrink-0 transition-transform ${isExtraOpen ? 'rotate-180' : ''}`} />
                                </button>
                                {isExtraOpen && (
                                    <div className="absolute z-40 left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg py-1">
                                        {EXTRA_OPTIONS.map((opt) => (
                                            <label key={opt} className="flex items-center gap-2.5 px-3 h-10 hover:bg-brand-50 cursor-pointer text-sm font-medium text-slate-700">
                                                <input type="checkbox" checked={extraFilter.includes(opt)} onChange={() => handleToggleExtra(opt)} className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                                {opt}
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Wholesale</span>
                            <span className="hidden sm:inline">Wholesale Invoices</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredOrders.length} of {orders.length}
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
                                                        <span className="uppercase text-slate-400 font-bold">Ord: </span>
                                                        {o.orderDate || 'N/A'}
                                                        <span className="text-slate-300"> | </span>
                                                        <span className="uppercase text-slate-400 font-bold">Del: </span>
                                                        {o.deliveryDate || 'N/A'}
                                                    </p>
                                                    {direct ? (
                                                        <span className="self-start"><DirectBadge /></span>
                                                    ) : (
                                                        (o.createdBy || o.sr || o.deliveredBy || o.route) && (
                                                            <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                                <span className="truncate">
                                                                    <span className="uppercase text-slate-400 font-bold">By: </span>
                                                                    {o.createdBy || o.sr || 'N/A'}
                                                                    {o.createdBy && o.createdByRole && <span className="ml-1 font-semibold text-violet-600">({o.createdByRole})</span>}
                                                                </span>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <span className="truncate">
                                                                    <span className="uppercase text-slate-400 font-bold">DSR: </span>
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
                                            <PrintTh label="Customer" on={printCols.customer} onToggle={() => togglePrintCol('customer')} />
                                            <PrintTh label="Created By" on={printCols.created} onToggle={() => togglePrintCol('created')} />
                                            <PrintTh label="Delivered By" on={printCols.delivered} onToggle={() => togglePrintCol('delivered')} />
                                            <th className="px-3 py-3">Route</th>
                                            <PrintTh label="Subtotal" align="text-center" on={printCols.subtotal} onToggle={() => togglePrintCol('subtotal')} />
                                            <PrintTh label="Discount" align="text-center" on={printCols.discount} onToggle={() => togglePrintCol('discount')} />
                                            <PrintTh label="Extra" on={printCols.extra} onToggle={() => togglePrintCol('extra')} />
                                            <PrintTh label="Grand Total" align="text-right" on={printCols.total} onToggle={() => togglePrintCol('total')} />
                                            <PrintTh label="Status" on={printCols.status} onToggle={() => togglePrintCol('status')} />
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
                                                <tr key={o._id || idx} className={checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(o._id)}
                                                            aria-label="Select row"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-slate-400 hidden md:table-cell">{start + idx + 1}</td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-[10px] md:text-xs text-slate-600">
                                                        <div className="font-medium">
                                                            <DateTag label="Ord:" on={dateParts.ord} onToggle={() => toggleDatePart('ord')} active={idx === 0} /> {o.orderDate || 'N/A'}
                                                        </div>
                                                        <div className={`mt-0.5 ${o.deliveryDate ? '' : 'text-slate-400'}`}>
                                                            <DateTag label="Del:" on={dateParts.del} onToggle={() => toggleDatePart('del')} active={idx === 0} /> {o.deliveryDate || 'N/A'}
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
                                                        <div>{o.createdBy || o.sr || 'N/A'}</div>
                                                        {o.createdBy && o.createdByRole && (
                                                            <div className="text-[11px] font-semibold text-violet-600 mt-0.5">({o.createdByRole})</div>
                                                        )}
                                                        {getCreatorPhone(o) && (
                                                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {getCreatorPhone(o)}
                                                            </div>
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
                                                    <td className="px-3 py-3 align-top text-center whitespace-nowrap text-xs font-semibold text-slate-700">
                                                        ৳{fmt(getSubTotal(o))}
                                                    </td>
                                                    <td className={`px-3 py-3 align-top text-center whitespace-nowrap text-xs font-semibold ${discount > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                        ৳{fmt(discount)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top">
                                                        <ExtraDropdown tags={extraTags(o)} />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-bold text-indigo-600">
                                                        ৳{fmt(getGrandTotal(o))}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <StatusPill status={status} />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {!showAll && (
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
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default WholesalesRepo;