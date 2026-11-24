import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaChartLine, FaTags } from 'react-icons/fa';
import { FiPhone, FiBriefcase } from 'react-icons/fi';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const round2 = (v) => Math.round(n(v) * 100) / 100;
const fmt = (v) => n(v).toLocaleString('en-BD', { maximumFractionDigits: 2 });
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

const getPerUnit = (it, total) => {
    if (!it) return 0;
    if (n(it.pcsPerUnit) > 0) return n(it.pcsPerUnit);
    const unitQty = n(it.unitQty);
    return unitQty > 0 ? (total - n(it.pcsQty) - n(it.subQty) * n(it.pcsPerSub)) / unitQty : 0;
};

const getDeliveredBy = (o) => o.deliveredBy || o.deliveryBy || o.deliveryMan || o.deliveryPerson || '';
const isDelivered = (o) => o.status === 'Delivered';

const LINE_COLORS = {
    Main: 'text-orange-600',
    Free: 'text-emerald-600',
    'Others Free': 'text-amber-600',
};

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    product: '',
    company: '',
    companyContact: '',
    deliveredBy: '',
    deliveredById: '',
    sr: '',
    srId: '',
    route: '',
    status: 'Mix',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

// "Main (11 Pcs)" / "2 Bundle 0 Pcs"
const QtyCell = ({ lines, unit, subUnit, parentMode, small = false }) => (
    <div className="space-y-1">
        {lines.map((l) => {
            const [u, s, p, t] = l.tuple;
            return (
                <div key={l.label} className={`leading-snug ${small ? 'text-[10.5px]' : 'text-xs'} ${LINE_COLORS[l.label]}`}>
                    <div className="font-semibold">{l.label} ({t} Pcs)</div>
                    <div className="font-normal">
                        {u} {unit || 'Unit'} {parentMode && <>{s} {subUnit} </>}{p} Pcs
                    </div>
                </div>
            );
        })}
    </div>
);

const SaleDateWiseTopChart = () => {
    const location = useLocation();

    const [orders, setOrders] = useState([]);
    const [products, setProducts] = useState([]);
    const [users, setUsers] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [isPriceView, setIsPriceView] = useState(false);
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
            const [sRes, pRes, uRes, coRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/product`),
                fetch(`${API}/user`),
                fetch(`${API}/company`),
            ]);
            const sData = await sRes.json().catch(() => []);
            const pData = await pRes.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            const coData = await coRes.json().catch(() => []);
            setCompanies(Array.isArray(coData) ? coData : []);
            setUsers(Array.isArray(uData) ? uData : []);
            setOrders(Array.isArray(sData) ? sData : []);
            setProducts(Array.isArray(pData) ? pData : []);
        } catch (error) {
            console.error('Error fetching date wise top chart data:', error);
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
                v && !(k === 'status' && v === 'Mix') && !['companyContact', 'srId', 'deliveredById'].includes(k)
        ).length + (directOnly ? 1 : 0);

    // New Order => order date, Delivered => delivery date, Mix/All => order date
    const filteredOrders = useMemo(
        () =>
            orders.filter((o) => {
                if (directOnly && !o.directSales) return false;
                if (filters.srId) {
                    if (String(o.srId) !== String(filters.srId)) return false;
                } else if (filters.sr && !has(o.sr, filters.sr)) return false;
                if (filters.route && !has(o.route, filters.route)) return false;
                if (filters.deliveredById) {
                    if (!isDelivered(o) || String(o.deliveredById) !== String(filters.deliveredById)) return false;
                } else if (filters.deliveredBy && (!isDelivered(o) || !has(getDeliveredBy(o), filters.deliveredBy))) return false;
                if (filters.status === 'Delivered' && !isDelivered(o)) return false;
                if (filters.status === 'New Order' && isDelivered(o)) return false;
                if (!filters.startDate && !filters.endDate) return true;
                const dateField = filters.status === 'Delivered' ? o.deliveryDate : o.orderDate;
                const d = parseToLocalDate(dateField);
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
        [orders, filters, directOnly]
    );

    // Same date + same product + same company = ek row
    const rows = useMemo(() => {
        const map = new Map();
        const isMix = filters.status === 'Mix';

        const getEntry = (o, company, name, base, total) => {
            const orderDate = o.orderDate || '';
            const deliveryDate = !isMix && isDelivered(o) ? (o.deliveryDate || '') : '';
            const deliveredBy = !isMix && isDelivered(o) ? getDeliveredBy(o) : '';
            const key = isMix
                ? `${orderDate}|${company}|${base?.companyContact || ''}|${name}`
                : `${orderDate}|${deliveryDate}|${company}|${base?.companyContact || ''}|${name}`;
            if (!map.has(key)) {
                map.set(key, {
                    rowId: key,
                    orderDate,
                    deliveryDate,
                    deliveredBy,
                    isMix,
                    productName: name,
                    companyContact: base?.companyContact || '',
                    company,
                    unit: base?.unit,
                    subUnit: base?.subUnit,
                    parentMode: base?.parentMode === true,
                    perUnit: getPerUnit(base, total),
                    perSub: n(base?.pcsPerSub),
                    productId: base?.productId,
                    sellPrice: 0,
                    byPrice: new Map(),
                    mainQty: 0,
                    freeQty: 0,
                    othersQty: 0,
                    subtotal: 0,
                    discount: 0,
                    grandTotal: 0,
                });
            }
            const e = map.get(key);
            if (!e.perUnit) e.perUnit = getPerUnit(base, total);
            return e;
        };

        filteredOrders.forEach((o) => {
            // Main products
            (o.items || []).forEach((it) => {
                if (!it.productName) return;
                const totalPcs = n(it.totalPcs ?? it.totalQty);
                const freeTotal = n(it.freeQty);
                const e = getEntry(o, it.company || '', it.productName, it, totalPcs);

                const gross =
                    n(it.unitQty) * n(it.sellPriceUnit) +
                    n(it.subQty) * n(it.sellPriceSub) +
                    n(it.pcsQty) * n(it.sellPricePcs);
                const itemTotal = n(it.itemTotal ?? it.subtotal);
                let disc = n(
                    it.discountAmount ??
                    (it.discountType === 'percent' ? (gross * n(it.discount)) / 100 : it.discount)
                );
                if (!disc && itemTotal > 0 && gross > itemTotal) disc = gross - itemTotal;
                const price = n(it.sellPricePcs);

                e.mainQty += totalPcs;
                e.freeQty += freeTotal;
                e.subtotal += gross;
                e.discount += disc;
                e.grandTotal += itemTotal;
                if (!e.sellPrice && price > 0) e.sellPrice = price;

                const c = e.byPrice.get(price) || { sellPrice: price, mainQty: 0, freeQty: 0, othersQty: 0, subtotal: 0, discount: 0, grandTotal: 0 };
                c.mainQty += totalPcs;
                c.freeQty += freeTotal;
                c.subtotal += gross;
                c.discount += disc;
                c.grandTotal += itemTotal;
                e.byPrice.set(price, c);
            });

            // Others Free products
            (o.freeItems || []).forEach((it) => {
                if (!it.productName) return;
                const qty = n(it.totalQty);
                const e = getEntry(o, it.company || '', it.productName, it, qty);
                e.othersQty += qty;

                const c = e.byPrice.get(0) || { sellPrice: 0, mainQty: 0, freeQty: 0, othersQty: 0, subtotal: 0, discount: 0, grandTotal: 0 };
                c.othersQty += qty;
                e.byPrice.set(0, c);
            });
        });

        // product list theke sell price (sellingPrice)
        const priceById = new Map(products.map((p) => [String(p._id), n(p.sellingPrice)]));
        const priceByName = new Map(products.map((p) => [p.productName, n(p.sellingPrice)]));

        return Array.from(map.values())
            .map((e) => {
                const mk = (total) => [...splitQty(total, e.perUnit, e.perSub, e.parentMode), total];
                const buildLines = (m, f, ot) => {
                    const l = [];
                    if (m > 0 || (f <= 0 && ot <= 0)) l.push({ label: 'Main', tuple: mk(m) });
                    if (f > 0) l.push({ label: 'Free', tuple: mk(f) });
                    if (ot > 0) l.push({ label: 'Others Free', tuple: mk(ot) });
                    return l;
                };
                return {
                    ...e,
                    lines: buildLines(e.mainQty, e.freeQty, e.othersQty),
                    sellPrice: priceById.get(String(e.productId)) ?? priceByName.get(e.productName) ?? e.sellPrice,
                    priceRows: Array.from(e.byPrice.values())
                        .sort((a, b) => b.sellPrice - a.sellPrice)
                        .map((c) => ({
                            ...c,
                            lines: buildLines(c.mainQty, c.freeQty, c.othersQty),
                            subtotal: round2(c.subtotal),
                            discount: round2(c.discount),
                            grandTotal: round2(c.grandTotal),
                        })),
                    totalQty: e.mainQty + e.freeQty + e.othersQty,
                    subtotal: round2(e.subtotal),
                    discount: round2(e.discount),
                    grandTotal: round2(e.grandTotal),
                };
            })
            .sort((a, b) => {
                const da = parseToLocalDate(a.orderDate)?.getTime() || 0;
                const db = parseToLocalDate(b.orderDate)?.getTime() || 0;
                return db - da || b.grandTotal - a.grandTotal || a.productName.localeCompare(b.productName);
            });
    }, [filteredOrders, products, filters.status]);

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

    const productOptions = useMemo(() => {
        const m = new Map();
        rows.forEach((r) => {
            if (!r.productName) return;
            const phone = (r.companyContact || getCompanyPhone(r.company));
            const key = `${r.productName}|${r.company || ''}|${phone}`;
            if (!m.has(key)) m.set(key, { key, name: r.productName, company: r.company || '', phone });
        });
        const q = filters.product.toLowerCase();
        return Array.from(m.values())
            .filter((it) => it.name.toLowerCase().includes(q) || it.company.toLowerCase().includes(q) || it.phone.toLowerCase().includes(q))
            .map((it) => ({
                key: it.key,
                title: it.name,
                sub: `🏢 ${it.company || 'N/A'}${it.phone ? ` | 📞 ${it.phone}` : ''}`,
                value: it.name,
                company: it.company,
                phone: it.phone,
            }));
    }, [rows, filters.product, getCompanyPhone]);

    const companyOptions = useMemo(() => {
        const q = filters.company.toLowerCase();
        return companyItems
            .filter((it) => it.name.toLowerCase().includes(q) || it.phone.toLowerCase().includes(q))
            .map((it) => ({ key: it._id, title: it.name, sub: it.phone ? `📞 ${it.phone}` : '', value: it.name, phone: it.phone }));
    }, [companyItems, filters.company]);

    const deliveredByOptions = useMemo(
        () =>
            users
                .filter((u) => u.role === 'Delivery Man' && has(u.name, filters.deliveredBy))
                .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', value: u })),
        [users, filters.deliveredBy]
    );
    const srOptions = useMemo(
        () =>
            users
                .filter((u) => u.role === 'SR' && has(u.name, filters.sr))
                .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', value: u })),
        [users, filters.sr]
    );
    const routeOpts = useMemo(() => {
        const map = new Map();
        orders.forEach((o) => {
            if (o.route) map.set(o.route, (map.get(o.route) || 0) + 1);
        });
        return [...map.entries()]
            .filter(([r]) => has(r, filters.route))
            .map(([r, c]) => ({ key: r, title: r, sub: `🛣️ ${c} invoice${c > 1 ? 's' : ''}`, value: r }));
    }, [orders, filters.route]);

    // ---------- Filtering ----------
    const baseFilteredRows = useMemo(
        () =>
            rows.filter((r) => {
                if (filters.product && !has(r.productName, filters.product)) return false;
                if (filters.company && !has(r.company, filters.company)) return false;
                if (filters.companyContact) {
                    const phone = (r.companyContact || getCompanyPhone(r.company));
                    if (phone && phone !== filters.companyContact) return false;
                }
                return true;
            }),
        [rows, filters.product, filters.company, filters.companyContact, getCompanyPhone]
    );

    // Sell price view on thakle proti sell price er jonno alada row
    const filteredRows = useMemo(
        () =>
            isPriceView
                ? baseFilteredRows.flatMap((r) =>
                    r.priceRows.map((c) => ({
                        ...r,
                        rowId: `${r.rowId}|${c.sellPrice}`,
                        lines: c.lines,
                        sellPrice: c.sellPrice,
                        subtotal: c.subtotal,
                        discount: c.discount,
                        grandTotal: c.grandTotal,
                        totalQty: c.mainQty + c.freeQty + c.othersQty,
                    }))
                )
                : baseFilteredRows,
        [baseFilteredRows, isPriceView]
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

    const summaryQty = summaryRows.reduce((s, r) => s + r.totalQty, 0);
    const summarySubtotal = summaryRows.reduce((s, r) => s + r.subtotal, 0);
    const summaryDiscount = summaryRows.reduce((s, r) => s + r.discount, 0);
    const summaryGrand = summaryRows.reduce((s, r) => s + r.grandTotal, 0);

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1700px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaChartLine size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Date Wise Top Chart</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                একই তারিখে একই product (company সহ) একসাথে দেখাবে — মোট Qty, Subtotal, Discount এবং Grand Total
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
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer lg:cursor-default"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <FaChevronDown size={10} className={`lg:hidden text-slate-400 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                            <FaRedo size={11} /> Clear
                        </button>
                    </div>

                    <div className={`${showFilters ? 'grid' : 'hidden'} lg:grid grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-3`}>
                        <div>
                            <span className={labelCls}>Start Date</span>
                            <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                        </div>
                        <div>
                            <span className={labelCls}>End Date</span>
                            <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                        </div>
                        <div className="col-span-2 lg:col-span-1">
                            <label className={labelCls}>Product</label>
                            <ComboBox
                                value={filters.product}
                                placeholder="Search product..."
                                options={productOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, product: v, company: '', companyContact: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, product: o.value, company: o.company, companyContact: o.phone }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, product: '', company: '', companyContact: '' }));
                                    setCurrentPage(1);
                                }}
                                emptyText="No product found"
                            />
                        </div>
                        <div className="col-span-2 lg:col-span-1">
                            <label className={labelCls}>Company</label>
                            <ComboBox
                                value={filters.company}
                                placeholder="Search company..."
                                options={companyOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, company: v, companyContact: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, company: o.value, companyContact: o.phone || '' }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, company: '', companyContact: '' }));
                                    setCurrentPage(1);
                                }}
                                emptyText="No company found"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Delivered By</label>
                            <ComboBox
                                value={filters.deliveredBy}
                                placeholder="Search delivery man..."
                                options={deliveredByOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: v, deliveredById: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: o.value.name, deliveredById: o.value._id }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, deliveredBy: '', deliveredById: '' }));
                                    setCurrentPage(1);
                                }}
                                emptyText="No one found"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>SR</label>
                            <ComboBox
                                value={filters.sr}
                                placeholder="Search SR..."
                                options={srOptions}
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, sr: v, srId: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, sr: o.value.name, srId: o.value._id }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, sr: '', srId: '' }));
                                    setCurrentPage(1);
                                }}
                                emptyText="No SR found"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Route</label>
                            <ComboBox
                                value={filters.route}
                                placeholder="Search route..."
                                options={routeOpts}
                                onType={(v) => setFilter('route', v)}
                                onPick={(o) => setFilter('route', o.value)}
                                onClear={() => setFilter('route', '')}
                                emptyText="No route found"
                            />
                        </div>
                        <div>
                            <div className="flex items-center justify-between">
                                <label className={labelCls}>Status</label>
                                <label className="flex items-center gap-1 text-[10px] font-semibold text-teal-700 cursor-pointer select-none mb-1.5">
                                    <input
                                        type="checkbox"
                                        checked={directOnly}
                                        onChange={(e) => {
                                            setDirectOnly(e.target.checked);
                                            setCurrentPage(1);
                                        }}
                                        className="w-3 h-3 accent-teal-600 cursor-pointer"
                                    />
                                    Direct Sales
                                </label>
                            </div>
                            <select name="status" value={filters.status} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="Mix">Mix</option>
                                <option value="">All</option>
                                <option value="New Order">New Order</option>
                                <option value="Delivered">Delivered</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Top Chart</span>
                            <span className="hidden sm:inline">Date Wise Top Chart</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
                        </span>
                        <button
                            type="button"
                            onClick={() => setIsPriceView((v) => !v)}
                            aria-pressed={isPriceView}
                            className={`h-7 px-2.5 inline-flex items-center gap-1.5 rounded-full text-[10px] sm:text-xs font-bold cursor-pointer border ${isPriceView
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                }`}
                        >
                            <FaTags size={10} /> Price Wise
                        </button>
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
                            <span className={`${chip} bg-orange-50 text-orange-700`}>
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Total Qty: </span>
                                {fmt(summaryQty)}
                            </span>
                            <span className={`${chip} bg-slate-100 text-slate-700`}>
                                <span className="sm:hidden">Sub: </span>
                                <span className="hidden sm:inline">Subtotal: </span>
                                ৳{fmt(summarySubtotal)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Disc: </span>
                                <span className="hidden sm:inline">Total Discount: </span>
                                ৳{fmt(summaryDiscount)}
                            </span>
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Grand: </span>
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
                    ) : filteredRows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No products found!</div>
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
                                    const phone = (r.companyContact || getCompanyPhone(r.company));
                                    return (
                                        <div
                                            key={r.rowId}
                                            className={`relative rounded-xl border pl-2.5 pr-1.5 py-1.5 shadow-sm ${checked ? 'border-pink-200 bg-pink-50/50' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-indigo-500" />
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
                                                    <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                        <span className="uppercase text-slate-400 font-bold">Order: </span>
                                                        {r.orderDate || 'N/A'}
                                                    </p>
                                                    {!r.isMix && (
                                                        <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                            <span className="uppercase text-slate-400 font-bold">Delivered: </span>
                                                            {r.deliveryDate || <span className="text-slate-300">N/A</span>}
                                                        </p>
                                                    )}
                                                    <div className="mt-0.5">
                                                        <QtyCell lines={r.lines} unit={r.unit} subUnit={r.subUnit} parentMode={r.parentMode} small />
                                                    </div>
                                                </div>
                                                <div className="shrink-0 text-right text-[11px] leading-snug text-slate-600 whitespace-nowrap tabular-nums">
                                                    <p>Sell Price: ৳{fmt(r.sellPrice)}</p>
                                                    <p>Subtotal: ৳{fmt(r.subtotal)}</p>
                                                    <p className="text-rose-600">Discount: ৳{fmt(r.discount)}</p>
                                                    <p className="text-indigo-700">Grand Total: ৳{fmt(r.grandTotal)}</p>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1100px] text-left text-sm">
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
                                            <th className="px-3 py-3">Product</th>
                                            <th className="px-3 py-3">Company</th>
                                            <th className="px-3 py-3">Total Qty</th>
                                            <th
                                                onClick={() => setIsPriceView((v) => !v)}
                                                className="px-3 py-3 cursor-pointer select-none hover:text-indigo-600"
                                                title="Click to see price wise rows"
                                            >
                                                Sell Price {isPriceView && <span className="text-indigo-600">•</span>}
                                            </th>
                                            <th className="px-3 py-3 text-right">Subtotal</th>
                                            <th className="px-3 py-3 text-right">Discount</th>
                                            <th className="px-3 py-3 text-right">Grand Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r) => {
                                            const checked = selectedIds.includes(r.rowId);
                                            const phone = (r.companyContact || getCompanyPhone(r.company));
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
                                                        <div className="font-medium">Order: {r.orderDate || 'N/A'}</div>
                                                        {!r.isMix && (
                                                            <div className="mt-0.5">
                                                                {r.deliveryDate ? `Delivered: ${r.deliveryDate}` : <span className="text-slate-400">Delivered: N/A</span>}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap font-bold text-slate-800">{r.productName}</td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <p className="text-xs font-semibold text-slate-700">{r.company || 'N/A'}</p>
                                                        {phone && (
                                                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {phone}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap">
                                                        <QtyCell lines={r.lines} unit={r.unit} subUnit={r.subUnit} parentMode={r.parentMode} />
                                                    </td>
                                                    <td className="px-3 py-3 align-top whitespace-nowrap text-xs font-semibold text-slate-600">
                                                        ৳{n(r.sellPrice).toFixed(2)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold text-slate-700">
                                                        ৳{fmt(r.subtotal)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap text-xs font-semibold text-rose-600">
                                                        ৳{fmt(r.discount)}
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-right whitespace-nowrap font-bold text-indigo-600">
                                                        ৳{fmt(r.grandTotal)}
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

export default SaleDateWiseTopChart;