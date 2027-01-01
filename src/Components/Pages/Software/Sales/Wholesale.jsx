import React, { useState, useEffect, useRef, useMemo } from 'react';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaPlus, FaChevronDown, FaFilter, FaRedo, FaMapMarkerAlt, FaTimes, FaClock, FaEye, FaEdit, FaTrash, FaCheck, FaUndoAlt, FaEllipsisV } from 'react-icons/fa';
import { createPortal } from 'react-dom';
import useCan from '../../../../hooks/useCan';
import useUndoDelete from '../../../../hooks/useUndoDelete';
import { DateInput, ComboBox, PopStyle, RowMenu } from '../Product/ProductUi';
import { fmt, inputCls, labelCls, Pill, Pager, ListSkeleton, Empty } from '../Purchase/PurchaseUi';

const EXTRA_OPTIONS = ['Free', 'Others Free', 'Damage', 'Sales Return', 'Bulk Return', 'Previous Get', 'Previous Pay'];

const EXTRA_TONE = {
    Free: 'green',
    'Others Free': 'amber',
    Damage: 'rose',
    'Sales Return': 'orange',
    'Bulk Return': 'orange',
    'Previous Get': 'brand',
    'Previous Pay': 'rose',
};

const MOBILE_TAG = {
    brand: 'bg-brand-50 text-brand-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    orange: 'bg-orange-50 text-orange-700',
    slate: 'bg-slate-100 text-slate-600',
};

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    customer: '',
    customerContact: '',
    invoiceNo: '',
    createdByRole: '',
    createdByUser: '',
    createdByUserId: '',
    deliveredBy: '',
    address: '',
    route: '',
    status: '',
    deliveredById: '',
    due: '',
};

const parseToLocalDate = (dateStr) => {
    if (!dateStr) return null;
    const datePart = dateStr.split(',')[0].trim();
    if (datePart.includes('/')) {
        const [d, m, y] = datePart.split('/');
        if (!d || !m || !y) return null;
        return new Date(Number(y), Number(m) - 1, Number(d));
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(datePart)) {
        const [y, m, d] = datePart.split('-');
        return new Date(Number(y), Number(m) - 1, Number(d));
    }
    const parsed = new Date(datePart);
    return isNaN(parsed) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const getDue = (item) => {
    if (typeof item.due === 'number') return item.due;
    const total = item.payableAmount ?? item.grandTotal ?? 0;
    const paid = item.paidAmount ?? 0;
    const due = total - paid;
    return due > 0 ? due : 0;
};

const getStatus = (item) => item.status || item.deliveryStatus || 'New Order';
const isDelivered = (item) => getStatus(item) === 'Delivered';
const getPayable = (item) => Number(item.payableAmount ?? item.grandTotal) || 0;
const createdLabel = (item) =>
    item.createdBy ? `${item.createdBy}${item.createdByRole ? ` (${item.createdByRole})` : ''}` : item.sr || 'N/A';

const hasReturned = (item) =>
    (item.returnHistory || []).some(
        (r) =>
            (Number(r.totalReturnPcs) || 0) > 0 ||
            (Number(r.totalReturnFreeQty) || 0) > 0 ||
            (Number(r.totalReturnFreeItemsQty) || 0) > 0
    );

const getItemExtras = (item) => {
    const list = [];
    if (hasFreeQty(item)) list.push('Free');
    if ((item.freeItems || []).length > 0) list.push('Others Free');
    if ((item.damageItems || []).length > 0) list.push('Damage');
    if (hasReturned(item)) list.push('Sales Return');
    if ((item.returnItems || []).length > 0) list.push('Bulk Return');
    if (Number(item.previousBalanceAmount) > 0 && item.previousBalanceType === 'Due') list.push('Previous Get');
    if (Number(item.previousBalanceAmount) > 0 && item.previousBalanceType === 'Get') list.push('Previous Pay');
    return list;
};

const extraTags = (item) => getItemExtras(item).map((label) => ({ label, tone: EXTRA_TONE[label] }));

const hasFreeQty = (item) => (item.items || []).some((p) => (Number(p.freeQty) || 0) > 0);

const ExtraDropdown = ({ tags, compact = false }) => {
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
                className={`inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer ${compact ? 'px-2 py-0.5 text-[9px]' : 'px-1.5 py-0.5 text-xs'}`}
            >
                Extra
                <span className={`rounded-full bg-brand-50 text-brand-700 font-bold ${compact ? 'px-1 text-[8px]' : 'px-1.5 text-[10px]'}`}>{tags.length}</span>
                <FaChevronDown size={compact ? 7 : 9} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && createPortal(
                <div
                    style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom }}
                    className="z-[100] min-w-[150px] max-w-[220px] bg-white rounded-xl border border-slate-200 shadow-lg p-2 flex flex-col gap-1.5"
                >
                    {tags.map((t) => (
                        <Pill key={t.label} tone={t.tone}>{t.label}</Pill>
                    ))}
                </div>,
                document.body
            )}
        </div>
    );
};

const DotMenu = ({ items }) => {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ right: 0, top: 0, bottom: undefined });
    const btnRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        if (!open) return;
        const h = (e) => {
            if (btnRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
            setOpen(false);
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

    const toggle = () => {
        if (!open) {
            const r = btnRef.current.getBoundingClientRect();
            const h = items.length * 36 + 12;
            const up = r.bottom + h > window.innerHeight;
            setPos({
                right: Math.max(8, window.innerWidth - r.right),
                top: up ? undefined : r.bottom + 4,
                bottom: up ? window.innerHeight - r.top + 4 : undefined,
            });
        }
        setOpen((p) => !p);
    };

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                aria-label="Action"
                onClick={toggle}
                className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
                <FaEllipsisV size={12} />
            </button>
            {open && createPortal(
                <div
                    ref={menuRef}
                    style={{ position: 'fixed', right: pos.right, top: pos.top, bottom: pos.bottom }}
                    className="z-[100] min-w-[160px] bg-white rounded-xl border border-slate-200 shadow-lg py-1"
                >
                    {items.map((a) => (
                        <button
                            key={a.label}
                            type="button"
                            onClick={() => {
                                setOpen(false);
                                a.onClick();
                            }}
                            className={`w-full flex items-center gap-2.5 px-3 h-9 text-xs font-semibold text-left hover:bg-slate-50 cursor-pointer ${a.tone === 'rose' ? 'text-rose-600' : a.tone === 'emerald' ? 'text-emerald-600' : 'text-slate-700'}`}
                        >
                            {a.icon}
                            {a.label}
                        </button>
                    ))}
                </div>,
                document.body
            )}
        </>
    );
};

const renderReceived = (item) => {
    const payable = getPayable(item);
    let main;
    if (payable <= 0) main = <Pill tone="slate">No Bill</Pill>;
    else if (!isDelivered(item) || !item.paidAmount) main = <Pill tone="rose">Not Rec</Pill>;
    else
        main = (
            <span className="font-bold text-xs">
                <span className="text-emerald-600">৳{item.paidAmount}</span>
                <span className="text-rose-600"> ({getDue(item)})</span>
            </span>
        );
    return <div>{main}</div>;
};

const renderAmount = (item) => {
    const v = getPayable(item);
    return (
        <span className="font-bold text-brand-700 whitespace-nowrap">
            ৳{fmt(Math.abs(v))}
            {v < 0 && <span className="block text-[10px] font-bold text-rose-600">Payable</span>}
        </span>
    );
};

const Line = ({ label, value, cls = 'text-slate-800' }) => (
    <div className="flex items-center justify-between gap-4 text-xs">
        <span className="text-slate-500">{label}</span>
        <b className={cls}>{value}</b>
    </div>
);

const SumBox = ({ title, headCls, children }) => (
    <div className="rounded-xl border border-slate-200 overflow-hidden">
        <div className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide ${headCls}`}>{title}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2">{children}</div>
    </div>
);

const SumCol = ({ returned = false, children }) =>
    returned ? (
        <div className="p-3 space-y-1.5 bg-orange-50/60 border-t sm:border-t-0 sm:border-l border-dashed border-orange-200">
            <p className="text-[10px] font-bold uppercase text-orange-600">↩ Returned</p>
            {children}
        </div>
    ) : (
        <div className="p-3 space-y-1.5">{children}</div>
    );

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

const Wholesale = () => {
    const [allOrders, setOrders] = useState([]);
    const { isHidden, deleteWithUndo } = useUndoDelete();
    const orders = useMemo(() => allOrders.filter((o) => !isHidden(o._id)), [allOrders, isHidden]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const location = useLocation();
    const wsCan = useCan('wholesale');
    const srCan = useCan('sales_return');
    const coCan = useCan('create_order');
    const sdCan = useCan('sales_delivery');

    const showToast = (message, type = 'success') => (type === 'error' ? toast.error(message) : toast.success(message));
    const denyMsg = (what) => showToast(`আপনার ${what} করার অনুমতি নেই!`, 'error');

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [directOnly, setDirectOnly] = useState(false);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [addressModal, setAddressModal] = useState(null);

    const [selectedIds, setSelectedIds] = useState([]);
    const [isSummaryOpen, setIsSummaryOpen] = useState(false);

    const [multiReturnEnabled, setMultiReturnEnabled] = useState(false);
    useEffect(() => {
        fetch('http://localhost:5000/feature')
            .then((res) => res.json())
            .then((data) => setMultiReturnEnabled(data?.salesMultiReturn === true))
            .catch(() => setMultiReturnEnabled(false));
    }, [location.pathname]);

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

    const fetchOrders = async () => {
        try {
            const response = await fetch('http://localhost:5000/sales');
            const data = await response.json();
            setOrders([...data].reverse());
        } catch (error) {
            console.error('Error fetching orders:', error);
            showToast('Failed to load orders!', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchCustomers = async () => {
        try {
            const res = await fetch('http://localhost:5000/customer');
            setCustomers(await res.json());
        } catch (error) {
            console.error('Error fetching customers:', error);
        }
    };

    useEffect(() => {
        fetchOrders();
        fetchCustomers();
        fetch('http://localhost:5000/user')
            .then((res) => res.json())
            .then((data) => setUsers(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching users:', error));
        fetch('http://localhost:5000/route')
            .then((res) => res.json())
            .then((data) => setRoutes(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching routes:', error));
        fetch('http://localhost:5000/userRole')
            .then((res) => res.json())
            .then((data) => setRoles(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching roles:', error));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname]);

    // notification theke asha order highlight
    const [highlightId, setHighlightId] = useState(null);

    useEffect(() => {
        const qid = new URLSearchParams(location.search).get('order');
        const n = qid ? { type: 'order', id: qid } : location.state?.notif;
        if (n?.type !== 'order') return;
        setFilters(EMPTY_FILTERS);
        setExtraFilter([]);
        setDirectOnly(false);
        setHighlightId(String(n.id));
        fetchOrders();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.key]);

    useEffect(() => {
        if (!highlightId || loading) return;
        const idx = orders.findIndex((o) => String(o._id) === highlightId);
        if (idx < 0) return;
        setCurrentPage(Math.floor(idx / itemsPerPage) + 1);
        const scroll = setTimeout(() => {
            document.getElementById(`order-${highlightId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 200);
        const clear = setTimeout(() => setHighlightId(null), 6000);
        return () => {
            clearTimeout(scroll);
            clearTimeout(clear);
        };
    }, [highlightId, loading, orders]);

    const getCustomerName = (c) => c.businessName || c.name || '';
    const getPhoneByName = (name) =>
        customers.find((c) => getCustomerName(c).trim().toLowerCase() === (name || '').trim().toLowerCase())?.contactNumber || '';

    const getPhoneOf = (item) =>
        item.phone ||
        customers.find((c) => String(c._id) === String(item.customerId))?.contactNumber ||
        getPhoneByName(item.customer);
    const getUserPhone = (id) => users.find((u) => String(u._id) === String(id))?.phone || '';
    const getCreatorPhone = (item) => getUserPhone(item.createdById) || getUserPhone(item.srId);

    const getCustomerAddr = (name) => {
        const c = customers.find((x) => getCustomerName(x).trim().toLowerCase() === (name || '').trim().toLowerCase());
        return c?.address || c?.shippingAddress || '';
    };
    const getAddr = (item) =>
        item.shippingAddress || item.address || item.customerAddress || getCustomerAddr(item.customer) || '';

    // নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
    const customerOptions = (() => {
        const s = (filters.customer || '').toLowerCase();
        const exact = !!s && customers.some((c) => getCustomerName(c).toLowerCase() === s);
        return customers
            .filter((c) => exact || !s || getCustomerName(c).toLowerCase().includes(s) || String(c.contactNumber || '').toLowerCase().includes(s))
            .slice(0, 200)
            .map((c) => ({ key: c._id, title: getCustomerName(c), sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', raw: c }));
    })();

    const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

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

    const createdUserOptions = (() => {
        if (!showCreatedUser) return [];
        const s = (filters.createdByUser || '').toLowerCase();
        const list = users.filter((u) => roleKey(u.role) === roleKey(filters.createdByRole));
        const exact = !!s && list.some((u) => (u.name || '').toLowerCase() === s);
        return list
            .filter((u) => exact || !s || (u.name || '').toLowerCase().includes(s) || String(u.phone || '').toLowerCase().includes(s))
            .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', raw: u }));
    })();

    const dsrOptions = (() => {
        const s = (filters.deliveredBy || '').toLowerCase();
        const list = users.filter((u) => String(u.role || '').trim().toLowerCase() === 'delivery man');
        const exact = !!s && list.some((u) => (u.name || '').toLowerCase() === s);
        return list
            .filter((u) => exact || !s || (u.name || '').toLowerCase().includes(s) || String(u.phone || '').toLowerCase().includes(s))
            .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', raw: u }));
    })();

    const routeOptions = (() => {
        const s = (filters.route || '').toLowerCase();
        const list = routes
            .filter((r) => r.status !== 'Inactive' && r.isActive !== false)
            .map((r) => ({ key: r._id, title: (r.routeName || r.name || '').trim(), sub: '', raw: (r.routeName || r.name || '').trim() }))
            .filter((o) => o.title);
        const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
        return list.filter((o) => exact || !s || o.title.toLowerCase().includes(s));
    })();

    const invoiceOptions = (() => {
        const s = (filters.invoiceNo || '').toLowerCase();
        const exact = !!s && orders.some((o) => String(o.invoiceNo || o.orderNo || '').toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const o of orders) {
            const v = o.invoiceNo || o.orderNo;
            if (!v || seen.has(String(v))) continue;
            if (s && !exact && !String(v).toLowerCase().includes(s)) continue;
            seen.add(String(v));
            out.push({ key: `inv-${v}`, title: String(v), sub: o.customer || '', raw: String(v) });
        }
        return out.slice(0, 100);
    })();

    const addressOptions = (() => {
        const s = (filters.address || '').toLowerCase();
        const all = [];
        customers.forEach((c) => {
            [c.address, c.shippingAddress].forEach((a) => {
                const v = String(a || '').trim();
                if (v) all.push({ v, name: getCustomerName(c) });
            });
        });
        const exact = !!s && all.some((x) => x.v.toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const x of all) {
            if (seen.has(x.v)) continue;
            if (s && !exact && !x.v.toLowerCase().includes(s)) continue;
            seen.add(x.v);
            out.push({ key: `addr-${x.v}`, title: x.v.length > 60 ? `${x.v.slice(0, 60)}...` : x.v, sub: x.name, raw: x.v });
        }
        return out.slice(0, 100);
    })();

    const statusOptions = [
        { value: '', label: 'All' },
        { value: 'Delivered', label: 'Delivered' },
        { value: 'New Order', label: 'New Order' },
    ];
    const dueOptions = [
        { value: '', label: 'All' },
        { value: 'hasDue', label: 'Has Due' },
        { value: 'noDue', label: 'Fully Received' },
    ];

    const setF = (patch) => {
        setFilters((f) => ({ ...f, ...patch }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setF({ [e.target.name]: e.target.value });

    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setExtraFilter([]);
        setDirectOnly(false);
        setIsExtraOpen(false);
        setCurrentPage(1);
    };

    const handleToggleExtra = (opt) => {
        setExtraFilter((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
        setCurrentPage(1);
    };

    const activeCount =
        ['startDate', 'endDate', 'customer', 'invoiceNo', 'createdByRole', 'createdByUser', 'deliveredBy', 'address', 'route', 'status', 'due'].filter((k) => filters[k]).length +
        (directOnly ? 1 : 0) +
        (extraFilter.length > 0 ? 1 : 0);

    // ---------- actions ----------
    const handleEdit = (item) => {
        if (!wsCan.canEdit) return denyMsg('Edit');
        navigate('/create-order', { state: { order: item } });
    };
    const handleDelivery = (item) => {
        if (!sdCan.canEdit) return denyMsg('Delivery');
        navigate('/create-order', { state: { order: item, mode: 'delivery' } });
    };
    const handleReturn = (id) => {
        if (!srCan.canAdd) return denyMsg('Add');
        navigate(`/sales-return-details/${id}`);
    };
    const handleViewDetails = (id) => navigate(`/sales-details/${id}`);

    const handleDelete = (id) => {
        if (!wsCan.canDelete) return denyMsg('Delete');
        Swal.fire({
            title: 'Are you sure?',
            text: 'This order will be deleted!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#4a58e6',
            cancelButtonColor: '#e11d48',
            confirmButtonText: 'Yes, delete it!',
        }).then((result) => {
            if (!result.isConfirmed) return;
            const target = allOrders.find((o) => o._id === id);
            const invoice = target?.invoiceNo || target?.orderNo;
            setSelectedIds((prev) => prev.filter((x) => x !== id));
            deleteWithUndo({
                id,
                name: invoice ? `#${invoice}` : 'Order',
                request: async () => {
                    const response = await fetch(`http://localhost:5000/sales/${id}`, { method: 'DELETE' });
                    if (!response.ok) {
                        const data = await response.json().catch(() => ({}));
                        throw { response: { data } };
                    }
                },
                onSuccess: () => setOrders((prev) => prev.filter((o) => o._id !== id)),
                errorMessage: 'Failed to delete order!',
            });
        });
    };

    const menuItems = (item) => {
        const delivered = isDelivered(item);
        return [
            { label: 'View Details', icon: <FaEye size={12} />, tone: 'emerald', onClick: () => handleViewDetails(item._id) },
            {
                label: 'Return',
                icon: <FaUndoAlt size={12} />,
                hidden: !(delivered && (multiReturnEnabled || (item.returnHistory || []).length === 0)),
                onClick: () => handleReturn(item._id),
            },
            { label: 'Delivery', icon: <FaCheck size={12} />, tone: 'emerald', hidden: delivered, onClick: () => handleDelivery(item) },
            { label: 'Edit', icon: <FaEdit size={12} />, hidden: hasReturned(item), onClick: () => handleEdit(item) },
            { label: 'Delete', icon: <FaTrash size={12} />, tone: 'rose', onClick: () => handleDelete(item._id) },
        ].filter((a) => !a.hidden);
    };

    // ---------- filtering ----------
    const filteredOrders = orders.filter((item) => {
        if (directOnly && !item.directSales) return false;
        if (filters.startDate || filters.endDate) {
            const orderDateObj = parseToLocalDate(item.orderDate);
            if (!orderDateObj) return false;
            if (filters.startDate) {
                const s = parseToLocalDate(filters.startDate);
                if (s && orderDateObj < s) return false;
            }
            if (filters.endDate) {
                const e = parseToLocalDate(filters.endDate);
                if (e && orderDateObj > e) return false;
            }
        }
        if (filters.customer && !item.customer?.toLowerCase().includes(filters.customer.toLowerCase())) return false;
        if (filters.customerContact) {
            const phone = getPhoneOf(item);
            if (phone && phone !== filters.customerContact) return false;
        }
        if (filters.invoiceNo) {
            const inv = (item.invoiceNo || item.orderNo || '').toLowerCase();
            if (!inv.includes(filters.invoiceNo.toLowerCase())) return false;
        }
        if (filters.createdByRole) {
            if (roleKey(item.createdByRole) !== roleKey(filters.createdByRole)) return false;
            if (roleKey(filters.createdByRole) !== 'superadmin') {
                if (filters.createdByUserId) {
                    if (String(item.createdById) !== String(filters.createdByUserId)) return false;
                } else if (filters.createdByUser && !String(item.createdBy || '').toLowerCase().includes(filters.createdByUser.toLowerCase())) {
                    return false;
                }
            }
        }
        if (filters.deliveredById) {
            if (String(item.deliveredById) !== String(filters.deliveredById)) return false;
        } else if (filters.deliveredBy && !item.deliveredBy?.toLowerCase().includes(filters.deliveredBy.toLowerCase())) return false;
        if (filters.address) {
            const addr = (getAddr(item) || '').toLowerCase();
            if (!addr.includes(filters.address.toLowerCase())) return false;
        }
        if (filters.route && !item.route?.toLowerCase().includes(filters.route.toLowerCase())) return false;
        if (filters.status === 'Delivered' && !isDelivered(item)) return false;
        if (filters.status === 'New Order' && isDelivered(item)) return false;
        if (filters.due) {
            const dueAmt = getDue(item);
            const delivered = isDelivered(item);
            if (filters.due === 'hasDue' && (!delivered || dueAmt <= 0)) return false;
            if (filters.due === 'noDue' && (!delivered || !item.paidAmount || dueAmt > 0)) return false;
        }
        if (extraFilter.length > 0) {
            const itemExtras = getItemExtras(item);
            if (!extraFilter.some((opt) => itemExtras.includes(opt))) return false;
        }
        return true;
    });

    const totalPages = Math.ceil(filteredOrders.length / itemsPerPage) || 1;
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentOrders = filteredOrders.slice(indexOfFirstItem, indexOfLastItem);

    const isAllSelected = currentOrders.length > 0 && currentOrders.every((i) => selectedIds.includes(i._id));
    const handleSelectAll = () => {
        const ids = currentOrders.map((i) => i._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    // ---------- summary ----------
    const selectedRows = filteredOrders.filter((i) => selectedIds.includes(i._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredOrders;

    const totalPayable = summaryRows.reduce((s, i) => s + getPayable(i), 0);
    const totalPaid = summaryRows.reduce((s, i) => s + (Number(i.paidAmount) || 0), 0);
    const totalDue = summaryRows.reduce((s, i) => s + getDue(i), 0);
    const sumBy = (rows, listKey, field) =>
        rows.reduce((s, i) => s + (i[listKey] || []).reduce((ss, it) => ss + (Number(it[field]) || 0), 0), 0);

    const totalMainQty = summaryRows.reduce(
        (s, i) => s + (i.items || []).reduce((ss, it) => ss + (Number(it.totalPcs ?? it.totalQty) || 0), 0),
        0
    );
    const totalMainFreeQty = sumBy(summaryRows, 'items', 'freeQty');
    const totalOthersFreeQty = sumBy(summaryRows, 'freeItems', 'totalQty');
    const totalDamageQty = sumBy(summaryRows, 'damageItems', 'totalQty');
    const totalDamageFreeQty = sumBy(summaryRows, 'damageItems', 'freeQty');
    const totalDamageAmount = sumBy(summaryRows, 'damageItems', 'itemTotal') || sumBy(summaryRows, 'damageItems', 'subtotal');
    const totalRetProdQty = sumBy(summaryRows, 'returnItems', 'totalQty');
    const totalRetProdFreeQty = sumBy(summaryRows, 'returnItems', 'freeQty');
    const totalRetProdAmount = sumBy(summaryRows, 'returnItems', 'itemTotal') || sumBy(summaryRows, 'returnItems', 'subtotal');

    const sumRet = (rows, field) =>
        rows.reduce((s, i) => s + (i.returnHistory || []).reduce((ss, r) => ss + (Number(r[field]) || 0), 0), 0);
    const retMainQty = sumRet(summaryRows, 'totalReturnPcs');
    const retMainFree = sumRet(summaryRows, 'totalReturnFreeQty');
    const retMainAmount = sumRet(summaryRows, 'totalReturnAmount');
    const retOthersQty = sumRet(summaryRows, 'totalReturnFreeItemsQty');

    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <PopStyle />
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
            <div className="max-w-none mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Wholesale Management</h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Manage and track all wholesale sales orders</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => (coCan.canAdd ? navigate('/create-order') : denyMsg('Add'))}
                        className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 w-full sm:w-auto cursor-pointer"
                    >
                        <FaPlus size={12} /> New Order
                    </button>
                </div>

                {/* Filter */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setFiltersOpen((v) => !v)}
                            aria-expanded={filtersOpen}
                            className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" /> Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-bold">
                                    {activeCount}
                                </span>
                            )}
                            <span className="text-xs font-medium text-brand-600">
                                {filtersOpen ? 'Hide' : 'Show'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="inline-flex items-center gap-1.5 min-h-[36px] text-xs bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 px-3 rounded-full font-semibold cursor-pointer"
                        >
                            <FaRedo size={10} /> Clear All
                        </button>
                    </div>

                    <div className={`${filtersOpen ? 'block' : 'hidden'} mt-4 pt-4 border-t border-slate-100`}>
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
                                    options={customerOptions}
                                    emptyText="No customer found"
                                    onType={(v) => setF({ customer: v, customerContact: '' })}
                                    onPick={(o) => setF({ customer: getCustomerName(o.raw), customerContact: o.raw.contactNumber || '' })}
                                    onClear={() => setF({ customer: '', customerContact: '' })}
                                />
                            </div>
                            <div>
                                <div className="flex items-center justify-between">
                                    <span className={labelCls}>Invoice / Order No</span>
                                    <label className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={directOnly}
                                            onChange={(e) => {
                                                setDirectOnly(e.target.checked);
                                                setCurrentPage(1);
                                            }}
                                            className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
                                        />
                                        Direct
                                    </label>
                                </div>
                                <ComboBox
                                    value={filters.invoiceNo}
                                    placeholder="Search or select invoice..."
                                    options={invoiceOptions}
                                    emptyText="No invoice found"
                                    onType={(v) => setF({ invoiceNo: v })}
                                    onPick={(o) => setF({ invoiceNo: o.raw })}
                                    onClear={() => setF({ invoiceNo: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Created By</span>
                                <SelectBox
                                    value={filters.createdByRole}
                                    options={createdByRoleOptions}
                                    onChange={(v) => setF({ createdByRole: v, createdByUser: '', createdByUserId: '' })}
                                    placeholder="All"
                                />
                            </div>
                            {showCreatedUser && (
                                <div>
                                    <span className={labelCls}>{filters.createdByRole} Name</span>
                                    <ComboBox
                                        value={filters.createdByUser}
                                        placeholder={`Search or select ${filters.createdByRole}...`}
                                        options={createdUserOptions}
                                        emptyText={`No ${filters.createdByRole} found`}
                                        onType={(v) => setF({ createdByUser: v, createdByUserId: '' })}
                                        onPick={(o) => setF({ createdByUser: o.raw.name, createdByUserId: o.raw._id })}
                                        onClear={() => setF({ createdByUser: '', createdByUserId: '' })}
                                    />
                                </div>
                            )}
                            <div>
                                <span className={labelCls}>Delivery Man</span>
                                <ComboBox
                                    value={filters.deliveredBy}
                                    placeholder="Search or select delivery man..."
                                    options={dsrOptions}
                                    emptyText="No delivery man found"
                                    onType={(v) => setF({ deliveredBy: v, deliveredById: '' })}
                                    onPick={(o) => setF({ deliveredBy: o.raw.name, deliveredById: o.raw._id })}
                                    onClear={() => setF({ deliveredBy: '', deliveredById: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Address</span>
                                <ComboBox
                                    value={filters.address}
                                    placeholder="Search or select address..."
                                    options={addressOptions}
                                    emptyText="No address found"
                                    onType={(v) => setF({ address: v })}
                                    onPick={(o) => setF({ address: o.raw })}
                                    onClear={() => setF({ address: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Route</span>
                                <ComboBox
                                    value={filters.route}
                                    placeholder="Search or select route..."
                                    options={routeOptions}
                                    emptyText="No route found"
                                    onType={(v) => setF({ route: v })}
                                    onPick={(o) => setF({ route: o.raw })}
                                    onClear={() => setF({ route: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Status</span>
                                <SelectBox value={filters.status} options={statusOptions} onChange={(v) => setF({ status: v })} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Due Status</span>
                                <SelectBox value={filters.due} options={dueOptions} onChange={(v) => setF({ due: v })} placeholder="All" />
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

                {/* Summary */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                            <Pill tone={isSelectionMode ? 'rose' : 'brand'}>{isSelectionMode ? 'Selected' : 'Showing'}</Pill>
                            <span className="text-sm text-slate-600">
                                Rows: <b className="text-slate-800">{summaryRows.length}</b>
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {isSelectionMode && (
                                <button type="button" onClick={() => setSelectedIds([])} className="h-9 px-3 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                                    Clear Selection
                                </button>
                            )}
                            <button type="button" onClick={() => setIsSummaryOpen((p) => !p)} className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer">
                                {isSummaryOpen ? 'Hide Details' : 'Show Details'}
                                <FaChevronDown size={10} className={`transition-transform ${isSummaryOpen ? 'rotate-180' : ''}`} />
                            </button>
                        </div>
                    </div>

                    {isSummaryOpen && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-3">
                            <SumBox title="Main Product" headCls="bg-brand-50 text-brand-700">
                                <SumCol>
                                    <Line label="Total Qty" value={fmt(totalMainQty)} cls="text-brand-700" />
                                    <Line label={totalPayable < 0 ? 'Payable Amount' : 'Receivable Amount'} value={`৳${fmt(Math.abs(totalPayable))}`} cls="text-brand-700" />
                                    <Line label="Received" value={`৳${fmt(totalPaid)}`} cls="text-emerald-600" />
                                    <Line label="Due" value={`৳${fmt(totalDue)}`} cls="text-rose-600" />
                                    <Line label="Free Qty" value={fmt(totalMainFreeQty)} cls="text-emerald-600" />
                                </SumCol>
                                <SumCol returned>
                                    <Line label="Qty" value={fmt(retMainQty)} cls="text-orange-600" />
                                    <Line label="Free Qty" value={fmt(retMainFree)} cls="text-emerald-600" />
                                    <Line label="Amount" value={`৳${fmt(retMainAmount)}`} cls="text-orange-600" />
                                </SumCol>
                            </SumBox>
                            <SumBox title="Others Free" headCls="bg-amber-50 text-amber-700">
                                <SumCol>
                                    <Line label="Order Qty" value={fmt(totalOthersFreeQty)} cls="text-amber-600" />
                                </SumCol>
                                <SumCol returned>
                                    <Line label="Qty" value={fmt(retOthersQty)} cls="text-orange-600" />
                                </SumCol>
                            </SumBox>
                            <SumBox title="Damage Product" headCls="bg-rose-50 text-rose-700">
                                <SumCol>
                                    <Line label="Qty" value={fmt(totalDamageQty)} cls="text-rose-600" />
                                    <Line label="Free Qty" value={fmt(totalDamageFreeQty)} cls="text-emerald-600" />
                                    <Line label="Amount" value={`৳${fmt(totalDamageAmount)}`} cls="text-rose-600" />
                                </SumCol>
                            </SumBox>
                            <SumBox title="Return Product" headCls="bg-orange-50 text-orange-700">
                                <SumCol>
                                    <Line label="Qty" value={fmt(totalRetProdQty)} cls="text-orange-600" />
                                    <Line label="Free Qty" value={fmt(totalRetProdFreeQty)} cls="text-emerald-600" />
                                    <Line label="Amount" value={`৳${fmt(totalRetProdAmount)}`} cls="text-orange-600" />
                                </SumCol>
                            </SumBox>
                        </div>
                    )}
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    {loading ? (
                        <ListSkeleton />
                    ) : filteredOrders.length === 0 ? (
                        <Empty text="No orders found!" />
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentOrders.map((item, index) => {
                                    const sel = selectedIds.includes(item._id);
                                    const tags = extraTags(item);
                                    const delivered = isDelivered(item);
                                    const phone = getPhoneOf(item);
                                    const addr = getAddr(item) || 'N/A';
                                    return (
                                        <div
                                            key={item._id || index}
                                            className={`relative rounded-xl border pl-3 pr-2 py-1.5 shadow-sm ${sel ? 'border-brand-300 bg-brand-50/60' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${delivered ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                            <div className="flex items-center gap-2 min-w-0 mb-px">
                                                <input
                                                    type="checkbox"
                                                    checked={sel}
                                                    onChange={() => handleSelectRow(item._id)}
                                                    aria-label="Select row"
                                                    className="shrink-0 w-4 h-4 accent-brand-600 cursor-pointer"
                                                />
                                                <p className="shrink-0 max-w-[62%] font-bold text-[13px] text-brand-700 truncate leading-tight">{item.customer}</p>
                                                <button
                                                    type="button"
                                                    onClick={() => handleViewDetails(item._id)}
                                                    className="ml-auto min-w-[28px] truncate text-[10px] font-semibold text-slate-600 bg-slate-100 rounded-full px-1.5 py-px leading-tight cursor-pointer"
                                                >
                                                    #{item.invoiceNo || item.orderNo}
                                                </button>
                                                <RowMenu compact items={menuItems(item)} />
                                            </div>
                                            {(phone || item.route) && (
                                                <p className="text-[10px] text-slate-500 leading-tight truncate mb-0.5">
                                                    {phone && <>📞 {phone}</>}
                                                    {item.route ? ` (${item.route})` : ''}
                                                </p>
                                            )}
                                            <div className="flex items-stretch gap-2">
                                                {/* Left: dates + extra/status */}
                                                <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                                                    <div className="space-y-0.5 min-w-0">
                                                        <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                            <span className="uppercase text-slate-400 text-[9px]">Ord: </span>
                                                            <span className="font-normal">{item.orderDate || 'N/A'}</span>
                                                        </p>
                                                        <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                            <span className="uppercase text-slate-400 text-[9px]">Del: </span>
                                                            <span className="font-normal">{item.deliveryDate || <span className="text-amber-600 font-normal">Not Del</span>}</span>
                                                        </p>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1 min-w-0">
                                                        {tags.length > 0 && <ExtraDropdown tags={tags} compact />}
                                                        <span className={`shrink-0 px-1.5 py-px rounded-full text-[9px] font-bold leading-tight ${delivered ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                                                            {getStatus(item)}
                                                        </span>
                                                        {item.directSales && (
                                                            <span className={`shrink-0 px-1.5 py-px rounded-full text-[9px] font-semibold leading-tight whitespace-nowrap ${MOBILE_TAG.green}`}>
                                                                ⚡ Direct
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Right: total + received + address + SR/DSR */}
                                                <div className="shrink-0 w-[128px] flex flex-col items-end justify-between gap-1">
                                                    <div className="w-full space-y-px">
                                                        <div className="flex items-center justify-between rounded bg-brand-50 px-1.5 py-px leading-none">
                                                            <span className="text-[8px] font-semibold text-brand-400">TOTAL</span>
                                                            <span className="text-[10px] text-right [&_*]:!text-[10px] [&_*]:!font-semibold">{renderAmount(item)}</span>
                                                        </div>
                                                        <div className="flex items-center justify-between gap-1 rounded bg-slate-50 px-1.5 py-px leading-none">
                                                            <span className="text-[8px] font-semibold text-slate-400">RECV</span>
                                                            <span className="text-[9.5px] text-right [&_*]:!text-[9.5px] [&_*]:!font-semibold">{renderReceived(item)}</span>
                                                        </div>
                                                    </div>
                                                    <div className="w-full text-right space-y-px">
                                                        <p className="text-[9.5px] text-slate-500 leading-tight line-clamp-2 break-words">
                                                            📍 <AddressCell name={item.customer} address={getAddr(item)} limit={22} onView={setAddressModal} />
                                                        </p>
                                                        <div className="text-[9.5px] text-slate-500 leading-tight space-y-px">
                                                            <p className="truncate">
                                                                <span className="uppercase text-slate-400 text-[8px]">BY: </span>{createdLabel(item)}
                                                            </p>
                                                            {getCreatorPhone(item) && (
                                                                <p className="truncate text-slate-400">📞 {getCreatorPhone(item)}</p>
                                                            )}
                                                            <p className="truncate">
                                                                <span className="uppercase text-slate-400 text-[8px]">DSR: </span>{item.deliveredBy || 'N/A'}
                                                            </p>
                                                            {getUserPhone(item.deliveredById) && (
                                                                <p className="truncate text-slate-400">📞 {getUserPhone(item.deliveredById)}</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="block w-full min-w-0 overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-xs [&_th]:!text-center [&_td]:!text-center [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap [&_th]:!px-1 [&_td]:!px-1 [&_th]:!py-1.5 [&_td]:!py-1.5">
                                    <thead className="bg-slate-50 text-slate-600 uppercase tracking-wide">
                                        <tr>
                                            <th className="w-10 px-3 py-3 text-center">
                                                <input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} aria-label="Select all" className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                            </th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Address</th>
                                            <th className="px-3 py-3">Created</th>
                                            <th className="px-3 py-3">Delivered</th>
                                            <th className="px-3 py-3">Total</th>
                                            <th className="px-3 py-3">Rec (Due)</th>
                                            <th className="px-3 py-3">Extra</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-3 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {currentOrders.map((item, index) => {
                                            const sel = selectedIds.includes(item._id);
                                            const tags = extraTags(item);
                                            const delivered = isDelivered(item);
                                            const phone = getPhoneOf(item);
                                            return (
                                                <tr key={item._id || index} id={`order-${item._id}`} className={`align-middle ${highlightId === String(item._id) ? 'bg-amber-100 outline outline-2 -outline-offset-2 outline-amber-400' : sel ? 'bg-brand-50/60' : 'hover:bg-slate-50'}`}>
                                                    <td className="text-center">
                                                        <input type="checkbox" checked={sel} onChange={() => handleSelectRow(item._id)} aria-label="Select row" className="w-3.5 h-3.5 accent-brand-600 cursor-pointer" />
                                                    </td>
                                                    <td>
                                                        <div className="flex items-center justify-center gap-0.5 text-[11px] text-orange-600 font-semibold">
                                                            <FaClock className="text-orange-500" size={10} />
                                                            Ord: {item.orderDate || 'N/A'}
                                                        </div>
                                                        <div className={`text-[11px] font-semibold mt-0.5 ${item.deliveryDate ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                            {item.deliveryDate ? `Del: ${item.deliveryDate}` : 'Not Del'}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div className="font-bold text-slate-800">{item.customer}</div>
                                                        {phone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td>
                                                        <button type="button" onClick={() => handleViewDetails(item._id)} className="inline-block bg-brand-50 text-brand-700 px-1 py-0.5 rounded-md text-xs font-semibold hover:underline cursor-pointer">
                                                            {item.invoiceNo || item.orderNo}
                                                        </button>
                                                        {item.directSales && (
                                                            <div className="mt-0.5">
                                                                <Pill tone="green">⚡ Direct</Pill>
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="text-xs text-slate-600">
                                                        <div title={getAddr(item)}>
                                                            <AddressCell name={item.customer} address={getAddr(item)} limit={16} onView={setAddressModal} />
                                                        </div>
                                                        {item.route && <div className="text-[11px] font-semibold text-sky-600 mt-0.5">({item.route})</div>}
                                                    </td>
                                                    <td className="text-xs text-slate-600">
                                                        <div>{item.createdBy || item.sr || 'N/A'}</div>
                                                        {item.createdBy && item.createdByRole && <div className="text-[11px] font-semibold text-violet-600">({item.createdByRole})</div>}
                                                        {getCreatorPhone(item) && <div className="text-[11px] text-slate-400">📞 {getCreatorPhone(item)}</div>}
                                                    </td>
                                                    <td className="text-xs text-slate-600">
                                                        <div>{item.deliveredBy || 'N/A'}</div>
                                                        {getUserPhone(item.deliveredById) && <div className="text-[11px] text-slate-400">📞 {getUserPhone(item.deliveredById)}</div>}
                                                    </td>
                                                    <td>{renderAmount(item)}</td>
                                                    <td>{renderReceived(item)}</td>
                                                    <td>
                                                        <ExtraDropdown tags={tags} />
                                                    </td>
                                                    <td>
                                                        <Pill tone={delivered ? 'green' : 'rose'}>
                                                            {delivered ? 'Del' : getStatus(item) === 'New Order' ? 'New Ord' : getStatus(item)}
                                                        </Pill>
                                                    </td>
                                                    <td className="text-center">
                                                        <DotMenu items={menuItems(item)} />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <Pager
                                page={currentPage}
                                totalPages={totalPages}
                                onChange={handlePageChange}
                                from={indexOfFirstItem + 1}
                                to={Math.min(indexOfLastItem, filteredOrders.length)}
                                total={filteredOrders.length}
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Wholesale;