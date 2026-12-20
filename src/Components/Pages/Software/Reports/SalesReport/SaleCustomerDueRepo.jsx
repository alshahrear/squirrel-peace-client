import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaUsers, FaMapMarkerAlt, FaTimes, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import { FiPhone, FiMapPin } from 'react-icons/fi';
import { calcCustomerBalance, calcCustomerDebitCredit } from '../../../Software/Contact/Customer/CustomerAccountAc';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { inputCls, labelCls, Pager, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const fmt = (n) => Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const EMPTY_FILTERS = { customer: '', phone: '', address: '', status: 'getpay' };

const PRINT_COL_KEYS = ['customer', 'phone', 'address', 'debit', 'credit', 'pay', 'get'];
const DEFAULT_PRINT_COLS = {
    customer: true,
    phone: true,
    address: true,
    debit: true,
    credit: true,
    pay: true,
    get: true,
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

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const STATUS_OPTIONS = [
    { value: 'all', label: 'All' },
    { value: 'getpay', label: 'Get & Pay' },
    { value: 'get', label: 'Get' },
    { value: 'pay', label: 'Pay' },
    { value: 'none', label: 'None' },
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
                <span className="text-slate-800">{cur ? cur.label : placeholder}</span>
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

const NA = () => <span className="text-slate-400 italic text-xs">N/A</span>;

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

const SaleCustomerDueRepo = () => {
    const location = useLocation();

    const [sales, setSales] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damageReturns, setDamageReturns] = useState([]);
    const [duePayments, setDuePayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [addressModal, setAddressModal] = useState(null);
    const [selectedIds, setSelectedIds] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [reversed, setReversed] = useState(false);
    const [printCols, setPrintCols] = useState(DEFAULT_PRINT_COLS);
    const togglePrintCol = (k) => setPrintCols((p) => ({ ...p, [k]: !p[k] }));

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [sRes, cRes, bRes, dRes, dpRes] = await Promise.all([
                fetch(`${API}/sales`),
                fetch(`${API}/customer`),
                fetch(`${API}/sales-bulk-return`),
                fetch(`${API}/sales-damage`),
                fetch(`${API}/sales-due-payment`),
            ]);
            const sData = await sRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const bData = await bRes.json().catch(() => []);
            const dData = await dRes.json().catch(() => []);
            const dpData = await dpRes.json().catch(() => []);
            setSales(Array.isArray(sData) ? sData : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setBulkReturns(Array.isArray(bData) ? bData : []);
            setDamageReturns(Array.isArray(dData) ? dData : []);
            setDuePayments(Array.isArray(dpData) ? dpData : []);
        } catch (error) {
            console.error('Error fetching customer due data:', error);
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
    const activeCount =
        [filters.customer, filters.phone, filters.address].filter(Boolean).length +
        (filters.status !== 'getpay' ? 1 : 0);

    // ---------- Options (database থেকে: সব customer / phone / address) ----------
    const customerOptions = useMemo(
        () =>
            customers
                .map((c) => ({
                    key: `c-${c._id}`,
                    title: (c.businessName || '').trim(),
                    sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                    raw: { name: (c.businessName || '').trim(), phone: c.contactNumber || '' },
                }))
                .filter((o) => o.title),
        [customers]
    );

    const phoneOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        customers.forEach((c) => {
            const v = String(c.contactNumber || '').trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({
                key: `ph-${c._id}`,
                title: v,
                sub: (c.businessName || '').trim(),
                raw: { name: (c.businessName || '').trim(), phone: v },
            });
        });
        return out;
    }, [customers]);

    const addressOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        customers.forEach((c) => {
            const v = String(c.address || '').trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({
                key: `addr-${c._id}`,
                title: v.length > 60 ? `${v.slice(0, 60)}...` : v,
                sub: (c.businessName || '').trim(),
                raw: v,
            });
        });
        return out;
    }, [customers]);

    // ---------- Rows: Customer Account er moto Pay / Get hisab ----------
    // net > 0 => ami customer ke dibo (Pay), net < 0 => customer amake dibe (Get)
    const allRows = useMemo(
        () =>
            customers
                .map((c) => {
                    const bal = calcCustomerBalance(
                        { sales, bulkReturns, damageReturns, duePayments, customers: [c] },
                        c.businessName,
                        null,
                        c.contactNumber || ''
                    );
                    const dc = calcCustomerDebitCredit(
                        { sales, bulkReturns, damageReturns, duePayments, customers: [c] },
                        c.businessName,
                        null,
                        c.contactNumber || ''
                    );
                    return {
                        debit: dc.debit,
                        credit: dc.credit,
                        key: c._id,
                        customer: c.businessName || '',
                        phone: c.contactNumber || '',
                        address: c.address || '',
                        pay: bal.net > 0 ? bal.net : 0,
                        get: bal.net < 0 ? -bal.net : 0,
                    };
                })
                .reverse(),
        [customers, sales, bulkReturns, damageReturns, duePayments]
    );

    // ---------- Filtering ----------
    const filteredRows = useMemo(
        () =>
            allRows.filter((r) => {
                if (filters.customer && !r.customer.toLowerCase().includes(filters.customer.toLowerCase())) return false;
                if (filters.phone && !String(r.phone || '').toLowerCase().includes(filters.phone.toLowerCase())) return false;
                if (filters.address && !String(r.address || '').toLowerCase().includes(filters.address.toLowerCase())) return false;
                if (filters.status === 'get' && !(r.get > 0)) return false;
                if (filters.status === 'pay' && !(r.pay > 0)) return false;
                if (filters.status === 'getpay' && !(r.get > 0 || r.pay > 0)) return false;
                if (filters.status === 'none' && (r.get > 0 || r.pay > 0)) return false;
                return true;
            }),
        [allRows, filters]
    );

    // ---------- Pagination ----------
    const sortedRows = useMemo(() => (reversed ? [...filteredRows].reverse() : filteredRows), [filteredRows, reversed]);
    const totalPages = Math.ceil(sortedRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = showAll ? 0 : (safePage - 1) * itemsPerPage;
    const current = showAll ? sortedRows : sortedRows.slice(start, start + itemsPerPage);
    const handlePageChange = (p) => {
        if (p >= 1 && p <= totalPages) setCurrentPage(p);
    };

    // ---------- Selection ----------
    const isAllSelected = current.length > 0 && current.every((r) => selectedIds.includes(r.key));
    const handleSelectAll = () => {
        const ids = current.map((r) => r.key);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    // ---------- Summary ----------
    const selectedRows = sortedRows.filter((r) => selectedIds.includes(r.key));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRows;
    const printRows = isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current;
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const sPay = r2(summaryRows.reduce((s, r) => s + r.pay, 0));
    const sGet = r2(summaryRows.reduce((s, r) => s + r.get, 0));
    const sDebit = r2(summaryRows.reduce((s, r) => s + r.debit, 0));
    const sCredit = r2(summaryRows.reduce((s, r) => s + r.credit, 0));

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
                            <FaUsers size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight whitespace-nowrap">Sales Customer Due</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                প্রতিটি customer এর Pay / Get amount — এক customer এক row
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => load(true)}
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
                            <WhatsAppButton page="saleCustomerDueReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="saleCustomerDueReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                                <span className={labelCls}>Customer</span>
                                <ComboBox
                                    value={filters.customer}
                                    placeholder="Search or select customer..."
                                    options={matchOpts(customerOptions, filters.customer)}
                                    emptyText="No customer found"
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, customer: v, phone: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({ ...prev, customer: o.raw.name, phone: o.raw.phone || '' }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, customer: '', phone: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Phone</span>
                                <ComboBox
                                    value={filters.phone}
                                    placeholder="Search or select phone..."
                                    options={matchOpts(phoneOptions, filters.phone)}
                                    emptyText="No phone found"
                                    onType={(v) => setFilter('phone', v)}
                                    onPick={(o) => {
                                        setFilters((prev) => ({ ...prev, customer: o.raw.name, phone: o.raw.phone }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => setFilter('phone', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Address</span>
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
                            <div>
                                <span className={labelCls}>Status</span>
                                <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setFilter('status', v)} placeholder="Get & Pay" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Due</span>
                            <span className="hidden sm:inline">Customer Due</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {allRows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Customers'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-amber-50 text-amber-700`}>
                                <span className="sm:hidden">Debit: </span>
                                <span className="hidden sm:inline">Total Debit: </span>
                                ৳{fmt(sDebit)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Credit: </span>
                                <span className="hidden sm:inline">Total Credit: </span>
                                ৳{fmt(sCredit)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Pay: </span>
                                <span className="hidden sm:inline">Pay Amount: </span>
                                ৳{fmt(sPay)}
                            </span>
                            <span className={`${chip} bg-sky-50 text-sky-700`}>
                                <span className="sm:hidden">Get: </span>
                                <span className="hidden sm:inline">Get Amount: </span>
                                ৳{fmt(sGet)}
                            </span>
                        </div>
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
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filteredRows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No customers found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((r) => {
                                    const isPay = r.pay > 0;
                                    const isGet = r.get > 0;
                                    const barTone = isPay ? 'bg-rose-500' : isGet ? 'bg-sky-500' : 'bg-slate-300';
                                    return (
                                        <div key={r.key} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${barTone}`} />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight">{r.customer}</p>
                                                    {r.phone && (
                                                        <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1">
                                                            <FiPhone className="w-3 h-3 text-slate-400 shrink-0" /> {r.phone}
                                                        </p>
                                                    )}
                                                    {r.address && (
                                                        <p className="text-[10px] text-slate-500 leading-tight flex items-start gap-1 min-w-0">
                                                            <FiMapPin className="w-3 h-3 mt-px text-slate-400 shrink-0" />
                                                            <span className="truncate">{r.address}</span>
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="shrink-0 w-[100px] flex flex-col gap-1">
                                                    <div className={`rounded-md px-1.5 py-1 text-right ${isPay ? 'bg-rose-50' : 'bg-slate-50'}`}>
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Pay</p>
                                                        <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${isPay ? 'text-rose-600' : 'text-slate-400'}`}>
                                                            ৳{fmt(r.pay)}
                                                        </p>
                                                    </div>
                                                    <div className={`rounded-md px-1.5 py-1 text-right ${isGet ? 'bg-sky-50' : 'bg-slate-50'}`}>
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">Get</p>
                                                        <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${isGet ? 'text-sky-600' : 'text-slate-400'}`}>
                                                            ৳{fmt(r.get)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-[11px] md:text-xs [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-4">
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
                                            <PrintTh label="Customer" on={printCols.customer} onToggle={() => togglePrintCol('customer')} />
                                            <PrintTh label="Phone" on={printCols.phone} onToggle={() => togglePrintCol('phone')} />
                                            <PrintTh label="Address" on={printCols.address} onToggle={() => togglePrintCol('address')} />
                                            <PrintTh label="Debit" align="text-right" on={printCols.debit} onToggle={() => togglePrintCol('debit')} />
                                            <PrintTh label="Credit" align="text-right" on={printCols.credit} onToggle={() => togglePrintCol('credit')} />
                                            <PrintTh label="Pay" align="text-right" on={printCols.pay} onToggle={() => togglePrintCol('pay')} />
                                            <PrintTh label="Get" align="text-right" on={printCols.get} onToggle={() => togglePrintCol('get')} />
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
                                                        aria-label="Select row"
                                                        className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                    />
                                                </td>
                                                <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                <td className="px-3 py-3 whitespace-nowrap font-bold text-slate-800">{r.customer}</td>
                                                <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                    {r.phone ? (
                                                        <span className="inline-flex items-center gap-1">
                                                            <FiPhone className="w-3 h-3 text-slate-400" /> {r.phone}
                                                        </span>
                                                    ) : (
                                                        <NA />
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                                                    {r.address ? (
                                                        <AddressCell name={r.customer} address={r.address} limit={24} onView={setAddressModal} />
                                                    ) : (
                                                        <NA />
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-right font-extrabold whitespace-nowrap text-amber-600">
                                                    ৳{fmt(r.debit)}
                                                </td>
                                                <td className="px-3 py-3 text-right font-extrabold whitespace-nowrap text-emerald-600">
                                                    ৳{fmt(r.credit)}
                                                </td>
                                                <td className={`px-3 py-3 text-right font-extrabold whitespace-nowrap ${r.pay > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                    ৳{fmt(r.pay)}
                                                </td>
                                                <td className={`px-3 py-3 text-right font-extrabold whitespace-nowrap ${r.get > 0 ? 'text-sky-600' : 'text-slate-400'}`}>
                                                    ৳{fmt(r.get)}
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

export default SaleCustomerDueRepo;