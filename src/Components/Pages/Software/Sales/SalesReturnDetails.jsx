import React, { useEffect, useState, useRef } from 'react';
import toast from 'react-hot-toast';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, PackageX, RotateCcw } from 'lucide-react';
import { FaChevronDown } from 'react-icons/fa';
import { getSaleItemNetPricePerPcs } from '../../Software/Inventory/Stock/StockBatch';
import { fetchAccountBalance } from '../../Software/Account/AccountBalance';
import useCan from '../../../../hooks/useCan';
import useDraftState, { clearDraft } from '../../../../hooks/useDraftState';
import { highlightField } from '../../../../hooks/fieldHighlight';
import { DateInput } from '../Product/ProductUi';
// NOTE: Purchase folder er file gulor path tomar folder structure onujayi thik kore nio
import { inputCls, labelCls, ComboField } from '../Purchase/PurchaseUi';
import { labelToISO } from '../Purchase/purchaseDate';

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

const roundTo2 = (num) => Math.round((Number(num) || 0) * 100) / 100;
const v = (x) => (x === 0 || x === undefined || x === null ? '' : x);

const KEYS = {
    main: { u: 'rtUnitQty', s: 'rtSubQty', p: 'rtPcsQty' },
    free: { u: 'rtFreeUnitQty', s: 'rtFreeSubQty', p: 'rtFreePcsQty' },
    other: { u: 'rtUnitQty', s: 'rtSubQty', p: 'rtPcsQty' },
};

// Input value ke remaining stock/qty er moddhe clamp kore
const clampQty = (field, value, cur, perUnit, perSub, remaining) => {
    if (value !== '' && !/^\d*$/.test(value)) return null; // শুধু পূর্ণসংখ্যা
    let val = value === '' ? 0 : Number(value);
    if (isNaN(val) || val < 0) val = 0;
    const u = Number(cur.u) || 0;
    const s = Number(cur.s) || 0;
    const p = Number(cur.p) || 0;

    if (field === 'u') {
        const other = s * perSub + p;
        if (val * perUnit + other > remaining) {
            val = Math.max(0, perUnit > 0 ? Math.floor((remaining - other) / perUnit) : 0);
        }
    } else if (field === 's') {
        const others = u * perUnit + p;
        const max = perSub > 0 ? Math.floor(Math.max(0, remaining - others) / perSub) : 0;
        if (val > max) val = max;
    } else {
        const max = Math.max(0, remaining - (u * perUnit + s * perSub));
        if (val > max) val = max;
    }
    return val;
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
    useEffect(() => {
        if (disabled) setOpen(false);
    }, [disabled]);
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
                <FaChevronDown size={11} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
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

const SalesReturnDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const editReturnId = searchParams.get('returnId');
    const isEditMode = !!editReturnId;
    const can = useCan('sales_return');

    const [loading, setLoading] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [notFound, setNotFound] = useState(false);

    const showToast = (message, type = 'success') => (type === 'error' ? toast.error(message) : toast.success(message));

    // Return Date
    const getFormattedToday = () =>
        new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const draftKey = `salesReturnForm:${id}:${editReturnId || 'new'}`;
    const [draft, setDraft] = useDraftState(draftKey, () => ({
        ready: false,
        returnInputs: [],
        freeReturnInputs: [],
        returnPricesPcs: [],
        returnNote: '',
        returnDate: getFormattedToday(),
        collectedBy: { id: '', name: '', role: '' },
        collectedSearch: '',
        paymentOpen: false,
        paymentAmount: '',
        paymentAmountTouched: false,
        paymentAccountType: '',
        selectedAccountKey: '',
        paymentNote: '',
    }));
    const skipPrefill = useRef(draft.ready);
    const {
        returnInputs, freeReturnInputs, returnPricesPcs, returnNote, returnDate, collectedBy, collectedSearch,
        paymentOpen, paymentAmount, paymentAmountTouched, paymentAccountType, selectedAccountKey, paymentNote,
    } = draft;
    const setField = (key) => (v) => setDraft((d) => ({ ...d, [key]: typeof v === 'function' ? v(d[key]) : v }));
    const setReturnInputs = setField('returnInputs');
    const setFreeReturnInputs = setField('freeReturnInputs');
    const setReturnPricesPcs = setField('returnPricesPcs');
    const setReturnNote = setField('returnNote');
    const setReturnDate = setField('returnDate');
    const setCollectedBy = setField('collectedBy');
    const setCollectedSearch = setField('collectedSearch');
    const setPaymentOpen = setField('paymentOpen');
    const setPaymentAmount = setField('paymentAmount');
    const setPaymentAmountTouched = setField('paymentAmountTouched');
    const setPaymentAccountType = setField('paymentAccountType');
    const setSelectedAccountKey = setField('selectedAccountKey');
    const setPaymentNote = setField('paymentNote');
    const handleReturnDateChange = (e) => {
        const rawDate = e.target.value;
        if (rawDate) {
            const [year, month, day] = rawDate.split('-');
            setReturnDate(
                new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            );
        }
    };

    // Collected By (optional, Delivery Man)
    const [deliveryMen, setDeliveryMen] = useState([]);
    const [meUser, setMeUser] = useState(null);

    // ---------- Save Collected By (database এ save থাকবে) ----------
    const [saveCollected, setSaveCollected] = useState(false);

    useEffect(() => {
        if (isEditMode) return;
        fetch('http://localhost:5000/feature/salesReturnSaveCollectedBy')
            .then((res) => res.json())
            .then((data) => {
                if (data.enabled && data.value && data.value.id) {
                    setCollectedBy({ id: data.value.id, name: data.value.name, role: data.value.role || '' });
                    setCollectedSearch(data.value.label || data.value.name);
                    setSaveCollected(true);
                }
            })
            .catch((error) => console.error('Error fetching saved collected by:', error));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleToggleSaveCollected = (checked) => {
        if (checked && !collectedBy.name) return;
        setSaveCollected(checked);
        fetch('http://localhost:5000/feature/salesReturnSaveCollectedBy', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                enabled: checked,
                value: checked
                    ? {
                        id: collectedBy.id,
                        name: collectedBy.name,
                        role: collectedBy.role,
                        label: collectedSearch,
                    }
                    : null,
            }),
        })
            .then((res) => {
                if (!res.ok) throw new Error('Save failed');
            })
            .catch(() => setSaveCollected(!checked));
    };

    useEffect(() => {
        fetch('http://localhost:5000/client/me')
            .then((res) => res.json())
            .then((d) => {
                if (d && d.name) {
                    setMeUser({ _id: 'dealer', name: d.isStaff ? d.dealerName || d.name : d.name, role: 'Super Admin' });
                }
            })
            .catch(() => { });
    }, []);

    useEffect(() => {
        fetch('http://localhost:5000/user')
            .then((res) => res.json())
            .then((data) => setDeliveryMen(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching users:', error));
    }, []);

    const meOption = meUser
        ? [{ key: `me-${meUser._id}`, title: `${meUser.name} (${meUser.role})`, sub: '', raw: { _id: meUser._id, name: meUser.name, role: meUser.role } }]
        : [];
    const collectedOptions = [
        ...meOption.filter((o) => o.title.toLowerCase().includes(collectedSearch.toLowerCase())),
        // (meOption er raw e role ache)
        ...deliveryMen
            .filter(
                (u) =>
                    u.role === 'Delivery Man' &&
                    u.isActive === true &&
                    String(u._id) !== String(meUser?._id) &&
                    (u.name || '').toLowerCase().includes(collectedSearch.toLowerCase())
            )
            .map((u) => ({ key: u._id, title: `${u.name} (${u.role})`, sub: u.phone ? `📞 ${u.phone}` : '', raw: u })),
    ];

    // ---------------- Payment (optional, default collapsed) ----------------
    const [investments, setInvestments] = useState([]);
    const [accAvailable, setAccAvailable] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // edit এর data পরে load হয়, তাই free পেলে তখন খুলবে
    const hasFree = returnInputs.some(
        (r) => Number(r?.rtFreeUnitQty) > 0 || Number(r?.rtFreeSubQty) > 0 || Number(r?.rtFreePcsQty) > 0
    );
    const [freeOpen, setFreeOpen] = useState(hasFree);
    useEffect(() => {
        if (hasFree) setFreeOpen(true);
    }, [hasFree]);

    useEffect(() => {
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/sales/${id}`)
            .then((res) => res.json())
            .then((data) => {
                if (data && data._id) {
                    setSelectedOrder(data);

                    if (!skipPrefill.current) {
                        setDraft((d) => ({ ...d, ready: true }));

                        const editingEntry = editReturnId
                            ? (data.returnHistory || []).find((ret) => ret.returnId === editReturnId)
                            : null;
                        setReturnNote(editingEntry?.returnNote || '');
                        setReturnDate(editingEntry?.returnDate || getFormattedToday());
                        if (editingEntry) {
                            setCollectedBy({ id: editingEntry.collectedById || '', name: editingEntry.collectedBy || '', role: editingEntry.collectedByRole || '' });
                            setCollectedSearch(
                                editingEntry.collectedBy
                                    ? `${editingEntry.collectedBy}${editingEntry.collectedByRole ? ` (${editingEntry.collectedByRole})` : ''}`
                                    : ''
                            );
                        }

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
                                const found = editingEntry?.items?.find((it) => it.productId === item.productId);
                                if (found) {
                                    return {
                                        rtUnitQty: Number(found.returnUnitQty) || 0,
                                        rtSubQty: Number(found.returnSubQty) || 0,
                                        rtPcsQty: Number(found.returnPcsQty) || 0,
                                        rtFreeUnitQty: Number(found.returnFreeUnitQty) || 0,
                                        rtFreeSubQty: Number(found.returnFreeSubQty) || 0,
                                        rtFreePcsQty: Number(found.returnFreePcsQty) || 0,
                                    };
                                }
                                return { rtUnitQty: 0, rtSubQty: 0, rtPcsQty: 0, rtFreeUnitQty: 0, rtFreeSubQty: 0, rtFreePcsQty: 0 };
                            })
                        );

                        setFreeReturnInputs(
                            (data.freeItems || []).map((item) => {
                                const found = editingEntry?.freeItems?.find((it) => it.productId === item.productId);
                                if (found) {
                                    return {
                                        rtUnitQty: Number(found.returnUnitQty) || 0,
                                        rtSubQty: Number(found.returnSubQty) || 0,
                                        rtPcsQty: Number(found.returnPcsQty) || 0,
                                    };
                                }
                                return { rtUnitQty: 0, rtSubQty: 0, rtPcsQty: 0 };
                            })
                        );

                        // Sell price StockBatch.jsx er central function theke ashche
                        setReturnPricesPcs((data.items || []).map((item) => getSaleItemNetPricePerPcs(data, item)));
                    }
                } else {
                    setNotFound(true);
                }
                skipPrefill.current = false;
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error fetching sales data:', err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id, editReturnId]);

    // ---------------- Unit / Sub / Pcs helpers ----------------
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

    const getItemFreePcsPerUnit = (item) => {
        if (Number(item.pcsPerUnit) > 0) return Number(item.pcsPerUnit);
        const freeUnitQtyNum = Number(item.freeUnitQty) || 0;
        const freePcsQtyNum = Number(item.freePcsQty) || 0;
        const freeTotalQtyNum = Number(item.freeQty) || 0;
        if (freeUnitQtyNum > 0) {
            const perUnit = (freeTotalQtyNum - freePcsQtyNum) / freeUnitQtyNum;
            return perUnit > 0 ? perUnit : 0;
        }
        return 0;
    };

    // Others Free Product — 1 Unit = koto PCS
    const getFreePcsPerUnit = (item) => {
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

    // ---------------- Age koto return hoyeche ----------------
    const sumReturned = (listKey, productId, field) => {
        if (!selectedOrder?.returnHistory) return 0;
        return selectedOrder.returnHistory.reduce((sum, ret) => {
            if (isEditMode && ret.returnId === editReturnId) return sum; // nijer entry bad
            const found = ret[listKey]?.find((it) => it.productId === productId);
            return sum + (found ? Number(found[field]) || 0 : 0);
        }, 0);
    };

    const getRemainingQty = (item) =>
        Math.max(Number(item.totalPcs || 0) - sumReturned('items', item.productId, 'returnTotalQty'), 0);
    const getFreeRemainingQty = (item) =>
        Math.max(Number(item.freeQty || 0) - sumReturned('items', item.productId, 'returnFreeTotalQty'), 0);
    const getFreeItemRemainingQty = (item) =>
        Math.max(Number(item.totalQty || 0) - sumReturned('freeItems', item.productId, 'returnTotalQty'), 0);

    const getTotalRtQty = (index, item) => {
        const r = returnInputs[index] || {};
        return (Number(r.rtUnitQty) || 0) * getPcsPerUnit(item) + (Number(r.rtSubQty) || 0) * getPcsPerSub(item) + (Number(r.rtPcsQty) || 0);
    };
    const getItemFreeTotalRtQty = (index, item) => {
        const r = returnInputs[index] || {};
        return (Number(r.rtFreeUnitQty) || 0) * getItemFreePcsPerUnit(item) + (Number(r.rtFreeSubQty) || 0) * getPcsPerSub(item) + (Number(r.rtFreePcsQty) || 0);
    };
    const getFreeItemTotalRtQty = (index, item) => {
        const r = freeReturnInputs[index] || {};
        return (Number(r.rtUnitQty) || 0) * getFreePcsPerUnit(item) + (Number(r.rtSubQty) || 0) * getPcsPerSub(item) + (Number(r.rtPcsQty) || 0);
    };

    const getReturnAmount = (index, item) => {
        const pricePcs =
            returnPricesPcs[index] !== undefined ? Number(returnPricesPcs[index]) || 0 : Number(item.sellPricePcs) || 0;
        return getTotalRtQty(index, item) * pricePcs;
    };

    // kind: main | free | other   field: u | s | p
    const handleQty = (kind, index, field, value, item) => {
        const keys = KEYS[kind];
        const cur = (kind === 'other' ? freeReturnInputs : returnInputs)[index] || {};
        const perUnit = kind === 'main' ? getPcsPerUnit(item) : kind === 'free' ? getItemFreePcsPerUnit(item) : getFreePcsPerUnit(item);
        const remaining = kind === 'main' ? getRemainingQty(item) : kind === 'free' ? getFreeRemainingQty(item) : getFreeItemRemainingQty(item);
        const val = clampQty(field, value, { u: cur[keys.u], s: cur[keys.s], p: cur[keys.p] }, perUnit, getPcsPerSub(item), remaining);
        if (val === null) return;
        const setter = kind === 'other' ? setFreeReturnInputs : setReturnInputs;
        setter((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [keys[field]]: val };
            return updated;
        });
    };

    const handleReturnPricePcsChange = (index, value) => {
        if (value !== '' && !/^\d*\.?\d{0,2}$/.test(value)) return;
        let val = value === '' ? 0 : Number(value);
        if (isNaN(val) || val < 0) val = 0;
        setReturnPricesPcs((prev) => {
            const updated = [...prev];
            updated[index] = val;
            return updated;
        });
    };

    const totalReturnPcs = selectedOrder ? selectedOrder.items.reduce((s, it, i) => s + getTotalRtQty(i, it), 0) : 0;
    const totalReturnFreeQty = selectedOrder ? selectedOrder.items.reduce((s, it, i) => s + getItemFreeTotalRtQty(i, it), 0) : 0;
    const totalReturnFreeItemsQty = selectedOrder
        ? (selectedOrder.freeItems || []).reduce((s, it, i) => s + getFreeItemTotalRtQty(i, it), 0)
        : 0;
    const totalReturnAmount = selectedOrder ? selectedOrder.items.reduce((s, it, i) => s + getReturnAmount(i, it), 0) : 0;

    // ---------------- Payment helpers ----------------
    useEffect(() => {
        fetch('http://localhost:5000/investment')
            .then((res) => res.json())
            .then((data) => setInvestments(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching investments:', error));
    }, []);

    const getAccountKey = (inv) => {
        if (inv.accountType === 'Bank') return `${inv.bankName}-${inv.accountNumber}-${inv.accountBranch}`;
        if (inv.accountType === 'Mobile Banking') return `${inv.accountName}-${inv.accountNumber}`;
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
    const accountTypes = [...new Set(investments.map((inv) => inv.accountType).filter(Boolean))];

    const buildAccInfo = () => {
        if (paymentAccountType === 'Bank') {
            return {
                bankName: selectedAccountInfo.bankName || '',
                accountNumber: selectedAccountInfo.accountNumber || '',
                accountBranch: selectedAccountInfo.accountBranch || '',
            };
        }
        if (paymentAccountType === 'Mobile Banking') {
            return {
                accountName: selectedAccountInfo.accountName || '',
                accountNumber: selectedAccountInfo.accountNumber || '',
            };
        }
        return { accountName: 'Cash' };
    };

    // Selected account e ekhon koto tk ache (live)
    useEffect(() => {
        if (!paymentOpen || !selectedAccountInfo || !selectedOrder) {
            setAccAvailable(null);
            return;
        }
        let cancelled = false;
        const acc = buildAccInfo();
        const keyOf = (a) => `${a?.accountName || a?.bankName || 'Cash'}||${a?.accountNumber || ''}||${a?.accountBranch || ''}`;
        const loadBal = () =>
            fetchAccountBalance(acc).then((bal) => {
                if (cancelled) return;
                let avail = bal;
                if (isEditMode) {
                    const oldPay = (selectedOrder.returnHistory || []).find((r) => r.returnId === editReturnId)?.payment;
                    if (oldPay && Number(oldPay.amount) > 0 && keyOf(oldPay.account) === keyOf(acc)) {
                        avail += Number(oldPay.amount) || 0;
                    }
                }
                setAccAvailable(Math.round(avail * 100) / 100);
            });
        loadBal();
        let lastVersion = null;
        const balTimer = setInterval(async () => {
            if (document.hidden) return;
            try {
                const res = await fetch('http://localhost:5000/data-version');
                if (!res.ok) return;
                const version = String((await res.json()).version);
                if (version !== lastVersion) {
                    lastVersion = version;
                    loadBal();
                }
            } catch (e) { /* ignore */ }
        }, 5000);
        return () => {
            cancelled = true;
            clearInterval(balTimer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paymentOpen, selectedAccountKey, paymentAccountType, investments, selectedOrder]);

    // User nijer hate change na korle Payment Amount = Total Return Amount auto sync
    useEffect(() => {
        if (!paymentAmountTouched) setPaymentAmount(roundTo2(totalReturnAmount));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [totalReturnAmount, paymentAmountTouched]);

    // Payment amount account balance er beshi hole block
    const handlePaymentAmountChange = (value) => {
        if (accAvailable !== null && Number(value) > accAvailable) {
            showToast(`Insufficient balance in the selected account! Available: ৳${accAvailable.toFixed(2)}`, 'error');
            return;
        }
        setPaymentAmount(value);
    };

    // Credit Limit check: return payment dile customer er Get amount creditLimit er beshi hobe kina
    const checkCreditLimit = async (paidNow) => {
        try {
            const n = (x) => Number(x) || 0;
            const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;
            const name = String(selectedOrder.customer || '').trim().toLowerCase();
            const myPhone = String(selectedOrder.phone || '').trim();
            const same = (a, ph) =>
                String(a || '').trim().toLowerCase() === name &&
                (!ph || !myPhone || String(ph).trim() === myPhone);
            const itemAmt = (it) =>
                Number(it.itemTotal ?? it.subtotal ?? n(it.sellPricePcs ?? it.sellPrice) * n(it.totalQty)) || 0;
            const sumItems = (items) => (items || []).reduce((s, it) => s + itemAmt(it), 0);
            const safe = async (url) => {
                const r = await fetch(url);
                const d = await r.json();
                if (!r.ok || !Array.isArray(d)) throw new Error('load failed');
                return d;
            };


            const [sales, bulks, damages, customers, duePays] = await Promise.all([
                safe('http://localhost:5000/sales'),
                safe('http://localhost:5000/sales-bulk-return'),
                safe('http://localhost:5000/sales-damage'),
                safe('http://localhost:5000/customer'),
                safe('http://localhost:5000/sales-due-payment'),
            ]);

            const info =
                customers.find((c) => String(c._id) === String(selectedOrder.customerId)) ||
                customers.find((c) => String(c.businessName || '').trim().toLowerCase() === name);
            const limitRaw = info?.creditLimit;
            if (limitRaw === undefined || limitRaw === null || String(limitRaw).trim() === '') return true;
            const limit = Number(limitRaw);
            if (isNaN(limit)) return true;

            let pay = 0;
            let get = 0;

            // Opening balance
            const openAmt = r2(n(info?.openingBalance));
            const openType = String(info?.openingBalanceType || '').trim().toLowerCase();
            if (openAmt > 0 && (openType === 'pay' || openType === 'advance')) pay += openAmt;
            if (openAmt > 0 && (openType === 'due' || openType === 'get')) get += openAmt;

            // Sales payments
            sales.forEach((s) => {
                if (!same(s.customer, s.phone)) return;
                if (s.paidAmount === undefined || s.paidAmount === null || s.paidAmount === '' || !s.paymentMethod) return;
                const prev = n(s.previousBalanceAmount);
                const payable =
                    n(s.payableAmount) -
                    (s.previousBalanceType === 'Due' ? prev : 0) +
                    (s.previousBalanceType === 'Get' ? prev : 0);
                const paid = n(s.paidAmount);
                const isDel = s.status === 'Delivered';
                const balDue = payable < 0
                    ? Math.max(r2(paid + payable), 0)
                    : !isDel ? 0 : Math.max(r2(payable - paid), 0);
                const balExtra = payable < 0
                    ? Math.max(r2(-payable - paid), 0)
                    : !isDel ? paid : Math.max(r2(paid - payable), 0);
                pay += balExtra;
                get += balDue;
            });

            // Sales return (ei return edit hole nijer entry bad)
            sales.forEach((s) => {
                if (!same(s.customer, s.phone)) return;
                (s.returnHistory || []).forEach((ret) => {
                    if (isEditMode && String(s._id) === String(id) && ret.returnId === editReturnId) return;
                    const amt = n(ret.totalReturnAmount);
                    const rec = ret.payment ? n(ret.payment.amount) : 0;
                    pay += Math.max(amt - rec, 0);
                    get += Math.max(rec - amt, 0);
                });
            });

            // Bulk return
            bulks.forEach((b) => {
                if (!same(b.customer, b.phone)) return;
                const adj =
                    b.fromSales === true
                        ? n(sales.find((s) => String(s._id) === String(b.saleId))?.returnAdjustmentAmount)
                        : 0;
                const rec = adj > 0 ? adj : b.payment ? n(b.payment.amount) : 0;
                const amt = n(b.returnAmount);
                pay += Math.max(amt - rec, 0);
                get += Math.max(rec - amt, 0);
            });

            // Damage (standalone)
            damages.forEach((d) => {
                if (!d.customer || !same(d.customer, d.phone)) return;
                const amt = n(d.damageAmount) || n(d.returnAmount) || sumItems(d.items);
                const rec = d.payment ? n(d.payment.amount) : 0;
                pay += Math.max(amt - rec, 0);
                get += Math.max(rec - amt, 0);
            });

            // Damage (from sales)
            sales.forEach((s) => {
                if (!same(s.customer, s.phone)) return;
                if (s.status !== 'Delivered' || !(s.damageItems || []).length) return;
                const amt = sumItems(s.damageItems);
                const adj = n(s.damageAdjustmentAmount);
                const rec = adj > 0 ? adj : s.damagePayment ? n(s.damagePayment.amount) : 0;
                pay += Math.max(amt - rec, 0);
                get += Math.max(rec - amt, 0);
            });

            // Customer due payment
            duePays.forEach((p) => {
                if (!same(p.customer, p.customerContact)) return;
                const amt = r2(n(p.amount));
                const isPay = p.type === 'Pay' || p.status === 'Pay' || p.paymentAccount?.dueType === 'Pay';
                if (isPay) get += amt;
                else pay += amt;
            });

            // Ei return + payment er effect
            const thisAmt = roundTo2(totalReturnAmount);
            const thisPaid = roundTo2(paidNow);
            pay += Math.max(thisAmt - thisPaid, 0);
            get += Math.max(thisPaid - thisAmt, 0);

            const net = r2(pay - get);
            const finalGet = net < 0 ? -net : 0;

            if (finalGet > limit) {
                showToast(
                    `Credit limit cross hoye jabe! Limit: ৳${limit}, Total Get hobe: ৳${finalGet}. Payment amount kom din.`,
                    'error'
                );
                return false;
            }
            return true;
        } catch (error) {
            console.error('Error checking credit limit:', error);
            showToast('Credit limit check করা যায়নি, আবার চেষ্টা করুন!', 'error');
            return false;
        }
    };

    // ---------------- Submit ----------------
    const submitLock = useRef(false);
    const handleConfirmReturn = async () => {
        if (submitLock.current) return;
        submitLock.current = true;
        setSubmitting(true);
        let done = false;
        try {
            done = (await handleConfirmReturnInner()) === true;
        } finally {
            if (!done) {
                submitLock.current = false;
                setSubmitting(false);
            }
        }
    };

    const handleConfirmReturnInner = async () => {
        if (isEditMode ? !can.canEdit : !can.canAdd) {
            showToast(isEditMode ? 'আপনার Edit করার অনুমতি নেই!' : 'আপনার Add করার অনুমতি নেই!', 'error');
            return;
        }
        const jump = (selector, message) => {
            showToast(message, 'error');
            highlightField(document.querySelector(selector));
        };
        if (!collectedBy.name) {
            jump('#sr-collected input:not([type="checkbox"])', 'Collected By is required!');
            return;
        }
        if (totalReturnPcs <= 0 && totalReturnFreeQty <= 0 && totalReturnFreeItemsQty <= 0) {
            jump('#sr-qty-0 input:not([disabled])', 'Return korar jonno kompokkhe 1 ta product a quantity din!');
            return;
        }

        let paymentData = null;
        if (paymentOpen) {
            if (paymentAmount === '' || paymentAmount === null) {
                jump('#sr-pay-amount input', 'Payment amount is required! (or close Payment)');
                return;
            }
            if (!paymentAccountType) {
                jump('#sr-pay-method button', 'Please select a payment method! (or close Payment)');
                return;
            }
            if (!selectedAccountInfo) {
                jump('#sr-pay-account button', 'Please select an account! (or close Payment)');
                return;
            }
            const accInfo = buildAccInfo();
            if (!(await checkCreditLimit(paymentAmount))) {
                highlightField(document.querySelector('#sr-pay-amount input'));
                return;
            }

            // Customer ke return payment dile account e tk ache kina check (edit hole nijer ager payment bad)
            const payAmt = roundTo2(paymentAmount);
            const sameAcc = (a, b) =>
                `${a?.accountName || a?.bankName || 'Cash'}||${a?.accountNumber || ''}||${a?.accountBranch || ''}` ===
                `${b?.accountName || b?.bankName || 'Cash'}||${b?.accountNumber || ''}||${b?.accountBranch || ''}`;
            let available = await fetchAccountBalance(accInfo);
            if (isEditMode) {
                const oldPay = (selectedOrder.returnHistory || []).find((r) => r.returnId === editReturnId)?.payment;
                if (oldPay && Number(oldPay.amount) > 0 && sameAcc(oldPay.account, accInfo)) {
                    available += Number(oldPay.amount) || 0;
                }
            }
            if (payAmt > available) {
                jump('#sr-pay-amount input', `Insufficient balance in the selected account! Available: ৳${available.toFixed(2)}`);
                return;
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
            const { _id, ...rest } = selectedOrder;

            const returnedItems = selectedOrder.items
                .map((item, index) => {
                    const r = returnInputs[index] || {};
                    return {
                        productId: item.productId,
                        productName: item.productName,
                        returnUnitQty: Number(r.rtUnitQty) || 0,
                        returnSubQty: Number(r.rtSubQty) || 0,
                        returnPcsQty: Number(r.rtPcsQty) || 0,
                        returnTotalQty: getTotalRtQty(index, item),
                        returnFreeUnitQty: Number(r.rtFreeUnitQty) || 0,
                        returnFreeSubQty: Number(r.rtFreeSubQty) || 0,
                        returnFreePcsQty: Number(r.rtFreePcsQty) || 0,
                        returnFreeTotalQty: getItemFreeTotalRtQty(index, item),
                        returnAmount: getReturnAmount(index, item),
                    };
                })
                .filter((it) => it.returnTotalQty > 0 || it.returnFreeTotalQty > 0);

            const freeReturnedItems = (selectedOrder.freeItems || [])
                .map((item, index) => {
                    const r = freeReturnInputs[index] || {};
                    return {
                        productId: item.productId,
                        productName: item.productName,
                        returnUnitQty: Number(r.rtUnitQty) || 0,
                        returnSubQty: Number(r.rtSubQty) || 0,
                        returnPcsQty: Number(r.rtPcsQty) || 0,
                        returnTotalQty: getFreeItemTotalRtQty(index, item),
                    };
                })
                .filter((it) => it.returnTotalQty > 0);

            let updatedReturnHistory;

            if (isEditMode) {
                updatedReturnHistory = (selectedOrder.returnHistory || []).map((ret) => {
                    if (ret.returnId !== editReturnId) return ret;
                    const {
                        damageItems: _damageItems,
                        returnItems: _returnItems,
                        totalReturnDamageItemsQty: _tdq,
                        totalReturnDamageFreeQty: _tdfq,
                        totalReturnDamageAmount: _tda,
                        totalReturnReturnItemsQty: _trq,
                        totalReturnReturnFreeQty: _trfq,
                        totalReturnReturnAmount: _tra,
                        ...cleanRet
                    } = ret;
                    return {
                        ...cleanRet,
                        returnDate,
                        collectedById: collectedBy.id || '',
                        collectedBy: collectedBy.name || '',
                        collectedByRole: collectedBy.role || '',
                        returnNote: returnNote.trim(),
                        items: returnedItems,
                        freeItems: freeReturnedItems,
                        totalReturnPcs,
                        totalReturnFreeQty,
                        totalReturnFreeItemsQty,
                        totalReturnAmount,
                    };
                });
            } else {
                const returnId = `RET-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
                const newReturnEntry = {
                    returnNote: returnNote.trim(),
                    returnId,
                    returnDate,
                    collectedById: collectedBy.id || '',
                    collectedBy: collectedBy.name || '',
                    collectedByRole: collectedBy.role || '',
                    items: returnedItems,
                    freeItems: freeReturnedItems,
                    totalReturnPcs,
                    totalReturnFreeQty,
                    totalReturnFreeItemsQty,
                    totalReturnAmount,
                };
                updatedReturnHistory = [...(selectedOrder.returnHistory || []), newReturnEntry];
            }

            const updatedData = {
                ...rest,
                returnHistory: updatedReturnHistory.map((ret, i) =>
                    (isEditMode ? ret.returnId === editReturnId : i === updatedReturnHistory.length - 1)
                        ? { ...ret, payment: paymentData }
                        : ret
                ),
            };

            const response = await fetch(`http://localhost:5000/sales/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedData),
            });

            if (response.ok) {
                showToast(isEditMode ? 'Sales return successfully updated!' : 'Sales return successfully added!', 'success');
                clearDraft(draftKey);
                setTimeout(() => navigate('/sales-return'), 900);
                return true;
            }
            showToast('Failed to update return!', 'error');
        } catch (error) {
            console.error('Error updating return:', error);
            showToast('Server error while updating return!', 'error');
        }
    };

    // ---------------- Render ----------------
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

    if (notFound || !selectedOrder) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-md w-full">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 flex items-center justify-center mb-4">
                        <PackageX className="w-7 h-7 text-rose-500" />
                    </div>
                    <h2 className="text-lg font-bold text-slate-800">Order Not Found</h2>
                    <p className="text-slate-500 text-sm mt-2">This order record couldn't be found. It may have been deleted.</p>
                    <button onClick={() => navigate('/wholesale')} className="mt-5 bg-brand-600 text-white text-sm font-semibold px-5 py-2.5 inline-flex items-center gap-2 cursor-pointer">
                        <ArrowLeft className="w-4 h-4" /> Back to Wholesale
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full min-w-0 max-w-[1400px] mx-auto p-2 sm:p-3 md:p-4">
            <button
                type="button"
                onClick={() => navigate('/wholesale')}
                className="h-8 px-3 mb-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Wholesale
            </button>

            {/* Top form */}
            <div className="relative z-20 [&_input]:!py-1.5 [&_input]:!text-xs sm:[&_input]:!text-[13px] [&_input]:!rounded-lg max-sm:[&_label]:!text-xs [&_.max-h-56>div]:!py-1.5 [&_.max-h-56_p:first-child]:!text-[13px]">
                <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3">
                    <div className="mb-2 pb-2 border-b border-slate-100">
                        <h3 className="text-sm sm:text-[15px] font-bold text-slate-800">{isEditMode ? 'Edit Sales Return' : 'Sales Return'}</h3>
                        <p className="text-[11px] text-slate-500">Select return date, collected by and return quantity</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
                        <div>
                            <span className={labelCls}>Return Date *</span>
                            <DateInput name="returnDate" value={labelToISO(returnDate)} onChange={handleReturnDateChange} placeholder="Select date" />
                        </div>
                        <div id="sr-collected" className="relative min-w-0">
                            {!isEditMode && (
                                <label
                                    className={`absolute right-0 top-0 z-10 inline-flex items-center gap-1.5 text-[11px] font-semibold select-none ${!saveCollected && !collectedBy.name ? 'text-slate-400 cursor-not-allowed' : 'text-brand-700 cursor-pointer'}`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={saveCollected}
                                        disabled={!saveCollected && !collectedBy.name}
                                        onChange={(e) => handleToggleSaveCollected(e.target.checked)}
                                        className="w-3.5 h-3.5 accent-brand-600 cursor-pointer disabled:cursor-not-allowed"
                                    />
                                    Save
                                </label>
                            )}
                            {saveCollected ? (
                                <div>
                                    <span className={labelCls}>Collected By *</span>
                                    <input readOnly disabled value={collectedSearch} className={compactCls} />
                                </div>
                            ) : (
                                <ComboField
                                    label="Collected By *"
                                    value={collectedSearch}
                                    placeholder="Search delivery man..."
                                    options={collectedOptions}
                                    onType={(val) => {
                                        setCollectedSearch(val);
                                        setCollectedBy({ id: '', name: '', role: '' });
                                    }}
                                    onClear={() => {
                                        setCollectedSearch('');
                                        setCollectedBy({ id: '', name: '', role: '' });
                                    }}
                                    onPick={(o) => {
                                        setCollectedBy({ id: o.raw._id, name: o.raw.name, role: o.raw.role || '' });
                                        setCollectedSearch(o.title);
                                    }}
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="w-full mt-3 relative z-0">
                <div className="bg-white rounded-xl border border-slate-200 p-2 sm:p-3 md:p-4">
                    {/* Product Table */}
                    <div className="relative w-full max-w-full [contain:inline-size] rounded-2xl border border-slate-200 overflow-x-auto">
                        <table className={`w-full table-fixed text-left border-collapse ${freeOpen ? 'min-w-[880px]' : 'min-w-[700px]'}`}>
                            <colgroup>
                                {(freeOpen ? [14, 12, 16, 11, 16, 11, 10, 10] : [18, 15, 19, 14, 8, 12, 14]).map((w, i) => (
                                    <col key={i} style={{ width: `${w}%` }} />
                                ))}
                            </colgroup>
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                    <th className="py-2 px-1.5">Product</th>
                                    <th className="py-2 px-1.5">Company</th>
                                    <th className="py-2 px-1.5 text-brand-700">RT Unit</th>
                                    <th className="py-2 px-1.5 text-brand-700">RT PCS</th>
                                    {freeOpen ? (
                                        <>
                                            <th className="py-2 px-1.5 text-emerald-700 border-l border-slate-200">
                                                <div className="flex items-center justify-between gap-1">
                                                    <span>Free Unit</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFreeOpen(false)}
                                                        aria-label="Hide free columns"
                                                        title="Hide Free"
                                                        className="w-5 h-5 inline-flex items-center justify-center rounded-full bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                                                    >
                                                        −
                                                    </button>
                                                </div>
                                            </th>
                                            <th className="py-2 px-1.5 text-emerald-700">Free PCS</th>
                                        </>
                                    ) : (
                                        <th className="py-2 px-1 text-center border-l border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => setFreeOpen(true)}
                                                aria-label="Show free columns"
                                                title="Show Free"
                                                className="px-1 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                                            >
                                                + Free
                                            </button>
                                        </th>
                                    )}
                                    <th className="py-2 px-1.5 text-amber-700 border-l border-slate-200">Sell (PCS)</th>
                                    <th className="py-2 px-1.5">Return Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-[13px]">
                                {selectedOrder.items.map((item, index) => {
                                    const pcsPerUnit = getPcsPerUnit(item);
                                    const freePcsPerUnit = getItemFreePcsPerUnit(item);
                                    const remainingQty = getRemainingQty(item);
                                    const freeRemainingQty = getFreeRemainingQty(item);
                                    const totalRtQty = getTotalRtQty(index, item);
                                    const totalRtFreeQty = getItemFreeTotalRtQty(index, item);
                                    const ri = returnInputs[index] || {};
                                    const unitLabel = item.unit || 'Pcs';
                                    return (
                                        <tr key={index} className="hover:bg-slate-50/70">
                                            <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                            <td className={`${CELL_TXT} text-slate-600 break-words`}>
                                                {item.company}
                                                {item.companyContact && <span className="block text-[10px] text-slate-400">{item.companyContact}</span>}
                                            </td>

                                            {/* Main RT */}
                                            <td id={`sr-qty-${index}`} colSpan={2} className={CELL}>
                                                <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                    <div className="space-y-1">
                                                        <QtyField label={unitLabel} value={v(ri.rtUnitQty)} disabled={pcsPerUnit <= 0 || remainingQty <= 0} onChange={(val) => handleQty('main', index, 'u', val, item)} />
                                                        {item.parentMode && (
                                                            <QtyField sub label={item.subUnit || 'Sub'} value={v(ri.rtSubQty)} disabled={remainingQty <= 0 || getPcsPerSub(item) <= 0} onChange={(val) => handleQty('main', index, 's', val, item)} />
                                                        )}
                                                    </div>
                                                    <QtyField label="Pcs" value={v(ri.rtPcsQty)} disabled={remainingQty <= 0} onChange={(val) => handleQty('main', index, 'p', val, item)} />
                                                </div>
                                                <p className="mt-1 text-[11px] font-semibold text-brand-700">
                                                    Total: {totalRtQty} | Remaining: {remainingQty}
                                                </p>
                                            </td>

                                            {/* Free RT */}
                                            {freeOpen ? (
                                                <td colSpan={2} className={`${CELL} border-l border-slate-200`}>
                                                    <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                        <div className="space-y-1">
                                                            <QtyField green label={unitLabel} value={v(ri.rtFreeUnitQty)} disabled={freePcsPerUnit <= 0 || freeRemainingQty <= 0} onChange={(val) => handleQty('free', index, 'u', val, item)} />
                                                            {item.parentMode && (
                                                                <QtyField green sub label={item.subUnit || 'Sub'} value={v(ri.rtFreeSubQty)} disabled={freeRemainingQty <= 0 || getPcsPerSub(item) <= 0} onChange={(val) => handleQty('free', index, 's', val, item)} />
                                                            )}
                                                        </div>
                                                        <QtyField green label="Pcs" value={v(ri.rtFreePcsQty)} disabled={freeRemainingQty <= 0} onChange={(val) => handleQty('free', index, 'p', val, item)} />
                                                    </div>
                                                    <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                                                        Total: {totalRtFreeQty} | Remaining: {freeRemainingQty}
                                                    </p>
                                                </td>
                                            ) : (
                                                <td className={`${CELL_TXT} text-center border-l border-slate-200`}>
                                                    {totalRtFreeQty > 0 ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setFreeOpen(true)}
                                                            className="px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                                        >
                                                            {totalRtFreeQty}
                                                        </button>
                                                    ) : (
                                                        <span className="text-slate-300">—</span>
                                                    )}
                                                </td>
                                            )}

                                            {/* Price */}
                                            <td className={`${CELL} border-l border-slate-200`}>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    step="0.01"
                                                    placeholder="0"
                                                    aria-label="Sell Price (PCS)"
                                                    disabled={remainingQty <= 0}
                                                    value={returnPricesPcs[index] === 0 ? '' : returnPricesPcs[index] ?? ''}
                                                    onChange={(e) => handleReturnPricePcsChange(index, e.target.value)}
                                                    className={`${compactCls} !px-2 disabled:opacity-60 disabled:cursor-not-allowed ${NO_SPIN}`}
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
                    {selectedOrder.freeItems && selectedOrder.freeItems.length > 0 && (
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
                                        {selectedOrder.freeItems.map((item, index) => {
                                            const pcsPerUnit = getFreePcsPerUnit(item);
                                            const remainingQty = getFreeItemRemainingQty(item);
                                            const totalRtQty = getFreeItemTotalRtQty(index, item);
                                            const fi = freeReturnInputs[index] || {};
                                            return (
                                                <tr key={index} className="hover:bg-slate-50/70">
                                                    <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                                    <td className={`${CELL_TXT} text-slate-600 break-words`}>
                                                        {item.company}
                                                        {item.companyContact && <span className="block text-[10px] text-slate-400">{item.companyContact}</span>}
                                                    </td>
                                                    <td className={CELL}>
                                                        <div className="space-y-1">
                                                            <QtyField label={item.unit || 'Pcs'} value={v(fi.rtUnitQty)} disabled={pcsPerUnit <= 0 || remainingQty <= 0} onChange={(val) => handleQty('other', index, 'u', val, item)} />
                                                            {item.parentMode && (
                                                                <QtyField sub label={item.subUnit || 'Sub'} value={v(fi.rtSubQty)} disabled={remainingQty <= 0 || getPcsPerSub(item) <= 0} onChange={(val) => handleQty('other', index, 's', val, item)} />
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className={CELL}>
                                                        <QtyField label="Pcs" value={v(fi.rtPcsQty)} disabled={remainingQty <= 0} onChange={(val) => handleQty('other', index, 'p', val, item)} />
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
                                    {(selectedOrder.freeItems || []).length > 0 && <span className="ml-2 text-amber-600">Others Free: {totalReturnFreeItemsQty}</span>}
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
                                <div id="sr-pay-amount">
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
                                            handlePaymentAmountChange(val);
                                        }}
                                        className={compactCls}
                                    />
                                    {accAvailable !== null && (
                                        <p className={`mt-1 text-[11px] font-semibold ${accAvailable < (Number(paymentAmount) || 0) ? 'text-rose-600' : 'text-emerald-600'}`}>
                                            Available: ৳{accAvailable.toFixed(2)}
                                        </p>
                                    )}
                                </div>
                                <div id="sr-pay-method">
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
                                <div id="sr-pay-account">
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

export default SalesReturnDetails;