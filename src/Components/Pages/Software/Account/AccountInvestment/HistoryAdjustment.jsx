// HistoryAdjustment.jsx
import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import {
    FiEye,
    FiRotateCcw,
    FiCalendar,
    FiTrash2,
    FiEdit3,
    FiX,
    FiChevronLeft,
    FiChevronRight,
    FiArrowDownLeft,
    FiArrowUpRight,
    FiCheckCircle,
    FiAlertCircle,
    FiMoreVertical,
    FiChevronDown,
} from 'react-icons/fi';
import AdjustmentForm from './Adjustment';
import useCan from '../../../../../hooks/useCan';

const inputCls =
    'w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-700 placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition';
const labelCls = 'block text-xs font-medium text-slate-600 mb-1.5';

const fmt = (n) => Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
const money = (n) => `${Number(n) < 0 ? '-' : ''}৳${fmt(Math.abs(Number(n) || 0))}`;

const PopStyle = () => (
    <style>{`@keyframes pdpop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}.pd-pop{animation:pdpop .18s ease-out}@media (prefers-reduced-motion:reduce){.pd-pop{animation:none}}`}</style>
);

const ModePill = ({ mode }) => (
    <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${mode === 'Deposit' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
    >
        {mode}
    </span>
);

const pgBtn =
    'inline-flex items-center gap-1 px-3 h-9 rounded-xl text-xs font-semibold border border-slate-300 bg-slate-50 text-slate-700 hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';

const MENU_TONES = {
    brand: 'text-slate-700 hover:bg-brand-50 hover:text-brand-700',
    rose: 'text-rose-600 hover:bg-rose-50',
};

// Row action menu: position:fixed, table/modal scroll এ কাটা পড়ে না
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
                        ? 'inline-flex items-center justify-center w-7 h-7 shrink-0 bg-slate-50 border border-slate-300 text-slate-600 hover:bg-brand-50 hover:text-brand-700 rounded-lg cursor-pointer'
                        : 'inline-flex items-center gap-1.5 px-3 h-8 bg-slate-50 border border-slate-300 text-slate-700 hover:bg-brand-50 hover:text-brand-700 rounded-xl text-xs font-semibold cursor-pointer'
                }
            >
                {compact ? (
                    <FiMoreVertical size={13} />
                ) : (
                    <>
                        Select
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

const formatPicked = (raw) => {
    const [year, month, day] = raw.split('-');
    return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

const HistoryAdjustment = ({ selectedInvestment, refreshInvestments }) => {
    const [historyData, setHistoryData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState({ show: false, message: '', type: '' });

    // Search & Filter States
    const [searchMode, setSearchMode] = useState('');
    const [startDateRaw, setStartDateRaw] = useState('');
    const [endDateRaw, setEndDateRaw] = useState('');
    const [startDateDisplay, setStartDateDisplay] = useState('');
    const [endDateDisplay, setEndDateDisplay] = useState('');

    // Edit Modal States
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingAdjustment, setEditingAdjustment] = useState(null);

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    const [selectedIds, setSelectedIds] = useState([]);

    const { canEdit, canDelete } = useCan('account_investment');

    const startDateInputRef = useRef(null);
    const endDateInputRef = useRef(null);

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => {
            setToast({ show: false, message: '', type: '' });
        }, 3500);
    };

    const fetchAdjustmentHistory = async () => {
        try {
            const response = await fetch('http://localhost:5000/adjustment');
            const data = await response.json();

            // শুধুমাত্র selectedInvestment এর _id এর সাথে match করা adjustmentID এর ডেটা রাখা হচ্ছে
            const filtered = selectedInvestment
                ? data.filter((item) => item.adjustmentID === selectedInvestment._id)
                : data;

            setHistoryData(filtered);
        } catch (error) {
            console.error('Error fetching adjustment history:', error);
            showToast('Failed to load adjustment history!', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAdjustmentHistory();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedInvestment]);

    const openPicker = (ref) => {
        try {
            ref.current?.showPicker?.();
        } catch (e) {
            /* পুরনো browser এ native click ই কাজ করে */
        }
    };

    // ফিল্টার রিসেট করার ফাংশন
    const handleClearFilters = () => {
        setSearchMode('');
        setStartDateRaw('');
        setEndDateRaw('');
        setStartDateDisplay('');
        setEndDateDisplay('');
        setSelectedIds([]);
        showToast('Filters cleared successfully!', 'success');
    };

    // Helper: '31 Aug 2026' ফরম্যাটের স্ট্রিং থেকে JavaScript Date অবজেক্ট তৈরি করা
    const parseCustomDate = (dateStr) => {
        if (!dateStr) return null;
        const parsed = new Date(dateStr);
        if (!isNaN(parsed)) return parsed;

        const parts = dateStr.split(' ');
        if (parts.length === 3) {
            const months = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
            const day = parseInt(parts[0], 10);
            const month = months[parts[1]];
            const year = parseInt(parts[2], 10);
            if (!isNaN(day) && month !== undefined && !isNaN(year)) {
                return new Date(year, month, day);
            }
        }
        return null;
    };

    // ফিল্টার লজিক
    const filteredHistory = [...historyData].reverse().filter((item) => {
        const modeMatch = searchMode === '' || item.mode?.toLowerCase() === searchMode.toLowerCase();

        let dateMatch = true;
        const itemDate = parseCustomDate(item.date);

        if (itemDate) {
            if (startDateRaw) {
                const startD = new Date(startDateRaw);
                startD.setHours(0, 0, 0, 0);
                itemDate.setHours(0, 0, 0, 0);
                dateMatch = dateMatch && itemDate >= startD;
            }
            if (endDateRaw) {
                const endD = new Date(endDateRaw);
                endD.setHours(23, 59, 59, 999);
                itemDate.setHours(0, 0, 0, 0);
                dateMatch = dateMatch && itemDate <= endD;
            }
        }

        return modeMatch && dateMatch;
    });

    const selectedRows = filteredHistory.filter((item) => selectedIds.includes(item._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredHistory;

    const totalDeposit = summaryRows
        .filter((item) => item.mode === 'Deposit')
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    const totalWithdraw = summaryRows
        .filter((item) => item.mode === 'Withdraw')
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    // Pagination Calculations
    const totalPages = Math.ceil(filteredHistory.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentHistory = filteredHistory.slice(indexOfFirstItem, indexOfLastItem);
    const isAllSelected = currentHistory.length > 0 && currentHistory.every((item) => selectedIds.includes(item._id));
    const handleSelectAll = () => {
        const ids = currentHistory.map((item) => item._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const handlePageChange = (pageNumber) => {
        if (pageNumber >= 1 && pageNumber <= totalPages) {
            setCurrentPage(pageNumber);
        }
    };

    // ফিল্টার বদলালে প্রথম পেজে ফিরে যাবে
    useEffect(() => {
        setCurrentPage(1);
    }, [searchMode, startDateRaw, endDateRaw]);

    const initialAmount = Number(selectedInvestment?.amount || 0);
    const allDeposit = historyData
        .filter((item) => item.mode === 'Deposit')
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const allWithdraw = historyData
        .filter((item) => item.mode === 'Withdraw')
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const totalRemaining = initialAmount + allDeposit - allWithdraw;

    // SweetAlert নোট প্রিভিউ
    const handleViewNote = (note) => {
        const safe = String(note || 'No note available for this record.')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        Swal.fire({
            title: '<span style="font-size:18px;font-weight:700;color:#1e293b">Adjustment Note</span>',
            html: `<div style="padding:12px;color:#475569;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;max-height:240px;overflow-y:auto;text-align:left;line-height:1.6;font-size:14px;word-break:break-word">${safe}</div>`,
            confirmButtonText: 'Close',
            confirmButtonColor: '#4a58e6',
            width: 420,
            customClass: { popup: 'rounded-2xl' },
        });
    };

    const handleEdit = (item) => {
        if (!canEdit) {
            showToast('আপনার Edit করার অনুমতি নেই!', 'error');
            return;
        }
        setEditingAdjustment(item);
        setShowEditModal(true);
    };

    // ডিলিট করার হ্যান্ডলার
    const handleDelete = async (id) => {
        if (!canDelete) {
            showToast('আপনার Delete করার অনুমতি নেই!', 'error');
            return;
        }
        const result = await Swal.fire({
            title: 'Are you sure?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, delete it!',
            customClass: { popup: 'rounded-2xl' },
        });

        if (result.isConfirmed) {
            try {
                const response = await fetch(`http://localhost:5000/adjustment/${id}`, {
                    method: 'DELETE',
                });
                const data = await response.json();

                if (data.deletedCount > 0 || data.acknowledged) {
                    setHistoryData((prev) => prev.filter((item) => item._id !== id));
                    showToast('Record deleted successfully!', 'success');
                    refreshInvestments?.();
                } else {
                    showToast(data.message || 'Failed to delete record!', 'error');
                }
            } catch (error) {
                console.error('Error deleting adjustment record:', error);
                showToast('Something went wrong!', 'error');
            }
        }
    };

    const summary = [
        { label: 'Deposit', value: money(totalDeposit), cls: 'text-emerald-600', bar: 'bg-emerald-500' },
        { label: 'Remaining', value: money(totalRemaining), cls: totalRemaining < 0 ? 'text-rose-600' : 'text-brand-700', bar: 'bg-brand-500' },
        { label: 'Withdraw', value: money(totalWithdraw), cls: 'text-rose-600', bar: 'bg-rose-500' },
    ];

    const noteBtn = (item, full = false) => (
        <button
            type="button"
            onClick={() => handleViewNote(item.note)}
            title="View Note"
            className={`inline-flex items-center justify-center gap-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold cursor-pointer whitespace-nowrap ${full ? 'h-8 px-3 text-xs' : 'h-7 px-2.5 text-[10px] flex-1'
                }`}
        >
            <FiEye className="w-3.5 h-3.5" />
            Note
        </button>
    );

    const menuItems = (item) => [
        { label: 'Edit', icon: <FiEdit3 className="w-3.5 h-3.5 text-brand-600" />, onClick: () => handleEdit(item) },
        { label: 'Delete', icon: <FiTrash2 className="w-3.5 h-3.5" />, tone: 'rose', onClick: () => handleDelete(item._id) },
    ];

    const dateField = (label, display, ref, placeholder, onPick) => (
        <div>
            <label className={labelCls}>{label}</label>
            <div className="relative">
                <div className={`${inputCls} flex items-center justify-between gap-2 ${display ? '' : 'text-slate-400'}`}>
                    <span className="truncate">{display || placeholder}</span>
                    <FiCalendar className="text-slate-400 shrink-0" size={13} />
                </div>
                <input
                    ref={ref}
                    type="date"
                    onChange={onPick}
                    onClick={() => openPicker(ref)}
                    aria-label={placeholder}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
            </div>
        </div>
    );

    return (
        <div className="relative w-full flex flex-col gap-3 sm:gap-4">
            <PopStyle />

            {/* টোস্ট নোটিফিকেশন */}
            {toast.show && (
                <div
                    className={`pd-pop fixed top-4 left-3 right-3 sm:left-auto sm:right-6 sm:top-6 z-[9999] sm:max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-xl text-white text-sm font-semibold shadow-lg ${toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                >
                    {toast.type === 'success' ? <FiCheckCircle className="w-4 h-4 shrink-0" /> : <FiAlertCircle className="w-4 h-4 shrink-0" />}
                    <span className="break-words min-w-0">{toast.message}</span>
                </div>
            )}

            {/* সামারি */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {summary.map((c) => (
                    <div
                        key={c.label}
                        className="relative bg-white rounded-xl sm:rounded-2xl border border-slate-200 pl-2.5 sm:pl-4 pr-1.5 sm:pr-3 py-2 sm:py-3 overflow-hidden min-w-0"
                    >
                        <span className={`absolute left-0 top-0 bottom-0 w-1 ${c.bar}`} />
                        <p className="text-[8.5px] sm:text-xs font-semibold text-slate-500 uppercase tracking-tight sm:tracking-wide leading-tight whitespace-nowrap overflow-hidden text-ellipsis">
                            {c.label}
                        </p>
                        <p className={`text-[12px] sm:text-xl font-extrabold mt-0.5 leading-tight whitespace-nowrap overflow-hidden text-ellipsis ${c.cls}`}>
                            {c.value}
                        </p>
                    </div>
                ))}
            </div>

            {/* ফিল্টার সেকশন */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-700">Filter Records</h3>
                        <span className="px-2 py-0.5 bg-white border border-slate-200 text-brand-700 font-semibold text-[10px] rounded-full">
                            {filteredHistory.length} / {historyData.length}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleClearFilters}
                        className="h-8 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                        <FiRotateCcw size={12} /> Clear
                    </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2.5 gap-y-3 sm:gap-3">
                    <div className="col-span-2 sm:col-span-1">
                        <label className={labelCls}>Mode</label>
                        <select value={searchMode} onChange={(e) => setSearchMode(e.target.value)} className={`${inputCls} cursor-pointer`}>
                            <option value="">All Modes</option>
                            <option value="Deposit">Deposit</option>
                            <option value="Withdraw">Withdraw</option>
                        </select>
                    </div>

                    {dateField('Start Date', startDateDisplay, startDateInputRef, 'Start date', (e) => {
                        const raw = e.target.value;
                        setStartDateRaw(raw);
                        setStartDateDisplay(raw ? formatPicked(raw) : '');
                    })}

                    {dateField('End Date', endDateDisplay, endDateInputRef, 'End date', (e) => {
                        const raw = e.target.value;
                        setEndDateRaw(raw);
                        setEndDateDisplay(raw ? formatPicked(raw) : '');
                    })}
                </div>
            </div>

            {/* রেকর্ডস */}
            <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2 px-0.5">
                    <h3 className="text-sm font-bold text-slate-700">Adjustment Records</h3>
                    <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'}`}
                    >
                        {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                    </span>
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
                    <div className="space-y-2" aria-busy="true">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                        ))}
                    </div>
                ) : filteredHistory.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 text-sm">No records found!</div>
                ) : (
                    <>
                        {/* Mobile cards */}
                        <div className="hidden space-y-1.5">
                            {currentHistory.map((item, index) => {
                                const isDep = item.mode === 'Deposit';
                                return (
                                    <div key={item._id || index} className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm">
                                        <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${isDep ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                        <div className="flex items-start gap-1.5">
                                            <div className="min-w-0 flex-1 flex flex-col gap-1">
                                                <div className="flex items-center gap-1.5">
                                                    <ModePill mode={item.mode} />
                                                    <span className="text-[10px] text-slate-400 font-bold">#{indexOfFirstItem + index + 1}</span>
                                                </div>
                                                <p className="text-[10px] text-slate-500 leading-tight">
                                                    <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                    {item.date || 'N/A'}
                                                </p>
                                                <div className="flex">{noteBtn(item)}</div>
                                            </div>
                                            <div className="shrink-0 w-[108px] flex flex-col items-end gap-1">
                                                <RowMenu compact items={menuItems(item)} />
                                                <div className={`w-full rounded-md px-1.5 py-1 text-right ${isDep ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                                                    <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-none">{isDep ? 'Deposit' : 'Withdraw'}</p>
                                                    <p className={`text-[12px] font-extrabold whitespace-nowrap leading-tight mt-0.5 ${isDep ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                        {isDep ? '+' : '-'}৳{fmt(item.amount)}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop table */}
                        <div className="block max-h-[50vh] overflow-auto rounded-xl border border-slate-200">
                            <table className="w-full text-left text-xs [&_td]:!align-middle [&_td]:whitespace-nowrap [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                                <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 text-xs uppercase tracking-wide whitespace-nowrap">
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
                                        <th className="px-3 py-3">Mode</th>
                                        <th className="px-3 py-3 text-right">Amount</th>
                                        <th className="px-3 py-3 text-center">Note</th>
                                        <th className="px-3 py-3 text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {currentHistory.map((item, index) => {
                                        const isDep = item.mode === 'Deposit';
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
                                                    <ModePill mode={item.mode} />
                                                </td>
                                                <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${isDep ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                    <span className="inline-flex items-center gap-1">
                                                        {isDep ? <FiArrowDownLeft /> : <FiArrowUpRight />}
                                                        {isDep ? '+' : '-'}৳{fmt(item.amount)}
                                                    </span>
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

                        {/* Pagination */}
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-1 py-1">
                            <span className="text-xs text-slate-500">
                                Page <b className="text-slate-700">{safePage}</b> of <b className="text-slate-700">{totalPages}</b> (
                                {`${indexOfFirstItem + 1}-${Math.min(indexOfLastItem, filteredHistory.length)}`} of {filteredHistory.length})
                            </span>

                            <div className="flex items-center gap-1.5">
                                <button type="button" onClick={() => handlePageChange(safePage - 1)} disabled={safePage === 1} className={pgBtn}>
                                    <FiChevronLeft size={12} /> Prev
                                </button>

                                <div className="hidden sm:flex items-center gap-1">
                                    {[...Array(totalPages)].map((_, index) => {
                                        const pageNum = index + 1;
                                        if (pageNum === 1 || pageNum === totalPages || (pageNum >= safePage - 1 && pageNum <= safePage + 1)) {
                                            return (
                                                <button
                                                    type="button"
                                                    key={pageNum}
                                                    onClick={() => handlePageChange(pageNum)}
                                                    className={`w-9 h-9 rounded-xl text-xs font-bold cursor-pointer ${safePage === pageNum
                                                        ? 'bg-brand-600 text-white'
                                                        : 'bg-slate-50 text-slate-700 border border-slate-300 hover:bg-brand-50'
                                                        }`}
                                                >
                                                    {pageNum}
                                                </button>
                                            );
                                        }
                                        if (pageNum === safePage - 2 || pageNum === safePage + 2) {
                                            return (
                                                <span key={pageNum} className="text-slate-400 px-1">
                                                    ...
                                                </span>
                                            );
                                        }
                                        return null;
                                    })}
                                </div>

                                <button type="button" onClick={() => handlePageChange(safePage + 1)} disabled={safePage === totalPages} className={pgBtn}>
                                    Next <FiChevronRight size={12} />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Edit Adjustment Modal */}
            {showEditModal && (
                <div
                    className="fixed inset-0 z-[999] flex items-end sm:items-center justify-center sm:p-4 bg-black/40"
                    onClick={() => {
                        setShowEditModal(false);
                        setEditingAdjustment(null);
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="pd-pop bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
                    >
                        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 border-b border-slate-200 bg-brand-50/60">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-9 h-9 shrink-0 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                                    <FiEdit3 className="w-4 h-4" />
                                </span>
                                <h3 className="text-sm sm:text-base font-bold text-slate-800 truncate">Edit Adjustment</h3>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => {
                                    setShowEditModal(false);
                                    setEditingAdjustment(null);
                                }}
                                className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 sm:p-5 overflow-y-auto">
                            <AdjustmentForm
                                onClose={() => {
                                    setShowEditModal(false);
                                    setEditingAdjustment(null);
                                    fetchAdjustmentHistory();
                                    refreshInvestments?.();
                                }}
                                showToast={showToast}
                                selectedInvestment={selectedInvestment}
                                editingAdjustment={editingAdjustment}
                                availableAmount={totalRemaining}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HistoryAdjustment;