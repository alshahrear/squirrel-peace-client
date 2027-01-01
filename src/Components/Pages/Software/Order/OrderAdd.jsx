import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Swal from 'sweetalert2';
import OrderForm from './OrderForm';
import useDraftState, { clearDraft } from '../../../../hooks/useDraftState';
import { fetchAccountBalance } from '../../Software/Account/AccountBalance';
import { fetchCustomerBalance } from '../../Software/Contact/Customer/CustomerAccountAc';
import useCan from '../../../../hooks/useCan';
import { highlightField } from '../../../../hooks/fieldHighlight';
import { matchesSearch, OrderAddStyle, MainTableSection, SummarySection, FreeProductSection } from './OrderAddOne';
import { ReturnSection, DamageSection, OrderNoteSection, PaymentSection } from './OrderAddTwo';
import { useLiveStock } from '../Inventory/Stock/StockProducts';

const API = 'http://localhost:5000';
const QTY_FIELDS = ['unitQty', 'subQty', 'pcsQty', 'freeUnitQty', 'freeSubQty', 'freePcsQty'];

const clearDraftsOf = (prefix) => {
    ['items', 'overallAmount', 'overallType', 'adjText', 'adjAmount', 'adjType', 'note', 'form', 'search', 'routeLocked', 'freeItems', 'freeFilter', 'freeSearch', 'damageItems', 'damageFilter', 'damageSearch', 'returnItems', 'returnFilter', 'returnSearch',
        'loaded', 'payAmount', 'payTouched', 'payType', 'payKey', 'payNote', 'deliveryDate', 'freeOpen', 'damageOpen', 'damageAdjust', 'returnOpen', 'returnAdjust', 'usePrev']
        .forEach((k) => clearDraft(`${prefix}:${k}`));
};

const mark = (target, selector = 'input') =>
    setTimeout(() => {
        const box = [...document.querySelectorAll(target)].find((el) => el.offsetParent);
        highlightField(box?.querySelector(selector));
    }, 100);

const roundTo2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

const formatDisplayDate = (d) =>
    d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const escapeHtml = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Order Number Generate (YYMMDDHHMMSS - 24hr, no separators)
const generateOrderNo = () => {
    const now = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${String(now.getFullYear()).slice(-2)}${p(now.getMonth() + 1)}${p(now.getDate())}${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
};

// Locked hole section disable + halka dekhabe
const Lock = ({ on, children }) => (
    <fieldset disabled={on} className={`min-w-0 border-0 p-0 m-0 ${on ? 'opacity-60 select-none' : ''}`}>
        {children}
    </fieldset>
);

// Qty field change holei total / free auto hisab (Main, Damage, Return shobar jonno)
const recalcQty = (item, field, value) => {
    const numVal = value === '' ? '' : Number(value) || 0;
    const next = { ...item, [field]: numVal };
    const ppu = Number(next.pcsPerUnit) || 1;
    const pps = Number(next.pcsPerSub) || 0;
    next.totalQty = (Number(next.unitQty) || 0) * ppu + (Number(next.subQty) || 0) * pps + (Number(next.pcsQty) || 0);

    if (item.parentMode) {
        // Parent Qty → Free Sub + Free Pcs, Sub Qty → শুধু Free Pcs
        if (field === 'unitQty' || field === 'subQty') {
            const u = Number(next.unitQty) || 0;
            const s = Number(next.subQty) || 0;
            next.freeSubQty = u * (Number(item.baseFreeSubQty) || 0) || '';
            next.freePcsQty = (u + s) * (Number(item.baseFreePcsQty) || 0) || '';
        }
    } else if (field === 'unitQty') {
        const q = Number(numVal) || 0;
        next.freeUnitQty = q * (Number(item.baseFreeUnitQty) || 0) || '';
        next.freeSubQty = q * (Number(item.baseFreeSubQty) || 0) || '';
        next.freePcsQty = q * (Number(item.baseFreePcsQty) || 0) || '';
    }
    next.freeQty =
        (Number(next.freeUnitQty) || 0) * ppu + (Number(next.freeSubQty) || 0) * pps + (Number(next.freePcsQty) || 0);
    return next;
};

const applyItemChange = (item, field, value) => {
    if (QTY_FIELDS.includes(field)) return recalcQty(item, field, value);

    // Unit দাম Change → PCS (ও Sub) দাম নিজে থেকে হিসাব হবে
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

    // Sub Unit দাম Change → শুধু PCS দাম হিসাব হবে
    if (field === 'sellPriceSub') {
        const subPriceVal = value === '' ? 0 : Number(value) || 0;
        const pps = Number(item.pcsPerSub) || 1;
        return { ...item, sellPriceSub: value, sellPricePcs: value === '' ? '' : roundTo2(subPriceVal / pps) };
    }

    // Cost Unit change → PCS (ও Sub) cost নিজে থেকে হিসাব হবে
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
        return { ...item, costPriceSub: value, costPricePcs: value === '' ? '' : roundTo2(v / pps) };
    }

    if (field === 'freeQty' || field === 'discount') {
        return { ...item, [field]: value === '' ? '' : Number(value) };
    }

    return { ...item, [field]: value };
};

// Edit Mode এ Damage / Return item restore (Parent Unit সহ)
const restoreAdjItem = (item) => {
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
        uniqueId: Date.now() + Math.random(),
        _id: item.productId,
        unitQty: unitQty || '',
        subQty: subQty || '',
        pcsQty: item.pcsQty || '',
        pcsPerUnit,
        totalQty: Number(item.totalQty) || 0,
        freeUnitQty: item.freeUnitQty !== undefined && item.freeUnitQty !== null ? (Number(item.freeUnitQty) || '') : '',
        freeSubQty: freeSubQtyNum || '',
        freePcsQty: item.freePcsQty !== undefined && item.freePcsQty !== null ? (Number(item.freePcsQty) || '') : (Number(item.freeQty) || ''),
        baseFreeUnitQty: unitQty > 0 ? roundTo2(freeUnitQtyNum / unitQty) : 0,
        baseFreeSubQty: unitQty > 0 ? roundTo2(freeSubQtyNum / unitQty) : 0,
        baseFreePcsQty:
            item.parentMode === true
                ? (unitQty + subQty > 0 ? roundTo2(freePcsQtyNum / (unitQty + subQty)) : 0)
                : (unitQty > 0 ? roundTo2(freePcsQtyNum / unitQty) : 0),
    };
};

// Damage / Return er notun item (Parent Unit সহ)
const buildAdjItem = (product) => {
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

// Bulk Return er notun item (Cost Price সহ)
const buildReturnItem = (product) => {
    const base = buildAdjItem(product);
    const cost = Number(product.purchasePrice) || 0;
    return {
        ...base,
        costPricePcs: cost,
        costPriceUnit: roundTo2(cost * base.pcsPerUnit),
        costPriceSub: base.parentMode ? roundTo2(cost * base.pcsPerSub) : '',
    };
};

const OrderAdd = () => {
    const navigate = useNavigate();
    const location = useLocation();

    // Edit mode হলে এখানে পুরনো order data থাকবে
    const editingOrder = location.state?.order || null;
    const isEditMode = !!editingOrder;
    const isDeliveryMode = location.state?.mode === 'delivery';
    // Damage page থেকে এলে শুধু Damage section edit হবে
    const isDamageOnly = !!editingOrder && location.state?.mode === 'damage';
    // Sales Bulk Return page theke Edit e eshe shudhu Bulk Return section edit hobe
    const isReturnOnly = !!editingOrder && location.state?.mode === 'bulkReturn';
    const isLocked = isDamageOnly || isReturnOnly;

    const draftPrefix = editingOrder ? `orderEdit:${location.state?.mode || 'edit'}:${editingOrder._id}` : 'orderNew';
    const clearOrderDrafts = () =>
        editingOrder
            ? ['edit', 'delivery', 'damage', 'bulkReturn'].forEach((m) => clearDraftsOf(`orderEdit:${m}:${editingOrder._id}`))
            : clearDraftsOf('orderNew');
    const [draftLoaded, setDraftLoaded] = useDraftState(`${draftPrefix}:loaded`, 0);

    // ---------------- Toast ----------------
    const [toast, setToast] = useState({ show: false, message: '', isError: false });
    const showToast = (message, isError = false) => {
        setToast({ show: true, message, isError });
        setTimeout(() => setToast({ show: false, message: '', isError: false }), 6000);
    };

    // Direct Sales toggle (শুধু নতুন order এ)
    const [directSalesToggle, setDirectSalesToggle] = useState(false);

    // SR login করলে শুধু assign করা company দেখাবে
    const [srScope, setSrScope] = useState({ on: false, list: [] });
    useEffect(() => {
        fetch(`${API}/client/me`)
            .then((res) => res.json())
            .then((d) => {
                if (d && d.isStaff && String(d.role || '').trim().toLowerCase() === 'sr') {
                    setSrScope({ on: true, list: Array.isArray(d.assignedCompanies) ? d.assignedCompanies : [] });
                }
            })
            .catch(() => { });
    }, []);
    const normC = (v) => String(v || '').trim().toLowerCase();
    const isCompAllowed = (name, phone) =>
        !srScope.on ||
        srScope.list.some(
            (a) =>
                normC(a.businessName) === normC(name) &&
                (!phone || !a.contactNumber || String(a.contactNumber).trim() === String(phone).trim())
        );

    useEffect(() => {
        fetch(`${API}/feature/orderDirectSales`)
            .then((res) => res.json())
            .then((data) => setDirectSalesToggle(data?.enabled === true))
            .catch(() => setDirectSalesToggle(false));
    }, []);

    // Toggle ON/OFF করলে database এ save হবে
    const handleDirectSalesChange = (checked) => {
        setDirectSalesToggle(checked);
        fetch(`${API}/feature/orderDirectSales`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: checked }),
        })
            .then((res) => {
                if (!res.ok) throw new Error('Save failed');
            })
            .catch(() => setDirectSalesToggle(!checked));
    };

    // Edit mode e order er nijer directSales flag dhorbe, notun order e toggle
    const directSales = editingOrder ? editingOrder.directSales === true : directSalesToggle;
    const isDeliveredEdit = !!editingOrder && !isDeliveryMode && editingOrder.status === 'Delivered';

    // Delivery / Delivered-edit er somoy original order er limit
    const orderSource = isDeliveryMode ? editingOrder : (editingOrder?.orderSnapshot || null);
    const isLimitMode = !!orderSource && !editingOrder?.directSales && (isDeliveryMode || isDeliveredEdit);
    // company দিলে নাম + company দুটোই মেলে (একই নামের অন্য company এর product মিশবে না)
    const matchByNameCompany = (o, name, company) =>
        o.productName === name && (company === undefined || !o.company || o.company === company);
    const getOrderItem = (name, company) => (orderSource?.items || []).find((o) => matchByNameCompany(o, name, company));
    const getOrderFreeItem = (name, company) => (orderSource?.freeItems || []).find((o) => matchByNameCompany(o, name, company));
    // দুটো product একই কিনা: id থাকলে id, না থাকলে নাম + company
    const isSameProduct = (a, b) =>
        a._id && b._id
            ? String(a._id) === String(b._id)
            : a.productName === b.productName && (a.company || '') === (b.company || '');
    const showPayment = isDeliveryMode || directSales || isDeliveredEdit;

    // Permission: button সবসময় দেখাবে, অনুমতি না থাকলে click এ Bangla toast
    const wsCan = useCan('wholesale');
    const coCan = useCan('create_order');
    const sdCan = useCan('sales_delivery');
    const dmCan = useCan('damage_stock_invoice');
    const sbCan = useCan('sales_bulk_return');
    const checkPerm = () => {
        let ok;
        let act = 'Edit';
        if (isDamageOnly) ok = dmCan.canEdit;
        else if (isReturnOnly) ok = sbCan.canEdit;
        else if (isDeliveryMode) {
            ok = sdCan.canEdit;
            act = 'Delivery';
        } else if (isEditMode) ok = wsCan.canEdit;
        else {
            ok = coCan.canAdd && (!directSales || sdCan.canEdit);
            act = 'Add';
        }
        if (!ok) showToast(`আপনার ${act} করার অনুমতি নেই!`, true);
        else if (usePrevBalance && !prevReady) {
            showToast('Previous Due/Pay এখনো load হয়নি!', true);
            return false;
        }
        return ok;
    };

    const getStock = useLiveStock();

    // ---------------- Main items ----------------
    const [orderItems, setOrderItems] = useDraftState(`${draftPrefix}:items`, []);

    // ---------------- Payment / Delivery States ----------------
    const [investments, setInvestments] = useState([]);
    const [paymentAmount, setPaymentAmount] = useDraftState(`${draftPrefix}:payAmount`, isDeliveredEdit ? (editingOrder.paidAmount ?? '') : '');
    const [paymentAmountTouched, setPaymentAmountTouched] = useDraftState(`${draftPrefix}:payTouched`, isDeliveredEdit);
    const [paymentAccountType, setPaymentAccountType] = useDraftState(`${draftPrefix}:payType`, '');
    const [selectedAccountKey, setSelectedAccountKey] = useDraftState(`${draftPrefix}:payKey`, '');
    const [paymentNote, setPaymentNote] = useDraftState(`${draftPrefix}:payNote`, '');

    // Save Payment Method checkbox (database এ save থাকবে)
    const [savePaymentMethod, setSavePaymentMethod] = useState(false);

    useEffect(() => {
        if (isDeliveredEdit) return;
        fetch(`${API}/feature/orderPaymentMethod`)
            .then((res) => res.json())
            .then((data) => {
                if (data?.enabled === true && data?.value?.paymentAccountType && data?.value?.selectedAccountKey) {
                    setPaymentAccountType(data.value.paymentAccountType);
                    setSelectedAccountKey(data.value.selectedAccountKey);
                    setSavePaymentMethod(true);
                }
            })
            .catch(() => { });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const persistPaymentMethod = (checked, method, key) => {
        fetch(`${API}/feature/orderPaymentMethod`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                enabled: checked,
                value: checked ? { paymentAccountType: method, selectedAccountKey: key } : null,
            }),
        }).catch((error) => console.error('Error saving payment method:', error));
    };

    const handleSavePaymentToggle = (checked) => {
        setSavePaymentMethod(checked);
        persistPaymentMethod(checked, paymentAccountType, selectedAccountKey);
    };

    // OrderForm থেকে আসা customer, route, date ইত্যাদি
    const [orderFormData, setOrderFormData] = useState({
        customerId: '',
        customer: '',
        customerContact: '',
        customerAddress: '',
        route: '',
        date: '',
        shippingAddress: '',
        srId: '',
        sr: '',
        deliveredById: '',
        deliveredBy: '',
        company: '',
        category: '',
    });

    // Order সফল হওয়ার পর OrderForm রিসেট করার জন্য key
    const [formResetKey, setFormResetKey] = useState(0);
    const submitLock = useRef(false);
    const deliveryLock = useRef(false);

    // Delivered Date (default: ajker date, edit korle ager delivered date)
    const [deliveryDateValue, setDeliveryDateValue] = useDraftState(
        `${draftPrefix}:deliveryDate`,
        editingOrder?.deliveryDate || formatDisplayDate(new Date())
    );
    const handleDeliveryDateChange = (e) => {
        const raw = e.target.value; // yyyy-mm-dd
        if (raw) {
            const [y, m, d] = raw.split('-');
            setDeliveryDateValue(formatDisplayDate(new Date(y, m - 1, d)));
        }
    };
    const paymentSectionRef = useRef(null);

    // Delivery mode e page open hole Payment section e auto scroll (Direct Sales e hobe na)
    useEffect(() => {
        if (!isDeliveryMode || directSales) return;
        const timer = setTimeout(() => {
            paymentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 400);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Overall Discount
    const [overallDiscountAmount, setOverallDiscountAmount] = useDraftState(`${draftPrefix}:overallAmount`, 0);
    const [overallDiscountType, setOverallDiscountType] = useDraftState(`${draftPrefix}:overallType`, 'amount'); // 'amount' | 'percent'

    // Adjustment
    const [adjustmentText, setAdjustmentText] = useDraftState(`${draftPrefix}:adjText`, '');
    const [adjustmentAmount, setAdjustmentAmount] = useDraftState(`${draftPrefix}:adjAmount`, 0);
    const [adjustmentType, setAdjustmentType] = useDraftState(`${draftPrefix}:adjType`, '+');

    // Order Note
    const [orderNote, setOrderNote] = useDraftState(`${draftPrefix}:note`, '');

    // ---------------- Others Free Product States ----------------
    const [freeProductOpen, setFreeProductOpen] = useDraftState(`${draftPrefix}:freeOpen`, false);
    const [freeProductItems, setFreeProductItems] = useDraftState(`${draftPrefix}:freeItems`, []);
    const [freeCompanies, setFreeCompanies] = useState([]);
    const [freeCategories, setFreeCategories] = useState([]);
    const [freeProducts, setFreeProducts] = useState([]);
    const [stockBatches, setStockBatches] = useState([]);
    const hasStockInvoice = (prod) =>
        stockBatches.some(
            (b) =>
                String(b.productId) === String(prod._id) ||
                (b.productName && b.productName === prod.productName && (!b.company || !prod.company || b.company === prod.company))
        );
    const [freeFilter, setFreeFilter] = useDraftState(`${draftPrefix}:freeFilter`, { company: '', category: '' });
    const [freeSearch, setFreeSearch] = useDraftState(`${draftPrefix}:freeSearch`, { company: '', category: '', product: '' });

    // ---------------- Damage Product States ----------------
    const [damageProductOpen, setDamageProductOpen] = useDraftState(`${draftPrefix}:damageOpen`, false);
    const [damageItems, setDamageItems] = useDraftState(`${draftPrefix}:damageItems`, []);
    const [damageFilter, setDamageFilter] = useDraftState(`${draftPrefix}:damageFilter`, { company: '', category: '' });
    const [damageSearch, setDamageSearch] = useDraftState(`${draftPrefix}:damageSearch`, { company: '', category: '', product: '' });
    const [addDamageToAdjustment, setAddDamageToAdjustment] = useDraftState(`${draftPrefix}:damageAdjust`, false);

    // ---------------- Return Product States ----------------
    const [returnProductOpen, setReturnProductOpen] = useDraftState(`${draftPrefix}:returnOpen`, false);
    const [returnItems, setReturnItems] = useDraftState(`${draftPrefix}:returnItems`, []);
    const [returnFilter, setReturnFilter] = useDraftState(`${draftPrefix}:returnFilter`, { company: '', category: '' });
    const [returnSearch, setReturnSearch] = useDraftState(`${draftPrefix}:returnSearch`, { company: '', category: '', product: '' });
    const [addReturnToAdjustment, setAddReturnToAdjustment] = useDraftState(`${draftPrefix}:returnAdjust`, false);

    // ---------------- Previous Due / Pay (Customer Account theke) ----------------
    const [prevBalance, setPrevBalance] = useState({ amount: 0, type: '' }); // 'Due' (customer dibe) | 'Get' (ami dibo) | ''
    const [prevReady, setPrevReady] = useState(false);
    const [usePrevBalance, setUsePrevBalance] = useDraftState(`${draftPrefix}:usePrev`, false);
    useEffect(() => {
        const customerName = (orderFormData.customer || '').toString().trim();
        if (!customerName) {
            setPrevBalance({ amount: 0, type: '' });
            return;
        }
        let cancelled = false;
        setPrevReady(false);
        setPrevBalance({ amount: 0, type: '' });
        fetchCustomerBalance(customerName, editingOrder?._id || null, (orderFormData.customerContact || '').toString().trim())
            .then((b) => {
                if (cancelled) return;
                setPrevBalance({ amount: b.amount, type: b.type });
                setPrevReady(true);
            })
            .catch(() => {
                if (!cancelled) showToast('Previous Due/Pay load হয়নি, page reload করুন!', true);
            });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderFormData.customer, orderFormData.customerContact]);

    // --------------------------------------------------
    // Edit Mode হলে editingOrder থেকে সব ফিল্ড লোড করা (একবারই)
    // --------------------------------------------------
    useEffect(() => {
        if (!editingOrder || draftLoaded) return;
        setDraftLoaded(Date.now());

        setOrderFormData({
            customerId: editingOrder.customerId || '',
            customer: editingOrder.customer || '',
            customerContact: editingOrder.phone || '',
            customerAddress: editingOrder.address || '',
            route: editingOrder.route || '',
            date: editingOrder.orderDate || '',
            shippingAddress: editingOrder.shippingAddress || '',
            srId: editingOrder.srId || '',
            sr: editingOrder.sr || '',
            deliveredById: editingOrder.deliveredById || '',
            deliveredBy: editingOrder.deliveredBy || '',
            company: '',
            category: '',
        });

        const restoredItems = (editingOrder.items || []).map((item) => {
            const unitQty = Number(item.unitQty) || 0;
            const fallbackPpu =
                Number(item.sellPricePcs) > 0
                    ? roundTo2(Number(item.sellPriceUnit) / Number(item.sellPricePcs)) || 1
                    : 1;
            const freeUnitQtyNum = Number(item.freeUnitQty) || 0;
            const freePcsQtyNum = Number(item.freePcsQty) || 0;

            return {
                ...item,
                uniqueId: Date.now() + Math.random(),
                _id: item.productId,
                unitQty: unitQty || '',
                pcsQty: item.pcsQty || '',
                pcsPerUnit: Number(item.pcsPerUnit) > 0 ? Number(item.pcsPerUnit) : fallbackPpu,
                totalQty: Number(item.totalPcs) || 0,
                subQty: Number(item.subQty) || '',
                freeSubQty: Number(item.freeSubQty) || '',
                freeUnitQty: item.freeUnitQty !== undefined && item.freeUnitQty !== null ? (Number(item.freeUnitQty) || '') : '',
                freePcsQty: item.freePcsQty !== undefined && item.freePcsQty !== null ? (Number(item.freePcsQty) || '') : (Number(item.freeQty) || ''),
                baseFreeUnitQty: unitQty > 0 ? roundTo2(freeUnitQtyNum / unitQty) : 0,
                baseFreeSubQty: unitQty > 0 ? roundTo2((Number(item.freeSubQty) || 0) / unitQty) : 0,
                baseFreePcsQty:
                    item.parentMode === true
                        ? (unitQty + (Number(item.subQty) || 0) > 0 ? roundTo2(freePcsQtyNum / (unitQty + (Number(item.subQty) || 0))) : 0)
                        : (unitQty > 0 ? roundTo2(freePcsQtyNum / unitQty) : 0),
            };
        });
        setOrderItems(restoredItems);

        const restoredFreeItems = (editingOrder.freeItems || []).map((item) => {
            const unitQty = Number(item.unitQty) || 0;
            const pcsQty = Number(item.pcsQty) || 0;
            const totalQty = Number(item.totalQty) || 0;
            const subQty = Number(item.subQty) || 0;
            const pcsPerSubVal = Number(item.pcsPerSub) || 0;
            const pcsPerUnit =
                Number(item.pcsPerUnit) > 0
                    ? Number(item.pcsPerUnit)
                    : unitQty > 0
                        ? (roundTo2((totalQty - pcsQty - subQty * pcsPerSubVal) / unitQty) || 1)
                        : 1;

            return {
                ...item,
                uniqueId: Date.now() + Math.random(),
                _id: item.productId || item._id,
                unitQty: unitQty || '',
                subQty: subQty || '',
                pcsQty: pcsQty || '',
                pcsPerUnit,
                totalQty,
            };
        });
        setFreeProductItems(restoredFreeItems);
        if (restoredFreeItems.length > 0) setFreeProductOpen(true);

        const restoredDamageItems = (editingOrder.damageItems || []).map(restoreAdjItem);
        setDamageItems(restoredDamageItems);
        if (restoredDamageItems.length > 0) setDamageProductOpen(true);

        const restoredReturnItems = (editingOrder.returnItems || []).map(restoreAdjItem);
        setReturnItems(restoredReturnItems);
        if (restoredReturnItems.length > 0) setReturnProductOpen(true);

        setOverallDiscountAmount(editingOrder.overallDiscount || 0);
        setOverallDiscountType(editingOrder.overallDiscountType || 'amount');
        setAdjustmentText(editingOrder.adjustment?.text || '');
        setAdjustmentAmount(editingOrder.adjustment?.amount || 0);
        setAdjustmentType(editingOrder.adjustment?.type || '+');
        setOrderNote(editingOrder.orderNote || '');
        setAddDamageToAdjustment(Number(editingOrder.damageAdjustmentAmount) > 0);
        setAddReturnToAdjustment(Number(editingOrder.returnAdjustmentAmount) > 0);
        setUsePrevBalance(Number(editingOrder.previousBalanceAmount) > 0);

        if (editingOrder.status === 'Delivered' && !isDeliveryMode) {
            setPaymentAmount(editingOrder.paidAmount ?? '');
            setPaymentAmountTouched(true);
            setPaymentAccountType(editingOrder.paymentMethod || '');
            setPaymentNote(editingOrder.paymentNote || '');
            const pa = editingOrder.paymentAccount || {};
            if (editingOrder.paymentMethod === 'Bank') {
                setSelectedAccountKey(`${pa.bankName}-${pa.accountNumber}-${pa.accountBranch}`);
            } else if (editingOrder.paymentMethod === 'Mobile Banking') {
                setSelectedAccountKey(`${pa.accountName}-${pa.accountNumber}`);
            } else {
                setSelectedAccountKey('cash');
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editingOrder]);

    // কাজ চলতে থাকলে loaded flag এর সময়ও নতুন হবে
    useEffect(() => {
        if (draftLoaded) setDraftLoaded(Date.now());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderItems, freeProductItems, damageItems, returnItems, orderNote, paymentAmount]);

    // Damage edit এ এলে Damage section এ scroll করবে
    useEffect(() => {
        if (isDamageOnly && damageProductOpen) {
            setTimeout(() => {
                document.getElementById('damage-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 200);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isDamageOnly, damageProductOpen]);

    // Payment lagle Investment Accounts fetch
    useEffect(() => {
        if (showPayment) {
            fetch(`${API}/investment`)
                .then((res) => res.json())
                .then((data) => setInvestments(Array.isArray(data) ? data : []))
                .catch((error) => console.error('Error fetching investments:', error));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showPayment]);

    // Company, Category, Product fetch (Free / Damage / Return er jonno)
    useEffect(() => {
        const load = (endpoint, setter) =>
            fetch(`${API}/${endpoint}`)
                .then((res) => res.json())
                .then((data) => setter(Array.isArray(data) ? data : []))
                .catch((error) => console.error(`Error fetching ${endpoint}:`, error));
        load('company', setFreeCompanies);
        load('category', setFreeCategories);
        load('product', setFreeProducts);
        load('stock-purchase', setStockBatches);
    }, []);

    // Main Table এ প্রোডাক্ট Add হলে, সেটা Free list এ থাকলে Auto Remove
    useEffect(() => {
        setFreeProductItems((prev) =>
            prev.filter(
                (item) =>
                    !orderItems.some((oi) => isSameProduct(oi, item))
            )
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderItems]);

    // --------------------------------------------------
    // Price helpers
    // --------------------------------------------------
    const getUnitTotal = (item) => (Number(item.unitQty) || 0) * (Number(item.sellPriceUnit) || 0);
    const getPcsTotal = (item) => (Number(item.pcsQty) || 0) * (Number(item.sellPricePcs) || 0);
    const getSubTotal = (item) => (Number(item.subQty) || 0) * (Number(item.sellPriceSub) || 0);
    const getRowGross = (item) => getUnitTotal(item) + getSubTotal(item) + getPcsTotal(item);

    const getUnitCost = (item) => (Number(item.unitQty) || 0) * (Number(item.costPriceUnit) || 0);
    const getSubCost = (item) => (Number(item.subQty) || 0) * (Number(item.costPriceSub) || 0);
    const getPcsCost = (item) => (Number(item.pcsQty) || 0) * (Number(item.costPricePcs) || 0);
    const getRowCost = (item) => getUnitCost(item) + getSubCost(item) + getPcsCost(item);

    // --------------------------------------------------
    // Payload builders
    // --------------------------------------------------
    const buildFreeItemsPayload = () =>
        freeProductItems.map((item) => ({
            productId: item._id,
            productName: item.productName,
            company: item.company,
            companyContact: item.companyContact || '',
            unit: item.unit || 'Pcs',
            parentMode: item.parentMode === true,
            subUnit: item.subUnit || '',
            pcsPerUnit: Number(item.pcsPerUnit) || 1,
            pcsPerSub: Number(item.pcsPerSub) || 0,
            unitQty: Number(item.unitQty) || 0,
            subQty: Number(item.subQty) || 0,
            pcsQty: Number(item.pcsQty) || 0,
            totalQty: Number(item.totalQty) || 0,
        }));

    const buildAdjItemsPayload = (items) =>
        items.map((item) => ({
            productId: item._id,
            productName: item.productName,
            company: item.company,
            companyContact: item.companyContact || '',
            sku: item.sku,
            sellPricePcs: roundTo2(item.sellPricePcs),
            sellPriceUnit: roundTo2(item.sellPriceUnit),
            sellPriceSub: roundTo2(item.sellPriceSub),
            unit: item.unit || 'Pcs',
            parentMode: item.parentMode === true,
            subUnit: item.subUnit || '',
            pcsPerUnit: Number(item.pcsPerUnit) || 1,
            pcsPerSub: Number(item.pcsPerSub) || 0,
            unitQty: Number(item.unitQty) || 0,
            subQty: Number(item.subQty) || 0,
            pcsQty: Number(item.pcsQty) || 0,
            totalQty: Number(item.totalQty) || 0,
            freeUnitQty: Number(item.freeUnitQty) || 0,
            freeSubQty: Number(item.freeSubQty) || 0,
            freePcsQty: Number(item.freePcsQty) || 0,
            freeQty: Number(item.freeQty) || 0,
            itemTotal: roundTo2(getRowGross(item)),
            ...(item.costPricePcs !== undefined
                ? {
                    costPricePcs: roundTo2(item.costPricePcs),
                    costPriceUnit: roundTo2(item.costPriceUnit),
                    costPriceSub: roundTo2(item.costPriceSub),
                    itemCostTotal: roundTo2(getRowCost(item)),
                }
                : {}),
        }));

    const buildMainItemsPayload = (withDiscountAmount) =>
        orderItems.map((item) => {
            const rowGrossTotal = getRowGross(item);
            const effectiveDiscount =
                item.discountType === 'percent'
                    ? roundTo2((rowGrossTotal * (Number(item.discount) || 0)) / 100)
                    : roundTo2(Number(item.discount) || 0);

            return {
                productId: item._id,
                productName: item.productName,
                company: item.company,
                companyContact: item.companyContact || '',
                sku: item.sku,
                sellPricePcs: roundTo2(item.sellPricePcs),
                sellPriceUnit: roundTo2(item.sellPriceUnit),
                unit: item.unit || 'Pcs',
                unitQty: Number(item.unitQty) || 0,
                pcsQty: Number(item.pcsQty) || 0,
                parentMode: item.parentMode === true,
                subUnit: item.subUnit || '',
                pcsPerUnit: Number(item.pcsPerUnit) || 1,
                pcsPerSub: Number(item.pcsPerSub) || 0,
                sellPriceSub: roundTo2(item.sellPriceSub),
                subQty: Number(item.subQty) || 0,
                freeSubQty: Number(item.freeSubQty) || 0,
                totalPcs: Number(item.totalQty) || 0,
                freeUnitQty: Number(item.freeUnitQty) || 0,
                freePcsQty: Number(item.freePcsQty) || 0,
                freeQty: Number(item.freeQty) || 0,
                discount: roundTo2(item.discount),
                discountType: item.discountType || 'amount',
                ...(withDiscountAmount ? { discountAmount: effectiveDiscount } : {}),
                itemTotal: roundTo2(rowGrossTotal - effectiveDiscount),
            };
        });

    // Main / Free stock er ekta kom hole onno pool theke nite user er confirm chaibe
    const askBorrowConfirm = async (borrows = []) => {
        const blocks = borrows
            .map((b) => {
                const toMain = b.direction === 'free_to_main';
                const to = toMain ? 'Main' : 'Free';
                const from = toMain ? 'Free' : 'Main';
                return `
                <div style="text-align:left;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:12px 14px;margin-top:10px;font-size:13px;line-height:1.7">
                    <div style="font-weight:800;color:#1e293b;font-size:14px">📦 ${escapeHtml(b.productName)}</div>
                    <div>${to} লাগবে: <b>${b.need}</b> &nbsp;|&nbsp; ${to} স্টকে আছে: <b style="color:#e11d48">${b.have}</b></div>
                    <div>${from} স্টকে আছে: <b style="color:#059669">${b.otherAvailable}</b> <span style="color:#94a3b8">(${from} লাগবে ${b.otherNeed})</span></div>
                    <div style="margin-top:6px;padding:6px 10px;background:#fffbeb;border:1px dashed #f59e0b;border-radius:10px;color:#b45309;font-weight:700">
                        ${to} স্টকে <b>${b.borrowQty}</b> টি কম আছে। ${from} স্টক থেকে <b>${b.borrowQty}</b> টি নিতে চান?
                    </div>
                </div>`;
            })
            .join('');

        const result = await Swal.fire({
            icon: 'question',
            title: 'স্টক নিশ্চিত করুন',
            html: `<div style="font-size:13px;color:#475569">আপনার অর্ডারের জন্য এক ধরনের স্টকে পণ্য কম আছে, কিন্তু অন্য ধরনের স্টকে অতিরিক্ত আছে।</div>${blocks}`,
            showCancelButton: true,
            confirmButtonText: '✔ Agree',
            cancelButtonText: '✖ Disagree',
            confirmButtonColor: '#059669',
            cancelButtonColor: '#f43f5e',
            reverseButtons: true,
            allowOutsideClick: false,
            allowEscapeKey: true,
        });
        return result.isConfirmed;
    };

    // --------------------------------------------------
    // OrderForm Data Update
    // --------------------------------------------------
    const handleFormDataChange = (data) => setOrderFormData(data);

    // --------------------------------------------------
    // Product Add / Remove / Change
    // --------------------------------------------------
    const handleAddProduct = (product) => {
        if (isLimitMode && !getOrderItem(product.productName, product.company)) {
            showToast('Delivery er somoy notun product add kora jabe na!', true);
            return;
        }
        const isParent = product.parentUnitUse === true;
        const pcsPerUnit = Number(product.pcsOfUnit) || 1;
        const pcsPerSub = isParent ? (Number(product.subUnitQty) || 1) : 0;

        const newItem = {
            ...product,
            uniqueId: Date.now() + Math.random(),

            productName: product.productName || '',
            company: product.company || '',
            category: product.category || null,
            sku: product.sku || null,

            buyPrice: Number(product.purchasePrice) || 0,
            sellPricePcs: Number(product.sellingPrice) || 0,
            sellPriceUnit: roundTo2((Number(product.sellingPrice) || 0) * pcsPerUnit),
            sellPriceSub: isParent ? roundTo2((Number(product.sellingPrice) || 0) * pcsPerSub) : '',

            unit: isParent ? product.parentUnit : (product.unit || 'Pcs'),
            parentMode: isParent,
            subUnit: isParent ? (product.subUnit || '') : '',
            pcsPerSub,
            subQty: '',
            freeSubQty: '',
            baseFreeSubQty: isParent ? (Number(product.freeProductSubQty) || 0) : 0,

            unitQty: '',
            pcsQty: '',
            pcsPerUnit,
            totalQty: 0,

            freeUnitQty: '',
            freePcsQty: '',
            freeQty: 0,

            baseFreeUnitQty: isParent ? 0 : (Number(product.freeProductUnitQty) || 0),
            baseFreePcsQty: Number(product.freeProductPcsQty) || 0,

            discount: 0,
            discountType: 'amount', // 'amount' | 'percent'
        };

        setOrderItems((prev) => [...prev, newItem]);
    };

    const handleRemoveItem = (uniqueId) => setOrderItems((prev) => prev.filter((item) => item.uniqueId !== uniqueId));

    const handleItemChange = (uniqueId, field, value) => {
        if (isLimitMode && QTY_FIELDS.includes(field)) {
            const cur = orderItems.find((i) => i.uniqueId === uniqueId);
            const orderItem = cur && getOrderItem(cur.productName, cur.company);
            if (cur && orderItem) {
                const n = { ...cur, [field]: value === '' ? '' : Number(value) || 0 };
                const ppu = Number(n.pcsPerUnit) || 1;
                const pps = Number(n.pcsPerSub) || 0;
                const total = (Number(n.unitQty) || 0) * ppu + (Number(n.subQty) || 0) * pps + (Number(n.pcsQty) || 0);
                const maxQty = Number(orderItem.totalPcs) || 0;
                if (total > maxQty) {
                    showToast(`Order e matro ${maxQty} pcs chilo, er beshi kora jabe na!`, true);
                    return;
                }
                if (['freeUnitQty', 'freeSubQty', 'freePcsQty'].includes(field)) {
                    const freeTotal =
                        (Number(n.freeUnitQty) || 0) * ppu + (Number(n.freeSubQty) || 0) * pps + (Number(n.freePcsQty) || 0);
                    const maxFree = Number(orderItem.freeQty) || 0;
                    if (freeTotal > maxFree) {
                        showToast(`Order e matro ${maxFree} pcs free chilo, er beshi kora jabe na!`, true);
                        return;
                    }
                }
            }
        }
        // Negative value allow করবে না
        if (value !== '' && Number(value) < 0) return;

        setOrderItems((prev) => prev.map((item) => (item.uniqueId === uniqueId ? applyItemChange(item, field, value) : item)));
    };

    // Discount Type Toggle (Amount / Percent)
    const handleToggleDiscountType = (uniqueId) => {
        setOrderItems((prev) =>
            prev.map((item) =>
                item.uniqueId !== uniqueId
                    ? item
                    : { ...item, discountType: item.discountType === 'percent' ? 'amount' : 'percent' }
            )
        );
    };

    // --------------------------------------------------
    // Others Free Product — Add / Remove / Change
    // --------------------------------------------------
    const handleAddFreeProduct = (product) => {
        if (isLimitMode && !getOrderFreeItem(product.productName, product.company)) {
            showToast('Delivery er somoy notun free product add kora jabe na!', true);
            return;
        }
        const isParent = product.parentUnitUse === true;

        const newItem = {
            uniqueId: Date.now() + Math.random(),
            _id: product._id,
            productName: product.productName || '',
            company: product.company || '',
            companyContact: product.companyContact || '',
            unit: isParent ? product.parentUnit : (product.unit || 'Pcs'),
            parentMode: isParent,
            subUnit: isParent ? (product.subUnit || '') : '',
            pcsPerSub: isParent ? (Number(product.subUnitQty) || 1) : 0,
            subQty: '',
            unitQty: '',
            pcsQty: '',
            pcsPerUnit: Number(product.pcsOfUnit) || 1,
            totalQty: 0,
        };

        setFreeProductItems((prev) => [...prev, newItem]);
        setFreeSearch((prev) => ({ ...prev, product: '' }));
    };

    const handleRemoveFreeItem = (uniqueId) => setFreeProductItems((prev) => prev.filter((item) => item.uniqueId !== uniqueId));

    const handleFreeItemChange = (uniqueId, field, value) => {
        if (isLimitMode && ['unitQty', 'subQty', 'pcsQty'].includes(field)) {
            const cur = freeProductItems.find((i) => i.uniqueId === uniqueId);
            const orig = cur && getOrderFreeItem(cur.productName, cur.company);
            if (cur && orig) {
                const n = { ...cur, [field]: value === '' ? '' : Number(value) || 0 };
                const total =
                    (Number(n.unitQty) || 0) * (Number(n.pcsPerUnit) || 1) +
                    (Number(n.subQty) || 0) * (Number(n.pcsPerSub) || 0) +
                    (Number(n.pcsQty) || 0);
                const maxQty = Number(orig.totalQty) || 0;
                if (total > maxQty) {
                    showToast(`Order e matro ${maxQty} pcs chilo, er beshi kora jabe na!`, true);
                    return;
                }
            }
        }
        if (value !== '' && Number(value) < 0) return;

        setFreeProductItems((prev) =>
            prev.map((item) => {
                if (item.uniqueId !== uniqueId) return item;
                if (['unitQty', 'subQty', 'pcsQty'].includes(field)) {
                    const next = { ...item, [field]: value === '' ? '' : Number(value) || 0 };
                    next.totalQty =
                        (Number(next.unitQty) || 0) * (Number(next.pcsPerUnit) || 1) +
                        (Number(next.subQty) || 0) * (Number(next.pcsPerSub) || 0) +
                        (Number(next.pcsQty) || 0);
                    return next;
                }
                return { ...item, [field]: value };
            })
        );
    };

    const handleSelectFreeCompany = (comp) => {
        setFreeFilter((prev) => ({ ...prev, company: comp.businessName, companyContact: comp.contactNumber || '' }));
        setFreeSearch((prev) => ({ ...prev, company: comp.businessName, product: '' }));
    };
    const handleClearFreeCompany = () => {
        setFreeFilter((prev) => ({ ...prev, company: '', companyContact: '' }));
        setFreeSearch((prev) => ({ ...prev, company: '', product: '' }));
    };
    const handleSelectFreeCategory = (cat) => {
        setFreeFilter((prev) => ({ ...prev, category: cat.name }));
        setFreeSearch((prev) => ({ ...prev, category: cat.name, product: '' }));
    };
    const handleClearFreeCategory = () => {
        setFreeFilter((prev) => ({ ...prev, category: '' }));
        setFreeSearch((prev) => ({ ...prev, category: '', product: '' }));
    };

    // --------------------------------------------------
    // Damage Product — Add / Remove / Change
    // --------------------------------------------------
    const handleAddDamageProduct = (product) => {
        setDamageItems((prev) => [...prev, buildReturnItem(product)]);
        setDamageSearch((prev) => ({ ...prev, product: '' }));
    };
    const handleRemoveDamageItem = (uniqueId) => setDamageItems((prev) => prev.filter((item) => item.uniqueId !== uniqueId));
    const handleDamageItemChange = (uniqueId, field, value) => {
        if (value !== '' && Number(value) < 0) return;
        setDamageItems((prev) => prev.map((item) => (item.uniqueId === uniqueId ? applyItemChange(item, field, value) : item)));
    };
    const handleSelectDamageCompany = (comp) => {
        setDamageFilter((prev) => ({ ...prev, company: comp.businessName, companyContact: comp.contactNumber || '' }));
        setDamageSearch((prev) => ({ ...prev, company: comp.businessName, product: '' }));
    };
    const handleClearDamageCompany = () => {
        setDamageFilter((prev) => ({ ...prev, company: '', companyContact: '' }));
        setDamageSearch((prev) => ({ ...prev, company: '', product: '' }));
    };
    const handleSelectDamageCategory = (cat) => {
        setDamageFilter((prev) => ({ ...prev, category: cat.name }));
        setDamageSearch((prev) => ({ ...prev, category: cat.name, product: '' }));
    };
    const handleClearDamageCategory = () => {
        setDamageFilter((prev) => ({ ...prev, category: '' }));
        setDamageSearch((prev) => ({ ...prev, category: '', product: '' }));
    };

    // --------------------------------------------------
    // Return Product — Add / Remove / Change
    // --------------------------------------------------
    const handleAddReturnProduct = (product) => {
        if (!hasStockInvoice(product)) {
            showToast('এই product stock এ নেই!', true);
            return;
        }
        setReturnItems((prev) => [...prev, buildReturnItem(product)]);
        setReturnSearch((prev) => ({ ...prev, product: '' }));
    };
    const handleRemoveReturnItem = (uniqueId) => setReturnItems((prev) => prev.filter((item) => item.uniqueId !== uniqueId));
    const handleReturnItemChange = (uniqueId, field, value) => {
        if (value !== '' && Number(value) < 0) return;
        setReturnItems((prev) => prev.map((item) => (item.uniqueId === uniqueId ? applyItemChange(item, field, value) : item)));
    };
    const handleSelectReturnCompany = (comp) => {
        setReturnFilter((prev) => ({ ...prev, company: comp.businessName, companyContact: comp.contactNumber || '' }));
        setReturnSearch((prev) => ({ ...prev, company: comp.businessName, product: '' }));
    };
    const handleClearReturnCompany = () => {
        setReturnFilter((prev) => ({ ...prev, company: '', companyContact: '' }));
        setReturnSearch((prev) => ({ ...prev, company: '', product: '' }));
    };
    const handleSelectReturnCategory = (cat) => {
        setReturnFilter((prev) => ({ ...prev, category: cat.name }));
        setReturnSearch((prev) => ({ ...prev, category: cat.name, product: '' }));
    };
    const handleClearReturnCategory = () => {
        setReturnFilter((prev) => ({ ...prev, category: '' }));
        setReturnSearch((prev) => ({ ...prev, category: '', product: '' }));
    };

    // --------------------------------------------------
    // Filtered lists
    // --------------------------------------------------
    // OrderForm এ পাঠানো key: id, না থাকলে "নাম|company"
    const productKey = (item) => (item._id ? String(item._id) : `${item.productName}|${item.company || ''}`);
    const addedProductIds = [...orderItems, ...freeProductItems].map(productKey);

    // Main table এ minimum 1 pcs product না থাকলে Damage / Return disabled থাকবে
    const hasMainProduct = orderItems.some((item) => (Number(item.totalQty) || 0) >= 1);
    const disabledTip = 'Main table e minimum 1 pcs product add korle then enable hobe';

    const filterCompanies = (searchText) =>
        freeCompanies
            .filter((comp) => isCompAllowed(comp.businessName, comp.contactNumber))
            .filter((comp) => matchesSearch(searchText, [comp.businessName, comp.contactNumber, comp.email, comp.address]));

    const filterCategories = (searchText) =>
        freeCategories.filter((cat) => cat.isActive === true).filter((cat) => matchesSearch(searchText, [cat.name]));

    const filterProducts = (filter, searchState, alreadyAdded) =>
        freeProducts.filter((prod) => {
            if (!prod.productName) return false;
            if (prod.isActive !== true) return false;
            if (!isCompAllowed(prod.company, prod.companyContact)) return false;
            if (filter.company && prod.company !== filter.company) return false;
            if (filter.companyContact && prod.companyContact && String(prod.companyContact).trim() !== String(filter.companyContact).trim()) return false;
            if (filter.category && prod.category !== filter.category) return false;
            if (alreadyAdded(prod)) return false;
            return matchesSearch(searchState.product, [prod.productName, prod.sku]);
        });

    const filteredFreeCompanies = filterCompanies(freeSearch.company);
    const filteredFreeCategories = filterCategories(freeSearch.category);
    const filteredFreeProducts = filterProducts(
        freeFilter,
        freeSearch,
        (prod) => [...orderItems, ...freeProductItems].some((item) => isSameProduct(item, prod))
    );

    const filteredDamageCompanies = filterCompanies(damageSearch.company);
    const filteredDamageCategories = filterCategories(damageSearch.category);
    const filteredDamageProducts = filterProducts(damageFilter, damageSearch, (prod) =>
        damageItems.some((item) => isSameProduct(item, prod))
    );

    // Return: main/free list এ থাকলেও বাদ যাবে না, শুধু return list এ ডুপ্লিকেট আটকাবে
    const filteredReturnCompanies = filterCompanies(returnSearch.company);
    const filteredReturnCategories = filterCategories(returnSearch.category);
    const filteredReturnProducts = filterProducts(returnFilter, returnSearch, (prod) =>
        returnItems.some((item) => isSameProduct(item, prod))
    );

    // Damage & Return Total Value
    const damageTotalValue = roundTo2(damageItems.reduce((total, item) => total + getRowGross(item), 0));
    const returnTotalValue = roundTo2(returnItems.reduce((total, item) => total + getRowGross(item), 0));
    const returnCostValue = roundTo2(returnItems.reduce((total, item) => total + getRowCost(item), 0));
    const damageCostValue = roundTo2(damageItems.reduce((total, item) => total + getRowCost(item), 0));

    // --------------------------------------------------
    // Payment Account helpers
    // --------------------------------------------------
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
            const key = getAccountKey(inv);
            if (!uniqueAccountsMap.has(key)) uniqueAccountsMap.set(key, inv);
        });
    const uniqueAccounts = Array.from(uniqueAccountsMap.values());

    const selectedAccountInfo = uniqueAccounts.find((inv) => getAccountKey(inv) === selectedAccountKey);

    // Delivery e payment amount 0 dile Method + Account auto Cash hoye jabe
    useEffect(() => {
        if (!showPayment || isDeliveredEdit) return;
        if (paymentAmount === '' || paymentAmount === null || Number(paymentAmount) !== 0) return;
        const cashType = accountTypes.find((t) => t !== 'Bank' && t !== 'Mobile Banking');
        if (!cashType) return;
        if (paymentAccountType !== cashType) setPaymentAccountType(cashType);
        if (selectedAccountKey !== 'cash') setSelectedAccountKey('cash');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paymentAmount, investments, showPayment]);

    // Payment Method অনুযায়ী Account Info সাজানো
    const buildAccountInfo = () => {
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

    // --------------------------------------------------
    // TOTAL CALCULATIONS
    // --------------------------------------------------
    const subTotal = roundTo2(orderItems.reduce((total, item) => total + getRowGross(item), 0));

    const productWiseDiscount = roundTo2(
        orderItems.reduce((total, item) => {
            const rowGrossTotal = getRowGross(item);
            const effectiveDiscount =
                item.discountType === 'percent'
                    ? (rowGrossTotal * (Number(item.discount) || 0)) / 100
                    : Number(item.discount) || 0;
            return total + effectiveDiscount;
        }, 0)
    );

    const productWiseDiscountPercent = subTotal > 0 ? roundTo2((productWiseDiscount / subTotal) * 100) : 0;

    const afterProductDiscount = subTotal - productWiseDiscount;
    const overallDiscountValue = roundTo2(
        overallDiscountType === 'percent'
            ? (afterProductDiscount * (Number(overallDiscountAmount) || 0)) / 100
            : Number(overallDiscountAmount) || 0
    );

    const overallDiscountPercent =
        overallDiscountType === 'amount'
            ? (afterProductDiscount > 0
                ? roundTo2(((Number(overallDiscountAmount) || 0) / afterProductDiscount) * 100)
                : 0)
            : 0;

    const adjustmentValue = Number(adjustmentAmount) || 0;

    let payableAmount = afterProductDiscount - overallDiscountValue;
    payableAmount += adjustmentType === '+' ? adjustmentValue : -adjustmentValue;

    // Damage / Return টগল অন থাকলে, ওই amount Payable থেকে বিয়োগ হবে
    if (addDamageToAdjustment) payableAmount -= damageTotalValue;
    if (addReturnToAdjustment) payableAmount -= returnTotalValue;

    // Previous Due / Pay (checkbox tik thakle)
    const prevApplied = usePrevBalance && prevBalance.amount > 0;
    if (prevApplied) {
        if (prevBalance.type === 'Due') payableAmount += prevBalance.amount;
        else if (prevBalance.type === 'Get') payableAmount -= prevBalance.amount;
    }

    // Payable negative hole negative-i thakbe (customer ke ami dibo)
    payableAmount = roundTo2(payableAmount);

    // Payment Amount লাইভ Payable Amount এর সাথে sync (ইউজার হাতে edit না করা পর্যন্ত)
    useEffect(() => {
        if (showPayment && !isDeliveredEdit && !paymentAmountTouched) {
            setPaymentAmount(payableAmount < 0 ? 0 : payableAmount);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [payableAmount, showPayment, paymentAmountTouched]);

    // --------------------------------------------------
    // Credit Limit / Balance checks
    // --------------------------------------------------
    // customer er Get (baki) amount creditLimit er beshi hole order hobe na
    const checkCreditLimit = async () => {
        try {
            const res = await fetch(`${API}/customer`);
            const list = await res.json();
            if (!res.ok || !Array.isArray(list)) throw new Error('load failed');
            const cust = (Array.isArray(list) ? list : []).find((c) => String(c._id) === String(orderFormData.customerId));
            const limitRaw = cust?.creditLimit;
            if (limitRaw === undefined || limitRaw === null || String(limitRaw).trim() === '') return true;
            const limit = Number(limitRaw);
            if (isNaN(limit)) return true;

            const prevSigned =
                prevBalance.type === 'Due' ? prevBalance.amount : prevBalance.type === 'Get' ? -prevBalance.amount : 0;
            const base = prevApplied ? 0 : prevSigned;
            const paid = Number(paymentAmount) || 0;
            const thisOrderDue = payableAmount >= 0 ? payableAmount - paid : payableAmount + paid;
            const totalGet = roundTo2(base + thisOrderDue);

            if (totalGet > limit) {
                showToast(
                    `Credit limit cross hoye jabe! Limit: ৳${limit}, Total Get hobe: ৳${totalGet}. Aro beshi amount pay nin.`,
                    true
                );
                mark('#ord-pay-amount');
                return false;
            }
            return true;
        } catch (error) {
            console.error('Error checking credit limit:', error);
            showToast('Credit limit check করা যায়নি, আবার চেষ্টা করুন!', true);
            return false;
        }
    };

    // Payable negative hole (ami customer ke dibo) account e tk ache kina check
    const checkPayBalance = async () => {
        const paid = roundTo2(paymentAmount);
        if (!(payableAmount < 0) || !(paid > 0) || !selectedAccountInfo) return true;
        const available = await fetchAccountBalance(buildAccountInfo(), null, editingOrder?._id || null);
        if (paid > available) {
            showToast(`Insufficient balance in the selected account! Available: ৳${available.toFixed(2)}`, true);
            mark('#ord-pay-amount');
            return false;
        }
        return true;
    };

    // Payment field gulo thik ache kina
    const validatePayment = () => {
        if (!prevReady) {
            showToast('Customer balance এখনো load হয়নি!', true);
            return false;
        }
        if (paymentAmount === '' || paymentAmount === null) {
            showToast('Payment amount is required!', true);
            mark('#ord-pay-amount');
            return false;
        }
        if (!paymentAccountType) {
            showToast('Please select a payment method!', true);
            mark('#ord-pay-method', 'select');
            return false;
        }
        if (!selectedAccountInfo) {
            showToast('Please select an account!', true);
            mark('#ord-pay-account', 'select');
            return false;
        }
        return true;
    };

    // Order / Delivery duitar common validation
    const validateOrder = () => {
        const err = (m, target, selector) => {
            showToast(m, true);
            mark(target, selector);
            return false;
        };
        const errRow = (m, item) => err(m, `[data-row="${item.uniqueId}"]`, 'input[inputmode="numeric"]');
        if (!orderFormData.customerId) return err('Customer is required!', '#ord-customer');
        if (!directSales && !orderFormData.route) return err('Route is required!', '#ord-route');
        if (!orderFormData.date) return err('Date is required!', '#ord-date', 'input, button');
        if (!directSales && !orderFormData.deliveredById) return err('Delivered By is required!', '#ord-delivered', 'input[type="text"]');
        if (orderItems.length === 0 && freeProductItems.length === 0 && damageItems.length === 0 && returnItems.length === 0) {
            return err('Please add at least one product!', '#ord-product');
        }
        const badQty = (i) => (Number(i.totalQty) || 0) <= 0 && (Number(i.freeQty) || 0) <= 0;
        let bad = orderItems.find(badQty);
        if (bad) return errRow('Each main product must have a valid quantity (Unit/PCS/Free)!', bad);
        bad = freeProductItems.find((i) => (Number(i.totalQty) || 0) <= 0);
        if (bad) {
            setFreeProductOpen(true);
            return errRow('Each free product must have a valid quantity (greater than 0)!', bad);
        }
        bad = damageItems.find(badQty);
        if (bad) {
            setDamageProductOpen(true);
            return errRow('Each damage product must have a valid quantity (Unit/PCS/Free)!', bad);
        }
        bad = returnItems.find(badQty);
        if (bad) {
            setReturnProductOpen(true);
            return errRow('Each return product must have a valid quantity (Unit/PCS/Free)!', bad);
        }
        return true;
    };

    const adjustmentUnsetFields = () => [
        ...(addDamageToAdjustment && damageTotalValue > 0 ? [] : ['damageAdjustmentAmount']),
        ...(addReturnToAdjustment && returnTotalValue > 0 ? [] : ['returnAdjustmentAmount']),
    ];

    // --------------------------------------------------
    // Damage-only / Return-only update
    // --------------------------------------------------
    const handleDamageOnlySubmit = async () => {
        if (damageItems.length === 0) {
            showToast('At least one damage product is required!', true);
            setDamageProductOpen(true);
            mark('#damage-section', 'input[placeholder="Search product..."]');
            return;
        }
        const badDamage = damageItems.find((item) => (Number(item.totalQty) || 0) <= 0 && (Number(item.freeQty) || 0) <= 0);
        if (badDamage) {
            showToast('Each damage product must have a valid quantity (Unit/PCS/Free)!', true);
            setDamageProductOpen(true);
            mark(`[data-row="${badDamage.uniqueId}"]`, 'input[inputmode="numeric"]');
            return;
        }

        const useAdj = addDamageToAdjustment && damageTotalValue > 0;
        const body = {
            damageItems: buildAdjItemsPayload(damageItems),
            payableAmount,
            ...(useAdj ? { damageAdjustmentAmount: damageTotalValue } : {}),
            unsetFields: useAdj ? [] : ['damageAdjustmentAmount'],
        };

        try {
            const res = await fetch(`${API}/sales/${editingOrder._id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            if (!res.ok) throw new Error('Failed');
            clearOrderDrafts();
            showToast('Damage products updated successfully!');
            setTimeout(() => navigate(-1), 1200);
        } catch (error) {
            console.error('Error updating damage:', error);
            showToast('Failed to update damage. Try again.', true);
        }
    };

    const handleReturnOnlySubmit = async () => {
        const badReturn = returnItems.find((item) => (Number(item.totalQty) || 0) <= 0 && (Number(item.freeQty) || 0) <= 0);
        if (badReturn) {
            showToast('Each return product must have a valid quantity (Unit/PCS/Free)!', true);
            setReturnProductOpen(true);
            mark(`[data-row="${badReturn.uniqueId}"]`, 'input[inputmode="numeric"]');
            return;
        }

        const useAdj = addReturnToAdjustment && returnTotalValue > 0;
        const body = {
            returnItems: buildAdjItemsPayload(returnItems),
            payableAmount,
            ...(useAdj ? { returnAdjustmentAmount: returnTotalValue } : {}),
            unsetFields: useAdj ? [] : ['returnAdjustmentAmount'],
        };

        try {
            const res = await fetch(`${API}/sales/${editingOrder._id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            if (!res.ok) throw new Error('Failed');
            clearOrderDrafts();
            showToast('Bulk return updated successfully!');
            setTimeout(() => navigate(-1), 1200);
        } catch (error) {
            console.error('Error updating bulk return:', error);
            showToast('Failed to update bulk return. Try again.', true);
        }
    };

    // --------------------------------------------------
    // Submit (Create / Update Order)
    // --------------------------------------------------
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitLock.current) return;
        submitLock.current = true;
        try {
            await handleSubmitInner();
        } finally {
            setTimeout(() => {
                submitLock.current = false;
            }, 1500);
        }
    };

    const handleSubmitInner = async () => {
        if (!checkPerm()) return;
        if (isDamageOnly) return handleDamageOnlySubmit();
        if (isReturnOnly) return handleReturnOnlySubmit();

        // Direct Sales হলে সরাসরি delivery সহ save হবে
        if (directSales && !isEditMode) return handleDeliverySubmit();

        if (!validateOrder()) return;

        let deliveredPaymentData = {};
        if (isDeliveredEdit) {
            if (!validatePayment()) return;
            if (!(await checkCreditLimit())) return;
            if (!(await checkPayBalance())) return;

            deliveredPaymentData = {
                deliveryDate: deliveryDateValue,
                paidAmount: roundTo2(paymentAmount),
                paymentMethod: paymentAccountType,
                paymentAccount: buildAccountInfo(),
                paymentNote,
            };
        }

        const orderData = {
            orderNo: isEditMode ? editingOrder.orderNo : generateOrderNo(),

            customerId: orderFormData.customerId,
            customer: orderFormData.customer,
            phone: orderFormData.customerContact,
            address: orderFormData.customerAddress,
            route: orderFormData.route,
            shippingAddress: orderFormData.shippingAddress || orderFormData.customerAddress,
            orderDate: orderFormData.date,

            srId: orderFormData.srId,
            sr: orderFormData.sr,
            deliveredById: orderFormData.deliveredById,
            deliveredBy: orderFormData.deliveredBy,

            items: buildMainItemsPayload(true),

            subTotal,
            productWiseDiscount,
            productWiseDiscountPercent,

            overallDiscount: roundTo2(overallDiscountAmount),
            overallDiscountType,
            overallDiscountValue,

            adjustment: {
                text: adjustmentText,
                amount: roundTo2(adjustmentValue),
                type: adjustmentType,
            },

            ...(addDamageToAdjustment && damageTotalValue > 0 ? { damageAdjustmentAmount: damageTotalValue } : {}),
            ...(addReturnToAdjustment && returnTotalValue > 0 ? { returnAdjustmentAmount: returnTotalValue } : {}),

            payableAmount,
            orderNote,

            ...(directSales ? { directSales: true } : {}),
            ...deliveredPaymentData,

            ...(isEditMode ? { unsetFields: ['addDamageToAdjustment', 'addReturnToAdjustment', ...adjustmentUnsetFields()] } : {}),

            freeItems: buildFreeItemsPayload(),
            damageItems: buildAdjItemsPayload(damageItems),
            returnItems: buildAdjItemsPayload(returnItems),
        };

        if (prevApplied) {
            orderData.previousBalanceAmount = prevBalance.amount;
            orderData.previousBalanceType = prevBalance.type;
        } else if (isEditMode) {
            orderData.unsetFields = [...(orderData.unsetFields || []), 'previousBalanceAmount', 'previousBalanceType'];
        }

        // Sales database এ save করা (Edit হলে Update, নাহলে নতুন Create)
        const sendOrder = async (confirmed = false) => {
            const res = await fetch(isEditMode ? `${API}/sales/${editingOrder._id}` : `${API}/sales`, {
                method: isEditMode ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(confirmed ? { ...orderData, stockBorrowConfirmed: true } : orderData),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                if (res.status === 409 && errData?.needsConfirm) {
                    const agreed = await askBorrowConfirm(errData.borrows);
                    if (!agreed) return 'cancelled';
                    return sendOrder(true);
                }
                if (errData?.shortages?.length) {
                    const msg = errData.shortages
                        .map((s) => `${s.productName} (Need: ${s.need}, Stock: ${s.available})`)
                        .join(', ');
                    showToast(`স্টকে পণ্য নেই! ${msg}`, true);
                    return 'cancelled';
                }
                if (errData?.message) {
                    showToast(errData.message, true);
                    return 'cancelled';
                }
                throw new Error('Failed to save order');
            }

            await res.json();
            return 'ok';
        };

        try {
            const outcome = await sendOrder(false);
            if (outcome !== 'ok') return;
        } catch (error) {
            console.error('Error saving order:', error);
            showToast(isEditMode ? 'Failed to update order. Try again.' : 'Failed to save order. Try again.', true);
            return;
        }

        if (isEditMode) {
            showToast('Order updated successfully!');
            setTimeout(() => navigate('/wholesale'), 1500);
            clearOrderDrafts();
            return;
        }

        showToast(`Order created successfully! Order No: ${orderData.orderNo}`);
        setTimeout(() => navigate('/wholesale'), 1500);

        clearOrderDrafts();
        // টেবিল ও ফর্ম রিসেট
        setOrderItems([]);
        setOverallDiscountAmount(0);
        setOverallDiscountType('amount');
        setAdjustmentText('');
        setAdjustmentAmount(0);
        setAdjustmentType('+');
        setOrderNote('');
        setFreeProductItems([]);
        setFreeProductOpen(false);
        setFormResetKey((prev) => prev + 1);
    };

    // --------------------------------------------------
    // Delivery Submit
    // --------------------------------------------------
    const handleDeliverySubmit = async () => {
        if (!checkPerm()) return;
        if (deliveryLock.current) return;
        deliveryLock.current = true;
        try {
            await handleDeliverySubmitInner();
        } finally {
            setTimeout(() => {
                deliveryLock.current = false;
            }, 1500);
        }
    };

    const handleDeliverySubmitInner = async () => {
        if (!validateOrder()) return;
        if (!validatePayment()) return;
        if (!(await checkCreditLimit())) return;
        if (!(await checkPayBalance())) return;

        const accountInfo = buildAccountInfo();

        const deliveryData = {
            customerId: orderFormData.customerId,
            customer: orderFormData.customer,
            phone: orderFormData.customerContact,
            address: orderFormData.customerAddress,
            orderDate: orderFormData.date,

            ...(directSales
                ? { directSales: true, shippingAddress: orderFormData.shippingAddress || orderFormData.customerAddress }
                : {
                    route: orderFormData.route,
                    shippingAddress: orderFormData.shippingAddress || orderFormData.customerAddress,
                    srId: orderFormData.srId,
                    sr: orderFormData.sr,
                    deliveredById: orderFormData.deliveredById,
                    deliveredBy: orderFormData.deliveredBy,
                }),

            items: buildMainItemsPayload(true),

            subTotal,
            productWiseDiscount,
            productWiseDiscountPercent,

            overallDiscount: roundTo2(overallDiscountAmount),
            overallDiscountType,

            adjustment: {
                text: adjustmentText,
                amount: roundTo2(adjustmentValue),
                type: adjustmentType,
            },

            ...(addDamageToAdjustment && damageTotalValue > 0 ? { damageAdjustmentAmount: damageTotalValue } : {}),
            ...(addReturnToAdjustment && returnTotalValue > 0 ? { returnAdjustmentAmount: returnTotalValue } : {}),

            payableAmount,
            orderNote,

            unsetFields: ['addDamageToAdjustment', 'addReturnToAdjustment', ...adjustmentUnsetFields()],

            paidAmount: roundTo2(paymentAmount),
            deliveryDate: deliveryDateValue,
            overallDiscountValue,
            status: 'Delivered',
            paymentMethod: paymentAccountType,
            paymentAccount: accountInfo,
            paymentNote,

            freeItems: buildFreeItemsPayload(),
            damageItems: buildAdjItemsPayload(damageItems),
            returnItems: buildAdjItemsPayload(returnItems),
        };

        if (prevApplied) {
            deliveryData.previousBalanceAmount = prevBalance.amount;
            deliveryData.previousBalanceType = prevBalance.type;
        } else {
            deliveryData.unsetFields = [...(deliveryData.unsetFields || []), 'previousBalanceAmount', 'previousBalanceType'];
        }

        const newOrderNo = generateOrderNo();

        const sendDelivery = async (confirmed = false) => {
            const { unsetFields: _unsetFields, ...deliveryCreateData } = deliveryData;
            const extra = confirmed ? { stockBorrowConfirmed: true } : {};
            const res = await fetch(!editingOrder ? `${API}/sales` : `${API}/sales/${editingOrder._id}`, {
                method: !editingOrder ? 'POST' : 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(
                    !editingOrder
                        ? { ...deliveryCreateData, orderNo: newOrderNo, ...extra }
                        : { ...deliveryData, orderNo: editingOrder.orderNo, ...extra }
                ),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));

                if (res.status === 409 && errData?.needsConfirm) {
                    const agreed = await askBorrowConfirm(errData.borrows);
                    if (!agreed) return 'cancelled';
                    return sendDelivery(true);
                }

                if (errData?.shortages?.length) {
                    const msg = errData.shortages
                        .map((s) => `${s.productName} (Need: ${s.need}, Stock: ${s.available})`)
                        .join(', ');
                    showToast(`Stock a product nai! ${msg}`, true);
                    return 'cancelled';
                }
                showToast(errData?.error || errData?.message || `Server error (${res.status})`, true);
                return 'cancelled';
            }

            await res.json();
            return 'ok';
        };

        try {
            const outcome = await sendDelivery(false);
            if (outcome !== 'ok') return;

            clearOrderDrafts();
            showToast('Order delivered successfully!');
            setTimeout(() => {
                navigate('/wholesale', { replace: true, state: null });
            }, 1000);
        } catch (error) {
            console.error('Error delivering order:', error);
            showToast('Failed to deliver order. Try again.', true);
        }
    };

    // --------------------------------------------------
    // Section components e pass korar jonno shob ekta object e
    // --------------------------------------------------
    const c = {
        // common
        roundTo2, isLimitMode, getOrderItem, orderFormData,
        getUnitTotal, getPcsTotal, getSubTotal, getRowGross,
        getUnitCost, getSubCost, getPcsCost, getRowCost,
        // main table
        orderItems, handleItemChange, handleToggleDiscountType, handleRemoveItem, getStock,
        // summary
        subTotal, productWiseDiscount, productWiseDiscountPercent,
        overallDiscountAmount, setOverallDiscountAmount, overallDiscountType, setOverallDiscountType,
        overallDiscountValue, overallDiscountPercent,
        adjustmentText, setAdjustmentText, adjustmentAmount, setAdjustmentAmount, adjustmentType, setAdjustmentType,
        addDamageToAdjustment, setAddDamageToAdjustment, damageTotalValue,
        addReturnToAdjustment, setAddReturnToAdjustment, returnTotalValue, returnCostValue, damageCostValue,
        prevBalance, usePrevBalance, setUsePrevBalance, payableAmount,
        // free product
        freeProductOpen, setFreeProductOpen, freeProductItems, freeSearch, setFreeSearch,
        handleClearFreeCompany, handleSelectFreeCompany, filteredFreeCompanies,
        handleClearFreeCategory, handleSelectFreeCategory, filteredFreeCategories, filteredFreeProducts,
        handleAddFreeProduct, handleFreeItemChange, handleRemoveFreeItem,
        // return
        returnProductOpen, setReturnProductOpen, hasMainProduct, disabledTip, returnItems,
        returnSearch, setReturnSearch,
        handleClearReturnCompany, handleSelectReturnCompany, filteredReturnCompanies,
        handleClearReturnCategory, handleSelectReturnCategory, filteredReturnCategories, filteredReturnProducts,
        handleAddReturnProduct, handleReturnItemChange, handleRemoveReturnItem, hasStockInvoice,
        // damage
        damageProductOpen, setDamageProductOpen, damageItems, damageSearch, setDamageSearch,
        handleClearDamageCompany, handleSelectDamageCompany, filteredDamageCompanies,
        handleClearDamageCategory, handleSelectDamageCategory, filteredDamageCategories, filteredDamageProducts,
        handleAddDamageProduct, handleDamageItemChange, handleRemoveDamageItem,
        // order note
        orderNote, setOrderNote,
        // payment
        showPayment, paymentSectionRef, deliveryDateValue, handleDeliveryDateChange,
        paymentAmount, setPaymentAmount, setPaymentAmountTouched,
        paymentAccountType, setPaymentAccountType, selectedAccountKey, setSelectedAccountKey,
        savePaymentMethod, setSavePaymentMethod, handleSavePaymentToggle, persistPaymentMethod,
        accountTypes, uniqueAccounts, getAccountKey, paymentNote, setPaymentNote,
    };

    return (
        <div className="max-w-[1400px] mx-auto p-2 sm:p-3 md:p-4">
            <OrderAddStyle />

            {/* Toast Notification */}
            {toast.show && (
                <div
                    className={`fixed top-4 right-4 left-4 sm:left-auto sm:top-6 sm:right-6 z-[200] px-4 sm:px-5 py-3 rounded-2xl shadow-lg text-xs sm:text-sm font-semibold text-white flex items-center gap-2 ${toast.isError ? 'bg-rose-600' : 'bg-emerald-600'}`}
                >
                    {toast.isError ? (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 shrink-0">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 shrink-0">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    )}
                    <span className="break-words">{toast.message}</span>
                </div>
            )}

            {/* Order Form (Customer, Route, Delivered By, Product Select...) */}
            <Lock on={isLocked}>
                <OrderForm
                    key={formResetKey}
                    onAddProduct={handleAddProduct}
                    addedProductIds={addedProductIds}
                    onFormDataChange={handleFormDataChange}
                    initialData={editingOrder}
                    draftKey={draftPrefix}
                    directSales={directSales}
                    onDirectSalesChange={handleDirectSalesChange}
                />
            </Lock>

            <div className="w-full mt-3 relative z-0">
                <div className="bg-white rounded-xl border border-slate-200 p-2 sm:p-3 md:p-4">
                    <form onSubmit={handleSubmit}>
                        <Lock on={isLocked}>
                            <MainTableSection c={c} />
                            <SummarySection c={c} />
                            <FreeProductSection c={c} />
                        </Lock>

                        {/* Return (returnOnly mode e-o enabled thakbe) */}
                        <Lock on={isDamageOnly}>
                            <ReturnSection c={c} />
                        </Lock>

                        {/* Damage (damageOnly mode e-o enabled thakbe) */}
                        <Lock on={isReturnOnly}>
                            <DamageSection c={c} />
                        </Lock>

                        <Lock on={isLocked}>
                            <OrderNoteSection c={c} />
                            <PaymentSection c={c} />
                        </Lock>

                        {/* SUBMIT / DELIVERY BUTTON */}
                        <div className="mt-4 flex justify-end">
                            {isDamageOnly ? (
                                <button
                                    type="submit"
                                    className="w-full sm:w-auto px-8 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-[13px] font-semibold text-white transition cursor-pointer"
                                >
                                    Update Damage
                                </button>
                            ) : isDeliveryMode || (directSales && !isEditMode) ? (
                                <button
                                    type="button"
                                    onClick={handleDeliverySubmit}
                                    className="w-full sm:w-auto px-8 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[13px] font-semibold text-white shadow-sm transition cursor-pointer"
                                >
                                    {directSales ? 'Direct Delivery' : 'Delivery'}
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    className="w-full sm:w-auto px-8 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-[13px] font-semibold text-white transition cursor-pointer"
                                >
                                    {isReturnOnly ? 'Update Bulk Return' : isEditMode ? 'Update Order' : 'Create Order'}
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

const OrderAddPage = () => {
    const location = useLocation();
    return <OrderAdd key={location.key} />;
};

export default OrderAddPage;