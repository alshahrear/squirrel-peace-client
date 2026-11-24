import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { FaFilter, FaRedo, FaSyncAlt, FaChevronDown, FaHandHoldingUsd } from 'react-icons/fa';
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

const RolePill = ({ role, name }) => (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${ROLE_BADGE[role]}`}>
        {role === 'Admin' ? 'Admin' : `${name} (${role})`}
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

const SaleSrDsrDueRepo = () => {
    const location = useLocation();

    const [payments, setPayments] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [pRes, cRes, uRes] = await Promise.all([
                fetch(`${API}/sales-due-payment`),
                fetch(`${API}/customer`),
                fetch(`${API}/user`),
            ]);
            const pData = await pRes.json().catch(() => []);
            const cData = await cRes.json().catch(() => []);
            const uData = await uRes.json().catch(() => []);
            setPayments(Array.isArray(pData) ? pData : []);
            setCustomers(Array.isArray(cData) ? cData : []);
            setUsers(Array.isArray(uData) ? uData : []);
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
        setCurrentPage(1);
    };
    const activeCount = Object.entries(filters).filter(
        ([k, v]) => v && !['customerContact', 'collectorId'].includes(k)
    ).length;

    // ---------- Rows ----------
    const rows = useMemo(() => {
        const infoOf = (name) => customers.find((c) => norm(c.businessName) === norm(name));
        return payments
            .map((p) => {
                const info = customers.find((c) => String(c._id) === String(p.customerId)) || infoOf(p.customer);
                const collector = getCollector(p);
                return {
                    key: p._id,
                    date: p.date || '',
                    time: idTimeOf(p._id),
                    customer: p.customer || '',
                    phone: p.customerContact || info?.contactNumber || '',
                    address: info?.address || '',
                    role: collector.role,
                    collectorName: collector.name,
                    collectorId: String(
                        (collector.role === 'SR' ? p.srId : collector.role === 'DSR' ? p.deliveredById : '') || ''
                    ),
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
    }, [payments, customers]);

    // ---------- Options ----------
    const roleOf = (u) => String(u.role || u.userRole || u.designation || '').toLowerCase();
    const userName = (u) => u.name || u.userName || u.fullName || '';

    const buildPeople = (userList, roleKey) => {
        const m = new Map();
        userList.forEach((u) => {
            const name = userName(u);
            if (name) m.set(`${name}|${u.phone || ''}`, { name, phone: u.phone || '', _id: u._id });
        });
        rows.filter((r) => r.role === roleKey).forEach((r) => {
            if (r.collectorName && ![...m.values()].some((p) => p.name === r.collectorName)) {
                m.set(r.collectorName, { name: r.collectorName, phone: '' });
            }
        });
        return [...m.values()];
    };

    const srNames = useMemo(
        () => buildPeople(users.filter((u) => roleOf(u) === 'sr'), 'SR'),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [users, rows]
    );
    const dsrNames = useMemo(
        () => buildPeople(users.filter((u) => roleOf(u).includes('deliver')), 'DSR'),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [users, rows]
    );

    const nameList =
        filters.collectedBy === 'SR'
            ? srNames
            : filters.collectedBy === 'DSR'
                ? dsrNames
                : filters.collectedBy === 'SRDSR'
                    ? [...srNames, ...dsrNames]
                    : [];

    const nameOptions = nameList
        .filter((p) => has(p.name, filters.collectorName) || has(p.phone, filters.collectorName))
        .map((p) => ({ key: `${p.name}|${p.phone}`, title: p.name, sub: p.phone ? `📞 ${p.phone}` : '', value: p.name, id: p._id || '' }));

    const nameLabel =
        filters.collectedBy === 'SR' ? 'SR Name' : filters.collectedBy === 'DSR' ? 'DSR Name' : 'SR / DSR Name';
    const showNameFilter = ['SR', 'DSR', 'SRDSR'].includes(filters.collectedBy);

    const customerOptions = useMemo(() => {
        const q = filters.customer;
        return customers
            .filter((c) => has(c.businessName, q) || has(c.contactNumber, q))
            .slice(0, 50)
            .map((c) => ({
                key: c._id,
                title: c.businessName,
                sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                value: c.businessName,
                phone: c.contactNumber || '',
            }));
    }, [customers, filters.customer]);
    const methodOptions = useMemo(() => uniq(rows.map((r) => r.method)), [rows]);
    const accountOptions = useMemo(() => uniq(rows.map((r) => r.account)), [rows]);

    const toOpts = (list, q) =>
        list
            .filter((o) => o.toLowerCase().includes(String(q || '').toLowerCase()))
            .map((o) => ({ key: o, title: o, value: o }));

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
                if (filters.collectedBy === 'SRDSR' && r.role === 'Admin') return false;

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

    // ---------- Summary ----------
    const sGet = useMemo(() => r2(filteredRows.filter((r) => r.status === 'Get').reduce((s, r) => s + r.amount, 0)), [filteredRows]);
    const sPay = useMemo(() => r2(filteredRows.filter((r) => r.status === 'Pay').reduce((s, r) => s + r.amount, 0)), [filteredRows]);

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
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                            <FaHandHoldingUsd size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">SR & DSR Due Report</h1>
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

                    <div className={`${showFilters ? 'grid' : 'hidden'} lg:grid grid-cols-2 lg:grid-cols-5 gap-x-2.5 gap-y-3 sm:gap-3 mt-3`}>
                        <div>
                            <span className={labelCls}>Start Date</span>
                            <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                        </div>
                        <div>
                            <span className={labelCls}>End Date</span>
                            <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                        </div>
                        <div className="col-span-2 lg:col-span-1">
                            <label className={labelCls}>Customer</label>
                            <ComboBox
                                value={filters.customer}
                                placeholder="Search customer..."
                                options={customerOptions}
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
                                emptyText="No customer found"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Collected By</label>
                            <select name="collectedBy" value={filters.collectedBy} onChange={handleCollectedByChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                <option value="Admin">Admin</option>
                                <option value="SR">SR</option>
                                <option value="DSR">DSR</option>
                                <option value="SRDSR">SR & DSR</option>
                            </select>
                        </div>
                        {showNameFilter && (
                            <div className="col-span-2 lg:col-span-1">
                                <label className={labelCls}>{nameLabel}</label>
                                <ComboBox
                                    key={filters.collectedBy}
                                    value={filters.collectorName}
                                    placeholder={`Search ${nameLabel.toLowerCase()}...`}
                                    options={nameOptions}
                                    onType={(v) => {
                                        setFilters((prev) => ({ ...prev, collectorName: v, collectorId: '' }));
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters((prev) => ({ ...prev, collectorName: o.value, collectorId: o.id || '' }));
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters((prev) => ({ ...prev, collectorName: '', collectorId: '' }));
                                        setCurrentPage(1);
                                    }}
                                    emptyText="No name found"
                                />
                            </div>
                        )}
                        <div>
                            <label className={labelCls}>Payment Method</label>
                            <select name="method" value={filters.method} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                {methodOptions.map((m) => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-span-2 lg:col-span-1">
                            <label className={labelCls}>Payment Account</label>
                            <ComboBox
                                value={filters.account}
                                placeholder="Search account..."
                                options={toOpts(accountOptions, filters.account)}
                                onType={(v) => setFilter('account', v)}
                                onPick={(o) => setFilter('account', o.value)}
                                onClear={() => setFilter('account', '')}
                                emptyText="No account found"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Status</label>
                            <select name="status" value={filters.status} onChange={handleFilterChange} className={`${inputCls} cursor-pointer`}>
                                <option value="">All</option>
                                <option value="Get">Get</option>
                                <option value="Pay">Pay</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Due</span>
                            <span className="hidden sm:inline">SR & DSR Due</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRows.length} of {rows.length}
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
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
                            <div className="md:hidden space-y-1.5">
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
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1100px] text-left text-sm">
                                    <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
                                        <tr>
                                            <th className="px-3 py-3">#</th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Address</th>
                                            <th className="px-3 py-3">Collected By</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-3 py-3">Payment</th>
                                            <th className="px-3 py-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {current.map((r, i) => {
                                            const isGet = r.status === 'Get';
                                            return (
                                                <tr key={r.key} className="hover:bg-slate-50">
                                                    <td className="px-3 py-3 text-slate-400">{start + i + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">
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
                                                    <td className="px-3 py-3 text-xs text-slate-600 min-w-[160px]">
                                                        {r.address ? (
                                                            <span className="flex items-start gap-1">
                                                                <FiMapPin className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                                                                <span>{r.address}</span>
                                                            </span>
                                                        ) : (
                                                            <NA />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <RolePill role={r.role} name={r.collectorName} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <StatusPill status={r.status} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="flex flex-col items-start gap-1">
                                                            <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-full text-[10px] font-bold text-slate-700">
                                                                <FiCreditCard className="w-3 h-3" /> {r.method || 'N/A'}
                                                            </span>
                                                            {r.account && <span className="text-xs font-medium text-slate-600">{r.account}</span>}
                                                        </div>
                                                    </td>
                                                    <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${isGet ? 'text-sky-600' : 'text-rose-600'}`}>
                                                        ৳{fmt(r.amount)}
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

export default SaleSrDsrDueRepo;