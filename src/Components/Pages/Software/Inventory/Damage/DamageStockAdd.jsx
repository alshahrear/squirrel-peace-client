import React, { useState, useEffect, useRef } from 'react';
import { FaChevronDown } from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getBatchCostPerPcs } from '../../../Software/Inventory/Stock/StockBatch';
import { fetchAccountBalance } from '../../../Software/Account/AccountBalance';
import useCan from '../../../../../hooks/useCan';
import useDraftState, { clearDraft } from '../../../../../hooks/useDraftState';
import { highlightField } from '../../../../../hooks/fieldHighlight';
import { DateInput } from '../../Product/ProductUi';
import { inputCls, labelCls, ComboField } from '../../Purchase/PurchaseUi';
import { labelToISO } from '../../Purchase/purchaseDate';

const compactCls = `${inputCls} !py-1.5 !text-xs sm:!text-[13px] !rounded-lg`;
const NO_SPIN = '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
const CELL = 'py-2 px-1.5 align-top';
const CELL_TXT = 'pt-3.5 pb-2 px-1.5 align-top';

const QtyField = ({ label, value, onChange, green = false, sub = false }) => {
    const box = green
        ? 'border-emerald-200 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100'
        : 'border-slate-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100';
    const chip = sub
        ? 'bg-slate-100 text-slate-600 border-slate-200'
        : green
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-brand-50 text-brand-700 border-brand-100';
    return (
        <div className={`flex items-stretch min-w-0 rounded-lg border bg-white overflow-hidden ${box}`}>
            <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className={`w-full min-w-[5ch] px-1 sm:px-2 py-1.5 bg-transparent text-xs sm:text-[13px] text-center outline-none ${NO_SPIN}`}
            />
            <span title={label} className={`shrink-0 max-w-[48%] truncate px-1.5 flex items-center border-l text-[11px] sm:text-xs font-semibold select-none ${chip}`}>
                {label}
            </span>
        </div>
    );
};

const roundTo2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

const getFormattedToday = () =>
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const generateInvoiceNo = () => {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${yy}${mm}${dd}${hh}${min}${ss}`;
};

const matchesSearch = (searchText, fields) => {
    const q = (searchText || '').toLowerCase();
    return fields.some((f) => String(f || '').toLowerCase().includes(q));
};

// Combo with disabled support
const Combo = ({ disabled, label, hint, placeholder, ...rest }) =>
    disabled ? (
        <div>
            <span className={labelCls}>
                {label} {hint && <span className="text-amber-600 font-normal">{hint}</span>}
            </span>
            <input disabled placeholder={placeholder} className={compactCls} />
        </div>
    ) : (
        <ComboField label={hint ? `${label} ${hint}` : label} placeholder={placeholder} {...rest} />
    );

// ---------- Item helpers ----------
const buildItem = (product) => {
    const isParent = product.parentUnitUse === true;
    const pcsPerUnit = Number(product.pcsOfUnit) || 1;
    const pcsPerSub = isParent ? (Number(product.subUnitQty) || 1) : 0;
    const sellingPrice = Number(product.sellingPrice) || 0;

    return {
        uniqueId: Date.now() + Math.random(),
        _id: product._id,
        productName: product.productName || '',
        company: product.company || '',
        companyContact: product.companyContact || '',
        sku: product.sku || null,

        sellPricePcs: sellingPrice,
        sellPriceUnit: roundTo2(sellingPrice * pcsPerUnit),
        sellPriceSub: isParent ? roundTo2(sellingPrice * pcsPerSub) : '',

        costPricePcs: Number(product.purchasePrice) || 0,
        costPriceUnit: roundTo2((Number(product.purchasePrice) || 0) * pcsPerUnit),
        costPriceSub: isParent ? roundTo2((Number(product.purchasePrice) || 0) * pcsPerSub) : '',

        unit: isParent ? product.parentUnit : (product.unit || 'Pcs'),
        parentMode: isParent,
        subUnit: isParent ? (product.subUnit || '') : '',
        pcsPerSub,
        subQty: '',

        unitQty: '',
        pcsQty: '',
        pcsPerUnit,
        totalQty: 0,

        freeUnitQty: '',
        freeSubQty: '',
        freePcsQty: '',
        freeQty: 0,

        baseFreeUnitQty: isParent ? 0 : (Number(product.freeProductUnitQty) || 0),
        baseFreeSubQty: isParent ? (Number(product.freeProductSubQty) || 0) : 0,
        baseFreePcsQty: Number(product.freeProductPcsQty) || 0,
    };
};

const applyItemChange = (item, field, value) => {
    if (item.parentMode && ['unitQty', 'subQty', 'pcsQty', 'freeUnitQty', 'freeSubQty', 'freePcsQty'].includes(field)) {
        const numVal = value === '' ? '' : Number(value) || 0;
        const next = { ...item, [field]: numVal };
        const ppu = Number(next.pcsPerUnit) || 1;
        const pps = Number(next.pcsPerSub) || 0;
        next.totalQty =
            (Number(next.unitQty) || 0) * ppu +
            (Number(next.subQty) || 0) * pps +
            (Number(next.pcsQty) || 0);
        next.freeQty =
            (Number(next.freeUnitQty) || 0) * ppu +
            (Number(next.freeSubQty) || 0) * pps +
            (Number(next.freePcsQty) || 0);
        return next;
    }

    if (field === 'unitQty') {
        const numVal = value === '' ? 0 : Number(value) || 0;
        const pcsQtyVal = Number(item.pcsQty) || 0;
        const ppu = Number(item.pcsPerUnit) || 1;
        return {
            ...item,
            unitQty: value === '' ? '' : numVal,
            totalQty: numVal * ppu + pcsQtyVal,
        };
    }

    if (field === 'costPriceUnit') {
        const v = value === '' ? 0 : Number(value) || 0;
        const ppu = Number(item.pcsPerUnit) || 1;
        const pps = Number(item.pcsPerSub) || 0;
        return {
            ...item,
            costPriceUnit: value,
            costPricePcs: roundTo2(v / ppu),
            ...(item.parentMode ? { costPriceSub: roundTo2((v / ppu) * pps) } : {}),
        };
    }

    if (field === 'costPriceSub') {
        const v = value === '' ? 0 : Number(value) || 0;
        const pps = Number(item.pcsPerSub) || 1;
        return {
            ...item,
            costPriceSub: value,
            costPricePcs: value === '' ? '' : roundTo2(v / pps),
        };
    }

    if (field === 'sellPriceUnit') {
        const unitPriceVal = value === '' ? 0 : Number(value) || 0;
        const ppu = Number(item.pcsPerUnit) || 1;
        const pps = Number(item.pcsPerSub) || 0;
        return {
            ...item,
            sellPriceUnit: value,
            sellPricePcs: roundTo2(unitPriceVal / ppu),
            ...(item.parentMode ? { sellPriceSub: roundTo2((unitPriceVal / ppu) * pps) } : {}),
        };
    }

    if (field === 'sellPriceSub') {
        const subPriceVal = value === '' ? 0 : Number(value) || 0;
        const pps = Number(item.pcsPerSub) || 1;
        return {
            ...item,
            sellPriceSub: value,
            sellPricePcs: value === '' ? '' : roundTo2(subPriceVal / pps),
        };
    }

    if (field === 'pcsQty') {
        const numVal = value === '' ? 0 : Number(value) || 0;
        const unitQtyVal = Number(item.unitQty) || 0;
        return {
            ...item,
            pcsQty: value === '' ? '' : numVal,
            totalQty: unitQtyVal * (Number(item.pcsPerUnit) || 1) + numVal,
        };
    }

    if (field === 'freeUnitQty') {
        const numVal = value === '' ? 0 : Number(value) || 0;
        const freePcsQtyVal = Number(item.freePcsQty) || 0;
        return {
            ...item,
            freeUnitQty: value === '' ? '' : numVal,
            freeQty: numVal * (Number(item.pcsPerUnit) || 1) + freePcsQtyVal,
        };
    }

    if (field === 'freePcsQty') {
        const numVal = value === '' ? 0 : Number(value) || 0;
        const freeUnitQtyVal = Number(item.freeUnitQty) || 0;
        return {
            ...item,
            freePcsQty: value === '' ? '' : numVal,
            freeQty: freeUnitQtyVal * (Number(item.pcsPerUnit) || 1) + numVal,
        };
    }

    return { ...item, [field]: value };
};

const restoreItem = (item, index) => {
    const unitQty = Number(item.unitQty) || 0;
    const subQty = Number(item.subQty) || 0;
    const pcsPerUnit =
        Number(item.pcsPerUnit) > 0
            ? Number(item.pcsPerUnit)
            : Number(item.sellPricePcs) > 0
                ? roundTo2(Number(item.sellPriceUnit) / Number(item.sellPricePcs)) || 1
                : 1;
    const freeUnitQtyNum = Number(item.freeUnitQty) || 0;
    const freeSubQtyNum = Number(item.freeSubQty) || 0;
    const freePcsQtyNum = Number(item.freePcsQty) || 0;

    return {
        ...item,
        uniqueId: `${item.productId || 'item'}-${index}-${Date.now()}`,
        _id: item.productId,
        unitQty: unitQty || '',
        subQty: subQty || '',
        pcsQty: item.pcsQty || '',
        pcsPerUnit,
        totalQty: Number(item.totalQty) || 0,
        freeUnitQty: freeUnitQtyNum || '',
        freeSubQty: freeSubQtyNum || '',
        freePcsQty: freePcsQtyNum || '',
        freeQty: Number(item.freeQty) || 0,
        baseFreeUnitQty: unitQty > 0 ? roundTo2(freeUnitQtyNum / unitQty) : 0,
        baseFreeSubQty: unitQty > 0 ? roundTo2(freeSubQtyNum / unitQty) : 0,
        baseFreePcsQty: item.parentMode === true
            ? ((unitQty + subQty) > 0 ? roundTo2(freePcsQtyNum / (unitQty + subQty)) : 0)
            : (unitQty > 0 ? roundTo2(freePcsQtyNum / unitQty) : 0),
    };
};

const getUnitTotal = (i) => (Number(i.unitQty) || 0) * (Number(i.sellPriceUnit) || 0);
const getPcsTotal = (i) => (Number(i.pcsQty) || 0) * (Number(i.sellPricePcs) || 0);
const getSubTotal = (i) => (Number(i.subQty) || 0) * (Number(i.sellPriceSub) || 0);
const getRowGross = (i) => getUnitTotal(i) + getSubTotal(i) + getPcsTotal(i);

const getUnitCost = (i) => (Number(i.unitQty) || 0) * (Number(i.costPriceUnit) || 0);
const getSubCost = (i) => (Number(i.subQty) || 0) * (Number(i.costPriceSub) || 0);
const getPcsCost = (i) => (Number(i.pcsQty) || 0) * (Number(i.costPricePcs) || 0);
const getRowCost = (i) => getUnitCost(i) + getSubCost(i) + getPcsCost(i);

// Stock er batch (FIFO) onujayi main qty er cost hisab
const getCostBreakdown = (stock, qty) => {
    let remaining = Number(qty) || 0;
    const lines = [];
    (stock?.batches || []).forEach((b) => {
        if (remaining <= 0) return;
        const take = Math.min(Number(b.paid) || 0, remaining);
        if (take <= 0) return;
        const cost = Number(b.cost) || 0;
        lines.push({
            batchNo: b.batchNo,
            invoiceNo: b.invoiceNo,
            qty: take,
            cost,
            amount: roundTo2(take * cost),
        });
        remaining -= take;
    });
    return lines;
};

const priceOk = (v) => /^\d*\.?\d{0,2}$/.test(v);

// ---------- Small price field ----------
const PriceField = ({ label, value, onChange, disabled, hint, tone = 'slate' }) => {
    const tones = {
        slate: 'text-slate-500',
        brand: 'text-brand-700',
        fuchsia: 'text-fuchsia-700',
        teal: 'text-teal-700',
    };
    return (
        <div className="min-w-0">
            <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                title={label}
                aria-label={label}
                disabled={disabled}
                value={value ?? ''}
                onChange={(e) => priceOk(e.target.value) && onChange(e.target.value)}
                className={`${compactCls} !px-2`}
            />
            <p className={`mt-1 text-[10px] xl:text-[11px] leading-tight font-semibold break-words ${tones[tone]}`}>
                {label}: {hint}
            </p>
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

const DamageStockAdd = () => {
    const { canAdd, canEdit } = useCan('damage_stock_invoice');
    const navigate = useNavigate();
    const location = useLocation();
    const editingDamage = location.state?.damage || null;
    const isEditMode = !!editingDamage;
    const editId = editingDamage?._id || null;

    const draftKey = editId ? `damageForm:${editId}` : 'damageForm:new';
    const [draft, setDraft] = useDraftState(draftKey, () => {
        const pay = editingDamage?.payment || null;
        const acc = pay?.account || {};
        return {
            formData: {
                customerId: editingDamage?.customerId || '',
                customer: editingDamage?.customer || '',
                customerContact: editingDamage?.phone || '',
                customerAddress: editingDamage?.address || '',
                company: editingDamage?.company || '',
                category: editingDamage?.category || '',
                date: editingDamage?.damageDate || getFormattedToday(),
                companyContact: editingDamage?.companyContact || '',
                collectedById: editingDamage?.collectedById || '',
                collectedBy: editingDamage?.collectedBy || '',
                collectedByRole: editingDamage?.collectedByRole || '',
            },
            search: {
                customer: editingDamage?.customer || '',
                company: editingDamage?.company || '',
                category: editingDamage?.category || '',
                collectedBy: editingDamage?.collectedBy
                    ? `${editingDamage.collectedBy}${editingDamage.collectedByRole ? ` (${editingDamage.collectedByRole})` : ''}`
                    : '',
                product: '',
            },
            items: (editingDamage?.items || []).map(restoreItem),
            note: editingDamage?.note || '',
            paymentOpen: !!pay,
            paymentAmount: pay?.amount ?? '',
            paymentAmountTouched: !!pay,
            paymentAccountType: pay?.method || '',
            selectedAccountKey: !pay ? ''
                : pay.method === 'Bank' ? `${acc.bankName}-${acc.accountNumber}-${acc.accountBranch}`
                    : pay.method === 'Mobile Banking' ? `${acc.accountName}-${acc.accountNumber}`
                        : 'cash',
            paymentNote: pay?.note || '',
        };
    });
    const {
        formData, search, items, note, paymentOpen, paymentAmount,
        paymentAmountTouched, paymentAccountType, selectedAccountKey, paymentNote,
    } = draft;
    const setField = (key) => (v) => setDraft((d) => ({ ...d, [key]: typeof v === 'function' ? v(d[key]) : v }));
    const setFormData = setField('formData');
    const setSearch = setField('search');
    const setItems = setField('items');
    const setNote = setField('note');
    const setPaymentOpen = setField('paymentOpen');
    const setPaymentAmount = setField('paymentAmount');
    const setPaymentAmountTouched = setField('paymentAmountTouched');
    const setPaymentAccountType = setField('paymentAccountType');
    const setSelectedAccountKey = setField('selectedAccountKey');
    const setPaymentNote = setField('paymentNote');

    const [meUser, setMeUser] = useState(null);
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

    const [deliveryMen, setDeliveryMen] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [stockMap, setStockMap] = useState(null);

    const updateSearch = (key, value) => setSearch((p) => ({ ...p, [key]: value }));
    const updateForm = (fields) => setFormData((p) => ({ ...p, ...fields }));

    // ---------- Save Collected By (database এ save থাকবে) ----------
    const [saveCollected, setSaveCollected] = useState(false);

    useEffect(() => {
        if (isEditMode) return;
        fetch('http://localhost:5000/feature/damageSaveCollectedBy')
            .then((res) => res.json())
            .then((data) => {
                if (data.enabled && data.value && data.value.id) {
                    updateForm({
                        collectedById: data.value.id,
                        collectedBy: data.value.name,
                        collectedByRole: data.value.role || '',
                    });
                    updateSearch('collectedBy', data.value.label || data.value.name);
                    setSaveCollected(true);
                }
            })
            .catch((error) => console.error('Error fetching saved collected by:', error));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleToggleSaveCollected = (checked) => {
        if (checked && !formData.collectedById) return;
        setSaveCollected(checked);
        fetch('http://localhost:5000/feature/damageSaveCollectedBy', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                enabled: checked,
                value: checked
                    ? {
                        id: formData.collectedById,
                        name: formData.collectedBy,
                        role: formData.collectedByRole,
                        label: search.collectedBy,
                    }
                    : null,
            }),
        })
            .then((res) => {
                if (!res.ok) throw new Error('Save failed');
            })
            .catch(() => setSaveCollected(!checked));
    };

    const [isSaving, setIsSaving] = useState(false);
    const [freeOpen, setFreeOpen] = useState(() => items.some((i) => Number(i.freeQty) > 0));

    const showToast = (message, isError = false) => (isError ? toast.error(message) : toast.success(message));

    // ---------- Payment (shudhu customer select thakle, optional, default disabled) ----------
    const [investments, setInvestments] = useState([]);
    const [accAvailable, setAccAvailable] = useState(null);

    useEffect(() => {
        fetch('http://localhost:5000/investment')
            .then((res) => res.json())
            .then((data) => setInvestments(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Error fetching investments:', error));
    }, []);

    const accountTypes = [...new Set(investments.map((inv) => inv.accountType).filter(Boolean))];
    const getAccountKey = (inv) => {
        if (inv.accountType === 'Bank') return `${inv.bankName}-${inv.accountNumber}-${inv.accountBranch}`;
        if (inv.accountType === 'Mobile Banking') return `${inv.accountName}-${inv.accountNumber}`;
        return 'cash';
    };
    const uniqueAccountsMap = new Map();
    investments
        .filter((inv) => inv.accountType === paymentAccountType)
        .forEach((inv) => {
            const k = getAccountKey(inv);
            if (!uniqueAccountsMap.has(k)) uniqueAccountsMap.set(k, inv);
        });
    const uniqueAccounts = Array.from(uniqueAccountsMap.values());
    const selectedAccountInfo = uniqueAccounts.find((inv) => getAccountKey(inv) === selectedAccountKey);

    // Selected account e ekhon koto tk ache (live, 5 sec por por refresh)
    useEffect(() => {
        if (!paymentOpen || !formData.customerId || !selectedAccountInfo) {
            setAccAvailable(null);
            return;
        }
        let cancelled = false;
        let acc = { accountName: 'Cash' };
        if (paymentAccountType === 'Bank') {
            acc = {
                bankName: selectedAccountInfo.bankName || '',
                accountNumber: selectedAccountInfo.accountNumber || '',
                accountBranch: selectedAccountInfo.accountBranch || '',
            };
        } else if (paymentAccountType === 'Mobile Banking') {
            acc = {
                accountName: selectedAccountInfo.accountName || '',
                accountNumber: selectedAccountInfo.accountNumber || '',
            };
        }
        const keyOf = (a) => `${a?.accountName || a?.bankName || 'Cash'}||${a?.accountNumber || ''}||${a?.accountBranch || ''}`;
        const loadBal = () =>
            fetchAccountBalance(acc).then((bal) => {
                if (cancelled) return;
                let avail = bal;
                const oldPay = editingDamage?.payment;
                if (isEditMode && oldPay && Number(oldPay.amount) > 0 && keyOf(oldPay.account) === keyOf(acc)) {
                    avail += Number(oldPay.amount) || 0;
                }
                setAccAvailable(Math.round(avail * 100) / 100);
            });
        loadBal();
        window.addEventListener('focus', loadBal);
        return () => {
            cancelled = true;
            window.removeEventListener('focus', loadBal);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paymentOpen, selectedAccountKey, paymentAccountType, investments, formData.customerId]);

    // ---------- Fetch ----------
    useEffect(() => {
        const load = (endpoint, setter, filterFn) =>
            fetch(`http://localhost:5000/${endpoint}`)
                .then((r) => r.json())
                .then((d) => setter(Array.isArray(d) ? (filterFn ? d.filter(filterFn) : d) : []))
                .catch((e) => console.error(e));
        load('customer', setCustomers);
        load('company', setCompanies);
        load('category', setCategories, (c) => c.isActive === true);
        load('product', setProducts);
        load('user', setDeliveryMen);
        // Cost StockBatch.jsx er central function (getBatchCostPerPcs) theke ashbe
        Promise.all([
            fetch(`http://localhost:5000/bulk-return-stock${editId ? `?excludeDamageId=${editId}` : ''}`).then((r) => r.json()),
            fetch('http://localhost:5000/stock-purchase').then((r) => r.json()).catch(() => []),
            fetch('http://localhost:5000/purchase').then((r) => r.json()).catch(() => []),
        ])
            .then(([d, batchList, purchaseList]) => {
                const stock = d && typeof d === 'object' ? d : {};
                const bMap = new Map((Array.isArray(batchList) ? batchList : []).map((b) => [String(b._id), b]));
                const pMap = new Map((Array.isArray(purchaseList) ? purchaseList : []).map((p) => [String(p._id), p]));
                const fixed = {};
                Object.keys(stock).forEach((k) => {
                    fixed[k] = {
                        ...stock[k],
                        batches: (stock[k].batches || []).map((bt) => {
                            const b = bMap.get(String(bt.batchId));
                            return b ? { ...bt, cost: getBatchCostPerPcs(b, pMap.get(String(b.purchaseId))) } : bt;
                        }),
                    };
                });
                setStockMap(fixed);
            })
            .catch((e) => console.error(e));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);


    // ---------- Customer ----------
    const filteredCustomers = customers.filter((c) =>
        matchesSearch(search.customer, [c.businessName, c.contactNumber, c.address, c.route])
    );

    // Customer change/select/clear hole full page reset (items, note, company, category, product search)
    const resetPageData = () => {
        setItems([]);
        setNote('');
        setFormData((p) => ({
            ...p,
            company: '',
            companyContact: '',
            category: '',
            ...(saveCollected ? {} : { collectedById: '', collectedBy: '', collectedByRole: '' }),
        }));
        setPaymentOpen(false);
        setPaymentAmountTouched(false);
        setSearch((p) => ({
            ...p,
            company: '',
            category: '',
            ...(saveCollected ? {} : { collectedBy: '' }),
            product: '',
        }));
    };

    // ---------- Collected By (Delivery Man, optional, customer select korle enable) ----------
    const meOption = meUser
        ? [{ key: `me-${meUser._id}`, title: `${meUser.name} (${meUser.role})`, sub: '', raw: { _id: meUser._id, name: meUser.name, role: meUser.role } }]
        : [];
    const collectedOptions = [
        ...meOption.filter((o) => o.title.toLowerCase().includes((search.collectedBy || '').toLowerCase())),
        ...deliveryMen
            .filter((u) => u.role === 'Delivery Man' && u.isActive === true)
            .filter((u) => matchesSearch(search.collectedBy, [u.name, u.phone]))
            .map((u) => ({ key: u._id, title: `${u.name} (${u.role})`, sub: u.phone ? `📞 ${u.phone}` : '', raw: u })),
    ];

    const handleSelectCollectedBy = (o) => {
        updateForm({ collectedById: o.raw._id, collectedBy: o.raw.name, collectedByRole: o.raw.role || '' });
        updateSearch('collectedBy', o.title);
    };

    const handleClearCollectedBy = () => {
        updateSearch('collectedBy', '');
        updateForm({ collectedById: '', collectedBy: '', collectedByRole: '' });
    };

    const handleSelectCustomer = (c) => {
        if (String(formData.customerId) !== String(c._id) && (formData.customerId || items.length > 0)) resetPageData();
        updateForm({
            customerId: c._id,
            customer: c.businessName,
            customerContact: c.contactNumber || '',
            customerAddress: c.address || '',
        });
        updateSearch('customer', `${c.businessName}${c.contactNumber ? ` (${c.contactNumber})` : ''}`);
    };

    const handleClearCustomer = () => {
        resetPageData();
        updateSearch('customer', '');
        updateForm({ customerId: '', customer: '', customerContact: '', customerAddress: '' });
    };

    // ---------- Company (optional) ----------
    const filteredCompanies = companies.filter((c) =>
        matchesSearch(search.company, [c.businessName, c.contactNumber, c.address])
    );

    const handleSelectCompany = (c) => {
        updateForm({ company: c.businessName, companyContact: c.contactNumber || '' });
        updateSearch('company', `${c.businessName}${c.contactNumber ? ` (${c.contactNumber})` : ''}`);
        updateSearch('product', '');
    };

    const handleClearCompany = () => {
        updateForm({ company: '', companyContact: '' });
        updateSearch('company', '');
        updateSearch('product', '');
    };

    // ---------- Category ----------
    const filteredCategories = categories.filter((c) => matchesSearch(search.category, [c.name]));

    const handleSelectCategory = (cat) => {
        updateForm({ category: cat.name });
        updateSearch('category', cat.name);
        updateSearch('product', '');
    };

    const handleClearCategory = () => {
        updateForm({ category: '' });
        updateSearch('category', '');
        updateSearch('product', '');
    };

    // ---------- Date ----------
    const handleDateChange = (e) => {
        const raw = e.target.value;
        if (raw) {
            const [y, m, d] = raw.split('-');
            const formatted = new Date(y, m - 1, d).toLocaleDateString('en-GB', {
                day: '2-digit', month: 'short', year: 'numeric',
            });
            updateForm({ date: formatted });
        }
    };

    // ---------- Product ----------
    const filteredProducts = products.filter((prod) => {
        if (!prod.productName) return false;
        if (prod.isActive !== true) return false;
        if (formData.company && (prod.company !== formData.company || (formData.companyContact && prod.companyContact && prod.companyContact !== formData.companyContact))) return false;
        if (formData.category && prod.category !== formData.category) return false;
        if (items.some((i) => String(i._id) === String(prod._id))) return false;
        return matchesSearch(search.product, [prod.productName, prod.sku]);
    });

    const handleSelectProduct = (product) => {
        setItems((prev) => [...prev, buildItem(product)]);
        updateSearch('product', '');
    };

    const handleRemoveItem = (uniqueId) =>
        setItems((prev) => prev.filter((i) => i.uniqueId !== uniqueId));

    const getStock = (item) =>
        stockMap
            ? stockMap[String(item._id)] || stockMap[`name:${item.productName}`] || { paid: 0, free: 0 }
            : null;

    const handleItemChange = (uniqueId, field, value) => {
        if (value !== '' && Number(value) < 0) return;
        const item = items.find((i) => i.uniqueId === uniqueId);
        if (!item) return;
        const next = applyItemChange(item, field, value);

        if (
            !formData.customerId &&
            ['unitQty', 'subQty', 'pcsQty', 'freeUnitQty', 'freeSubQty', 'freePcsQty'].includes(field)
        ) {
            const stock = getStock(item);
            if (stock) {
                if (Number(next.totalQty) > stock.paid) {
                    return showToast(`Main stock e matro ${stock.paid} pcs ache!`, true);
                }
                if (Number(next.freeQty) > stock.free) {
                    return showToast(`Free stock e matro ${stock.free} pcs ache!`, true);
                }
            }
        }

        setItems((prev) => prev.map((i) => (i.uniqueId === uniqueId ? next : i)));
    };

    // ---------- Totals ----------
    const isStockMode = !formData.customerId;
    const getItemBreakdown = (item) => getCostBreakdown(getStock(item), item.totalQty);
    const getItemAmount = (item) =>
        isStockMode
            ? roundTo2(getItemBreakdown(item).reduce((s, l) => s + l.amount, 0))
            : roundTo2(getRowGross(item));
    const subTotal = roundTo2(items.reduce((t, i) => t + getItemAmount(i), 0));
    const damageAmount = subTotal;
    const damageCostAmount = isStockMode ? damageAmount : roundTo2(items.reduce((t, i) => t + getRowCost(i), 0));

    useEffect(() => {
        if (!paymentAmountTouched) setPaymentAmount(roundTo2(damageAmount));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [damageAmount, paymentAmountTouched]);
    const uniqueUnits = [...new Set(items.map((i) => i.unit || 'Pcs'))];
    const sellPriceUnitLabel = uniqueUnits.length === 1 ? uniqueUnits[0] : 'Unit';

    // Credit Limit check: damage payment dile customer er Get amount creditLimit er beshi hobe kina
    const checkCreditLimit = async (paidNow) => {
        try {
            const n = (v) => Number(v) || 0;
            const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
            const name = String(formData.customer || '').trim().toLowerCase();
            const myPhone = String(formData.customerContact || '').trim();
            const same = (a, ph) =>
                String(a || '').trim().toLowerCase() === name &&
                (!ph || !myPhone || String(ph).trim() === myPhone);
            const itemAmt = (it) =>
                Number(it.itemTotal ?? it.subtotal ?? (n(it.sellPricePcs ?? it.sellPrice) * n(it.totalQty))) || 0;
            const sumItems = (list) => (list || []).reduce((s, it) => s + itemAmt(it), 0);
            const safe = async (url) => {
                const r = await fetch(url);
                const d = await r.json();
                if (!r.ok || !Array.isArray(d)) throw new Error('load failed');
                return d;
            };

            const [sales, bulks, damages, custList, duePays] = await Promise.all([
                safe('http://localhost:5000/sales'),
                safe('http://localhost:5000/sales-bulk-return'),
                safe('http://localhost:5000/sales-damage'),
                safe('http://localhost:5000/customer'),
                safe('http://localhost:5000/sales-due-payment'),
            ]);

            const info =
                custList.find((c) => String(c._id) === String(formData.customerId)) ||
                custList.find((c) => String(c.businessName || '').trim().toLowerCase() === name);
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

            // Sales return
            sales.forEach((s) => {
                if (!same(s.customer, s.phone)) return;
                (s.returnHistory || []).forEach((ret) => {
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

            // Damage (standalone) - edit hole nijer entry bad
            damages.forEach((d) => {
                if (!d.customer || !same(d.customer, d.phone)) return;
                if (isEditMode && String(d._id) === String(editId)) return;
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

            // Ei damage + payment er effect
            const thisAmt = roundTo2(damageAmount);
            const thisPaid = roundTo2(paidNow);
            pay += Math.max(thisAmt - thisPaid, 0);
            get += Math.max(thisPaid - thisAmt, 0);

            const net = r2(pay - get);
            const finalGet = net < 0 ? -net : 0;

            if (finalGet > limit) {
                showToast(
                    `Credit limit cross hoye jabe! Limit: ৳${limit}, Total Get hobe: ৳${finalGet}. Payment amount kom din.`,
                    true
                );
                return false;
            }
            return true;
        } catch (error) {
            console.error('Error checking credit limit:', error);
            showToast('Credit limit check করা যায়নি, আবার চেষ্টা করুন!', true);
            return false;
        }
    };

    // ---------- Submit ----------
    const submitLock = useRef(false);
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitLock.current) return;
        submitLock.current = true;
        setIsSaving(true);
        let done = false;
        try {
            done = (await handleSubmitInner()) === true;
        } finally {
            if (!done) {
                submitLock.current = false;
                setIsSaving(false);
            }
        }
    };

    const handleSubmitInner = async () => {
        if (isEditMode ? !canEdit : !canAdd) {
            return showToast(isEditMode ? 'আপনার Edit করার অনুমতি নেই!' : 'আপনার Add করার অনুমতি নেই!', true);
        }

        const mark = (id, selector = 'input') => highlightField(document.getElementById(id)?.querySelector(selector));
        const jump = (id, message, selector) => {
            showToast(message, true);
            mark(id, selector);
        };

        if (!formData.date) return jump('dmg-date', 'Date is required!', 'input, button');
        if (formData.customerId && !formData.collectedBy) return jump('dmg-collected', 'Collected By is required!', 'input:not([type="checkbox"])');
        if (items.length === 0) return jump('dmg-product', 'Please add at least one product!');
        const noQty = items.find((i) => (Number(i.totalQty) || 0) <= 0 && (Number(i.freeQty) || 0) <= 0);
        if (noQty) return jump(`dmg-item-${noQty.uniqueId}`, 'Each product must have a valid quantity!');

        if (!formData.customerId && !stockMap) return showToast('Stock এখনো load হয়নি!', true);
        if (!formData.customerId && stockMap) {
            for (const i of items) {
                const st = getStock(i);
                if (st && (Number(i.totalQty) > st.paid || Number(i.freeQty) > st.free)) {
                    return jump(`dmg-item-${i.uniqueId}`, `${i.productName}: stock e Main ${st.paid}, Free ${st.free} pcs ache!`);
                }
            }
        }

        // ---------- Payment validation (shudhu customer thakle + Payment open thakle) ----------
        let paymentData = null;
        if (formData.customerId && paymentOpen) {
            if (paymentAmount === '' || paymentAmount === null) {
                return jump('dmg-pay-amount', 'Payment amount is required! (or close Payment)');
            }
            if (!paymentAccountType) {
                return jump('dmg-pay-method', 'Please select a payment method! (or close Payment)', 'button');
            }
            if (!selectedAccountInfo) {
                return jump('dmg-pay-account', 'Please select an account! (or close Payment)', 'button');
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
            if (!(await checkCreditLimit(paymentAmount))) return mark('dmg-pay-amount');

            // Account e tk ache kina check (edit hole nijer ager payment bad)
            const sameAcc = (a, b) =>
                `${a?.accountName || a?.bankName || 'Cash'}||${a?.accountNumber || ''}||${a?.accountBranch || ''}` ===
                `${b?.accountName || b?.bankName || 'Cash'}||${b?.accountNumber || ''}||${b?.accountBranch || ''}`;
            let available = await fetchAccountBalance(accInfo);
            const oldPay = editingDamage?.payment;
            if (isEditMode && oldPay && Number(oldPay.amount) > 0 && sameAcc(oldPay.account, accInfo)) {
                available += Number(oldPay.amount) || 0;
            }
            if (roundTo2(paymentAmount) > available) {
                return jump('dmg-pay-amount', `Insufficient balance in the selected account! Available: ৳${available.toFixed(2)}`);
            }

            paymentData = {
                amount: roundTo2(paymentAmount),
                method: paymentAccountType,
                account: accInfo,
                note: paymentNote,
            };
        }

        const itemsPayload = items.map((i) => ({
            productId: i._id,
            productName: i.productName,
            company: i.company,
            companyContact: i.companyContact || '',
            sku: i.sku,
            sellPricePcs: isStockMode ? 0 : roundTo2(i.sellPricePcs),
            sellPriceUnit: isStockMode ? 0 : roundTo2(i.sellPriceUnit),
            sellPriceSub: isStockMode ? 0 : roundTo2(i.sellPriceSub),
            unit: i.unit || 'Pcs',
            parentMode: i.parentMode === true,
            subUnit: i.subUnit || '',
            pcsPerUnit: Number(i.pcsPerUnit) || 1,
            pcsPerSub: Number(i.pcsPerSub) || 0,
            unitQty: Number(i.unitQty) || 0,
            subQty: Number(i.subQty) || 0,
            pcsQty: Number(i.pcsQty) || 0,
            totalQty: Number(i.totalQty) || 0,
            freeUnitQty: Number(i.freeUnitQty) || 0,
            freeSubQty: Number(i.freeSubQty) || 0,
            freePcsQty: Number(i.freePcsQty) || 0,
            freeQty: Number(i.freeQty) || 0,
            itemTotal: getItemAmount(i),
            costBreakdown: isStockMode ? getItemBreakdown(i) : [],
            ...(isStockMode
                ? {}
                : {
                    costPricePcs: roundTo2(i.costPricePcs),
                    costPriceUnit: roundTo2(i.costPriceUnit),
                    costPriceSub: roundTo2(i.costPriceSub),
                    itemCostTotal: roundTo2(getRowCost(i)),
                }),
        }));

        const payload = {
            invoiceNo: isEditMode ? editingDamage.invoiceNo : generateInvoiceNo(),
            customerId: formData.customerId,
            customer: formData.customer,
            phone: formData.customerContact,
            address: formData.customerAddress,
            company: formData.company,
            companyContact: formData.companyContact || '',
            category: formData.category,
            damageDate: formData.date,
            collectedById: formData.customerId ? (formData.collectedById || '') : '',
            collectedBy: formData.customerId ? (formData.collectedBy || '') : '',
            collectedByRole: formData.customerId ? (formData.collectedByRole || '') : '',
            payment: paymentData,
            items: itemsPayload,
            damageAmount,
            ...(isStockMode ? {} : { damageCostAmount }),
            note,
        };

        try {
            setIsSaving(true);
            const url = isEditMode
                ? `http://localhost:5000/sales-damage/${editId}`
                : 'http://localhost:5000/sales-damage';
            const res = await fetch(url, {
                method: isEditMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                if (err.shortages?.length) {
                    setIsSaving(false);
                    return showToast(
                        `Stock nai: ${err.shortages.map((s) => `${s.productName} (stock ${s.available})`).join(', ')}`,
                        true
                    );
                }
                throw new Error(err.message);
            }
            await res.json();
            clearDraft(draftKey);
            showToast(isEditMode ? 'Damage updated successfully!' : 'Damage added successfully!');
            setTimeout(() => navigate('/damage-stock-invoice', { replace: true }), 1000);
            return true;
        } catch (error) {
            console.error(error);
            setIsSaving(false);
            showToast(error.message || 'Failed to save damage. Try again.', true);
        }
    };

    const num = (id, field) => (v) => /^\d*$/.test(v) && handleItemChange(id, field, v);

    return (
        <div className="w-full min-w-0 max-w-[1400px] mx-auto p-2 sm:p-3 md:p-4">
            {/* Top form */}
            <div className="relative z-20 [&_input]:!py-1.5 [&_input]:!text-xs sm:[&_input]:!text-[13px] [&_input]:!rounded-lg max-sm:[&_label]:!text-xs [&_.max-h-56>div]:!py-1.5 [&_.max-h-56_p:first-child]:!text-[13px]">
                <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3">
                    <div className="mb-2 pb-2 border-b border-slate-100">
                        <h3 className="text-sm sm:text-[15px] font-bold text-slate-800">{isEditMode ? 'Edit Damage' : 'Add Damage'}</h3>
                        <p className="text-[11px] text-slate-500">Select customer and damaged products</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
                        <Combo
                            label="Customer"
                            placeholder="Search customer (optional)..."
                            value={search.customer}
                            options={filteredCustomers.map((c) => ({
                                key: c._id,
                                title: c.businessName,
                                sub: [c.contactNumber, c.address].filter(Boolean).join(' | '),
                                raw: c,
                            }))}
                            onType={(text) => {
                                if (formData.customerId) {
                                    resetPageData();
                                    updateForm({ customerId: '', customer: '', customerContact: '', customerAddress: '' });
                                }
                                updateSearch('customer', text);
                            }}
                            onClear={handleClearCustomer}
                            onPick={(o) => handleSelectCustomer(o.raw)}
                        />

                        <Combo
                            label="Filter by Company"
                            placeholder="Search company (optional)..."
                            value={search.company}
                            options={filteredCompanies.map((c) => ({
                                key: c._id,
                                title: c.businessName,
                                sub: [c.contactNumber, c.address].filter(Boolean).join(' | '),
                                raw: c,
                            }))}
                            onType={(text) => {
                                updateSearch('company', text);
                                updateForm({ company: '', companyContact: '' });
                            }}
                            onClear={handleClearCompany}
                            onPick={(o) => handleSelectCompany(o.raw)}
                        />

                        <Combo
                            label="Filter by Category"
                            placeholder="Search category..."
                            value={search.category}
                            options={filteredCategories.map((c) => ({ key: c._id, title: c.name, raw: c }))}
                            onType={(text) => {
                                updateSearch('category', text);
                                updateForm({ category: '' });
                            }}
                            onClear={handleClearCategory}
                            onPick={(o) => handleSelectCategory(o.raw)}
                        />

                        <div id="dmg-date">
                            <span className={labelCls}>Date *</span>
                            <DateInput name="date" value={labelToISO(formData.date)} onChange={handleDateChange} placeholder="Select date" />
                        </div>

                        <div id="dmg-collected" className="relative min-w-0">
                            {!isEditMode && formData.customerId && (
                                <label
                                    className={`absolute right-0 top-0 z-10 inline-flex items-center gap-1.5 text-[11px] font-semibold select-none ${!saveCollected && !formData.collectedById ? 'text-slate-400 cursor-not-allowed' : 'text-brand-700 cursor-pointer'}`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={saveCollected}
                                        disabled={!saveCollected && !formData.collectedById}
                                        onChange={(e) => handleToggleSaveCollected(e.target.checked)}
                                        className="w-3.5 h-3.5 accent-brand-600 cursor-pointer disabled:cursor-not-allowed"
                                    />
                                    Save
                                </label>
                            )}
                            {saveCollected && formData.customerId ? (
                                <div>
                                    <span className={labelCls}>Collected By *</span>
                                    <input readOnly disabled value={search.collectedBy} className={compactCls} />
                                </div>
                            ) : (
                                <Combo
                                    label="Collected By"
                                    hint={!formData.customerId ? '(Select customer first)' : '*'}
                                    disabled={!formData.customerId}
                                    placeholder={formData.customerId ? 'Search delivery man...' : 'Select a customer first...'}
                                    value={search.collectedBy}
                                    options={collectedOptions}
                                    onType={(text) => {
                                        updateSearch('collectedBy', text);
                                        updateForm({ collectedById: '', collectedBy: '', collectedByRole: '' });
                                    }}
                                    onClear={handleClearCollectedBy}
                                    onPick={(o) => handleSelectCollectedBy(o)}
                                />
                            )}
                        </div>
                    </div>

                    <div id="dmg-product" className="mt-2.5 rounded-xl border border-brand-100 bg-brand-50/40 p-2 sm:p-2.5">
                        <ComboField
                            label={`Select Product *${formData.company || formData.category ? `  (Filtered by ${[formData.company, formData.category].filter(Boolean).join(' • ')})` : ''}`}
                            placeholder="Search name or SKU..."
                            value={search.product}
                            options={filteredProducts.map((p) => ({
                                key: p._id,
                                title: p.productName,
                                sub: `Company: ${p.company}${p.companyContact ? ` (${p.companyContact})` : ''}${p.category ? ` | Category: ${p.category}` : ''}${p.sellingPrice ? ` | ৳${p.sellingPrice}` : ''}${p.sku ? ` | SKU: ${p.sku}` : ''}`,
                                raw: p,
                            }))}
                            onType={(text) => updateSearch('product', text)}
                            onClear={() => updateSearch('product', '')}
                            onPick={(o) => handleSelectProduct(o.raw)}
                        />
                    </div>
                </div>
            </div>

            <div className="w-full mt-3 relative z-0">
                <div className="bg-white rounded-xl border border-slate-200 p-2 sm:p-3 md:p-4">
                    <form onSubmit={handleSubmit}>
                        {/* Product Table */}
                        {items.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 py-5 px-4 text-center text-[13px] text-slate-400">
                                No products added yet. Please select a product above.
                            </div>
                        ) : (
                            <div className="relative w-full max-w-full [contain:inline-size] rounded-2xl border border-slate-200 overflow-x-auto">
                                <table className={`w-full table-fixed text-left border-collapse ${isStockMode ? (freeOpen ? 'min-w-[760px]' : 'min-w-[600px]') : (freeOpen ? 'min-w-[980px]' : 'min-w-[820px]')}`}>
                                    <colgroup>
                                        {(isStockMode
                                            ? (freeOpen ? [15, 13, 17, 12, 17, 12, 10, 4] : [19, 16, 21, 15, 8, 16, 5])
                                            : (freeOpen ? [9, 9, 12, 8, 12, 8, 8, 7, 8, 7, 8, 4] : [11, 11, 13, 9, 6, 9, 8, 9, 8, 11, 5])
                                        ).map((w, i) => (
                                            <col key={i} style={{ width: `${w}%` }} />
                                        ))}
                                    </colgroup>
                                    <thead>
                                        <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                            <th className="py-2 px-1.5">Product</th>
                                            <th className="py-2 px-1.5">Company</th>
                                            <th className="py-2 px-1.5 text-brand-700">Unit Qty</th>
                                            <th className="py-2 px-1.5 text-brand-700">PCS Qty</th>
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
                                            {!isStockMode && (
                                                <>
                                                    <th className="py-2 px-1.5 text-amber-700 border-l border-slate-200">Cost ({sellPriceUnitLabel})</th>
                                                    <th className="py-2 px-1.5 text-amber-700">Cost (PCS)</th>
                                                    <th className="py-2 px-1.5 border-l border-slate-200">Sell ({sellPriceUnitLabel})</th>
                                                    <th className="py-2 px-1.5">Sell (PCS)</th>
                                                </>
                                            )}
                                            <th className="py-2 px-1.5">{isStockMode ? 'Cost Total' : 'Item Total'}</th>
                                            <th className="py-2 px-1"><span className="sr-only">Action</span></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-[13px]">
                                        {items.map((item) => {
                                            const rowTotal = getItemAmount(item);
                                            const breakdown = isStockMode ? getItemBreakdown(item) : [];
                                            const st = getStock(item);
                                            const unitLabel = item.unit || 'Pcs';
                                            const id = item.uniqueId;
                                            const price = (field) => (v) => handleItemChange(id, field, v);
                                            return (
                                                <tr key={id} id={`dmg-item-${id}`} className="hover:bg-slate-50/70">
                                                    <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                                    <td className={`${CELL_TXT} text-slate-600 break-words`}>
                                                        {item.company}
                                                        {item.companyContact && <span className="block text-[10px] text-slate-400">{item.companyContact}</span>}
                                                    </td>

                                                    {/* Main */}
                                                    <td colSpan={2} className="py-2 px-1.5 align-top">
                                                        <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                            <div className="space-y-1">
                                                                <QtyField label={unitLabel} value={item.unitQty} onChange={num(id, 'unitQty')} />
                                                                {item.parentMode && <QtyField sub label={item.subUnit || 'Sub'} value={item.subQty ?? ''} onChange={num(id, 'subQty')} />}
                                                            </div>
                                                            <QtyField label="Pcs" value={item.pcsQty} onChange={num(id, 'pcsQty')} />
                                                        </div>
                                                        <p className="mt-1 text-[11px] font-semibold text-brand-700">
                                                            Total: {item.totalQty}
                                                            {isStockMode && ` | Stock: ${st ? st.paid : '...'}`}
                                                        </p>
                                                    </td>

                                                    {/* Free */}
                                                    {freeOpen ? (
                                                        <td colSpan={2} className="py-2 px-1.5 align-top border-l border-slate-200">
                                                            <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                                <div className="space-y-1">
                                                                    <QtyField green label={unitLabel} value={item.freeUnitQty} onChange={num(id, 'freeUnitQty')} />
                                                                    {item.parentMode && <QtyField green sub label={item.subUnit || 'Sub'} value={item.freeSubQty ?? ''} onChange={num(id, 'freeSubQty')} />}
                                                                </div>
                                                                <QtyField green label="Pcs" value={item.freePcsQty} onChange={num(id, 'freePcsQty')} />
                                                            </div>
                                                            <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                                                                Total: {item.freeQty}
                                                                {isStockMode && ` | Stock: ${st ? st.free : '...'}`}
                                                            </p>
                                                        </td>
                                                    ) : (
                                                        <td className={`${CELL_TXT} text-center border-l border-slate-200`}>
                                                            {Number(item.freeQty) > 0 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setFreeOpen(true)}
                                                                    className="px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                                                >
                                                                    {item.freeQty}
                                                                </button>
                                                            ) : (
                                                                <span className="text-slate-300">—</span>
                                                            )}
                                                        </td>
                                                    )}

                                                    {!isStockMode && (
                                                        <>
                                                            {/* Cost */}
                                                            <td className={`${CELL} border-l border-slate-200`}>
                                                                <div className="space-y-1">
                                                                    <PriceField label={unitLabel} hint={`৳${getUnitCost(item).toFixed(2)}`} value={item.costPriceUnit} disabled={!(Number(item.unitQty) > 0)} onChange={price('costPriceUnit')} />
                                                                    {item.parentMode && (
                                                                        <PriceField label={item.subUnit || 'Sub'} hint={`৳${getSubCost(item).toFixed(2)}`} value={item.costPriceSub} disabled={!(Number(item.subQty) > 0)} onChange={price('costPriceSub')} />
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className={CELL}>
                                                                <PriceField label="Pcs" hint={`৳${getPcsCost(item).toFixed(2)}`} value={item.costPricePcs} disabled={!(Number(item.pcsQty) > 0)} onChange={price('costPricePcs')} />
                                                            </td>

                                                            {/* Sell */}
                                                            <td className={`${CELL} border-l border-slate-200`}>
                                                                <div className="space-y-1">
                                                                    <PriceField tone="brand" label={unitLabel} hint={`৳${getUnitTotal(item).toFixed(2)}`} value={item.sellPriceUnit} disabled={!(Number(item.unitQty) > 0)} onChange={price('sellPriceUnit')} />
                                                                    {item.parentMode && (
                                                                        <PriceField tone="fuchsia" label={item.subUnit || 'Sub'} hint={`৳${getSubTotal(item).toFixed(2)}`} value={item.sellPriceSub} disabled={!(Number(item.subQty) > 0)} onChange={price('sellPriceSub')} />
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className={CELL}>
                                                                <PriceField tone="teal" label="Pcs" hint={`৳${getPcsTotal(item).toFixed(2)}`} value={item.sellPricePcs} disabled={!(Number(item.pcsQty) > 0)} onChange={price('sellPricePcs')} />
                                                            </td>
                                                        </>
                                                    )}

                                                    <td className={`${CELL_TXT} font-bold text-emerald-700 tabular-nums`}>
                                                        {rowTotal.toFixed(2)}
                                                        {!isStockMode && <span className="block text-[10px] font-semibold text-slate-500">Cost {getRowCost(item).toFixed(2)}</span>}
                                                        {breakdown.map((l) => (
                                                            <span key={l.batchNo} className="block text-[10px] font-semibold text-brand-700">
                                                                #{l.invoiceNo}: {l.qty} × ৳{l.cost}
                                                            </span>
                                                        ))}
                                                    </td>
                                                    <td className={`${CELL} px-0.5 text-center`}>
                                                        <button
                                                            type="button"
                                                            aria-label="Remove product"
                                                            onClick={() => handleRemoveItem(id)}
                                                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                                                        >
                                                            ✕
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Summary */}
                        <div className="mt-3 flex justify-end">
                            <div className="w-full sm:max-w-[480px] grid grid-cols-[8rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)] gap-2 items-center">
                                <span className="text-right text-[11px] sm:text-[13px] font-bold text-slate-900">Damage Amount</span>
                                <div className="min-h-8 flex flex-wrap items-center justify-between gap-x-2 px-2 rounded-[6px] border border-slate-300 bg-white tabular-nums">
                                    <span className="text-sm font-bold text-rose-600">৳ {damageAmount.toFixed(2)}</span>
                                    {!isStockMode && <span className="text-[11px] font-semibold text-slate-500">Cost ৳{damageCostAmount.toFixed(2)}</span>}
                                </div>
                            </div>
                        </div>

                        {/* Note */}
                        <div className="mt-4">
                            <label className={labelCls}>Damage Note</label>
                            <textarea
                                rows="2"
                                placeholder="Write any note about this damage..."
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                className={`${compactCls} resize-y !min-h-0 h-12`}
                            />
                        </div>

                        {/* Damage Payment (shudhu customer select thakle, optional) */}
                        {formData.customerId && (
                            <div className="mt-4 bg-emerald-50/50 border border-emerald-100 rounded-xl p-2.5 sm:p-3">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-sm sm:text-base font-bold text-emerald-800">
                                        Damage Payment <span className="text-xs font-normal text-slate-400">(Optional)</span>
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
                                        <div id="dmg-pay-amount">
                                            <label className={labelCls}>Payment Amount *</label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                placeholder="0.00"
                                                value={paymentAmount}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*\.?\d{0,2}$/.test(value)) {
                                                        if (accAvailable !== null && Number(value) > accAvailable) {
                                                            showToast(`Insufficient balance in the selected account! Available: ৳${accAvailable.toFixed(2)}`, true);
                                                            return;
                                                        }
                                                        setPaymentAmount(value);
                                                        setPaymentAmountTouched(true);
                                                    }
                                                }}
                                                className={compactCls}
                                            />
                                            {accAvailable !== null && (
                                                <p className={`mt-1 text-[11px] font-semibold ${accAvailable < (Number(paymentAmount) || 0) ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                    Available: ৳{accAvailable.toFixed(2)}
                                                </p>
                                            )}
                                        </div>
                                        <div id="dmg-pay-method">
                                            <label className={labelCls}>Payment Method *</label>
                                            <SelectBox
                                                value={paymentAccountType}
                                                options={accountTypes.map((t) => ({ value: t, label: t }))}
                                                placeholder="Method..."
                                                onChange={(val) => {
                                                    setPaymentAccountType(val);
                                                    setSelectedAccountKey(
                                                        val && val !== 'Bank' && val !== 'Mobile Banking' ? 'cash' : ''
                                                    );
                                                }}
                                            />
                                        </div>
                                        <div id="dmg-pay-account">
                                            <label className={labelCls}>Account *</label>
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
                                            <label className={labelCls}>Payment Note (Optional)</label>
                                            <textarea
                                                rows="2"
                                                placeholder="Payment note..."
                                                value={paymentNote}
                                                onChange={(e) => setPaymentNote(e.target.value)}
                                                className={`${compactCls} resize-y !min-h-0 h-12`}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="mt-4 flex justify-end">
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="w-full sm:w-auto px-8 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-[13px] font-semibold text-white disabled:opacity-60 cursor-pointer"
                            >
                                {isSaving ? 'Saving...' : isEditMode ? 'Update Damage' : 'Add Damage'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default DamageStockAdd;