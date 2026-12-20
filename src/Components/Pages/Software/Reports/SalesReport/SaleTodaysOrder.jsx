import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaShoppingCart, FaMapMarkerAlt, FaTimes, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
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
    createdByRole: '',
    createdByUser: '',
    createdByUserId: '',
    deliveredBy: '',
    deliveredById: '',
    address: '',
};

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['date', 'customer', 'invoice', 'address', 'created', 'delivered', 'total', 'status'];
const DEFAULT_PRINT_COLS = {
    date: true,
    customer: true,
    invoice: true,
    address: true,
    created: true,
    delivered: true,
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

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const getTotal = (o) => n(o.payableAmount ?? o.grandTotal);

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

const AddressCell = ({ name, address, limit = 22, onView }) => {
    if (!address) return <span>N/A</span>;
    const long = address.length > limit;
    return (
        <span className="inline-flex items-center gap-1.5 max-w-full">
            <span className="truncate">{long ? `${address.slice(0, limit)}...` : address}</span>
            {long && (
                <button
                    type="button"
                    aria-label="View full address"
                    title="View full address"
                    onClick={() => onView({ name, address })}
                    className="shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer"
                >
                    <FaMapMarkerAlt size={10} />
                </button>
            )}
        </span>
    );
};

const SaleTodaysOrder = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [orders, setOrders] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [addressModal, setAddressModal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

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
            fetch(`${API}/userRole`)
                .then((r) => r.json())
                .then((d) => setRoles(Array.isArray(d) ? d : []))
                .catch(() => { });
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
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = Object.entries(filters).filter(
        ([k, v]) => v && !['customerContact', 'createdByUserId', 'deliveredById'].includes(k)
    ).length;

    const getPhoneByName = useCallback(
        (name) =>
            customers.find(
                (c) => (c.businessName || c.name || '').trim().toLowerCase() === (name || '').trim().toLowerCase()
            )?.contactNumber || '',
        [customers]
    );

    // ---------- Options (database থেকে: সব SR / delivery man / customer / address) ----------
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

    const getUserPhone = (id, name, role, direct) =>
        direct ||
        users.find((u) => id && String(u._id) === String(id))?.phone ||
        users.find((u) => u.role === role && (u.name || '').trim().toLowerCase() === (name || '').trim().toLowerCase())
            ?.phone ||
        '';
    const getCreatorPhone = (o) =>
        users.find((u) => o.createdById && String(u._id) === String(o.createdById))?.phone ||
        users.find((u) => o.srId && String(u._id) === String(o.srId))?.phone ||
        '';
    const getDeliveryPhone = (o) => getUserPhone(o.deliveredById, o.deliveredBy, 'Delivery Man', o.deliveredByPhone);

    const customerOptions = useMemo(
        () =>
            customers
                .map((c) => ({
                    key: `c-${c._id}`,
                    title: (c.businessName || c.name || '').trim(),
                    sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                    raw: { name: (c.businessName || c.name || '').trim(), phone: c.contactNumber || '' },
                }))
                .filter((o) => o.title),
        [customers]
    );

    const getCustomerAddr = (name) => {
        const c = customers.find(
            (x) => (x.businessName || x.name || '').trim().toLowerCase() === (name || '').trim().toLowerCase()
        );
        return c?.address || c?.shippingAddress || '';
    };
    const getAddr = (o) => o.shippingAddress || o.address || o.customerAddress || getCustomerAddr(o.customer) || '';

    const addressOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        customers.forEach((c) => {
            [c.address, c.shippingAddress].forEach((a) => {
                const v = String(a || '').trim();
                if (!v || seen.has(v)) return;
                seen.add(v);
                out.push({
                    key: `addr-${v}`,
                    title: v.length > 60 ? `${v.slice(0, 60)}...` : v,
                    sub: (c.businessName || c.name || '').trim(),
                    raw: v,
                });
            });
        });
        return out;
    }, [customers]);

    // Shudhu ajker date er New Order (direct sales na, delivered na)
    const todaysOrders = useMemo(
        () => orders.filter((o) => !o.directSales && o.status !== 'Delivered' && isToday(o.orderDate)),
        [orders]
    );

    const invoiceOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        todaysOrders.forEach((o) => {
            const v = String(o.invoiceNo || o.orderNo || '').trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({ key: `inv-${v}`, title: v, sub: o.customer || '', raw: v });
        });
        return out;
    }, [todaysOrders]);

    const filteredOrders = useMemo(
        () =>
            todaysOrders.filter((o) => {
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
                if (filters.address && !has(getAddr(o), filters.address)) return false;
                return true;
            }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [todaysOrders, filters, getPhoneByName, customers]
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

    const selectedRows = sortedRows.filter((o) => selectedIds.includes(o._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredOrders;
    const printRows = (isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current).map((o) => ({
        ...o,
        printInvoice: o.invoiceNo || o.orderNo || '',
        printPhone: o.phone || getPhoneByName(o.customer),
        printAddr: getAddr(o),
        printTotal: getTotal(o),
    }));

    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;

    const summaryTotal = summaryRows.reduce((s, o) => s + getTotal(o), 0);

    const handleInvoiceClick = (id) => navigate(`/sales-details/${id}`, { state: { fromReport: true } });

    const todayLabel = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });

    const NA = <span className="text-slate-300 font-semibold">N/A</span>;

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            {addressModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setAddressModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 sm:p-6 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaMapMarkerAlt size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">Address</h3>
                                    <p className="text-xs text-slate-500 truncate">{addressModal.name}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setAddressModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed break-words max-h-[50vh] overflow-y-auto">
                            {addressModal.address}
                        </div>
                        <button
                            type="button"
                            onClick={() => setAddressModal(null)}
                            className="w-full px-5 min-h-[44px] bg-brand-600 text-white text-sm font-semibold rounded-full cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaShoppingCart size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Todays Sale</h1>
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
                            <WhatsAppButton page="saleTodaysOrderReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="saleTodaysOrderReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                                <span className={labelCls}>Invoice / Order No</span>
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
                                <span className={labelCls}>Delivery Man</span>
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
                                <span className={labelCls}>Delivery Address</span>
                                <ComboBox
                                    value={filters.address}
                                    placeholder="Search or select address..."
                                    options={matchOpts(addressOptions, filters.address)}
                                    emptyText="No address found"
                                    onType={(v) => setFilter('address', v)}
                                    onPick={(o) => setFilter('address', o.raw)}
                                    onClear={() => setFilter('address', '')}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">New Orders</span>
                            <span className="hidden sm:inline">Todays New Orders</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredOrders.length} of {todaysOrders.length}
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
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>Today: {todayLabel}</span>
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-700'}`}>
                                {isSelectionMode ? 'Selected' : 'Orders'}: {summaryRows.length}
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
                    ) : filteredOrders.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">আজকের কোনো new order নেই!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((o, i) => {
                                    const total = getTotal(o);
                                    const phone = (o.phone || (o.phone || getPhoneByName(o.customer)));
                                    const addr = getAddr(o);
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
                                                    <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5 line-clamp-2 break-words">
                                                        📍 <AddressCell name={o.customer} address={addr} limit={30} onView={setAddressModal} />
                                                        {o.route && <span className="font-semibold text-sky-600"> ({o.route})</span>}
                                                    </p>
                                                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5 flex items-start gap-1.5 min-w-0">
                                                        <div className="min-w-0 max-w-[48%] shrink-0">
                                                            <p className="truncate">
                                                                <span className="uppercase text-slate-400 font-bold">By: </span>
                                                                {o.createdBy || o.sr || NA}
                                                                {o.createdBy && o.createdByRole && (
                                                                    <span className="ml-1 font-semibold text-violet-600">({o.createdByRole})</span>
                                                                )}
                                                            </p>
                                                            {getCreatorPhone(o) && (
                                                                <p className="text-slate-400 truncate">📞 {getCreatorPhone(o)}</p>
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
                                            <PrintTh label="Invoice" on={printCols.invoice} onToggle={() => togglePrintCol('invoice')} />
                                            <PrintTh label="Delivery Address" on={printCols.address} onToggle={() => togglePrintCol('address')} />
                                            <PrintTh label="Created By" on={printCols.created} onToggle={() => togglePrintCol('created')} />
                                            <PrintTh label="Delivery Man" on={printCols.delivered} onToggle={() => togglePrintCol('delivered')} />
                                            <PrintTh label="Total Amount" align="text-center" on={printCols.total} onToggle={() => togglePrintCol('total')} />
                                            <PrintTh label="Status" on={printCols.status} onToggle={() => togglePrintCol('status')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((o, i) => {
                                            const total = getTotal(o);
                                            const phone = (o.phone || (o.phone || getPhoneByName(o.customer)));
                                            return (
                                                <tr key={o._id || i} className={selectedIds.includes(o._id) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(o._id)}
                                                            onChange={() => handleSelectRow(o._id)}
                                                            aria-label="Select row"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-[10px] md:text-xs text-slate-600 font-medium">
                                                        Ord: {o.orderDate || 'N/A'}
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
                                                        <div className="truncate text-xs" title={getAddr(o)}>
                                                            <AddressCell name={o.customer} address={getAddr(o)} limit={24} onView={setAddressModal} />
                                                        </div>
                                                        {o.route && <div className="text-[11px] font-semibold text-sky-600 mt-0.5">({o.route})</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                        <div>{o.createdBy || o.sr || NA}</div>
                                                        {o.createdBy && o.createdByRole && (
                                                            <div className="text-[11px] font-semibold text-violet-600 mt-0.5">({o.createdByRole})</div>
                                                        )}
                                                        {getCreatorPhone(o) && (
                                                            <div className="text-[11px] text-slate-400 mt-0.5">📞 {getCreatorPhone(o)}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                        {o.deliveredBy || NA}
                                                        {o.deliveredBy && getDeliveryPhone(o) && (
                                                            <div className="text-[11px] text-slate-400 mt-0.5">📞 {getDeliveryPhone(o)}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-center font-bold text-indigo-700">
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

export default SaleTodaysOrder;