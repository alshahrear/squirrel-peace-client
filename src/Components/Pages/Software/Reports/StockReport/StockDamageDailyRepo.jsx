// StockDamageDailyRepo.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaExclamationTriangle, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { labelCls, Pager, ComboBox, DateInput } from '../../Product/ProductUi';

const n = (v) => Number(v) || 0;
const round2 = (v) => Math.round(n(v) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const IN_HOUSE = 'From In House';

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoiceNo: '',
    product: '',
    company: '',
    companyContact: '',
    customer: '',
    customerContact: '',
    route: '',
};

const PRINT_COL_KEYS = ['date', 'product', 'company', 'customer', 'route', 'sell', 'qty', 'totalQty', 'totalPcs', 'amount'];
const DEFAULT_PRINT_COLS = {
    date: true,
    product: true,
    company: true,
    customer: true,
    route: true,
    sell: true,
    qty: true,
    totalQty: true,
    totalPcs: true,
    amount: true,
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

const InHousePill = () => (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold whitespace-nowrap">
        {IN_HOUSE}
    </span>
);

const StockDamageDailyRepo = () => {
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [productList, setProductList] = useState([]);
    const [loading, setLoading] = useState(true);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const get = async (url) => {
                const res = await fetch(url);
                const data = await res.json().catch(() => []);
                return Array.isArray(data) ? data : [];
            };
            const [sales, dmg, cust, comp, rt, prod] = await Promise.all([
                get('http://localhost:5000/sales'),
                get('http://localhost:5000/sales-damage'),
                get('http://localhost:5000/customer'),
                get('http://localhost:5000/company'),
                get('http://localhost:5000/route'),
                get('http://localhost:5000/product'),
            ]);
            setCustomers(cust);
            setCompanies(comp);
            setRoutes(rt);
            setProductList(prod);
            const all = [
                ...sales
                    .filter((s) => s.status === 'Delivered' && (s.damageItems || []).length > 0)
                    .map((s) => ({ ...s, isStandalone: false })),
                ...dmg
                    .filter((d) => (d.items || []).length > 0)
                    .map((d) => ({ ...d, isStandalone: true, damageItems: d.items || [] })),
            ].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
            setOrders(all);
        } catch (error) {
            console.error('Error fetching daily damage data:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const setF = (patch) => {
        setFilters((prev) => ({ ...prev, ...patch }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setF({ [e.target.name]: e.target.value });
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = [
        filters.startDate,
        filters.endDate,
        filters.invoiceNo,
        filters.product,
        filters.company,
        filters.customer,
        filters.route,
    ].filter(Boolean).length;

    // ===== Row build (proti damage product alada row) =====
    const rows = useMemo(() => {
        const routeById = new Map(customers.map((c) => [String(c._id), c.route || '']));
        const phoneById = new Map(customers.map((c) => [String(c._id), c.contactNumber || '']));
        const customerPhoneOf = (o) => {
            if (o.customerContact) return o.customerContact;
            const byId = o.customerId ? phoneById.get(String(o.customerId)) : '';
            if (byId) return byId;
            const nm = (o.customer || '').trim().toLowerCase();
            return customers.find((c) => (c.businessName || c.name || '').trim().toLowerCase() === nm)?.contactNumber || '';
        };
        const companyPhoneOf = (it) =>
            it.companyContact ||
            companies.find((c) => (c.businessName || '').trim().toLowerCase() === (it.company || '').trim().toLowerCase())?.contactNumber ||
            '';

        const out = [];
        orders.forEach((o) => {
            const hasCustomer = o.isStandalone ? !!o.customerId : !!o.customer;
            const customerName = hasCustomer ? o.customer : IN_HOUSE;
            const route = hasCustomer ? o.route || routeById.get(String(o.customerId)) || '' : '';
            const date = o.isStandalone ? o.damageDate : o.deliveryDate || o.orderDate;

            (o.damageItems || []).forEach((it, idx) => {
                const mainTotal = n(it.totalQty);
                const freeTotal = n(it.freeQty);
                const unitQty = n(it.unitQty);
                const subQty = n(it.subQty);
                const pcsQty = n(it.pcsQty);
                const perSub = n(it.pcsPerSub);
                const parentMode = it.parentMode === true;
                const perUnit =
                    n(it.pcsPerUnit) > 0
                        ? n(it.pcsPerUnit)
                        : unitQty > 0
                            ? (mainTotal - pcsQty - subQty * perSub) / unitQty
                            : 0;

                const all = mainTotal + freeTotal;
                const [tu, ts, tp] = splitQty(all, perUnit, perSub, parentMode);

                out.push({
                    rowId: `${o._id}-${idx}`,
                    order: o,
                    date,
                    customer: customerName,
                    hasCustomer,
                    route,
                    productName: it.productName,
                    company: it.company,
                    companyPhone: companyPhoneOf(it),
                    customerPhone: hasCustomer ? customerPhoneOf(o) : '',
                    unit: it.unit,
                    subUnit: it.subUnit,
                    parentMode,
                    main: [unitQty, subQty, pcsQty, mainTotal],
                    free: [n(it.freeUnitQty), n(it.freeSubQty), n(it.freePcsQty), freeTotal],
                    total: [tu, ts, tp, all],
                    totalQty: all,
                    sellPrice: n(it.sellPricePcs),
                    amount: round2(n(it.itemTotal ?? it.subtotal)),
                });
            });
        });
        return out;
    }, [orders, customers, companies]);

    // ===== Dropdown options =====
    const buildOptions = useCallback(
        (keyFn, mapFn, term) => {
            const m = new Map();
            const s = (term || '').toLowerCase();
            rows.forEach((r) => {
                const k = keyFn(r);
                if (!k || m.has(k)) return;
                const o = mapFn(r, k);
                if (!s || o.search.toLowerCase().includes(s)) m.set(k, o);
            });
            return Array.from(m.values()).slice(0, 50);
        },
        [rows]
    );

    const companyPhoneMap = useMemo(() => {
        const m = new Map();
        companies.forEach((c) => m.set((c.businessName || '').trim().toLowerCase(), c.contactNumber || ''));
        return m;
    }, [companies]);
    const phoneOfCompany = useCallback(
        (name, own) => own || companyPhoneMap.get((name || '').trim().toLowerCase()) || '',
        [companyPhoneMap]
    );

    const invoiceOptions = useMemo(
        () =>
            buildOptions(
                (r) => String(r.order.invoiceNo || r.order.orderNo || '').trim().toLowerCase(),
                (r) => {
                    const inv = String(r.order.invoiceNo || r.order.orderNo || '').trim();
                    return { key: inv.toLowerCase(), title: inv, sub: r.hasCustomer ? r.customer : IN_HOUSE, search: inv, value: inv };
                },
                filters.invoiceNo
            ),
        [buildOptions, filters.invoiceNo]
    );

    const productOptions = useMemo(() => {
        const s = filters.product.trim().toLowerCase();
        return productList
            .filter((p) => {
                if (!p.productName || p.isActive === false) return false;
                const ph = phoneOfCompany(p.company, p.companyContact);
                return (
                    p.productName.toLowerCase().includes(s) ||
                    (p.company || '').toLowerCase().includes(s) ||
                    ph.toLowerCase().includes(s)
                );
            })
            .slice(0, 50)
            .map((p) => {
                const ph = phoneOfCompany(p.company, p.companyContact);
                return {
                    key: p._id,
                    title: p.productName,
                    sub: `🏢 ${p.company || 'N/A'}${ph ? ` | 📞 ${ph}` : ''}`,
                    value: p,
                };
            });
    }, [productList, filters.product, phoneOfCompany]);

    const companyOptions = useMemo(() => {
        const s = filters.company.trim().toLowerCase();
        return companies
            .filter((c) => (c.businessName || '').toLowerCase().includes(s) || (c.contactNumber || '').toLowerCase().includes(s))
            .slice(0, 50)
            .map((c) => ({ key: c._id, title: c.businessName, sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', value: c }));
    }, [companies, filters.company]);

    const customerOptions = useMemo(() => {
        const s = filters.customer.trim().toLowerCase();
        return customers
            .filter((c) => {
                const nm = (c.businessName || c.name || '').toLowerCase();
                return nm.includes(s) || (c.contactNumber || '').toLowerCase().includes(s);
            })
            .slice(0, 50)
            .map((c) => ({ key: c._id, title: c.businessName || c.name || '', sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', value: c }));
    }, [customers, filters.customer]);

    const routeOptions = useMemo(() => {
        const s = filters.route.trim().toLowerCase();
        return routes
            .filter((r) => r.isActive !== false && (r.name || '').toLowerCase().includes(s))
            .map((r) => ({ key: r._id, title: r.name, sub: '', value: r.name }));
    }, [routes, filters.route]);

    // ===== Filter =====
    const filteredRows = useMemo(() => {
        const has = (val, q) => String(val || '').toLowerCase().includes(String(q).trim().toLowerCase());
        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;
        return rows.filter((r) => {
            const o = r.order;
            if (st || en) {
                const d = parseToLocalDate(r.date);
                if (!d) return false;
                if (st && d < st) return false;
                if (en && d > en) return false;
            }
            if (filters.invoiceNo && !has(o.invoiceNo || o.orderNo, filters.invoiceNo)) return false;
            if (filters.product && !has(r.productName, filters.product)) return false;
            if (filters.company && !has(r.company, filters.company)) return false;
            if (filters.companyContact && r.companyPhone && r.companyPhone !== filters.companyContact) return false;
            if (filters.customer && !has(r.customer, filters.customer)) return false;
            if (filters.customerContact && r.customerPhone && r.customerPhone !== filters.customerContact) return false;
            if (filters.route && !has(r.route, filters.route)) return false;
            return true;
        });
    }, [rows, filters]);

    // ===== Pagination =====
    const sortedRows = useMemo(() => (reversed ? [...filteredRows].reverse() : filteredRows), [filteredRows, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const handlePageChange = (num) => {
        if (num >= 1 && num <= totalPages) setCurrentPage(num);
    };

    // ===== Selection =====
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.rowId));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.rowId);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r.rowId));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRows;
    const printRows = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const infoOn = printCols.company || printCols.customer || printCols.route;
    const printColKeys = [
        ...PRINT_COL_KEYS.filter((k) => printCols[k] && !['company', 'customer', 'route'].includes(k)),
        ...(infoOn ? ['info'] : []),
    ];
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = {
        pcs: printCols.totalPcs,
        company: printCols.company,
        customer: printCols.customer,
        route: printCols.route,
    };

    const summaryMain = summaryRows.reduce((s, r) => s + r.main[3], 0);
    const summaryFree = summaryRows.reduce((s, r) => s + r.free[3], 0);
    const summaryQty = summaryRows.reduce((s, r) => s + r.totalQty, 0);
    const summaryTotal = summaryRows.reduce((s, r) => s + r.amount, 0);

    const handleInvoiceClick = (o) => {
        if (o.isStandalone) navigate(`/damage-details/${o._id}`);
        else navigate(`/sales-details/${o._id}`, { state: { scrollTo: 'damage-section' } });
    };

    const invoiceBtn = (r, cls) => (
        <button type="button" onClick={() => handleInvoiceClick(r.order)} title="View Invoice" className={cls}>
            {r.order.invoiceNo || r.order.orderNo}
        </button>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <FaExclamationTriangle size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Daily Damage Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">তারিখ অনুযায়ী প্রতিটি Damage Product এর হিসাব</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={load}
                        aria-label="Refresh"
                        className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                        <FaSyncAlt size={12} className={loading ? 'animate-spin' : ''} />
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
                            <WhatsAppButton page="stockDamageDailyReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="stockDamageDailyReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>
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
                            <span className={labelCls}>Invoice</span>
                            <ComboBox
                                value={filters.invoiceNo}
                                placeholder="Search or select invoice..."
                                options={invoiceOptions}
                                emptyText="No invoice found"
                                onType={(v) => setF({ invoiceNo: v })}
                                onPick={(o) => setF({ invoiceNo: o.value })}
                                onClear={() => setF({ invoiceNo: '' })}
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
                                onPick={(o) => setF({ route: o.value })}
                                onClear={() => setF({ route: '' })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Product</span>
                            <ComboBox
                                value={filters.product}
                                placeholder="Search or select product..."
                                options={productOptions}
                                emptyText="No product found"
                                onType={(v) => setF({ product: v, company: '', companyContact: '' })}
                                onPick={(o) =>
                                    setF({
                                        product: o.value.productName?.trim() || '',
                                        company: o.value.company?.trim() || '',
                                        companyContact: phoneOfCompany(o.value.company, o.value.companyContact),
                                    })
                                }
                                onClear={() => setF({ product: '', company: '', companyContact: '' })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Company</span>
                            <ComboBox
                                value={filters.company}
                                placeholder="Search or select company..."
                                options={companyOptions}
                                emptyText="No company found"
                                onType={(v) => setF({ company: v, companyContact: '' })}
                                onPick={(o) => setF({ company: o.value.businessName || '', companyContact: o.value.contactNumber || '' })}
                                onClear={() => setF({ company: '', companyContact: '' })}
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <span className={labelCls}>Customer</span>
                            <ComboBox
                                value={filters.customer}
                                placeholder="Search or select customer..."
                                options={customerOptions}
                                emptyText="No customer found"
                                onType={(v) => setF({ customer: v, customerContact: '' })}
                                onPick={(o) => setF({ customer: o.value.businessName || o.value.name || '', customerContact: o.value.contactNumber || '' })}
                                onClear={() => setF({ customer: '', customerContact: '' })}
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Damages</span>
                            <span className="hidden sm:inline">Damage Report</span>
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
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-orange-50 text-orange-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Main: </span>
                                <span className="hidden sm:inline">Main Qty: </span>
                                {fmt(summaryMain)}
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Free: </span>
                                <span className="hidden sm:inline">Free Qty: </span>
                                {fmt(summaryFree)}
                            </span>
                            <span className="bg-violet-50 text-violet-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Total Qty: </span>
                                {fmt(summaryQty)}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Amount: </span>
                                <span className="hidden sm:inline">Total Amount: </span>
                                ৳{fmt(summaryTotal)}
                            </span>
                        </div>
                        {isSelectionMode && (
                            <button
                                type="button"
                                onClick={() => setSelectedIds([])}
                                className="ml-auto h-7 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                                Clear Selection ({selectedRows.length})
                            </button>
                        )}
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filteredRows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No damage products found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                <label className="flex items-center gap-2 px-2 py-1 text-[11px] font-semibold text-slate-500 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={isAllSelected}
                                        onChange={handleSelectAll}
                                        className="w-4 h-4 accent-brand-600 cursor-pointer"
                                    />
                                    Select all on this page
                                </label>

                                {current.map((r) => {
                                    const checked = selectedIds.includes(r.rowId);
                                    const qp = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-brand-300 bg-brand-50/40' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-rose-500" />
                                            <div className="flex items-start gap-2">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.rowId)}
                                                            aria-label="Select"
                                                            className="w-3.5 h-3.5 accent-brand-600 cursor-pointer shrink-0"
                                                        />
                                                        <p className="font-bold text-[13px] text-slate-800 truncate leading-tight min-w-0">{r.productName}</p>
                                                        {invoiceBtn(r, 'shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer')}
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-tight truncate">
                                                        🏢 {r.company || 'N/A'}
                                                        {r.companyPhone && <span> · 📞 {r.companyPhone}</span>}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                        <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                        {r.date || 'N/A'}
                                                        {r.route && (
                                                            <>
                                                                <span className="uppercase text-slate-400 font-bold ml-2">Route: </span>
                                                                {r.route}
                                                            </>
                                                        )}
                                                    </p>
                                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                        {r.hasCustomer ? (
                                                            <span className="text-[10.5px] font-semibold text-slate-700 truncate">
                                                                {r.customer}
                                                                {r.customerPhone && <span className="text-slate-400 font-medium"> · 📞 {r.customerPhone}</span>}
                                                            </span>
                                                        ) : (
                                                            <InHousePill />
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="shrink-0 flex flex-col gap-0 leading-tight">
                                                    <QtyLine compact label="Main" tone="orange" q={r.main} {...qp} />
                                                    <QtyLine compact label="Free" tone="emerald" q={r.free} {...qp} />
                                                    <QtyLine compact label="Total" tone="violet" q={r.total} {...qp} />
                                                    <div className="mt-1 pt-1 border-t border-dashed border-rose-200 flex items-center justify-end gap-1 whitespace-nowrap">
                                                        <span className="text-[8px] font-extrabold uppercase text-rose-400 w-7">Sell</span>
                                                        <span className="text-[11px] font-semibold text-rose-600">৳{fmt(r.amount)}</span>
                                                        <span className="text-[9px] font-medium text-slate-400">(৳{fmt(r.sellPrice)}/pcs)</span>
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
                                            <PrintTh label="Route" align="text-center" on={printCols.route} onToggle={() => togglePrintCol('route')} />
                                            <PrintTh label="Sell (Pcs)" align="text-center" on={printCols.sell} onToggle={() => togglePrintCol('sell')} />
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
                                            <PrintTh label="Sell Total" align="text-center" on={printCols.amount} onToggle={() => togglePrintCol('amount')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const checked = selectedIds.includes(r.rowId);
                                            const qp = { unit: r.unit, subUnit: r.subUnit, parentMode: r.parentMode };
                                            return (
                                                <tr key={r.rowId} className={checked ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleSelectRow(r.rowId)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap font-medium text-slate-600">{r.date || 'N/A'}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-bold text-slate-800">{r.productName}</div>
                                                        {invoiceBtn(r, 'font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer mt-0.5')}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="font-medium text-slate-700">{r.company || 'N/A'}</div>
                                                        {r.companyPhone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {r.companyPhone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        {r.hasCustomer ? (
                                                            <>
                                                                <div className="font-medium text-slate-700">{r.customer}</div>
                                                                {r.customerPhone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {r.customerPhone}</div>}
                                                            </>
                                                        ) : (
                                                            <InHousePill />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-center whitespace-nowrap text-slate-600">{r.route || '—'}</td>
                                                    <td className="px-3 py-3 text-center font-semibold text-slate-600 whitespace-nowrap">৳{fmt(r.sellPrice)}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                            {(r.main[3] > 0 || r.free[3] === 0) && (
                                                                <QtyLine label="Main" tone="orange" q={r.main} showLabel={r.free[3] > 0} {...qp} />
                                                            )}
                                                            {r.free[3] > 0 && <QtyLine label="Free" tone="emerald" q={r.free} {...qp} />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <QtyLine label="Total" tone="violet" q={r.total} showLabel={false} {...qp} />
                                                    </td>
                                                    <td className="px-3 py-3 text-center font-extrabold text-rose-600 whitespace-nowrap">৳{fmt(r.amount)}</td>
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

export default StockDamageDailyRepo;