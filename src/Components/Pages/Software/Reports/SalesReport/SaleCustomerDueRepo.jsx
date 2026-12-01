import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaUsers } from 'react-icons/fa';
import { FiPhone, FiMapPin } from 'react-icons/fi';
import { calcCustomerBalance } from '../../../Software/Contact/Customer/CustomerAccountAc';
import { inputCls, labelCls, Pager, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const fmt = (n) => Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const EMPTY_FILTERS = { customer: '', phone: '', address: '', status: 'getpay' };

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
                    return {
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

    // ---------- Summary ----------
    const sPay = useMemo(() => r2(filteredRows.reduce((s, r) => s + r.pay, 0)), [filteredRows]);
    const sGet = useMemo(() => r2(filteredRows.reduce((s, r) => s + r.get, 0)), [filteredRows]);

    // ---------- Pagination ----------
    const totalPages = Math.ceil(filteredRows.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filteredRows.slice(start, start + itemsPerPage);
    const handlePageChange = (p) => {
        if (p >= 1 && p <= totalPages) setCurrentPage(p);
    };

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaUsers size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Sales Customer Due</h1>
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
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Due</span>
                            <span className="hidden sm:inline">Customer Due</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {allRows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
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
                            <div className="md:hidden space-y-1.5">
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
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[800px] text-left text-sm">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-3 py-3">#</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Phone</th>
                                            <th className="px-3 py-3">Address</th>
                                            <th className="px-3 py-3 text-right">Pay Amount</th>
                                            <th className="px-3 py-3 text-right">Get Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => (
                                            <tr key={r.key} className="hover:bg-slate-50">
                                                <td className="px-3 py-3 text-slate-400">{start + i + 1}</td>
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
                                                <td className="px-3 py-3 text-xs text-slate-600 min-w-[180px]">
                                                    {r.address ? (
                                                        <span className="flex items-start gap-1">
                                                            <FiMapPin className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                                                            <span>{r.address}</span>
                                                        </span>
                                                    ) : (
                                                        <NA />
                                                    )}
                                                </td>
                                                <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${r.pay > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                    ৳{fmt(r.pay)}
                                                </td>
                                                <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${r.get > 0 ? 'text-sky-600' : 'text-slate-400'}`}>
                                                    ৳{fmt(r.get)}
                                                </td>
                                            </tr>
                                        ))}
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

export default SaleCustomerDueRepo;