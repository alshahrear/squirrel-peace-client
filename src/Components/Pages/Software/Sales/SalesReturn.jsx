import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { FaChevronDown, FaFilter, FaRedo, FaClock, FaEye, FaEdit, FaTrash } from 'react-icons/fa';
import useCan from '../../../../hooks/useCan';
import useUndoDelete from '../../../../hooks/useUndoDelete';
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

const formatLine = (ln) => {
    const parts = [];
    if (ln.unitQty > 0) parts.push(`${ln.unitQty} ${ln.unitLabel}`);
    if (ln.isParent && ln.subQty > 0) parts.push(`${ln.subQty} ${ln.subLabel}`);
    parts.push(`${ln.pcsQty} Pcs`);
    return parts.join(' ');
};

const renderLines = (lines, totalValue, totalColor) => {
    if (!lines || lines.length === 0) {
        return (
            <div>
                0 Pcs <span className={`text-xs ml-1 font-bold ${totalColor}`}>(Total: {totalValue || 0})</span>
            </div>
        );
    }
    return lines.map((ln, i) => (
        <div key={i}>
            {formatLine(ln)} <span className={`text-xs ml-1 font-bold ${totalColor}`}>(Total: {ln.totalQty})</span>
        </div>
    ));
};

const buildQtyInfo = (rows, linesKey, totalKey) => {
    const map = {};
    let total = 0;
    rows.forEach((r) => {
        (r[linesKey] || []).forEach((ln) => {
            const key = `${ln.unitLabel}|${ln.isParent ? ln.subLabel : ''}`;
            if (!map[key]) map[key] = { ...ln, unitQty: 0, subQty: 0, pcsQty: 0, totalQty: 0 };
            map[key].unitQty += ln.unitQty;
            map[key].subQty += ln.subQty;
            map[key].pcsQty += ln.pcsQty;
            map[key].totalQty += ln.totalQty;
        });
        total += Number(r[totalKey]) || 0;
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

// ekta product er line gulo ke group kore ekta (label + lines) row banay
const buildLines = (list, unitKey, subKey, pcsKey, totalKey, sourceItems) => {
    const lines = [];
    list.forEach((it) => {
        const src = (sourceItems || []).find((oi) => oi.productId === it.productId);
        const u = Number(it[unitKey]) || 0;
        const s = Number(it[subKey]) || 0;
        const p = Number(it[pcsKey]) || 0;
        const t = Number(it[totalKey]) || 0;
        if (u <= 0 && s <= 0 && p <= 0 && t <= 0) return;
        lines.push({
            unitLabel: src?.unit || 'Unit',
            subLabel: src?.subUnit || 'Sub',
            isParent: src?.parentMode === true,
            unitQty: u,
            subQty: s,
            pcsQty: p,
            totalQty: t,
        });
    });
    return lines;
};

const getTimestamp = (r) => {
    if (r.createdAt) {
        const c = new Date(r.createdAt).getTime();
        if (!isNaN(c)) return c;
    }
    const idMatch = String(r.returnIdRaw || '').match(/\d{13}/);
    if (idMatch) return Number(idMatch[0]);

    const str = r.returnDate || '';
    const [datePart, ...rest] = str.split(',');
    const timePart = rest.join(',').trim();
    let d = null;

    if (datePart.includes('/')) {
        const [dd, mm, yyyy] = datePart.trim().split('/').map(Number);
        let h = 0, m = 0, s = 0;
        const t = timePart.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
        if (t) {
            h = Number(t[1]);
            m = Number(t[2]);
            s = Number(t[3] || 0);
            const ap = t[4]?.toLowerCase();
            if (ap === 'pm' && h < 12) h += 12;
            if (ap === 'am' && h === 12) h = 0;
        }
        d = new Date(yyyy, mm - 1, dd, h, m, s);
    } else if (str) {
        d = new Date(str);
    }
    return d && !isNaN(d) ? d.getTime() : 0;
};

const lblCls = 'block text-[10px] uppercase text-slate-400 font-bold mb-0.5';

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const num = (v) => Number(v) || 0;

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

const getPerUnit = (src, ret) => {
    const perSub = num(src?.pcsPerSub);
    if (num(src?.pcsPerUnit) > 0) return num(src.pcsPerUnit);
    const list = [
        [src?.unitQty, src?.subQty, src?.pcsQty, src?.totalPcs ?? src?.totalQty],
        [src?.freeUnitQty, src?.freeSubQty, src?.freePcsQty, src?.freeTotalQty],
        ...ret,
    ];
    const found = list.find((q) => num(q[0]) > 0 && num(q[3]) > 0);
    return found ? (num(found[3]) - num(found[2]) - num(found[1]) * perSub) / num(found[0]) : 0;
};

const buildRetQty = (retItems, retFreeItems, order) => {
    const make = (it, sourceItems, isOther) => {
        const src = (sourceItems || []).find((s) => s.productId === it.productId);
        const first = [it.returnUnitQty, it.returnSubQty, it.returnPcsQty, it.returnTotalQty].map(num);
        const second = [it.returnFreeUnitQty, it.returnFreeSubQty, it.returnFreePcsQty, it.returnFreeTotalQty].map(num);
        const zero = [0, 0, 0, 0];
        const main = isOther ? zero : first;
        const free = isOther ? zero : second;
        const other = isOther ? first : zero;
        const all = main[3] + free[3] + other[3];
        const parentMode = src?.parentMode === true;
        const perUnit = getPerUnit(src, isOther ? [first] : [first, second]);
        return {
            main,
            free,
            other,
            total: [...splitQty(all, perUnit, num(src?.pcsPerSub), parentMode), all],
            unit: src?.unit,
            subUnit: src?.subUnit,
            parentMode,
        };
    };
    return [
        ...retItems.map((it) => make(it, order.items, false)),
        ...retFreeItems.map((it) => make(it, order.freeItems, true)),
    ].filter((q) => q.total[3] > 0);
};

const TONES = {
    orange: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    emerald: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    amber: { l: 'text-amber-500', v: 'text-amber-700', c: 'bg-amber-50 text-amber-600' },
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

const QtyCell = ({ rows, isTotal = false }) => {
    if (!rows.length) return <span className="text-slate-400">0 Pcs</span>;
    return (
        <div className="divide-y divide-slate-100">
            {rows.map((q, i) => {
                const count = [q.main, q.free, q.other].filter((x) => x[3] > 0).length;
                const qp = { unit: q.unit, subUnit: q.subUnit, parentMode: q.parentMode };
                return (
                    <div key={i} className="flex flex-col items-center justify-center gap-1 py-1" style={{ minHeight: count * 22 }}>
                        {isTotal ? (
                            <QtyLine label="Total" tone="violet" q={q.total} showLabel={false} {...qp} />
                        ) : (
                            <>
                                {q.main[3] > 0 && <QtyLine label="Main" tone="orange" q={q.main} showLabel={count > 1} {...qp} />}
                                {q.free[3] > 0 && <QtyLine label="Free" tone="emerald" q={q.free} {...qp} />}
                                {q.other[3] > 0 && <QtyLine label="O. Free" tone="amber" q={q.other} {...qp} />}
                            </>
                        )}
                    </div>
                );
            })}
        </div>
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

const SalesReturn = () => {
    const [allReturns, setReturns] = useState([]);
    const { isHidden, deleteWithUndo } = useUndoDelete();
    const returns = allReturns.filter((r) => !isHidden(`${r.orderId}-${r.returnId}`));
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const can = useCan('sales_return');

    const showToast = (message, type = 'success') => (type === 'error' ? toast.error(message) : toast.success(message));
    const denyMsg = (what) => showToast(`আপনার ${what} করার অনুমতি নেই!`, 'error');

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const EMPTY_FILTERS = {
        startDate: '',
        endDate: '',
        customer: '',
        customerContact: '',
        orderNo: '',
        collectedRole: '',
        collectedUser: '',
        collectedUserId: '',
    };
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [roles, setRoles] = useState([]);
    const [users, setUsers] = useState([]);
    const [allOrderNos, setAllOrderNos] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [selectedOrders, setSelectedOrders] = useState([]);
    const [isSummaryOpen, setIsSummaryOpen] = useState(false);

    const getCustomerName = (cust) => cust.name || cust.customerName || cust.businessName || '';
    const getPhoneByName = (name) =>
        customers.find((c) => getCustomerName(c).trim().toLowerCase() === (name || '').trim().toLowerCase())?.contactNumber || '';
    const rowPhone = (item) => item.customerPhone || getPhoneByName(item.customer);
    const getCollectorPhone = (item) =>
        users.find((u) => String(u._id) === String(item.collectedById))?.phone || '';

    const fetchCustomers = async () => {
        try {
            const res = await fetch('http://localhost:5000/customer');
            const data = await res.json();
            setCustomers(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching customers:', error);
        }
    };

    // Sales -> proti order er returnHistory theke each entry ke alada row banano
    const fetchReturns = async () => {
        try {
            const response = await fetch('http://localhost:5000/sales');
            const data = await response.json();

            const flattenedReturns = [];
            setAllOrderNos(
                (Array.isArray(data) ? data : [])
                    .map((o) => ({ orderNo: o.orderNo, customer: o.customer }))
                    .filter((o) => o.orderNo)
                    .reverse()
            );
            data.forEach((order) => {
                (order.returnHistory || []).forEach((ret) => {
                    const retItems = ret.items || [];
                    const retFreeItems = ret.freeItems || [];

                    flattenedReturns.push({
                        seq: flattenedReturns.length,
                        createdAt: ret.createdAt,
                        returnIdRaw: ret.returnId,
                        orderId: order._id,
                        returnId: ret.returnId,
                        returnDate: ret.returnDate,
                        orderNo: order.orderNo,
                        customer: order.customer,
                        customerId: order.customerId || '',
                        customerPhone: order.phone || '',
                        collectedById: ret.collectedById || '',
                        collectedByName: ret.collectedBy || '',
                        collectedByRole: ret.collectedByRole || '',
                        collectedBy: ret.collectedBy ? `${ret.collectedBy}${ret.collectedByRole ? ` (${ret.collectedByRole})` : ''}` : '',
                        totalReturnPcs: ret.totalReturnPcs,
                        totalReturnFreeQty: ret.totalReturnFreeQty,
                        totalReturnAmount: ret.totalReturnAmount,
                        totalReturnFreeItemsQty: ret.totalReturnFreeItemsQty,
                        retLines: buildLines(retItems, 'returnUnitQty', 'returnSubQty', 'returnPcsQty', 'returnTotalQty', order.items),
                        freeLines: buildLines(retItems, 'returnFreeUnitQty', 'returnFreeSubQty', 'returnFreePcsQty', 'returnFreeTotalQty', order.items),
                        otherLines: buildLines(retFreeItems, 'returnUnitQty', 'returnSubQty', 'returnPcsQty', 'returnTotalQty', order.freeItems),
                        qtyRows: buildRetQty(retItems, retFreeItems, order),
                    });
                });
            });

            flattenedReturns.sort((a, b) => {
                const tb = getTimestamp(b);
                const ta = getTimestamp(a);
                if (tb !== ta) return tb - ta;
                const na = Number(a.returnId);
                const nb = Number(b.returnId);
                if (!isNaN(na) && !isNaN(nb) && na !== nb) return nb - na;
                return b.seq - a.seq;
            });

            setReturns(flattenedReturns);
        } catch (error) {
            console.error('Error fetching returns:', error);
            showToast('Failed to load returns!', 'error');
        } finally {
            setLoading(false);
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const customerOptions = (() => {
        const s = (filters.customer || '').toLowerCase();
        const exact = !!s && customers.some((c) => getCustomerName(c).toLowerCase() === s);
        return customers
            .filter((c) => exact || !s || getCustomerName(c).toLowerCase().includes(s) || String(c.contactNumber || '').toLowerCase().includes(s))
            .slice(0, 200)
            .map((c) => ({ key: c._id, title: getCustomerName(c), sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', raw: c, value: c }));
    })();

    const orderOptions = (() => {
        const s = (filters.orderNo || '').toLowerCase();
        const exact = !!s && allOrderNos.some((o) => String(o.orderNo).toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const o of allOrderNos) {
            const v = String(o.orderNo);
            if (seen.has(v)) continue;
            if (s && !exact && !v.toLowerCase().includes(s)) continue;
            seen.add(v);
            out.push({ key: `ord-${v}`, title: v, sub: o.customer || '', raw: v, value: v });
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

    const handleViewReturn = (item) => navigate(`/sales-return-view/${item.orderId}?returnId=${item.returnId}`);

    const handleEditReturn = (item) => {
        if (!can.canEdit) return denyMsg('Edit');
        navigate(`/sales-return-details/${item.orderId}?returnId=${item.returnId}`);
    };

    const handleDeleteReturn = (item) => {
        if (!can.canDelete) return denyMsg('Delete');
        Swal.fire({
            title: 'Are you sure?',
            text: 'Ei return entry ta delete hoye jabe, kintu sales order thakbe!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#4a58e6',
            cancelButtonColor: '#e11d48',
            confirmButtonText: 'Yes, delete return!',
        }).then((result) => {
            if (!result.isConfirmed) return;
            setSelectedIds((prev) => prev.filter((x) => x !== item.returnId));
            deleteWithUndo({
                id: `${item.orderId}-${item.returnId}`,
                name: item.orderNo ? `#${item.orderNo} Return` : 'Return',
                request: async () => {
                    const response = await fetch(
                        `http://localhost:5000/sales/${item.orderId}/return/${encodeURIComponent(item.returnId)}`,
                        { method: 'DELETE' }
                    );
                    if (!response.ok) {
                        const data = await response.json().catch(() => ({}));
                        throw { response: { data } };
                    }
                },
                onSuccess: () =>
                    setReturns((prev) => prev.filter((r) => !(r.orderId === item.orderId && r.returnId === item.returnId))),
                errorMessage: 'Failed to delete return!',
            });
        });
    };

    const menuItems = (item) => [
        { label: 'View Details', icon: <FaEye size={12} />, tone: 'emerald', onClick: () => handleViewReturn(item) },
        { label: 'Edit', icon: <FaEdit size={12} />, onClick: () => handleEditReturn(item) },
        { label: 'Delete', icon: <FaTrash size={12} />, tone: 'rose', onClick: () => handleDeleteReturn(item) },
    ];

    // ---------- filtering ----------
    const filteredReturns = returns.filter((item) => {
        if (filters.startDate || filters.endDate) {
            const returnDateObj = parseToLocalDate(item.returnDate);
            if (!returnDateObj) return false;
            if (filters.startDate) {
                const s = parseToLocalDate(filters.startDate);
                if (s && returnDateObj < s) return false;
            }
            if (filters.endDate) {
                const e = parseToLocalDate(filters.endDate);
                if (e && returnDateObj > e) return false;
            }
        }
        if (filters.customer && !item.customer?.toLowerCase().includes(filters.customer.toLowerCase())) return false;
        if (filters.customerContact) {
            const phone = rowPhone(item);
            if (phone && phone !== filters.customerContact) return false;
        }
        if (filters.orderNo && !String(item.orderNo || '').toLowerCase().includes(filters.orderNo.toLowerCase())) return false;
        if (filters.collectedRole) {
            if (roleKey(item.collectedByRole) !== roleKey(filters.collectedRole)) return false;
            if (roleKey(filters.collectedRole) !== 'superadmin') {
                if (filters.collectedUserId) {
                    if (String(item.collectedById) !== String(filters.collectedUserId)) return false;
                } else if (filters.collectedUser && !String(item.collectedByName || '').toLowerCase().includes(filters.collectedUser.toLowerCase())) {
                    return false;
                }
            }
        }
        return true;
    });

    const totalPages = Math.ceil(filteredReturns.length / itemsPerPage) || 1;
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;

    // Order mark korle oi order-er shob row eksathe dekhabe
    const orderedReturns = (() => {
        if (selectedOrders.length === 0) return filteredReturns;
        const placed = new Set();
        const out = [];
        filteredReturns.forEach((r) => {
            if (!selectedOrders.includes(r.orderNo)) {
                out.push(r);
                return;
            }
            if (placed.has(r.orderNo)) return;
            placed.add(r.orderNo);
            filteredReturns.filter((x) => x.orderNo === r.orderNo).forEach((x) => out.push(x));
        });
        return out;
    })();
    const currentReturns = orderedReturns.slice(indexOfFirstItem, indexOfLastItem);

    const isAllSelected = currentReturns.length > 0 && currentReturns.every((i) => selectedIds.includes(i.returnId));
    const handleSelectAll = () => {
        const ids = currentReturns.map((i) => i.returnId);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const handleSelectOrder = (orderNo) => {
        const ids = returns.filter((r) => r.orderNo === orderNo).map((r) => r.returnId);
        if (selectedOrders.includes(orderNo)) {
            setSelectedOrders((prev) => prev.filter((x) => x !== orderNo));
            setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        } else {
            setSelectedOrders((prev) => [...prev, orderNo]);
            setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
        }
    };

    // ---------- summary ----------
    const orderRows = filteredReturns.filter((i) => selectedOrders.includes(i.orderNo));
    const checkedRows = filteredReturns.filter((i) => selectedIds.includes(i.returnId));
    const isOrderMode = orderRows.length > 0;
    const isCheckMode = checkedRows.length > 0;
    const hasSelection = isOrderMode || isCheckMode;
    const summaryRows = hasSelection ? checkedRows : filteredReturns;

    const qtyInfo = buildQtyInfo(summaryRows, 'retLines', 'totalReturnPcs');
    const freeInfo = buildQtyInfo(summaryRows, 'freeLines', 'totalReturnFreeQty');
    const othersInfo = buildQtyInfo(summaryRows, 'otherLines', 'totalReturnFreeItemsQty');
    const sumAmount = summaryRows.reduce((s, i) => s + (Number(i.totalReturnAmount) || 0), 0);

    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const activeCount = ['startDate', 'endDate', 'customer', 'orderNo', 'collectedRole', 'collectedUser'].filter((k) => filters[k]).length;

    const OrderBtn = ({ item }) => (
        <button
            type="button"
            onClick={() => handleSelectOrder(item.orderNo)}
            title="Click to mark all returns of this order"
            className={`font-semibold px-2 py-1 rounded-lg text-xs cursor-pointer ${selectedOrders.includes(item.orderNo) ? 'bg-amber-500 text-white' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'}`}
        >
            {item.orderNo}
        </button>
    );

    const qtyRow = (label, lines, total, cls, totCls) => {
        const has = (lines && lines.length > 0) || Number(total) > 0;
        if (!has) return null;
        return (
            <div className={`flex gap-1 text-[10px] leading-snug font-semibold ${cls}`}>
                <span className="uppercase text-slate-400 font-bold shrink-0">{label}:</span>
                <div className="min-w-0">{renderLines(lines, total, totCls)}</div>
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
                        <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Sales Return</h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Manage and track all sales return records</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => (can.canAdd ? navigate('/wholesale') : denyMsg('Add'))}
                        className="h-11 px-5 inline-flex items-center justify-center rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 w-full sm:w-auto cursor-pointer"
                    >
                        New Return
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
                                <span className={labelCls}>Order Number</span>
                                <ComboBox
                                    value={filters.orderNo}
                                    placeholder="Search or select order..."
                                    options={orderOptions}
                                    emptyText="No order found"
                                    onType={(v) => setF({ orderNo: v })}
                                    onPick={(o) => setF({ orderNo: o.raw })}
                                    onClear={() => setF({ orderNo: '' })}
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
                        <div className="flex items-center gap-2 flex-wrap">
                            <Pill tone={isOrderMode ? 'amber' : isCheckMode ? 'rose' : 'brand'}>
                                {isOrderMode ? 'Order Selected' : isCheckMode ? 'Selected' : 'Showing'}
                            </Pill>
                            <span className="text-sm text-slate-600">
                                Rows: <b className="text-slate-800">{summaryRows.length}</b>
                                {isOrderMode && (
                                    <> · Order: <b className="text-slate-800">{selectedOrders.length}</b></>
                                )}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {(isOrderMode || isCheckMode || selectedIds.length > 0) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedIds([]);
                                        setSelectedOrders([]);
                                    }}
                                    className="h-9 px-3 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                >
                                    Clear Selection
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setIsSummaryOpen((p) => !p)}
                                className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                                {isSummaryOpen ? 'Hide Details' : 'Show Details'}
                                <FaChevronDown size={10} className={`transition-transform ${isSummaryOpen ? 'rotate-180' : ''}`} />
                            </button>
                        </div>
                    </div>
                    <div className={`${isSummaryOpen ? 'grid' : 'hidden'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3`}>
                        <QtyBox title="Ret Qty" titleCls="text-orange-600" totalCls="text-brand-700" info={qtyInfo} />
                        <QtyBox title="Ret Free Qty" titleCls="text-emerald-600" totalCls="text-emerald-700" info={freeInfo} />
                        <QtyBox title="O. Free" titleCls="text-amber-600" totalCls="text-amber-700" info={othersInfo} />
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                            <div className="text-[10px] font-bold uppercase text-rose-600">Ret Amt</div>
                            <div className="text-lg font-bold text-rose-600 mt-0.5">৳{fmt(sumAmount)}</div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    {loading ? (
                        <ListSkeleton />
                    ) : filteredReturns.length === 0 ? (
                        <Empty text="No returns found!" />
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentReturns.map((item, index) => {
                                    const sel = selectedIds.includes(item.returnId);
                                    const ordSel = selectedOrders.includes(item.orderNo);
                                    const phone = rowPhone(item);
                                    return (
                                        <div
                                            key={item.returnId || index}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${sel ? 'border-brand-300 bg-brand-50/60' : ordSel ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-orange-400" />
                                            <div className="flex items-center gap-2 min-w-0 mb-1">
                                                <input
                                                    type="checkbox"
                                                    checked={sel}
                                                    onChange={() => handleSelectRow(item.returnId)}
                                                    aria-label="Select row"
                                                    className="shrink-0 w-4 h-4 accent-brand-600 cursor-pointer"
                                                />
                                                <p className="min-w-0 font-bold text-[13px] text-brand-700 truncate leading-tight">{item.customer}</p>
                                                <span className="ml-auto" />
                                                <RowMenu compact items={menuItems(item)} />
                                            </div>
                                            <div className="flex items-stretch gap-2">
                                                {/* Left: info */}
                                                <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSelectOrder(item.orderNo)}
                                                            title="Click to mark all returns of this order"
                                                            className={`shrink-0 px-1.5 py-px rounded-full text-[10px] font-bold leading-tight cursor-pointer ${ordSel ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600'}`}
                                                        >
                                                            #{item.orderNo}
                                                        </button>
                                                        <span className="text-[10px] text-slate-500 leading-tight truncate min-w-0">{item.returnDate || 'N/A'}</span>
                                                    </div>
                                                    {phone && <p className="text-[10.5px] text-slate-500 leading-snug truncate">📞 {phone}</p>}
                                                    <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                        <span className="uppercase text-slate-400 font-bold">Collected By: </span>
                                                        {item.collectedByName || 'N/A'}
                                                        {item.collectedByRole && <span className="ml-1 font-semibold text-violet-600">({item.collectedByRole})</span>}
                                                    </p>
                                                    {getCollectorPhone(item) && <p className="text-[10.5px] text-slate-500 leading-snug truncate">📞 {getCollectorPhone(item)}</p>}
                                                    {qtyRow('Return', item.retLines, item.totalReturnPcs, 'text-orange-600', 'text-brand-700')}
                                                    {qtyRow('Free', item.freeLines, item.totalReturnFreeQty, 'text-emerald-600', 'text-emerald-700')}
                                                    {qtyRow('Others Free', item.otherLines, item.totalReturnFreeItemsQty, 'text-amber-600', 'text-amber-700')}
                                                </div>

                                                {/* Right: amount */}
                                                <div className="shrink-0 w-[100px] flex flex-col items-end justify-end gap-1.5">
                                                    <div className="w-full rounded-lg bg-orange-50 px-2 py-1.5 text-right">
                                                        <p className="text-[9px] uppercase font-bold leading-none text-slate-400">Return Amount</p>
                                                        <p className="text-[12.5px] font-extrabold leading-tight mt-1 text-orange-600 whitespace-nowrap">
                                                            ৳{Number(item.totalReturnAmount || 0).toFixed(2)}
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
                                            <th className="px-3 py-3">Order</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Collected By</th>
                                            <th className="px-3 py-3">Qty</th>
                                            <th className="px-3 py-3">Total Qty</th>
                                            <th className="px-3 py-3">Amt</th>
                                            <th className="px-3 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {currentReturns.map((item, index) => {
                                            const sel = selectedIds.includes(item.returnId);
                                            const phone = rowPhone(item);
                                            const collectorPhone = getCollectorPhone(item);
                                            return (
                                                <tr
                                                    key={item.returnId || index}
                                                    className={`align-middle ${sel ? 'bg-brand-50/60' : selectedOrders.includes(item.orderNo) ? 'bg-amber-50/50' : 'hover:bg-slate-50'}`}
                                                >
                                                    <td className="px-3 py-3 text-center">
                                                        <input type="checkbox" checked={sel} onChange={() => handleSelectRow(item.returnId)} aria-label="Select row" className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <div className="flex items-center justify-center gap-1 text-[11px] text-orange-600 font-semibold">
                                                            <FaClock className="text-orange-500" size={10} />
                                                            {item.returnDate || 'N/A'}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3"><OrderBtn item={item} /></td>
                                                    <td className="px-3 py-3 font-bold text-slate-800">
                                                        {item.customer}
                                                        {phone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <div className="font-semibold text-slate-700">
                                                            {item.collectedByName || 'N/A'}
                                                            {item.collectedByRole && <span className="ml-1 text-[10px] font-semibold text-violet-600">({item.collectedByRole})</span>}
                                                        </div>
                                                        {collectorPhone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {collectorPhone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3"><QtyCell rows={item.qtyRows} /></td>
                                                    <td className="px-3 py-3"><QtyCell rows={item.qtyRows} isTotal /></td>
                                                    <td className="px-3 py-3 font-bold text-orange-600 whitespace-nowrap">৳{fmt(item.totalReturnAmount)}</td>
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

export default SalesReturn;