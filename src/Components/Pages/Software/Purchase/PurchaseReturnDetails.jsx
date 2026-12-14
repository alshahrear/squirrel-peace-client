import React, { useEffect, useState, useRef } from 'react';
import { getPurchaseItemCostPerPcs } from '../../Software/Inventory/Stock/StockBatch';
import useCan from '../../../../hooks/useCan';
import useDraftState, { clearDraft } from '../../../../hooks/useDraftState';
import { highlightField } from '../../../../hooks/fieldHighlight';
import toast from 'react-hot-toast';
import { DateInput } from '../Product/ProductUi';
import { inputCls, labelCls } from './PurchaseUi';
import { labelToISO } from './purchaseDate';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
    ArrowLeft,
    PackageX,
    RotateCcw,
    ChevronDown
} from 'lucide-react';

const compactCls = `${inputCls} !py-1.5 !text-xs sm:!text-[13px] !rounded-lg`;
const NO_SPIN = '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
const CELL = 'py-2 px-1.5 align-top';
const CELL_TXT = 'pt-3.5 pb-2 px-1.5 align-top';

const QtyField = ({ label, value, onChange, disabled = false, green = false, sub = false }) => {
    const box = green
        ? 'border-emerald-200 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100'
        : 'border-slate-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100';
    const chip = sub
        ? 'bg-slate-100 text-slate-600 border-slate-200'
        : green
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-brand-50 text-brand-700 border-brand-100';
    return (
        <div className={`flex items-stretch min-w-0 rounded-lg border overflow-hidden ${box} ${disabled ? 'bg-slate-100 opacity-60' : 'bg-white'}`}>
            <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={value}
                disabled={disabled}
                onChange={(e) => onChange(e.target.value)}
                className={`w-full min-w-[5ch] px-1 sm:px-2 py-1.5 bg-transparent text-xs sm:text-[13px] text-center outline-none disabled:cursor-not-allowed ${NO_SPIN}`}
            />
            <span title={label} className={`shrink-0 max-w-[48%] truncate px-1.5 flex items-center border-l text-[11px] sm:text-xs font-semibold select-none ${chip}`}>
                {label}
            </span>
        </div>
    );
};

const SelectBox = ({ value, options, onChange, placeholder = 'Select', disabled = false }) => {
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
                disabled={disabled}
                onClick={() => setOpen((v) => !v)}
                className={`${compactCls} flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
            >
                <span className={`truncate ${cur ? 'text-slate-800' : 'text-slate-500'}`}>{cur ? cur.label : placeholder}</span>
                <ChevronDown size={14} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 max-h-60 overflow-y-auto">
                    {options.length === 0 ? (
                        <div className="px-3 py-3 text-sm text-slate-400 text-center">No option found</div>
                    ) : (
                        options.map((o) => (
                            <div
                                key={o.value}
                                onClick={() => {
                                    onChange(o.value);
                                    setOpen(false);
                                }}
                                className={`px-3 py-1.5 text-[13px] font-semibold cursor-pointer border-b border-slate-100 last:border-none hover:bg-brand-50 ${value === o.value ? 'bg-brand-50 text-brand-700' : 'text-slate-800'}`}
                            >
                                {o.label}
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};

const PurchaseReturnDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const editReturnId = searchParams.get('returnId');
    const isEditMode = !!editReturnId;
    const { canAdd: canAddReturn, canEdit: canEditReturn } = useCan('purchase_return');
    const [loading, setLoading] = useState(true);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [notFound, setNotFound] = useState(false);

    // Return Date (default: আজকের তারিখ, চাইলে পরিবর্তন করা যাবে)
    const getFormattedToday = () =>
        new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const draftKey = `purchaseReturnForm:${id}:${editReturnId || 'new'}`;
    const [draft, setDraft] = useDraftState(draftKey, () => ({
        ready: false,
        returnInputs: [],
        returnPrices: [],
        freeReturnInputs: [],
        returnNote: '',
        returnDate: getFormattedToday(),
        paymentOpen: false,
        paymentAmount: '',
        paymentAmountTouched: false,
        paymentAccountType: '',
        selectedAccountKey: '',
        paymentNote: '',
    }));
    const skipPrefill = useRef(draft.ready);
    const {
        returnInputs, returnPrices, freeReturnInputs, returnNote, returnDate,
        paymentOpen, paymentAmount, paymentAmountTouched, paymentAccountType, selectedAccountKey, paymentNote,
    } = draft;
    const setField = (key) => (v) => setDraft((d) => ({ ...d, [key]: typeof v === 'function' ? v(d[key]) : v }));
    const setReturnInputs = setField('returnInputs');
    const setReturnPrices = setField('returnPrices');
    const setFreeReturnInputs = setField('freeReturnInputs');
    const setReturnNote = setField('returnNote');
    const setReturnDate = setField('returnDate');
    const setPaymentOpen = setField('paymentOpen');
    const setPaymentAmount = setField('paymentAmount');
    const setPaymentAmountTouched = setField('paymentAmountTouched');
    const setPaymentAccountType = setField('paymentAccountType');
    const setSelectedAccountKey = setField('selectedAccountKey');
    const setPaymentNote = setField('paymentNote');
    const returnDateInputRef = useRef(null);

    const handleReturnDateChange = (e) => {
        const rawDate = e.target.value;
        if (rawDate) {
            const [year, month, day] = rawDate.split('-');
            const formatted = new Date(year, month - 1, day).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
            setReturnDate(formatted);
        }
    };

    // ---------------- Payment (optional, default collapsed) ----------------
    const [investments, setInvestments] = useState([]);

    const [submitting, setSubmitting] = useState(false);
    const [stockBatches, setStockBatches] = useState([]);
    const [salesList, setSalesList] = useState([]);
    const [bulkReturnList, setBulkReturnList] = useState([]);
    const [salesBulkList, setSalesBulkList] = useState([]);
    const [damageList, setDamageList] = useState([]);
    const [adjustmentList, setAdjustmentList] = useState([]);
    const setToast = () => { };

    const showToast = (message, type = 'success') => {
        type === 'error' ? toast.error(message) : toast.success(message);
        setTimeout(() => {
            setToast({ show: false, message: '', type: '' });
        }, 3500);
    };

    // --------------------------------------------------
    // Number ke sobsomoy 2 digit porjonto Round korar Helper
    // --------------------------------------------------
    const roundTo2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

    useEffect(() => {
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/purchase/${id}`)
            .then((res) => res.json())
            .then((data) => {
                if (data && data._id) {
                    setSelectedInvoice(data);

                    if (!skipPrefill.current) {
                        setDraft((d) => ({ ...d, ready: true }));

                        // Edit Mode hole matching return entry theke value prefill korbe
                        const editingEntry = editReturnId
                            ? (data.returnHistory || []).find((ret) => ret.returnId === editReturnId)
                            : null;
                        setReturnNote(editingEntry?.returnNote || '');
                        setReturnDate(editingEntry?.returnDate || getFormattedToday());

                        // Edit mode e age payment thakle prefill + open
                        const savedPay = editingEntry?.payment;
                        if (savedPay) {
                            setPaymentOpen(true);
                            setPaymentAmount(savedPay.amount ?? '');
                            setPaymentAmountTouched(true);
                            setPaymentAccountType(savedPay.method || '');
                            setPaymentNote(savedPay.note || '');
                            const spa = savedPay.account || {};
                            if (savedPay.method === 'Bank') {
                                setSelectedAccountKey(`${spa.bankName}-${spa.accountNumber}-${spa.accountBranch}`);
                            } else if (savedPay.method === 'Mobile Banking') {
                                setSelectedAccountKey(`${spa.accountName}-${spa.accountNumber}`);
                            } else {
                                setSelectedAccountKey('cash');
                            }
                        } else {
                            setPaymentOpen(false);
                            setPaymentAmount('');
                            setPaymentAmountTouched(false);
                            setPaymentAccountType('');
                            setSelectedAccountKey('');
                            setPaymentNote('');
                        }

                        setReturnInputs(
                            (data.items || []).map((item) => {
                                if (editingEntry) {
                                    const found = editingEntry.items?.find((it) => it.productId === item.productId);
                                    if (found) {
                                        return {
                                            rtUnitQty: Number(found.returnUnitQty) || 0,
                                            rtPcsQty: Number(found.returnPcsQty) || 0,
                                            rtSubQty: Number(found.returnSubQty) || 0,
                                            rtFreeSubQty: Number(found.returnFreeSubQty) || 0,
                                            rtFreeUnitQty: Number(found.returnFreeUnitQty) || 0,
                                            rtFreePcsQty: Number(found.returnFreePcsQty) || 0,
                                        };
                                    }
                                }
                                return { rtUnitQty: 0, rtSubQty: 0, rtPcsQty: 0, rtFreeUnitQty: 0, rtFreeSubQty: 0, rtFreePcsQty: 0 };
                            })
                        );

                        // Cost StockBatch.jsx er central function theke ashche
                        setReturnPrices(
                            (data.items || []).map((item) => {
                                const found = editingEntry?.items?.find((it) => it.productId === item.productId);
                                const savedQty = Number(found?.returnTotalQty) || 0;
                                if (found && savedQty > 0) return roundTo2((Number(found.returnAmount) || 0) / savedQty);
                                return getPurchaseItemCostPerPcs(data, item);
                            })
                        );

                        setFreeReturnInputs(
                            (data.freeItems || []).map((item) => {
                                if (editingEntry) {
                                    const found = editingEntry.freeItems?.find((it) => it.productId === item.productId);
                                    if (found) {
                                        return {
                                            rtUnitQty: Number(found.returnUnitQty) || 0,
                                            rtSubQty: Number(found.returnSubQty) || 0,
                                            rtPcsQty: Number(found.returnPcsQty) || 0,
                                        };
                                    }
                                }
                                return { rtUnitQty: 0, rtSubQty: 0, rtPcsQty: 0 };
                            })
                        );


                    }
                } else {
                    setNotFound(true);
                }
                skipPrefill.current = false;
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error fetching purchase data:', err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id, editReturnId]);

    // --------------------------------------------------
    // 1 Unit = koto PCS, item er original purchase data theke ber kora
    // --------------------------------------------------
    // stock-purchase batch gulo anbe
    useEffect(() => {
        fetch('http://localhost:5000/stock-purchase')
            .then((res) => res.json())
            .then((data) => setStockBatches(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching stock:', error));

        fetch('http://localhost:5000/sales')
            .then((res) => res.json())
            .then((data) => setSalesList(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching sales:', error));

        fetch('http://localhost:5000/purchase-bulk-return')
            .then((res) => res.json())
            .then((data) => setBulkReturnList(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching bulk returns:', error));

        fetch('http://localhost:5000/sales-bulk-return')
            .then((res) => res.json())
            .then((data) => setSalesBulkList(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching sales bulk returns:', error));

        fetch('http://localhost:5000/sales-damage')
            .then((res) => res.json())
            .then((data) => setDamageList(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching damages:', error));

        fetch('http://localhost:5000/stock-adjustment')
            .then((res) => res.json())
            .then((data) => setAdjustmentList(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching adjustments:', error));
    }, [id]);

    // Investment accounts (Payment section er jonno)
    useEffect(() => {
        fetch('http://localhost:5000/investment')
            .then((res) => res.json())
            .then((data) => setInvestments(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching investments:', error));
    }, []);

    // Ei purchase er ei product er stock a ekhon koto ache (sales e bikri howa bad diye)
    // = batch.availableQty - onno return entry gulor qty (nijer edit entry bad)
    const getStockAvail = (item, isFree = false) => {
        const batch = stockBatches.find(
            (b) =>
                String(b.purchaseId) === String(id) &&
                String(b.productId) === String(item.productId) &&
                (b.isFreeProduct === true) === isFree
        );
        if (!batch) return Infinity;

        let other = 0;
        (selectedInvoice?.returnHistory || []).forEach((ret) => {
            if (isEditMode && ret.returnId === editReturnId) return;
            if (isFree) {
                const f = ret.freeItems?.find((it) => it.productId === item.productId);
                if (f) other += Number(f.returnTotalQty) || 0;
            } else {
                const f = ret.items?.find((it) => it.productId === item.productId);
                if (f) other += (Number(f.returnTotalQty) || 0) + (Number(f.returnFreeTotalQty ?? f.returnFreeQty) || 0);
            }
        });
        return Math.max((Number(batch.availableQty) || 0) - other, 0);
    };

    // Sales er por ei batch a Main ar Free alada alada koto available ache
    const getStockSplit = (item, isFree = false) => {
        const batch = stockBatches.find(
            (b) =>
                String(b.purchaseId) === String(id) &&
                String(b.productId) === String(item.productId) &&
                (b.isFreeProduct === true) === isFree
        );
        if (!batch) return { paid: Infinity, free: Infinity };

        // Onno return entry gulor qty (nijer edit entry bad)
        let otherPaid = 0;
        let otherFree = 0;
        (selectedInvoice?.returnHistory || []).forEach((ret) => {
            if (isEditMode && ret.returnId === editReturnId) return;
            if (isFree) {
                const f = ret.freeItems?.find((it) => it.productId === item.productId);
                if (f) otherFree += Number(f.returnTotalQty) || 0;
            } else {
                const f = ret.items?.find((it) => it.productId === item.productId);
                if (f) {
                    otherPaid += Number(f.returnTotalQty) || 0;
                    otherFree += Number(f.returnFreeTotalQty ?? f.returnFreeQty) || 0;
                }
            }
        });

        // Sales theke ei batch er Main / Free / Others sold (customer return bad diye)
        const sold = { paid: 0, free: 0 };
        salesList.forEach((s) =>
            (s.stockAllocations || []).forEach((a) => {
                if (String(a.batchId) !== String(batch._id)) return;
                const net = Math.max((Number(a.qty) || 0) - (Number(a.returned) || 0), 0);
                const pool = a.pool || ((a.kind || 'main') === 'main' ? 'paid' : 'free');
                sold[pool] += net;
            })
        );

        // Sales bulk return (customer return) => stock plus
        salesBulkList.forEach((r) =>
            (r.stockAllocations || []).forEach((a) => {
                if (String(a.batchId) !== String(batch._id)) return;
                sold[a.pool === 'paid' ? 'paid' : 'free'] -= Number(a.qty) || 0;
            })
        );

        // Damage => stock minus
        damageList.forEach((d) =>
            (d.stockAllocations || []).forEach((a) => {
                if (String(a.batchId) !== String(batch._id)) return;
                sold[a.pool === 'paid' ? 'paid' : 'free'] += Number(a.qty) || 0;
            })
        );

        // Adjustment (In = plus, Out = minus)
        adjustmentList.forEach((r) =>
            (r.stockAllocations || []).forEach((a) => {
                if (String(a.batchId) !== String(batch._id)) return;
                sold[a.pool === 'paid' ? 'paid' : 'free'] += (a.direction === 'out' ? 1 : -1) * (Number(a.qty) || 0);
            })
        );

        // Bulk return theke ei batch er koto qty gese
        bulkReturnList.forEach((r) =>
            (r.stockAllocations || []).forEach((a) => {
                if (String(a.batchId) !== String(batch._id)) return;
                const q = Number(a.qty) || 0;
                if (a.pool === 'paid') otherPaid += q;
                else otherFree += q;
            })
        );

        const curPaid = Math.max((Number(batch.paidQty) || 0) - otherPaid, 0);
        const curFree = Math.max((Number(batch.freeQty) || 0) - otherFree, 0);

        if (isFree) {
            return { paid: 0, free: Math.max(curFree - (sold.paid + sold.free), 0) };
        }
        // pool onujayi hisab, tai alada overflow hisab lagbe na
        return {
            paid: Math.max(curPaid - sold.paid, 0),
            free: Math.max(curFree - sold.free, 0),
        };
    };

    const getPcsPerSub = (item) => (item.parentMode === true ? Number(item.pcsPerSub) || 0 : 0);

    const getPcsPerUnit = (item) => {
        if (Number(item.pcsPerUnit) > 0) return Number(item.pcsPerUnit);
        const unitQtyNum = Number(item.unitQty) || 0;
        const pcsQtyNum = Number(item.pcsQty) || 0;
        const totalPcsNum = Number(item.totalPcs) || 0;
        if (unitQtyNum > 0) {
            const perUnit = (totalPcsNum - pcsQtyNum) / unitQtyNum;
            return perUnit > 0 ? perUnit : 0;
        }
        return 0;
    };

    // --------------------------------------------------
    // 1 Free Unit = koto Free PCS
    // --------------------------------------------------
    const getFreePcsPerUnit = (item) => {
        if (Number(item.pcsPerUnit) > 0) return Number(item.pcsPerUnit);
        const freeUnitQtyNum = Number(item.freeUnitQty) || 0;
        const freePcsQtyNum = Number(item.freePcsQty) || 0;
        const freeTotalQtyNum = Number(item.freeTotalQty ?? item.freeQty) || 0;
        if (freeUnitQtyNum > 0) {
            const perUnit = (freeTotalQtyNum - freePcsQtyNum) / freeUnitQtyNum;
            return perUnit > 0 ? perUnit : 0;
        }
        return 0;
    };

    // --------------------------------------------------
    // Age koto Total RT Qty return kora hoyeche (returnHistory theke)
    // --------------------------------------------------
    const getReturnedQtyForProduct = (productId) => {
        if (!selectedInvoice?.returnHistory) return 0;
        return selectedInvoice.returnHistory.reduce((sum, ret) => {
            if (isEditMode && ret.returnId === editReturnId) return sum; // nijer entry bad diye hisab hobe
            const found = ret.items?.find((it) => it.productId === productId);
            return sum + (found ? Number(found.returnTotalQty) || 0 : 0);
        }, 0);
    };

    // --------------------------------------------------
    // Age koto Free Qty return kora hoyeche (returnHistory theke)
    // --------------------------------------------------
    const getReturnedFreeQtyForProduct = (productId) => {
        if (!selectedInvoice?.returnHistory) return 0;
        return selectedInvoice.returnHistory.reduce((sum, ret) => {
            if (isEditMode && ret.returnId === editReturnId) return sum; // nijer entry bad diye hisab hobe
            const found = ret.items?.find((it) => it.productId === productId);
            return sum + (found ? Number(found.returnFreeTotalQty ?? found.returnFreeQty) || 0 : 0);
        }, 0);
    };
    const getRemainingQty = (item) => {
        const returned = getReturnedQtyForProduct(item.productId);
        return Math.min(Math.max(Number(item.totalPcs || 0) - returned, 0), getStockSplit(item, false).paid);
    };

    const getFreeRemainingQty = (item) => {
        const returned = getReturnedFreeQtyForProduct(item.productId);
        return Math.min(Math.max(Number(item.freeTotalQty ?? item.freeQty ?? 0) - returned, 0), getStockSplit(item, false).free);
    };

    const getTotalRtQty = (index, item) => {
        const pcsPerUnit = getPcsPerUnit(item);
        const rtUnitQty = Number(returnInputs[index]?.rtUnitQty) || 0;
        const rtSubQty = Number(returnInputs[index]?.rtSubQty) || 0;
        const rtPcsQty = Number(returnInputs[index]?.rtPcsQty) || 0;
        return rtUnitQty * pcsPerUnit + rtSubQty * getPcsPerSub(item) + rtPcsQty;
    };

    const getTotalRtFreeQty = (index, item) => {
        const freePcsPerUnit = getFreePcsPerUnit(item);
        const rtFreeUnitQty = Number(returnInputs[index]?.rtFreeUnitQty) || 0;
        const rtFreeSubQty = Number(returnInputs[index]?.rtFreeSubQty) || 0;
        const rtFreePcsQty = Number(returnInputs[index]?.rtFreePcsQty) || 0;
        return rtFreeUnitQty * freePcsPerUnit + rtFreeSubQty * getPcsPerSub(item) + rtFreePcsQty;
    };


    // --------------------------------------------------
    // Others Free Product — 1 Unit = koto PCS
    // --------------------------------------------------
    const getFreeItemPcsPerUnit = (item) => {
        if (Number(item.pcsPerUnit) > 0) return Number(item.pcsPerUnit);
        const unitQtyNum = Number(item.unitQty) || 0;
        const pcsQtyNum = Number(item.pcsQty) || 0;
        const totalQtyNum = Number(item.totalQty) || 0;
        if (unitQtyNum > 0) {
            const perUnit = (totalQtyNum - pcsQtyNum) / unitQtyNum;
            return perUnit > 0 ? perUnit : 0;
        }
        return 0;
    };

    // Others Free Product — age koto Total RT Qty return kora hoyeche
    const getReturnedFreeItemQtyForProduct = (productId) => {
        if (!selectedInvoice?.returnHistory) return 0;
        return selectedInvoice.returnHistory.reduce((sum, ret) => {
            if (isEditMode && ret.returnId === editReturnId) return sum;
            const found = ret.freeItems?.find((it) => it.productId === productId);
            return sum + (found ? Number(found.returnTotalQty) || 0 : 0);
        }, 0);
    };

    const getFreeItemRemainingQty = (item) => {
        const returned = getReturnedFreeItemQtyForProduct(item.productId);
        return Math.min(Math.max(Number(item.totalQty || 0) - returned, 0), getStockSplit(item, true).free);
    };

    const getFreeItemTotalRtQty = (index, item) => {
        const pcsPerUnit = getFreeItemPcsPerUnit(item);
        const rtUnitQty = Number(freeReturnInputs[index]?.rtUnitQty) || 0;
        const rtSubQty = Number(freeReturnInputs[index]?.rtSubQty) || 0;
        const rtPcsQty = Number(freeReturnInputs[index]?.rtPcsQty) || 0;
        return rtUnitQty * pcsPerUnit + rtSubQty * getPcsPerSub(item) + rtPcsQty;
    };



    const getReturnAmount = (index, item) => {
        const totalRtQty = getTotalRtQty(index, item);
        const price = returnPrices[index] !== undefined ? Number(returnPrices[index]) || 0 : (Number(item.buyPrice) || 0);
        return roundTo2(totalRtQty * price);
    };


    // --------------------------------------------------
    // RT Qty (Unit) Change
    // --------------------------------------------------
    const handleRtUnitQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return; // ঘরে শুধু পূর্ণসংখ্যা, দশমিক নেওয়া হবে না
        const pcsPerUnit = getPcsPerUnit(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const remaining = getRemainingQty(item);
        const currentPcsQty = (Number(returnInputs[index]?.rtPcsQty) || 0) + (Number(returnInputs[index]?.rtSubQty) || 0) * getPcsPerSub(item);
        const total = val * pcsPerUnit + currentPcsQty;

        if (total > remaining) {
            const maxVal = pcsPerUnit > 0 ? Math.floor((remaining - currentPcsQty) / pcsPerUnit) : 0;
            val = Math.max(0, maxVal);
        }

        setReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtUnitQty: val };
            return updated;
        });
    };

    // --------------------------------------------------
    // PCS Qty Change
    // --------------------------------------------------
    const handleRtSubQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return;
        const pcsPerSub = getPcsPerSub(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const remaining = getRemainingQty(item);
        const others =
            (Number(returnInputs[index]?.rtUnitQty) || 0) * getPcsPerUnit(item) +
            (Number(returnInputs[index]?.rtPcsQty) || 0);
        const maxVal = pcsPerSub > 0 ? Math.floor(Math.max(0, remaining - others) / pcsPerSub) : 0;
        if (val > maxVal) val = maxVal;

        setReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtSubQty: val };
            return updated;
        });
    };

    const handleRtPcsQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return; // ঘরে শুধু পূর্ণসংখ্যা, দশমিক নেওয়া হবে না
        const pcsPerUnit = getPcsPerUnit(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const remaining = getRemainingQty(item);
        const currentUnitQty = Number(returnInputs[index]?.rtUnitQty) || 0;
        const unitPortion = currentUnitQty * pcsPerUnit + (Number(returnInputs[index]?.rtSubQty) || 0) * getPcsPerSub(item);
        const maxPcs = Math.max(0, remaining - unitPortion);

        if (val > maxPcs) val = maxPcs;

        setReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtPcsQty: val };
            return updated;
        });
    };

    // --------------------------------------------------
    // RT Free Qty Change
    // --------------------------------------------------
    const handleRtFreeUnitQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return; // ঘরে শুধু পূর্ণসংখ্যা, দশমিক নেওয়া হবে না
        const freePcsPerUnit = getFreePcsPerUnit(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const freeRemaining = getFreeRemainingQty(item);
        const currentFreePcsQty = (Number(returnInputs[index]?.rtFreePcsQty) || 0) + (Number(returnInputs[index]?.rtFreeSubQty) || 0) * getPcsPerSub(item);
        const total = val * freePcsPerUnit + currentFreePcsQty;

        if (total > freeRemaining) {
            const maxVal = freePcsPerUnit > 0 ? Math.floor((freeRemaining - currentFreePcsQty) / freePcsPerUnit) : 0;
            val = Math.max(0, maxVal);
        }

        setReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtFreeUnitQty: val };
            return updated;
        });
    };

    const handleRtFreeSubQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return;
        const pcsPerSub = getPcsPerSub(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const freeRemaining = getFreeRemainingQty(item);
        const others =
            (Number(returnInputs[index]?.rtFreeUnitQty) || 0) * getFreePcsPerUnit(item) +
            (Number(returnInputs[index]?.rtFreePcsQty) || 0);
        const maxVal = pcsPerSub > 0 ? Math.floor(Math.max(0, freeRemaining - others) / pcsPerSub) : 0;
        if (val > maxVal) val = maxVal;

        setReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtFreeSubQty: val };
            return updated;
        });
    };

    const handleRtFreePcsQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return; // ঘরে শুধু পূর্ণসংখ্যা, দশমিক নেওয়া হবে না
        const freePcsPerUnit = getFreePcsPerUnit(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const freeRemaining = getFreeRemainingQty(item);
        const currentFreeUnitQty = Number(returnInputs[index]?.rtFreeUnitQty) || 0;
        const unitPortion = currentFreeUnitQty * freePcsPerUnit + (Number(returnInputs[index]?.rtFreeSubQty) || 0) * getPcsPerSub(item);
        const maxPcs = Math.max(0, freeRemaining - unitPortion);

        if (val > maxPcs) val = maxPcs;

        setReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtFreePcsQty: val };
            return updated;
        });
    };

    // --------------------------------------------------
    // Item Discount Change
    // --------------------------------------------------
    // --------------------------------------------------
    // Others Free Product — RT Qty (Unit) Change
    // --------------------------------------------------
    const handleFreeRtUnitQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return;
        const pcsPerUnit = getFreeItemPcsPerUnit(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const remaining = getFreeItemRemainingQty(item);
        const currentPcsQty = (Number(freeReturnInputs[index]?.rtPcsQty) || 0) + (Number(freeReturnInputs[index]?.rtSubQty) || 0) * getPcsPerSub(item);
        const total = val * pcsPerUnit + currentPcsQty;

        if (total > remaining) {
            const maxVal = pcsPerUnit > 0 ? Math.floor((remaining - currentPcsQty) / pcsPerUnit) : 0;
            val = Math.max(0, maxVal);
        }

        setFreeReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtUnitQty: val };
            return updated;
        });
    };

    // Others Free Product — RT PCS Qty Change
    const handleFreeRtSubQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return;
        const pcsPerSub = getPcsPerSub(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const remaining = getFreeItemRemainingQty(item);
        const others =
            (Number(freeReturnInputs[index]?.rtUnitQty) || 0) * getFreeItemPcsPerUnit(item) +
            (Number(freeReturnInputs[index]?.rtPcsQty) || 0);
        const maxVal = pcsPerSub > 0 ? Math.floor(Math.max(0, remaining - others) / pcsPerSub) : 0;
        if (val > maxVal) val = maxVal;

        setFreeReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtSubQty: val };
            return updated;
        });
    };

    const handleFreeRtPcsQtyChange = (index, value, item) => {
        if (value !== '' && !/^\d*$/.test(value)) return;
        const pcsPerUnit = getFreeItemPcsPerUnit(item);
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        const remaining = getFreeItemRemainingQty(item);
        const currentUnitQty = Number(freeReturnInputs[index]?.rtUnitQty) || 0;
        const unitPortion = currentUnitQty * pcsPerUnit + (Number(freeReturnInputs[index]?.rtSubQty) || 0) * getPcsPerSub(item);
        const maxPcs = Math.max(0, remaining - unitPortion);

        if (val > maxPcs) val = maxPcs;

        setFreeReturnInputs((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], rtPcsQty: val };
            return updated;
        });
    };



    const handleReturnPriceChange = (index, value) => {
        if (value !== '' && !/^\d*\.?\d{0,2}$/.test(value)) return; // পয়েন্টের পর সর্বোচ্চ ২ ডিজিট
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;

        setReturnPrices((prev) => {
            const updated = [...prev];
            updated[index] = val;
            return updated;
        });
    };



    const totalReturnPcs = selectedInvoice
        ? selectedInvoice.items.reduce((sum, item, index) => sum + getTotalRtQty(index, item), 0)
        : 0;

    const totalReturnFreeQty = selectedInvoice
        ? selectedInvoice.items.reduce((sum, item, index) => sum + getTotalRtFreeQty(index, item), 0)
        : 0;

    const totalReturnAmount = selectedInvoice
        ? roundTo2(selectedInvoice.items.reduce((sum, item, index) => sum + getReturnAmount(index, item), 0))
        : 0;

    const totalReturnFreeItemsQty = selectedInvoice
        ? (selectedInvoice.freeItems || []).reduce((sum, item, index) => sum + getFreeItemTotalRtQty(index, item), 0)
        : 0;


    // ---------------- Payment helpers ----------------
    const accountTypes = [...new Set(investments.map((inv) => inv.accountType).filter(Boolean))];

    const getAccountKey = (inv) => {
        if (inv.accountType === 'Bank') {
            return `${inv.bankName}-${inv.accountNumber}-${inv.accountBranch}`;
        }
        if (inv.accountType === 'Mobile Banking') {
            return `${inv.accountName}-${inv.accountNumber}`;
        }
        return 'cash';
    };

    const uniqueAccountsMap = new Map();
    investments
        .filter((inv) => inv.accountType === paymentAccountType)
        .forEach((inv) => {
            const key = getAccountKey(inv);
            if (!uniqueAccountsMap.has(key)) uniqueAccountsMap.set(key, inv);
        });
    const uniqueAccounts = Array.from(uniqueAccountsMap.values());
    const selectedAccountInfo = uniqueAccounts.find((inv) => getAccountKey(inv) === selectedAccountKey);

    // User nijer hate change na korle Payment Amount = Total Return Amount auto sync
    useEffect(() => {
        if (!paymentAmountTouched) {
            setPaymentAmount(roundTo2(totalReturnAmount));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [totalReturnAmount, paymentAmountTouched]);

    const handleConfirmReturn = async () => {
        if (isEditMode ? !canEditReturn : !canAddReturn) {
            showToast('আপনার Add / Edit / Delete করার অনুমতি নেই!', 'error');
            return;
        }
        const jump = (selector, message) => {
            showToast(message, 'error');
            highlightField(document.querySelector(selector));
        };
        const overStockItem = selectedInvoice.items.find((item, index) => {
            const split = getStockSplit(item, false);
            return (
                (Number.isFinite(split.paid) && getTotalRtQty(index, item) > split.paid) ||
                (Number.isFinite(split.free) && getTotalRtFreeQty(index, item) > split.free)
            );
        });
        if (overStockItem) {
            const split = getStockSplit(overStockItem, false);
            jump(
                `#pr-qty-${selectedInvoice.items.indexOf(overStockItem)} input:not([disabled])`,
                `${overStockItem.productName}: স্টকে মেইন ${split.paid} পিস, ফ্রি ${split.free} পিস আছে, এর বেশি ফেরত দেওয়া যাবে না!`
            );
            return;
        }
        const overFreeItem = (selectedInvoice.freeItems || []).find(
            (item, index) => getFreeItemTotalRtQty(index, item) > getStockSplit(item, true).free
        );
        if (overFreeItem) {
            jump(
                `#pr-free-${selectedInvoice.freeItems.indexOf(overFreeItem)} input:not([disabled])`,
                `${overFreeItem.productName}: স্টকে ${getStockSplit(overFreeItem, true).free} পিস আছে, এর বেশি ফেরত দেওয়া যাবে না!`
            );
            return;
        }
        if (totalReturnPcs <= 0 && totalReturnFreeQty <= 0 && totalReturnFreeItemsQty <= 0) {
            jump('#pr-qty-0 input:not([disabled])', 'ফেরত দেওয়ার জন্য কমপক্ষে ১টি পণ্যের পরিমাণ দিন!');
            return;
        }

        // ---------------- Payment validation (shudhu Payment open thakle) ----------------
        let paymentData = null;
        if (paymentOpen) {
            if (paymentAmount === '' || paymentAmount === null) {
                jump('#pr-pay-amount input', 'Payment amount is required! (or close Payment)');
                return;
            }
            if (!(Number(paymentAmount) > 0)) {
                jump('#pr-pay-amount input', 'Payment amount must be greater than 0! (or close Payment)');
                return;
            }
            if (!paymentAccountType) {
                jump('#pr-pay-method button', 'Please select a payment method! (or close Payment)');
                return;
            }
            if (!selectedAccountInfo) {
                jump('#pr-pay-account button', 'Please select an account! (or close Payment)');
                return;
            }
            let accInfo = {};
            if (paymentAccountType === 'Bank') {
                accInfo = {
                    bankName: selectedAccountInfo.bankName || '',
                    accountNumber: selectedAccountInfo.accountNumber || '',
                    accountBranch: selectedAccountInfo.accountBranch || '',
                };
            } else if (paymentAccountType === 'Mobile Banking') {
                accInfo = {
                    accountName: selectedAccountInfo.accountName || '',
                    accountNumber: selectedAccountInfo.accountNumber || '',
                };
            } else {
                accInfo = { accountName: 'Cash' };
            }
            paymentData = {
                amount: roundTo2(paymentAmount),
                method: paymentAccountType,
                account: accInfo,
                note: paymentNote,
            };
        }

        setSubmitting(true);
        try {
            const { _id, ...rest } = selectedInvoice;

            const returnedItems = selectedInvoice.items
                .map((item, index) => {
                    const totalRtQty = getTotalRtQty(index, item);
                    const totalRtFreeQty = getTotalRtFreeQty(index, item);
                    return {
                        productId: item.productId,
                        productName: item.productName,
                        returnUnitQty: Number(returnInputs[index]?.rtUnitQty) || 0,
                        returnSubQty: Number(returnInputs[index]?.rtSubQty) || 0,
                        returnPcsQty: Number(returnInputs[index]?.rtPcsQty) || 0,
                        returnTotalQty: totalRtQty,
                        returnFreeUnitQty: Number(returnInputs[index]?.rtFreeUnitQty) || 0,
                        returnFreeSubQty: Number(returnInputs[index]?.rtFreeSubQty) || 0,
                        returnFreePcsQty: Number(returnInputs[index]?.rtFreePcsQty) || 0,
                        returnFreeTotalQty: totalRtFreeQty,
                        returnAmount: getReturnAmount(index, item),
                    };
                })
                .filter((it) => it.returnTotalQty > 0 || it.returnFreeTotalQty > 0);

            const freeReturnedItems = (selectedInvoice.freeItems || [])
                .map((item, index) => {
                    const totalRtQty = getFreeItemTotalRtQty(index, item);
                    return {
                        productId: item.productId,
                        productName: item.productName,
                        returnUnitQty: Number(freeReturnInputs[index]?.rtUnitQty) || 0,
                        returnSubQty: Number(freeReturnInputs[index]?.rtSubQty) || 0,
                        returnPcsQty: Number(freeReturnInputs[index]?.rtPcsQty) || 0,
                        returnTotalQty: totalRtQty,
                    };
                })
                .filter((it) => it.returnTotalQty > 0);

            let updatedReturnHistory;

            if (isEditMode) {
                // Existing return entry ke update korbe, ID o original date thakbe
                updatedReturnHistory = (selectedInvoice.returnHistory || []).map((ret) => {
                    if (ret.returnId !== editReturnId) return ret;
                    return {
                        ...ret,
                        returnDate,
                        returnNote: returnNote.trim(),
                        items: returnedItems,
                        freeItems: freeReturnedItems,
                        totalReturnFreeItemsQty,
                        totalReturnPcs,
                        totalReturnFreeQty,
                        totalReturnAmount,
                    };
                });
            } else {
                const returnId = `RET-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
                const newReturnEntry = {
                    returnNote: returnNote.trim(),
                    returnId,
                    returnDate,
                    items: returnedItems,
                    freeItems: freeReturnedItems,
                    totalReturnFreeItemsQty,
                    totalReturnPcs,
                    totalReturnFreeQty,
                    totalReturnAmount,
                };
                updatedReturnHistory = [...(selectedInvoice.returnHistory || []), newReturnEntry];
            }

            const updatedData = {
                ...rest,
                returnHistory: updatedReturnHistory.map((ret, i) =>
                    (isEditMode ? ret.returnId === editReturnId : i === updatedReturnHistory.length - 1)
                        ? { ...ret, payment: paymentData }
                        : ret
                ),
            };

            const response = await fetch(`http://localhost:5000/purchase/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedData),
            });

            if (response.ok) {
                showToast(
                    isEditMode ? 'Purchase return successfully updated!' : 'Purchase return successfully added!',
                    'success'
                );
                clearDraft(draftKey);
                setTimeout(() => navigate('/purchase-return'), 900);
            } else {
                const eb = await response.json().catch(() => ({}));
                showToast(eb.message || 'Failed to update return!', 'error');
            }
        } catch (error) {
            console.error('Error updating return:', error);
            showToast('Server error while updating return!', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen p-3 sm:p-5 md:p-8">
                <div className="max-w-[1400px] mx-auto space-y-3">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    if (notFound || !selectedInvoice) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-md w-full">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 flex items-center justify-center mb-4">
                        <PackageX className="w-7 h-7 text-rose-500" />
                    </div>
                    <h2 className="text-lg font-bold text-slate-800">Invoice Not Found</h2>
                    <p className="text-slate-500 text-sm mt-2">This purchase record couldn't be found. It may have been deleted.</p>
                    <button onClick={() => navigate('/purchase')} className="mt-5 bg-brand-600 text-white text-sm font-semibold px-5 py-2.5 inline-flex items-center gap-2 cursor-pointer">
                        <ArrowLeft className="w-4 h-4" /> Back to Purchases
                    </button>
                </div>
            </div>
        );
    }

    const v = (x) => (x === 0 || x === undefined || x === null ? '' : x);

    return (
        <div className="w-full min-w-0 max-w-[1400px] mx-auto p-2 sm:p-3 md:p-4">
            <button
                type="button"
                onClick={() => navigate('/purchase')}
                className="h-8 px-3 mb-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Purchases
            </button>

            {/* Top form */}
            <div className="relative z-20 [&_input]:!py-1.5 [&_input]:!text-xs sm:[&_input]:!text-[13px] [&_input]:!rounded-lg max-sm:[&_label]:!text-xs">
                <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3">
                    <div className="mb-2 pb-2 border-b border-slate-100">
                        <h3 className="text-sm sm:text-[15px] font-bold text-slate-800">{isEditMode ? 'Edit Purchase Return' : 'Purchase Return'}</h3>
                        <p className="text-[11px] text-slate-500">Select return date and return quantity</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
                        <div>
                            <span className={labelCls}>Return Date *</span>
                            <DateInput name="returnDate" value={labelToISO(returnDate)} onChange={handleReturnDateChange} placeholder="Select date" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="w-full mt-3 relative z-0">
                <div className="bg-white rounded-xl border border-slate-200 p-2 sm:p-3 md:p-4">
                    {/* Product Table */}
                    <div className="relative w-full max-w-full [contain:inline-size] rounded-2xl border border-slate-200 overflow-x-auto">
                        <table className="w-full min-w-[880px] table-fixed text-left border-collapse">
                            <colgroup>
                                {[14, 12, 16, 11, 16, 11, 10, 10].map((w, i) => (
                                    <col key={i} style={{ width: `${w}%` }} />
                                ))}
                            </colgroup>
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                    <th className="py-2 px-1.5">Product</th>
                                    <th className="py-2 px-1.5">Company</th>
                                    <th className="py-2 px-1.5 text-brand-700">RT Unit</th>
                                    <th className="py-2 px-1.5 text-brand-700">RT PCS</th>
                                    <th className="py-2 px-1.5 text-emerald-700 border-l border-slate-200">Free Unit</th>
                                    <th className="py-2 px-1.5 text-emerald-700">Free PCS</th>
                                    <th className="py-2 px-1.5 text-amber-700 border-l border-slate-200">Price (PCS)</th>
                                    <th className="py-2 px-1.5">Return Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-[13px]">
                                {selectedInvoice.items.map((item, index) => {
                                    const pcsPerUnit = getPcsPerUnit(item);
                                    const freePcsPerUnit = getFreePcsPerUnit(item);
                                    const remainingQty = getRemainingQty(item);
                                    const freeRemainingQty = getFreeRemainingQty(item);
                                    const totalRtQty = getTotalRtQty(index, item);
                                    const totalRtFreeQty = getTotalRtFreeQty(index, item);
                                    const ri = returnInputs[index] || {};
                                    const unitLabel = item.unit || 'Pcs';
                                    return (
                                        <tr key={index} id={`pr-item-${index}`} className="hover:bg-slate-50/70">
                                            <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                            <td className={`${CELL_TXT} text-slate-600 break-words`}>
                                                {selectedInvoice.company}
                                                {selectedInvoice.phone && <span className="block text-[10px] text-slate-400">{selectedInvoice.phone}</span>}
                                            </td>

                                            {/* Main RT */}
                                            <td id={`pr-qty-${index}`} colSpan={2} className={CELL}>
                                                <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                    <div className="space-y-1">
                                                        <QtyField label={unitLabel} value={v(ri.rtUnitQty)} disabled={pcsPerUnit <= 0 || remainingQty <= 0} onChange={(val) => handleRtUnitQtyChange(index, val, item)} />
                                                        {item.parentMode && (
                                                            <QtyField sub label={item.subUnit || 'Sub'} value={v(ri.rtSubQty)} disabled={remainingQty <= 0 || getPcsPerSub(item) <= 0} onChange={(val) => handleRtSubQtyChange(index, val, item)} />
                                                        )}
                                                    </div>
                                                    <QtyField label="Pcs" value={v(ri.rtPcsQty)} disabled={remainingQty <= 0} onChange={(val) => handleRtPcsQtyChange(index, val, item)} />
                                                </div>
                                                <p className="mt-1 text-[11px] font-semibold text-brand-700">
                                                    Total: {totalRtQty} | Remaining: {remainingQty}
                                                </p>
                                            </td>

                                            {/* Free RT */}
                                            <td colSpan={2} className={`${CELL} border-l border-slate-200`}>
                                                <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                    <div className="space-y-1">
                                                        <QtyField green label={unitLabel} value={v(ri.rtFreeUnitQty)} disabled={freePcsPerUnit <= 0 || freeRemainingQty <= 0} onChange={(val) => handleRtFreeUnitQtyChange(index, val, item)} />
                                                        {item.parentMode && (
                                                            <QtyField green sub label={item.subUnit || 'Sub'} value={v(ri.rtFreeSubQty)} disabled={freeRemainingQty <= 0 || getPcsPerSub(item) <= 0} onChange={(val) => handleRtFreeSubQtyChange(index, val, item)} />
                                                        )}
                                                    </div>
                                                    <QtyField green label="Pcs" value={v(ri.rtFreePcsQty)} disabled={freeRemainingQty <= 0} onChange={(val) => handleRtFreePcsQtyChange(index, val, item)} />
                                                </div>
                                                <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                                                    Total: {totalRtFreeQty} | Remaining: {freeRemainingQty}
                                                </p>
                                            </td>

                                            {/* Price */}
                                            <td className={`${CELL} border-l border-slate-200`}>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    step="0.01"
                                                    placeholder="0"
                                                    aria-label="Purchase Price"
                                                    value={returnPrices[index] === 0 ? '' : returnPrices[index] ?? ''}
                                                    onChange={(e) => handleReturnPriceChange(index, e.target.value)}
                                                    className={`${compactCls} !px-2 ${NO_SPIN}`}
                                                />
                                            </td>

                                            <td className={`${CELL_TXT} font-bold text-orange-600 tabular-nums`}>
                                                ৳{getReturnAmount(index, item).toFixed(2)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Others Free */}
                    {selectedInvoice.freeItems && selectedInvoice.freeItems.length > 0 && (
                        <div className="mt-4">
                            <h3 className="mb-1.5 text-[13px] sm:text-sm font-bold text-amber-700">Others Free Product Return</h3>
                            <div className="relative w-full max-w-full [contain:inline-size] rounded-2xl border border-amber-200 overflow-x-auto">
                                <table className="w-full min-w-[640px] table-fixed text-left border-collapse">
                                    <colgroup>
                                        {[24, 22, 22, 16, 16].map((w, i) => (
                                            <col key={i} style={{ width: `${w}%` }} />
                                        ))}
                                    </colgroup>
                                    <thead>
                                        <tr className="bg-amber-50 border-b border-amber-200 text-xs font-semibold text-slate-600">
                                            <th className="py-2 px-1.5">Product</th>
                                            <th className="py-2 px-1.5">Company</th>
                                            <th className="py-2 px-1.5 text-brand-700">RT Unit</th>
                                            <th className="py-2 px-1.5 text-brand-700">RT PCS</th>
                                            <th className="py-2 px-1.5">Total / Remaining</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-[13px]">
                                        {selectedInvoice.freeItems.map((item, index) => {
                                            const pcsPerUnit = getFreeItemPcsPerUnit(item);
                                            const remainingQty = getFreeItemRemainingQty(item);
                                            const totalRtQty = getFreeItemTotalRtQty(index, item);
                                            const fi = freeReturnInputs[index] || {};
                                            const contact = item.companyContact || (!item.company || item.company === selectedInvoice.company ? selectedInvoice.phone : '');
                                            return (
                                                <tr key={index} id={`pr-free-${index}`} className="hover:bg-slate-50/70">
                                                    <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                                    <td className={`${CELL_TXT} text-slate-600 break-words`}>
                                                        {item.company || selectedInvoice.company}
                                                        {contact && <span className="block text-[10px] text-slate-400">{contact}</span>}
                                                    </td>
                                                    <td className={CELL}>
                                                        <div className="space-y-1">
                                                            <QtyField label={item.unit || 'Pcs'} value={v(fi.rtUnitQty)} disabled={pcsPerUnit <= 0 || remainingQty <= 0} onChange={(val) => handleFreeRtUnitQtyChange(index, val, item)} />
                                                            {item.parentMode && (
                                                                <QtyField sub label={item.subUnit || 'Sub'} value={v(fi.rtSubQty)} disabled={remainingQty <= 0 || getPcsPerSub(item) <= 0} onChange={(val) => handleFreeRtSubQtyChange(index, val, item)} />
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className={CELL}>
                                                        <QtyField label="Pcs" value={v(fi.rtPcsQty)} disabled={remainingQty <= 0} onChange={(val) => handleFreeRtPcsQtyChange(index, val, item)} />
                                                    </td>
                                                    <td className={`${CELL_TXT} font-bold text-slate-700 tabular-nums`}>
                                                        <span className="text-orange-600">{totalRtQty}</span> / <span className="text-brand-700">{remainingQty}</span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Summary */}
                    <div className="mt-3 flex justify-end">
                        <div className="w-full sm:max-w-[480px] grid grid-cols-[8rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)] gap-2 items-center">
                            <span className="text-right text-[11px] sm:text-[13px] font-bold text-slate-900">Total RT Qty</span>
                            <div className="min-h-8 flex flex-wrap items-center justify-between gap-x-2 px-2 rounded-[6px] border border-slate-300 bg-white tabular-nums">
                                <span className="text-sm font-bold text-slate-800">{totalReturnPcs}</span>
                                <span className="text-[11px] font-semibold text-emerald-600">
                                    Free: {totalReturnFreeQty}
                                    {(selectedInvoice.freeItems || []).length > 0 && <span className="ml-2 text-amber-600">Others Free: {totalReturnFreeItemsQty}</span>}
                                </span>
                            </div>

                            <span className="text-right text-[11px] sm:text-[13px] font-bold text-slate-900">Return Amount</span>
                            <div className="min-h-8 flex items-center px-2 rounded-[6px] border border-slate-300 bg-white tabular-nums">
                                <span className="text-sm font-bold text-orange-600">৳ {totalReturnAmount.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Note */}
                    <div className="mt-4">
                        <label className={labelCls}>Return Note (Optional)</label>
                        <textarea
                            rows="2"
                            placeholder="Write any note about this return..."
                            value={returnNote}
                            onChange={(e) => setReturnNote(e.target.value)}
                            className={`${compactCls} resize-y !min-h-0 h-12`}
                        />
                    </div>

                    {/* Payment */}
                    <div className="mt-4 bg-emerald-50/50 border border-emerald-100 rounded-xl p-2.5 sm:p-3">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-emerald-800">
                                Payment <span className="text-xs font-normal text-slate-400">(Optional)</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setPaymentOpen((p) => !p)}
                                aria-expanded={paymentOpen}
                                className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${paymentOpen ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}
                            >
                                {paymentOpen ? 'Close Payment' : 'Add Payment'}
                            </button>
                        </div>

                        {paymentOpen && (
                            <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                                <div id="pr-pay-amount">
                                    <span className={labelCls}>Payment Amount</span>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="0.00"
                                        value={paymentAmount}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (val !== '' && !/^\d*\.?\d{0,2}$/.test(val)) return;
                                            setPaymentAmountTouched(true);
                                            setPaymentAmount(val);
                                        }}
                                        className={compactCls}
                                    />
                                </div>
                                <div id="pr-pay-method">
                                    <span className={labelCls}>Payment Method</span>
                                    <SelectBox
                                        value={paymentAccountType}
                                        options={accountTypes.map((t) => ({ value: t, label: t }))}
                                        placeholder="Method..."
                                        onChange={(val) => {
                                            setPaymentAccountType(val);
                                            setSelectedAccountKey(val === 'Cash' ? 'cash' : '');
                                        }}
                                    />
                                </div>
                                <div id="pr-pay-account">
                                    <span className={labelCls}>Account</span>
                                    <SelectBox
                                        value={selectedAccountKey}
                                        disabled={!paymentAccountType}
                                        placeholder={paymentAccountType ? 'Account...' : 'Select method first'}
                                        options={uniqueAccounts.map((inv) => ({
                                            value: getAccountKey(inv),
                                            label:
                                                inv.accountType === 'Bank'
                                                    ? `${inv.bankName} - ${inv.accountNumber} (${inv.accountBranch || 'Main'})`
                                                    : inv.accountType === 'Mobile Banking'
                                                        ? `${inv.accountName} (${inv.accountNumber})`
                                                        : 'Cash',
                                        }))}
                                        onChange={(val) => setSelectedAccountKey(val)}
                                    />
                                </div>
                                <div className="sm:col-span-3">
                                    <span className={labelCls}>Payment Note</span>
                                    <input
                                        type="text"
                                        placeholder="Optional note..."
                                        value={paymentNote}
                                        onChange={(e) => setPaymentNote(e.target.value)}
                                        className={compactCls}
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="mt-4 flex justify-end">
                        <button
                            type="button"
                            onClick={handleConfirmReturn}
                            disabled={submitting}
                            className="w-full sm:w-auto px-8 py-2 inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-[13px] font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            {submitting ? 'Processing...' : isEditMode ? 'Update Return' : 'Confirm Return'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PurchaseReturnDetails;