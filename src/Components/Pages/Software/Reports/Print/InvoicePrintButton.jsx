import React, { useEffect, useRef, useState } from 'react';
import { FaPrint, FaSpinner } from 'react-icons/fa';
import { printInvoices } from './PrintButton';
import toast from 'react-hot-toast';
// SalesDetails er path apnar folder onujayi thik kore nin
import SalesDetails from '../../Sales/SalesDetails';

export { SalesDetails };

const n = (v) => Number(v) || 0;
const has = (v) => v !== undefined && v !== null && v !== '';
const uniq = (list) => [...new Set(list.filter(Boolean))];

const grossOf = (it) =>
    n(it.unitQty) * n(it.sellPriceUnit) + n(it.subQty) * n(it.sellPriceSub) + n(it.pcsQty) * n(it.sellPricePcs);
const costOf = (it) =>
    n(it.unitQty) * n(it.costPriceUnit) + n(it.subQty) * n(it.costPriceSub) + n(it.pcsQty) * n(it.costPricePcs);
const discOf = (it) =>
    n(it.discountAmount ?? (it.discountType === 'percent' ? (grossOf(it) * n(it.discount)) / 100 : it.discount));

const QTY = ['unitQty', 'subQty', 'pcsQty', 'totalQty', 'totalPcs', 'freeUnitQty', 'freeSubQty', 'freePcsQty', 'freeQty'];
const PRICES = [
    ['sellPriceUnit', 'unitQty'], ['sellPriceSub', 'subQty'], ['sellPricePcs', 'pcsQty'],
    ['costPriceUnit', 'unitQty'], ['costPriceSub', 'subQty'], ['costPricePcs', 'pcsQty'],
];

// ekoi product er shob row ek kora
const mergeRows = (lists) => {
    const map = new Map();
    lists.flatMap((l) => l || []).forEach((it) => {
        const key = String(it.productId || it.productName);
        if (!map.has(key)) map.set(key, { first: it, qty: {}, amt: {}, disc: 0, total: 0, cost: 0, hasCost: false });
        const g = map.get(key);
        QTY.forEach((f) => { g.qty[f] = n(g.qty[f]) + n(it[f]); });
        PRICES.forEach(([p, q]) => { g.amt[p] = n(g.amt[p]) + n(it[p]) * n(it[q]); });
        g.disc += discOf(it);
        g.total += n(it.itemTotal ?? it.subtotal ?? grossOf(it) - discOf(it));
        g.cost += n(it.itemCostTotal ?? costOf(it));
        if ([it.itemCostTotal, it.costPriceUnit, it.costPriceSub, it.costPricePcs].some(has)) g.hasCost = true;
    });
    return Array.from(map.values()).map((g) => {
        const row = {
            ...g.first,
            ...g.qty,
            discount: g.disc,
            discountAmount: g.disc,
            discountType: 'amount',
            itemTotal: g.total,
        };
        PRICES.forEach(([p, q]) => {
            if (g.qty[q] > 0) row[p] = g.amt[p] / g.qty[q];
        });
        if (g.hasCost) row.itemCostTotal = g.cost;
        return row;
    });
};

const sumTotals = (list) => {
    const sum = (fn) => list.reduce((s, o) => s + fn(o), 0);
    const subOf = (o) => n(o.subTotal ?? o.grandTotal);
    const pwdOf = (o) => (has(o.productWiseDiscount) ? n(o.productWiseDiscount) : (o.items || []).reduce((s, it) => s + discOf(it), 0));
    const overallOf = (o) =>
        has(o.overallDiscountValue)
            ? n(o.overallDiscountValue)
            : o.overallDiscountType === 'percent'
                ? ((subOf(o) - pwdOf(o)) * n(o.overallDiscount)) / 100
                : n(o.overallDiscount);
    const adj = sum((o) => (o.adjustment?.type === '-' ? -1 : 1) * n(o.adjustment?.amount));
    const texts = uniq(list.map((o) => o.adjustment?.text));
    const subTotal = sum(subOf);
    const pwd = sum(pwdOf);
    const overall = sum(overallOf);
    return {
        items: mergeRows(list.map((o) => o.items)),
        freeItems: mergeRows(list.map((o) => o.freeItems)),
        subTotal,
        productWiseDiscount: pwd,
        productWiseDiscountPercent: subTotal > 0 ? (pwd / subTotal) * 100 : 0,
        overallDiscount: overall,
        overallDiscountValue: overall,
        overallDiscountType: 'amount',
        adjustment: { text: texts.length === 1 ? texts[0] : 'Adjustment', amount: Math.abs(adj), type: adj < 0 ? '-' : '+' },
        payableAmount: Math.round(sum((o) => n(o.payableAmount ?? o.grandTotal)) * 100) / 100,
    };
};

export const mergeOrders = (orders) => {
    const sum = (fn) => orders.reduce((s, o) => s + fn(o), 0);
    const prev = sum((o) => (o.previousBalanceType === 'Due' ? 1 : o.previousBalanceType === 'Get' ? -1 : 0) * n(o.previousBalanceAmount));
    const statuses = uniq(orders.map((o) => o.receiveStatus));
    const first = orders[0];
    return {
        ...sumTotals(orders),
        _id: `sum-${orders.map((o) => o._id).join('-')}`,
        isMerged: true,
        sourceOrders: orders,
        customer: first.customer,
        phone: first.phone,
        address: first.address,
        shippingAddress: first.shippingAddress,
        orderDate: uniq(orders.map((o) => o.orderDate)).join(', '),
        route: uniq(orders.filter((o) => !o.directSales).map((o) => o.route)).join(', '),
        status: orders.every((o) => o.status === 'Delivered') ? 'Delivered' : '',
        receiveStatus: statuses.length === 1 ? statuses[0] : '',
        damageItems: mergeRows(orders.map((o) => o.damageItems)),
        returnItems: mergeRows(orders.map((o) => o.returnItems)),
        returnHistory: orders.flatMap((o) => o.returnHistory || []),
        damageAdjustmentAmount: sum((o) => n(o.damageAdjustmentAmount)),
        returnAdjustmentAmount: sum((o) => n(o.returnAdjustmentAmount)),
        paidAmount: sum((o) => n(o.paidAmount)),
        previousBalanceAmount: Math.abs(prev),
        previousBalanceType: prev > 0 ? 'Due' : prev < 0 ? 'Get' : '',
        orderNote: uniq(orders.map((o) => o.orderNote)).join(', '),
        paymentNote: uniq(orders.map((o) => o.paymentNote)).join(', '),
        orderSnapshot: orders.some((o) => o.orderSnapshot)
            ? sumTotals(orders.map((o) => o.orderSnapshot || o))
            : undefined,
    };
};

// Print cholar somoy ekoi data bar bar fetch na kore ekbar e ane
export const cacheFetch = () => {
    const original = window.fetch;
    const cache = new Map();
    window.fetch = (url, options) => {
        if (typeof url !== 'string' || url.includes('/data-version') || (options?.method && options.method !== 'GET')) return original(url, options);
        if (!cache.has(url)) {
            const req = original(url, options).then(async (res) => {
                const data = await res.json();
                return { ok: res.ok, status: res.status, json: async () => data };
            });
            req.catch(() => cache.delete(url)); // ব্যর্থ request জমা থাকবে না
            cache.set(url, req);
        }
        return cache.get(url);
    };
    return () => {
        window.fetch = original;
    };
};

const InvoicePrintButton = ({ getInvoices, disabled }) => {
    const [withPrevDue, setWithPrevDue] = useState(true);
    const [job, setJob] = useState(null);
    const invoiceList = useRef([]);
    const restoreFetch = useRef(null);

    const start = () => {
        if (job) return;
        const orders = getInvoices();
        if (!orders.length) return;
        invoiceList.current = new Array(orders.length);
        restoreFetch.current = cacheFetch();
        setJob({ orders, done: 0 });
    };

    const handleData = (index, data) => {
        if (invoiceList.current[index] !== undefined) return;
        invoiceList.current[index] = data;
        setJob((j) => j && { ...j, done: j.done + 1 });
    };

    useEffect(() => {
        if (!job || job.done < job.orders.length) return;
        restoreFetch.current?.();
        printInvoices('salesInvoice', invoiceList.current.filter(Boolean))
            .catch((error) => console.error('Invoice print error:', error))
            .finally(() => setJob(null));
    }, [job]);

    useEffect(() => () => restoreFetch.current?.(), []);

    // ৬০ সেকেন্ড কোনো অগ্রগতি না হলে print বাতিল
    useEffect(() => {
        if (!job || job.done >= job.orders.length) return;
        const timer = setTimeout(() => {
            restoreFetch.current?.();
            setJob(null);
            toast.error('Invoice print করা যায়নি। আবার চেষ্টা করুন।');
        }, 60000);
        return () => clearTimeout(timer);
    }, [job]);

    return (
        <>
            <button
                type="button"
                role="switch"
                aria-checked={withPrevDue}
                onClick={() => setWithPrevDue((v) => !v)}
                disabled={!!job}
                className="h-9 sm:h-10 px-2 sm:px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-[11px] sm:text-sm font-semibold text-slate-700 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
                Previous Due
                <span className={`relative shrink-0 w-9 h-5 rounded-full transition-colors ${withPrevDue ? 'bg-brand-500' : 'bg-slate-300'}`}>
                    <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${withPrevDue ? 'translate-x-4' : ''}`} />
                </span>
            </button>
            <button
                type="button"
                onClick={start}
                disabled={disabled || !!job}
                className="h-9 sm:h-10 px-2.5 sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 text-[11px] sm:text-sm font-semibold text-white whitespace-nowrap hover:bg-brand-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {job ? <FaSpinner size={12} className="animate-spin" /> : <FaPrint size={12} />}
                {job ? `${job.done}/${job.orders.length}` : 'Invoice Print'}
            </button>
            {job &&
                job.orders.map((o, i) => (
                    <SalesDetails
                        key={o._id}
                        printOrder={o}
                        withPrevDue={withPrevDue}
                        onPrintData={(data) => handleData(i, data)}
                    />
                ))}
        </>
    );
};

export default InvoicePrintButton;