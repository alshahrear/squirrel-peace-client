import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaPlus, FaChevronDown, FaFilter, FaRedo, FaClock, FaEye, FaEdit, FaTrash } from 'react-icons/fa';
import useCan from '../../../../hooks/useCan';
import { DateInput, ComboBox, PopStyle, RowMenu } from '../Product/ProductUi';
import { fmt, inputCls, labelCls, Pill, Pager, ListSkeleton, Empty } from '../Purchase/PurchaseUi';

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

const buildLines = (row, unitKey, subKey, pcsKey, totalKey) => {
    const lines = [];
    (row.items || []).forEach((it) => {
        const u = Number(it[unitKey]) || 0;
        const s = Number(it[subKey]) || 0;
        const p = Number(it[pcsKey]) || 0;
        const t = Number(it[totalKey]) || 0;
        if (u <= 0 && s <= 0 && p <= 0 && t <= 0) return;
        lines.push({
            unitLabel: it.unit || 'Unit',
            subLabel: it.subUnit || 'Sub',
            isParent: it.parentMode === true,
            unitQty: u,
            subQty: s,
            pcsQty: p,
            totalQty: t,
        });
    });
    return lines;
};

const formatLine = (ln) => {
    const parts = [];
    if (ln.unitQty > 0) parts.push(`${ln.unitQty} ${ln.unitLabel}`);
    if (ln.isParent && ln.subQty > 0) parts.push(`${ln.subQty} ${ln.subLabel}`);
    parts.push(`${ln.pcsQty} Pcs`);
    return parts.join(' ');
};

const renderLines = (lines, totalColor) => {
    if (!lines || lines.length === 0) {
        return (
            <div>
                0 Pcs <span className={`text-xs ml-1 font-bold ${totalColor}`}>(Total: 0)</span>
            </div>
        );
    }
    return lines.map((ln, i) => (
        <div key={i}>
            {formatLine(ln)} <span className={`text-xs ml-1 font-bold ${totalColor}`}>(Total: {ln.totalQty})</span>
        </div>
    ));
};

const buildQtyInfo = (rows, unitKey, subKey, pcsKey, totalKey) => {
    const map = {};
    let total = 0;
    rows.forEach((r) => {
        buildLines(r, unitKey, subKey, pcsKey, totalKey).forEach((ln) => {
            const key = `${ln.unitLabel}|${ln.isParent ? ln.subLabel : ''}`;
            if (!map[key]) map[key] = { ...ln, unitQty: 0, subQty: 0, pcsQty: 0, totalQty: 0 };
            map[key].unitQty += ln.unitQty;
            map[key].subQty += ln.subQty;
            map[key].pcsQty += ln.pcsQty;
            map[key].totalQty += ln.totalQty;
            total += ln.totalQty;
        });
    });
    return { lines: Object.values(map), total };
};

const QtyBox = ({ title, titleCls, info, totalCls }) => (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <div className={`text-[10px] font-bold uppercase ${titleCls}`}>{title}</div>
        <div className="text-sm font-bold text-slate-800 mt-0.5">
            {info.lines.length === 0
                ? '0 Pcs'
                : info.lines.map((ln, i) => (
                    <div key={i}>
                        {formatLine(ln)} <span className={`text-xs font-bold ${totalCls}`}>(Total: {fmt(ln.totalQty)})</span>
                    </div>
                ))}
            {info.lines.length > 1 && <div className={`text-xs font-bold mt-0.5 ${totalCls}`}>Grand Total: {fmt(info.total)}</div>}
        </div>
    </div>
);

const qtyRow = (label, lines, cls, totCls) => {
    if (!lines || lines.length === 0) return null;
    return (
        <div className={`flex gap-1 text-[10px] leading-snug font-semibold ${cls}`}>
            <span className="uppercase text-slate-400 font-bold shrink-0">{label}:</span>
            <div className="min-w-0">{renderLines(lines, totCls)}</div>
        </div>
    );
};

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const splitQty = (total, perUnit, perSub, parentMode) => {
    if (perUnit > 0) {
        const u = Math.floor(total / perUnit);
        let rest = total - u * perUnit;
        let s = 0;
        if (parentMode && perSub > 0) {
            s = Math.floor(rest / perSub);
            rest -= s * perSub;
        }
        return [u, s, Math.round(rest * 100) / 100];
    }
    return [0, 0, total];
};

const TONES = {
    orange: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    emerald: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    violet: { l: 'text-violet-500', v: 'text-violet-700', c: 'bg-violet-50 text-violet-600' },
};

const qtyText = (q, unit, subUnit, parentMode) => {
    const [u, s, p] = q;
    const parts = [];
    if (u > 0) parts.push(`${u} ${unit || 'Unit'}`);
    if (parentMode && s > 0) parts.push(`${s} ${subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const QtyLine = ({ label, tone, q, unit, subUnit, parentMode, showLabel = true }) => {
    const c = TONES[tone];
    return (
        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
            {showLabel && <span className={`text-[9px] font-extrabold uppercase ${c.l}`}>{label}</span>}
            <span className={`text-[11px] font-bold ${c.v}`}>{qtyText(q, unit, subUnit, parentMode)}</span>
            <span className={`rounded-full px-1 py-px text-[10px] font-extrabold ${c.c}`}>({fmt(q[3])})</span>
        </div>
    );
};

const buildItemQty = (row) =>
    (row.items || [])
        .map((it) => {
            const main = [it.unitQty, it.subQty, it.pcsQty, it.totalQty].map((v) => Number(v) || 0);
            const free = [it.freeUnitQty, it.freeSubQty, it.freePcsQty, it.freeQty].map((v) => Number(v) || 0);
            const perSub = Number(it.pcsPerSub) || 0;
            const base = main[0] > 0 ? main : free;
            const perUnit =
                Number(it.pcsPerUnit) > 0
                    ? Number(it.pcsPerUnit)
                    : base[0] > 0
                        ? (base[3] - base[2] - base[1] * perSub) / base[0]
                        : 0;
            const all = main[3] + free[3];
            const parentMode = it.parentMode === true;
            return {
                main,
                free,
                total: [...splitQty(all, perUnit, perSub, parentMode), all],
                unit: it.unit,
                subUnit: it.subUnit,
                parentMode,
            };
        })
        .filter((q) => q.total[3] > 0);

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

const SalesBulkReturn = () => {
    const [returns, setReturns] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [sales, setSales] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const location = useLocation();
    const can = useCan('sales_bulk_return');

    const showToast = (message, type = 'success') => (type === 'error' ? toast.error(message) : toast.success(message));
    const denyMsg = (what) => showToast(`আপনার ${what} করার অনুমতি নেই!`, 'error');

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const EMPTY_FILTERS = {
        startDate: '',
        endDate: '',
        customer: '',
        customerContact: '',
        invoiceNo: '',
        collectedRole: '',
        collectedUser: '',
        collectedUserId: '',
    };
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [roles, setRoles] = useState([]);
    const [users, setUsers] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [isSummaryOpen, setIsSummaryOpen] = useState(false);

    const fetchReturns = async () => {
        try {
            const res = await fetch('http://localhost:5000/sales-bulk-return');
            const data = await res.json();
            setReturns([...data].reverse());
        } catch (error) {
            console.error(error);
            showToast('Failed to load bulk returns!', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchCustomers = async () => {
        try {
            const res = await fetch('http://localhost:5000/customer');
            const data = await res.json();
            setCustomers(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error(error);
        }
    };

    useEffect(() => {
        fetchReturns();
        fetchCustomers();
        fetch('http://localhost:5000/userRole')
            .then((res) => res.json())
            .then((data) => setRoles(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching roles:', error));
        fetch('http://localhost:5000/user')
            .then((res) => res.json())
            .then((data) => setUsers(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching users:', error));
        fetch('http://localhost:5000/sales')
            .then((res) => res.json())
            .then((d) => setSales(Array.isArray(d) ? d : []))
            .catch((error) => console.error(error));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname]);

    const getPhoneByName = (name) =>
        customers.find((c) => (c.businessName || '').trim().toLowerCase() === (name || '').trim().toLowerCase())?.contactNumber || '';
    const rowPhone = (item) => item.phone || getPhoneByName(item.customer);
    const getCollector = (item) => {
        if (item.fromSales) {
            const sale = sales.find((s) => String(s._id) === String(item.saleId));
            if (sale && sale.deliveredBy) {
                return { name: sale.deliveredBy, id: sale.deliveredById, role: 'Delivery Man' };
            }
        }
        return { name: item.collectedBy, id: item.collectedById, role: item.collectedByRole };
    };
    const getCollectorPhone = (item) => {
        const c = getCollector(item);
        const u =
            users.find((x) => c.id && String(x._id) === String(c.id)) ||
            users.find(
                (x) =>
                    c.name &&
                    String(x.name || '').trim().toLowerCase() === String(c.name).trim().toLowerCase() &&
                    (!c.role || roleKey(x.role) === roleKey(c.role))
            );
        return u?.phone || '';
    };

    const getAdjusted = (item) =>
        item.fromSales ? Number(sales.find((s) => String(s._id) === String(item.saleId))?.returnAdjustmentAmount) || 0 : 0;

    const customerOptions = (() => {
        const s = (filters.customer || '').toLowerCase();
        const exact = !!s && customers.some((c) => String(c.businessName || '').toLowerCase() === s);
        return customers
            .filter((c) => exact || !s || String(c.businessName || '').toLowerCase().includes(s) || String(c.contactNumber || '').toLowerCase().includes(s))
            .slice(0, 200)
            .map((c) => ({ key: c._id, title: c.businessName, sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', raw: c, value: c }));
    })();

    const invoiceOptions = (() => {
        const s = (filters.invoiceNo || '').toLowerCase();
        const exact = !!s && returns.some((r) => String(r.invoiceNo || '').toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const r of returns) {
            const v = String(r.invoiceNo || '');
            if (!v || seen.has(v)) continue;
            if (s && !exact && !v.toLowerCase().includes(s)) continue;
            seen.add(v);
            out.push({ key: `inv-${v}`, title: v, sub: r.customer || '', raw: v, value: v });
        }
        return out.slice(0, 100);
    })();

    const collectedRoleOptions = (() => {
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

    const showCollectedUser = !!filters.collectedRole && roleKey(filters.collectedRole) !== 'superadmin';

    const collectedUserOptions = (() => {
        if (!showCollectedUser) return [];
        const s = (filters.collectedUser || '').toLowerCase();
        const list = users.filter((u) => roleKey(u.role) === roleKey(filters.collectedRole));
        const exact = !!s && list.some((u) => (u.name || '').toLowerCase() === s);
        return list
            .filter((u) => exact || !s || (u.name || '').toLowerCase().includes(s) || String(u.phone || '').toLowerCase().includes(s))
            .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', raw: u, value: u }));
    })();

    const setF = (patch) => {
        setFilters((f) => ({ ...f, ...patch }));
        setCurrentPage(1);
    };

    const handleFilterChange = (e) => {
        setFilters({ ...filters, [e.target.name]: e.target.value });
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setCurrentPage(1);
    };

    // ---------- actions ----------
    const handleView = (item) => {
        if (item.fromSales) {
            navigate(`/sales-details/${item.saleId}`, { state: { scrollTo: 'return-products-section' } });
            return;
        }
        navigate(`/sales-bulk-return-view/${item._id}`);
    };

    const handleEdit = async (item) => {
        if (!can.canEdit) return denyMsg('Edit');
        if (item.fromSales) {
            try {
                const res = await fetch(`http://localhost:5000/sales/${item.saleId}`);
                const sale = await res.json();
                if (!sale || !sale._id) {
                    showToast('Order not found!', 'error');
                    return;
                }
                navigate('/create-order', { state: { order: sale, mode: 'bulkReturn', bulkId: item._id } });
            } catch (error) {
                console.error(error);
                showToast('Failed to load order!', 'error');
            }
            return;
        }
        navigate('/sales-bulk-return-form', { state: { bulkReturn: item } });
    };

    const handleDelete = async (id) => {
        if (!can.canDelete) return denyMsg('Delete');
        const target = returns.find((r) => r._id === id);
        if (target?.fromSales) {
            const confirm = await Swal.fire({
                title: 'Are you sure?',
                text: 'Ei invoice er Bulk Return Product gulo remove hobe. Main/Others Free product thik thakbe.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#4a58e6',
                cancelButtonColor: '#e11d48',
                confirmButtonText: 'Yes, delete it!',
            });
            if (!confirm.isConfirmed) return;
            try {
                // order ঠিক করা + bulk delete: backend একসাথে (transaction) করে
                const delRes = await fetch(`http://localhost:5000/sales-bulk-return/${id}`, { method: 'DELETE' });
                if (!delRes.ok) throw new Error('Delete failed');
                showToast('Bulk return deleted successfully!', 'success');
                setReturns((prev) => prev.filter((i) => i._id !== id));
                setSelectedIds((prev) => prev.filter((x) => x !== id));
            } catch (error) {
                console.error(error);
                showToast('Failed to delete bulk return!', 'error');
            }
            return;
        }
        Swal.fire({
            title: 'Are you sure?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#4a58e6',
            cancelButtonColor: '#e11d48',
            confirmButtonText: 'Yes, delete it!',
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const response = await fetch(`http://localhost:5000/sales-bulk-return/${id}`, { method: 'DELETE' });
                    if (response.ok) {
                        showToast('Bulk return deleted successfully!', 'success');
                        setReturns((prev) => prev.filter((i) => i._id !== id));
                        setSelectedIds((prev) => prev.filter((x) => x !== id));
                    } else {
                        showToast('Failed to delete bulk return!', 'error');
                    }
                } catch (error) {
                    console.error(error);
                    showToast('Server error while deleting!', 'error');
                }
            }
        });
    };

    const menuItems = (item) => [
        { label: 'View Details', icon: <FaEye size={12} />, tone: 'emerald', onClick: () => handleView(item) },
        { label: 'Edit', icon: <FaEdit size={12} />, onClick: () => handleEdit(item) },
        { label: 'Delete', icon: <FaTrash size={12} />, tone: 'rose', onClick: () => handleDelete(item._id) },
    ];

    // ---------- filtering ----------
    const filteredReturns = returns.filter((item) => {
        if (filters.startDate || filters.endDate) {
            const d = parseToLocalDate(item.returnDate);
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
        if (filters.customer && !item.customer?.toLowerCase().includes(filters.customer.toLowerCase())) return false;
        if (filters.customerContact) {
            const phone = rowPhone(item);
            if (phone && phone !== filters.customerContact) return false;
        }
        if (filters.invoiceNo && !String(item.invoiceNo || '').toLowerCase().includes(filters.invoiceNo.toLowerCase())) return false;
        if (filters.collectedRole) {
            const col = getCollector(item);
            if (roleKey(col.role) !== roleKey(filters.collectedRole)) return false;
            if (roleKey(filters.collectedRole) !== 'superadmin') {
                if (filters.collectedUserId) {
                    if (String(col.id) !== String(filters.collectedUserId)) return false;
                } else if (filters.collectedUser && !String(col.name || '').toLowerCase().includes(filters.collectedUser.toLowerCase())) {
                    return false;
                }
            }
        }
        return true;
    });

    const totalPages = Math.ceil(filteredReturns.length / itemsPerPage) || 1;
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentReturns = filteredReturns.slice(indexOfFirstItem, indexOfLastItem);
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    // ---------- selection / summary ----------
    const isAllSelected = currentReturns.length > 0 && currentReturns.every((i) => selectedIds.includes(i._id));
    const handleSelectAll = () => {
        const ids = currentReturns.map((i) => i._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const selectedRows = filteredReturns.filter((i) => selectedIds.includes(i._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredReturns;

    const totalReturnAmount = summaryRows.reduce((s, i) => s + (Number(i.returnAmount) || 0), 0);
    const qtyInfo = buildQtyInfo(summaryRows, 'unitQty', 'subQty', 'pcsQty', 'totalQty');
    const freeInfo = buildQtyInfo(summaryRows, 'freeUnitQty', 'freeSubQty', 'freePcsQty', 'freeQty');

    const activeCount = ['startDate', 'endDate', 'customer', 'invoiceNo', 'collectedRole', 'collectedUser'].filter((k) => filters[k]).length;

    const PaymentCell = ({ item }) => (
        <>
            {item.returnCostAmount !== undefined && item.returnCostAmount !== null && (
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 mt-0.5 leading-snug">
                    Cost ৳{Number(item.returnCostAmount || 0).toFixed(2)} - Sell ৳{Number(item.returnAmount || 0).toFixed(2)}
                </div>
            )}
            <PaymentInner item={item} />
        </>
    );

    const PaymentInner = ({ item }) => {
        if (item.payment) {
            return (
                <div className="text-[11px] font-bold mt-0.5">
                    <span className="text-emerald-600">Paid: ৳{fmt(item.payment.amount)}</span>
                    <span className="text-rose-600 ml-1">
                        (Due: {fmt(Math.max((Number(item.returnAmount) || 0) - (Number(item.payment.amount) || 0), 0))})
                    </span>
                </div>
            );
        }
        const adj = getAdjusted(item);
        return (
            <div className="mt-0.5">
                {adj > 0 ? <Pill tone="brand">Adjusted: ৳{fmt(adj)}</Pill> : <Pill tone="slate">Not Paid</Pill>}
            </div>
        );
    };

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <PopStyle />
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Sales Bulk Return</h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Manage and track all sales bulk returns</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => (can.canAdd ? navigate('/sales-bulk-return-form') : denyMsg('Add'))}
                        className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 w-full sm:w-auto cursor-pointer"
                    >
                        <FaPlus size={12} /> New Bulk Return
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
                                    onPick={(o) => setF({ customer: o.raw.businessName, customerContact: o.raw.contactNumber || '' })}
                                    onClear={() => setF({ customer: '', customerContact: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Invoice Number</span>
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
                                <span className={labelCls}>Collected By</span>
                                <SelectBox
                                    value={filters.collectedRole}
                                    options={collectedRoleOptions}
                                    onChange={(v) => setF({ collectedRole: v, collectedUser: '', collectedUserId: '' })}
                                    placeholder="All"
                                />
                            </div>
                            {showCollectedUser && (
                                <div>
                                    <span className={labelCls}>{filters.collectedRole} Name</span>
                                    <ComboBox
                                        value={filters.collectedUser}
                                        placeholder={`Search or select ${filters.collectedRole}...`}
                                        options={collectedUserOptions}
                                        emptyText={`No ${filters.collectedRole} found`}
                                        onType={(v) => setF({ collectedUser: v, collectedUserId: '' })}
                                        onPick={(o) => setF({ collectedUser: o.raw.name, collectedUserId: o.raw._id })}
                                        onClear={() => setF({ collectedUser: '', collectedUserId: '' })}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Summary */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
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
                    <div className={`${isSummaryOpen ? 'grid' : 'hidden'} grid-cols-1 sm:grid-cols-3 gap-3`}>
                        <QtyBox title="Ret Qty" titleCls="text-orange-600" totalCls="text-brand-700" info={qtyInfo} />
                        <QtyBox title="Ret Free Qty" titleCls="text-emerald-600" totalCls="text-emerald-700" info={freeInfo} />
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                            <div className="text-[10px] font-bold uppercase text-rose-600">Ret Amt</div>
                            <div className="text-lg font-bold text-rose-600 mt-0.5">৳{fmt(totalReturnAmount)}</div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    {loading ? (
                        <ListSkeleton />
                    ) : filteredReturns.length === 0 ? (
                        <Empty text="No bulk returns found!" />
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentReturns.map((item, index) => {
                                    const sel = selectedIds.includes(item._id);
                                    const phone = rowPhone(item);
                                    return (
                                        <div
                                            key={item._id || index}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${sel ? 'border-brand-300 bg-brand-50/60' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${item.fromSales ? 'bg-violet-500' : 'bg-orange-400'}`} />
                                            <div className="flex items-center gap-2 min-w-0 mb-1">
                                                <input
                                                    type="checkbox"
                                                    checked={sel}
                                                    onChange={() => handleSelectRow(item._id)}
                                                    aria-label="Select row"
                                                    className="shrink-0 w-4 h-4 accent-brand-600 cursor-pointer"
                                                />
                                                <p className="min-w-0 font-bold text-[13px] text-brand-700 truncate leading-tight">{item.customer}</p>
                                                {item.fromSales && (
                                                    <span className="shrink-0 px-1.5 py-px rounded-full bg-violet-50 text-violet-700 text-[9px] font-bold leading-tight">
                                                        From Sales
                                                    </span>
                                                )}
                                                <span className="ml-auto" />
                                                <RowMenu compact items={menuItems(item)} />
                                            </div>
                                            <div className="flex items-stretch gap-2">
                                                {/* Left: info */}
                                                <div className="min-w-0 flex-1 flex flex-col justify-between gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <span className="shrink-0 px-1.5 py-px rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold leading-tight">
                                                            #{item.invoiceNo}
                                                        </span>
                                                        <span className="text-[10px] text-slate-500 leading-tight truncate min-w-0">{item.returnDate || 'N/A'}</span>
                                                    </div>
                                                    {phone && <p className="text-[10.5px] text-slate-500 leading-snug truncate">📞 {phone}</p>}
                                                    <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                        <span className="uppercase text-slate-400 font-bold">Collected By: </span>
                                                        {getCollector(item).name || 'N/A'}
                                                        {getCollector(item).role && <span className="ml-1 font-semibold text-violet-600">({getCollector(item).role})</span>}
                                                    </p>
                                                    {getCollectorPhone(item) && <p className="text-[10.5px] text-slate-500 leading-snug truncate">📞 {getCollectorPhone(item)}</p>}
                                                    {qtyRow('Return', buildLines(item, 'unitQty', 'subQty', 'pcsQty', 'totalQty'), 'text-orange-600', 'text-brand-700')}
                                                    {qtyRow('Free', buildLines(item, 'freeUnitQty', 'freeSubQty', 'freePcsQty', 'freeQty'), 'text-emerald-600', 'text-emerald-700')}
                                                </div>

                                                {/* Right: payment + amount */}
                                                <div className="shrink-0 w-[100px] flex flex-col items-end justify-end gap-1">
                                                    <div className="text-right [&>div]:mt-0">
                                                        <PaymentCell item={item} />
                                                    </div>
                                                    <div className="w-full rounded-lg bg-orange-50 px-2 py-1 text-right">
                                                        <p className="text-[9px] uppercase font-bold leading-none text-slate-400">Return Amount</p>
                                                        <p className="text-[12.5px] font-extrabold leading-tight mt-0.5 text-orange-600 whitespace-nowrap">
                                                            ৳{Number(item.returnAmount || 0).toFixed(2)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="block w-full min-w-0 overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-xs [&_th]:!text-center [&_td]:!text-center [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                                    <thead className="bg-slate-50 text-slate-600 uppercase tracking-wide">
                                        <tr>
                                            <th className="w-10 px-3 py-3 text-center">
                                                <input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} aria-label="Select all" className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                            </th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Collected By</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Qty</th>
                                            <th className="px-3 py-3">Total Qty</th>
                                            <th className="px-3 py-3">Amt</th>
                                            <th className="px-3 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {currentReturns.map((item, index) => {
                                            const sel = selectedIds.includes(item._id);
                                            const phone = rowPhone(item);
                                            const col = getCollector(item);
                                            const colPhone = getCollectorPhone(item);
                                            const qtyRows = buildItemQty(item);
                                            return (
                                                <tr key={item._id || index} className={`align-middle ${sel ? 'bg-brand-50/60' : 'hover:bg-slate-50'}`}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input type="checkbox" checked={sel} onChange={() => handleSelectRow(item._id)} aria-label="Select row" className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <div className="flex items-center justify-center gap-1 text-[11px] text-orange-600 font-semibold">
                                                            <FaClock className="text-orange-500" size={10} />
                                                            {item.returnDate || 'N/A'}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 font-bold text-slate-800">
                                                        <div>{item.customer}</div>
                                                        {phone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <div className="font-semibold text-slate-700">
                                                            {col.name || 'N/A'}
                                                            {col.role && <span className="ml-1 text-[10px] font-semibold text-violet-600">({col.role})</span>}
                                                        </div>
                                                        {colPhone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {colPhone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 font-medium">
                                                        <span className="inline-block bg-brand-50 text-brand-700 px-2 py-1 rounded-lg text-xs font-semibold">{item.invoiceNo}</span>
                                                        {item.fromSales && <div className="mt-0.5"><Pill tone="brand">From Sales</Pill></div>}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        {qtyRows.length === 0 ? (
                                                            <span className="text-slate-400">0 Pcs</span>
                                                        ) : (
                                                            <div className="divide-y divide-slate-100">
                                                                {qtyRows.map((q, i) => (
                                                                    <div key={i} className="flex flex-col items-center gap-1 py-1">
                                                                        {q.main[3] > 0 && <QtyLine label="Main" tone="orange" q={q.main} showLabel={q.free[3] > 0} unit={q.unit} subUnit={q.subUnit} parentMode={q.parentMode} />}
                                                                        {q.free[3] > 0 && <QtyLine label="Free" tone="emerald" q={q.free} unit={q.unit} subUnit={q.subUnit} parentMode={q.parentMode} />}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        {qtyRows.length === 0 ? (
                                                            <span className="text-slate-400">0 Pcs</span>
                                                        ) : (
                                                            <div className="divide-y divide-slate-100">
                                                                {qtyRows.map((q, i) => (
                                                                    <div key={i} className={`flex flex-col justify-center py-1 ${q.main[3] > 0 && q.free[3] > 0 ? 'min-h-[42px]' : ''}`}>
                                                                        <QtyLine label="Total" tone="violet" q={q.total} showLabel={false} unit={q.unit} subUnit={q.subUnit} parentMode={q.parentMode} />
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <div className="font-bold text-orange-600">৳{fmt(item.returnAmount)}</div>
                                                        <PaymentCell item={item} />
                                                    </td>
                                                    <td className="px-3 py-3 text-center"><RowMenu items={menuItems(item)} /></td>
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
                                to={Math.min(indexOfLastItem, filteredReturns.length)}
                                total={filteredReturns.length}
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SalesBulkReturn;