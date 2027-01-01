// OpeningInvestment.jsx
import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import InvestmentForm from './InvestmentForm';
import useDraftState from '../../../../../hooks/useDraftState';
import useCan from '../../../../../hooks/useCan';
import useUndoDelete from '../../../../../hooks/useUndoDelete';
import AdjustmentForm from './Adjustment';
import HistoryAdjustment from './HistoryAdjustment';
import {
    FiPlus,
    FiX,
    FiTrash2,
    FiEye,
    FiRotateCcw,
    FiChevronDown,
    FiChevronLeft,
    FiChevronRight,
    FiSliders,
    FiClock,
    FiPieChart,
    FiMoreVertical,
    FiHash,
    FiMapPin,
    FiCheckCircle,
    FiAlertCircle,
} from 'react-icons/fi';
import { FaFilter } from 'react-icons/fa';
import { IoWalletOutline } from 'react-icons/io5';
import { DateInput, ComboBox } from '../../Product/ProductUi';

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
    const parsed = new Date(datePart);
    return isNaN(parsed) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const inputCls =
    'w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-700 placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition';
const labelCls = 'block text-xs font-medium text-slate-600 mb-1.5';

const fmt = (n) => Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const money = (n) => `${Number(n) < 0 ? '-' : ''}৳${fmt(Math.abs(Number(n) || 0))}`;

const TYPE_TONE = {
    'Mobile Banking': 'bg-amber-50 text-amber-700',
    Bank: 'bg-indigo-50 text-indigo-700',
    Cash: 'bg-emerald-50 text-emerald-700',
};
const TYPE_BAR = {
    'Mobile Banking': 'bg-amber-500',
    Bank: 'bg-indigo-500',
    Cash: 'bg-emerald-500',
};

const TypePill = ({ type }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${TYPE_TONE[type] || 'bg-slate-100 text-slate-600'}`}
    >
        {type || 'N/A'}
    </span>
);

const PopStyle = () => (
    <style>{`@keyframes pdpop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}.pd-pop{animation:pdpop .18s ease-out}@media (prefers-reduced-motion:reduce){.pd-pop{animation:none}}`}</style>
);

const pgBtn =
    'inline-flex items-center gap-1 px-3 h-9 rounded-xl text-xs font-semibold border border-slate-300 bg-slate-50 text-slate-700 hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';

const Pager = ({ page, total, onChange }) => (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <span className="text-xs text-slate-500">
            Page <b className="text-slate-700">{page}</b> of <b className="text-slate-700">{total}</b>
        </span>
        <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => onChange(page - 1)} disabled={page === 1} className={pgBtn}>
                <FiChevronLeft size={12} /> Prev
            </button>
            <div className="hidden sm:flex items-center gap-1">
                {[...Array(total)].map((_, i) => {
                    const n = i + 1;
                    if (n === 1 || n === total || (n >= page - 1 && n <= page + 1)) {
                        return (
                            <button
                                key={n}
                                type="button"
                                onClick={() => onChange(n)}
                                className={`w-9 h-9 rounded-xl text-xs font-bold cursor-pointer ${page === n
                                    ? 'bg-brand-600 text-white'
                                    : 'bg-slate-50 text-slate-700 border border-slate-300 hover:bg-brand-50'
                                    }`}
                            >
                                {n}
                            </button>
                        );
                    }
                    if (n === page - 2 || n === page + 2) return <span key={n} className="text-slate-400 px-1">...</span>;
                    return null;
                })}
            </div>
            <button type="button" onClick={() => onChange(page + 1)} disabled={page === total} className={pgBtn}>
                Next <FiChevronRight size={12} />
            </button>
        </div>
    </div>
);

const MENU_TONES = {
    brand: 'text-slate-700 hover:bg-brand-50 hover:text-brand-700',
    rose: 'text-rose-600 hover:bg-rose-50',
};

// Row action menu: position:fixed, table scroll এ কাটা পড়ে না
const RowMenu = ({ items, compact = false }) => {
    const [pos, setPos] = useState(null);
    const btnRef = useRef(null);

    useEffect(() => {
        if (!pos) return undefined;
        const close = () => setPos(null);
        const down = (e) => {
            if (!e.target.closest('.row-menu-panel') && !btnRef.current?.contains(e.target)) setPos(null);
        };
        document.addEventListener('mousedown', down);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('mousedown', down);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [pos]);

    const toggle = () => {
        if (pos) return setPos(null);
        const r = btnRef.current.getBoundingClientRect();
        const h = items.length * 40 + 12;
        const top = r.bottom + h + 8 > window.innerHeight ? r.top - h - 4 : r.bottom + 4;
        const left = Math.max(8, Math.min(r.right - 160, window.innerWidth - 168));
        setPos({ top, left });
    };

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                onClick={toggle}
                aria-haspopup="menu"
                aria-expanded={!!pos}
                aria-label="Actions"
                className={
                    compact
                        ? 'inline-flex items-center justify-center w-6 h-6 shrink-0 bg-slate-50 border border-slate-300 text-slate-600 hover:bg-brand-50 hover:text-brand-700 rounded-lg cursor-pointer'
                        : 'inline-flex items-center gap-1.5 px-3 h-9 bg-slate-50 border border-slate-300 text-slate-700 hover:bg-brand-50 hover:text-brand-700 rounded-xl text-xs font-semibold cursor-pointer'
                }
            >
                {compact ? (
                    <FiMoreVertical size={13} />
                ) : (
                    <>
                        Actions
                        <FiChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${pos ? 'rotate-180' : ''}`} />
                    </>
                )}
            </button>
            {pos && (
                <div
                    role="menu"
                    style={{ top: pos.top, left: pos.left }}
                    className="row-menu-panel pd-pop fixed z-[9999] w-40 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5"
                >
                    {items.map((it) => (
                        <button
                            key={it.label}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setPos(null);
                                it.onClick();
                            }}
                            className={`w-full px-4 min-h-[40px] text-xs font-semibold flex items-center gap-2 cursor-pointer ${MENU_TONES[it.tone || 'brand']}`}
                        >
                            {it.icon} {it.label}
                        </button>
                    ))}
                </div>
            )}
        </>
    );
};

const ModalShell = ({ title, icon, onClose, maxW = 'sm:max-w-2xl', children }) => (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/40" onClick={onClose}>
        <div
            onClick={(e) => e.stopPropagation()}
            className={`pd-pop bg-white w-full ${maxW} rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]`}
        >
            <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 border-b border-slate-200 bg-brand-50/60">
                <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 shrink-0 rounded-xl bg-brand-600 text-white flex items-center justify-center text-base">
                        {icon}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-slate-800 truncate">{title}</h3>
                </div>
                <button
                    type="button"
                    aria-label="Close"
                    onClick={onClose}
                    className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer"
                >
                    <FiX className="w-4 h-4" />
                </button>
            </div>
            <div className="p-3 sm:p-5 overflow-y-auto">{children}</div>
        </div>
    </div>
);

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

const OpeningInvestment = () => {
    const [allInvestments, setInvestments] = useState([]);
    const { canAdd, canDelete } = useCan('account_investment');
    const { isHidden, deleteWithUndo } = useUndoDelete();
    const investments = allInvestments.filter((i) => !isHidden(i._id));
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState({ show: false, message: '', type: '' });

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
    const [selectedIds, setSelectedIds] = useState([]);

    // Multi-Field Search States
    const [searchType, setSearchType] = useState('');
    const [searchName, setSearchName] = useState('');
    const [searchNumber, setSearchNumber] = useState('');
    const [searchBranch, setSearchBranch] = useState('');
    const [searchStartDate, setSearchStartDate] = useState('');
    const [searchEndDate, setSearchEndDate] = useState('');
    const [filtersOpen, setFiltersOpen] = useState(false);

    // Form & Edit Modal States
    const [showForm, setShowForm] = useDraftState('investmentFormOpen', false);
    const [editingInvestmentId, setEditingInvestmentId] = useDraftState('investmentEditingId', null);
    const editingInvestment = investments.find((inv) => inv._id === editingInvestmentId) || null;
    const setEditingInvestment = (inv) => setEditingInvestmentId(inv ? inv._id : null);

    // Adjustment Modal State & Selected Item
    const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
    const [selectedInvestmentForAdjustment, setSelectedInvestmentForAdjustment] = useState(null);

    // History Modal State & Selected Item
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [selectedInvestmentForHistory, setSelectedInvestmentForHistory] = useState(null);

    // Breakdown Modal States
    const [showBreakdown, setShowBreakdown] = useState(false);
    const [breakdownVisible, setBreakdownVisible] = useState(false);

    // Table and Top section refs for auto scrolling
    const tableSectionRef = useRef(null);
    const topSectionRef = useRef(null);

    // Fetch Investments
    const fetchInvestments = async () => {
        try {
            const response = await fetch('http://localhost:5000/investment');
            const data = await response.json();
            setInvestments(data);
        } catch (error) {
            console.error('Error fetching investments:', error);
            showToast('Failed to load investments!', 'error');
        } finally {
            setLoading(false);
        }
    };

    // Fetch Adjustments (Remaining amount হিসাব করার জন্য)
    const [adjustments, setAdjustments] = useState([]);
    const fetchAdjustments = async () => {
        try {
            const response = await fetch('http://localhost:5000/adjustment');
            const data = await response.json();
            setAdjustments(data);
        } catch (error) {
            console.error('Error fetching adjustments:', error);
        }
    };

    // প্রতিটা investment row-এর remaining amount হিসাব করার ফাংশন
    const getRemainingAmount = (investment) => {
        const relatedAdjustments = adjustments.filter((adj) => adj.adjustmentID === investment._id);
        const totalDeposit = relatedAdjustments
            .filter((adj) => adj.mode === 'Deposit')
            .reduce((sum, adj) => sum + Number(adj.amount || 0), 0);
        const totalWithdraw = relatedAdjustments
            .filter((adj) => adj.mode === 'Withdraw')
            .reduce((sum, adj) => sum + Number(adj.amount || 0), 0);
        return Number(investment.amount || 0) + totalDeposit - totalWithdraw;
    };

    useEffect(() => {
        fetchInvestments();
        fetchAdjustments();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => {
            setToast({ show: false, message: '', type: '' });
        }, 3500);
    };

    const scrollToTable = () => {
        if (tableSectionRef.current) {
            tableSectionRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    };

    const handleToggleForm = () => {
        if (!showForm && !canAdd) {
            showToast('আপনার Add করার অনুমতি নেই!', 'error');
            return;
        }
        if (showForm) {
            setEditingInvestment(null);
            setShowForm(false);
        } else {
            setEditingInvestment(null);
            setShowForm(true);
            if (topSectionRef.current) {
                topSectionRef.current.scrollIntoView({ behavior: 'smooth' });
            }
        }
    };

    const handleClearFilters = () => {
        setSearchType('');
        setSearchName('');
        setSearchNumber('');
        setSearchBranch('');
        setCurrentPage(1);
        setSearchStartDate('');
        setSearchEndDate('');
        setSelectedIds([]);
        showToast('Filters cleared successfully!', 'success');
    };

    const handleViewNote = (note) => {
        const safe = String(note || 'No note available for this record.')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        Swal.fire({
            title: '<span style="font-size:18px;font-weight:700;color:#1e293b">Investment Note</span>',
            html: `<div style="padding:12px;color:#475569;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;max-height:240px;overflow-y:auto;text-align:left;line-height:1.6;font-size:14px;word-break:break-word">${safe}</div>`,
            confirmButtonText: 'Close',
            confirmButtonColor: '#4a58e6',
            width: 420,
            customClass: { popup: 'rounded-2xl' },
        });
    };

    const handleDelete = (id) => {
        if (!canDelete) {
            showToast('আপনার Delete করার অনুমতি নেই!', 'error');
            return;
        }
        Swal.fire({
            title: 'Are you sure?',
            text: 'This investment will be deleted!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, delete it!',
            customClass: { popup: 'rounded-2xl' },
        }).then((result) => {
            if (!result.isConfirmed) return;
            if (editingInvestmentId === id) {
                setEditingInvestmentId(null);
                setShowForm(false);
            }
            const item = allInvestments.find((i) => i._id === id);
            deleteWithUndo({
                id,
                name: item?.accountName || item?.bankName || item?.accountType || 'Investment',
                request: async () => {
                    const response = await fetch(`http://localhost:5000/investment/${id}`, { method: 'DELETE' });
                    if (!response.ok) {
                        const data = await response.json().catch(() => ({}));
                        throw { response: { data } };
                    }
                },
                errorMessage: 'Failed to delete investment!',
            });
        });
    };

    const handleAdjustClick = (item) => {
        if (!canAdd) {
            showToast('আপনার Add করার অনুমতি নেই!', 'error');
            return;
        }
        setSelectedInvestmentForAdjustment(item);
        setShowAdjustmentModal(true);
    };

    const menuItems = (item) => {
        const list = [
            { label: 'Adjustment', icon: <FiSliders className="w-3.5 h-3.5 text-pink-500" />, onClick: () => handleAdjustClick(item) },
            {
                label: 'History',
                icon: <FiClock className="w-3.5 h-3.5 text-purple-500" />,
                onClick: () => {
                    setSelectedInvestmentForHistory(item);
                    setShowHistoryModal(true);
                },
            },
        ];
        list.push({ label: 'Delete', icon: <FiTrash2 className="w-3.5 h-3.5" />, tone: 'rose', onClick: () => handleDelete(item._id) });
        return list;
    };

    const uniqueAccountTypes = [...new Set(investments.map((item) => item.accountType).filter(Boolean))];

    const filteredInvestments = [...investments].reverse().filter((item) => {
        const typeMatch = searchType === '' || item.accountType?.toLowerCase() === searchType.toLowerCase();

        const nameQuery = searchName.toLowerCase();
        const itemName = (item.accountName || item.bankName || '').toLowerCase();
        const nameMatch = itemName.includes(nameQuery);

        const numberQuery = searchNumber.toLowerCase();
        const itemNumber = (item.accountNumber || '').toLowerCase();
        const numberMatch = itemNumber.includes(numberQuery);

        const branchQuery = searchBranch.toLowerCase();
        const itemBranch = (item.accountBranch || '').toLowerCase();
        const branchMatch = itemBranch.includes(branchQuery);

        let dateMatch = true;
        if (searchStartDate || searchEndDate) {
            const itemDate = parseToLocalDate(item.date);
            if (!itemDate) {
                dateMatch = false;
            } else {
                if (searchStartDate) {
                    const s = parseToLocalDate(searchStartDate);
                    if (s && itemDate < s) dateMatch = false;
                }
                if (searchEndDate) {
                    const e = parseToLocalDate(searchEndDate);
                    if (e && itemDate > e) dateMatch = false;
                }
            }
        }

        return typeMatch && nameMatch && numberMatch && branchMatch && dateMatch;
    });

    const activeCount = [searchType, searchName, searchNumber, searchBranch, searchStartDate, searchEndDate].filter(Boolean).length;

    const nameOf = (i) => (i.accountName || i.bankName || (i.accountType === 'Cash' ? 'Cash' : '')).toString().trim();
    const uniqueOpts = (getKey, build, query) => {
        const q = (query || '').trim().toLowerCase();
        const seen = new Set();
        const list = [];
        investments.forEach((i) => {
            const k = getKey(i);
            if (!k || seen.has(k.toLowerCase())) return;
            if (q && !k.toLowerCase().includes(q)) return;
            seen.add(k.toLowerCase());
            list.push({ key: `${i._id}-${k}`, title: k, sub: build(i), value: k });
        });
        return list.slice(0, 200);
    };
    const nameOptions = uniqueOpts(nameOf, (i) => i.accountType || '', searchName);
    const numberOptions = uniqueOpts(
        (i) => (i.accountNumber || '').toString().trim(),
        (i) => nameOf(i),
        searchNumber
    );
    const branchOptions = uniqueOpts(
        (i) => (i.accountBranch || '').toString().trim(),
        (i) => nameOf(i),
        searchBranch
    );
    const typeOptions = [{ value: '', label: 'All Types' }, ...uniqueAccountTypes.map((t) => ({ value: t, label: t }))];

    // Pagination Calculations
    const totalPages = Math.ceil(filteredInvestments.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentInvestments = filteredInvestments.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => {
        if (pageNumber >= 1 && pageNumber <= totalPages) {
            setCurrentPage(pageNumber);
        }
    };

    // Selection
    const selectedRows = filteredInvestments.filter((i) => selectedIds.includes(i._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredInvestments;

    const isAllSelected = currentInvestments.length > 0 && currentInvestments.every((i) => selectedIds.includes(i._id));
    const handleSelectAll = () => {
        const ids = currentInvestments.map((i) => i._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const openBreakdown = () => {
        setShowBreakdown(true);
        setTimeout(() => setBreakdownVisible(true), 10);
    };

    const closeBreakdown = () => {
        setBreakdownVisible(false);
        setTimeout(() => setShowBreakdown(false), 250);
    };

    // Investment Breakdown Calculation
    const getInvestmentBreakdown = () => {
        const groups = {};

        summaryRows.forEach((item) => {
            const type = item.accountType?.trim() || 'Others';
            const amount = getRemainingAmount(item);

            if (!groups[type]) {
                groups[type] = { total: 0, subGroups: {} };
            }

            groups[type].total += amount;

            const normalizedType = type.toLowerCase();
            let subKey = '';

            if (normalizedType === 'mobile banking') {
                const provider = item.accountName?.trim();
                const number = item.accountNumber?.trim();
                if (provider && number) subKey = `${provider} (${number})`;
                else if (provider) subKey = provider;
                else if (number) subKey = number;
            } else if (normalizedType === 'bank') {
                const bank = item.bankName?.trim() || item.accountName?.trim();
                const number = item.accountNumber?.trim();
                if (bank && number) subKey = `${bank} (${number})`;
                else if (bank) subKey = bank;
                else if (number) subKey = number;
            } else if (normalizedType !== 'cash') {
                const fallbackName = item.bankName?.trim() || item.accountName?.trim();
                const number = item.accountNumber?.trim();
                if (fallbackName && number) subKey = `${fallbackName} (${number})`;
                else if (fallbackName) subKey = fallbackName;
                else if (number) subKey = number;
            }

            if (subKey) {
                groups[type].subGroups[subKey] = (groups[type].subGroups[subKey] || 0) + amount;
            }
        });

        return groups;
    };

    const breakdown = getInvestmentBreakdown();
    const grandTotal = summaryRows.reduce((sum, item) => sum + getRemainingAmount(item), 0);

    const noteBtn = (item, full = false) => (
        <button
            type="button"
            onClick={() => handleViewNote(item.note)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold cursor-pointer whitespace-nowrap ${full ? 'h-7 px-2.5 text-[11px]' : 'h-6 px-2 text-[10px] flex-1'
                }`}
        >
            <FiEye className="w-3 h-3" />
            Note
        </button>
    );

    return (
        <div ref={topSectionRef} className="min-h-screen p-2 sm:p-3 md:p-4 relative">
            <PopStyle />

            {/* Toast */}
            {toast.show && (
                <div
                    className={`pd-pop fixed top-4 left-3 right-3 sm:left-auto sm:right-6 sm:top-6 z-[9999] sm:max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-xl text-white text-sm font-semibold shadow-lg ${toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                >
                    {toast.type === 'success' ? <FiCheckCircle className="w-4 h-4 shrink-0" /> : <FiAlertCircle className="w-4 h-4 shrink-0" />}
                    <span className="break-words min-w-0">{toast.message}</span>
                </div>
            )}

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
                                <h3 className="text-base font-bold text-slate-800">Investment Breakdown</h3>
                                <p className="text-xs text-slate-500">Source wise total balance</p>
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
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className={`w-1.5 h-6 rounded-full ${TYPE_BAR[type] || 'bg-slate-400'}`} />
                                                <span className="font-bold text-slate-800 text-sm truncate">{type}</span>
                                            </div>
                                            <span className={`font-extrabold text-sm whitespace-nowrap ${data.total < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                {money(data.total)}
                                            </span>
                                        </div>

                                        {Object.keys(data.subGroups).length > 0 && (
                                            <div className="mt-2.5 space-y-1">
                                                {Object.entries(data.subGroups).map(([subKey, subAmount]) => (
                                                    <div key={subKey} className="flex items-center justify-between gap-3 p-2 rounded-lg bg-white border border-slate-100 text-xs">
                                                        <span className="font-semibold text-slate-700 break-words min-w-0">{subKey}</span>
                                                        <span className={`font-bold whitespace-nowrap ${subAmount < 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                                                            {money(subAmount)}
                                                        </span>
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
                            <span className={`text-base sm:text-lg font-extrabold ${grandTotal < 0 ? 'text-rose-600' : 'text-brand-700'}`}>
                                {money(grandTotal)}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            <div className="max-w-[1600px] mx-auto space-y-4 sm:space-y-6">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <IoWalletOutline size={20} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Opening Investment</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Manage all opening investments and account records</p>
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
                                <FiPlus className="w-4 h-4" /> Add New Investment
                            </>
                        )}
                    </button>
                </div>

                {/* Form */}
                {showForm && !loading && (
                    <div className="pd-pop bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
                        <InvestmentForm
                            key={editingInvestment?._id || 'new'}
                            fetchInvestments={fetchInvestments}
                            setShowForm={setShowForm}
                            editingInvestment={editingInvestment}
                            setEditingInvestment={setEditingInvestment}
                            showToast={showToast}
                            scrollToTable={scrollToTable}
                            investments={investments}
                        />
                    </div>
                )}

                {/* Filter */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setFiltersOpen((v) => !v)}
                            aria-expanded={filtersOpen}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <span className="text-xs font-medium text-brand-600">{filtersOpen ? 'Hide' : 'Show'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                            <FiRotateCcw size={13} /> Clear
                        </button>
                    </div>

                    <div className={`${filtersOpen ? 'grid' : 'hidden'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-4 pt-4 border-t border-slate-100`}>
                        <div>
                            <span className={labelCls}>Start Date</span>
                            <DateInput
                                name="startDate"
                                value={searchStartDate}
                                onChange={(e) => {
                                    setSearchStartDate(e.target.value);
                                    setCurrentPage(1);
                                }}
                                placeholder="Start date"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>End Date</span>
                            <DateInput
                                name="endDate"
                                value={searchEndDate}
                                onChange={(e) => {
                                    setSearchEndDate(e.target.value);
                                    setCurrentPage(1);
                                }}
                                placeholder="End date"
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Account Type</label>
                            <SelectBox
                                value={searchType}
                                options={typeOptions}
                                onChange={(v) => {
                                    setSearchType(v);
                                    setCurrentPage(1);
                                }}
                                placeholder="All Types"
                            />
                        </div>

                        <div>
                            <span className={labelCls}>Account Name</span>
                            <ComboBox
                                value={searchName}
                                placeholder="Search or select account..."
                                options={nameOptions}
                                emptyText="No account found"
                                onType={(v) => {
                                    setSearchName(v);
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setSearchName(o.value);
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setSearchName('');
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Account No</span>
                            <ComboBox
                                value={searchNumber}
                                placeholder="Search or select account no..."
                                options={numberOptions}
                                emptyText="No account no found"
                                onType={(v) => {
                                    setSearchNumber(v);
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setSearchNumber(o.value);
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setSearchNumber('');
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Branch</span>
                            <ComboBox
                                value={searchBranch}
                                placeholder="Search or select branch..."
                                options={branchOptions}
                                emptyText="No branch found"
                                onType={(v) => {
                                    setSearchBranch(v);
                                    setCurrentPage(1);
                                }}
                                onPick={(o) => {
                                    setSearchBranch(o.value);
                                    setCurrentPage(1);
                                }}
                                onClear={() => {
                                    setSearchBranch('');
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div ref={tableSectionRef} className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3 scroll-mt-20">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Investments</span>
                            <span className="hidden sm:inline">Investment Records</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredInvestments.length > 0 ? `${indexOfFirstItem + 1}-${Math.min(indexOfLastItem, filteredInvestments.length)}` : 0} of {filteredInvestments.length}
                            <span className="hidden sm:inline"> ({investments.length} total)</span>
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${grandTotal < 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                                    }`}
                            >
                                Total: {money(grandTotal)}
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
                    ) : filteredInvestments.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No investments found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentInvestments.map((item, index) => {
                                    const remaining = getRemainingAmount(item);
                                    return (
                                        <div key={item._id || index} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${TYPE_BAR[item.accountType] || 'bg-slate-400'}`} />
                                            <div className="flex items-start gap-1.5">
                                                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[12.5px] text-slate-800 truncate leading-tight min-w-0">
                                                            {item.accountName || item.bankName || 'Cash'}
                                                        </p>
                                                        <span className="shrink-0">
                                                            <TypePill type={item.accountType} />
                                                        </span>
                                                    </div>
                                                    <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                        <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                        {item.date || 'N/A'}
                                                    </p>
                                                    {(item.accountNumber || item.accountBranch) && (
                                                        <p className="text-[10px] text-slate-500 leading-tight truncate">
                                                            {item.accountNumber && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold">A/C: </span>
                                                                    {item.accountNumber}
                                                                </>
                                                            )}
                                                            {item.accountBranch && (
                                                                <>
                                                                    <span className="uppercase text-slate-400 font-bold ml-2">Br: </span>
                                                                    {item.accountBranch}
                                                                </>
                                                            )}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="shrink-0 w-[108px] flex flex-col items-end gap-1">
                                                    <RowMenu compact items={menuItems(item)} />
                                                    <div className={`w-full rounded-md px-1.5 py-1 text-right ${remaining < 0 ? 'bg-rose-50' : 'bg-emerald-50'}`}>
                                                        <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight ${remaining < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                            {money(remaining)}
                                                        </p>
                                                    </div>
                                                    <div className="flex w-full">{noteBtn(item)}</div>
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
                                            <th className="px-3 py-3">Account Type</th>
                                            <th className="px-3 py-3">Account Name</th>
                                            <th className="px-3 py-3">Account No / Branch</th>
                                            <th className="px-3 py-3 text-right">Balance</th>
                                            <th className="px-3 py-3 text-center">Note</th>
                                            <th className="px-3 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {currentInvestments.map((item, index) => {
                                            const remaining = getRemainingAmount(item);
                                            return (
                                                <tr key={item._id || index} className={selectedIds.includes(item._id) ? 'bg-brand-50/50' : 'hover:bg-slate-50'}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.includes(item._id)}
                                                            onChange={() => handleSelectRow(item._id)}
                                                            aria-label="Select"
                                                            className="w-4 h-4 accent-brand-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-400 hidden md:table-cell">{indexOfFirstItem + index + 1}</td>
                                                    <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{item.date}</td>
                                                    <td className="px-3 py-3">
                                                        <TypePill type={item.accountType} />
                                                    </td>
                                                    <td className="px-3 py-3 font-bold text-slate-800 whitespace-nowrap">{item.accountName || item.bankName || 'Cash'}</td>
                                                    <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">
                                                        {item.accountNumber ? (
                                                            <div className="space-y-0.5">
                                                                <p className="flex items-center gap-1">
                                                                    <FiHash className="w-3 h-3" /> {item.accountNumber}
                                                                </p>
                                                                {item.accountBranch && (
                                                                    <p className="flex items-center gap-1">
                                                                        <FiMapPin className="w-3 h-3" /> {item.accountBranch}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span>—</span>
                                                        )}
                                                    </td>
                                                    <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${remaining < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                        {money(remaining)}
                                                    </td>
                                                    <td className="px-3 py-3 text-center">{noteBtn(item, true)}</td>
                                                    <td className="px-3 py-3 text-center">
                                                        <RowMenu items={menuItems(item)} />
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

            {/* Adjustment Modal */}
            {showAdjustmentModal && (
                <ModalShell
                    title={`Adjustment for ${selectedInvestmentForAdjustment?.accountName || selectedInvestmentForAdjustment?.bankName || 'Account'}`}
                    icon={<IoWalletOutline />}
                    onClose={() => setShowAdjustmentModal(false)}
                    maxW="sm:max-w-2xl"
                >
                    <AdjustmentForm
                        onClose={() => {
                            setShowAdjustmentModal(false);
                            fetchAdjustments();
                        }}
                        showToast={showToast}
                        selectedInvestment={selectedInvestmentForAdjustment}
                        availableAmount={selectedInvestmentForAdjustment ? getRemainingAmount(selectedInvestmentForAdjustment) : 0}
                    />
                </ModalShell>
            )}

            {/* History Modal */}
            {showHistoryModal && (
                <ModalShell
                    title={`History for ${selectedInvestmentForHistory?.accountName || selectedInvestmentForHistory?.bankName || 'Account'}`}
                    icon={<FiClock />}
                    onClose={() => setShowHistoryModal(false)}
                    maxW="sm:max-w-6xl"
                >
                    <HistoryAdjustment
                        onClose={() => setShowHistoryModal(false)}
                        showToast={showToast}
                        selectedInvestment={selectedInvestmentForHistory}
                        refreshInvestments={fetchAdjustments}
                    />
                </ModalShell>
            )}
        </div>
    );
};

export default OpeningInvestment;