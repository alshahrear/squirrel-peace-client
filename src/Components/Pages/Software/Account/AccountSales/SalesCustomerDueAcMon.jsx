import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Swal from 'sweetalert2';
import {
    FiArrowDownLeft,
    FiArrowUpRight,
    FiEye,
    FiDollarSign,
    FiSmartphone,
    FiCreditCard,
    FiHash,
    FiMapPin,
    FiPieChart,
    FiX,
} from 'react-icons/fi';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaUserCheck } from 'react-icons/fa';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../Product/ProductUi';

const POLL_INTERVAL = 5000;
const EMPTY_FILTERS = { startDate: '', endDate: '', invoiceNo: '', customer: '', customerContact: '', method: '', account: '', status: '' };

const fmt = (n) => Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Sales due: Get = customer theke nilam (account e plus), Pay = customer ke dilam (account theke minus)
const isPayDue = (p) =>
    p?.type === 'Pay' || p?.status === 'Pay' || p?.paymentAccount?.dueType === 'Pay';

const idTime = (id) => (/^[0-9a-f]{24}$/i.test(String(id)) ? parseInt(String(id).slice(0, 8), 16) * 1000 : 0);

const getInvoiceNo = (p) => {
    if (p.invoiceNo) return p.invoiceNo;
    const t = idTime(p._id);
    if (!t) return '';
    const d = new Date(t);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

const formatDate = (d) => {
    if (!d) return 'N/A';
    const [y, m, day] = String(d).split('-');
    const dt = y && m && day ? new Date(Number(y), Number(m) - 1, Number(day)) : new Date(d);
    if (isNaN(dt)) return 'N/A';
    return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const getCustomerName = (c) => c.businessName || c.name || '';

const TYPE_TONE = {
    'Mobile Banking': 'bg-amber-50 text-amber-700',
    Bank: 'bg-indigo-50 text-indigo-700',
    Cash: 'bg-emerald-50 text-emerald-700',
};

const TypePill = ({ type }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${TYPE_TONE[type] || 'bg-slate-100 text-slate-600'}`}
    >
        {type || 'N/A'}
    </span>
);

const StatusPill = ({ isGet }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${isGet ? 'bg-sky-50 text-sky-600' : 'bg-rose-50 text-rose-600'}`}
    >
        {isGet ? 'Get' : 'Pay'}
    </span>
);

const SECTION_META = {
    Cash: { icon: <FiDollarSign />, accent: 'bg-emerald-500', box: 'bg-emerald-50/60 border-emerald-100' },
    'Mobile Banking': { icon: <FiSmartphone />, accent: 'bg-amber-500', box: 'bg-amber-50/60 border-amber-100' },
    Bank: { icon: <FiCreditCard />, accent: 'bg-indigo-500', box: 'bg-indigo-50/60 border-indigo-100' },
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

const STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Get', label: 'Get' },
    { value: 'Pay', label: 'Pay' },
];

const METHOD_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Cash', label: 'Cash' },
    { value: 'Bank', label: 'Bank' },
    { value: 'Mobile Banking', label: 'Mobile Banking' },
];

const SalesCustomerDueAcMon = () => {
    const [rows, setRows] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [investments, setInvestments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
    const [selectedIds, setSelectedIds] = useState([]);

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);

    const [showBreakdown, setShowBreakdown] = useState(false);
    const [breakdownVisible, setBreakdownVisible] = useState(false);

    useEffect(() => {
        fetch('http://localhost:5000/customer')
            .then((res) => res.json())
            .then((data) => setCustomers(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching customers:', error));
    }, []);

    useEffect(() => {
        fetch('http://localhost:5000/investment')
            .then((res) => res.json())
            .then((data) => setInvestments(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching investments:', error));
    }, []);

    const fetchData = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const res = await fetch('http://localhost:5000/sales-due-payment');
            const data = await res.json();
            setRows(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching sales due payments:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
        const id = setInterval(fetchData, POLL_INTERVAL);
        return () => clearInterval(id);
    }, [fetchData]);

    const handleFilterChange = (e) => {
        setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = Object.values(filters).filter(Boolean).length;

    const customerOptions = useMemo(() => {
        const s = filters.customer.toLowerCase();
        return customers
            .filter(
                (c) =>
                    getCustomerName(c).toLowerCase().includes(s) ||
                    c.contactNumber?.toLowerCase().includes(s)
            )
            .map((c) => ({
                key: c._id,
                title: getCustomerName(c),
                sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                value: getCustomerName(c),
                phone: c.contactNumber || '',
            }));
    }, [customers, filters.customer]);

    const handleViewNote = (note) => {
        const safe = String(note || 'No payment note available for this record.')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        Swal.fire({
            title: '<span style="font-size:18px;font-weight:700;color:#1e293b">Payment Note</span>',
            html: `<div style="padding:12px;color:#475569;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;max-height:240px;overflow-y:auto;text-align:left;line-height:1.6;font-size:14px;word-break:break-word">${safe}</div>`,
            confirmButtonText: 'Close',
            confirmButtonColor: '#4a58e6',
            width: 420,
            customClass: { popup: 'rounded-2xl' },
        });
    };

    const payments = useMemo(
        () =>
            rows
                .filter((r) => (Number(r.amount) || 0) > 0 && r.paymentMethod)
                .map((r) => {
                    const a = r.paymentAccount || {};
                    const isGet = !isPayDue(r);
                    const accName = r.paymentMethod === 'Bank' ? a.bankName : a.accountName;
                    const amount = r2(r.amount);
                    return {
                        _id: r._id,
                        time: idTime(r._id),
                        date: r.date,
                        invoiceNo: getInvoiceNo(r),
                        customer: r.customer,
                        customerPhone: r.customerContact || '',
                        method: r.paymentMethod,
                        accName: accName || 'Cash',
                        accNumber: a.accountNumber || '',
                        accBranch: a.accountBranch || '',
                        isGet,
                        amount,
                        net: isGet ? amount : -amount,
                        note: r.note || '',
                    };
                })
                .sort((x, y) => y.time - x.time),
        [rows]
    );

    const setFilter = (name, value) => {
        setFilters((prev) => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };

    const invoiceOptions = useMemo(() => {
        const q = filters.invoiceNo.trim().toLowerCase();
        const seen = new Set();
        const list = [];
        payments.forEach((p) => {
            const no = String(p.invoiceNo || '').trim();
            if (!no || seen.has(no)) return;
            if (q && !no.toLowerCase().includes(q) && !String(p.customer || '').toLowerCase().includes(q)) return;
            seen.add(no);
            list.push({
                key: `${p._id}-${no}`,
                title: `#${no}`,
                sub: `${p.customer || 'N/A'}${p.customerPhone ? ` | 📞 ${p.customerPhone}` : ''}`,
                value: no,
            });
        });
        return list.slice(0, 200);
    }, [payments, filters.invoiceNo]);

    const accountOptions = useMemo(() => {
        if (filters.method !== 'Bank' && filters.method !== 'Mobile Banking') return [];
        const list = investments
            .filter((i) => i.accountType === filters.method)
            .map((i) => {
                const name = filters.method === 'Bank' ? i.bankName : i.accountName;
                const key = `${name || ''}||${i.accountNumber || ''}||${i.accountBranch || ''}`;
                return {
                    value: key,
                    label: `${name || 'N/A'}${i.accountNumber ? ` | ${i.accountNumber}` : ''}${i.accountBranch ? ` | ${i.accountBranch}` : ''}`,
                };
            });
        return [{ value: '', label: 'All Accounts' }, ...list];
    }, [investments, filters.method]);

    const filtered = useMemo(() => {
        const inv = filters.invoiceNo.trim().toLowerCase();
        const cust = filters.customer.trim().toLowerCase();
        const acc = filters.account;
        return payments.filter((p) => {
            if (filters.startDate && (!p.date || p.date < filters.startDate)) return false;
            if (filters.endDate && (!p.date || p.date > filters.endDate)) return false;
            if (filters.method && p.method !== filters.method) return false;
            if (filters.status && (p.isGet ? 'Get' : 'Pay') !== filters.status) return false;
            if (inv && !String(p.invoiceNo || '').toLowerCase().includes(inv)) return false;
            if (cust && !String(p.customer || '').toLowerCase().includes(cust)) return false;
            if (filters.customerContact && p.customerPhone !== filters.customerContact) return false;
            if (acc && `${p.accName}||${p.accNumber}||${p.accBranch}` !== acc)
                return false;
            return true;
        });
    }, [payments, filters]);

    const selectedRows = filtered.filter((p) => selectedIds.includes(p._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filtered;
    const totalGet = r2(summaryRows.filter((p) => p.isGet).reduce((s, p) => s + p.amount, 0));
    const totalPay = r2(summaryRows.filter((p) => !p.isGet).reduce((s, p) => s + p.amount, 0));
    const totalNet = r2(totalGet - totalPay);

    const breakdownSections = useMemo(() => {
        const groups = { Cash: {}, 'Mobile Banking': {}, Bank: {} };
        summaryRows.forEach((p) => {
            const group = groups[p.method] ? p.method : 'Cash';
            const key = `${p.accName}||${p.accNumber}||${p.accBranch}`;
            if (!groups[group][key]) {
                groups[group][key] = { accName: p.accName, accNumber: p.accNumber, accBranch: p.accBranch, amount: 0 };
            }
            groups[group][key].amount += p.net;
        });
        return Object.keys(groups).map((title) => {
            const items = Object.values(groups[title]).sort((a, b) => b.amount - a.amount);
            return { title, ...SECTION_META[title], items, total: r2(items.reduce((s, i) => s + i.amount, 0)) };
        });
    }, [summaryRows]);

    const openBreakdown = () => {
        setShowBreakdown(true);
        setTimeout(() => setBreakdownVisible(true), 10);
    };
    const closeBreakdown = () => {
        setBreakdownVisible(false);
        setTimeout(() => setShowBreakdown(false), 250);
    };

    const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * itemsPerPage;
    const current = filtered.slice(start, start + itemsPerPage);
    const isAllSelected = current.length > 0 && current.every((p) => selectedIds.includes(p._id));
    const handleSelectAll = () => {
        const ids = current.map((p) => p._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const noteBtn = (p, full = false) => (
        <button
            type="button"
            onClick={() => handleViewNote(p.note)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold cursor-pointer whitespace-nowrap ${full ? 'h-9 px-3 text-xs' : 'h-6 px-2 text-[10px] w-full'
                }`}
        >
            <FiEye className={full ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
            Note
        </button>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            {/* Breakdown Modal */}
            {showBreakdown && (
                <div
                    className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 transition-all duration-300 ${breakdownVisible ? 'bg-black/40 opacity-100' : 'bg-black/0 opacity-0'
                        }`}
                    onClick={closeBreakdown}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`bg-white w-full sm:max-w-3xl rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh] transform transition-all duration-300 ${breakdownVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                            }`}
                    >
                        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-slate-200 bg-brand-50/60">
                            <div className="min-w-0">
                                <h3 className="text-base font-bold text-slate-800">Account wise Breakdown</h3>
                                <p className="text-xs text-slate-500">Customer due payment, account wise</p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={closeBreakdown}
                                className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 sm:p-4 space-y-2.5 overflow-y-auto">
                            {breakdownSections.every((s) => s.items.length === 0) ? (
                                <div className="text-center py-10 text-slate-400 text-sm">No data to show!</div>
                            ) : (
                                breakdownSections
                                    .filter((s) => s.items.length > 0)
                                    .map((s) => (
                                        <div key={s.title} className={`rounded-xl border p-3 ${s.box}`}>
                                            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-white ${s.accent}`}>
                                                        {s.icon}
                                                    </span>
                                                    <h4 className="text-sm font-bold text-slate-800 truncate">{s.title}</h4>
                                                </div>
                                                <span className={`text-sm font-extrabold whitespace-nowrap ${s.total < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                    {s.total < 0 ? '-' : '+'}৳{fmt(Math.abs(s.total))}
                                                </span>
                                            </div>
                                            <div className="space-y-1.5">
                                                {s.items.map((acc, idx) => (
                                                    <div key={idx} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white border border-slate-100 text-xs">
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-slate-800 break-words">{acc.accName}</p>
                                                            {(acc.accNumber || acc.accBranch) && (
                                                                <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-x-2 flex-wrap">
                                                                    {acc.accNumber && (
                                                                        <span className="flex items-center gap-1">
                                                                            <FiHash className="w-3 h-3" /> {acc.accNumber}
                                                                        </span>
                                                                    )}
                                                                    {acc.accBranch && (
                                                                        <span className="flex items-center gap-1">
                                                                            <FiMapPin className="w-3 h-3" /> {acc.accBranch}
                                                                        </span>
                                                                    )}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <span className={`font-bold whitespace-nowrap ${acc.amount < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                            {acc.amount < 0 ? '-' : '+'}৳{fmt(Math.abs(acc.amount))}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))
                            )}
                        </div>

                        <div className="px-4 sm:px-5 py-3 bg-brand-50/60 border-t border-slate-200 flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-700">Net Effect (Get - Pay)</span>
                            <span className={`text-base sm:text-lg font-extrabold ${totalNet < 0 ? 'text-rose-600' : 'text-brand-700'}`}>
                                {totalNet < 0 ? '-' : ''}৳{fmt(Math.abs(totalNet))}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaUserCheck size={16} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Sales Due Payment Monitor</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Customer due payment (Get / Pay) এর কারণে account এ আসা ও যাওয়া টাকার হিসাব
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline-flex items-center gap-2 px-3 h-10 bg-emerald-50 border border-emerald-100 text-emerald-600 font-semibold text-xs rounded-xl">
                            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            Live
                        </span>
                        <button
                            type="button"
                            onClick={() => fetchData(true)}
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
                            <span className={labelCls}>Invoice No</span>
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
                                onType={(v) => {
                                    setFilters((prev) => ({ ...prev, customer: v, customerContact: '' }));
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setFilters((prev) => ({ ...prev, customer: o.value, customerContact: o.phone || '' }));
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setFilters((prev) => ({ ...prev, customer: '', customerContact: '' }));
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Status</span>
                            <SelectBox
                                value={filters.status}
                                options={STATUS_OPTIONS}
                                onChange={(v) => setFilter('status', v)}
                                placeholder="All"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Method</span>
                            <SelectBox
                                value={filters.method}
                                options={METHOD_OPTIONS}
                                onChange={(v) => {
                                    setFilters((prev) => ({ ...prev, method: v, account: '' }));
                                    setCurrentPage(1);
                                }}
                                placeholder="All"
                            />
                        </div>
                        {(filters.method === 'Bank' || filters.method === 'Mobile Banking') && (
                            <div>
                                <span className={labelCls}>Account</span>
                                <SelectBox
                                    value={filters.account}
                                    options={accountOptions}
                                    onChange={(v) => setFilter('account', v)}
                                    placeholder="All Accounts"
                                />
                            </div>
                        )}
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Due Payments</span>
                            <span className="hidden sm:inline">Due Payment Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filtered.length} of {payments.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Get: </span>
                                <span className="hidden sm:inline">Total Get: </span>
                                ৳{fmt(totalGet)}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                <span className="sm:hidden">Pay: </span>
                                <span className="hidden sm:inline">Total Pay: </span>
                                ৳{fmt(totalPay)}
                            </span>
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${totalNet < 0 ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'
                                    }`}
                            >
                                <span className="sm:hidden">Net: </span>
                                <span className="hidden sm:inline">Net Effect: </span>
                                {totalNet < 0 ? '-' : ''}৳{fmt(Math.abs(totalNet))}
                            </span>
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
                        <button
                            type="button"
                            onClick={openBreakdown}
                            className={`${isSelectionMode ? '' : 'ml-auto '}shrink-0 h-8 px-3 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer`}
                        >
                            <FiPieChart className="w-3.5 h-3.5" />
                            Breakdown
                        </button>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No sales due payment found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((p) => (
                                    <div key={p._id} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                        <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${p.isGet ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                        <div className="flex items-start gap-1.5">
                                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">
                                                        {p.customer || 'N/A'}{p.customerPhone ? ` (${p.customerPhone})` : ''}
                                                    </p>
                                                    <StatusPill isGet={p.isGet} />
                                                </div>
                                                <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                    <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                    {formatDate(p.date)}
                                                    {p.invoiceNo && (
                                                        <>
                                                            <span className="uppercase text-slate-400 font-bold ml-2">Inv: </span>
                                                            <span className="font-mono text-brand-700 font-semibold">{p.invoiceNo}</span>
                                                        </>
                                                    )}
                                                </p>
                                                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                    <TypePill type={p.method} />
                                                    <span className="text-[10px] font-semibold text-slate-600 truncate">{p.accName}</span>
                                                </div>
                                                {(p.accNumber || p.accBranch) && (
                                                    <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                        {p.accNumber && (
                                                            <>
                                                                <span className="uppercase text-slate-400 font-bold">A/C: </span>
                                                                {p.accNumber}
                                                            </>
                                                        )}
                                                        {p.accBranch && (
                                                            <>
                                                                <span className="uppercase text-slate-400 font-bold ml-2">Br: </span>
                                                                {p.accBranch}
                                                            </>
                                                        )}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="shrink-0 w-[100px] flex flex-col gap-1">
                                                <div className={`rounded-md px-1.5 py-1 text-right ${p.isGet ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                                                    <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">{p.isGet ? 'Get' : 'Pay'}</p>
                                                    <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${p.isGet ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        {p.isGet ? '+' : '-'}৳{fmt(p.amount)}
                                                    </p>
                                                </div>
                                                {noteBtn(p)}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop table */}
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs [&_td]:!align-middle [&_td]:whitespace-nowrap [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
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
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-3 py-3">Account</th>
                                            <th className="px-3 py-3">Details</th>
                                            <th className="px-3 py-3 text-center">Note</th>
                                            <th className="px-3 py-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((p, i) => (
                                            <tr key={p._id} className={selectedIds.includes(p._id) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                <td className="px-3 py-3 text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedIds.includes(p._id)}
                                                        onChange={() => handleSelectRow(p._id)}
                                                        aria-label="Select"
                                                        className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                    />
                                                </td>
                                                <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                                <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{formatDate(p.date)}</td>
                                                <td className="px-3 py-3 font-mono text-[11px] font-semibold text-brand-700 whitespace-nowrap">
                                                    {p.invoiceNo || 'N/A'}
                                                </td>
                                                <td className="px-3 py-3 font-bold text-slate-800">{p.customer || 'N/A'}{p.customerPhone && <div className="text-[11px] font-normal text-slate-400 mt-0.5">📞 {p.customerPhone}</div>}</td>
                                                <td className="px-3 py-3">
                                                    <StatusPill isGet={p.isGet} />
                                                </td>
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <span className="font-semibold text-slate-700 text-xs">{p.accName}</span>
                                                        <TypePill type={p.method} />
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 text-xs text-slate-500">
                                                    {p.accNumber || p.accBranch ? (
                                                        <div className="space-y-0.5">
                                                            {p.accNumber && <p><b className="text-slate-700">A/C:</b> {p.accNumber}</p>}
                                                            {p.accBranch && <p><b className="text-slate-700">Branch:</b> {p.accBranch}</p>}
                                                        </div>
                                                    ) : (
                                                        <span>—</span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-center">{noteBtn(p, true)}</td>
                                                <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${p.isGet ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                    <span className="inline-flex items-center gap-1">
                                                        {p.isGet ? <FiArrowDownLeft /> : <FiArrowUpRight />}
                                                        {p.isGet ? '+' : '-'}৳{fmt(p.amount)}
                                                    </span>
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

export default SalesCustomerDueAcMon;