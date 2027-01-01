import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaHandHoldingUsd, FaMapMarkerAlt, FaTimes, FaListUl, FaUndoAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiPhone, FiMapPin, FiUser, FiCreditCard } from 'react-icons/fi';
import { inputCls, labelCls, Pager, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const fmt = (v) => Number(v || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const norm = (v) => String(v || '').trim().toLowerCase();
const uniq = (arr) => [...new Set(arr.filter(Boolean))];
const has = (val, q) => String(val || '').toLowerCase().includes(String(q || '').toLowerCase());

const idTimeOf = (id) => {
    const t = parseInt(String(id || '').slice(0, 8), 16) * 1000;
    return isNaN(t) ? 0 : t;
};

// YYYY-MM-DD -> 28 Oct 2026
const displayFormattedDate = (dateString) => {
    if (!dateString) return '';
    const [year, month, day] = String(dateString).slice(0, 10).split('-');
    if (!year || !month || !day) return dateString;
    const dateObj = new Date(year, month - 1, day);
    if (isNaN(dateObj)) return dateString;
    return dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const accountLabel = (method, acc = {}) => {
    if (method === 'Bank') {
        return (
            [acc.bankName, acc.accountNumber].filter(Boolean).join(' - ') +
            (acc.accountBranch ? ` (${acc.accountBranch})` : '')
        );
    }
    if (method === 'Mobile Banking') return [acc.accountName, acc.accountNumber].filter(Boolean).join(' - ');
    return acc.accountName || 'Cash';
};

const getDueType = (p) =>
    p?.type === 'Pay' || p?.status === 'Pay' || p?.paymentAccount?.dueType === 'Pay' ? 'Pay' : 'Get';

// Collected By: SR age, tarpor DSR, noyto Admin
const getCollector = (p) => {
    if (p.sr) return { role: 'SR', name: p.sr };
    if (p.deliveredBy) return { role: 'DSR', name: p.deliveredBy };
    if (p.collectedByRole && String(p.collectedByRole).toLowerCase().replace(/[\s_-]+/g, '') !== 'superadmin') return { role: p.collectedByRole, name: p.collectedBy || 'N/A' };
    return { role: 'Admin', name: 'Admin' };
};

const ROLE_BADGE = {
    SR: 'bg-indigo-50 text-indigo-700',
    DSR: 'bg-teal-50 text-teal-700',
    Admin: 'bg-slate-100 text-slate-700',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    customer: '',
    customerContact: '',
    collectedBy: '', // '', Admin, SR, DSR, SRDSR
    collectorName: '',
    collectorId: '',
    method: '',
    account: '',
    status: '',
};

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const PRINT_COL_KEYS = ['date', 'customer', 'address', 'collected', 'payment', 'status', 'amount'];
const DEFAULT_PRINT_COLS = {
    date: true,
    customer: true,
    address: true,
    collected: true,
    payment: true,
    status: true,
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

const COLLECTED_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Admin', label: 'Super Admin' },
    { value: 'SR', label: 'SR' },
    { value: 'DSR', label: 'DSR' },
    { value: 'SRDSR', label: 'SR & DSR' },
];

const STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Get', label: 'Get' },
    { value: 'Pay', label: 'Pay' },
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

const RolePill = ({ role, name }) => (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${ROLE_BADGE[role] || 'bg-amber-50 text-amber-700'}`}>
        {role === 'Admin' ? 'Super Admin' : `${name} (${role})`}
    </span>
);

const StatusPill = ({ status }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${status === 'Get' ? 'bg-sky-50 text-sky-700' : 'bg-rose-50 text-rose-700'
            }`}
    >
        {status}
    </span>
);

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

const SaleSrDsrDueRepo = () => {
    const location = useLocation();

    const [payments, setPayments] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [investments, setInvestments] = useState([]);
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
            const [pRes, cRes, uRes, iRes] = await Promise.all([
                fetch(`${API}/sales-due-payment`),
                fetch(`${API}/customer`),
                fetch(`${API}/user`),
                fetch(`${API}/investment`),
            ]);
            const pData = await pRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            const iData = await iRes.json().catch(() => []);
            setPayments(Array.isArray(pData) ? pData : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setUsers(Array.isArray(uData) ? uData : []);
            setInvestments(Array.isArray(iData) ? iData : []);
        } catch (error) {
            console.error('Error fetching SR & DSR due data:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load, location.pathname]);

    // ---------- Filters ----------
    const setFilter = (key, value) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
        setCurrentPage(1);
    };
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const handleCollectedByChange = (e) => {
        // Role bodlale name reset hobe
        setFilters((prev) => ({ ...prev, collectedBy: e.target.value, collectorName: '', collectorId: '' }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };
    const activeCount = Object.entries(filters).filter(
        ([k, v]) => v && !['customerContact', 'collectorId'].includes(k)
    ).length;

    // ---------- Rows ----------
    const rows = useMemo(() => {
        const infoOf = (name, phone) => {
            const list = customers.filter((c) => norm(c.businessName) === norm(name));
            if (phone) return list.find((c) => String(c.contactNumber || '') === String(phone));
            return list.length === 1 ? list[0] : undefined;
        };
        return payments
            .map((p) => {
                const info = customers.find((c) => String(c._id) === String(p.customerId)) || infoOf(p.customer, p.customerContact);
                const collector = getCollector(p);
                const collectorId = String(
                    (collector.role === 'SR' ? p.srId : collector.role === 'DSR' ? p.deliveredById : collector.role === 'Admin' ? '' : p.collectedById) || ''
                );
                const sameName = users.filter((u) => {
                    const role = norm(u.role || u.userRole || u.designation);
                    const roleMatch = collector.role === 'SR' ? role === 'sr' : role.includes('deliver');
                    return roleMatch && norm(u.name || u.userName || u.fullName) === norm(collector.name);
                });
                const collectorUser =
                    collector.role === 'Admin'
                        ? null
                        : users.find((u) => collectorId && String(u._id) === collectorId) ||
                        (sameName.length === 1 ? sameName[0] : null);
                const collectorPhone =
                    collector.role === 'Admin'
                        ? ''
                        : (collector.role === 'SR' ? p.srPhone : p.deliveredByPhone) || collectorUser?.phone || '';
                return {
                    key: p._id,
                    date: p.date || '',
                    time: idTimeOf(p._id),
                    customer: p.customer || '',
                    phone: p.customerContact || info?.contactNumber || '',
                    address: info?.address || '',
                    role: collector.role,
                    collectorName: collector.name,
                    collectorId,
                    collectorPhone,
                    status: getDueType(p),
                    method: p.paymentMethod || '',
                    account: accountLabel(p.paymentMethod, p.paymentAccount || {}),
                    amount: r2(n(p.amount)),
                };
            })
            .sort((a, b) => {
                if (a.date !== b.date) return a.date < b.date ? 1 : -1;
                return b.time - a.time;
            });
    }, [payments, customers, users]);

    // ---------- Options ----------
    // ---------- Options (database থেকে: সব customer / SR / DSR / payment method / account) ----------
    const roleOf = (u) => String(u.role || u.userRole || u.designation || '').trim().toLowerCase();
    const userName = (u) => (u.name || u.userName || u.fullName || '').trim();

    const buildPeople = (userList) => {
        const m = new Map();
        userList.forEach((u) => {
            const name = userName(u);
            if (name) m.set(`${name}|${u.phone || ''}|${u._id}`, { name, phone: u.phone || '', _id: String(u._id) });
        });
        return [...m.values()];
    };

    const srNames = useMemo(
        () => buildPeople(users.filter((u) => roleOf(u) === 'sr')),
        [users]
    );
    const dsrNames = useMemo(
        () => buildPeople(users.filter((u) => roleOf(u).includes('deliver'))),
        [users]
    );

    const nameList =
        filters.collectedBy === 'SR'
            ? srNames
            : filters.collectedBy === 'DSR'
                ? dsrNames
                : filters.collectedBy === 'SRDSR'
                    ? [...srNames, ...dsrNames]
                    : [];

    const nameOptions = useMemo(
        () =>
            nameList.map((p) => ({
                key: `${p.name}|${p.phone}|${p._id}`,
                title: p.name,
                sub: p.phone ? `📞 ${p.phone}` : '',
                raw: { name: p.name, id: p._id || '' },
            })),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [filters.collectedBy, srNames, dsrNames]
    );

    const nameLabel =
        filters.collectedBy === 'SR' ? 'SR Name' : filters.collectedBy === 'DSR' ? 'DSR Name' : 'SR / DSR Name';
    const showNameFilter = ['SR', 'DSR', 'SRDSR'].includes(filters.collectedBy);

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

    const methodOptions = useMemo(
        () => [{ value: '', label: 'All' }, ...uniq(investments.map((i) => i.accountType)).map((m) => ({ value: m, label: m }))],
        [investments]
    );

    const accountOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        investments.forEach((inv) => {
            if (filters.method && inv.accountType !== filters.method) return;
            const label = accountLabel(inv.accountType, inv);
            if (!label || seen.has(label)) return;
            seen.add(label);
            out.push({ key: `ac-${inv._id}`, title: label, sub: inv.accountType || '', raw: label });
        });
        return out;
    }, [investments, filters.method]);

    // ---------- Filtering ----------
    const filteredRows = useMemo(
        () =>
            rows.filter((r) => {
                if (filters.startDate && (!r.date || r.date < filters.startDate)) return false;
                if (filters.endDate && (!r.date || r.date > filters.endDate)) return false;
                if (filters.customer && !r.customer.toLowerCase().includes(filters.customer.toLowerCase())) return false;
                if (filters.customerContact && r.phone && r.phone !== filters.customerContact) return false;

                if (filters.collectedBy === 'Admin' && r.role !== 'Admin') return false;
                if (filters.collectedBy === 'SR' && r.role !== 'SR') return false;
                if (filters.collectedBy === 'DSR' && r.role !== 'DSR') return false;
                if (filters.collectedBy === 'SRDSR' && r.role !== 'SR' && r.role !== 'DSR') return false;

                if (filters.collectorId && r.collectorId) {
                    if (r.collectorId !== String(filters.collectorId)) return false;
                } else if (filters.collectorName && !r.collectorName.toLowerCase().includes(filters.collectorName.toLowerCase())) return false;
                if (filters.method && r.method !== filters.method) return false;
                if (filters.account && !r.account.toLowerCase().includes(filters.account.toLowerCase())) return false;
                if (filters.status && r.status !== filters.status) return false;
                return true;
            }),
        [rows, filters]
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
    const printRows = (isSelectionMode ? selectedRows : activeCount > 0 ? sortedRows : current).map((r) => ({
        ...r,
        printDate: displayFormattedDate(r.date) || '-',
    }));
    const printColKeys = PRINT_COL_KEYS.filter((k) => printCols[k]);
    const printDisabled = loading || printColKeys.length === 0;
    const sGet = r2(summaryRows.filter((r) => r.status === 'Get').reduce((s, r) => s + r.amount, 0));
    const sPay = r2(summaryRows.filter((r) => r.status === 'Pay').reduce((s, r) => s + r.amount, 0));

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
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                            <FaHandHoldingUsd size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight whitespace-nowrap">SR & DSR Due Report</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Customer due payment — কে টাকা collect / pay করেছে তার হিসাব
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
                            <WhatsAppButton page="saleSrDsrDueReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                            <PrintButton page="saleSrDsrDueReport" rows={printRows} disabled={printDisabled} columns={printColKeys} />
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
                                    options={matchOpts(customerOptions, filters.customer)}
                                    emptyText="No customer found"
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, customer: v, customerContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({ ...prev, customer: o.raw.name, customerContact: o.raw.phone || '' }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, customer: '', customerContact: '' }));
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Collected By</span>
                                <SelectBox
                                    value={filters.collectedBy}
                                    options={COLLECTED_OPTIONS}
                                    onChange={(v) => handleCollectedByChange({ target: { value: v } })}
                                    placeholder="All"
                                />
                            </div>
                            {showNameFilter && (
                                <div>
                                    <span className={labelCls}>{nameLabel}</span>
                                    <ComboBox
                                        key={filters.collectedBy}
                                        value={filters.collectorName}
                                        placeholder={`Search or select ${nameLabel.toLowerCase()}...`}
                                        options={matchOpts(nameOptions, filters.collectorName)}
                                        emptyText="No name found"
                                        onType={(v) => {
                                            setFilters((prev) => ({ ...prev, collectorName: v, collectorId: '' }));
                                            setCurrentPage(1);
                                        }}
                                        onPick={(o) => {
                                            setFilters((prev) => ({ ...prev, collectorName: o.raw.name, collectorId: o.raw.id || '' }));
                                            setCurrentPage(1);
                                        }}
                                        onClear={() => {
                                            setFilters((prev) => ({ ...prev, collectorName: '', collectorId: '' }));
                                            setCurrentPage(1);
                                        }}
                                    />
                                </div>
                            )}
                            <div>
                                <span className={labelCls}>Payment Method</span>
                                <SelectBox
                                    value={filters.method}
                                    options={methodOptions}
                                    onChange={(v) => setFilters((prev) => ({ ...prev, method: v, account: '' }))}
                                    placeholder="All"
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Payment Account</span>
                                <ComboBox
                                    value={filters.account}
                                    placeholder="Search or select account..."
                                    options={matchOpts(accountOptions, filters.account)}
                                    emptyText="No account found"
                                    onType={(v) => setFilter('account', v)}
                                    onPick={(o) => setFilter('account', o.raw)}
                                    onClear={() => setFilter('account', '')}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Status</span>
                                <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setFilter('status', v)} placeholder="All" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Due</span>
                            <span className="hidden sm:inline">SR & DSR Due</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap lg:flex-nowrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}>
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className={`${chip} bg-sky-50 text-sky-700`}>
                                <span className="sm:hidden">Get: </span>
                                <span className="hidden sm:inline">Get Amount: </span>
                                ৳{fmt(sGet)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Pay: </span>
                                <span className="hidden sm:inline">Pay Amount: </span>
                                ৳{fmt(sPay)}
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
                        <div className="text-center py-16 text-slate-400 text-sm">No records found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {current.map((r) => {
                                    const isGet = r.status === 'Get';
                                    return (
                                        <div key={r.key} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${isGet ? 'bg-sky-500' : 'bg-rose-500'}`} />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight">{r.customer}</p>
                                                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                                        <StatusPill status={r.status} />
                                                        <RolePill role={r.role} name={r.collectorName} />
                                                        <span className="text-[10px] text-slate-500 whitespace-nowrap">{displayFormattedDate(r.date) || 'N/A'}</span>
                                                    </div>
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
                                                    <p className="text-[10px] text-slate-500 leading-tight flex items-center gap-1 min-w-0">
                                                        <FiCreditCard className="w-3 h-3 text-slate-400 shrink-0" />
                                                        <span className="font-semibold text-slate-600 shrink-0">{r.method || 'N/A'}</span>
                                                        {r.account && <span className="truncate">· {r.account}</span>}
                                                    </p>
                                                </div>
                                                <div className="shrink-0 w-[100px]">
                                                    <div className={`rounded-md px-1.5 py-1 text-right ${isGet ? 'bg-sky-50' : 'bg-rose-50'}`}>
                                                        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">{isGet ? 'Get' : 'Pay'}</p>
                                                        <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${isGet ? 'text-sky-600' : 'text-rose-600'}`}>
                                                            ৳{fmt(r.amount)}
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
                                            <PrintTh label="Customer" on={printCols.customer} onToggle={() => togglePrintCol('customer')} />
                                            <PrintTh label="Address" on={printCols.address} onToggle={() => togglePrintCol('address')} />
                                            <PrintTh label="Collected By" on={printCols.collected} onToggle={() => togglePrintCol('collected')} />
                                            <PrintTh label="Payment" on={printCols.payment} onToggle={() => togglePrintCol('payment')} />
                                            <PrintTh label="Status" on={printCols.status} onToggle={() => togglePrintCol('status')} />
                                            <PrintTh label="Amount" align="text-right" on={printCols.amount} onToggle={() => togglePrintCol('amount')} />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const isGet = r.status === 'Get';
                                            return (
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
                                                    <td className="px-3 py-3 whitespace-nowrap text-[10px] md:text-xs font-medium text-slate-600">
                                                        {displayFormattedDate(r.date) || 'N/A'}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <p className="font-bold text-slate-800">{r.customer}</p>
                                                        {r.phone ? (
                                                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                                                                <FiPhone className="w-3 h-3" /> {r.phone}
                                                            </p>
                                                        ) : (
                                                            <p className="mt-0.5"><NA /></p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                                                        {r.address ? (
                                                            <AddressCell name={r.customer} address={r.address} limit={24} onView={setAddressModal} />
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <RolePill role={r.role} name={r.collectorName} />
                                                        {r.collectorPhone && (
                                                            <div className="text-[11px] text-slate-400 mt-0.5">📞 {r.collectorPhone}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-start gap-1">
                                                            <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-full text-[10px] font-bold text-slate-700">
                                                                <FiCreditCard className="w-3 h-3" /> {r.method || 'N/A'}
                                                            </span>
                                                            {r.account && <span className="text-xs font-medium text-slate-600">{r.account}</span>}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <StatusPill status={r.status} />
                                                    </td>
                                                    <td className={`px-3 py-3 text-right font-extrabold whitespace-nowrap ${isGet ? 'text-sky-600' : 'text-rose-600'}`}>
                                                        ৳{fmt(r.amount)}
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

export default SaleSrDsrDueRepo;