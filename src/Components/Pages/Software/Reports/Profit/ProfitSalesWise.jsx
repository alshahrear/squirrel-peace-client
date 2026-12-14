import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaChartLine } from 'react-icons/fa';
import { inputCls, labelCls, Pager, ComboBox, DateInput } from '../../Product/ProductUi';

const fmt = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => Number(v) || 0;
const RATE_OPTIONS = ['Over Rate', 'Under Rate', 'Level Rate'];

// ===== Cost / price helpers =====
const adjustedPay = (doc, sumSub) => {
    const ov =
        doc.overallDiscountValue !== undefined && doc.overallDiscountValue !== null && doc.overallDiscountValue !== ''
            ? num(doc.overallDiscountValue)
            : doc.overallDiscountType === 'percent'
                ? (sumSub * num(doc.overallDiscount)) / 100
                : num(doc.overallDiscount);
    const adj = num(doc.adjustment?.amount);
    return Math.max(sumSub - ov + (doc.adjustment?.type === '-' ? -adj : adj), 0);
};

const getPurchaseItemNetCost = (purchase, item) => {
    const sumSub = (purchase?.items || []).reduce((s, x) => s + num(x.itemTotal ?? x.subtotal), 0);
    if (!item || sumSub <= 0) return null;
    return r2((adjustedPay(purchase, sumSub) * num(item.itemTotal ?? item.subtotal)) / sumSub);
};

const getBatchCostPerPcs = (batch, purchase) => {
    if (!batch || batch.isFreeProduct) return 0;
    let netCost = num(batch.netCost);
    if (purchase) {
        const pIt = (purchase.items || []).find((x) => String(x.productId) === String(batch.productId));
        const nc = pIt ? getPurchaseItemNetCost(purchase, pIt) : null;
        if (nc !== null) netCost = nc;
    }
    const origPaid = num(batch.paidQty);
    return origPaid > 0 ? r2(netCost / origPaid) : 0;
};

const getSaleItemNetPricePerPcs = (sale, item) => {
    const sumSub = (sale?.items || []).reduce((s, x) => s + num(x.itemTotal ?? x.subtotal), 0);
    const paidQty = num(item?.totalPcs);
    if (!item || sumSub <= 0 || paidQty <= 0) return num(item?.sellPricePcs ?? item?.sellPrice);
    const net = (adjustedPay(sale, sumSub) * num(item.itemTotal ?? item.subtotal)) / sumSub;
    return r2(net / paidQty);
};

const getPool = (a) => a.pool || ((a.kind || 'main') === 'main' ? 'paid' : 'free');

// ===== Date helpers =====
const parseDate = (d) => {
    if (!d) return 0;
    const s = String(d).trim();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]).getTime();
    const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]).getTime();
    const t = Date.parse(s);
    return !isNaN(t) ? t : 0;
};
const dayOnly = (ts) => {
    if (!ts) return 0;
    const dt = new Date(ts);
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
};
const showDate = (ts, raw) => {
    if (!ts) return raw || 'N/A';
    return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const EMPTY_FILTERS = { startDate: '', endDate: '', invoiceNo: '', customer: '', customerContact: '', createdByRole: '', createdByUser: '', createdByUserId: '', deliveredBy: '', deliveredById: '', result: '' };

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const profitColor = (v) => (v >= 0 ? 'text-emerald-600' : 'text-rose-600');
const money = (v) => `${v < 0 ? '-' : ''}৳${fmt(Math.abs(v))}`;

const DirectPill = () => (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[10px] font-bold whitespace-nowrap">
        Direct Sales
    </span>
);

const RESULT_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'profit', label: 'Profit' },
    { value: 'loss', label: 'Loss' },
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

const ProfitSalesWise = () => {
    const navigate = useNavigate();
    const [sales, setSales] = useState([]);
    const [batches, setBatches] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openRows, setOpenRows] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
    const [selectedIds, setSelectedIds] = useState([]);

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [directOnly, setDirectOnly] = useState(false);
    const [rateFilter, setRateFilter] = useState([]);
    const [isRateOpen, setIsRateOpen] = useState(false);
    const rateRef = useRef(null);

    const fetchAll = useCallback(async () => {
        try {
            setLoading(true);
            const get = (u) =>
                fetch(`http://localhost:5000/${u}`)
                    .then((r) => r.json())
                    .then((d) => (Array.isArray(d) ? d : []))
                    .catch(() => []);
            const [s, b, p, c] = await Promise.all([get('sales'), get('stock-purchase'), get('purchase'), get('customer')]);
            setSales(s);
            setBatches(b);
            setPurchases(p);
            setCustomers(c);
        } catch (error) {
            console.error('Error fetching profit data:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    useEffect(() => {
        fetch('http://localhost:5000/user')
            .then((res) => res.json())
            .then((data) => setUsers(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching users:', error));
        fetch('http://localhost:5000/userRole')
            .then((res) => res.json())
            .then((data) => setRoles(Array.isArray(data) ? data : []))
            .catch(() => { });
    }, []);

    useEffect(() => {
        const h = (e) => {
            if (rateRef.current && !rateRef.current.contains(e.target)) setIsRateOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    // ===== Sales wise profit hisab =====
    const rows = useMemo(() => {
        const batchMap = new Map(batches.map((b) => [String(b._id), b]));
        const purchaseMap = new Map(purchases.map((p) => [String(p._id), p]));
        const costCache = new Map();
        const unitCostOf = (b) => {
            const k = String(b._id);
            if (!costCache.has(k)) costCache.set(k, getBatchCostPerPcs(b, purchaseMap.get(String(b.purchaseId))));
            return costCache.get(k);
        };

        const out = [];
        sales.forEach((s) => {
            if (!(s.stockAllocations || []).length) return;
            let pcs = 0;
            let revenue = 0;
            let cost = 0;
            let overAcc = 0;
            let underAcc = 0;
            const prodMap = new Map();

            (s.stockAllocations || []).forEach((a) => {
                const net = Math.max(num(a.qty) - num(a.returned), 0);
                if (net <= 0) return;
                const b = batchMap.get(String(a.batchId));
                const kind = a.kind || 'main';

                let r = 0;
                let it = null;
                if (kind === 'main') {
                    it = (s.items || []).find((x) => String(x.productId) === String(a.productId));
                    if (it) r = r2(getSaleItemNetPricePerPcs(s, it) * net);
                }
                const c = b && getPool(a) === 'paid' && !b.isFreeProduct ? r2(unitCostOf(b) * net) : 0;

                pcs += net;
                revenue += r;
                cost += c;
                if (r > 0) {
                    const diff = r2(r - num(b?.sellPrice) * net);
                    overAcc += diff > 0 ? diff : 0;
                    underAcc += diff < 0 ? -diff : 0;
                }

                const pk = String(a.productId);
                if (!prodMap.has(pk)) {
                    const nameItem =
                        it ||
                        (s.items || []).find((x) => String(x.productId) === pk) ||
                        (s.freeItems || []).find((x) => String(x.productId) === pk);
                    prodMap.set(pk, {
                        key: pk,
                        name: nameItem?.productName || b?.productName || 'N/A',
                        pcs: 0,
                        revenue: 0,
                        cost: 0,
                        over: 0,
                        under: 0,
                    });
                }
                const g = prodMap.get(pk);
                g.pcs += net;
                g.revenue += r;
                g.cost += c;
                if (r > 0) {
                    const d2 = r2(r - num(b?.sellPrice) * net);
                    g.over += d2 > 0 ? d2 : 0;
                    g.under += d2 < 0 ? -d2 : 0;
                }
            });

            if (pcs <= 0) return;

            const dateRaw = s.deliveryDate || s.orderDate || s.createdAt || '';
            const ts = (s.deliveredAt ? Date.parse(s.deliveredAt) : 0) || parseDate(dateRaw) || Date.parse(s.createdAt) || 0;

            out.push({
                key: String(s._id),
                saleId: s._id,
                orderNo: s.invoiceNo || s.orderNo,
                customer: s.customer || 'N/A',
                phone: s.phone || '',
                srId: s.srId || '',
                createdBy: s.createdBy || '',
                createdById: s.createdById || '',
                createdByRole: s.createdByRole || '',
                deliveredById: s.deliveredById || '',
                sr: s.sr || '',
                deliveredBy: s.deliveredBy || '',
                directSales: s.directSales === true,
                over: r2(overAcc),
                under: r2(underAcc),
                dateRaw,
                ts,
                dayTs: dayOnly(parseDate(dateRaw) || ts),
                pcs,
                revenue: r2(revenue),
                cost: r2(cost),
                profit: r2(r2(revenue) - r2(cost)),
                products: Array.from(prodMap.values()).map((g) => ({
                    ...g,
                    revenue: r2(g.revenue),
                    cost: r2(g.cost),
                    over: r2(g.over),
                    under: r2(g.under),
                    profit: r2(g.revenue - g.cost),
                })),
            });
        });

        return out.sort((a, b) => b.ts - a.ts);
    }, [sales, batches, purchases]);

    // ===== Filter =====
    const filtered = useMemo(() => {
        const st = filters.startDate ? dayOnly(parseDate(filters.startDate)) : 0;
        const en = filters.endDate ? dayOnly(parseDate(filters.endDate)) : 0;
        const inv = filters.invoiceNo.trim().toLowerCase();
        const cu = filters.customer.trim().toLowerCase();
        const cbu = filters.createdByUser.trim().toLowerCase();
        const dl = filters.deliveredBy.trim().toLowerCase();
        return rows.filter((r) => {
            if (st && r.dayTs < st) return false;
            if (en && r.dayTs > en) return false;
            if (inv && !String(r.orderNo || '').toLowerCase().includes(inv)) return false;
            if (cu && !String(r.customer || '').toLowerCase().includes(cu)) return false;
            if (filters.customerContact && r.phone && r.phone !== filters.customerContact) return false;
            if (directOnly && !r.directSales) return false;
            if (filters.createdByRole) {
                if (roleKey(r.createdByRole) !== roleKey(filters.createdByRole)) return false;
                if (roleKey(filters.createdByRole) !== 'superadmin') {
                    if (filters.createdByUserId) {
                        if (String(r.createdById) !== String(filters.createdByUserId)) return false;
                    } else if (cbu && !String(r.createdBy || '').toLowerCase().includes(cbu)) return false;
                }
            }
            if (filters.deliveredById ? String(r.deliveredById) !== String(filters.deliveredById) : dl && !String(r.deliveredBy || '').toLowerCase().includes(dl)) return false;
            if (rateFilter.length > 0) {
                const isOver = r.over > 0;
                const isUnder = r.under > 0;
                const isLevel = !isOver && !isUnder;
                const ok =
                    (rateFilter.includes('Over Rate') && isOver) ||
                    (rateFilter.includes('Under Rate') && isUnder) ||
                    (rateFilter.includes('Level Rate') && isLevel);
                if (!ok) return false;
            }
            if (filters.result === 'profit' && r.profit < 0) return false;
            if (filters.result === 'loss' && r.profit >= 0) return false;
            return true;
        });
    }, [rows, filters, directOnly, rateFilter]);

    const selectedRows = filtered.filter((r) => selectedIds.includes(r.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;

    const totals = useMemo(() => {
        const t = { pcs: 0, cost: 0, revenue: 0, profit: 0, over: 0, under: 0 };
        summaryRows.forEach((r) => {
            t.pcs += r.pcs;
            t.cost += r.cost;
            t.revenue += r.revenue;
            t.profit += r.profit;
            t.over += r.over;
            t.under += r.under;
        });
        return { pcs: t.pcs, cost: r2(t.cost), revenue: r2(t.revenue), profit: r2(t.profit), over: r2(t.over), under: r2(t.under) };
    }, [summaryRows]);

    // ===== Pagination =====
    const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filtered.slice(start, start + itemsPerPage);
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.key));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.key);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    // ===== Handlers =====
    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const patch = (obj) => {
        setFilters((p) => ({ ...p, ...obj }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setDirectOnly(false);
        setRateFilter([]);
        setIsRateOpen(false);
        setCurrentPage(1);
    };
    const handleToggleRate = (opt) => {
        setRateFilter((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
        setCurrentPage(1);
    };
    const toggleRow = (key) => setOpenRows((prev) => ({ ...prev, [key]: !prev[key] }));

    const activeCount =
        Object.entries(filters).filter(([k, v]) => v && !['customerContact', 'createdByUserId', 'deliveredById'].includes(k)).length + (directOnly ? 1 : 0) + (rateFilter.length > 0 ? 1 : 0);

    const customerOptions = customers
        .filter((c) => {
            const s = filters.customer.toLowerCase();
            const n = (c.businessName || c.name || '').toLowerCase();
            return n.includes(s) || (c.contactNumber || '').toLowerCase().includes(s);
        })
        .slice(0, 50)
        .map((c) => ({ key: c._id, title: c.businessName || c.name || '', sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', value: c }));

    const invoiceOptions = (() => {
        const q = filters.invoiceNo.trim().toLowerCase();
        const seen = new Set();
        const list = [];
        rows.forEach((r) => {
            const k = String(r.orderNo || '').trim();
            if (!k || seen.has(k.toLowerCase())) return;
            if (q && !k.toLowerCase().includes(q)) return;
            seen.add(k.toLowerCase());
            list.push({ key: `${r.key}-${k}`, title: k, sub: r.customer || '', value: k });
        });
        return list.slice(0, 200);
    })();

    const phoneOfUser = (id) => users.find((u) => String(u._id) === String(id))?.phone || '';
    const creatorPhoneOf = (r) =>
        phoneOfUser(r.createdById) || (!r.createdBy || r.createdBy === r.sr ? phoneOfUser(r.srId) : '');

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
        const q = (filters.createdByUser || '').toLowerCase();
        return users
            .filter((u) => roleKey(u.role) === roleKey(filters.createdByRole) && ((u.name || '').toLowerCase().includes(q) || (u.phone || '').toLowerCase().includes(q)))
            .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', value: u }));
    })();
    const userOptions = (role, term) => {
        const q = (term || '').toLowerCase();
        return users
            .filter((u) => u.role === role && ((u.name || '').toLowerCase().includes(q) || (u.phone || '').toLowerCase().includes(q)))
            .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', value: u }));
    };

    const toggleBtn = (r, isOpen) => (
        <button
            type="button"
            onClick={() => toggleRow(r.key)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[10px] font-bold cursor-pointer whitespace-nowrap"
        >
            {r.products.length} product
            <FaChevronDown size={8} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaChartLine size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Sales Wise Profit</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">প্রতিটা sales order থেকে কত cost, কত sell আর কত profit হয়েছে</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={fetchAll}
                        aria-label="Refresh"
                        className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                        <FaSyncAlt size={12} className={loading ? 'animate-spin' : ''} />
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

                    <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-4 pt-4 border-t border-slate-100`}>
                        <div>
                            <span className={labelCls}>Start Date</span>
                            <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                        </div>
                        <div>
                            <span className={labelCls}>End Date</span>
                            <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                        </div>
                        <div>
                            <div className="flex items-center justify-between">
                                <span className={labelCls}>Invoice</span>
                                <label className="flex items-center gap-1 text-[11px] font-semibold text-teal-700 cursor-pointer select-none mb-1">
                                    <input
                                        type="checkbox"
                                        checked={directOnly}
                                        onChange={(e) => {
                                            setDirectOnly(e.target.checked);
                                            setCurrentPage(1);
                                        }}
                                        className="w-3.5 h-3.5 accent-teal-600 cursor-pointer"
                                    />
                                    Direct Sales
                                </label>
                            </div>
                            <ComboBox
                                value={filters.invoiceNo}
                                placeholder="Search or select invoice..."
                                options={invoiceOptions}
                                emptyText="No invoice found"
                                onType={(v) => setFilter('invoiceNo', v)}
                                onPick={(o) => setFilter('invoiceNo', o.value)}
                                onClear={() => setFilter('invoiceNo', '')}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Customer</span>
                            <ComboBox
                                value={filters.customer}
                                placeholder="Search or select customer..."
                                options={customerOptions}
                                emptyText="No customer found"
                                onType={(v) => patch({ customer: v, customerContact: '' })}
                                onPick={(o) => patch({ customer: o.value.businessName || o.value.name || '', customerContact: o.value.contactNumber || '' })}
                                onClear={() => patch({ customer: '', customerContact: '' })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Created By</span>
                            <SelectBox
                                value={filters.createdByRole}
                                options={createdByRoleOptions}
                                onChange={(v) => patch({ createdByRole: v, createdByUser: '', createdByUserId: '' })}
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
                                    onType={(v) => patch({ createdByUser: v, createdByUserId: '' })}
                                    onPick={(o) => patch({ createdByUser: o.value.name, createdByUserId: o.value._id })}
                                    onClear={() => patch({ createdByUser: '', createdByUserId: '' })}
                                />
                            </div>
                        )}
                        <div>
                            <span className={labelCls}>Delivery Man</span>
                            <ComboBox
                                value={filters.deliveredBy}
                                placeholder="Search or select delivery man..."
                                options={userOptions('Delivery Man', filters.deliveredBy)}
                                emptyText="No delivery man found"
                                onType={(v) => patch({ deliveredBy: v, deliveredById: '' })}
                                onPick={(o) => patch({ deliveredBy: o.value.name, deliveredById: o.value._id })}
                                onClear={() => patch({ deliveredBy: '', deliveredById: '' })}
                            />
                        </div>
                        <div className="relative" ref={rateRef}>
                            <span className={labelCls}>Rate</span>
                            <button
                                type="button"
                                onClick={() => setIsRateOpen((p) => !p)}
                                className={`${inputCls} flex items-center justify-between gap-2 text-left cursor-pointer`}
                            >
                                <span className="truncate">
                                    {rateFilter.length === 0 ? 'All' : rateFilter.join(', ')}
                                </span>
                                <FaChevronDown size={10} className={`shrink-0 transition-transform ${isRateOpen ? 'rotate-180' : ''}`} />
                            </button>
                            {isRateOpen && (
                                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 max-h-60 overflow-y-auto">
                                    {RATE_OPTIONS.map((opt) => (
                                        <label
                                            key={opt}
                                            className="flex items-center gap-2.5 px-3 h-10 hover:bg-brand-50 cursor-pointer text-sm font-medium text-slate-700"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={rateFilter.includes(opt)}
                                                onChange={() => handleToggleRate(opt)}
                                                className="w-4 h-4 accent-brand-600 cursor-pointer"
                                            />
                                            {opt}
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div>
                            <span className={labelCls}>Result</span>
                            <SelectBox
                                value={filters.result}
                                options={RESULT_OPTIONS}
                                onChange={(v) => setFilter('result', v)}
                                placeholder="All"
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Profits</span>
                            <span className="hidden sm:inline">Profit Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            {isSelectionMode && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="h-6 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[10px] sm:text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                    Clear Selection ({selectedRows.length})
                                </button>
                            )}
                            <span className="bg-orange-50 text-orange-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Sold: </span>
                                <span className="hidden sm:inline">Net Sold: </span>
                                {fmt(totals.pcs)} pcs
                            </span>
                            <span className="bg-violet-50 text-violet-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Cost: </span>
                                <span className="hidden sm:inline">Total Cost: </span>
                                ৳{fmt(totals.cost)}
                            </span>
                            <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Sell: </span>
                                <span className="hidden sm:inline">Total Sell: </span>
                                ৳{fmt(totals.revenue)}
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Over: </span>
                                <span className="hidden sm:inline">Over Rate: </span>
                                ৳{fmt(totals.over)}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Under: </span>
                                <span className="hidden sm:inline">Under Rate: </span>
                                ৳{fmt(totals.under)}
                            </span>
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${totals.profit < 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                                    }`}
                            >
                                <span className="sm:hidden">{totals.profit < 0 ? 'Loss: ' : 'Profit: '}</span>
                                <span className="hidden sm:inline">{totals.profit < 0 ? 'Total Loss: ' : 'Total Profit: '}</span>
                                {money(totals.profit)}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No profit record found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((r) => {
                                    const isOpen = !!openRows[r.key];
                                    const amts = [
                                        ['Sold', `${fmt(r.pcs)} pcs`, 'text-orange-600'],
                                        ['Cost', `৳${fmt(r.cost)}`, 'text-violet-600'],
                                        ['Sell', `৳${fmt(r.revenue)}`, 'text-brand-700'],
                                        ['Over', `৳${fmt(r.over)}`, r.over > 0 ? 'text-emerald-600' : 'text-slate-400'],
                                        ['Under', `৳${fmt(r.under)}`, r.under > 0 ? 'text-rose-600' : 'text-slate-400'],
                                    ];
                                    return (
                                        <div key={r.key} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${r.profit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">{r.customer}{r.phone ? <span className="font-normal text-slate-400"> · {r.phone}</span> : null}</p>
                                                        <button
                                                            type="button"
                                                            onClick={() => navigate(`/sales-details/${r.saleId}`)}
                                                            className="shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer"
                                                        >
                                                            #{r.orderNo}
                                                        </button>
                                                    </div>
                                                    <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                        <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                        {showDate(r.ts, r.dateRaw)}
                                                    </p>
                                                    {r.directSales ? (
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <DirectPill />
                                                            {toggleBtn(r, isOpen)}
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                                <span className="uppercase text-slate-400 font-bold">SR: </span>
                                                                {r.sr || 'N/A'}{phoneOfUser(r.srId) ? ` (${phoneOfUser(r.srId)})` : ''}
                                                                <span className="uppercase text-slate-400 font-bold ml-2">Del: </span>
                                                                {r.deliveredBy || 'N/A'}{phoneOfUser(r.deliveredById) ? ` (${phoneOfUser(r.deliveredById)})` : ''}
                                                            </p>
                                                            <div>{toggleBtn(r, isOpen)}</div>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="shrink-0 w-[112px] flex flex-col gap-px">
                                                    {amts.map(([l, v, c]) => (
                                                        <div key={l} className="flex items-center justify-between rounded bg-slate-50 px-1.5 leading-[14px]">
                                                            <span className="text-[8.5px] font-bold text-slate-400 uppercase">{l}</span>
                                                            <span className={`text-[10px] font-bold whitespace-nowrap ${c}`}>{v}</span>
                                                        </div>
                                                    ))}
                                                    <div className={`flex items-center justify-between rounded px-1.5 leading-[16px] ${r.profit >= 0 ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                                                        <span className="text-[8.5px] font-bold text-slate-500 uppercase">{r.profit >= 0 ? 'Profit' : 'Loss'}</span>
                                                        <span className={`text-[10.5px] font-extrabold whitespace-nowrap ${profitColor(r.profit)}`}>{money(r.profit)}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {isOpen && (
                                                <div className="mt-2 pt-2 border-t border-dashed border-slate-200 space-y-1.5">
                                                    {r.products.map((p) => (
                                                        <div key={p.key} className="rounded-lg bg-slate-50 px-2 py-1.5">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <p className="text-[11.5px] font-bold text-slate-700 truncate min-w-0">{p.name}</p>
                                                                <span className={`shrink-0 text-[11px] font-extrabold ${profitColor(p.profit)}`}>{money(p.profit)}</span>
                                                            </div>
                                                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-[10px] font-semibold">
                                                                <span className="text-orange-600">{fmt(p.pcs)} pcs</span>
                                                                <span className="text-violet-600">Cost ৳{fmt(p.cost)}</span>
                                                                <span className="text-brand-700">Sell ৳{fmt(p.revenue)}</span>
                                                                <span className={p.over > 0 ? 'text-emerald-600' : 'text-slate-400'}>Over ৳{fmt(p.over)}</span>
                                                                <span className={p.under > 0 ? 'text-rose-600' : 'text-slate-400'}>Under ৳{fmt(p.under)}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}

                            </div>

                            {/* Desktop table */}
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs [&_td]:!align-middle [&_td]:whitespace-nowrap [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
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
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Created By</th>
                                            <th className="px-3 py-3">Delivery Man</th>
                                            <th className="px-3 py-3 text-right">Net Sold</th>
                                            <th className="px-3 py-3 text-right">Cost</th>
                                            <th className="px-3 py-3 text-right">Sell</th>
                                            <th className="px-3 py-3 text-right">Over Rate</th>
                                            <th className="px-3 py-3 text-right">Under Rate</th>
                                            <th className="px-3 py-3 text-right">Profit</th>
                                        </tr>
                                    </thead>

                                    {current.map((r, i) => {
                                        const isOpen = !!openRows[r.key];
                                        return (
                                            <tbody key={r.key} className="border-t border-slate-100 text-slate-700">
                                                <tr className={isOpen || selectedIds.includes(r.key) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(r.key)}
                                                            onChange={() => handleSelectRow(r.key)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">
                                                        <div>{showDate(r.ts, r.dateRaw)}</div>
                                                        <div className="mt-1">{toggleBtn(r, isOpen)}</div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-bold text-slate-800">{r.customer}</div>
                                                        {r.phone && <div className="text-[11px] text-slate-400">📞 {r.phone}</div>}
                                                        <div className="mt-0.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => navigate(`/sales-details/${r.saleId}`)}
                                                                title="View Invoice"
                                                                className="font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer"
                                                            >
                                                                #{r.orderNo}
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap font-medium">
                                                        <div>{r.createdBy || r.sr || 'N/A'}</div>
                                                        {r.createdBy && r.createdByRole && (
                                                            <div className="text-[11px] font-semibold text-violet-600 mt-0.5">({r.createdByRole})</div>
                                                        )}
                                                        {creatorPhoneOf(r) && (
                                                            <div className="text-[11px] text-slate-400 mt-0.5">📞 {creatorPhoneOf(r)}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap font-medium">{r.directSales ? <DirectPill /> : <>{r.deliveredBy || 'N/A'}{phoneOfUser(r.deliveredById) ? <span className="block text-[11px] text-slate-400">📞 {phoneOfUser(r.deliveredById)}</span> : null}</>}</td>
                                                    <td className="px-3 py-3 text-right font-bold text-orange-600 whitespace-nowrap">{fmt(r.pcs)} pcs</td>
                                                    <td className="px-3 py-3 text-right font-bold text-violet-600 whitespace-nowrap">৳{fmt(r.cost)}</td>
                                                    <td className="px-3 py-3 text-right font-bold text-brand-700 whitespace-nowrap">৳{fmt(r.revenue)}</td>
                                                    <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${r.over > 0 ? 'text-emerald-600' : 'text-slate-300'}`}>৳{fmt(r.over)}</td>
                                                    <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${r.under > 0 ? 'text-rose-600' : 'text-slate-300'}`}>৳{fmt(r.under)}</td>
                                                    <td className={`px-3 py-3 text-right font-extrabold whitespace-nowrap ${profitColor(r.profit)}`}>{money(r.profit)}</td>
                                                </tr>

                                                {isOpen &&
                                                    r.products.map((p) => (
                                                        <tr key={p.key} className="bg-slate-50/70 text-[13px] border-l-4 border-brand-200">
                                                            <td className="px-3 py-2"></td>
                                                            <td className="px-3 py-2 hidden md:table-cell"></td>
                                                            <td className="px-3 py-2"></td>
                                                            <td className="px-3 py-2 font-semibold text-slate-700 whitespace-nowrap">{p.name}</td>
                                                            <td className="px-3 py-2" colSpan={2}></td>
                                                            <td className="px-3 py-2 text-right font-semibold text-orange-600 whitespace-nowrap">{fmt(p.pcs)} pcs</td>
                                                            <td className="px-3 py-2 text-right font-semibold text-violet-600 whitespace-nowrap">৳{fmt(p.cost)}</td>
                                                            <td className="px-3 py-2 text-right font-semibold text-brand-700 whitespace-nowrap">৳{fmt(p.revenue)}</td>
                                                            <td className={`px-3 py-2 text-right font-semibold whitespace-nowrap ${p.over > 0 ? 'text-emerald-600' : 'text-slate-300'}`}>৳{fmt(p.over)}</td>
                                                            <td className={`px-3 py-2 text-right font-semibold whitespace-nowrap ${p.under > 0 ? 'text-rose-600' : 'text-slate-300'}`}>৳{fmt(p.under)}</td>
                                                            <td className={`px-3 py-2 text-right font-bold whitespace-nowrap ${profitColor(p.profit)}`}>{money(p.profit)}</td>
                                                        </tr>
                                                    ))}
                                            </tbody>
                                        );
                                    })}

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

export default ProfitSalesWise;