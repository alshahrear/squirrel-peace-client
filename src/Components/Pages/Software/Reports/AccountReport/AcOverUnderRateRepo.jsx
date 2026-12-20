import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaTimes, FaBalanceScale, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiPhone, FiBriefcase, FiUser, FiNavigation, FiZap, FiTrendingUp, FiTrendingDown } from 'react-icons/fi';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => (Number(v) || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const RATE_OPTIONS = ['Over Rate', 'Under Rate', 'Level Rate'];

// ===== Cost / price helpers =====
const getPurchaseItemNetCost = (purchase, item) => {
    const pItems = purchase?.items || [];
    const sumSub = pItems.reduce((s, x) => s + num(x.itemTotal ?? x.subtotal), 0);
    if (!item || sumSub <= 0) return null;
    const ov =
        purchase.overallDiscountValue !== undefined && purchase.overallDiscountValue !== null && purchase.overallDiscountValue !== ''
            ? num(purchase.overallDiscountValue)
            : purchase.overallDiscountType === 'percent'
                ? (sumSub * num(purchase.overallDiscount)) / 100
                : num(purchase.overallDiscount);
    const adj = num(purchase.adjustment?.amount);
    const pay = Math.max(sumSub - ov + (purchase.adjustment?.type === '-' ? -adj : adj), 0);
    return r2((pay * num(item.itemTotal ?? item.subtotal)) / sumSub);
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
    const sItems = sale?.items || [];
    const sumSub = sItems.reduce((s, x) => s + num(x.itemTotal ?? x.subtotal), 0);
    const paidQty = num(item?.totalPcs);
    if (!item || sumSub <= 0 || paidQty <= 0) return num(item?.sellPricePcs ?? item?.sellPrice);
    const ov =
        sale.overallDiscountValue !== undefined && sale.overallDiscountValue !== null && sale.overallDiscountValue !== ''
            ? num(sale.overallDiscountValue)
            : sale.overallDiscountType === 'percent'
                ? (sumSub * num(sale.overallDiscount)) / 100
                : num(sale.overallDiscount);
    const adj = num(sale.adjustment?.amount);
    const pay = Math.max(sumSub - ov + (sale.adjustment?.type === '-' ? -adj : adj), 0);
    const net = (pay * num(item.itemTotal ?? item.subtotal)) / sumSub;
    return r2(net / paidQty);
};

const getPool = (a) => a.pool || ((a.kind || 'main') === 'main' ? 'paid' : 'free');

// ===== Date helpers =====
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

const EMPTY_FILTERS = {
    dateType: 'order',
    startDate: '',
    endDate: '',
    invoiceNo: '',
    customer: '',
    product: '',
    company: '',
    companyContact: '',
    createdByRole: '',
    createdByUser: '',
    createdByUserId: '',
    deliveredBy: '',
    deliveredById: '',
    route: '',
    status: '',
    result: '',
};

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const PRINT_COL_KEYS = ['date', 'product', 'company', 'created', 'status', 'qty', 'totalQty', 'totalPcs', 'over', 'under', 'profit'];
const DEFAULT_PRINT_COLS = {
    date: true,
    product: true,
    company: true,
    created: true,
    status: false,
    qty: false,
    totalQty: true,
    totalPcs: false,
    over: true,
    under: true,
    profit: true,
};

// column name er niche ekta soto dag: dag thakle print e ashbe, click korle on/off
const PrintTh = ({ on, onToggle, label, align = '', className = '', extra }) => (
    <th className={`px-3 py-3 ${align} ${className}`}>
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

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list.filter(
        (o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s)
    );
};

const DATE_TYPE_OPTIONS = [
    { value: 'order', label: 'Order Date' },
    { value: 'delivery', label: 'Delivery Date' },
];

const STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'New Order', label: 'New Order' },
    { value: 'Delivered', label: 'Delivered' },
];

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


const StatusPill = ({ status }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${status === 'Delivered' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
    >
        {status}
    </span>
);

const DirectPill = () => (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-px rounded-full bg-teal-50 text-teal-700 text-[9.5px] font-bold whitespace-nowrap">
        <FiZap className="w-2.5 h-2.5" /> Direct
    </span>
);

const NA = () => <span className="text-slate-300 font-semibold text-xs">N/A</span>;

// Searchable dropdown
const FilterSelect = ({ label, placeholder, value, options, onChange, emptyText }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    const list = options.filter((o) => o.toLowerCase().includes((value || '').toLowerCase()));

    return (
        <div className="relative" ref={ref}>
            <label className={labelCls}>{label}</label>
            <div className="relative">
                <input
                    type="text"
                    placeholder={placeholder}
                    value={value}
                    autoComplete="off"
                    onFocus={() => setOpen(true)}
                    onChange={(e) => {
                        onChange(e.target.value);
                        setOpen(true);
                    }}
                    className={`${inputCls} pr-8`}
                />
                {value && (
                    <button
                        type="button"
                        aria-label={`Clear ${label}`}
                        onClick={() => {
                            onChange('');
                            setOpen(false);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                        <FaTimes size={11} />
                    </button>
                )}
            </div>
            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-2xl border border-slate-200 max-h-60 overflow-y-auto">
                    {list.length > 0 ? (
                        list.map((o) => (
                            <div
                                key={o}
                                onClick={() => {
                                    onChange(o);
                                    setOpen(false);
                                }}
                                className="px-3 py-2 hover:bg-slate-50 cursor-pointer border-b border-slate-50 last:border-none text-xs font-medium text-slate-700"
                            >
                                {o}
                            </div>
                        ))
                    ) : (
                        <div className="px-3 py-2 text-xs text-slate-400 text-center">{emptyText}</div>
                    )}
                </div>
            )}
        </div>
    );
};

// Company searchable dropdown (name + contact number)
const CompanySelect = ({ value, companies, onChange }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    const s = (value || '').toLowerCase();
    const list = companies.filter(
        (c) => c.businessName?.toLowerCase().includes(s) || c.contactNumber?.toLowerCase().includes(s)
    );

    return (
        <div className="relative" ref={ref}>
            <label className={labelCls}>Company</label>
            <div className="relative">
                <input
                    type="text"
                    placeholder="Search company..."
                    value={value}
                    autoComplete="off"
                    onFocus={() => setOpen(true)}
                    onChange={(e) => {
                        onChange(e.target.value);
                        setOpen(true);
                    }}
                    className={`${inputCls} pr-8`}
                />
                {value && (
                    <button
                        type="button"
                        aria-label="Clear company"
                        onClick={() => {
                            onChange('');
                            setOpen(false);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                        <FaTimes size={11} />
                    </button>
                )}
            </div>
            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-2xl border border-slate-200 max-h-60 overflow-y-auto">
                    {list.length > 0 ? (
                        list.map((comp) => (
                            <div
                                key={comp._id}
                                onClick={() => {
                                    onChange(comp.businessName);
                                    setOpen(false);
                                }}
                                className="px-3 py-2 hover:bg-slate-50 cursor-pointer border-b border-slate-50 last:border-none"
                            >
                                <p className="text-xs font-semibold text-slate-800">{comp.businessName}</p>
                                {comp.contactNumber && (
                                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                        <FiPhone className="w-3 h-3" /> {comp.contactNumber}
                                    </p>
                                )}
                            </div>
                        ))
                    ) : (
                        <div className="px-3 py-2 text-xs text-slate-400 text-center">No company found</div>
                    )}
                </div>
            )}
        </div>
    );
};

const TONES = {
    orange: { l: 'text-orange-500', v: 'text-orange-600' },
    emerald: { l: 'text-emerald-500', v: 'text-emerald-700' },
    violet: { l: 'text-violet-500', v: 'text-violet-700' },
};

const QtyLine = ({ label, tone, value, showLabel = true }) => {
    const c = TONES[tone];
    return (
        <div className="flex items-center justify-center gap-1 whitespace-nowrap">
            {showLabel && <span className={`text-[9px] font-extrabold uppercase ${c.l}`}>{label}</span>}
            <span className={`text-[11px] font-bold ${c.v}`}>{fmt(value)} pcs</span>
        </div>
    );
};

const OthersPill = () => (
    <span className="inline-flex items-center px-1.5 py-px rounded-full bg-amber-50 text-amber-700 text-[9.5px] font-bold whitespace-nowrap">
        Others Free
    </span>
);

const AcOverUnderRateRepo = () => {
    const navigate = useNavigate();

    const [sales, setSales] = useState([]);
    const [batches, setBatches] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [products, setProducts] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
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

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [directOnly, setDirectOnly] = useState(false);
    const [rateFilter, setRateFilter] = useState([...RATE_OPTIONS]);
    const [isRateOpen, setIsRateOpen] = useState(false);
    const rateDropdownRef = useRef(null);

    const fetchAll = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [sRes, bRes, pRes, cRes, uRes, prRes, coRes, rtRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/stock-purchase`),
                fetch(`${API}/purchase`),
                fetch(`${API}/customer`),
                fetch(`${API}/user`),
                fetch(`${API}/product`),
                fetch(`${API}/company`),
                fetch(`${API}/route`),
            ]);
            const [sData, bData, pData, cData, uData, prData, coData, rtData] = await Promise.all([
                sRes.json(),
                bRes.json(),
                pRes.json(),
                cRes.json().catch(() => []),
                uRes.json().catch(() => []),
                prRes.json().catch(() => []),
                coRes.json().catch(() => []),
                rtRes.json().catch(() => []),
            ]);
            setRoutes(Array.isArray(rtData) ? rtData : []);
            setCompanies(Array.isArray(coData) ? coData : []);
            setSales(Array.isArray(sData) ? sData : []);
            setBatches(Array.isArray(bData) ? bData : []);
            setPurchases(Array.isArray(pData) ? pData : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setUsers(Array.isArray(uData) ? uData : []);
            setProducts(Array.isArray(prData) ? prData : []);
            fetch(`${API}/userRole`)
                .then((r) => r.json())
                .then((d) => setRoles(Array.isArray(d) ? d : []))
                .catch(() => { });
        } catch (error) {
            console.error('Error fetching over/under rate data:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    useEffect(() => {
        const h = (e) => {
            if (rateDropdownRef.current && !rateDropdownRef.current.contains(e.target)) setIsRateOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    // ===== Product wise Over / Under rate rows =====
    const rows = useMemo(() => {
        const batchMap = new Map(batches.map((b) => [String(b._id), b]));
        const purchaseMap = new Map(purchases.map((p) => [String(p._id), p]));
        const productMap = new Map(products.map((p) => [String(p._id), p]));
        const costCache = new Map();
        const unitCostOf = (b) => {
            const k = String(b._id);
            if (!costCache.has(k)) costCache.set(k, getBatchCostPerPcs(b, purchaseMap.get(String(b.purchaseId))));
            return costCache.get(k);
        };

        const out = [];

        sales.forEach((s) => {
            const delivered = s.status === 'Delivered';
            const orderTs = parseToLocalDate(s.orderDate)?.getTime() || 0;
            const ts =
                (s.deliveredAt ? Date.parse(s.deliveredAt) : 0) ||
                parseToLocalDate(s.deliveryDate)?.getTime() ||
                orderTs ||
                Date.parse(s.createdAt) ||
                0;

            const base = {
                saleId: s._id,
                orderNo: s.invoiceNo || s.orderNo,
                customer: s.customer || 'N/A',
                customerPhone: s.phone || '',
                sr: s.sr || '',
                srId: s.srId || '',
                createdBy: s.createdBy || '',
                createdById: s.createdById || '',
                createdByRole: s.createdByRole || '',
                deliveredBy: s.deliveredBy || '',
                deliveredById: s.deliveredById || '',
                route: s.route || '',
                directSales: s.directSales === true,
                orderDate: s.orderDate || '',
                deliveryDate: s.deliveryDate || '',
                status: delivered ? 'Delivered' : 'New Order',
                ts,
            };

            // ---- Delivered: stockAllocations theke ----
            if (delivered && (s.stockAllocations || []).length > 0) {
                const map = new Map();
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

                    const pk = String(a.productId);
                    if (!map.has(pk)) {
                        const nameItem =
                            it ||
                            (s.items || []).find((x) => String(x.productId) === pk) ||
                            (s.freeItems || []).find((x) => String(x.productId) === pk);
                        map.set(pk, {
                            pid: pk,
                            product: nameItem?.productName || b?.productName || 'N/A',
                            company: nameItem?.company || b?.company || '',
                            qty: 0,
                            mainQty: 0,
                            freeQty: 0,
                            others: kind !== 'main',
                            revenue: 0,
                            cost: 0,
                            over: 0,
                            under: 0,
                        });
                    }
                    const g = map.get(pk);
                    g.qty += net;
                    if (getPool(a) === 'paid') g.mainQty += net;
                    else g.freeQty += net;
                    g.revenue += r;
                    g.cost += c;
                    if (r > 0) {
                        const diff = r2(r - num(b?.sellPrice) * net);
                        g.over += diff > 0 ? diff : 0;
                        g.under += diff < 0 ? -diff : 0;
                    }
                });

                map.forEach((g) => {
                    out.push({
                        ...base,
                        key: `${s._id}-${g.pid}`,
                        product: g.product,
                        company: g.company,
                        qty: g.qty,
                        mainQty: g.mainQty,
                        freeQty: g.freeQty,
                        others: g.others,
                        over: r2(g.over),
                        under: r2(g.under),
                        profit: r2(r2(g.revenue) - r2(g.cost)),
                    });
                });
                return;
            }

            // ---- New Order: item er rate vs product er current sell price ----
            if (!delivered) {
                (s.items || []).forEach((it, idx) => {
                    const qty = num(it.totalPcs);
                    if (qty <= 0) return;
                    const rev = r2(getSaleItemNetPricePerPcs(s, it) * qty);
                    const sp = num(productMap.get(String(it.productId))?.sellingPrice);
                    const diff = sp > 0 ? r2(rev - sp * qty) : 0;
                    out.push({
                        ...base,
                        key: `${s._id}-${it.productId || idx}`,
                        product: it.productName || 'N/A',
                        company: it.company || '',
                        qty,
                        mainQty: qty,
                        freeQty: 0,
                        others: false,
                        over: diff > 0 ? diff : 0,
                        under: diff < 0 ? r2(-diff) : 0,
                        profit: null,
                    });
                });
            }
        });

        return out.sort((a, b) => b.ts - a.ts);
    }, [sales, batches, purchases, products]);

    // ===== Options =====
    const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

    const companyItems = useMemo(
        () => companies.map((c) => ({ _id: c._id, name: c.businessName || '', phone: c.contactNumber || '' })),
        [companies]
    );
    const getCompanyPhone = useCallback(
        (name) =>
            companyItems.find((c) => c.name.trim().toLowerCase() === (name || '').trim().toLowerCase())?.phone || '',
        [companyItems]
    );

    // ---------- Options (database থেকে: সব invoice / customer / product / company / SR / delivery man / route) ----------
    const invoiceOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        sales.forEach((s) => {
            const v = String(s.invoiceNo || s.orderNo || '').trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({ key: `inv-${v}`, title: v, sub: s.customer || '', value: v });
        });
        return out;
    }, [sales]);

    const customerOptions = useMemo(
        () =>
            customers
                .map((c) => ({
                    key: `c-${c._id}`,
                    title: String(c.businessName || c.name || '').trim(),
                    sub: c.contactNumber || c.phone ? `📞 ${c.contactNumber || c.phone}` : '',
                    value: String(c.businessName || c.name || '').trim(),
                }))
                .filter((o) => o.title),
        [customers]
    );

    const productOptions = useMemo(
        () =>
            products
                .filter((p) => String(p.productName || '').trim())
                .map((p) => {
                    const phone = p.companyContact || getCompanyPhone(p.company);
                    return {
                        key: `p-${p._id}`,
                        title: String(p.productName).trim(),
                        sub: `🏢 ${p.company || 'N/A'}${phone ? ` | 📞 ${phone}` : ''}`,
                        value: String(p.productName).trim(),
                        company: p.company || '',
                        phone: phone || '',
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
                    value: it.name.trim(),
                    phone: it.phone,
                })),
        [companyItems]
    );

    const roleUsers = (role) =>
        users
            .filter((u) => String(u.role || '').trim().toLowerCase() === role)
            .map((u) => ({
                key: `u-${u._id}`,
                title: (u.name || '').trim(),
                sub: u.phone ? `📞 ${u.phone}` : '',
                value: { name: (u.name || '').trim(), _id: String(u._id) },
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
                value: { name: (u.name || '').trim(), _id: String(u._id) },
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
            out.push({ key: `rt-${r._id || name}`, title: name, sub: '', value: name });
        });
        return out;
    }, [routes]);

    // ===== Filter =====
    const filtered = useMemo(() => {
        const st = filters.startDate ? parseToLocalDate(filters.startDate) : null;
        const en = filters.endDate ? parseToLocalDate(filters.endDate) : null;
        return rows.filter((r) => {
            if (st || en) {
                const d = parseToLocalDate(filters.dateType === 'delivery' ? r.deliveryDate : r.orderDate);
                if (!d) return false;
                if (st && d < st) return false;
                if (en && d > en) return false;
            }
            if (directOnly && !r.directSales) return false;
            if (filters.invoiceNo && !has(r.orderNo, filters.invoiceNo)) return false;
            if (filters.customer && !has(r.customer, filters.customer) && !has(r.customerPhone, filters.customer)) return false;
            if (filters.product && !has(r.product, filters.product)) return false;
            if (filters.company && !has(r.company, filters.company)) return false;
            if (filters.companyContact) {
                const phone = getCompanyPhone(r.company);
                if (phone && phone !== filters.companyContact) return false;
            }
            if (filters.createdByRole) {
                if (roleKey(r.createdByRole) !== roleKey(filters.createdByRole)) return false;
                if (roleKey(filters.createdByRole) !== 'superadmin') {
                    if (filters.createdByUserId) {
                        if (String(r.createdById) !== String(filters.createdByUserId)) return false;
                    } else if (filters.createdByUser && !has(r.createdBy, filters.createdByUser)) {
                        return false;
                    }
                }
            }
            if (filters.deliveredById) {
                if (String(r.deliveredById) !== String(filters.deliveredById)) return false;
            } else if (filters.deliveredBy && !has(r.deliveredBy, filters.deliveredBy)) return false;
            if (filters.route && !has(r.route, filters.route)) return false;
            if (filters.status && r.status !== filters.status) return false;
            if (rateFilter.length !== RATE_OPTIONS.length) {
                if (rateFilter.length === 0) return false;
                const isOver = r.over > 0;
                const isUnder = r.under > 0;
                const isLevel = !isOver && !isUnder;
                const ok =
                    (rateFilter.includes('Over Rate') && isOver) ||
                    (rateFilter.includes('Under Rate') && isUnder) ||
                    (rateFilter.includes('Level Rate') && isLevel);
                if (!ok) return false;
            }
            if (filters.result === 'profit' && !(r.profit !== null && r.profit >= 0)) return false;
            if (filters.result === 'loss' && !(r.profit !== null && r.profit < 0)) return false;
            return true;
        });
    }, [rows, filters, directOnly, rateFilter, getCompanyPhone]);

    const sortedRows = useMemo(() => (reversed ? [...filtered].reverse() : filtered), [filtered, reversed]);
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;

    const totals = useMemo(() => {
        const t = { main: 0, free: 0, qty: 0, over: 0, under: 0, profit: 0 };
        summaryRows.forEach((r) => {
            t.main += r.mainQty;
            t.free += r.freeQty;
            t.qty += r.qty;
            t.over += r.over;
            t.under += r.under;
            t.profit += r.profit || 0;
        });
        return { main: t.main, free: t.free, qty: t.qty, over: r2(t.over), under: r2(t.under), profit: r2(t.profit) };
    }, [summaryRows]);

    const activeCount =
        Object.entries(filters).filter(
            ([k, v]) =>
                v && !(k === 'dateType' && v === 'order') && !['companyContact', 'createdByUserId', 'deliveredById'].includes(k)
        ).length +
        (directOnly ? 1 : 0) +
        (rateFilter.length !== RATE_OPTIONS.length ? 1 : 0);

    // ===== Pagination =====
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const printRows = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const printOptions = { ...dateParts, pcs: printCols.totalPcs };
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    // ===== Selection =====
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.key));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.key);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    // ===== Handlers =====
    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setDirectOnly(false);
        setRateFilter([...RATE_OPTIONS]);
        setIsRateOpen(false);
        setCurrentPage(1);
    };
    const handleToggleRate = (opt) => {
        setRateFilter((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
        setCurrentPage(1);
    };

    const openInvoice = (r) => navigate(`/sales-details/${r.saleId}`, { state: { fromReport: true } });
    const profitTone = (v) => (v >= 0 ? 'text-emerald-600' : 'text-rose-600');

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaBalanceScale size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Over Rate & Under Rate</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                প্রতিটা product এ কত over rate আর কত under rate এ বিক্রি হয়েছে
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => fetchAll(true)}
                            aria-label="Refresh"
                            className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                            <FaSyncAlt size={12} className={refreshing ? 'animate-spin' : ''} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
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
                            <WhatsAppButton page="acOverUnderRateReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                            <PrintButton page="acOverUnderRateReport" rows={printRows} disabled={printDisabled} columns={printColKeys} options={printOptions} />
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
                                <span className={labelCls}>Date Type</span>
                                <SelectBox value={filters.dateType} options={DATE_TYPE_OPTIONS} onChange={(v) => setFilter('dateType', v)} placeholder="Order Date" />
                            </div>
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
                                <span className={labelCls}>Customer</span>
                                <ComboBox
                                    value={filters.customer}
                                    placeholder="Search or select customer..."
                                    options={matchOpts(customerOptions, filters.customer)}
                                    emptyText="No customer found"
                                    onType={(v) => setFilter('customer', v)}
                                    onPick={(o) => setFilter('customer', o.value)}
                                    onClear={() => setFilter('customer', '')}
                                />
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
                                        setFilters((prev) => ({ ...prev, product: o.value, company: o.company, companyContact: o.phone || '' }));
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
                                        setFilters((prev) => ({ ...prev, company: o.value, companyContact: o.phone || '' }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, company: '', companyContact: '' }));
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
                                            setFilters((prev) => ({ ...prev, createdByUser: o.value.name, createdByUserId: o.value._id }));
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
                                        setFilters((prev) => ({ ...prev, deliveredBy: o.value.name, deliveredById: o.value._id }));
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
                                    onPick={(o) => setFilter('route', o.value)}
                                    onClear={() => setFilter('route', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Status</span>
                                <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setFilter('status', v)} placeholder="All" />
                            </div>

                            {/* Rate (multi select) */}
                            <div className="relative" ref={rateDropdownRef}>
                                <span className={labelCls}>Rate</span>
                                <button
                                    type="button"
                                    onClick={() => setIsRateOpen((prev) => !prev)}
                                    className={`${inputCls} cursor-pointer flex items-center justify-between gap-2 text-left`}
                                >
                                    <span className="truncate">
                                        {rateFilter.length === RATE_OPTIONS.length ? 'All' : rateFilter.length === 0 ? 'None' : rateFilter.join(', ')}
                                    </span>
                                    <FaChevronDown size={10} className={`shrink-0 text-slate-400 transition-transform ${isRateOpen ? 'rotate-180' : ''}`} />
                                </button>
                                {isRateOpen && (
                                    <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 py-1">
                                        {RATE_OPTIONS.map((opt) => (
                                            <label
                                                key={opt}
                                                className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer text-sm font-semibold text-slate-800"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={rateFilter.includes(opt)}
                                                    onChange={() => handleToggleRate(opt)}
                                                    className="w-3.5 h-3.5 accent-indigo-600 cursor-pointer"
                                                />
                                                {opt}
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <span className={labelCls}>Result</span>
                                <SelectBox value={filters.result} options={RESULT_OPTIONS} onChange={(v) => setFilter('result', v)} placeholder="All" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Rate Records</span>
                            <span className="hidden sm:inline">Over / Under Rate Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {rows.length}
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                setReversed((v) => !v);
                                setCurrentPage(1);
                            }}
                            title={reversed ? 'Showing oldest first' : 'Showing newest first'}
                            aria-label="Reverse order"
                            className={`ml-auto lg:order-last h-8 px-2.5 shrink-0 inline-flex items-center gap-1.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${reversed ? 'bg-brand-50 text-brand-700 border-brand-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                        >
                            {reversed ? <FaSortAmountUp size={12} /> : <FaSortAmountDown size={12} />}
                            <span className="hidden sm:inline">{reversed ? 'Oldest' : 'Newest'}</span>
                        </button>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-orange-50 text-orange-700`}>
                                <span className="sm:hidden">Main: </span>
                                <span className="hidden sm:inline">Main Qty: </span>
                                {fmt(totals.main)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Free: </span>
                                <span className="hidden sm:inline">Free Qty: </span>
                                {fmt(totals.free)}
                            </span>
                            <span className={`${chip} bg-violet-50 text-violet-700`}>
                                <span className="sm:hidden">Qty: </span>
                                <span className="hidden sm:inline">Total Qty: </span>
                                {fmt(totals.qty)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Over: </span>
                                <span className="hidden sm:inline">Total Over Rate: </span>
                                ৳{fmt(totals.over)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Under: </span>
                                <span className="hidden sm:inline">Total Under Rate: </span>
                                ৳{fmt(totals.under)}
                            </span>
                            <span className={`${chip} ${totals.profit >= 0 ? 'bg-indigo-50 text-indigo-700' : 'bg-rose-50 text-rose-700'}`}>
                                <span className="sm:hidden">{totals.profit >= 0 ? 'Profit: ' : 'Loss: '}</span>
                                <span className="hidden sm:inline">{totals.profit >= 0 ? 'Total Profit: ' : 'Total Loss: '}</span>
                                {totals.profit < 0 ? '-' : ''}৳{fmt(Math.abs(totals.profit))}
                            </span>
                        </div>
                        {isSelectionMode && (
                            <button
                                type="button"
                                onClick={() => setSelectedIds([])}
                                className="lg:order-last h-7 px-2.5 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                                Clear Selection ({selectedRows.length})
                            </button>
                        )}
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No record found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((r) => {
                                    const barTone =
                                        r.over > 0 ? 'bg-emerald-500' : r.under > 0 ? 'bg-rose-500' : 'bg-slate-300';
                                    return (
                                        <div key={r.key} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${barTone}`} />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight">{r.product}</p>
                                                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                                        <button
                                                            type="button"
                                                            onClick={() => openInvoice(r)}
                                                            className="bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight cursor-pointer"
                                                        >
                                                            #{r.orderNo}
                                                        </button>
                                                        <StatusPill status={r.status} />
                                                        {r.directSales && <DirectPill />}
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-600 font-semibold leading-tight flex items-center gap-1 min-w-0">
                                                        <FiUser className="w-3 h-3 text-slate-400 shrink-0" />
                                                        <span className="truncate">{r.customer}{r.customerPhone ? ` (${r.customerPhone})` : ''}</span>
                                                    </p>
                                                    {r.company && (
                                                        <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1 min-w-0">
                                                            <FiBriefcase className="w-3 h-3 text-slate-400 shrink-0" />
                                                            <span className="truncate">{r.company}</span>
                                                        </p>
                                                    )}
                                                    {(r.createdBy || r.sr || r.createdByRole || r.route) && (
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                            {(r.createdBy || r.sr || r.createdByRole) && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold">By: </span>
                                                                    {r.createdBy || r.sr || 'Super Admin'}
                                                                    {r.createdByRole ? ` (${r.createdByRole})` : ''}
                                                                </>
                                                            )}
                                                            {r.route && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold ml-2">Route: </span>
                                                                    {r.route}
                                                                </>
                                                            )}
                                                        </p>
                                                    )}
                                                    <p className="text-[10px] text-slate-500 leading-tight">
                                                        <span className="uppercase text-slate-400 font-bold">Ord: </span>
                                                        {r.orderDate || 'N/A'}
                                                        <span className="uppercase text-slate-400 font-bold ml-2">Del: </span>
                                                        {r.deliveryDate || 'N/A'}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 leading-tight">
                                                        <span className="uppercase text-slate-400 font-bold">Qty: </span>
                                                        <span className="font-bold text-orange-600">{fmt(r.qty)} pcs</span>
                                                    </p>
                                                </div>
                                                <div className="shrink-0 w-[100px] flex flex-col gap-1">
                                                    <div className="rounded-md bg-emerald-50 px-1.5 py-1 text-right">
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Over Rate</p>
                                                        <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${r.over > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                                                            ৳{fmt(r.over)}
                                                        </p>
                                                    </div>
                                                    <div className="rounded-md bg-rose-50 px-1.5 py-1 text-right">
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Under Rate</p>
                                                        <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${r.under > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                            ৳{fmt(r.under)}
                                                        </p>
                                                    </div>
                                                    <div className={`rounded-md px-1.5 py-1 text-right ${r.profit === null ? 'bg-slate-50' : r.profit >= 0 ? 'bg-indigo-50' : 'bg-rose-50'}`}>
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">
                                                            {r.profit !== null && r.profit < 0 ? 'Loss' : 'Profit'}
                                                        </p>
                                                        {r.profit === null ? (
                                                            <p className="text-[12px] font-extrabold text-slate-300 leading-tight mt-0.5">N/A</p>
                                                        ) : (
                                                            <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${r.profit >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>
                                                                {r.profit < 0 ? '-' : ''}৳{fmt(Math.abs(r.profit))}
                                                            </p>
                                                        )}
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
                                            <PrintTh label="Created By / Route" on={printCols.created} onToggle={() => togglePrintCol('created')} />
                                            <PrintTh label="Status" on={printCols.status} onToggle={() => togglePrintCol('status')} />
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
                                            <PrintTh label="Over Rate" align="text-center" on={printCols.over} onToggle={() => togglePrintCol('over')} />
                                            <PrintTh label="Under Rate" align="text-center" on={printCols.under} onToggle={() => togglePrintCol('under')} />
                                            <PrintTh label="Profit" align="text-right" on={printCols.profit} onToggle={() => togglePrintCol('profit')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => (
                                            <tr key={r.key} className={selectedIds.includes(r.key) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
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
                                                <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                    <p className="font-medium">
                                                        <span className="uppercase text-slate-400 font-bold text-[10px]">
                                                            <DateTag label="Ord:" on={dateParts.ord} onToggle={() => toggleDatePart('ord')} active={i === 0} />
                                                        </span>{' '}
                                                        {r.orderDate || 'N/A'}
                                                    </p>
                                                    <p className="mt-0.5">
                                                        <span className="uppercase text-slate-400 font-bold text-[10px]">
                                                            <DateTag label="Del:" on={dateParts.del} onToggle={() => toggleDatePart('del')} active={i === 0} />
                                                        </span>{' '}
                                                        {r.deliveryDate || <span className="text-slate-400">N/A</span>}
                                                    </p>
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <p className="font-bold text-slate-800">{r.product}</p>
                                                    <div className="flex items-center gap-2 mt-0.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openInvoice(r)}
                                                            title="View Invoice"
                                                            className="font-mono text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer"
                                                        >
                                                            #{r.orderNo}
                                                        </button>
                                                        {r.directSales && <DirectPill />}
                                                        {r.others && <OthersPill />}
                                                    </div>
                                                    <p className="text-[11px] text-slate-400 mt-0.5">{r.customer}{r.customerPhone ? ` (${r.customerPhone})` : ''}</p>
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <p className="text-xs font-semibold text-slate-700">{r.company || <NA />}</p>
                                                    {r.company && getCompanyPhone(r.company) && (
                                                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                            <FiPhone className="w-3 h-3" /> {getCompanyPhone(r.company)}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                    {(() => {
                                                        const creatorName = r.createdBy || r.sr || 'Super Admin';
                                                        const creatorRole = r.createdByRole || (r.createdBy || r.sr ? '' : 'Super Admin');
                                                        const creatorPhone =
                                                            users.find((u) => r.createdById && String(u._id) === String(r.createdById))?.phone ||
                                                            users.find((u) => r.srId && String(u._id) === String(r.srId))?.phone ||
                                                            '';
                                                        return (
                                                            <div className="space-y-0.5">
                                                                <p className="flex items-center gap-1 font-semibold text-slate-700">
                                                                    <FiUser className="w-3 h-3 text-slate-400" /> {creatorName}
                                                                </p>
                                                                {creatorRole && (
                                                                    <p className="text-[11px] font-semibold text-violet-600">({creatorRole})</p>
                                                                )}
                                                                {creatorPhone && (
                                                                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                                                                        <FiPhone className="w-3 h-3" /> {creatorPhone}
                                                                    </p>
                                                                )}
                                                                {r.route && (
                                                                    <p className="flex items-center gap-1 text-[11px] font-semibold text-sky-600">
                                                                        <FiNavigation className="w-3 h-3" /> {r.route}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <StatusPill status={r.status} />
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <div className="flex flex-col items-center justify-center gap-1">
                                                        {(r.mainQty > 0 || r.freeQty === 0) && (
                                                            <QtyLine label="Main" tone="orange" value={r.mainQty} showLabel={r.freeQty > 0} />
                                                        )}
                                                        {r.freeQty > 0 && <QtyLine label="Free" tone="emerald" value={r.freeQty} />}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <QtyLine tone="violet" value={r.qty} showLabel={false} />
                                                </td>
                                                <td className="px-3 py-3 text-center whitespace-nowrap">
                                                    <span className={`inline-flex items-center gap-1 font-bold ${r.over > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                                                        {r.over > 0 && <FiTrendingUp className="w-3 h-3" />}৳{fmt(r.over)}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3 text-center whitespace-nowrap">
                                                    <span className={`inline-flex items-center gap-1 font-bold ${r.under > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                        {r.under > 0 && <FiTrendingDown className="w-3 h-3" />}৳{fmt(r.under)}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3 text-right whitespace-nowrap">
                                                    {r.profit === null ? (
                                                        <NA />
                                                    ) : (
                                                        <span className={`font-bold ${profitTone(r.profit)}`}>
                                                            {r.profit < 0 ? '-' : ''}৳{fmt(Math.abs(r.profit))}
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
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

export default AcOverUnderRateRepo;