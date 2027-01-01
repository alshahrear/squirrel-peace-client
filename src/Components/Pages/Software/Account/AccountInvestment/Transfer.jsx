// Transfer.jsx
import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import TransferForm from './TransferForm';
import useDraftState from '../../../../../hooks/useDraftState';
import useCan from '../../../../../hooks/useCan';
import useUndoDelete from '../../../../../hooks/useUndoDelete';
import {
    FiPieChart,
    FiX,
    FiArrowRight,
    FiEye,
    FiPlus,
    FiEdit3,
    FiTrash2,
    FiRotateCcw,
    FiChevronDown,
    FiRepeat,
} from 'react-icons/fi';
import { FaFilter } from 'react-icons/fa';
import { inputCls, labelCls, DateInput, Pager, RowMenu, PopStyle, ComboBox } from '../../Product/ProductUi';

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

const flowColors = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6', '#ef4444', '#14b8a6', '#84cc16', '#f97316'];

const FlowDiagram = ({ fromNodes, toNodes, pairs }) => {
    if (pairs.length === 0) {
        return <div className="text-center py-8 text-slate-400 text-sm">No transfer flow to show!</div>;
    }

    const svgWidth = 640;
    const nodeCount = Math.max(fromNodes.length, toNodes.length, 1);
    const svgHeight = Math.max(220, nodeCount * 62 + 50);
    const leftX = 140;
    const rightX = svgWidth - 140;
    const maxAmount = Math.max(...pairs.map((p) => p.amount), 1);

    const getY = (index, total) => {
        if (total <= 1) return svgHeight / 2;
        const usableHeight = svgHeight - 60;
        return 30 + (usableHeight / (total - 1)) * index;
    };

    const fromYMap = {};
    fromNodes.forEach((node, i) => {
        fromYMap[node.key] = getY(i, fromNodes.length);
    });
    const toYMap = {};
    toNodes.forEach((node, i) => {
        toYMap[node.key] = getY(i, toNodes.length);
    });

    return (
        <div className="overflow-x-auto">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} width="100%" height={svgHeight} style={{ overflow: 'visible', minWidth: '520px' }}>
                {pairs.map((pair, idx) => {
                    const fromY = fromYMap[pair.fromKey];
                    const toY = toYMap[pair.toKey];
                    const strokeWidth = 2 + (pair.amount / maxAmount) * 8;
                    const color = flowColors[idx % flowColors.length];
                    const path = `M ${leftX} ${fromY} C ${leftX + 130} ${fromY}, ${rightX - 130} ${toY}, ${rightX} ${toY}`;
                    return (
                        <path key={idx} d={path} fill="none" stroke={color} strokeWidth={strokeWidth} strokeOpacity="0.55" strokeLinecap="round">
                            <title>{`${pair.fromLabel} → ${pair.toLabel}: ৳${fmt(pair.amount)}`}</title>
                        </path>
                    );
                })}

                {fromNodes.map((node, i) => {
                    const y = getY(i, fromNodes.length);
                    return (
                        <g key={node.key}>
                            <circle cx={leftX} cy={y} r="5" fill="#4a58e6" />
                            <foreignObject x={leftX - 145} y={y - 25} width="135" height="55">
                                <div className="text-right leading-tight">
                                    {node.label.split(' - ').map((part, index) => (
                                        <div key={index} className={index === 0 ? 'font-bold text-slate-700 text-[11px]' : 'text-[10px] text-slate-500'}>
                                            {index === 0 ? part : `(${part})`}
                                        </div>
                                    ))}
                                </div>
                            </foreignObject>
                            <text x={leftX - 12} y={y + 10} textAnchor="end" fontSize="9" fill="#94a3b8">
                                ৳{fmt(node.total)}
                            </text>
                        </g>
                    );
                })}

                {toNodes.map((node, i) => {
                    const y = getY(i, toNodes.length);
                    return (
                        <g key={node.key}>
                            <circle cx={rightX} cy={y} r="5" fill="#e11d48" />
                            <foreignObject x={rightX + 12} y={y - 25} width="135" height="55">
                                <div className="text-left leading-tight">
                                    {node.label.split(' - ').map((part, index) => (
                                        <div key={index} className={index === 0 ? 'font-bold text-slate-700 text-[11px]' : 'text-[10px] text-slate-500'}>
                                            {index === 0 ? part : `(${part})`}
                                        </div>
                                    ))}
                                </div>
                            </foreignObject>
                            <text x={rightX + 12} y={y + 10} textAnchor="start" fontSize="9" fill="#94a3b8">
                                ৳{fmt(node.total)}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
};

const BreakdownSection = ({ title, dot, amountCls, data }) => (
    <div>
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
            {title}
        </p>
        {Object.keys(data).length === 0 ? (
            <div className="text-center py-6 text-slate-400 text-sm">No data to show!</div>
        ) : (
            <div className="space-y-2">
                {Object.entries(data).map(([type, d]) => (
                    <div key={type} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="flex items-center justify-between gap-2">
                            <TypePill type={type} />
                            <span className={`font-extrabold text-sm whitespace-nowrap ${amountCls}`}>৳{fmt(d.total)}</span>
                        </div>
                        {Object.keys(d.subGroups).length > 0 && (
                            <div className="mt-2.5 space-y-1">
                                {Object.entries(d.subGroups).map(([subKey, subAmount]) => (
                                    <div key={subKey} className="flex items-center justify-between gap-3 p-2 rounded-lg bg-white border border-slate-100 text-xs">
                                        <span className="font-semibold text-slate-700 break-words min-w-0">{subKey}</span>
                                        <span className="font-bold text-slate-700 whitespace-nowrap">৳{fmt(subAmount)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        )}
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

const Transfer = () => {
    const [allTransfers, setTransfers] = useState([]);
    const { canAdd, canEdit, canDelete } = useCan('account_transfer');
    const { isHidden, deleteWithUndo } = useUndoDelete();
    const transfers = allTransfers.filter((t) => !isHidden(t._id));
    const [loading, setLoading] = useState(true);

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
    const [selectedIds, setSelectedIds] = useState([]);

    // Filters, Form & Edit States
    const [transferFromFilter, setTransferFromFilter] = useState('');
    const [transferToFilter, setTransferToFilter] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [showForm, setShowForm] = useDraftState('transferFormOpen', false);
    const [editingTransferId, setEditingTransferId] = useDraftState('transferEditingId', null);
    const editingTransfer = transfers.find((t) => t._id === editingTransferId) || null;
    const setEditingTransfer = (t) => setEditingTransferId(t ? t._id : null);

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

    // Fetch Transfers
    const fetchTransfers = async () => {
        try {
            const response = await fetch('http://localhost:5000/transfer');
            const data = await response.json();
            setTransfers(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching transfers:', error);
            showToast('Failed to load transfers!', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTransfers();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // View Note Handler
    const handleViewNote = (note) => {
        const safe = String(note || 'No note available for this record.')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        Swal.fire({
            title: '<span style="font-size:18px;font-weight:700;color:#1e293b">Transfer Note</span>',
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
            text: 'This transfer will be deleted!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, delete it!',
            customClass: { popup: 'rounded-2xl' },
        }).then((result) => {
            if (!result.isConfirmed) return;
            if (editingTransferId === id) {
                setEditingTransferId(null);
                setShowForm(false);
            }
            deleteWithUndo({
                id,
                name: 'Transfer',
                request: async () => {
                    const response = await fetch(`http://localhost:5000/transfer/${id}`, { method: 'DELETE' });
                    if (!response.ok) {
                        const data = await response.json().catch(() => ({}));
                        throw { response: { data } };
                    }
                },
                errorMessage: 'Failed to delete transfer!',
            });
        });
    };

    const handleEditClick = (item) => {
        if (!canEdit) {
            showToast('আপনার Edit করার অনুমতি নেই!', 'error');
            return;
        }
        setEditingTransfer(item);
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
        setEditingTransfer(null);
        setShowForm(!showForm);
    };

    const menuItems = (item) => [
        { label: 'Edit', icon: <FiEdit3 className="w-3.5 h-3.5 text-brand-600" />, onClick: () => handleEditClick(item) },
        { label: 'Delete', icon: <FiTrash2 className="w-3.5 h-3.5" />, tone: 'rose', onClick: () => handleDelete(item._id) },
    ];

    // Filter handlers
    const handleClearFilter = () => {
        setTransferFromFilter('');
        setTransferToFilter('');
        setStartDate('');
        setEndDate('');
        setSelectedIds([]);
        setCurrentPage(1);
    };

    const activeFilterCount = [transferFromFilter, transferToFilter, startDate, endDate].filter(Boolean).length;

    // Filtered Transfers
    const filteredTransfers = [...transfers].reverse().filter((item) => {
        if (transferFromFilter && item.transferFrom !== transferFromFilter) return false;
        if (transferToFilter && item.transferTo !== transferToFilter) return false;

        if (startDate || endDate) {
            const itemDate = parseToLocalDate(item.date);
            if (!itemDate) return false;
            if (startDate) {
                const s = parseToLocalDate(startDate);
                if (s && itemDate < s) return false;
            }
            if (endDate) {
                const e = parseToLocalDate(endDate);
                if (e && itemDate > e) return false;
            }
        }
        return true;
    });

    // Pagination Calculations
    const totalPages = Math.ceil(filteredTransfers.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentTransfers = filteredTransfers.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => {
        if (pageNumber >= 1 && pageNumber <= totalPages) {
            setCurrentPage(pageNumber);
        }
    };

    // Selection
    const selectedRows = filteredTransfers.filter((t) => selectedIds.includes(t._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredTransfers;

    const isAllSelected = currentTransfers.length > 0 && currentTransfers.every((t) => selectedIds.includes(t._id));
    const handleSelectAll = () => {
        const ids = currentTransfers.map((t) => t._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const uniqueTransferFrom = [...new Set(transfers.map((item) => item.transferFrom).filter(Boolean))];
    const uniqueTransferTo = [...new Set(transfers.map((item) => item.transferTo).filter(Boolean))];
    const fromTypeOptions = [{ value: '', label: 'All From Types' }, ...uniqueTransferFrom.map((t) => ({ value: t, label: t }))];
    const toTypeOptions = [{ value: '', label: 'All To Types' }, ...uniqueTransferTo.map((t) => ({ value: t, label: t }))];

    // Breakdown modal
    const openBreakdown = () => {
        setShowBreakdown(true);
        setTimeout(() => setBreakdownVisible(true), 10);
    };

    const closeBreakdown = () => {
        setBreakdownVisible(false);
        setTimeout(() => setShowBreakdown(false), 250);
    };

    const getDirectionBreakdown = (typeField, accountField) => {
        const groups = {};

        summaryRows.forEach((item) => {
            const type = item[typeField]?.trim() || 'Others';
            const amount = Number(item.amount) || 0;

            if (!groups[type]) {
                groups[type] = { total: 0, subGroups: {} };
            }

            groups[type].total += amount;

            const subKey = item[accountField]?.trim();
            if (subKey && subKey !== type) {
                groups[type].subGroups[subKey] = (groups[type].subGroups[subKey] || 0) + amount;
            }
        });

        return groups;
    };

    const fromBreakdown = getDirectionBreakdown('transferFrom', 'fromAccount');
    const toBreakdown = getDirectionBreakdown('transferTo', 'toAccount');
    const grandTransferredTotal = summaryRows.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    // Flow Data
    const getFlowData = () => {
        const pairs = {};
        const fromNodesMap = {};
        const toNodesMap = {};

        summaryRows.forEach((item) => {
            const fromLabel = item.fromAccount || item.transferFrom || 'N/A';
            const toLabel = item.toAccount || item.transferTo || 'N/A';
            const amount = Number(item.amount) || 0;

            const fromKey = `${item.transferFrom || 'Others'}::${fromLabel}`;
            const toKey = `${item.transferTo || 'Others'}::${toLabel}`;
            const pairKey = `${fromKey}=>${toKey}`;

            if (!pairs[pairKey]) {
                pairs[pairKey] = { fromKey, toKey, fromLabel, toLabel, amount: 0 };
            }
            pairs[pairKey].amount += amount;

            if (!fromNodesMap[fromKey]) fromNodesMap[fromKey] = { key: fromKey, label: fromLabel, total: 0 };
            fromNodesMap[fromKey].total += amount;

            if (!toNodesMap[toKey]) toNodesMap[toKey] = { key: toKey, label: toLabel, total: 0 };
            toNodesMap[toKey].total += amount;
        });

        return {
            pairs: Object.values(pairs).sort((a, b) => b.amount - a.amount),
            fromNodes: Object.values(fromNodesMap).sort((a, b) => b.total - a.total),
            toNodes: Object.values(toNodesMap).sort((a, b) => b.total - a.total),
        };
    };

    const flowData = getFlowData();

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
                        className={`bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh] transform transition-all duration-300 ${breakdownVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                            }`}
                    >
                        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-slate-200 bg-brand-50/60">
                            <div className="min-w-0">
                                <h3 className="text-base font-bold text-slate-800">Transfer Breakdown</h3>
                                <p className="text-xs text-slate-500">কোন account থেকে কোন account এ টাকা গেছে</p>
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

                        <div className="p-3 sm:p-4 space-y-5 overflow-y-auto">
                            {/* Flow Diagram */}
                            <div>
                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
                                    Transfer Flow Diagram
                                </p>
                                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                    <FlowDiagram fromNodes={flowData.fromNodes} toNodes={flowData.toNodes} pairs={flowData.pairs} />
                                </div>
                            </div>

                            {/* Flow List */}
                            <div>
                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                                    Flow List (Exact Amount)
                                </p>
                                {flowData.pairs.length === 0 ? (
                                    <div className="text-center py-6 text-slate-400 text-sm">No data to show!</div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {flowData.pairs.map((pair, idx) => (
                                            <div key={idx} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-xs">
                                                <div className="flex items-center gap-2 min-w-0 font-semibold text-slate-700">
                                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: flowColors[idx % flowColors.length] }} />
                                                    <span className="truncate">{pair.fromLabel}</span>
                                                    <FiArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                    <span className="truncate">{pair.toLabel}</span>
                                                </div>
                                                <span className="font-bold text-brand-700 whitespace-nowrap">৳{fmt(pair.amount)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <BreakdownSection title="Transfer From (Outgoing)" dot="bg-rose-500" amountCls="text-rose-600" data={fromBreakdown} />
                            <BreakdownSection title="Transfer To (Incoming)" dot="bg-emerald-500" amountCls="text-emerald-600" data={toBreakdown} />
                        </div>

                        <div className="px-4 sm:px-5 py-3 bg-brand-50/60 border-t border-slate-200 flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-700">Total Transferred</span>
                            <span className="text-base sm:text-lg font-extrabold text-brand-700">৳{fmt(grandTransferredTotal)}</span>
                        </div>
                    </div>
                </div>
            )}

            <div className="max-w-[1600px] mx-auto space-y-4 sm:space-y-6">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FiRepeat size={20} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Transfer Management</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Manage and track all balance transfers</p>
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
                                <FiPlus className="w-4 h-4" /> New Transfer
                            </>
                        )}
                    </button>
                </div>

                {/* Form */}
                {showForm && !loading && (
                    <div ref={formSectionRef} className="pd-pop bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 scroll-mt-20">
                        <TransferForm
                            key={editingTransfer?._id || 'new'}
                            showToast={showToast}
                            fetchTransfers={fetchTransfers}
                            setShowForm={setShowForm}
                            editingTransfer={editingTransfer}
                            setEditingTransfer={setEditingTransfer}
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
                            onClick={handleClearFilter}
                            className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                            <FiRotateCcw size={13} /> Clear
                        </button>
                    </div>

                    <div className={`${showFilters ? 'grid' : 'hidden'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-4 pt-4 border-t border-slate-100`}>
                        <div>
                            <span className={labelCls}>Start Date</span>
                            <DateInput
                                name="startDate"
                                value={startDate}
                                onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                                placeholder="Start date"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>End Date</span>
                            <DateInput
                                name="endDate"
                                value={endDate}
                                onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                                placeholder="End date"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Transfer From</span>
                            <SelectBox
                                value={transferFromFilter}
                                options={fromTypeOptions}
                                onChange={(v) => { setTransferFromFilter(v); setCurrentPage(1); }}
                                placeholder="All From Types"
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Transfer To</span>
                            <SelectBox
                                value={transferToFilter}
                                options={toTypeOptions}
                                onChange={(v) => { setTransferToFilter(v); setCurrentPage(1); }}
                                placeholder="All To Types"
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div ref={tableSectionRef} className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3 scroll-mt-20">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Transfers</span>
                            <span className="hidden sm:inline">Transfers History</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {filteredTransfers.length > 0 ? `${indexOfFirstItem + 1}-${Math.min(indexOfLastItem, filteredTransfers.length)}` : 0} of {filteredTransfers.length}
                            <span className="hidden sm:inline"> ({transfers.length} total)</span>
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span
                                className={`px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap ${isSelectionMode ? 'bg-pink-50 text-pink-700' : 'bg-slate-100 text-slate-600'
                                    }`}
                            >
                                {isSelectionMode ? 'Selected' : 'Showing'}: {summaryRows.length}
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap">
                                Total: ৳{fmt(grandTransferredTotal)}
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
                    ) : filteredTransfers.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No transfers found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentTransfers.map((item, index) => (
                                    <div
                                        key={item._id || index}
                                        className="relative rounded-xl border border-slate-200 bg-white pl-2.5 pr-1.5 py-1.5 shadow-sm"
                                    >
                                        <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-indigo-500" />
                                        <div className="flex items-start gap-1.5">
                                            {/* Left */}
                                            <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                                    <TypePill type={item.transferFrom} />
                                                    <FiArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                                                    <TypePill type={item.transferTo} />
                                                </div>
                                                <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                                                    <span className="uppercase text-slate-400 font-bold">Date: </span>
                                                    {item.date || 'N/A'}
                                                </p>
                                                <p className="text-[11px] text-slate-700 leading-tight">
                                                    <span className="uppercase text-slate-400 font-bold text-[10px]">From: </span>
                                                    <span className="font-semibold break-words">{item.fromAccount || 'N/A'}</span>
                                                </p>
                                                <p className="text-[11px] text-slate-700 leading-tight">
                                                    <span className="uppercase text-slate-400 font-bold text-[10px]">To: </span>
                                                    <span className="font-semibold break-words">{item.toAccount || 'N/A'}</span>
                                                </p>
                                            </div>

                                            {/* Right */}
                                            <div className="shrink-0 w-[108px] flex flex-col items-end gap-1">
                                                <RowMenu compact items={menuItems(item)} />
                                                <div className="w-full rounded-md bg-emerald-50 px-1.5 py-1 text-right">
                                                    <p className="text-[12px] font-extrabold text-emerald-600 whitespace-nowrap leading-tight">
                                                        ৳{fmt(item.amount)}
                                                    </p>
                                                </div>
                                                <div className="flex w-full">{noteBtn(item)}</div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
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
                                            <th className="px-3 py-3">From Account</th>
                                            <th className="px-3 py-3">To Account</th>
                                            <th className="px-3 py-3 text-right">Amount</th>
                                            <th className="px-3 py-3 text-center">Note</th>
                                            <th className="px-3 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {currentTransfers.map((item, index) => (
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
                                                <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-600">{item.date || 'N/A'}</td>
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <TypePill type={item.transferFrom} />
                                                        <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">{item.fromAccount}</span>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <TypePill type={item.transferTo} />
                                                        <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">{item.toAccount}</span>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 text-right font-bold text-emerald-600 whitespace-nowrap">৳{fmt(item.amount)}</td>
                                                <td className="px-3 py-3 text-center">{noteBtn(item, true)}</td>
                                                <td className="px-3 py-3 text-center">
                                                    <RowMenu items={menuItems(item)} />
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

export default Transfer;