import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaTruck, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiPhone, FiBriefcase } from 'react-icons/fi';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const round2 = (v) => Math.round(n(v) * 100) / 100;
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

const getPerUnit = (it, total) => {
    if (!it) return 0;
    if (n(it.pcsPerUnit) > 0) return n(it.pcsPerUnit);
    const unitQty = n(it.unitQty);
    return unitQty > 0 ? (total - n(it.pcsQty) - n(it.subQty) * n(it.pcsPerSub)) / unitQty : 0;
};

const getDeliveredBy = (o) => o.deliveredBy || o.deliveryBy || o.deliveryMan || o.deliveryPerson || '';

const TONES = {
    Main: { l: 'text-orange-500', v: 'text-orange-600', c: 'bg-orange-50 text-orange-600' },
    Free: { l: 'text-emerald-500', v: 'text-emerald-700', c: 'bg-emerald-50 text-emerald-600' },
    'Others Free': { l: 'text-amber-500', v: 'text-amber-700', c: 'bg-amber-50 text-amber-600' },
};

// 0 hole bad dibe: "2 Bundle", "2 Bundle 5 Pcs"
const qtyText = (tuple, unit, subUnit, parentMode) => {
    const [u, s, p] = tuple;
    const parts = [];
    if (u > 0) parts.push(`${u} ${unit || 'Unit'}`);
    if (parentMode && s > 0) parts.push(`${s} ${subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    product: '',
    company: '',
    companyContact: '',
    deliveredBy: '',
    deliveredById: '',
    route: '',
    returnStatus: '',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['date', 'product', 'company', 'delivered', 'ordQty', 'total', 'notRec', 'notRecAmt', 'netQty', 'netAmt'];
const DEFAULT_PRINT_COLS = {
    date: true,
    product: true,
    company: true,
    delivered: true,
    total: true,
    notRecAmt: true,
    netAmt: true,
};

// column name er niche ekta soto dag: dag thakle print e ashbe, click korle on/off
const PrintTh = ({ on, onToggle, label, align = '' }) => (
    <th className={`px-3 py-3 ${align}`}>
        <button
            type="button"
            onClick={onToggle}
            title={on ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun'}
            className={`inline-block uppercase tracking-wide cursor-pointer select-none leading-tight pb-px border-b ${on ? 'border-brand-300' : 'border-transparent'}`}
        >
            {label}
        </button>
    </th>
);

// (P) button
const PcsBtn = ({ on, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        title={on ? 'Pcs alada column e print hobe - click kore bad din' : 'Pcs print e ashbe na - click kore add korun'}
        className={`ml-1 px-1.5 py-px rounded-full text-[10px] font-bold normal-case tracking-normal cursor-pointer select-none ${on ? 'bg-brand-50 text-brand-600' : 'bg-slate-100 text-slate-400'}`}
    >
        (P)
    </button>
);

// Ord Qty / Not Rec / Net Qty: column (underline) ba (P), ekshathe shudhu ekta on thakbe
const GroupTh = ({ label, mode, onQty, onPcs }) => (
    <th className="px-3 py-3 text-center">
        <button
            type="button"
            onClick={onQty}
            title={mode === 'qty' ? 'Print e ashbe - click kore bad din' : 'Print e ashbe na - click kore add korun'}
            className={`inline-block uppercase tracking-wide cursor-pointer select-none leading-tight pb-px border-b ${mode === 'qty' ? 'border-brand-300' : 'border-transparent'}`}
        >
            {label}
        </button>
        <PcsBtn on={mode === 'pcs'} onClick={onPcs} />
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

const RETURN_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'none', label: 'Received' },
    { value: 'has', label: 'Not Received' },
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

const QtyCell = ({ lines, unit, subUnit, parentMode, emptyText = '—', hideMainLabel = true }) => {
    if (!lines || lines.length === 0) {
        return <span className="text-slate-300 font-semibold text-xs">{emptyText}</span>;
    }
    const hideLabel = hideMainLabel && lines.length === 1 && lines[0].label === 'Main';
    return (
        <div className="flex flex-col items-center justify-center gap-1">
            {lines.map((l) => {
                const t = TONES[l.label];
                return (
                    <div key={l.label} className="flex items-center justify-center whitespace-nowrap gap-1.5">
                        {!hideLabel && (
                            <span className={`font-extrabold uppercase text-[9px] ${t.l}`}>{l.label}</span>
                        )}
                        <span className={`text-[11px] font-bold ${t.v}`}>
                            {qtyText(l.tuple, unit, subUnit, parentMode)}
                        </span>
                        <span className={`rounded-full font-extrabold px-1 py-px text-[10px] ${t.c}`}>
                            ({fmt(l.tuple[3])})
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

const SaleNetDeliveryRepo = () => {
    const location = useLocation();

    const [orders, setOrders] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [users, setUsers] = useState([]);
    const [products, setProducts] = useState([]);
    const [routes, setRoutes] = useState([]);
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
    // proti group: 'qty' (column, default) | 'pcs' (shudhu Pcs column) | '' (off)
    const [grp, setGrp] = useState({ ord: 'qty', ret: 'qty', net: 'qty' });
    const toggleGrp = (k, mode) => setGrp((g) => ({ ...g, [k]: g[k] === mode ? '' : mode }));

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [res, coRes, uRes, pRes, rRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/company`),
                fetch(`${API}/user`),
                fetch(`${API}/product`),
                fetch(`${API}/route`),
            ]);
            const data = await res.json().catch(() => []);
            const coData = await coRes.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            const pData = await pRes.json().catch(() => []);
            const rData = await rRes.json().catch(() => []);
            setProducts(Array.isArray(pData) ? pData : []);
            setRoutes(Array.isArray(rData) ? rData : []);
            setOrders(Array.isArray(data) ? data : []);
            setCompanies(Array.isArray(coData) ? coData : []);
            setUsers(Array.isArray(uData) ? uData : []);
        } catch (error) {
            console.error('Error fetching net delivery data:', error);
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
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount =
        Object.entries(filters).filter(
            ([k, v]) => v && !['companyContact', 'deliveredById'].includes(k)
        ).length + (directOnly ? 1 : 0);

    const deliveredOrders = useMemo(() => orders.filter((o) => o.status === 'Delivered'), [orders]);

    const filteredOrders = useMemo(
        () =>
            deliveredOrders.filter((o) => {
                if (directOnly && !o.directSales) return false;
                if (filters.deliveredById) {
                    if (String(o.deliveredById) !== String(filters.deliveredById)) return false;
                } else if (filters.deliveredBy && !has(getDeliveredBy(o), filters.deliveredBy)) return false;
                if (filters.route && !has(o.route, filters.route)) return false;
                if (!filters.startDate && !filters.endDate) return true;
                const d = parseToLocalDate(o.deliveryDate);
                if (!d) return false;
                if (filters.startDate) {
                    const s = parseToLocalDate(filters.startDate);
                    if (s && d < s) return false;
                }
                if (filters.endDate) {
                    const e = parseToLocalDate(filters.endDate);
                    if (e && d > e) return false;
                }
                return true;
            }),
        [deliveredOrders, filters, directOnly]
    );

    // Same delivery date + company + product + route + delivered by = ek row
    const rows = useMemo(() => {
        const map = new Map();
        const getEntry = (o, company, name, base, total) => {
            const deliveryDate = o.deliveryDate || '';
            const route = o.route || '';
            const deliveredBy = getDeliveredBy(o);
            const key = `${deliveryDate}|${company}|${base?.companyContact || ''}|${name}|${route}|${deliveredBy}`;
            if (!map.has(key)) {
                map.set(key, {
                    rowId: key,
                    deliveryDate,
                    route,
                    deliveredBy,
                    productName: name,
                    companyContact: base?.companyContact || '',
                    company,
                    unit: base?.unit,
                    subUnit: base?.subUnit,
                    parentMode: base?.parentMode === true,
                    perUnit: getPerUnit(base, total),
                    perSub: n(base?.pcsPerSub),
                    mainQty: 0,
                    freeQty: 0,
                    othersQty: 0,
                    retMain: 0,
                    retFree: 0,
                    retOthers: 0,
                    grandTotal: 0,
                    returnAmount: 0,
                    lastAt: 0,
                });
            }
            const e = map.get(key);
            if (!e.perUnit) e.perUnit = getPerUnit(base, total);
            const orderTime =
                new Date(o.deliveredAt || o.createdAt || 0).getTime() ||
                (parseInt(String(o._id || '').slice(0, 8), 16) || 0) * 1000;
            if (orderTime > e.lastAt) e.lastAt = orderTime;
            return e;
        };

        filteredOrders.forEach((o) => {
            const snap = o.orderSnapshot;

            // Main products
            const delItems = o.items || [];
            const ordItems = snap?.items || delItems;
            const names = [];
            [...ordItems, ...delItems].forEach((it) => {
                if (it.productName && !names.includes(it.productName)) names.push(it.productName);
            });

            names.forEach((name) => {
                const ordIt = ordItems.find((x) => x.productName === name);
                const delIt = delItems.find((x) => x.productName === name);
                const base = ordIt || delIt;

                const ordMain = n(ordIt?.totalPcs ?? ordIt?.totalQty);
                const delMain = n(delIt?.totalPcs ?? delIt?.totalQty);
                const ordFree = n(ordIt?.freeQty);
                const delFree = n(delIt?.freeQty);

                const retMain = Math.max(ordMain - delMain, 0);
                const retFree = Math.max(ordFree - delFree, 0);
                const price = n(ordIt?.sellPricePcs);

                const e = getEntry(o, base?.company || '', name, base, ordMain);
                e.mainQty += ordMain;
                e.freeQty += ordFree;
                e.retMain += retMain;
                e.retFree += retFree;
                e.grandTotal += n(ordIt?.itemTotal ?? ordIt?.subtotal);
                e.returnAmount += retMain * price;
            });

            // Others Free products
            const delFreeItems = o.freeItems || [];
            const ordFreeItems = snap?.freeItems || delFreeItems;
            const fNames = [];
            [...ordFreeItems, ...delFreeItems].forEach((it) => {
                if (it.productName && !fNames.includes(it.productName)) fNames.push(it.productName);
            });

            fNames.forEach((name) => {
                const ordIt = ordFreeItems.find((x) => x.productName === name);
                const delIt = delFreeItems.find((x) => x.productName === name);
                const base = ordIt || delIt;
                const ordQty = n(ordIt?.totalQty);
                const delQty = n(delIt?.totalQty);
                const e = getEntry(o, base?.company || '', name, base, ordQty);
                e.othersQty += ordQty;
                e.retOthers += Math.max(ordQty - delQty, 0);
            });
        });

        return Array.from(map.values())
            .map((e) => {
                const mk = (total) => [...splitQty(total, e.perUnit, e.perSub, e.parentMode), total];
                const buildLines = (m, f, ot, hideZeroMain) => {
                    const l = [];
                    if (m > 0 || (!hideZeroMain && f <= 0 && ot <= 0)) l.push({ label: 'Main', tuple: mk(m) });
                    if (f > 0) l.push({ label: 'Free', tuple: mk(f) });
                    if (ot > 0) l.push({ label: 'Others Free', tuple: mk(ot) });
                    return l;
                };
                const grandTotal = round2(e.grandTotal);
                const returnAmount = round2(e.returnAmount);
                const netMain = Math.max(e.mainQty - e.retMain, 0);
                const netFree = Math.max(e.freeQty - e.retFree, 0);
                const netOthers = Math.max(e.othersQty - e.retOthers, 0);
                return {
                    ...e,
                    lines: buildLines(e.mainQty, e.freeQty, e.othersQty, false),
                    retLines: buildLines(e.retMain, e.retFree, e.retOthers, true),
                    netLines: buildLines(netMain, netFree, netOthers, false),
                    netQty: netMain + netFree + netOthers,
                    totalQty: e.mainQty + e.freeQty + e.othersQty,
                    returnQty: e.retMain + e.retFree + e.retOthers,
                    grandTotal,
                    returnAmount,
                    netAmount: round2(grandTotal - returnAmount),
                };
            })
            .sort((a, b) => {
                const da = parseToLocalDate(a.deliveryDate)?.getTime() || 0;
                const db = parseToLocalDate(b.deliveryDate)?.getTime() || 0;
                return db - da || b.lastAt - a.lastAt || a.productName.localeCompare(b.productName);
            });
    }, [filteredOrders]);

    // ---------- Options ----------
    const companyItems = useMemo(
        () => companies.map((c) => ({ _id: c._id, name: c.businessName || '', phone: c.contactNumber || '' })),
        [companies]
    );
    const getCompanyPhone = useCallback(
        (name) =>
            companyItems.find((c) => c.name.trim().toLowerCase() === (name || '').trim().toLowerCase())?.phone || '',
        [companyItems]
    );

    // ---------- Options (database থেকে: সব product / company / delivery man / route) ----------
    const productOptions = useMemo(
        () =>
            products
                .filter((p) => p.productName && p.isActive !== false)
                .map((p) => {
                    const phone = p.companyContact || getCompanyPhone(p.company);
                    return {
                        key: `p-${p._id}`,
                        title: p.productName.trim(),
                        sub: `🏢 ${p.company || 'N/A'}${phone ? ` | 📞 ${phone}` : ''}`,
                        value: { name: p.productName.trim(), company: (p.company || '').trim(), phone },
                    };
                }),
        [products, getCompanyPhone]
    );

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

    const deliveredByOptions = useMemo(
        () =>
            users
                .filter((u) => String(u.role || '').trim().toLowerCase() === 'delivery man')
                .map((u) => ({
                    key: `u-${u._id}`,
                    title: (u.name || '').trim(),
                    sub: u.phone ? `📞 ${u.phone}` : '',
                    value: { name: (u.name || '').trim(), id: String(u._id) },
                }))
                .filter((o) => o.title),
        [users]
    );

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

    const getDeliveryPhone = (r) =>
        users.find(
            (u) => u.role === 'Delivery Man' && (u.name || '').trim().toLowerCase() === (r.deliveredBy || '').trim().toLowerCase()
        )?.phone || '';

    // ---------- Filtering ----------
    const filteredRows = useMemo(
        () =>
            rows.filter((r) => {
                if (filters.product && !has(r.productName, filters.product)) return false;
                if (filters.company && !has(r.company, filters.company)) return false;
                if (filters.companyContact) {
                    const phone = (r.companyContact || getCompanyPhone(r.company));
                    if (phone && phone !== filters.companyContact) return false;
                }
                if (filters.returnStatus === 'has' && r.returnQty <= 0) return false;
                if (filters.returnStatus === 'none' && r.returnQty > 0) return false;
                return true;
            }),
        [rows, filters.product, filters.company, filters.companyContact, filters.returnStatus, getCompanyPhone]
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
    const grpKeys = (mode, qtyKey, pcsKey) => (mode === 'qty' ? [qtyKey] : mode === 'pcs' ? [pcsKey] : []);
    const printColKeys = PRINT_COL_KEYS.flatMap((k) => {
        if (k === 'ordQty') return grpKeys(grp.ord, 'ordQty', 'ordPcs');
        if (k === 'notRec') return grpKeys(grp.ret, 'notRec', 'notRecPcs');
        if (k === 'netQty') return grpKeys(grp.net, 'netQty', 'netPcs');
        return printCols[k] ? [k] : [];
    });
    const printDisabled = loading || printColKeys.length === 0;


    const summaryQty = summaryRows.reduce((s, r) => s + r.totalQty, 0);
    const summaryNetQty = summaryRows.reduce((s, r) => s + r.netQty, 0);
    const summaryGrand = summaryRows.reduce((s, r) => s + r.grandTotal, 0);
    const summaryRetQty = summaryRows.reduce((s, r) => s + r.returnQty, 0);
    const summaryRetAmount = summaryRows.reduce((s, r) => s + r.returnAmount, 0);
    const summaryNet = summaryRows.reduce((s, r) => s + r.netAmount, 0);

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaTruck size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Net Delivery Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Delivered order — Date, Company, Product, Route ও Delivery Man একই হলে এক row। কম Delivery = Return।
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
                            <WhatsAppButton page="saleNetDeliveryReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="saleNetDeliveryReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                                <span className={labelCls}>Delivery Start Date</span>
                                <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                            </div>
                            <div>
                                <span className={labelCls}>Delivery End Date</span>
                                <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                            </div>
                            <div>
                                <span className={labelCls}>Product</span>
                                <ComboBox
                                    value={filters.product}
                                    placeholder="Search or select product..."
                                    options={matchOpts(productOptions, filters.product)}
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
                                <span className={labelCls}>Delivered By</span>
                                <ComboBox
                                    value={filters.deliveredBy}
                                    placeholder="Search or select delivery man..."
                                    options={matchOpts(deliveredByOptions, filters.deliveredBy)}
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
                                <div className="flex items-center justify-between">
                                    <span className={labelCls}>Received</span>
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
                                <SelectBox value={filters.returnStatus} options={RETURN_OPTIONS} onChange={(v) => setFilter('returnStatus', v)} placeholder="All" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">Net Delivery</h2>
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
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Order Qty: </span>
                                {fmt(summaryQty)}
                            </span>
                            <span className={`${chip} bg-slate-100 text-slate-700`}>
                                <span className="sm:hidden">Grand: </span>
                                <span className="hidden sm:inline">Grand Total: </span>
                                ৳{fmt(summaryGrand)}
                            </span>
                            <span className={`${chip} bg-violet-50 text-violet-700`}>
                                <span className="sm:hidden">Ret Qty: </span>
                                <span className="hidden sm:inline">Return Qty: </span>
                                {fmt(summaryRetQty)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Ret: </span>
                                <span className="hidden sm:inline">Return Amount: </span>
                                ৳{fmt(summaryRetAmount)}
                            </span>
                            <span className={`${chip} bg-teal-50 text-teal-700`}>
                                <span className="sm:hidden">Net Qty: </span>
                                <span className="hidden sm:inline">Net Qty: </span>
                                {fmt(summaryNetQty)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Net: </span>
                                <span className="hidden sm:inline">Net Amount: </span>
                                ৳{fmt(summaryNet)}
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
                        <div className="text-center py-16 text-slate-400 text-sm">No delivered products found!</div>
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
                                    const checked = selectedIds.includes(r.rowId);
                                    const phone = (r.companyContact || getCompanyPhone(r.company));
                                    const qtyProps = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode, small: true };
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-pink-200 bg-pink-50/50' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-emerald-500" />
                                            <div className="flex items-start gap-1.5">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => handleSelectRow(r.rowId)}
                                                    aria-label="Select row"
                                                    className="w-3.5 h-3.5 mt-0.5 accent-pink-500 cursor-pointer shrink-0"
                                                />
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight">{r.productName}</p>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight flex items-center gap-1 min-w-0 whitespace-nowrap">
                                                        <FiBriefcase className="w-3 h-3 text-slate-400 shrink-0" />
                                                        <span className="truncate">{r.company || 'N/A'}</span>
                                                        {phone && (
                                                            <>
                                                                <span className="text-slate-300 shrink-0">|</span>
                                                                <FiPhone className="w-3 h-3 text-slate-400 shrink-0" />
                                                                <span className="shrink-0">{phone}</span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1.5 whitespace-nowrap min-w-0">
                                                        <span className="shrink-0">
                                                            <span className="uppercase text-slate-400 font-bold">Del: </span>
                                                            {r.deliveryDate || 'N/A'}
                                                        </span>
                                                        <span className="text-slate-300 shrink-0">|</span>
                                                        <span className="truncate">{r.deliveredBy || 'N/A'}</span>
                                                        {r.deliveredBy && getDeliveryPhone(r) && (
                                                            <span className="shrink-0 text-slate-400">📞 {getDeliveryPhone(r)}</span>
                                                        )}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap truncate">
                                                        <span className="uppercase text-slate-400 font-bold">Route: </span>
                                                        {r.route || 'N/A'}
                                                    </p>
                                                    <div className="mt-0.5">
                                                        <p className="text-[9px] uppercase font-bold text-slate-400 mb-0.5">Ord Qty</p>
                                                        <QtyCell lines={r.lines} {...qtyProps} />
                                                    </div>
                                                    {r.returnQty > 0 && (
                                                        <div className="mt-0.5 text-center">
                                                            <p className="text-[9px] uppercase font-bold text-slate-400 mb-0.5">Not Rec Qty</p>
                                                            <QtyCell lines={r.retLines} {...qtyProps} />
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="shrink-0 text-right text-[11px] leading-snug text-slate-600 whitespace-nowrap tabular-nums">
                                                    <p>Grand Total: ৳{fmt(r.grandTotal)}</p>
                                                    <p className="text-rose-600">Not Rec Amt: ৳{fmt(r.returnAmount)}</p>
                                                    <p className="text-emerald-700 font-semibold">Net Amt: ৳{fmt(r.netAmount)}</p>
                                                    <div className="mt-1.5">
                                                        <p className="text-[9px] uppercase font-bold text-slate-400 mb-0.5">Net Qty</p>
                                                        <QtyCell lines={r.netLines} {...qtyProps} />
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
                                            <PrintTh label="Delivered By" on={printCols.delivered} onToggle={() => togglePrintCol('delivered')} />
                                            <th className="px-3 py-3">Route</th>
                                            <GroupTh label="Ord Qty" mode={grp.ord} onQty={() => toggleGrp('ord', 'qty')} onPcs={() => toggleGrp('ord', 'pcs')} />
                                            <PrintTh label="Total" align="text-center" on={printCols.total} onToggle={() => togglePrintCol('total')} />
                                            <GroupTh label="Not Rec" mode={grp.ret} onQty={() => toggleGrp('ret', 'qty')} onPcs={() => toggleGrp('ret', 'pcs')} />
                                            <PrintTh label="Not Rec ৳" align="text-center" on={printCols.notRecAmt} onToggle={() => togglePrintCol('notRecAmt')} />
                                            <GroupTh label="Net Qty" mode={grp.net} onQty={() => toggleGrp('net', 'qty')} onPcs={() => toggleGrp('net', 'pcs')} />
                                            <PrintTh label="Net Amt" align="text-right" on={printCols.netAmt} onToggle={() => togglePrintCol('netAmt')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const checked = selectedIds.includes(r.rowId);
                                            const phone = (r.companyContact || getCompanyPhone(r.company));
                                            const qtyProps = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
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
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-1 py-3 whitespace-nowrap text-[9px] md:text-[11px] font-medium text-slate-600">
                                                        {r.deliveryDate || 'N/A'}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap font-bold text-slate-800">{r.productName}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <p className="text-xs font-semibold text-slate-700">{r.company || 'N/A'}</p>
                                                        {phone && (
                                                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {phone}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                        {r.deliveredBy || 'N/A'}
                                                        {r.deliveredBy && getDeliveryPhone(r) && (
                                                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {getDeliveryPhone(r)}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">{r.route || 'N/A'}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyCell lines={r.lines} {...qtyProps} />
                                                    </td>
                                                    <td className="px-3 py-3 text-center whitespace-nowrap text-xs font-semibold text-slate-700">
                                                        ৳{fmt(r.grandTotal)}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyCell lines={r.retLines} {...qtyProps} />
                                                    </td>
                                                    <td className="px-3 py-3 text-center whitespace-nowrap text-xs font-semibold text-rose-600">
                                                        ৳{fmt(r.returnAmount)}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyCell lines={r.netLines} {...qtyProps} />
                                                    </td>
                                                    <td className="px-3 py-3 text-right whitespace-nowrap font-extrabold text-emerald-700">
                                                        ৳{fmt(r.netAmount)}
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

export default SaleNetDeliveryRepo;