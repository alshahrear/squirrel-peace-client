import React, { useState, useEffect, useRef } from 'react';
import { FaChevronDown } from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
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

const priceOk = (v) => /^\d*\.?\d{0,2}$/.test(v);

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
    const q = (searchText || '').toString().trim().toLowerCase();
    if (!q) return true;
    return fields.some((f) => String(f || '').toLowerCase().includes(q));
};

const damageKey = (name, company, phone) =>
    `${(name || '').toString().trim().toLowerCase()}|${(company || '').toString().trim().toLowerCase()}|${(phone || '').toString().trim().toLowerCase()}`;

const QTY_FIELDS = ['unitQty', 'subQty', 'pcsQty', 'freeUnitQty', 'freeSubQty', 'freePcsQty'];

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

const applyQty = (item, field, value) => {
    const next = { ...item, [field]: value === '' ? '' : Number(value) || 0 };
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
};

const restoreItem = (item, index) => ({
    ...item,
    uniqueId: `${item.productId || 'item'}-${index}-${Date.now()}`,
    _id: item.productId,
    unitQty: Number(item.unitQty) || '',
    subQty: Number(item.subQty) || '',
    pcsQty: Number(item.pcsQty) || '',
    totalQty: Number(item.totalQty) || 0,
    freeUnitQty: Number(item.freeUnitQty) || '',
    freeSubQty: Number(item.freeSubQty) || '',
    freePcsQty: Number(item.freePcsQty) || '',
    freeQty: Number(item.freeQty) || 0,
});

const getRowTotal = (i) => (Number(i.buyPrice) || 0) * (Number(i.totalQty) || 0);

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

const DamageReturnAdd = () => {
    const { canAdd, canEdit } = useCan('damage_return_invoice');
    const navigate = useNavigate();
    const location = useLocation();
    const editing = location.state?.damageReturn || null;
    const isEditMode = !!editing;
    const editId = editing?._id || null;

    const draftKey = editId ? `damageReturnForm:${editId}` : 'damageReturnForm:new';
    const [draft, setDraft] = useDraftState(draftKey, () => {
        const pay = editing?.payment || null;
        const acc = pay?.account || {};
        return {
            formData: {
                company: editing?.company || '',
                companyContact: editing?.phone || '',
                companyAddress: editing?.address || '',
                category: editing?.category || '',
                date: editing?.returnDate || getFormattedToday(),
            },
            search: {
                company: editing?.company || '',
                category: editing?.category || '',
                product: '',
            },
            items: (editing?.items || []).map(restoreItem),
            note: editing?.note || '',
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

    const [companies, setCompanies] = useState([]);
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [stockList, setStockList] = useState(null);

    const updateSearch = (key, value) => setSearch((p) => ({ ...p, [key]: value }));
    const updateForm = (fields) => setFormData((p) => ({ ...p, ...fields }));

    const [isSaving, setIsSaving] = useState(false);
    const [freeOpen, setFreeOpen] = useState(() => items.some((i) => Number(i.freeQty) > 0));

    const showToast = (message, isError = false) => (isError ? toast.error(message) : toast.success(message));

    // ---------- Fetch ----------
    useEffect(() => {
        const load = (endpoint, setter, filterFn) =>
            fetch(`http://localhost:5000/${endpoint}`)
                .then((r) => r.json())
                .then((d) => setter(Array.isArray(d) ? (filterFn ? d.filter(filterFn) : d) : []))
                .catch((e) => console.error(e));
        load('company', setCompanies);
        load('category', setCategories, (c) => c.isActive === true);
        load('product', setProducts);

        // Damage stock = Sales damage + Standalone damage - Purchase damage return - Damage return
        Promise.all([
            fetch('http://localhost:5000/sales').then((r) => r.json()).catch(() => []),
            fetch('http://localhost:5000/sales-damage').then((r) => r.json()).catch(() => []),
            fetch('http://localhost:5000/purchase').then((r) => r.json()).catch(() => []),
            fetch('http://localhost:5000/damage-return').then((r) => r.json()).catch(() => []),
        ])
            .then(([sales, dmg, purchases, returns]) => {
                const num = (v) => Number(v) || 0;

                // ---- Damage invoice gulo (stock in) ----
                const invs = [];
                (Array.isArray(sales) ? sales : [])
                    .filter((s) => s.status === 'Delivered' && (s.damageItems || []).length > 0)
                    .forEach((s) =>
                        invs.push({ label: s.orderNo, ts: Date.parse(s.damageAt || s.createdAt) || 0, items: s.damageItems || [] })
                    );
                (Array.isArray(dmg) ? dmg : []).forEach((d) =>
                    invs.push({ label: d.invoiceNo, ts: Date.parse(d.createdAt) || 0, items: d.items || [] })
                );
                invs.sort((a, b) => a.ts - b.ts);

                const groups = new Map();
                const lineMap = new Map();
                invs.forEach((inv) => {
                    const m = new Map();
                    inv.items.forEach((it) => {
                        const key = damageKey(it.productName, it.company, it.companyContact);
                        if (!m.has(key)) m.set(key, { ts: inv.ts, main: 0, free: 0, retMain: 0, retFree: 0, lots: [] });
                        const l = m.get(key);
                        const q = num(it.totalQty);
                        l.main += q;
                        l.free += num(it.freeQty);
                        if (Array.isArray(it.costBreakdown) && it.costBreakdown.length > 0) {
                            it.costBreakdown.forEach((c) =>
                                l.lots.push({ qty: num(c.qty), cost: num(c.cost), label: inv.label || c.invoiceNo, time: inv.ts })
                            );
                        } else if (q > 0) {
                            const cost = it.itemCostTotal != null ? num(it.itemCostTotal) / q : null;
                            l.lots.push({ qty: q, cost, label: inv.label || '', time: inv.ts });
                        }
                        if (!groups.has(key)) {
                            groups.set(key, {
                                key,
                                productName: it.productName || '',
                                company: it.company || '',
                                companyContact: it.companyContact || '',
                                productId: it.productId,
                                pcsPerUnit: 1,
                                parentMode: false,
                                pcsPerSub: 0,
                                unit: '',
                                subUnit: '',
                            });
                        }
                        const g = groups.get(key);
                        g.pcsPerUnit = Number(it.pcsPerUnit) || g.pcsPerUnit;
                        g.parentMode = it.parentMode === true;
                        g.pcsPerSub = it.parentMode === true ? Number(it.pcsPerSub) || 0 : 0;
                        g.unit = it.unit || g.unit;
                        g.subUnit = it.subUnit || g.subUnit;
                    });
                    m.forEach((l, k) => {
                        if (!lineMap.has(k)) lineMap.set(k, []);
                        lineMap.get(k).push(l);
                    });
                });

                // ---- Company return gulo (stock out) -> invoice wise FIFO ----
                const evs = [];
                (Array.isArray(purchases) ? purchases : []).forEach((p) => {
                    if (!(p.receiveStatus === 'Received' || p.receiveStatus === 'Yes')) return;
                    if (!(p.damageItems || []).length) return;
                    evs.push({ ts: Date.parse(p.damageAt || p.createdAt) || 0, items: p.damageItems || [] });
                });
                (Array.isArray(returns) ? returns : []).forEach((r) => {
                    if (editId && String(r._id) === String(editId)) return;
                    evs.push({ ts: Date.parse(r.createdAt) || 0, items: r.items || [] });
                });
                evs.sort((a, b) => a.ts - b.ts);
                evs.forEach((ev) =>
                    ev.items.forEach((it) => {
                        let m = num(it.totalQty) - num(it.mainFromFree) + num(it.freeFromMain);
                        let f = num(it.freeQty) - num(it.freeFromMain) + num(it.mainFromFree);
                        for (const l of lineMap.get(damageKey(it.productName, it.company, it.companyContact)) || []) {
                            if (m <= 0 && f <= 0) break;
                            if (ev.ts && l.ts > ev.ts) continue;
                            const tm = Math.max(Math.min(m, l.main - l.retMain), 0);
                            const tf = Math.max(Math.min(f, l.free - l.retFree), 0);
                            l.retMain += tm;
                            l.retFree += tf;
                            m -= tm;
                            f -= tf;
                        }
                    })
                );

                setStockList(
                    Array.from(groups.values()).map((g) => {
                        let paid = 0;
                        let free = 0;
                        const lots = [];
                        (lineMap.get(g.key) || []).forEach((l) => {
                            paid += Math.max(l.main - l.retMain, 0);
                            free += Math.max(l.free - l.retFree, 0);
                            let consume = l.retMain;
                            l.lots.forEach((lot) => {
                                const t = Math.min(lot.qty, consume);
                                consume -= t;
                                const left = lot.qty - t;
                                if (left > 0) lots.push({ ...lot, qty: left });
                            });
                        });
                        lots.sort((a, b) => a.time - b.time);
                        return { ...g, paid, free, lots };
                    })
                );
            })
            .catch((e) => console.error('Error fetching damage stock:', e));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Edit mode er data uporer draft thekei ashe

    // ---------- Company (required) ----------
    const filteredCompanies = companies.filter((c) =>
        matchesSearch(search.company, [c.businessName, c.contactNumber, c.address])
    );

    const handleSelectCompany = (c) => {
        if (formData.company !== c.businessName || formData.companyContact !== (c.contactNumber || '')) setItems([]);
        updateForm({
            company: c.businessName,
            companyContact: c.contactNumber || '',
            companyAddress: c.address || '',
        });
        updateSearch('company', `${c.businessName}${c.contactNumber ? ` (${c.contactNumber})` : ''}`);
        updateSearch('product', '');
    };

    const handleClearCompany = () => {
        setItems([]);
        updateForm({ company: '', companyContact: '', companyAddress: '' });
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
    const findMaster = (s) => products.find((p) => damageKey(p.productName, p.company, p.companyContact) === s.key);

    const getStock = (item) => {
        if (!stockList) return null;
        const f = stockList.find((d) => d.key === damageKey(item.productName, item.company, item.companyContact));
        return f ? { paid: f.paid, free: f.free } : { paid: 0, free: 0 };
    };

    const calcBorrow = (it) => {
        const st = getStock(it);
        if (!st) return { mainFromFree: 0, freeFromMain: 0 };
        const mainShort = Math.max((Number(it.totalQty) || 0) - st.paid, 0);
        const freeShort = Math.max((Number(it.freeQty) || 0) - st.free, 0);
        return {
            mainFromFree: it.borrowMain ? mainShort : 0,
            freeFromMain: it.borrowFree ? freeShort : 0,
        };
    };

    const checkStock = (it) => {
        const st = getStock(it);
        if (!st) return null;
        const total = Number(it.totalQty) || 0;
        const free = Number(it.freeQty) || 0;
        const mainShort = Math.max(total - st.paid, 0);
        const freeShort = Math.max(free - st.free, 0);
        const surplusFree = Math.max(st.free - free, 0);
        const surplusPaid = Math.max(st.paid - total, 0);
        if (mainShort > 0) {
            if (!it.borrowMain) return `Damage main stock e matro ${st.paid} pcs ache! Free theke nite "Free +" click korun.`;
            if (surplusFree < mainShort) return `Main er jonno Free soho matro ${st.paid + surplusFree} pcs ache!`;
        }
        if (freeShort > 0) {
            if (!it.borrowFree) return `Damage free stock e matro ${st.free} pcs ache! Main theke nite "Main +" click korun.`;
            if (surplusPaid < freeShort) return `Free er jonno Main soho matro ${st.free + surplusPaid} pcs ache!`;
        }
        return null;
    };

    const handleToggleBorrow = (uniqueId, field) => {
        const item = items.find((i) => i.uniqueId === uniqueId);
        if (!item) return;
        const next = { ...item, [field]: !item[field] };
        if (item[field]) {
            if (checkStock(next)) return showToast('Age quantity komiye nin, tarpor off korun!', true);
        }
        setItems((prev) => prev.map((i) => (i.uniqueId === uniqueId ? next : i)));
    };

    const filteredProducts = (stockList || []).filter((s) => {
        if (!formData.company) return false;
        if (damageKey('', s.company, s.companyContact) !== damageKey('', formData.company, formData.companyContact)) return false;
        if (formData.companyContact && s.companyContact && s.companyContact !== formData.companyContact) return false;
        if (s.paid <= 0 && s.free <= 0) return false;
        const master = findMaster(s);
        if (formData.category && master?.category !== formData.category) return false;
        if (items.some((i) => damageKey(i.productName, i.company, i.companyContact) === s.key)) return false;
        return matchesSearch(search.product, [s.productName, master?.sku]);
    });

    const handleSelectProduct = (s) => {
        const master = findMaster(s);
        const isParent = s.parentMode === true;
        const newItem = {
            uniqueId: Date.now() + Math.random(),
            _id: master?._id || s.productId,
            productName: s.productName || '',
            company: s.company || '',
            companyContact: s.companyContact || '',
            buyPrice: Number(master?.purchasePrice) || 0,
            unit: s.unit || master?.unit || 'Pcs',
            parentMode: isParent,
            subUnit: isParent ? (s.subUnit || '') : '',
            pcsPerSub: isParent ? (Number(s.pcsPerSub) || 1) : 0,
            pcsPerUnit: Number(s.pcsPerUnit) || 1,
            subQty: '',
            unitQty: '',
            pcsQty: '',
            totalQty: 0,
            freeUnitQty: '',
            freeSubQty: '',
            freePcsQty: '',
            freeQty: 0,
            borrowMain: false,
            borrowFree: false,
        };
        setItems((prev) => [...prev, newItem]);
        updateSearch('product', '');
    };

    const handleRemoveItem = (uniqueId) =>
        setItems((prev) => prev.filter((i) => i.uniqueId !== uniqueId));

    const handleItemChange = (uniqueId, field, value) => {
        if (value !== '' && Number(value) < 0) return;
        const cur = items.find((i) => i.uniqueId === uniqueId);
        if (!cur) return;

        if (QTY_FIELDS.includes(field)) {
            const next = applyQty(cur, field, value);
            const msg = checkStock(next);
            if (msg) return showToast(msg, true);
            setItems((prev) => prev.map((i) => (i.uniqueId === uniqueId ? next : i)));
            return;
        }

        setItems((prev) => prev.map((i) => (i.uniqueId === uniqueId ? { ...i, [field]: value } : i)));
    };

    // ---------- Totals ----------
    const subTotal = roundTo2(items.reduce((t, i) => t + getRowTotal(i), 0));
    const damageAmount = subTotal;

    // ---------- Stock cost (FIFO, damage stock er source onujayi) ----------
    const getCostBreakdown = (item) => {
        const key = damageKey(item.productName, item.company, item.companyContact);
        const lots = stockList?.find((d) => d.key === key)?.lots || [];
        const master = products.find((p) => damageKey(p.productName, p.company, p.companyContact) === key);
        const fallback = Number(master?.purchasePrice) || 0;
        const { mainFromFree, freeFromMain } = calcBorrow(item);
        let remaining = Math.max((Number(item.totalQty) || 0) - mainFromFree + freeFromMain, 0);
        const lines = [];
        lots.forEach((l) => {
            if (remaining <= 0) return;
            const take = Math.min(l.qty, remaining);
            if (take <= 0) return;
            const cost = l.cost ?? fallback;
            lines.push({ invoiceNo: l.label, qty: take, cost: roundTo2(cost), amount: roundTo2(take * cost), est: l.cost == null });
            remaining -= take;
        });
        const fromFree = calcBorrow(item).mainFromFree;
        if (fromFree > 0) {
            lines.push({ invoiceNo: 'Free', qty: fromFree, cost: 0, amount: 0, est: false });
        }
        return lines;
    };

    // ---------- Payment (optional, default disabled) ----------
    const [investments, setInvestments] = useState([]);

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

    useEffect(() => {
        if (!paymentAmountTouched) setPaymentAmount(roundTo2(damageAmount));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [damageAmount, paymentAmountTouched]);

    // ---------- Submit ----------
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSaving) return;
        if (isEditMode ? !canEdit : !canAdd) {
            return showToast(isEditMode ? 'আপনার Edit করার অনুমতি নেই!' : 'আপনার Add করার অনুমতি নেই!', true);
        }

        const jump = (id, message, selector = 'input') => {
            showToast(message, true);
            highlightField(document.getElementById(id)?.querySelector(selector));
        };

        if (!formData.company) return jump('dr-company', 'Company is required!');
        if (!formData.date) return jump('dr-date', 'Date is required!', 'input, button');
        if (items.length === 0) return jump('dr-product', 'Please add at least one product!');
        const noQty = items.find((i) => (Number(i.totalQty) || 0) <= 0 && (Number(i.freeQty) || 0) <= 0);
        if (noQty) return jump(`dr-item-${noQty.uniqueId}`, 'Each product must have a valid quantity!');
        if (!stockList) return showToast('Stock is loading, please wait...', true);

        for (const i of items) {
            const msg = checkStock(i);
            if (msg) return jump(`dr-item-${i.uniqueId}`, `${i.productName}: ${msg}`);
        }

        // ---------- Payment validation (shudhu Payment open thakle) ----------
        let paymentData = null;
        if (paymentOpen) {
            if (paymentAmount === '' || paymentAmount === null) {
                return jump('dr-pay-amount', 'Payment amount is required! (or close Payment)');
            }
            if (!paymentAccountType) {
                return jump('dr-pay-method', 'Please select a payment method! (or close Payment)', 'button');
            }
            if (!selectedAccountInfo) {
                return jump('dr-pay-account', 'Please select an account! (or close Payment)', 'button');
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

        const itemsPayload = items.map((i) => ({
            productId: i._id,
            productName: i.productName,
            company: i.company,
            companyContact: i.companyContact || '',
            buyPrice: roundTo2(i.buyPrice),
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
            itemTotal: roundTo2(getRowTotal(i)),
            borrowMain: i.borrowMain === true,
            borrowFree: i.borrowFree === true,
            mainFromFree: calcBorrow(i).mainFromFree,
            freeFromMain: calcBorrow(i).freeFromMain,
            costBreakdown: getCostBreakdown(i),
        }));

        const payload = {
            invoiceNo: isEditMode ? editing.invoiceNo : generateInvoiceNo(),
            company: formData.company,
            phone: formData.companyContact,
            address: formData.companyAddress,
            category: formData.category,
            returnDate: formData.date,
            items: itemsPayload,
            damageAmount,
            returnAmount: damageAmount,
            note,
            payment: paymentData,
        };

        try {
            setIsSaving(true);
            const url = isEditMode
                ? `http://localhost:5000/damage-return/${editId}`
                : 'http://localhost:5000/damage-return';
            const res = await fetch(url, {
                method: isEditMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) {
                const eb = await res.json().catch(() => ({}));
                setIsSaving(false);
                return showToast(eb.message || 'Failed to save damage return. Try again.', true);
            }
            await res.json();
            clearDraft(draftKey);
            showToast(isEditMode ? 'Damage return updated successfully!' : 'Damage return added successfully!');
            setTimeout(
                () => navigate('/damage-return-invoice', { replace: true }),
                1000
            );
        } catch (error) {
            console.error(error);
            setIsSaving(false);
            showToast('Failed to save damage return. Try again.', true);
        }
    };

    const num = (id, field) => (v) => /^\d*$/.test(v) && handleItemChange(id, field, v);

    const borrowBtn = (active, onClick, label, tone) => (
        <button
            type="button"
            onClick={onClick}
            className={`shrink-0 h-6 px-2.5 rounded-full text-[10px] font-extrabold cursor-pointer border transition ${active
                ? 'bg-amber-500 border-amber-500 text-white'
                : `bg-white ${tone}`
                }`}
        >
            {label} {active ? '✓' : '+'}
        </button>
    );

    return (
        <div className="w-full min-w-0 max-w-[1400px] mx-auto p-2 sm:p-3 md:p-4">
            {/* Top form */}
            <div className="relative z-20 [&_input]:!py-1.5 [&_input]:!text-xs sm:[&_input]:!text-[13px] [&_input]:!rounded-lg max-sm:[&_label]:!text-xs [&_.max-h-56>div]:!py-1.5 [&_.max-h-56_p:first-child]:!text-[13px]">
                <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3">
                    <div className="mb-2 pb-2 border-b border-slate-100">
                        <h3 className="text-sm sm:text-[15px] font-bold text-slate-800">{isEditMode ? 'Edit Damage Return' : 'Add Damage Return'}</h3>
                        <p className="text-[11px] text-slate-500">Select company and damaged products to return</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
                        <div id="dr-company" className="min-w-0">
                            <Combo
                                label="Company *"
                                placeholder="Search or select company..."
                                value={search.company}
                                options={filteredCompanies.map((c) => ({
                                    key: c._id,
                                    title: c.businessName,
                                    sub: [c.contactNumber, c.address].filter(Boolean).join(' | '),
                                    raw: c,
                                }))}
                                onType={(text) => {
                                    updateSearch('company', text);
                                    if (formData.company) {
                                        setItems([]);
                                        updateForm({ company: '', companyContact: '', companyAddress: '' });
                                    }
                                }}
                                onClear={handleClearCompany}
                                onPick={(o) => handleSelectCompany(o.raw)}
                            />
                        </div>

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

                        <div id="dr-date">
                            <span className={labelCls}>Date *</span>
                            <DateInput name="date" value={labelToISO(formData.date)} onChange={handleDateChange} placeholder="Select date" />
                        </div>
                    </div>

                    <div id="dr-product" className="mt-2.5 rounded-xl border border-brand-100 bg-brand-50/40 p-2 sm:p-2.5">
                        <Combo
                            label="Select Product *"
                            hint={formData.company ? '(Damage stock products of this company)' : ''}
                            disabled={!formData.company}
                            placeholder={formData.company ? 'Search or select product...' : 'Select a company first...'}
                            value={search.product}
                            options={filteredProducts.map((s) => ({
                                key: s.key,
                                title: s.productName,
                                sub: `Company: ${s.company}${s.companyContact ? ` (${s.companyContact})` : ''} | Main: ${s.paid} | Free: ${s.free}`,
                                raw: s,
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
                                No products added yet. Please select a company and product above.
                            </div>
                        ) : (
                            <div className="relative w-full max-w-full [contain:inline-size] rounded-2xl border border-slate-200 overflow-x-auto">
                                <table className={`w-full table-fixed text-left border-collapse ${freeOpen ? 'min-w-[880px]' : 'min-w-[700px]'}`}>
                                    <colgroup>
                                        {(freeOpen ? [13, 11, 15, 11, 15, 11, 10, 10, 4] : [17, 15, 19, 15, 8, 12, 10, 4]).map((w, i) => (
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
                                            <th className="py-2 px-1.5 text-amber-700 border-l border-slate-200">Buy (PCS)</th>
                                            <th className="py-2 px-1.5">Item Total</th>
                                            <th className="py-2 px-1"><span className="sr-only">Action</span></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-[13px]">
                                        {items.map((item) => {
                                            const id = item.uniqueId;
                                            const unitLabel = item.unit || 'Pcs';
                                            const st = getStock(item);
                                            const borrow = calcBorrow(item);
                                            const rowTotal = getRowTotal(item);
                                            return (
                                                <tr key={id} id={`dr-item-${id}`} className="hover:bg-slate-50/70">
                                                    <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                                    <td className={`${CELL_TXT} text-slate-600 break-words`}>
                                                        {item.company}
                                                        {item.companyContact && <span className="block text-[10px] text-slate-400">{item.companyContact}</span>}
                                                    </td>

                                                    {/* Main */}
                                                    <td colSpan={2} className={CELL}>
                                                        <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                            <div className="space-y-1">
                                                                <QtyField label={unitLabel} value={item.unitQty} onChange={num(id, 'unitQty')} />
                                                                {item.parentMode && <QtyField sub label={item.subUnit || 'Sub'} value={item.subQty ?? ''} onChange={num(id, 'subQty')} />}
                                                            </div>
                                                            <QtyField label="Pcs" value={item.pcsQty} onChange={num(id, 'pcsQty')} />
                                                        </div>
                                                        <div className="mt-1 flex items-center justify-between gap-1">
                                                            <p className="text-[11px] font-semibold text-brand-700">
                                                                Total: {item.totalQty} | Stock: {st ? st.paid - borrow.freeFromMain : '...'}
                                                                {borrow.mainFromFree > 0 && <span className="block text-amber-600">Free theke: {borrow.mainFromFree}</span>}
                                                            </p>
                                                            {borrowBtn(item.borrowMain, () => handleToggleBorrow(id, 'borrowMain'), 'Free', 'border-brand-300 text-brand-700 hover:bg-brand-600 hover:text-white')}
                                                        </div>
                                                    </td>

                                                    {/* Free */}
                                                    {freeOpen ? (
                                                        <td colSpan={2} className={`${CELL} border-l border-slate-200`}>
                                                            <div className="grid grid-cols-[6fr_5fr] gap-1 xl:gap-1.5 items-start">
                                                                <div className="space-y-1">
                                                                    <QtyField green label={unitLabel} value={item.freeUnitQty} onChange={num(id, 'freeUnitQty')} />
                                                                    {item.parentMode && <QtyField green sub label={item.subUnit || 'Sub'} value={item.freeSubQty ?? ''} onChange={num(id, 'freeSubQty')} />}
                                                                </div>
                                                                <QtyField green label="Pcs" value={item.freePcsQty} onChange={num(id, 'freePcsQty')} />
                                                            </div>
                                                            <div className="mt-1 flex items-center justify-between gap-1">
                                                                <p className="text-[11px] font-semibold text-emerald-700">
                                                                    Total: {item.freeQty} | Stock: {st ? st.free - borrow.mainFromFree : '...'}
                                                                    {borrow.freeFromMain > 0 && <span className="block text-amber-600">Main theke: {borrow.freeFromMain}</span>}
                                                                </p>
                                                                {borrowBtn(item.borrowFree, () => handleToggleBorrow(id, 'borrowFree'), 'Main', 'border-emerald-300 text-emerald-700 hover:bg-emerald-600 hover:text-white')}
                                                            </div>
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

                                                    {/* Buy price */}
                                                    <td className={`${CELL} border-l border-slate-200`}>
                                                        <input
                                                            type="text"
                                                            inputMode="decimal"
                                                            placeholder="0"
                                                            aria-label="Buy Price (PCS)"
                                                            value={item.buyPrice ?? ''}
                                                            onChange={(e) => priceOk(e.target.value) && handleItemChange(id, 'buyPrice', e.target.value)}
                                                            className={`${compactCls} !px-2`}
                                                        />
                                                        <p className="mt-1 text-[10px] xl:text-[11px] leading-tight font-semibold text-slate-500 break-words">
                                                            Pcs: ৳{rowTotal.toFixed(2)}
                                                        </p>
                                                    </td>

                                                    <td className={`${CELL_TXT} font-bold text-emerald-700 tabular-nums`}>{rowTotal.toFixed(2)}</td>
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
                                <span className="text-right text-[11px] sm:text-[13px] font-bold text-slate-900">Return Amount</span>
                                <div className="min-h-8 flex items-center px-2 rounded-[6px] border border-slate-300 bg-white tabular-nums">
                                    <span className="text-sm font-bold text-rose-600">৳ {damageAmount.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Note */}
                        <div className="mt-4">
                            <label className={labelCls}>Damage Note</label>
                            <textarea
                                rows="2"
                                placeholder="Write any note about this damage return..."
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                className={`${compactCls} resize-y !min-h-0 h-12`}
                            />
                        </div>

                        {/* Return Payment (optional, default disabled) */}
                        <div className="mt-4 bg-emerald-50/50 border border-emerald-100 rounded-xl p-2.5 sm:p-3">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm sm:text-base font-bold text-emerald-800">
                                    Return Payment <span className="text-xs font-normal text-slate-400">(Optional)</span>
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
                                    <div id="dr-pay-amount">
                                        <label className={labelCls}>Payment Amount *</label>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            placeholder="0.00"
                                            value={paymentAmount}
                                            onChange={(e) => {
                                                const value = e.target.value;
                                                if (priceOk(value)) {
                                                    setPaymentAmount(value);
                                                    setPaymentAmountTouched(true);
                                                }
                                            }}
                                            className={compactCls}
                                        />
                                    </div>
                                    <div id="dr-pay-method">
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
                                    <div id="dr-pay-account">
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

                        <div className="mt-4 flex justify-end">
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="w-full sm:w-auto px-8 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-[13px] font-semibold text-white disabled:opacity-60 cursor-pointer"
                            >
                                {isSaving ? 'Saving...' : isEditMode ? 'Update Damage Return' : 'Add Damage Return'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default DamageReturnAdd;