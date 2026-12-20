import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaBoxOpen, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import { FiPhone, FiBriefcase } from 'react-icons/fi';
import { FaListUl, FaUndoAlt } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const round2 = (v) => Math.round(n(v) * 100) / 100;
const getStatus = (o) => (o.status === 'Delivered' ? 'Delivered' : 'New Order');
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

const PRINT_COL_KEYS = ['date', 'product', 'company', 'customer', 'qty', 'totalQty', 'totalPcs', 'sell', 'discount', 'total', 'status'];
const DEFAULT_PRINT_COLS = {
    date: true,
    product: true,
    company: true,
    customer: true,
    qty: true,
    totalQty: true,
    totalPcs: true,
    sell: true,
    discount: true,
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
    createdByRole: '',
    createdByUser: '',
    createdByUserId: '',
    deliveredBy: '',
    deliveredById: '',
    route: '',
    status: '',
};

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const TONES = {
    orange: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    emerald: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    violet: { l: 'text-violet-500', v: 'text-violet-700', c: 'bg-violet-50 text-violet-600' },
};

// 0 hole bad dibe: "2 Bundle", "2 Bundle 5 Pcs"
const qtyText = (q, unit, subUnit, parentMode) => {
    const [u, s, p] = q;
    const parts = [];
    if (u > 0) parts.push(`${u} ${unit || 'Unit'}`);
    if (parentMode && s > 0) parts.push(`${s} ${subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const showMainOf = (r) => r.kind === 'main' && (r.main[3] > 0 || r.free[3] === 0);

const QtyRow = ({ label, tone, q, unit, subUnit, parentMode, showLabel = true }) => {
    const c = TONES[tone];
    return (
        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
            {showLabel && (
                <span className={`text-[9px] font-extrabold uppercase ${c.l}`}>{label}</span>
            )}
            <span className={`text-[11px] font-bold ${c.v}`}>
                {qtyText(q, unit, subUnit, parentMode)}
            </span>
            <span className={`rounded-full px-1 py-px text-[10px] font-extrabold ${c.c}`}>({fmt(q[3])})</span>
        </div>
    );
};

const StatusPill = ({ delivered }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${delivered ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
    >
        {delivered ? 'Delivered' : 'New Order'}
    </span>
);

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const OthersPill = () => (
    <span className="inline-flex items-center px-1.5 py-px rounded-full bg-amber-50 text-amber-700 text-[9.5px] font-bold whitespace-nowrap">
        Others Free
    </span>
);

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

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [res, uRes, cRes, coRes, pRes, rRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/user`),
                fetch(`${API}/customer`),
                fetch(`${API}/company`),
                fetch(`${API}/product`),
                fetch(`${API}/route`),
            ]);
            const data = await res.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const coData = await coRes.json().catch(() => []);
            const pData = await pRes.json().catch(() => []);
            const rData = await rRes.json().catch(() => []);
            setRoutes(Array.isArray(rData) ? rData : []);
            setUsers(Array.isArray(uData) ? uData : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setCompanies(Array.isArray(coData) ? coData : []);
            setProducts(Array.isArray(pData) ? pData : []);
            setOrders(Array.isArray(data) ? [...data].reverse() : []);
            fetch(`${API}/userRole`)
                .then((r) => r.json())
                .then((d) => setRoles(Array.isArray(d) ? d : []))
                .catch(() => { });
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
            ([k, v]) => v && !['companyContact', 'customerContact', 'createdByUserId', 'deliveredById'].includes(k)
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

    // ---------- Options (database থেকে: সব product / company / customer / SR / delivery man / route) ----------
    const productOpts = useMemo(
        () =>
            products
                .filter((p) => p.productName && p.isActive !== false)
                .map((p) => {
                    const ph = p.companyContact || getCompanyPhone(p.company);
                    return {
                        key: `p-${p._id}`,
                        title: p.productName.trim(),
                        sub: `🏢 ${p.company || 'N/A'}${ph ? ` | 📞 ${ph}` : ''}`,
                        value: { name: p.productName.trim(), company: (p.company || '').trim(), phone: ph },
                    };
                }),
        [products, getCompanyPhone]
    );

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

    const routeOpts = useMemo(() => {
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

    const companyOptions = useMemo(
        () =>
            companyItems
                .filter((it) => it.name.trim())
                .map((it) => ({
                    key: `co-${it._id}`,
                    title: it.name.trim(),
                    sub: it.phone ? `📞 ${it.phone}` : '',
                    value: { name: it.name.trim(), phone: it.phone },
                })),
        [companyItems]
    );

    const customerOptions = useMemo(
        () =>
            customerItems
                .filter((it) => it.name.trim())
                .map((it) => ({
                    key: `cu-${it._id}`,
                    title: it.name.trim(),
                    sub: it.phone ? `📞 ${it.phone}` : '',
                    value: { name: it.name.trim(), phone: it.phone },
                })),
        [customerItems]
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
        [rows, filters, directOnly, getCompanyPhone, getCustomerPhone]
    );

    // ---------- Pagination ----------
    const sortedRows = useMemo(() => (reversed ? [...filteredRows].reverse() : filteredRows), [filteredRows, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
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
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r.rowId));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRows;
    const printRows = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = { ...dateParts, pcs: printCols.totalPcs };

    const summaryMain = summaryRows.reduce((s, r) => s + r.main[3], 0);
    const summaryFree = summaryRows.reduce((s, r) => s + r.free[3], 0);
    const summaryQty = summaryRows.reduce((s, r) => s + r.totalQty, 0);
    const summaryDiscount = summaryRows.reduce((s, r) => s + r.disc, 0);
    const summaryTotal = summaryRows.reduce((s, r) => s + r.amount, 0);

    const handleInvoiceClick = (id) => navigate(`/sales-details/${id}`, { state: { fromReport: true } });

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaBoxOpen size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Product Wise Sales Report</h1>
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
                            <WhatsAppButton page="saleProductReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="saleProductReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                                <span className={labelCls}>Product</span>
                                <ComboBox
                                    value={filters.product}
                                    placeholder="Search or select product..."
                                    options={matchOpts(productOpts, filters.product)}
                                    emptyText="No product found"
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, product: v, company: '', companyContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({
                                            ...prev,
                                            product: o.value.name,
                                            company: o.value.company,
                                            companyContact: o.value.phone || '',
                                        }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, product: '', company: '', companyContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Company</span>
                                <ComboBox
                                    value={filters.company}
                                    placeholder="Search or select company..."
                                    options={matchOpts(companyOptions, filters.company)}
                                    emptyText="No company found"
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, company: v, companyContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({ ...prev, company: o.value.name, companyContact: o.value.phone || '' }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, company: '', companyContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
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
                                    options={matchOpts(routeOpts, filters.route)}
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
                            <span className="sm:hidden">Products</span>
                            <span className="hidden sm:inline">Product Sales Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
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
                            <span className={`${chip} bg-violet-50 text-violet-700`}>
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
                                            <PrintTh label="Product" on={printCols.product} onToggle={() => togglePrintCol('product')} />
                                            <PrintTh label="Company" on={printCols.company} onToggle={() => togglePrintCol('company')} />
                                            <PrintTh label="Customer" on={printCols.customer} onToggle={() => togglePrintCol('customer')} />
                                            <PrintTh label="Qty" align="text-center" on={printCols.qty} onToggle={() => togglePrintCol('qty')} />
                                            <PrintTh
                                                label="Total Qty"
                                                align="text-center"
                                                on={printCols.totalQty}
                                                onToggle={() => togglePrintCol('totalQty')}
                                                extra={
                                                    <button
                                                        type="button"
                                                        onClick={() => togglePrintCol('totalPcs')}
                                                        title={printCols.totalPcs ? 'Total Pcs print e ashbe - click kore bad din' : 'Total Pcs print e ashbe na (Qty te () e dekhabe) - click kore add korun'}
                                                        className={`ml-1 px-1.5 py-px rounded-full text-[10px] font-bold normal-case tracking-normal cursor-pointer select-none ${printCols.totalPcs ? 'bg-brand-50 text-brand-600' : 'bg-slate-100 text-slate-400'}`}
                                                    >
                                                        (P)
                                                    </button>
                                                }
                                            />
                                            <PrintTh
                                                label={
                                                    <>
                                                        Sell Price <span className="text-[9px] font-semibold normal-case text-slate-400">(Pcs)</span>
                                                    </>
                                                }
                                                align="text-center"
                                                on={printCols.sell}
                                                onToggle={() => togglePrintCol('sell')}
                                            />
                                            <PrintTh label="Discount" align="text-center" on={printCols.discount} onToggle={() => togglePrintCol('discount')} />
                                            <PrintTh label="Total" align="text-right" on={printCols.total} onToggle={() => togglePrintCol('total')} />
                                            <PrintTh label="Status" on={printCols.status} onToggle={() => togglePrintCol('status')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r) => {
                                            const o = r.order;
                                            const checked = selectedIds.includes(r.rowId);
                                            const qtyProps = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
                                            const cPhone = (r.companyContact || getCompanyPhone(r.company));
                                            const custPhone = (o.phone || getCustomerPhone(o.customer));
                                            return (
                                                <tr key={r.rowId} className={checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.rowId)}
                                                            aria-label="Select row"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-slate-400 hidden md:table-cell">{start + current.indexOf(r) + 1}</td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-[10px] md:text-xs text-slate-600">
                                                        <div className="font-medium">
                                                            <DateTag label="Ord:" on={dateParts.ord} onToggle={() => toggleDatePart('ord')} active={current[0] === r} /> {o.orderDate || 'N/A'}
                                                        </div>
                                                        <div className="mt-0.5">
                                                            {o.deliveryDate ? (
                                                                <span>
                                                                    <DateTag label="Del:" on={dateParts.del} onToggle={() => toggleDatePart('del')} active={current[0] === r} /> {o.deliveryDate}
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400">
                                                                    <DateTag label="Del:" on={dateParts.del} onToggle={() => toggleDatePart('del')} active={current[0] === r} /> N/A
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <div className="font-bold text-slate-800">{r.productName}</div>
                                                        <div className="flex items-center gap-1.5 mt-0.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleInvoiceClick(o._id)}
                                                                title="View Invoice"
                                                                className="font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer"
                                                            >
                                                                {o.invoiceNo || o.orderNo}
                                                            </button>
                                                            {r.kind === 'others' && <OthersPill />}
                                                        </div>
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
                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                            {showMainOf(r) && <QtyRow label="Main" tone="orange" q={r.main} showLabel={r.free[3] > 0} {...qtyProps} />}
                                                            {r.free[3] > 0 && <QtyRow label="Free" tone="emerald" q={r.free} {...qtyProps} />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <QtyRow label="Total" tone="violet" q={r.total} showLabel={false} {...qtyProps} />
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-center whitespace-nowrap text-xs font-semibold text-slate-600">
                                                        ৳{fmt(r.sellPrice)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-center whitespace-nowrap text-xs font-semibold text-rose-600">
                                                        ৳{fmt(r.disc)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap font-bold text-indigo-700">
                                                        ৳{fmt(r.amount)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <StatusPill delivered={getStatus(o) === 'Delivered'} />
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

export default SaleProductWiseRepo;