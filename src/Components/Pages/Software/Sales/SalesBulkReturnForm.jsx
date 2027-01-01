import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchAccountBalance } from '../../Software/Account/AccountBalance';
import useCan from '../../../../hooks/useCan';
import useDraftState, { clearDraft } from '../../../../hooks/useDraftState';
import { highlightField } from '../../../../hooks/fieldHighlight';
import { DateInput } from '../Product/ProductUi';
import { inputCls, labelCls, ComboField } from '../Purchase/PurchaseUi';
import { FaChevronDown } from 'react-icons/fa';
import { labelToISO } from '../Purchase/purchaseDate';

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

const SalesBulkReturnForm = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const editingReturn = location.state?.bulkReturn || null;
    const isEditMode = !!editingReturn;
    const editId = editingReturn?._id || null;
    const can = useCan('sales_bulk_return');

    const draftKey = editId ? `salesBulkReturnForm:${editId}` : 'salesBulkReturnForm:new';
    const [draft, setDraft] = useDraftState(draftKey, () => {
        const pay = editingReturn?.payment || null;
        const acc = pay?.account || {};
        return {
            formData: {
                customerId: editingReturn?.customerId || '',
                customer: editingReturn?.customer || '',
                customerContact: editingReturn?.phone || '',
                customerAddress: editingReturn?.address || '',
                company: editingReturn?.company || '',
                category: editingReturn?.category || '',
                date: editingReturn?.returnDate || getFormattedToday(),
                companyContact: editingReturn?.companyContact || '',
                collectedById: editingReturn?.collectedById || '',
                collectedBy: editingReturn?.collectedBy || '',
                collectedByRole: editingReturn?.collectedByRole || '',
            },
            search: {
                customer: editingReturn?.customer || '',
                company: editingReturn?.company || '',
                category: editingReturn?.category || '',
                collectedBy: editingReturn?.collectedBy
                    ? `${editingReturn.collectedBy}${editingReturn.collectedByRole ? ` (${editingReturn.collectedByRole})` : ''}`
                    : '',
                product: '',
            },
            items: (editingReturn?.items || []).map(restoreItem),
            note: editingReturn?.note || '',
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
    const [stockBatches, setStockBatches] = useState([]);

    const updateSearch = (key, value) => setSearch((p) => ({ ...p, [key]: value }));
    const updateForm = (fields) => setFormData((p) => ({ ...p, ...fields }));

    // ---------- Save Collected By (database এ save থাকবে) ----------
    const [saveCollected, setSaveCollected] = useState(false);

    useEffect(() => {
        if (isEditMode) return;
        fetch('http://localhost:5000/feature/bulkReturnSaveCollectedBy')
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
        fetch('http://localhost:5000/feature/bulkReturnSaveCollectedBy', {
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

    // ---------------- Payment (optional, default collapsed) ----------------
    const [investments, setInvestments] = useState([]);
    const [accAvailable, setAccAvailable] = useState(null);

    const showToast = (message, isError = false) => {
        isError ? toast.error(message) : toast.success(message);
    };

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
        load('stock-purchase', setStockBatches);
        load('investment', setInvestments);
        load('user', setDeliveryMen);
    }, []);

    // Edit mode er data uporer draft thekei ashe

    // ---------- Customer ----------
    const filteredCustomers = customers.filter((c) =>
        matchesSearch(search.customer, [c.businessName, c.contactNumber, c.address, c.route])
    );

    const handleSelectCustomer = (c) => {
        updateForm({
            customerId: c._id,
            customer: c.businessName,
            customerContact: c.contactNumber || '',
            customerAddress: c.address || '',
        });
        updateSearch('customer', `${c.businessName}${c.contactNumber ? ` (${c.contactNumber})` : ''}`);
    };

    const handleClearCustomer = () => {
        updateSearch('customer', '');
        updateForm({ customerId: '', customer: '', customerContact: '', customerAddress: '' });
        setItems([]);
    };

    // ---------- Collected By ----------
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

    // ---------- Company ----------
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
    const isProductEnabled = !!formData.customerId && !!formData.date;

    const filteredProducts = products.filter((prod) => {
        if (!prod.productName) return false;
        if (prod.isActive !== true) return false;
        if (formData.company && (prod.company !== formData.company || (formData.companyContact && prod.companyContact && prod.companyContact !== formData.companyContact))) return false;
        if (formData.category && prod.category !== formData.category) return false;
        if (items.some((i) => String(i._id) === String(prod._id))) return false;
        return matchesSearch(search.product, [prod.productName, prod.sku]);
    });

    const hasStockInvoice = (prod) =>
        stockBatches.some(
            (b) =>
                String(b.productId) === String(prod._id) ||
                (b.productName && b.productName === prod.productName && (!b.company || !prod.company || b.company === prod.company))
        );

    const handleSelectProduct = (product) => {
        if (!hasStockInvoice(product)) {
            showToast('এই product stock এ নেই!', true);
            return;
        }
        setItems((prev) => [...prev, buildItem(product)]);
        updateSearch('product', '');
    };

    const handleRemoveItem = (uniqueId) =>
        setItems((prev) => prev.filter((i) => i.uniqueId !== uniqueId));

    const handleItemChange = (uniqueId, field, value) => {
        if (value !== '' && Number(value) < 0) return;
        setItems((prev) => prev.map((i) => (i.uniqueId === uniqueId ? applyItemChange(i, field, value) : i)));
    };

    // ---------- Totals ----------
    const subTotal = roundTo2(items.reduce((t, i) => t + getRowGross(i), 0));
    const returnAmount = subTotal;
    const returnCostAmount = roundTo2(items.reduce((t, i) => t + getRowCost(i), 0));

    // ---------- Payment helpers ----------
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

    // User nijer hate change na korle Payment Amount = Return Amount auto sync
    useEffect(() => {
        if (!paymentAmountTouched) {
            setPaymentAmount(roundTo2(returnAmount));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [returnAmount, paymentAmountTouched]);

    // Selected account e ekhon koto tk ache (live, 5 sec por por refresh)
    useEffect(() => {
        if (!paymentOpen || !selectedAccountInfo) {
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
                const oldPay = editingReturn?.payment;
                if (isEditMode && oldPay && Number(oldPay.amount) > 0 && keyOf(oldPay.account) === keyOf(acc)) {
                    avail += Number(oldPay.amount) || 0;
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
    }, [paymentOpen, selectedAccountKey, paymentAccountType, investments]);

    const handlePaymentAmount = (v) => {
        if (accAvailable !== null && Number(v) > accAvailable) {
            showToast(`Insufficient balance in the selected account! Available: ৳${accAvailable.toFixed(2)}`, true);
            return;
        }
        setPaymentAmount(v);
    };

    // ---------- Credit limit ----------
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
                if (!same(s.customer)) return;
                (s.returnHistory || []).forEach((ret) => {
                    const amt = n(ret.totalReturnAmount);
                    const rec = ret.payment ? n(ret.payment.amount) : 0;
                    pay += Math.max(amt - rec, 0);
                    get += Math.max(rec - amt, 0);
                });
            });

            // Bulk return (edit hole nijer entry bad)
            bulks.forEach((b) => {
                if (!same(b.customer, b.phone)) return;
                if (isEditMode && String(b._id) === String(editId)) return;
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
                if (!same(s.customer)) return;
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

            // Ei bulk return + payment er effect
            const thisAmt = roundTo2(returnAmount);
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
        if (isEditMode ? !can.canEdit : !can.canAdd) {
            return showToast(isEditMode ? 'আপনার Edit করার অনুমতি নেই!' : 'আপনার Add করার অনুমতি নেই!', true);
        }

        const mark = (id, selector = 'input') => highlightField(document.getElementById(id)?.querySelector(selector));
        const jump = (id, message, selector) => {
            showToast(message, true);
            mark(id, selector);
        };

        if (!formData.customerId) return jump('sbr-customer', 'Customer is required!');
        if (!formData.date) return jump('sbr-date', 'Date is required!', 'input, button');
        if (!formData.collectedBy) return jump('sbr-collected', 'Collected By is required!', 'input:not([type="checkbox"])');
        if (items.length === 0) return jump('sbr-product', 'Please add at least one product!');
        const noQty = items.find((i) => (Number(i.totalQty) || 0) <= 0 && (Number(i.freeQty) || 0) <= 0);
        if (noQty) return jump(`sbr-item-${noQty.uniqueId}`, 'Each product must have a valid quantity!');

        // ---------- Payment validation ----------
        let paymentData = null;
        if (paymentOpen) {
            if (paymentAmount === '' || paymentAmount === null) {
                return jump('sbr-pay-amount', 'Payment amount is required! (or close Payment)');
            }
            if (!paymentAccountType) {
                return jump('sbr-pay-method', 'Please select a payment method! (or close Payment)', 'button');
            }
            if (!selectedAccountInfo) {
                return jump('sbr-pay-account', 'Please select an account! (or close Payment)', 'button');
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
            if (!(await checkCreditLimit(paymentAmount))) return mark('sbr-pay-amount');

            const sameAcc = (a, b) =>
                `${a?.accountName || a?.bankName || 'Cash'}||${a?.accountNumber || ''}||${a?.accountBranch || ''}` ===
                `${b?.accountName || b?.bankName || 'Cash'}||${b?.accountNumber || ''}||${b?.accountBranch || ''}`;
            let available = await fetchAccountBalance(accInfo);
            const oldPay = editingReturn?.payment;
            if (isEditMode && oldPay && Number(oldPay.amount) > 0 && sameAcc(oldPay.account, accInfo)) {
                available += Number(oldPay.amount) || 0;
            }
            if (roundTo2(paymentAmount) > available) {
                return jump('sbr-pay-amount', `Insufficient balance in the selected account! Available: ৳${available.toFixed(2)}`);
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
            sellPricePcs: roundTo2(i.sellPricePcs),
            sellPriceUnit: roundTo2(i.sellPriceUnit),
            sellPriceSub: roundTo2(i.sellPriceSub),
            costPricePcs: roundTo2(i.costPricePcs),
            costPriceUnit: roundTo2(i.costPriceUnit),
            costPriceSub: roundTo2(i.costPriceSub),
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
            itemTotal: roundTo2(getRowGross(i)),
            itemCostTotal: roundTo2(getRowCost(i)),
        }));

        const payload = {
            invoiceNo: isEditMode ? editingReturn.invoiceNo : generateInvoiceNo(),
            customerId: formData.customerId,
            customer: formData.customer,
            phone: formData.customerContact,
            address: formData.customerAddress,
            company: formData.company,
            companyContact: formData.companyContact || '',
            category: formData.category,
            returnDate: formData.date,
            collectedById: formData.collectedById || '',
            collectedBy: formData.collectedBy || '',
            collectedByRole: formData.collectedByRole || '',
            items: itemsPayload,
            returnCostAmount,
            returnAmount,
            note,
            payment: paymentData,
        };

        try {
            setIsSaving(true);
            const url = isEditMode
                ? `http://localhost:5000/sales-bulk-return/${editId}`
                : 'http://localhost:5000/sales-bulk-return';
            const res = await fetch(url, {
                method: isEditMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error('Failed');
            await res.json();
            clearDraft(draftKey);
            showToast(isEditMode ? 'Bulk return updated successfully!' : 'Bulk return added successfully!');
            setTimeout(() => navigate('/sales-bulk-return', { replace: true, state: null }), 1000);
            return true;
        } catch (error) {
            console.error(error);
            setIsSaving(false);
            showToast('Failed to save bulk return. Try again.', true);
        }
    };

    const stockHint = (p) => (hasStockInvoice(p) ? '' : ' | ❌ Stock এ নেই');

    const units = [...new Set(items.map((i) => i.unit || 'Pcs'))];
    const headUnit = units.length === 1 ? units[0] : 'Unit';

    return (
        <div className="w-full min-w-0 max-w-[1400px] mx-auto p-2 sm:p-3 md:p-4">
            {/* ---------------- Top form ---------------- */}
            <div className="relative z-20 [&_input]:!py-1.5 [&_input]:!text-xs sm:[&_input]:!text-[13px] [&_input]:!rounded-lg max-sm:[&_label]:!text-xs [&_.max-h-56>div]:!py-1.5 [&_.max-h-56_p:first-child]:!text-[13px]">
                <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3">
                    <div className="mb-2 pb-2 border-b border-slate-100">
                        <h3 className="text-sm sm:text-[15px] font-bold text-slate-800">{isEditMode ? 'Edit Sales Bulk Return' : 'Sales Bulk Return'}</h3>
                        <p className="text-[11px] text-slate-500">Select customer and products to return in bulk</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
                        <div id="sbr-customer" className="min-w-0">
                            {isEditMode ? (
                                <div>
                                    <span className={labelCls}>Customer *</span>
                                    <input readOnly disabled value={`${search.customer}${formData.customerContact ? ` (${formData.customerContact})` : ''}`} className={compactCls} />
                                </div>
                            ) : (
                                <ComboField
                                    label="Customer *"
                                    value={search.customer}
                                    placeholder="Search customer..."
                                    options={filteredCustomers.map((c) => ({
                                        key: c._id,
                                        title: c.businessName,
                                        sub: [c.contactNumber, c.address].filter(Boolean).join(' | '),
                                        raw: c,
                                    }))}
                                    onType={(v) => {
                                        updateSearch('customer', v);
                                        if (formData.customerId) {
                                            updateForm({ customerId: '', customer: '', customerContact: '', customerAddress: '' });
                                        }
                                    }}
                                    onClear={handleClearCustomer}
                                    onPick={(o) => handleSelectCustomer(o.raw)}
                                />
                            )}
                        </div>

                        <ComboField
                            label="Company"
                            value={search.company}
                            placeholder="Search company (optional)..."
                            options={filteredCompanies.map((c) => ({
                                key: c._id,
                                title: c.businessName,
                                sub: [c.contactNumber, c.address].filter(Boolean).join(' | '),
                                raw: c,
                            }))}
                            onType={(v) => {
                                updateSearch('company', v);
                                updateForm({ company: '', companyContact: '' });
                            }}
                            onClear={handleClearCompany}
                            onPick={(o) => handleSelectCompany(o.raw)}
                        />

                        <div id="sbr-date">
                            <span className={labelCls}>Date *</span>
                            <DateInput name="date" value={labelToISO(formData.date)} onChange={handleDateChange} placeholder="Select date" />
                        </div>

                        <div id="sbr-collected" className="relative min-w-0">
                            {!isEditMode && (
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
                            {saveCollected ? (
                                <div>
                                    <span className={labelCls}>Collected By *</span>
                                    <input readOnly disabled value={search.collectedBy} className={compactCls} />
                                </div>
                            ) : (
                                <ComboField
                                    label="Collected By *"
                                    value={search.collectedBy}
                                    placeholder="Search or select..."
                                    options={collectedOptions}
                                    onType={(v) => {
                                        updateSearch('collectedBy', v);
                                        updateForm({ collectedById: '', collectedBy: '', collectedByRole: '' });
                                    }}
                                    onClear={handleClearCollectedBy}
                                    onPick={(o) => handleSelectCollectedBy(o)}
                                />
                            )}
                        </div>

                        <ComboField
                            label="Filter by Category"
                            value={search.category}
                            placeholder="Search category..."
                            options={filteredCategories.map((c) => ({ key: c._id, title: c.name, raw: c }))}
                            onType={(v) => {
                                updateSearch('category', v);
                                updateForm({ category: '' });
                            }}
                            onClear={handleClearCategory}
                            onPick={(o) => handleSelectCategory(o.raw)}
                        />
                    </div>

                    <div id="sbr-product" className="mt-2.5 rounded-xl border border-brand-100 bg-brand-50/40 p-2 sm:p-2.5">
                        {isProductEnabled ? (
                            <ComboField
                                label={`Select Product *${formData.company || formData.category ? `  (Filtered by ${[formData.company, formData.category].filter(Boolean).join(' • ')})` : ''}`}
                                value={search.product}
                                placeholder="Search name or SKU..."
                                options={filteredProducts.map((p) => ({
                                    key: p._id,
                                    title: p.productName,
                                    sub: `Company: ${p.company}${p.companyContact ? ` (${p.companyContact})` : ''}${p.category ? ` | Category: ${p.category}` : ''}${p.sellingPrice ? ` | ৳${p.sellingPrice}` : ''}${p.sku ? ` | SKU: ${p.sku}` : ''}${stockHint(p)}`,
                                    raw: p,
                                }))}
                                onType={(v) => updateSearch('product', v)}
                                onClear={() => updateSearch('product', '')}
                                onPick={(o) => handleSelectProduct(o.raw)}
                            />
                        ) : (
                            <div>
                                <span className={labelCls}>Select Product *</span>
                                <input disabled placeholder="Select a customer first..." className={compactCls} />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="w-full mt-3 relative z-0">
                <div className="bg-white rounded-xl border border-slate-200 p-2 sm:p-3 md:p-4">
                    <form onSubmit={handleSubmit}>
                        {/* ---------------- Product Table ---------------- */}
                        {items.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 py-5 px-4 text-center text-[13px] text-slate-400">
                                No products added yet. Please select a customer and product above.
                            </div>
                        ) : (
                            <div className="relative w-full max-w-full [contain:inline-size] rounded-2xl border border-slate-200 overflow-x-auto">
                                <table className={`w-full table-fixed text-left border-collapse ${freeOpen ? 'min-w-[980px]' : 'min-w-[820px]'}`}>
                                    <colgroup>
                                        {(freeOpen ? [9, 9, 12, 8, 12, 8, 8, 7, 8, 7, 8, 4] : [11, 11, 13, 9, 6, 9, 8, 9, 8, 11, 5]).map((w, i) => (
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
                                            <th className="py-2 px-1.5 text-amber-700 border-l border-slate-200">Cost ({headUnit})</th>
                                            <th className="py-2 px-1.5 text-amber-700">Cost (PCS)</th>
                                            <th className="py-2 px-1.5 border-l border-slate-200">Sell ({headUnit})</th>
                                            <th className="py-2 px-1.5">Sell (PCS)</th>
                                            <th className="py-2 px-1.5">Item Total</th>
                                            <th className="py-2 px-1"><span className="sr-only">Action</span></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-[13px]">
                                        {items.map((item) => {
                                            const rowGross = getRowGross(item);
                                            const unitLabel = item.unit || 'Pcs';
                                            const num = (field) => (v) => /^\d*$/.test(v) && handleItemChange(item.uniqueId, field, v);
                                            const price = (field) => (v) => handleItemChange(item.uniqueId, field, v);
                                            return (
                                                <tr key={item.uniqueId} id={`sbr-item-${item.uniqueId}`} className="hover:bg-slate-50/70">
                                                    <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                                    <td className={`${CELL_TXT} text-slate-600 break-words`}>
                                                        {item.company}
                                                        {item.companyContact && <span className="block text-[10px] text-slate-400">{item.companyContact}</span>}
                                                    </td>

                                                    {/* Main */}
                                                    <td colSpan={2} className="py-2 px-1.5 align-top">
                                                        <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                            <div className="space-y-1">
                                                                <QtyField label={unitLabel} value={item.unitQty} onChange={num('unitQty')} />
                                                                {item.parentMode && <QtyField sub label={item.subUnit || 'Sub'} value={item.subQty ?? ''} onChange={num('subQty')} />}
                                                            </div>
                                                            <QtyField label="Pcs" value={item.pcsQty} onChange={num('pcsQty')} />
                                                        </div>
                                                        <p className="mt-1 text-[11px] font-semibold text-brand-700">Total: {item.totalQty}</p>
                                                    </td>

                                                    {/* Free */}
                                                    {freeOpen ? (
                                                        <td colSpan={2} className="py-2 px-1.5 align-top border-l border-slate-200">
                                                            <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                                <div className="space-y-1">
                                                                    <QtyField green label={unitLabel} value={item.freeUnitQty} onChange={num('freeUnitQty')} />
                                                                    {item.parentMode && <QtyField green sub label={item.subUnit || 'Sub'} value={item.freeSubQty ?? ''} onChange={num('freeSubQty')} />}
                                                                </div>
                                                                <QtyField green label="Pcs" value={item.freePcsQty} onChange={num('freePcsQty')} />
                                                            </div>
                                                            <p className="mt-1 text-[11px] font-semibold text-emerald-700">Total: {item.freeQty}</p>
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

                                                    <td className={`${CELL_TXT} font-bold text-emerald-700 tabular-nums`}>
                                                        {rowGross.toFixed(2)}
                                                        <span className="block text-[10px] font-semibold text-slate-500">Cost {getRowCost(item).toFixed(2)}</span>
                                                    </td>
                                                    <td className={`${CELL} px-0.5 text-center`}>
                                                        <button
                                                            type="button"
                                                            aria-label="Remove product"
                                                            onClick={() => handleRemoveItem(item.uniqueId)}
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

                        {/* ---------------- Return amount ---------------- */}
                        <div className="mt-3 flex justify-end">
                            <div className="w-full sm:max-w-[480px] grid grid-cols-[8rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)] gap-2 items-center">
                                <span className="text-right text-[11px] sm:text-[13px] font-bold text-slate-900">Return Amount</span>
                                <div className="min-h-8 flex flex-wrap items-center justify-between gap-x-2 px-2 rounded-[6px] border border-slate-300 bg-white tabular-nums">
                                    <span className="text-sm font-bold text-emerald-700">৳ {returnAmount.toFixed(2)}</span>
                                    <span className="text-[11px] font-semibold text-slate-500">Cost ৳{returnCostAmount.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>

                        {/* ---------------- Note ---------------- */}
                        <div className="mt-4">
                            <label className={labelCls}>Return Note</label>
                            <textarea
                                rows="2"
                                placeholder="Write any note about this return..."
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                className={`${compactCls} resize-y !min-h-0 h-12`}
                            />
                        </div>

                        {/* ---------------- Payment ---------------- */}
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
                                    <div id="sbr-pay-amount">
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
                                                handlePaymentAmount(val);
                                            }}
                                            className={compactCls}
                                        />
                                        {accAvailable !== null && (
                                            <p className={`mt-1 text-[11px] font-semibold ${accAvailable < (Number(paymentAmount) || 0) ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                Available: ৳{accAvailable.toFixed(2)}
                                            </p>
                                        )}
                                    </div>
                                    <div id="sbr-pay-method">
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
                                    <div id="sbr-pay-account">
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
                                            placeholder="Payment note..."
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
                                type="submit"
                                disabled={isSaving}
                                className="w-full sm:w-auto px-8 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-[13px] font-semibold text-white disabled:opacity-60 cursor-pointer"
                            >
                                {isSaving ? 'Saving...' : isEditMode ? 'Update Bulk Return' : 'Bulk Return'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default SalesBulkReturnForm;