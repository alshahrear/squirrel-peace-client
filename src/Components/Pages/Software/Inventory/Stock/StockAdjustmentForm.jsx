import React, { useState, useEffect, useMemo, useRef } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useLocation } from 'react-router-dom';
import { FaTimes, FaChevronDown } from 'react-icons/fa';
import { createPortal } from 'react-dom';
import useCan from '../../../../../hooks/useCan';
import useDraftState, { clearDraft } from '../../../../../hooks/useDraftState';
import { highlightField } from '../../../../../hooks/fieldHighlight';
import { DateInput } from '../../Product/ProductUi';
import { inputCls, labelCls, ComboField } from '../../Purchase/PurchaseUi';
import { labelToISO } from '../../Purchase/purchaseDate';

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

const compactCls = `${inputCls} !py-1.5 !text-xs sm:!text-[13px] !rounded-lg`;
const NO_SPIN = '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

const QtyField = ({ label, value, onChange, disabled, green = false, sub = false }) => {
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
                disabled={disabled}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className={`w-full min-w-[5ch] px-1 sm:px-2 py-1.5 bg-transparent text-xs sm:text-[13px] text-center outline-none disabled:cursor-not-allowed ${NO_SPIN}`}
            />
            <span title={label} className={`shrink-0 max-w-[48%] truncate px-1.5 flex items-center border-l text-[11px] sm:text-xs font-semibold select-none ${chip}`}>
                {label}
            </span>
        </div>
    );
};

const InvoiceSelect = ({ value, options, onChange }) => {
    const [pos, setPos] = useState(null);
    const btnRef = useRef(null);
    const menuRef = useRef(null);
    const cur = options.find((o) => String(o.batchId) === String(value));

    useEffect(() => {
        if (!pos) return;
        const close = (e) => {
            if (menuRef.current?.contains(e.target)) return;
            if (e.type === 'mousedown' && btnRef.current?.contains(e.target)) return;
            setPos(null);
        };
        document.addEventListener('mousedown', close);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('mousedown', close);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [pos]);

    const toggle = () => {
        if (pos) return setPos(null);
        const r = btnRef.current.getBoundingClientRect();
        const width = Math.min(Math.max(r.width, 250), window.innerWidth - 16);
        const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
        const up = window.innerHeight - r.bottom < 240 && r.top > window.innerHeight - r.bottom;
        setPos({
            left,
            width,
            ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
        });
    };

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                onClick={toggle}
                aria-expanded={!!pos}
                className={`${compactCls} !px-2 flex items-center justify-between gap-2 text-left cursor-pointer`}
            >
                <span className={`truncate ${cur ? 'text-slate-800' : 'text-slate-500'}`}>
                    {cur ? `#${cur.invoiceNo} | ৳${cur.cost}` : 'Select invoice...'}
                </span>
                <FaChevronDown size={11} className={`shrink-0 text-slate-400 transition-transform ${pos ? 'rotate-180' : ''}`} />
            </button>

            {pos && createPortal(
                <div
                    ref={menuRef}
                    style={pos}
                    className="fixed z-[200] bg-white rounded-xl border border-slate-200 shadow-lg max-h-56 overflow-y-auto"
                >
                    {options.length === 0 ? (
                        <p className="px-3 py-3 text-xs text-slate-400 text-center">No invoice found</p>
                    ) : (
                        options.map((o) => (
                            <div
                                key={o.batchId}
                                onClick={() => {
                                    onChange(o.batchId);
                                    setPos(null);
                                }}
                                className={`px-3 py-1.5 cursor-pointer border-b border-slate-100 last:border-none hover:bg-brand-50 ${String(value) === String(o.batchId) ? 'bg-brand-50' : ''}`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-[13px] font-semibold text-slate-800 truncate">#{o.invoiceNo}</p>
                                    <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-lg border bg-emerald-50 text-emerald-700 border-emerald-100">
                                        ৳{o.cost}
                                    </span>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    Main: {o.paid} | Free: {o.free}
                                    {o.isFreeProduct ? ' | Others Free' : ''}
                                </p>
                            </div>
                        ))
                    )}
                </div>,
                document.body
            )}
        </>
    );
};

// In Stock + / Out Stock - toggle
const StockSwitch = ({ value, onChange }) => (
    <button type="button" onClick={onChange} className="inline-flex items-center gap-1 h-5 whitespace-nowrap cursor-pointer" aria-label="Toggle In / Out">
        <span className={`relative inline-block w-9 h-5 rounded-full transition-colors duration-200 ${value === 'in' ? 'bg-emerald-500' : 'bg-rose-500'}`}>
            <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${value === 'in' ? 'translate-x-4' : 'translate-x-0'}`} />
        </span>
        <span className={`text-[11px] font-extrabold ${value === 'in' ? 'text-emerald-600' : 'text-rose-600'}`}>
            {value === 'in' ? 'In Stock +' : 'Out Stock −'}
        </span>
    </button>
);

const StockAdjustmentForm = () => {
    const { canAdd, canEdit } = useCan('stock_adjustment');
    const navigate = useNavigate();
    const location = useLocation();
    const editParamId = new URLSearchParams(location.search).get('edit');
    const [editingAdj, setEditingAdj] = useState(location.state?.adjustment || null);
    const isEditMode = !!(editingAdj || editParamId);
    const editId = editingAdj?._id || editParamId || null;

    const draftKey = editId ? `stockAdjForm:${editId}` : 'stockAdjForm:new';
    const [draft, setDraft] = useDraftState(draftKey, () => ({
        formData: {
            company: editingAdj?.company || '',
            companyContact: editingAdj?.phone || '',
            companyAddress: editingAdj?.address || '',
            category: editingAdj?.category || '',
            date: editingAdj?.adjustmentDate || getFormattedToday(),
        },
        companySearch: editingAdj?.company || '',
        categorySearch: editingAdj?.category || '',
        items: [],
        note: editingAdj?.note || '',
        loaded: false,
    }));
    const { formData, companySearch, categorySearch, items, note } = draft;
    const setField = (key) => (v) => setDraft((d) => ({ ...d, [key]: typeof v === 'function' ? v(d[key]) : v }));
    const setFormData = setField('formData');
    const setCompanySearch = setField('companySearch');
    const setCategorySearch = setField('categorySearch');
    const setItems = setField('items');
    const setNote = setField('note');

    const [companies, setCompanies] = useState([]);
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [pools, setPools] = useState(null);

    const [productSearch, setProductSearch] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    // edit এর data পরে load হয়, তাই free পেলে তখন খুলবে
    const hasFree = items.some((i) => Number(i.freeQty) > 0);
    const [freeOpen, setFreeOpen] = useState(hasFree);
    useEffect(() => {
        if (hasFree) setFreeOpen(true);
    }, [hasFree]);

    const showToast = (message, isError = false) => (isError ? toast.error(message) : toast.success(message));

    useEffect(() => {
        fetch('http://localhost:5000/company').then((r) => r.json()).then((d) => setCompanies(Array.isArray(d) ? d : [])).catch(console.error);
        fetch('http://localhost:5000/category').then((r) => r.json()).then((d) => setCategories(Array.isArray(d) ? d.filter((c) => c.isActive === true) : [])).catch(console.error);
        fetch('http://localhost:5000/product').then((r) => r.json()).then((d) => setProducts(Array.isArray(d) ? d : [])).catch(console.error);
        fetch(`http://localhost:5000/adjustment-stock${isEditMode ? `?excludeId=${editId}` : ''}`)
            .then((r) => r.json())
            .then((d) => setPools(Array.isArray(d) ? d : []))
            .catch(console.error);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (editingAdj && !draft.loaded) {
            setDraft((d) => ({ ...d, loaded: true }));
            setItems(
                (editingAdj.items || []).map((it, index) => ({
                    uniqueId: `${it.productId || 'item'}-${index}-${Date.now()}`,
                    _id: it.productId,
                    productName: it.productName,
                    company: editingAdj.company || '',
                    batchId: it.batchId || '',
                    unit: it.unit || 'Pcs',
                    parentMode: it.parentMode === true,
                    subUnit: it.subUnit || '',
                    pcsPerUnit: Number(it.pcsPerUnit) || 1,
                    pcsPerSub: Number(it.pcsPerSub) || 0,
                    unitQty: Number(it.unitQty) || '',
                    subQty: Number(it.subQty) || '',
                    pcsQty: Number(it.pcsQty) || '',
                    freeUnitQty: Number(it.freeUnitQty) || '',
                    freeSubQty: Number(it.freeSubQty) || '',
                    freePcsQty: Number(it.freePcsQty) || '',
                    totalQty: Number(it.totalQty) || 0,
                    freeQty: Number(it.freeQty) || 0,
                    mainType: it.mainType === 'out' ? 'out' : 'in',
                    freeType: it.freeType === 'out' ? 'out' : 'in', inNetProfit: it.inNetProfit !== false,
                }))
            );
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const poolMap = useMemo(() => new Map((pools || []).map((p) => [String(p.batchId), p])), [pools]);

    // Page refresh dile state hariye jay, tai ?edit=id theke abar load kore
    useEffect(() => {
        if (editingAdj || !editParamId) return;
        fetch(`http://localhost:5000/stock-adjustment/${editParamId}`)
            .then((r) => r.json())
            .then((d) => {
                if (!d || !d._id) return;
                setEditingAdj(d);
                if (draft.loaded) return;
                setDraft((prev) => ({ ...prev, loaded: true }));
                setFormData({
                    company: d.company || '',
                    companyContact: d.phone || '',
                    companyAddress: d.address || '',
                    category: d.category || '',
                    date: d.adjustmentDate || getFormattedToday(),
                });
                setCompanySearch(d.company || '');
                setCategorySearch(d.category || '');
                setNote(d.note || '');
                setItems(
                    (d.items || []).map((it, index) => ({
                        uniqueId: `${it.productId || 'item'}-${index}-${Date.now()}`,
                        _id: it.productId,
                        productName: it.productName,
                        company: d.company || '',
                        batchId: it.batchId || '',
                        unit: it.unit || 'Pcs',
                        parentMode: it.parentMode === true,
                        subUnit: it.subUnit || '',
                        pcsPerUnit: Number(it.pcsPerUnit) || 1,
                        pcsPerSub: Number(it.pcsPerSub) || 0,
                        unitQty: Number(it.unitQty) || '',
                        subQty: Number(it.subQty) || '',
                        pcsQty: Number(it.pcsQty) || '',
                        freeUnitQty: Number(it.freeUnitQty) || '',
                        freeSubQty: Number(it.freeSubQty) || '',
                        freePcsQty: Number(it.freePcsQty) || '',
                        totalQty: Number(it.totalQty) || 0,
                        freeQty: Number(it.freeQty) || 0,
                        mainType: it.mainType === 'out' ? 'out' : 'in',
                        freeType: it.freeType === 'out' ? 'out' : 'in', inNetProfit: it.inNetProfit !== false,
                    }))
                );
            })
            .catch(console.error);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Product er jonno unique cost price onujayi 1 ta invoice (FIFO: jar stock ase seta age)
    const getBatchOptions = (item) => {
        if (!pools) return [];
        const list = pools
            .map((p, idx) => ({ ...p, idx }))
            .filter((p) => String(p.productId) === String(item._id));
        const groups = new Map();
        list.forEach((p) => {
            const k = (Number(p.cost) || 0).toFixed(2);
            if (!groups.has(k)) groups.set(k, []);
            groups.get(k).push(p);
        });
        const reps = [...groups.values()].map((g) => g.find((p) => p.paid + p.free > 0) || g[g.length - 1]);
        reps.sort((a, b) => {
            const sa = a.paid + a.free > 0 ? 0 : 1;
            const sb = b.paid + b.free > 0 ? 0 : 1;
            return sa - sb || a.idx - b.idx;
        });
        const sel = poolMap.get(String(item.batchId));
        if (sel && !reps.some((r) => r.batchId === sel.batchId)) reps.push(sel);
        return reps;
    };

    // ---------- Company ----------
    const filteredCompanies = companies.filter((c) => {
        const q = companySearch.toLowerCase();
        return c.businessName?.toLowerCase().includes(q) || c.contactNumber?.toLowerCase().includes(q) || c.address?.toLowerCase().includes(q);
    });
    const handleSelectCompany = (comp) => {
        setFormData((p) => ({ ...p, company: comp.businessName, companyContact: comp.contactNumber || '', companyAddress: comp.address || '' }));
        setCompanySearch(`${comp.businessName}${comp.contactNumber ? ` (${comp.contactNumber})` : ''}`);
        setProductSearch('');
    };
    const handleClearCompany = () => {
        setCompanySearch('');
        setFormData((p) => ({ ...p, company: '', companyContact: '', companyAddress: '' }));
        setProductSearch('');
        setItems([]);
    };

    // ---------- Category ----------
    const filteredCategories = categories.filter((c) => c.name?.toLowerCase().includes(categorySearch.toLowerCase()));
    const handleSelectCategory = (cat) => {
        setFormData((p) => ({ ...p, category: cat.name }));
        setCategorySearch(cat.name);
        setProductSearch('');
    };
    const handleClearCategory = () => {
        setCategorySearch('');
        setFormData((p) => ({ ...p, category: '' }));
        setProductSearch('');
    };

    // ---------- Date ----------
    const handleDateChange = (e) => {
        const raw = e.target.value;
        if (raw) {
            const [y, m, d] = raw.split('-');
            const formatted = new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
            setFormData((p) => ({ ...p, date: formatted }));
        }
    };

    // ---------- Product ----------
    const addedIds = items.map((i) => String(i._id));
    const filteredProducts = products.filter((prod) => {
        if (!formData.company) return false;
        if (!prod.productName || !prod.company) return false;
        if (prod.isActive === false) return false;
        if (prod.company !== formData.company) return false;
        if (formData.companyContact && prod.companyContact && prod.companyContact !== formData.companyContact) return false;
        if (formData.category && prod.category !== formData.category) return false;
        if (addedIds.includes(String(prod._id))) return false;
        const q = productSearch.toLowerCase();
        return prod.productName?.toLowerCase().includes(q) || prod.sku?.toLowerCase().includes(q);
    });

    const handleSelectProduct = (product) => {
        const isParent = product.parentUnitUse === true;
        setItems((prev) => [
            ...prev,
            {
                uniqueId: Date.now() + Math.random(),
                _id: product._id,
                productName: product.productName || '',
                company: product.company || '',
                companyContact: product.companyContact || '',
                batchId: '',
                unit: isParent ? product.parentUnit : product.unit || 'Pcs',
                parentMode: isParent,
                subUnit: isParent ? product.subUnit : '',
                pcsPerUnit: Number(product.pcsOfUnit) || 1,
                pcsPerSub: isParent ? Number(product.subUnitQty) || 1 : 0,
                unitQty: '',
                subQty: '',
                pcsQty: '',
                freeUnitQty: '',
                freeSubQty: '',
                freePcsQty: '',
                totalQty: 0,
                freeQty: 0,
                mainType: 'in',
                freeType: 'in', inNetProfit: true,
            },
        ]);
        setProductSearch('');
    };

    const handleRemoveItem = (uniqueId) => setItems((prev) => prev.filter((i) => i.uniqueId !== uniqueId));

    const handleProfitToggle = (uniqueId) =>
        setItems((prev) => prev.map((i) => (i.uniqueId === uniqueId ? { ...i, inNetProfit: i.inNetProfit === false } : i)));

    // Out hole selected batch er stock er beshi hobe na (error message return kore)
    const checkStock = (it) => {
        const b = poolMap.get(String(it.batchId));
        if (!b) return null;
        const total = Number(it.totalQty) || 0;
        const free = Number(it.freeQty) || 0;
        if (total > 0 && b.isFreeProduct) return 'Ei invoice ti Others Free, Main stock nai!';
        if (it.mainType === 'out' && total > b.paid) return `Main stock e matro ${b.paid} pcs ache!`;
        if (it.freeType === 'out' && free > b.free) return `Free stock e matro ${b.free} pcs ache!`;
        return null;
    };

    const handleBatchChange = (uniqueId, batchId) => {
        if (poolMap.get(String(batchId))?.isFreeProduct) setFreeOpen(true);
        setItems((prev) =>
            prev.map((i) =>
                i.uniqueId === uniqueId
                    ? { ...i, batchId, unitQty: '', subQty: '', pcsQty: '', freeUnitQty: '', freeSubQty: '', freePcsQty: '', totalQty: 0, freeQty: 0 }
                    : i
            )
        );
    };

    const handleToggleType = (uniqueId, field) => {
        const item = items.find((i) => i.uniqueId === uniqueId);
        if (!item) return;
        const next = { ...item, [field]: item[field] === 'in' ? 'out' : 'in' };
        const msg = checkStock(next);
        if (msg) return showToast(`${msg} Age quantity komiye nin.`, true);
        setItems((prev) => prev.map((i) => (i.uniqueId === uniqueId ? next : i)));
    };

    const handleItemChange = (uniqueId, field, value) => {
        if (value !== '' && Number(value) < 0) return;
        const item = items.find((i) => i.uniqueId === uniqueId);
        if (!item) return;
        if (!item.batchId) return showToast('Age Stock Invoice select korun!', true);

        const next = { ...item, [field]: value === '' ? '' : Number(value) || 0 };
        const ppu = Number(next.pcsPerUnit) || 1;
        const pps = Number(next.pcsPerSub) || 0;
        next.totalQty = (Number(next.unitQty) || 0) * ppu + (Number(next.subQty) || 0) * pps + (Number(next.pcsQty) || 0);
        next.freeQty = (Number(next.freeUnitQty) || 0) * ppu + (Number(next.freeSubQty) || 0) * pps + (Number(next.freePcsQty) || 0);

        const msg = checkStock(next);
        if (msg) return showToast(msg, true);
        setItems((prev) => prev.map((i) => (i.uniqueId === uniqueId ? next : i)));
    };

    // ---------- Totals ----------
    const totalIn = items.reduce(
        (s, i) => s + (i.mainType === 'in' ? Number(i.totalQty) || 0 : 0) + (i.freeType === 'in' ? Number(i.freeQty) || 0 : 0),
        0
    );
    const totalOut = items.reduce(
        (s, i) => s + (i.mainType === 'out' ? Number(i.totalQty) || 0 : 0) + (i.freeType === 'out' ? Number(i.freeQty) || 0 : 0),
        0
    );

    // ---------- Submit ----------
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSaving) return;
        if (isEditMode ? !canEdit : !canAdd) {
            return showToast(isEditMode ? 'আপনার Edit করার অনুমতি নেই!' : 'আপনার Add করার অনুমতি নেই!', true);
        }
        if (isEditMode && !editingAdj) return showToast('Adjustment load hocche, ektu wait korun!', true);

        const jump = (id, selector, message) => {
            showToast(message, true);
            highlightField(document.getElementById(id)?.querySelector(selector));
        };

        if (!formData.company) return jump('adj-company', 'input', 'Company is required!');
        if (!formData.date) return jump('adj-date', 'input, button', 'Date is required!');
        if (items.length === 0) return jump('adj-product', 'input', 'Please add at least one product!');
        const noBatch = items.find((i) => !i.batchId);
        if (noBatch) return jump(`adj-batch-${noBatch.uniqueId}`, 'button', 'Proti product er Stock Invoice select korun!');
        const noQty = items.find((i) => (Number(i.totalQty) || 0) <= 0 && (Number(i.freeQty) || 0) <= 0);
        if (noQty) return jump(`adj-qty-${noQty.uniqueId}`, 'input:not([disabled])', 'Each product must have a valid quantity!');

        const itemsPayload = items.map((i) => {
            const b = poolMap.get(String(i.batchId));
            return {
                productId: i._id,
                productName: i.productName,
                companyContact: i.companyContact || '',
                batchId: i.batchId,
                batchNo: b?.batchNo || '',
                batchInvoiceNo: b?.invoiceNo || '',
                costPrice: Number(b?.cost) || 0,
                unit: i.unit || 'Pcs',
                parentMode: i.parentMode === true,
                subUnit: i.subUnit || '',
                pcsPerUnit: Number(i.pcsPerUnit) || 1,
                pcsPerSub: Number(i.pcsPerSub) || 0,
                unitQty: Number(i.unitQty) || 0,
                subQty: Number(i.subQty) || 0,
                pcsQty: Number(i.pcsQty) || 0,
                totalQty: Number(i.totalQty) || 0,
                mainType: i.mainType,
                freeUnitQty: Number(i.freeUnitQty) || 0,
                freeSubQty: Number(i.freeSubQty) || 0,
                freePcsQty: Number(i.freePcsQty) || 0,
                freeQty: Number(i.freeQty) || 0,
                freeType: i.freeType,
                inNetProfit: i.inNetProfit !== false,
            };
        });

        const payload = {
            invoiceNo: isEditMode ? (editingAdj?.invoiceNo || '') : generateInvoiceNo(),
            company: formData.company,
            phone: formData.companyContact,
            address: formData.companyAddress,
            category: formData.category,
            adjustmentDate: formData.date,
            items: itemsPayload,
            totalIn,
            totalOut,
            note,
        };

        try {
            setIsSaving(true);
            const url = isEditMode ? `http://localhost:5000/stock-adjustment/${editId}` : 'http://localhost:5000/stock-adjustment';
            const res = await fetch(url, {
                method: isEditMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                setIsSaving(false);
                if (err.shortages?.length) {
                    return showToast(`Stock nai: ${err.shortages.map((s) => `${s.productName} (stock ${s.available})`).join(', ')}`, true);
                }
                return showToast(err.message || 'Failed to save adjustment.', true);
            }
            await res.json();
            clearDraft(draftKey);
            showToast(isEditMode ? 'Adjustment updated successfully!' : 'Adjustment added successfully!');
            setTimeout(() => navigate('/stock-adjustment', { replace: true }), 1000);
        } catch (error) {
            console.error(error);
            setIsSaving(false);
            showToast('Failed to save adjustment. Try again.', true);
        }
    };

    const companyInfo = [formData.companyContact, formData.companyAddress].filter(Boolean).join(' | ');

    const qtyCell = (item, kind) => {
        const isMain = kind === 'main';
        const batch = poolMap.get(String(item.batchId));
        const type = isMain ? item.mainType : item.freeType;
        const total = Number(isMain ? item.totalQty : item.freeQty) || 0;
        const disabled = isMain ? !item.batchId || batch?.isFreeProduct : !item.batchId;
        const stock = batch ? (isMain ? batch.paid : batch.free) : null;
        const stockText =
            stock === null ? '...' : total > 0 ? `${stock} → ${stock + (type === 'in' ? total : -total)}` : `${stock}`;
        const f = isMain ? ['unitQty', 'subQty', 'pcsQty'] : ['freeUnitQty', 'freeSubQty', 'freePcsQty'];
        const set = (field) => (v) => /^\d*$/.test(v) && handleItemChange(item.uniqueId, field, v);
        return (
            <td colSpan={2} className={`py-2 px-1.5 align-top ${isMain ? '' : 'border-l border-slate-200'}`}>
                <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                    <div className="space-y-1">
                        <QtyField green={!isMain} label={item.unit || 'Pcs'} value={item[f[0]]} disabled={disabled} onChange={set(f[0])} />
                        {item.parentMode && <QtyField green={!isMain} sub label={item.subUnit || 'Sub'} value={item[f[1]] ?? ''} disabled={disabled} onChange={set(f[1])} />}
                    </div>
                    <QtyField green={!isMain} label="Pcs" value={item[f[2]]} disabled={disabled} onChange={set(f[2])} />
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
                    <p className={`text-[11px] font-semibold ${isMain ? 'text-brand-700' : 'text-emerald-700'}`}>
                        Total: {total} | Stock: {stockText}
                    </p>
                    <StockSwitch value={type} onChange={() => handleToggleType(item.uniqueId, isMain ? 'mainType' : 'freeType')} />
                </div>
            </td>
        );
    };

    return (
        <div className="w-full min-w-0 max-w-[1400px] mx-auto p-2 sm:p-3 md:p-4">
            {/* Top form */}
            <div className="relative z-20 [&_input]:!py-1.5 [&_input]:!text-xs sm:[&_input]:!text-[13px] [&_input]:!rounded-lg max-sm:[&_label]:!text-xs [&_.max-h-56>div]:!py-1.5 [&_.max-h-56_p:first-child]:!text-[13px]">
                <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3">
                    <div className="mb-2 pb-2 border-b border-slate-100">
                        <h3 className="text-sm sm:text-[15px] font-bold text-slate-800">{isEditMode ? 'Edit Stock Adjustment' : 'Stock Adjustment'}</h3>
                        <p className="text-[11px] text-slate-500">Select company, product and invoice to adjust stock</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-2.5">
                        <div id="adj-company" className="min-w-0">
                            {isEditMode ? (
                                <div>
                                    <span className={labelCls}>Company *</span>
                                    <input readOnly disabled value={companySearch} className={compactCls} />
                                    <p className="text-[11px] text-slate-400 mt-1">Company can't be changed while editing</p>
                                </div>
                            ) : (
                                <ComboField
                                    label="Company *"
                                    value={companySearch}
                                    placeholder="Search company..."
                                    options={filteredCompanies.map((c) => ({
                                        key: c._id,
                                        title: c.businessName,
                                        sub: [c.contactNumber, c.address].filter(Boolean).join(' | '),
                                        raw: c,
                                    }))}
                                    onType={(v) => setCompanySearch(v)}
                                    onClear={handleClearCompany}
                                    onPick={(o) => handleSelectCompany(o.raw)}
                                />
                            )}
                            {formData.company && companyInfo && !isEditMode && (
                                <p className="text-[11px] text-slate-500 mt-1 truncate" title={companyInfo}>{companyInfo}</p>
                            )}
                        </div>

                        <div className="min-w-0">
                            <ComboField
                                label="Category"
                                value={categorySearch}
                                placeholder="Search category..."
                                options={filteredCategories.map((c) => ({ key: c._id, title: c.name, raw: c }))}
                                onType={(v) => {
                                    setCategorySearch(v);
                                    setFormData((p) => ({ ...p, category: v }));
                                }}
                                onClear={handleClearCategory}
                                onPick={(o) => handleSelectCategory(o.raw)}
                            />
                        </div>

                        <div id="adj-date" className="min-w-0">
                            <span className={labelCls}>Date *</span>
                            <DateInput name="date" value={labelToISO(formData.date)} onChange={handleDateChange} placeholder="Select date" />
                        </div>
                    </div>

                    <div id="adj-product" className="mt-2.5 rounded-xl border border-brand-100 bg-brand-50/40 p-2 sm:p-2.5">
                        {formData.company ? (
                            <ComboField
                                label="Select Product *"
                                value={productSearch}
                                placeholder="Search name or SKU..."
                                options={filteredProducts.map((p) => ({
                                    key: p._id,
                                    title: p.productName,
                                    sub: `Company: ${p.company}${p.companyContact ? ` (${p.companyContact})` : ''}${p.category ? ` | Category: ${p.category}` : ''}${p.sku ? ` | SKU: ${p.sku}` : ''}`,
                                    raw: p,
                                }))}
                                onType={(v) => setProductSearch(v)}
                                onClear={() => setProductSearch('')}
                                onPick={(o) => handleSelectProduct(o.raw)}
                            />
                        ) : (
                            <div>
                                <span className={labelCls}>Select Product *</span>
                                <input disabled placeholder="Select a company first..." className={compactCls} />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="w-full mt-3 relative z-0">
                <div className="bg-white rounded-xl border border-slate-200 p-2 sm:p-3 md:p-4">
                    <form onSubmit={handleSubmit}>
                        {items.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 py-5 px-4 text-center text-[13px] text-slate-400">
                                No products added yet. Please select a company and product above.
                            </div>
                        ) : (
                            <div className="relative w-full max-w-full [contain:inline-size] rounded-2xl border border-slate-200 overflow-x-auto">
                                <table className={`w-full table-fixed text-left border-collapse ${freeOpen ? 'min-w-[1080px]' : 'min-w-[860px]'}`}>
                                    <colgroup>
                                        {(freeOpen ? [11, 10, 18, 14, 10, 14, 10, 9, 4] : [14, 13, 22, 18, 14, 6, 9, 4]).map((w, i) => (
                                            <col key={i} style={{ width: `${w}%` }} />
                                        ))}
                                    </colgroup>
                                    <thead>
                                        <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                            <th className="py-2 px-1.5">Product</th>
                                            <th className="py-2 px-1.5">Company</th>
                                            <th className="py-2 px-1.5">Stock Invoice *</th>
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
                                            <th className="py-2 px-1.5">Net Profit</th>
                                            <th className="py-2 px-1"><span className="sr-only">Action</span></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-[13px]">
                                        {items.map((item) => {
                                            const batch = poolMap.get(String(item.batchId));
                                            const opts = getBatchOptions(item);
                                            return (
                                                <tr key={item.uniqueId} id={`adj-qty-${item.uniqueId}`} className="hover:bg-slate-50/70">
                                                    <td className="pt-3.5 pb-2 px-1.5 align-top font-semibold text-slate-800 break-words">{item.productName}</td>
                                                    <td className="pt-3.5 pb-2 px-1.5 align-top text-slate-600 break-words">
                                                        {item.company}
                                                        {item.companyContact && <span className="block text-[10px] text-slate-400">{item.companyContact}</span>}
                                                    </td>
                                                    <td id={`adj-batch-${item.uniqueId}`} className="py-2 px-1.5 align-top">
                                                        <InvoiceSelect
                                                            value={item.batchId}
                                                            options={opts}
                                                            onChange={(v) => handleBatchChange(item.uniqueId, v)}
                                                        />
                                                        {batch && (
                                                            <p className="mt-1 text-[11px] font-semibold text-slate-400 break-words">Batch: {batch.batchNo} | Cost: ৳{batch.cost}</p>
                                                        )}
                                                    </td>
                                                    {qtyCell(item, 'main')}
                                                    {freeOpen ? (
                                                        qtyCell(item, 'free')
                                                    ) : (
                                                        <td className="pt-3.5 pb-2 px-1 align-top text-center border-l border-slate-200">
                                                            {Number(item.freeQty) > 0 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setFreeOpen(true)}
                                                                    className={`px-1.5 rounded-full text-white text-[11px] font-bold cursor-pointer ${item.freeType === 'out' ? 'bg-rose-500' : 'bg-emerald-600'}`}
                                                                >
                                                                    {item.freeType === 'out' ? '−' : '+'}{item.freeQty}
                                                                </button>
                                                            ) : (
                                                                <span className="text-slate-300">—</span>
                                                            )}
                                                        </td>
                                                    )}
                                                    <td className="py-2 px-1.5 align-top">
                                                        <button
                                                            type="button"
                                                            role="switch"
                                                            aria-checked={item.inNetProfit !== false}
                                                            aria-label="Net Profit"
                                                            onClick={() => handleProfitToggle(item.uniqueId)}
                                                            className="min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer"
                                                        >
                                                            <span className={`relative inline-block w-9 h-5 rounded-full transition-colors ${item.inNetProfit !== false ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                                                                <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${item.inNetProfit !== false ? 'translate-x-4' : 'translate-x-0'}`} />
                                                            </span>
                                                            <span className={`text-[11px] font-bold ${item.inNetProfit !== false ? 'text-emerald-600' : 'text-slate-500'}`}>
                                                                {item.inNetProfit !== false ? 'On' : 'Off'}
                                                            </span>
                                                        </button>
                                                    </td>
                                                    <td className="py-2 px-0.5 align-top text-center">
                                                        <button
                                                            type="button"
                                                            aria-label="Remove product"
                                                            onClick={() => handleRemoveItem(item.uniqueId)}
                                                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                                                        >
                                                            <FaTimes size={12} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div className="mt-3 flex justify-end">
                            <div className="w-full sm:max-w-[480px] space-y-1.5">
                                {[
                                    ['Total In (+)', totalIn, 'text-emerald-700'],
                                    ['Total Out (−)', totalOut, 'text-rose-700'],
                                ].map(([label, value, color]) => (
                                    <div key={label} className="grid grid-cols-[8rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)] gap-2 items-center">
                                        <span className="text-right text-[11px] sm:text-[13px] font-bold text-slate-900">{label}</span>
                                        <div className={`h-8 flex items-center px-2 rounded-[6px] border border-slate-300 bg-white text-sm font-bold tabular-nums ${color}`}>
                                            {value} pcs
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="mt-4">
                            <label className={labelCls}>Note</label>
                            <textarea
                                rows="2"
                                placeholder="Write any note about this adjustment..."
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                className={`${compactCls} resize-y !min-h-0 h-12`}
                            />
                        </div>

                        <div className="mt-4 flex justify-end">
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="w-full sm:w-auto px-8 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-[13px] font-semibold text-white disabled:opacity-60 cursor-pointer"
                            >
                                {isSaving ? 'Saving...' : isEditMode ? 'Update Adjustment' : 'Save Adjustment'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default StockAdjustmentForm;