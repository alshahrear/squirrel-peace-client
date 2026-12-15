import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaPlus, FaChevronDown, FaFilter, FaRedo, FaClock, FaEye, FaEdit, FaTrash, FaCheck, FaUndoAlt } from 'react-icons/fa';
import { createPortal } from 'react-dom';
import useCan from '../../../../hooks/useCan';
import { DateInput, ComboBox, PopStyle, RowMenu } from '../Product/ProductUi';
import { fmt, inputCls, labelCls, Pill, Pager, ListSkeleton, Empty } from './PurchaseUi';

const EXTRA_OPTIONS = ['Free', 'Others Free', 'Purchase Return', 'Bulk Return', 'Damage', 'Previous Pay', 'Previous Get'];

const parseToLocalDate = (dateStr) => {
    if (!dateStr) return null;
    const datePart = dateStr.split(',')[0].trim();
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

const isReceived = (item) => item.receiveStatus === 'Received' || item.receiveStatus === 'Yes';
const hasReturned = (item) =>
    (item.returnHistory || []).some(
        (r) =>
            (Number(r.totalReturnPcs) || 0) > 0 ||
            (Number(r.totalReturnFreeQty) || 0) > 0 ||
            (Number(r.totalReturnFreeItemsQty) || 0) > 0
    );
const hasBulkReturn = (item) => (item.returnItems || []).length > 0;
const hasDamage = (item) => (item.damageItems || []).length > 0;
const hasPrevPay = (item) => Number(item.previousBalanceAmount) > 0 && item.previousBalanceType === 'Due';
const hasPrevGet = (item) => Number(item.previousBalanceAmount) > 0 && item.previousBalanceType === 'Get';
const hasFree = (item) => (item.items || []).some((p) => (Number(p.freeTotalQty ?? p.freeQty) || 0) > 0);
const getDue = (item) => Math.max((Number(item.payableAmount) || 0) - (Number(item.paidAmount) || 0), 0);

const getItemExtras = (item) => {
    const list = [];
    if (hasFree(item)) list.push('Free');
    if ((item.freeItems || []).length > 0) list.push('Others Free');
    if (hasReturned(item)) list.push('Purchase Return');
    if (hasBulkReturn(item)) list.push('Bulk Return');
    if (hasDamage(item)) list.push('Damage');
    if (hasPrevPay(item)) list.push('Previous Pay');
    if (hasPrevGet(item)) list.push('Previous Get');
    return list;
};

const extraTags = (item) => {
    const t = [];
    if ((item.freeItems || []).length > 0) t.push({ label: 'Others Free', tone: 'amber' });
    if (hasReturned(item)) t.push({ label: 'Purchase Return', tone: 'orange' });
    if (hasBulkReturn(item)) t.push({ label: 'Bulk Return', tone: 'orange' });
    if (hasDamage(item)) t.push({ label: 'Damage', tone: 'rose' });
    if (hasPrevPay(item)) t.push({ label: 'Previous Pay', tone: 'rose' });
    if (hasPrevGet(item)) t.push({ label: 'Previous Get', tone: 'brand' });
    if (hasFree(item)) t.push({ label: 'Free - Has', tone: 'green' });
    return t;
};

const MOBILE_TAG = {
    brand: 'bg-brand-50 text-brand-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    orange: 'bg-orange-50 text-orange-700',
    slate: 'bg-slate-100 text-slate-600',
};

const statusLabel = (item) => (isReceived(item) ? 'Received' : 'Not Received');
const companyPhone = (item) => String(item.companyContact || item.phone || '').trim();

const ExtraDropdown = ({ tags, compact = false }) => {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ left: 0, top: 0, bottom: undefined });
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return;
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        const close = () => setOpen(false);
        document.addEventListener('mousedown', h);
        document.addEventListener('touchstart', h);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('mousedown', h);
            document.removeEventListener('touchstart', h);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [open]);

    if (tags.length === 0) return <span className="text-xs text-slate-300">N/A</span>;

    return (
        <div className="relative inline-block" ref={ref}>
            <button
                type="button"
                onClick={(e) => {
                    if (!open) {
                        const r = e.currentTarget.getBoundingClientRect();
                        const h = tags.length * 34 + 16;
                        const up = r.bottom + h > window.innerHeight;
                        setPos({
                            left: Math.max(8, Math.min(r.left, window.innerWidth - 230)),
                            top: up ? undefined : r.bottom + 4,
                            bottom: up ? window.innerHeight - r.top + 4 : undefined,
                        });
                    }
                    setOpen((p) => !p);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer ${compact ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-xs'}`}
            >
                Extra
                <span className={`rounded-full bg-brand-50 text-brand-700 font-bold ${compact ? 'px-1 text-[8px]' : 'px-1.5 text-[10px]'}`}>{tags.length}</span>
                <FaChevronDown size={compact ? 7 : 9} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && createPortal(
                <div
                    style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom }}
                    className="z-[100] min-w-[150px] max-w-[220px] bg-white rounded-xl border border-slate-200 shadow-lg p-2 flex flex-col gap-1.5"
                >
                    {tags.map((t) => (
                        <Pill key={t.label} tone={t.tone}>{t.label}</Pill>
                    ))}
                </div>,
                document.body
            )}
        </div>
    );
};

const renderPaid = (item) => {
    const payable = Number(item.payableAmount) || 0;
    const paid = Number(item.paidAmount) || 0;
    const hasPaid = item.paidAmount !== undefined && item.paidAmount !== null && item.paidAmount !== '' && !!item.paymentMethod && paid > 0;
    if (payable <= 0 && !hasPaid) return <Pill tone="slate">No Bill</Pill>;
    if (!hasPaid) return <Pill tone="rose">Not Paid</Pill>;
    // Receive এর আগে due ধরা হয় না, শুধু advance paid দেখাবে
    if (!isReceived(item)) {
        return (
            <span className="inline-flex flex-col items-center leading-tight font-bold text-xs">
                <span className="text-emerald-600">৳{paid}</span>
                <span className="text-[10px] font-semibold text-amber-600">(Advance)</span>
            </span>
        );
    }
    return (
        <span className="font-bold text-xs">
            <span className="text-emerald-600">৳{paid}</span>
            <span className="text-rose-600"> ({getDue(item)})</span>
        </span>
    );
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

const Purchase = () => {
    const [purchases, setPurchases] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const location = useLocation();
    const pAll = useCan('purchase_all');
    const pAdd = useCan('purchase_add');
    const pRet = useCan('purchase_return');
    const pRecv = useCan('purchase_receive');

    const showToast = (message, type = 'success') => (type === 'error' ? toast.error(message) : toast.success(message));
    const denyMsg = (what) => showToast(`আপনার ${what} করার অনুমতি নেই!`, 'error');

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState({
        startDate: '',
        endDate: '',
        company: '',
        invoiceNo: '',
        status: '',
        dueStatus: '',
        companyContact: '',
    });

    const [selectedIds, setSelectedIds] = useState([]);
    const [isSummaryOpen, setIsSummaryOpen] = useState(false);
    const [filtersOpen, setFiltersOpen] = useState(false);

    const [multiReturnEnabled, setMultiReturnEnabled] = useState(false);
    useEffect(() => {
        fetch('http://localhost:5000/feature')
            .then((res) => res.json())
            .then((data) => setMultiReturnEnabled(data?.purchaseMultiReturn === true))
            .catch(() => setMultiReturnEnabled(false));
    }, [location.pathname]);

    const [extraFilter, setExtraFilter] = useState([]);
    const [isExtraOpen, setIsExtraOpen] = useState(false);
    const extraRef = useRef(null);
    useEffect(() => {
        const h = (e) => {
            if (extraRef.current && !extraRef.current.contains(e.target)) setIsExtraOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    const fetchPurchases = async () => {
        try {
            const response = await fetch('http://localhost:5000/purchase');
            const data = await response.json();
            setPurchases([...data].reverse());
        } catch (error) {
            console.error('Error fetching purchases:', error);
            showToast('Failed to load purchases!', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchCompanies = async () => {
        try {
            const res = await fetch('http://localhost:5000/company');
            const data = await res.json();
            setCompanies(data);
        } catch (error) {
            console.error('Error fetching companies:', error);
        }
    };

    const [soldPurchaseIds, setSoldPurchaseIds] = useState(new Set());
    useEffect(() => {
        const loadSold = async () => {
            try {
                const safeJson = (url) =>
                    fetch(url).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);
                const [stock, sales, bulks, damages, salesBulks, adjustments] = await Promise.all([
                    safeJson('http://localhost:5000/stock-purchase'),
                    safeJson('http://localhost:5000/sales'),
                    safeJson('http://localhost:5000/purchase-bulk-return'),
                    safeJson('http://localhost:5000/sales-damage'),
                    safeJson('http://localhost:5000/sales-bulk-return'),
                    safeJson('http://localhost:5000/stock-adjustment'),
                ]);
                const batchToPurchase = new Map(stock.map((b) => [String(b._id), String(b.purchaseId)]));
                const ids = new Set();
                const mark = (list) =>
                    list.forEach((r) => {
                        (r.stockAllocations || []).forEach((a) => {
                            const pid = batchToPurchase.get(String(a.batchId));
                            if (pid && (Number(a.qty) || 0) > 0) ids.add(pid);
                        });
                    });
                mark(sales);
                mark(bulks);
                mark(salesBulks);
                mark(damages);
                mark(adjustments);
                setSoldPurchaseIds(ids);
            } catch (error) {
                console.error('Error checking sold purchases:', error);
            }
        };
        loadSold();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname]);

    useEffect(() => {
        fetchPurchases();
        fetchCompanies();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname]);

    const companyOptions = companies
        .filter((comp) => {
            const s = filters.company.toLowerCase();
            return comp.businessName?.toLowerCase().includes(s) || comp.contactNumber?.toLowerCase().includes(s);
        })
        .map((c) => ({ key: c._id, title: c.businessName, sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', value: c }));

    const invoiceOptions = (() => {
        const s = (filters.invoiceNo || '').toLowerCase();
        const exact = !!s && purchases.some((p) => (p.invoiceNo || '').toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const p of purchases) {
            const v = p.invoiceNo;
            if (!v || seen.has(v)) continue;
            if (s && !exact && !String(v).toLowerCase().includes(s)) continue;
            seen.add(v);
            out.push({ key: `inv-${v}`, title: String(v), sub: p.company || '', value: p });
        }
        return out.slice(0, 50);
    })();

    const setF = (patch) => {
        setFilters((f) => ({ ...f, ...patch }));
        setCurrentPage(1);
    };

    const handleFilterChange = (e) => {
        setFilters({ ...filters, [e.target.name]: e.target.value });
        setCurrentPage(1);
    };

    const receiveOptions = [
        { value: '', label: 'All' },
        { value: 'Received', label: 'Received' },
        { value: 'No', label: 'Not Received' },
    ];
    const dueOptions = [
        { value: '', label: 'All' },
        { value: 'Due', label: 'Has Due' },
        { value: 'NoDue', label: 'Fully Paid' },
    ];

    const handleClearFilters = () => {
        setFilters({ startDate: '', endDate: '', company: '', invoiceNo: '', status: '', dueStatus: '', companyContact: '' });
        setExtraFilter([]);
        setIsExtraOpen(false);
        setCurrentPage(1);
    };

    const handleToggleExtra = (opt) => {
        setExtraFilter((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
        setCurrentPage(1);
    };

    const handleEdit = (item) => {
        if (!pAll.canEdit) return denyMsg('Edit');
        navigate('/add-purchase', { state: { purchase: item } });
    };
    const handleEditOrder = (item) => {
        if (!pAll.canEdit) return denyMsg('Edit');
        navigate('/add-purchase', { state: { purchase: item, mode: 'orderEdit' } });
    };
    const handleEditReceived = (item) => {
        if (!pAll.canEdit) return denyMsg('Edit');
        navigate('/add-purchase', { state: { purchase: item } });
    };
    const handleViewDetails = (id) => navigate(`/purchase-details/${id}`);
    const handleReturn = (id) => {
        if (!pRet.canAdd) return denyMsg('Return');
        navigate(`/purchase-return-details/${id}`);
    };
    const handleReceive = (item) => {
        if (!pRecv.canEdit) return denyMsg('Receive');
        navigate('/add-purchase', { state: { purchase: item, mode: 'receive' } });
    };

    const handleDelete = async (id) => {
        if (!pAll.canDelete) return denyMsg('Delete');
        Swal.fire({
            title: 'Are you sure?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#4a58e6',
            cancelButtonColor: '#e11d48',
            confirmButtonText: 'Yes, delete it!',
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const response = await fetch(`http://localhost:5000/purchase/${id}`, { method: 'DELETE' });
                    if (response.ok) {
                        showToast('Purchase deleted successfully!', 'success');
                        setPurchases((prev) => prev.filter((item) => item._id !== id));
                    } else {
                        let msg = 'Failed to delete purchase!';
                        try {
                            const data = await response.json();
                            if (data?.message) msg = data.message;
                        } catch (e) {
                            /* ignore */
                        }
                        showToast(msg, 'error');
                    }
                } catch (error) {
                    console.error('Error deleting purchase:', error);
                    showToast('Server error while deleting!', 'error');
                }
            }
        });
    };

    const menuItems = (item) => {
        const rec = isReceived(item);
        const editable = !soldPurchaseIds.has(String(item._id)) && (item.returnHistory || []).length === 0;
        return [
            { label: 'View Details', icon: <FaEye size={12} />, tone: 'emerald', onClick: () => handleViewDetails(item._id) },
            {
                label: 'Return',
                icon: <FaUndoAlt size={12} />,
                hidden: !(rec && (multiReturnEnabled || (item.returnHistory || []).length === 0)),
                onClick: () => handleReturn(item._id),
            },
            { label: 'Receive', icon: <FaCheck size={12} />, tone: 'emerald', hidden: rec, onClick: () => handleReceive(item) },
            { label: 'Edit', icon: <FaEdit size={12} />, hidden: !(editable && !rec), onClick: () => handleEdit(item) },
            { label: 'Purchase Edit', icon: <FaEdit size={12} />, hidden: !(editable && rec), onClick: () => handleEditOrder(item) },
            { label: 'Receive Edit', icon: <FaEdit size={12} />, tone: 'emerald', hidden: !(editable && rec), onClick: () => handleEditReceived(item) },
            { label: 'Delete', icon: <FaTrash size={12} />, tone: 'rose', onClick: () => handleDelete(item._id) },
        ].filter((a) => !a.hidden);
    };

    const filteredPurchases = purchases.filter((item) => {
        if (filters.startDate || filters.endDate) {
            const purchaseDateObj = parseToLocalDate(item.purchaseDate);
            if (!purchaseDateObj) return false;
            if (filters.startDate) {
                const s = parseToLocalDate(filters.startDate);
                if (s && purchaseDateObj < s) return false;
            }
            if (filters.endDate) {
                const e = parseToLocalDate(filters.endDate);
                if (e && purchaseDateObj > e) return false;
            }
        }
        if (filters.company && !item.company?.toLowerCase().includes(filters.company.toLowerCase())) return false;
        if (filters.companyContact && companyPhone(item) && companyPhone(item) !== String(filters.companyContact).trim()) return false;
        if (filters.invoiceNo && !item.invoiceNo?.toLowerCase().includes(filters.invoiceNo.toLowerCase())) return false;
        if (filters.status === 'Received' && !isReceived(item)) return false;
        if (filters.status === 'No' && isReceived(item)) return false;
        const dueAmt = getDue(item);
        const receivedNow = isReceived(item);
        if (filters.dueStatus === 'Due' && (!receivedNow || dueAmt <= 0)) return false;
        if (filters.dueStatus === 'NoDue' && (!receivedNow || !item.paidAmount || dueAmt > 0)) return false;
        if (extraFilter.length > 0) {
            const itemExtras = getItemExtras(item);
            if (!extraFilter.some((opt) => itemExtras.includes(opt))) return false;
        }
        return true;
    });

    const totalPages = Math.ceil(filteredPurchases.length / itemsPerPage) || 1;
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentPurchases = filteredPurchases.slice(indexOfFirstItem, indexOfLastItem);

    const isAllSelected = currentPurchases.length > 0 && currentPurchases.every((i) => selectedIds.includes(i._id));
    const handleSelectAll = () => {
        const ids = currentPurchases.map((i) => i._id);
        if (isAllSelected) setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
        else setSelectedIds((prev) => [...new Set([...prev, ...ids])]);
    };
    const handleSelectRow = (id) =>
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const selectedRows = filteredPurchases.filter((i) => selectedIds.includes(i._id));
    const isSelectionMode = selectedRows.length > 0;
    const summaryRows = isSelectionMode ? selectedRows : filteredPurchases;

    const totalPayable = summaryRows.reduce((s, i) => s + (Number(i.payableAmount) || 0), 0);
    const totalPaid = summaryRows.reduce((s, i) => s + (Number(i.paidAmount) || 0), 0);
    const totalDue = summaryRows.reduce((s, i) => s + getDue(i), 0);
    const totalMainFreeQty = summaryRows.reduce(
        (s, i) => s + (i.items || []).reduce((ss, it) => ss + (Number(it.freeTotalQty ?? it.freeQty) || 0), 0),
        0
    );
    const totalMainQty = summaryRows.reduce(
        (s, i) => s + (i.items || []).reduce((ss, it) => ss + (Number(it.totalPcs ?? it.totalQty) || 0), 0),
        0
    );
    const totalOthersFreeQty = summaryRows.reduce(
        (s, i) => s + (i.freeItems || []).reduce((ss, it) => ss + (Number(it.totalQty) || 0), 0),
        0
    );
    const sumRet = (rows, field) =>
        rows.reduce((s, i) => s + (i.returnHistory || []).reduce((ss, r) => ss + (Number(r[field]) || 0), 0), 0);
    const retMainQty = sumRet(summaryRows, 'totalReturnPcs');
    const retMainFree = sumRet(summaryRows, 'totalReturnFreeQty');
    const retMainAmount = sumRet(summaryRows, 'totalReturnAmount');
    const retOthersQty = sumRet(summaryRows, 'totalReturnFreeItemsQty');

    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const activeCount =
        ['startDate', 'endDate', 'company', 'invoiceNo', 'status', 'dueStatus'].filter((k) => filters[k]).length +
        (extraFilter.length > 0 ? 1 : 0);

    const Line = ({ label, value, cls = 'text-slate-800' }) => (
        <div className="flex items-center justify-between gap-4 text-xs">
            <span className="text-slate-500">{label}</span>
            <b className={cls}>{value}</b>
        </div>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <PopStyle />
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Purchase Management</h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Manage and track all purchase orders and records</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => (pAdd.canAdd ? navigate('/add-purchase') : denyMsg('Add'))}
                        className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 w-full sm:w-auto cursor-pointer"
                    >
                        <FaPlus size={12} /> New Purchase
                    </button>
                </div>

                {/* Filter */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setFiltersOpen((v) => !v)}
                            aria-expanded={filtersOpen}
                            className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" /> Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-bold">
                                    {activeCount}
                                </span>
                            )}
                            <span className="text-xs font-medium text-brand-600">
                                {filtersOpen ? 'Hide' : 'Show'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="inline-flex items-center gap-1.5 min-h-[36px] text-xs bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 px-3 rounded-full font-semibold cursor-pointer"
                        >
                            <FaRedo size={10} /> Clear All
                        </button>
                    </div>

                    <div className={`${filtersOpen ? 'block' : 'hidden'} mt-4 pt-4 border-t border-slate-100`}>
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
                                <span className={labelCls}>Company</span>
                                <ComboBox
                                    value={filters.company}
                                    placeholder="Search or select company..."
                                    options={companyOptions}
                                    emptyText="No company found"
                                    onType={(v) => setF({ company: v, companyContact: '' })}
                                    onPick={(o) => setF({ company: o.value.businessName, companyContact: o.value.contactNumber || '' })}
                                    onClear={() => setF({ company: '', companyContact: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Invoice Number</span>
                                <ComboBox
                                    value={filters.invoiceNo}
                                    placeholder="Search or select invoice..."
                                    options={invoiceOptions}
                                    emptyText="No invoice found"
                                    onType={(v) => setF({ invoiceNo: v })}
                                    onPick={(o) => setF({ invoiceNo: o.value.invoiceNo || '' })}
                                    onClear={() => setF({ invoiceNo: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Receive Status</span>
                                <SelectBox value={filters.status} options={receiveOptions} onChange={(v) => setF({ status: v })} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Due Status</span>
                                <SelectBox value={filters.dueStatus} options={dueOptions} onChange={(v) => setF({ dueStatus: v })} placeholder="All" />
                            </div>
                            <div className="relative" ref={extraRef}>
                                <span className={labelCls}>Extra</span>
                                <button
                                    type="button"
                                    onClick={() => setIsExtraOpen((p) => !p)}
                                    className={`${inputCls} flex items-center justify-between gap-2 text-left cursor-pointer`}
                                >
                                    <span className="truncate">
                                        {extraFilter.length === 0 ? 'All' : extraFilter.join(', ')}
                                    </span>
                                    <FaChevronDown size={10} className={`shrink-0 transition-transform ${isExtraOpen ? 'rotate-180' : ''}`} />
                                </button>
                                {isExtraOpen && (
                                    <div className="absolute z-40 left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg py-1">
                                        {EXTRA_OPTIONS.map((opt) => (
                                            <label key={opt} className="flex items-center gap-2.5 px-3 h-10 hover:bg-brand-50 cursor-pointer text-sm font-medium text-slate-700">
                                                <input type="checkbox" checked={extraFilter.includes(opt)} onChange={() => handleToggleExtra(opt)} className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                                {opt}
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Summary */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                            <Pill tone={isSelectionMode ? 'rose' : 'brand'}>{isSelectionMode ? 'Selected' : 'Showing'}</Pill>
                            <span className="text-sm text-slate-600">
                                Rows: <b className="text-slate-800">{summaryRows.length}</b>
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {isSelectionMode && (
                                <button type="button" onClick={() => setSelectedIds([])} className="h-9 px-3 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                                    Clear Selection
                                </button>
                            )}
                            <button type="button" onClick={() => setIsSummaryOpen((p) => !p)} className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer">
                                {isSummaryOpen ? 'Hide Details' : 'Show Details'}
                                <FaChevronDown size={10} className={`transition-transform ${isSummaryOpen ? 'rotate-180' : ''}`} />
                            </button>
                        </div>
                    </div>

                    {isSummaryOpen && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-3">
                            <div className="rounded-xl border border-slate-200 overflow-hidden">
                                <div className="px-3 py-1.5 bg-brand-50 text-brand-700 text-[11px] font-bold uppercase tracking-wide">Main Product</div>
                                <div className="grid grid-cols-1 sm:grid-cols-2">
                                    <div className="p-3 space-y-1.5">
                                        <Line label="Total Qty" value={fmt(totalMainQty)} cls="text-brand-700" />
                                        <Line label="Total Amount" value={`৳${fmt(totalPayable)}`} cls="text-brand-700" />
                                        <Line label="Paid Amount" value={`৳${fmt(totalPaid)}`} cls="text-emerald-600" />
                                        <Line label="Due Amount" value={`৳${fmt(totalDue)}`} cls="text-rose-600" />
                                        <Line label="Free Qty" value={fmt(totalMainFreeQty)} cls="text-emerald-600" />
                                    </div>
                                    <div className="p-3 space-y-1.5 bg-orange-50/60 border-t sm:border-t-0 sm:border-l border-dashed border-orange-200">
                                        <p className="text-[10px] font-bold uppercase text-orange-600">↩ Returned</p>
                                        <Line label="Qty" value={fmt(retMainQty)} cls="text-orange-600" />
                                        <Line label="Free Qty" value={fmt(retMainFree)} cls="text-emerald-600" />
                                        <Line label="Amount" value={`৳${fmt(retMainAmount)}`} cls="text-orange-600" />
                                    </div>
                                </div>
                            </div>
                            <div className="rounded-xl border border-slate-200 overflow-hidden">
                                <div className="px-3 py-1.5 bg-amber-50 text-amber-700 text-[11px] font-bold uppercase tracking-wide">Others Free</div>
                                <div className="grid grid-cols-1 sm:grid-cols-2">
                                    <div className="p-3 space-y-1.5">
                                        <Line label="Order Qty" value={fmt(totalOthersFreeQty)} cls="text-amber-600" />
                                    </div>
                                    <div className="p-3 space-y-1.5 bg-orange-50/60 border-t sm:border-t-0 sm:border-l border-dashed border-orange-200">
                                        <p className="text-[10px] font-bold uppercase text-orange-600">↩ Returned</p>
                                        <Line label="Qty" value={fmt(retOthersQty)} cls="text-orange-600" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    {loading ? (
                        <ListSkeleton />
                    ) : filteredPurchases.length === 0 ? (
                        <Empty text="No purchases found!" />
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentPurchases.map((item, index) => {
                                    const sel = selectedIds.includes(item._id);
                                    const tags = extraTags(item);
                                    const rec = isReceived(item);
                                    return (
                                        <div
                                            key={item._id || index}
                                            className={`relative rounded-xl border pl-3 pr-2 py-2 shadow-sm ${sel ? 'border-brand-300 bg-brand-50/60' : 'border-slate-200 bg-white'}`}
                                        >
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${rec ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                            <div className="flex items-center gap-2 min-w-0 mb-1">
                                                <input
                                                    type="checkbox"
                                                    checked={sel}
                                                    onChange={() => handleSelectRow(item._id)}
                                                    aria-label="Select row"
                                                    className="shrink-0 w-4 h-4 accent-brand-600 cursor-pointer"
                                                />
                                                <p className="shrink-0 max-w-[68%] font-bold text-[13px] text-brand-700 truncate leading-tight">{item.company}{companyPhone(item) ? <span className="ml-1 text-[10px] font-semibold text-slate-400">({companyPhone(item)})</span> : null}</p>
                                                <span className="ml-auto min-w-[28px] truncate text-[10px] font-semibold text-slate-600 bg-slate-100 rounded-full px-1.5 py-px leading-tight">
                                                    #{item.invoiceNo}
                                                </span>
                                                <RowMenu compact items={menuItems(item)} />
                                            </div>
                                            <div className="flex items-stretch gap-2">
                                                {/* Left: info */}
                                                <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="text-[10.5px] text-slate-500 leading-snug truncate min-w-0">
                                                            <span className="uppercase text-slate-400 text-[9px]">Pur: </span>
                                                            <span className="font-normal">{item.purchaseDate || 'N/A'}</span>
                                                        </p>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                        <span className="uppercase text-slate-400 text-[9px]">Rec: </span>
                                                        <span className="font-normal">{item.receiveDate || <span className="text-amber-600 font-normal">Not Received</span>}</span>
                                                    </p>
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        {tags.length > 0 && <ExtraDropdown tags={tags} compact />}
                                                        <span
                                                            className={`shrink-0 px-1.5 py-px rounded-full text-[9px] font-bold leading-tight ${rec ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
                                                        >
                                                            {statusLabel(item)}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Right: checkbox + actions, total, paid */}
                                                <div className="shrink-0 w-[116px] flex flex-col items-end justify-end gap-1.5">

                                                    <div className="w-full space-y-px">
                                                        <div className="flex items-center justify-between rounded-md bg-brand-50 px-1.5 py-0.5">
                                                            <span className="text-[9px] font-bold text-brand-400">TOTAL</span>
                                                            <span className="text-[11px] font-bold text-brand-700">৳{item.payableAmount}</span>
                                                        </div>
                                                        <div className="flex items-center justify-between rounded-md bg-slate-50 px-1.5 py-0.5">
                                                            <span className="text-[9px] font-bold text-slate-400">PAID</span>
                                                            <span className="text-[10.5px]">{renderPaid(item)}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="block w-full min-w-0 overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-xs [&_th]:!text-center [&_td]:!text-center [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                                    <thead className="bg-slate-50 text-slate-600 uppercase tracking-wide">
                                        <tr>
                                            <th className="w-10 px-3 py-3 text-center">
                                                <input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} aria-label="Select all" className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                            </th>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Company</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Total</th>
                                            <th className="px-3 py-3">Paid (Due)</th>
                                            <th className="px-3 py-3">Extra</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-3 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {currentPurchases.map((item, index) => {
                                            const sel = selectedIds.includes(item._id);
                                            const phone = companyPhone(item);
                                            return (
                                                <tr key={item._id || index} className={`align-middle ${sel ? 'bg-brand-50/60' : 'hover:bg-slate-50'}`}>
                                                    <td className="px-3 py-3 text-center">
                                                        <input type="checkbox" checked={sel} onChange={() => handleSelectRow(item._id)} aria-label="Select row" className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <div className="flex items-center justify-center gap-1 text-[11px] text-orange-600 font-semibold">
                                                            <FaClock className="text-orange-500" size={10} />
                                                            Pur: {item.purchaseDate || 'N/A'}
                                                        </div>
                                                        <div className={`text-[11px] font-semibold mt-0.5 ${item.receiveDate ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                            {item.receiveDate ? `Rec: ${item.receiveDate}` : 'Not Rec'}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 font-bold text-slate-800">
                                                        {item.company}
                                                        {phone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <span className="inline-block bg-brand-50 text-brand-700 px-2 py-1 rounded-lg text-xs font-semibold">{item.invoiceNo}</span>
                                                    </td>
                                                    <td className="px-3 py-3 font-bold text-brand-700">৳{item.payableAmount}</td>
                                                    <td className="px-3 py-3">{renderPaid(item)}</td>
                                                    <td className="px-3 py-3">
                                                        <ExtraDropdown tags={extraTags(item)} />
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <Pill tone={isReceived(item) ? 'green' : 'slate'}>{statusLabel(item)}</Pill>
                                                    </td>
                                                    <td className="px-3 py-3 text-center">
                                                        <RowMenu items={menuItems(item)} />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <Pager
                                page={currentPage}
                                totalPages={totalPages}
                                onChange={handlePageChange}
                                from={indexOfFirstItem + 1}
                                to={Math.min(indexOfLastItem, filteredPurchases.length)}
                                total={filteredPurchases.length}
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Purchase;