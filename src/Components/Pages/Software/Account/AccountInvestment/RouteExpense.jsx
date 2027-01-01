// RouteExpense.jsx
import React, { useState, useEffect, useRef } from 'react';
import useDraftState from '../../../../../hooks/useDraftState';
import useCan from '../../../../../hooks/useCan';
import useUndoDelete from '../../../../../hooks/useUndoDelete';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import RouteExpenseForm from './RouteExpenseForm';
import {
    FiEye,
    FiPieChart,
    FiX,
    FiPlus,
    FiEdit3,
    FiTrash2,
    FiRotateCcw,
    FiChevronDown,
    FiNavigation,
} from 'react-icons/fi';
import { FaFilter } from 'react-icons/fa';
import { inputCls, labelCls, DateInput, Pager, RowMenu, PopStyle, ComboBox } from '../../Product/ProductUi';

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    invoice: '',
    routeExpenseType: '',
    dailyStatementCollection: '',
    deliveredBy: '',
    deliveredById: '',
    routeName: '',
    category: '',
    accountType: '',
};

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

const parseToLocalDate = (dateStr) => {
    if (!dateStr) return null;
    const datePart = String(dateStr).split(',')[0].trim();
    if (datePart.includes('/')) {
        const [d, m, y] = datePart.split('/');
        if (!d || !m || !y) return null;
        return new Date(Number(y), Number(m) - 1, Number(d));
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(datePart)) {
        const [y, m, d] = datePart.split('-');
        return new Date(Number(y), Number(m) - 1, Number(d));
    }
    const parts = datePart.split(/\s+/);
    if (parts.length === 3 && MONTHS[parts[1].slice(0, 3).toLowerCase()] !== undefined) {
        return new Date(Number(parts[2]), MONTHS[parts[1].slice(0, 3).toLowerCase()], Number(parts[0]));
    }
    const parsed = new Date(datePart);
    return isNaN(parsed) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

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

const ExpenseTypePill = ({ type }) => {
    const outside = (type || 'Inside') === 'Outside';
    return (
        <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${outside ? 'bg-orange-50 text-orange-700' : 'bg-teal-50 text-teal-700'
                }`}
        >
            <span className={`w-1.5 h-1.5 rounded-full ${outside ? 'bg-orange-500' : 'bg-teal-500'}`} />
            {type || 'Inside'}
        </span>
    );
};

const DscPill = ({ value }) => {
    if (!value) return <span className="text-slate-400 text-xs">N/A</span>;
    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${value === 'Yes' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
        >
            {value}
        </span>
    );
};

const accountTitle = (i) =>
    i.accountType === 'Mobile Banking' ? i.accountName : i.accountType === 'Bank' ? i.bankName : '';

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
                <FiChevronDown size={12} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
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

const EXPENSE_TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Inside', label: 'Inside' },
    { value: 'Outside', label: 'Outside' },
];
const DSC_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Yes', label: 'Yes' },
    { value: 'No', label: 'No' },
];
const ACCOUNT_TYPE_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'Cash', label: 'Cash' },
    { value: 'Mobile Banking', label: 'Mobile Banking' },
    { value: 'Bank', label: 'Bank' },
];

const RouteExpense = () => {
    const [allRouteExpenses, setRouteExpenses] = useState([]);
    const { canAdd, canEdit, canDelete } = useCan('account_route_expense');
    const { isHidden, deleteWithUndo } = useUndoDelete();
    const routeExpenses = allRouteExpenses.filter((r) => !isHidden(r._id));
    const [loading, setLoading] = useState(true);

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
    const [selectedIds, setSelectedIds] = useState([]);

    // Filters, Form & Edit States
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [showForm, setShowForm] = useDraftState('routeExpenseFormOpen', false);
    const [editingRouteExpenseId, setEditingRouteExpenseId] = useDraftState('routeExpenseEditingId', null);
    const editingRouteExpense = routeExpenses.find((r) => r._id === editingRouteExpenseId) || null;
    const setEditingRouteExpense = (r) => setEditingRouteExpenseId(r ? r._id : null);

    // Filter dropdown source data
    const [deliveryMen, setDeliveryMen] = useState([]);
    const [routes, setRoutes] = useState([]);

    // Breakdown Modal States
    const [showBreakdown, setShowBreakdown] = useState(false);
    const [breakdownVisible, setBreakdownVisible] = useState(false);

    // Refs for auto scrolling
    const tableSectionRef = useRef(null);
    const formSectionRef = useRef(null);

    // Toast: Main.jsx এর Toaster
    const showToast = (message, type = 'success') => {
        if (type === 'error') toast.error(message);
        else toast.success(message);
    };

    // Fetch Route Expenses
    const fetchRouteExpenses = async () => {
        try {
            const response = await fetch('http://localhost:5000/routeExpense');
            const data = await response.json();
            setRouteExpenses(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching route expenses:', error);
            showToast('Failed to load route expenses!', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchDeliveryMen = async () => {
        try {
            const res = await fetch('http://localhost:5000/user');
            const data = await res.json();
            setDeliveryMen(data.filter((user) => user.role === 'Delivery Man' && user.isActive === true));
        } catch (error) {
            console.error('Error fetching delivery men:', error);
        }
    };

    const fetchRoutes = async () => {
        try {
            const res = await fetch('http://localhost:5000/route');
            const data = await res.json();
            setRoutes(data.filter((route) => route.isActive === true));
        } catch (error) {
            console.error('Error fetching routes:', error);
        }
    };

    useEffect(() => {
        fetchRouteExpenses();
        fetchDeliveryMen();
        fetchRoutes();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // View Note Handler
    const handleViewNote = (note) => {
        const safe = String(note || 'No note available for this record.')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        Swal.fire({
            title: '<span style="font-size:18px;font-weight:700;color:#1e293b">Route Expense Note</span>',
            html: `<div style="padding:12px;color:#475569;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;max-height:240px;overflow-y:auto;text-align:left;line-height:1.6;font-size:14px;word-break:break-word">${safe}</div>`,
            confirmButtonText: 'Close',
            confirmButtonColor: '#4a58e6',
            width: 420,
            customClass: { popup: 'rounded-2xl' },
        });
    };

    // Delete Handler
    const handleDelete = (id) => {
        if (!canDelete) {
            showToast('আপনার Delete করার অনুমতি নেই!', 'error');
            return;
        }
        Swal.fire({
            title: 'Are you sure?',
            text: 'This route expense will be deleted!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, delete it!',
            customClass: { popup: 'rounded-2xl' },
        }).then((result) => {
            if (!result.isConfirmed) return;
            if (editingRouteExpenseId === id) {
                setEditingRouteExpenseId(null);
                setShowForm(false);
            }
            const item = allRouteExpenses.find((r) => r._id === id);
            deleteWithUndo({
                id,
                name: item?.routeExpenseCategory || 'Route Expense',
                request: async () => {
                    const response = await fetch(`http://localhost:5000/routeExpense/${id}`, { method: 'DELETE' });
                    if (!response.ok) {
                        const data = await response.json().catch(() => ({}));
                        throw { response: { data } };
                    }
                },
                errorMessage: 'Failed to delete route expense!',
            });
        });
    };

    const handleEditClick = (routeExpense) => {
        if (!canEdit) {
            showToast('আপনার Edit করার অনুমতি নেই!', 'error');
            return;
        }
        setEditingRouteExpense(routeExpense);
        setShowForm(true);
        setTimeout(() => {
            formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    };

    const handleToggleForm = () => {
        if (!showForm && !canAdd) {
            showToast('আপনার Add করার অনুমতি নেই!', 'error');
            return;
        }
        setEditingRouteExpense(null);
        setShowForm(!showForm);
    };

    const menuItems = (routeExpense) => [
        { label: 'Edit', icon: <FiEdit3 className="w-3.5 h-3.5 text-brand-600" />, onClick: () => handleEditClick(routeExpense) },
        { label: 'Delete', icon: <FiTrash2 className="w-3.5 h-3.5" />, tone: 'rose', onClick: () => handleDelete(routeExpense._id) },
    ];

    // Filter handlers
    const handleFilterChange = (e) => {
        setFilters((f) => ({ ...f, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };

    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setSelectedIds([]);
        setCurrentPage(1);
    };

    const activeFilterCount = Object.entries(filters).filter(([k, v]) => k !== 'deliveredById' && v).length;

    const setF = (patch) => {
        setFilters((f) => ({ ...f, ...patch }));
        setCurrentPage(1);
    };

    const setFilter = (name, value) => setF({ [name]: value });

    const uniqueOpts = (getKey, getSub, query) => {
        const q = (query || '').trim().toLowerCase();
        const seen = new Set();
        const list = [];
        routeExpenses.forEach((i) => {
            const k = (getKey(i) || '').toString().trim();
            if (!k || seen.has(k.toLowerCase())) return;
            if (q && !k.toLowerCase().includes(q)) return;
            seen.add(k.toLowerCase());
            list.push({ key: `${i._id}-${k}`, title: k, sub: getSub(i), value: k });
        });
        return list.slice(0, 200);
    };
    const invoiceOptions = uniqueOpts((i) => i.invoiceNumber, (i) => i.routeExpenseCategory || '', filters.invoice);
    const categoryOptions = uniqueOpts((i) => i.routeExpenseCategory, (i) => i.routeExpenseType || 'Inside', filters.category);

    const deliveryOptions = deliveryMen
        .filter((u) => (u.name || '').toLowerCase().includes(filters.deliveredBy.toLowerCase()))
        .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', raw: u }));

    const routeOptions = routes
        .filter((r) => (r.name || '').toLowerCase().includes(filters.routeName.toLowerCase()))
        .map((r) => ({ key: r._id, title: r.name, sub: '', raw: r }));

    // Filtered Route Expenses
    const filteredRouteExpenses = [...routeExpenses].reverse().filter((r) => {
        if (filters.startDate || filters.endDate) {
            const expDate = parseToLocalDate(r.date);
            if (!expDate) return false;
            if (filters.startDate) {
                const s = parseToLocalDate(filters.startDate);
                if (s && expDate < s) return false;
            }
            if (filters.endDate) {
                const e = parseToLocalDate(filters.endDate);
                if (e && expDate > e) return false;
            }
        }
        if (filters.invoice && !(r.invoiceNumber || '').toLowerCase().includes(filters.invoice.toLowerCase())) return false;
        if (filters.routeExpenseType && (r.routeExpenseType || 'Inside') !== filters.routeExpenseType) return false;
        if (filters.dailyStatementCollection && (r.dailyStatementCollection || '') !== filters.dailyStatementCollection) return false;
        if (filters.accountType && (r.accountType || '') !== filters.accountType) return false;
        if (filters.deliveredById) {
            if (String(r.deliveredById || '') !== String(filters.deliveredById)) return false;
        } else if (filters.deliveredBy && !(r.deliveredBy || '').toLowerCase().includes(filters.deliveredBy.toLowerCase())) return false;
        if (filters.routeName && !(r.routeName || '').toLowerCase().includes(filters.routeName.toLowerCase())) return false;
        if (filters.category && !(r.routeExpenseCategory || '').toLowerCase().includes(filters.category.toLowerCase())) return false;
        return true;
    });

    // Pagination Calculations
    const totalPages = Math.ceil(filteredRouteExpenses.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentRouteExpenses = filteredRouteExpenses.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => {
        if (pageNumber >= 1 && pageNumber <= totalPages) {
            setCurrentPage(pageNumber);
        }
    };

    // Selection
    const selectedRows = filteredRouteExpenses.filter((r) => selectedIds.includes(r._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredRouteExpenses;

    const isAllSelected = currentRouteExpenses.length > 0 && currentRouteExpenses.every((r) => selectedIds.includes(r._id));
    const handleSelectAll = () => {
        const ids = currentRouteExpenses.map((r) => r._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const hasAccountDetails = (r) => Boolean(r.bankName || r.accountNumber || r.accountBranch || r.accountName);

    // Breakdown modal
    const openBreakdown = () => {
        setShowBreakdown(true);
        setTimeout(() => setBreakdownVisible(true), 10);
    };

    const closeBreakdown = () => {
        setBreakdownVisible(false);
        setTimeout(() => setShowBreakdown(false), 250);
    };

    const getExpenseBreakdown = () => {
        const groups = {};

        summaryRows.forEach((r) => {
            const type = r.accountType?.trim() || 'Others';
            const amount = Number(r.amount) || 0;

            if (!groups[type]) {
                groups[type] = { total: 0, subGroups: {} };
            }

            groups[type].total += amount;

            const normalizedType = type.toLowerCase();
            let subKey = '';
            const number = r.accountNumber?.trim();

            if (normalizedType === 'mobile banking') {
                const provider = r.accountName?.trim();
                subKey = provider && number ? `${provider} (${number})` : provider || number || '';
            } else if (normalizedType === 'bank') {
                const bank = r.bankName?.trim();
                subKey = bank && number ? `${bank} (${number})` : bank || number || '';
            } else if (normalizedType !== 'cash') {
                const fallbackName = r.bankName?.trim() || r.accountName?.trim();
                subKey = fallbackName && number ? `${fallbackName} (${number})` : fallbackName || number || '';
            }

            if (subKey) {
                groups[type].subGroups[subKey] = (groups[type].subGroups[subKey] || 0) + amount;
            }
        });

        return groups;
    };

    const breakdown = getExpenseBreakdown();
    const grandTotal = summaryRows.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    const noteBtn = (routeExpense, full = false) => (
        <button
            type="button"
            onClick={() => handleViewNote(routeExpense.note)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold cursor-pointer whitespace-nowrap ${full ? 'h-7 px-2.5 text-[11px]' : 'h-6 px-2 text-[10px] flex-1'
                }`}
        >
            <FiEye className="w-3 h-3" />
            Note
        </button>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4 relative">
            <PopStyle />

            {/* Breakdown Modal */}
            {showBreakdown && (
                <div
                    className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 transition-all duration-300 ${breakdownVisible ? 'bg-black/40 opacity-100' : 'bg-black/0 opacity-0'
                        }`}
                    onClick={closeBreakdown}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`bg-white w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh] transform transition-all duration-300 ${breakdownVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                            }`}
                    >
                        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-slate-200 bg-brand-50/60">
                            <div className="min-w-0">
                                <h3 className="text-base font-bold text-slate-800">Route Expense Breakdown</h3>
                                <p className="text-xs text-slate-500">Source wise total expense</p>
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
                            {Object.keys(breakdown).length === 0 ? (
                                <div className="text-center py-10 text-slate-400 text-sm">No data to show!</div>
                            ) : (
                                Object.entries(breakdown).map(([type, data]) => (
                                    <div key={type} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <TypePill type={type} />
                                            <span className="font-extrabold text-sm text-rose-600 whitespace-nowrap">৳{fmt(data.total)}</span>
                                        </div>

                                        {Object.keys(data.subGroups).length > 0 && (
                                            <div className="mt-2.5 space-y-1">
                                                {Object.entries(data.subGroups).map(([subKey, subAmount]) => (
                                                    <div key={subKey} className="flex items-center justify-between gap-3 p-2 rounded-lg bg-white border border-slate-100 text-xs">
                                                        <span className="font-semibold text-slate-700 break-words min-w-0">{subKey}</span>
                                                        <span className="font-bold text-slate-700 whitespace-nowrap">৳{fmt(subAmount)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="px-4 sm:px-5 py-3 bg-brand-50/60 border-t border-slate-200 flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-700">Grand Total</span>
                            <span className="text-base sm:text-lg font-extrabold text-rose-700">৳{fmt(grandTotal)}</span>
                        </div>
                    </div>
                </div>
            )}

            <div className="max-w-[1600px] mx-auto space-y-4 sm:space-y-6">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <FiNavigation size={20} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Route Expense Management</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Manage and track all route expense records</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleToggleForm}
                        className={`inline-flex items-center justify-center gap-2 px-5 min-h-[44px] w-full sm:w-auto whitespace-nowrap text-sm font-semibold rounded-xl cursor-pointer text-white ${showForm ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-600 hover:bg-brand-700'
                            }`}
                    >
                        {showForm ? (
                            <>
                                <FiX className="w-4 h-4" /> Close Form
                            </>
                        ) : (
                            <>
                                <FiPlus className="w-4 h-4" /> Add New Route Expense
                            </>
                        )}
                    </button>
                </div>

                {/* Form */}
                {showForm && !loading && (
                    <div ref={formSectionRef} className="pd-pop bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 scroll-mt-20">
                        <RouteExpenseForm
                            key={editingRouteExpense?._id || 'new'}
                            fetchRouteExpenses={fetchRouteExpenses}
                            setShowForm={setShowForm}
                            editingRouteExpense={editingRouteExpense}
                            setEditingRouteExpense={setEditingRouteExpense}
                            showToast={showToast}
                            scrollToTable={() => {
                                setTimeout(() => {
                                    tableSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                                }, 100);
                            }}
                        />
                    </div>
                )}

                {/* Filters */}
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
                            {activeFilterCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeFilterCount}</span>
                            )}
                            <span className="text-xs font-medium text-brand-600">{showFilters ? 'Hide' : 'Show'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                            <FiRotateCcw size={13} /> Clear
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
                            <span className={labelCls}>Invoice</span>
                            <ComboBox
                                value={filters.invoice}
                                placeholder="Search or select invoice..."
                                options={invoiceOptions}
                                emptyText="No invoice found"
                                onType={(v) => setFilter('invoice', v)}
                                onPick={(o) => setFilter('invoice', o.value)}
                                onClear={() => setFilter('invoice', '')}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Expense Type</span>
                            <SelectBox
                                value={filters.routeExpenseType}
                                options={EXPENSE_TYPE_OPTIONS}
                                onChange={(v) => setFilter('routeExpenseType', v)}
                                placeholder="All"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Daily Statement</span>
                            <SelectBox
                                value={filters.dailyStatementCollection}
                                options={DSC_OPTIONS}
                                onChange={(v) => setFilter('dailyStatementCollection', v)}
                                placeholder="All"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Delivered By</span>
                            <ComboBox
                                value={filters.deliveredBy}
                                placeholder="Search or select delivery man..."
                                options={deliveryOptions}
                                emptyText="No delivery man found"
                                onType={(v) => setF({ deliveredBy: v, deliveredById: '' })}
                                onPick={(o) => setF({ deliveredBy: o.raw.name, deliveredById: o.raw._id })}
                                onClear={() => setF({ deliveredBy: '', deliveredById: '' })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Route Name</span>
                            <ComboBox
                                value={filters.routeName}
                                placeholder="Search or select route..."
                                options={routeOptions}
                                emptyText="No route found"
                                onType={(v) => setF({ routeName: v })}
                                onPick={(o) => setF({ routeName: o.raw.name })}
                                onClear={() => setF({ routeName: '' })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Category</span>
                            <ComboBox
                                value={filters.category}
                                placeholder="Search or select category..."
                                options={categoryOptions}
                                emptyText="No category found"
                                onType={(v) => setFilter('category', v)}
                                onPick={(o) => setFilter('category', o.value)}
                                onClear={() => setFilter('category', '')}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Account Type</span>
                            <SelectBox
                                value={filters.accountType}
                                options={ACCOUNT_TYPE_OPTIONS}
                                onChange={(v) => setFilter('accountType', v)}
                                placeholder="All"
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div ref={tableSectionRef} className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3 scroll-mt-20">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Route Expenses</span>
                            <span className="hidden sm:inline">Route Expense Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredRouteExpenses.length > 0 ? `${indexOfFirstItem + 1}-${Math.min(indexOfLastItem, filteredRouteExpenses.length)}` : 0} of {filteredRouteExpenses.length}
                            <span className="hidden sm:inline"> ({routeExpenses.length} total)</span>
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-rose-50 text-rose-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                Total: ৳{fmt(grandTotal)}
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
                        <div className="space-y-3" aria-busy="true">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : filteredRouteExpenses.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No route expense records found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentRouteExpenses.map((r, index) => {
                                    const title = accountTitle(r);
                                    return (
                                        <div
                                            key={r._id || index}
                                            className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm"
                                        >
                                            <span
                                                className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${(r.routeExpenseType || 'Inside') === 'Outside' ? 'bg-orange-500' : 'bg-rose-500'
                                                    }`}
                                            />
                                            <div className="flex items-start gap-1.5">
                                                {/* Left */}
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">
                                                            {r.routeExpenseCategory || 'N/A'}
                                                        </p>
                                                        <span className="shrink-0">
                                                            <ExpenseTypePill type={r.routeExpenseType} />
                                                        </span>
                                                        <span className="shrink-0 inline-flex items-center gap-1">
                                                            <span className="uppercase text-slate-400 font-bold text-[10px]">DSC:</span>
                                                            <DscPill value={r.dailyStatementCollection} />
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                        <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                            <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                            {r.date || 'N/A'}
                                                        </p>
                                                        {r.invoiceNumber && (
                                                            <span className="bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[9.5px] font-bold leading-tight">
                                                                #{r.invoiceNumber}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-x-2.5 gap-y-0.5 flex-wrap min-w-0">
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate max-w-full">
                                                            <span className="uppercase text-slate-400 font-bold">Route: </span>
                                                            {r.routeName || 'N/A'}
                                                        </p>
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate max-w-full">
                                                            <span className="uppercase text-slate-400 font-bold">By: </span>{r.deliveredByPhone && <span className="text-slate-400">📞{r.deliveredByPhone} · </span>}
                                                            {r.deliveredBy || 'N/A'}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                        <TypePill type={r.accountType} />
                                                        {title && <span className="text-[10px] font-semibold text-slate-600 truncate">{title}</span>}
                                                    </div>
                                                    {(r.accountNumber || r.accountBranch) && (
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                            {r.accountNumber && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold">A/C: </span>
                                                                    {r.accountNumber}
                                                                </>
                                                            )}
                                                            {r.accountBranch && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold ml-2">Br: </span>
                                                                    {r.accountBranch}
                                                                </>
                                                            )}
                                                        </p>
                                                    )}
                                                </div>

                                                {/* Right */}
                                                <div className="shrink-0 w-[108px] flex flex-col items-end gap-1">
                                                    <RowMenu compact items={menuItems(r)} />
                                                    <div className="w-full rounded-md bg-rose-50 px-1.5 py-1 text-right">
                                                        <p className="text-[12px] font-extrabold text-rose-600 whitespace-nowrap leading-tight">
                                                            ৳{fmt(r.amount)}
                                                        </p>
                                                    </div>
                                                    <div className="flex w-full">{noteBtn(r)}</div>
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
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Type</th>
                                            <th className="px-3 py-3">Daily Stmt</th>
                                            <th className="px-3 py-3">Delivered By</th>
                                            <th className="px-3 py-3">Route</th>
                                            <th className="px-3 py-3">Category</th>
                                            <th className="px-3 py-3">Account</th>
                                            <th className="px-3 py-3">Details</th>
                                            <th className="px-3 py-3 text-right">Amount</th>
                                            <th className="px-3 py-3 text-center">Note</th>
                                            <th className="px-3 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {currentRouteExpenses.map((r, index) => {
                                            const title = accountTitle(r);
                                            return (
                                                <tr key={r._id || index} className={selectedIds.includes(r._id) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(r._id)}
                                                            onChange={() => handleSelectRow(r._id)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{indexOfFirstItem + index + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{r.date || 'N/A'}</td>
                                                    <td className="px-3 py-3 font-mono text-[11px] font-semibold text-brand-700 whitespace-nowrap">
                                                        {r.invoiceNumber || 'N/A'}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <ExpenseTypePill type={r.routeExpenseType} />
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <DscPill value={r.dailyStatementCollection} />
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <div className="text-xs font-semibold text-sky-700">{r.deliveredBy || 'N/A'}</div>
                                                        {r.deliveredByPhone && <div className="text-[11px] text-slate-400 mt-0.5">📞 {r.deliveredByPhone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">{r.routeName || 'N/A'}</td>
                                                    <td className="px-3 py-3 font-bold text-slate-800 whitespace-nowrap">{r.routeExpenseCategory || 'N/A'}</td>
                                                    <td className="px-3 py-3">
                                                        <div className="flex flex-col items-start gap-1">
                                                            {title && <span className="font-semibold text-slate-700 text-xs whitespace-nowrap">{title}</span>}
                                                            <TypePill type={r.accountType} />
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">
                                                        {hasAccountDetails(r) ? (
                                                            <div className="space-y-0.5">
                                                                {r.accountNumber && (
                                                                    <p><b className="text-slate-700">A/C:</b> {r.accountNumber}</p>
                                                                )}
                                                                {r.accountBranch && (
                                                                    <p><b className="text-slate-700">Branch:</b> {r.accountBranch}</p>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span>Cash</span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-bold text-rose-600 whitespace-nowrap">৳{fmt(r.amount)}</td>
                                                    <td className="px-3 py-3 text-center">{noteBtn(r, true)}</td>
                                                    <td className="px-3 py-3 text-center">
                                                        <div className="inline-block [&_button]:!h-7 [&_button]:!min-h-0 [&_button]:!px-2.5 [&_button]:!py-0 [&_button]:!text-[11px] [&_button]:!gap-1 [&_svg]:!w-3 [&_svg]:!h-3">
                                                            <RowMenu items={menuItems(r)} />
                                                        </div>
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

export default RouteExpense;