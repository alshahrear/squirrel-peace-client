import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatCard, TrendChart, AssetDonut, DueChart, groupRows } from './DashboardCharts';
import SrDashboard from './SrDashboard';
import { useClientAuth } from '../../../../hooks/ClientAuthContext';
import {
    FaChartPie, FaShoppingCart, FaTruckLoading, FaChartLine, FaCoins, FaSyncAlt, FaRedo,
    FaMapMarkerAlt, FaSortAmountDown, FaSortAmountUp, FaTimes,
} from 'react-icons/fa';
import { labelCls, PopStyle, DateInput, Pager } from '../Product/ProductUi';


const API = 'http://localhost:5000';
const ENDPOINTS = [
    'sales', 'stock-purchase', 'purchase', 'income', 'expense', 'routeExpense', 'damage-return',
    'sales-bulk-return', 'sales-damage', 'purchase-bulk-return', 'investment', 'adjustment', 'transfer',
    'purchase-due-payment', 'sales-due-payment', 'customer', 'company', 'bulk-return-stock',
];

const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round(num(n) * 100) / 100;
const sum = (list, fn) => (list || []).reduce((s, x) => s + num(fn(x)), 0);
const money = (n) => `${n < -0.004 ? '-' : ''}৳${Math.abs(num(n)).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const lineTotal = (x) => x.itemTotal ?? x.subtotal;
const received = (p) => p.receiveStatus === 'Received' || p.receiveStatus === 'Yes';
const inside = (v) => (v || 'Inside') === 'Inside';
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDay = (v) => {
    if (!v) return '';
    const s = String(v).split(',')[0].trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    const d = new Date(v);
    return isNaN(d) ? '' : ymd(d);
};

// discount + adjustment সহ আসল bill (previous due ছাড়া)
const billOf = (doc) => {
    const sub = sum(doc.items, lineTotal);
    const ov = doc.overallDiscountValue ?? '';
    const disc = ov !== '' ? num(ov) : doc.overallDiscountType === 'percent' ? (sub * num(doc.overallDiscount)) / 100 : num(doc.overallDiscount);
    const adj = num(doc.adjustment?.amount);
    return Math.max(sub - disc + (doc.adjustment?.type === '-' ? -adj : adj), 0);
};

// Profit page (ProfitTabAll) এর একই হিসাব, তারিখসহ
const buildEvents = (d) => {
    const ev = [];
    const add = (date, k, v) => v && ev.push({ d: toDay(date), k, v: r2(v) });
    const batches = new Map(d['stock-purchase'].map((b) => [String(b._id), b]));
    const purchases = new Map(d.purchase.map((p) => [String(p._id), p]));
    const unitCost = (b) => {
        const p = purchases.get(String(b.purchaseId));
        const it = p?.items?.find((x) => String(x.productId) === String(b.productId));
        const total = sum(p?.items, lineTotal);
        const cost = it && total > 0 ? (billOf(p) * num(lineTotal(it))) / total : num(b.netCost);
        return num(b.paidQty) > 0 ? r2(cost / num(b.paidQty)) : 0;
    };
    const othersFrom = (items, date) => (items || []).forEach((it) => {
        const lines = (it.costBreakdown || []).filter((l) => !l.est);
        const qty = sum(lines, (l) => l.qty);
        if (qty <= 0) return;
        const p = r2(num(it.buyPrice) * qty - sum(lines, (l) => l.amount));
        add(date, p > 0 ? 'gain' : 'loss', Math.abs(p));
    });

    d.sales.filter((s) => s.status === 'Delivered').forEach((s) => {
        const date = s.deliveredAt || s.deliveryDate || s.createdAt;
        add(date, 'sales', billOf(s));
        add(date, 'salesReturn', sum(s.returnHistory, (r) => r.totalReturnAmount));
        const damaged = (s.damageItems || []).filter((i) => num(i.totalQty) > 0 || num(i.freeQty) > 0);
        if (damaged.some((i) => i.itemCostTotal != null)) add(date, 'loss', sum(damaged, lineTotal) - sum(damaged, (i) => i.itemCostTotal));
    });
    d.sales.forEach((s) => {
        const sub = sum(s.items, lineTotal);
        const bill = billOf(s);
        let profit = 0;
        (s.stockAllocations || []).forEach((a) => {
            const q = Math.max(num(a.qty) - num(a.returned), 0);
            const b = batches.get(String(a.batchId));
            if ((a.kind || 'main') === 'main') {
                const it = (s.items || []).find((x) => String(x.productId) === String(a.productId));
                if (it) {
                    const price = sub > 0 && num(it.totalPcs) > 0
                        ? r2((bill * num(lineTotal(it))) / sub / num(it.totalPcs))
                        : num(it.sellPricePcs ?? it.sellPrice);
                    profit += r2(price * q);
                }
            }
            const pool = a.pool || ((a.kind || 'main') === 'main' ? 'paid' : 'free');
            if (b && pool === 'paid' && !b.isFreeProduct) profit -= r2(unitCost(b) * q);
        });
        add(s.deliveredAt || s.deliveryDate || s.createdAt, 'salesProfit', profit);
    });
    d.purchase.filter(received).forEach((p) => {
        const date = p.receiveDate || p.purchaseDate || p.createdAt;
        add(date, 'purchase', billOf(p));
        add(date, 'purchaseReturn', sum((p.returnHistory || []).filter((r) => r.status !== 'Pending'), (r) => r.totalReturnAmount));
        if (num(p.damageAdjustmentAmount) > 0 || p.damageStatus === 'Approved') othersFrom(p.damageItems, p.damageAt || date);
    });
    d['damage-return'].filter((x) => x.status === 'Approved').forEach((x) => othersFrom(x.items, x.createdAt));
    d.income.filter((x) => inside(x.incomeType)).forEach((x) => add(x.date || x.createdAt, 'gain', num(x.amount)));
    d.expense.filter((x) => inside(x.expenseType)).forEach((x) => add(x.date || x.createdAt, 'loss', num(x.amount)));
    d.routeExpense.filter((x) => inside(x.routeExpenseType)).forEach((x) => add(x.date || x.createdAt, 'loss', num(x.amount)));
    d['sales-bulk-return'].filter((x) => x.returnCostAmount != null).forEach((x) => add(x.returnDate || x.createdAt, 'loss', num(x.returnAmount) - num(x.returnCostAmount)));
    d['sales-damage'].filter((x) => x.customer && x.damageCostAmount != null).forEach((x) => add(x.date || x.createdAt, 'loss', num(x.damageAmount) - num(x.damageCostAmount)));
    return ev;
};

const totalsOf = (events) => {
    const t = { sales: 0, salesReturn: 0, purchase: 0, purchaseReturn: 0, salesProfit: 0, gain: 0, loss: 0 };
    events.forEach((e) => { t[e.k] += e.v; });
    t.net = r2(t.salesProfit + t.gain - t.loss);
    return t;
};

// server এর balance guard এর একই নিয়ম
const balancesOf = (d) => {
    const key = (i = {}) => `${i.accountName || i.bankName || 'Cash'}||${i.accountNumber || ''}||${i.accountBranch || ''}`;
    const cat = (t = '') => (/cash/i.test(t) ? 'cash' : /mobile/i.test(t) ? 'mobile' : 'bank');
    const inv = d.investment;
    const acc = new Map();
    const move = (k, v) => { if (acc.has(k)) acc.get(k).v += num(v); };
    const label = (a) => a.accountType === 'Cash' ? 'Cash'
        : a.accountType === 'Mobile Banking' ? `${a.accountName} (${a.accountNumber})`
            : `${a.bankName} - ${a.accountNumber} (${a.accountBranch || 'Main'})`;
    const find = (type, l) => {
        const a = inv.find((x) => (l === 'Cash' ? cat(x.accountType) === 'cash' : x.accountType === type && label(x) === l));
        return a ? key(a) : '';
    };
    inv.forEach((i) => {
        const k = key(i);
        if (!acc.has(k)) acc.set(k, { c: cat(i.accountType), v: 0 });
        const adj = d.adjustment.filter((a) => String(a.adjustmentID) === String(i._id));
        move(k, num(i.amount) + sum(adj, (a) => (a.mode === 'Deposit' ? a.amount : a.mode === 'Withdraw' ? -a.amount : 0)));
    });
    const pay = (p, sign) => p && num(p.amount) > 0 && p.method && move(key(p.account), sign * num(p.amount));
    d.income.forEach((x) => move(key(x), x.amount));
    [...d.expense, ...d.routeExpense].forEach((x) => move(key(x), -num(x.amount)));
    d.transfer.forEach((t) => {
        move(find(t.transferFrom, t.fromAccount), -num(t.amount));
        move(find(t.transferTo, t.toAccount), num(t.amount));
    });
    const paid = (doc, sign) => num(doc.paidAmount) > 0 && doc.paymentMethod &&
        move(key(doc.paymentAccount), (num(doc.payableAmount) < 0 ? -sign : sign) * num(doc.paidAmount));
    d.purchase.forEach((p) => { paid(p, -1); (p.returnHistory || []).forEach((r) => pay(r.payment, 1)); });
    d.sales.forEach((s) => { if (s.status === 'Delivered') paid(s, 1); (s.returnHistory || []).forEach((r) => pay(r.payment, -1)); });
    const batchCost = new Map(d['stock-purchase'].map((b) => [String(b._id), num(b.paidQty) > 0 ? num(b.netCost) / num(b.paidQty) : 0]));
    d['purchase-bulk-return'].forEach((r) => {
        if (!(num(r.payment?.amount) > 0 && r.payment.method)) return;
        let diff = 0;
        (r.items || []).filter((it) => num(it.totalPcs) > 0).forEach((it) => {
            const main = (r.stockAllocations || []).filter((a) => String(a.productId) === String(it.productId) && (a.kind || (a.pool === 'paid' ? 'main' : 'free')) === 'main');
            diff += num(it.buyPrice) * num(it.totalPcs) - sum(main, (a) => (batchCost.get(String(a.batchId)) || 0) * num(a.qty));
        });
        move(key(r.payment.account), r2(r.payment.amount) + r2(diff));
    });
    d['damage-return'].forEach((r) => {
        if (!(num(r.payment?.amount) > 0 && r.payment.method)) return;
        const profit = sum(r.items, (it) => sum((it.costBreakdown || []).filter((l) => !l.est), (l) => num(it.buyPrice) * num(l.qty) - num(l.amount)));
        move(key(r.payment.account), r2(r.payment.amount) + r2(profit));
    });
    d['sales-bulk-return'].forEach((r) => pay(r.payment, -1));
    d['sales-damage'].forEach((r) => r.customerId && pay(r.payment, -1));
    const due = (list, isPlus) => list.forEach((p) => p.paymentMethod && num(p.amount) > 0 && move(key(p.paymentAccount), isPlus(p) ? num(p.amount) : -num(p.amount)));
    const typed = (p, t) => p.type === t || p.status === t || p.paymentAccount?.dueType === t;
    due(d['purchase-due-payment'], (p) => typed(p, 'Get'));
    due(d['sales-due-payment'], (p) => !typed(p, 'Pay'));
    const out = { cash: 0, mobile: 0, bank: 0 };
    acc.forEach((a) => { out[a.c] += a.v; });
    return out;
};

// balance > 0: customer এর কাছে পাবেন / company কে দেবেন
const partyDue = (d, isCustomer) => {
    const parties = d[isCustomer ? 'customer' : 'company'];
    const nameKey = (n, p) => `${String(n || '').trim().toLowerCase()}|${p || ''}`;
    const ids = new Map(parties.map((c) => [String(c._id), c]));
    const names = new Map(parties.map((c) => [nameKey(c.businessName, c.contactNumber), c]));
    const bal = new Map();
    const add = (doc, v) => {
        const c = ids.get(String(doc.customerId || doc.companyId)) ||
            names.get(nameKey(isCustomer ? doc.customer : doc.company, doc.phone ?? doc.customerContact ?? doc.companyContact));
        if (c) bal.set(c._id, (bal.get(c._id) || 0) + num(v));
    };
    parties.forEach((c) => {
        const opening = num(c.openingBalance);
        const negative = c.openingBalanceType === (isCustomer ? 'Pay' : 'Get');
        bal.set(c._id, negative ? -opening : opening);
    });
    const docs = isCustomer ? d.sales.filter((s) => s.status === 'Delivered') : d.purchase.filter(received);
    docs.forEach((x) => {
        add(x, billOf(x) - sum(x.damageItems, lineTotal));
        if (x.paymentMethod) add(x, (num(x.payableAmount) < 0 ? 1 : -1) * num(x.paidAmount));
        (x.returnHistory || []).filter((r) => r.status !== 'Pending').forEach((r) => add(x, num(r.payment?.amount) - num(r.totalReturnAmount)));
    });
    d[isCustomer ? 'sales-bulk-return' : 'purchase-bulk-return'].filter((r) => r.status !== 'Pending')
        .forEach((r) => add(r, num(r.payment?.amount) - num(r.returnAmount)));
    if (isCustomer) {
        d['sales-damage'].filter((r) => r.customer).forEach((r) => add(r, num(r.payment?.amount) - num(r.damageAmount)));
    } else {
        d['damage-return'].filter((r) => r.status === 'Approved')
            .forEach((r) => add(r, num(r.payment?.amount) - sum(r.items, (i) => num(i.buyPrice) * num(i.totalQty))));
    }
    d[isCustomer ? 'sales-due-payment' : 'purchase-due-payment'].forEach((p) => {
        const reverse = (p.type || p.status) === (isCustomer ? 'Pay' : 'Get');
        add(p, reverse ? num(p.amount) : -num(p.amount));
    });
    const values = [...bal.values()];
    return {
        net: r2(sum(values, (v) => v)),
        plus: r2(sum(values.filter((v) => v > 0), (v) => v)),
        minus: r2(-sum(values.filter((v) => v < 0), (v) => v)),
    };
};

const PER_PAGE = 30;

const TodaySales = ({ sales, customers }) => {
    const navigate = useNavigate();
    const [page, setPage] = useState(1);
    const [newest, setNewest] = useState(true);
    const [users, setUsers] = useState([]);
    const [addressModal, setAddressModal] = useState(null);

    useEffect(() => {
        fetch(`${API}/user`)
            .then((res) => res.json())
            .then((d) => setUsers(Array.isArray(d) ? d : []))
            .catch(() => setUsers([]));
    }, []);

    const today = ymd(new Date());
    const time = (s) => Date.parse(s.createdAt) || 0;
    const list = (sales || [])
        .filter((s) => (s.status || s.deliveryStatus || 'New Order') === 'New Order' && toDay(s.orderDate || s.createdAt) === today)
        .sort((a, b) => (newest ? time(b) - time(a) : time(a) - time(b)));

    const billAmount = (s) => num(s.payableAmount ?? s.grandTotal);
    const grandTotal = sum(list, billAmount);
    const totalPages = Math.ceil(list.length / PER_PAGE) || 1;
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PER_PAGE;
    const rows = list.slice(start, start + PER_PAGE);

    const findCustomer = (s) =>
        (customers || []).find((c) => String(c._id) === String(s.customerId)) ||
        (customers || []).find((c) => String(c.businessName || '').trim().toLowerCase() === String(s.customer || '').trim().toLowerCase());
    const userPhone = (s) => users.find((u) => String(u._id) === String(s.createdById || s.srId))?.phone || '';

    return (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden min-w-0 lg:h-full lg:flex lg:flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-gradient-to-r from-brand-50 via-violet-50 to-emerald-50 border-b border-slate-200">
                <h2 className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-800">
                    Today's Sales
                    <span className="text-xs font-medium text-slate-500">({new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })})</span>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-[11px] font-semibold">
                        <span className="relative flex w-1.5 h-1.5">
                            <span className="absolute inline-flex w-full h-full rounded-full bg-brand-500 opacity-75 animate-ping" />
                            <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-brand-600" />
                        </span>
                        New Order
                    </span>
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold">
                        Showing {list.length > 0 ? `${start + 1}-${Math.min(start + PER_PAGE, list.length)}` : 0} of {list.length}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-brand-600 text-white text-xs font-bold">Row: {list.length}</span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold">Total: {money(grandTotal)}</span>
                    <button
                        type="button"
                        onClick={() => { setNewest((v) => !v); setPage(1); }}
                        title={newest ? 'Newest first' : 'Oldest first'}
                        className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white text-violet-700 text-xs font-bold hover:bg-violet-50 cursor-pointer"
                    >
                        {newest ? <FaSortAmountDown size={11} /> : <FaSortAmountUp size={11} />}
                        {newest ? 'Newest' : 'Oldest'}
                    </button>
                </div>
            </div>

            {list.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">আজকে কোনো new order নেই।</p>
            ) : (
                <div className="overflow-x-auto sm:overflow-x-visible lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
                    <div className="hidden">
                        {rows.map((s, i) => {
                            const c = findCustomer(s);
                            const phone = s.phone || c?.contactNumber || '';
                            const address = s.shippingAddress || s.address || s.customerAddress || c?.address || '';
                            return (
                                <div key={s._id} className="rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] text-slate-500">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-slate-800 break-words">{start + i + 1}. {s.customer}</p>
                                            {phone && <p>📞 {phone}</p>}
                                        </div>
                                        <span className="shrink-0 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-sm font-extrabold">{money(billAmount(s))}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => navigate(`/sales-details/${s._id}`)}
                                        className="mt-1 max-w-full break-all px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 font-bold cursor-pointer"
                                    >
                                        {s.invoiceNo || s.orderNo}
                                    </button>
                                    <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2">
                                        <div className="min-w-0 break-words">
                                            <p className="text-[10px] font-bold uppercase text-slate-400">Address</p>
                                            <p className="text-slate-600 line-clamp-2">{address || 'N/A'}</p>
                                            {address.length > 40 && (
                                                <button type="button" onClick={() => setAddressModal({ name: s.customer, address })} className="font-bold text-brand-700 cursor-pointer">
                                                    আরও দেখুন
                                                </button>
                                            )}
                                            {s.route && <p className="font-semibold text-sky-600">({s.route})</p>}
                                        </div>
                                        <div className="min-w-0 break-words text-right">
                                            <p className="text-[10px] font-bold uppercase text-slate-400">Created</p>
                                            <p className="text-slate-600">{s.createdBy || s.sr || 'N/A'}</p>
                                            {s.createdBy && s.createdByRole && <p className="font-semibold text-violet-600">({s.createdByRole})</p>}
                                            {userPhone(s) && <p>📞 {userPhone(s)}</p>}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <table className="w-full text-[10.5px] leading-tight text-center whitespace-nowrap sm:whitespace-normal sm:break-words sm:table-fixed [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 sm:[&_th]:!px-1 sm:[&_td]:!px-1 sm:[&_th:nth-child(1)]:w-[7%] sm:[&_th:nth-child(2)]:w-[31%] sm:[&_th:nth-child(3)]:w-[22%] sm:[&_th:nth-child(4)]:w-[20%] sm:[&_th:nth-child(5)]:w-[20%] [&_td_div]:!text-[10px]">
                        <thead className="sticky top-0 z-10">
                            <tr className="bg-gradient-to-r from-brand-600 to-violet-600 text-white uppercase tracking-wide">
                                {['#', 'Customer', 'Address', 'Created', 'Total Bill'].map((h) => (
                                    <th key={h} className="px-3 py-2.5 font-bold">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {rows.map((s, i) => {
                                const c = findCustomer(s);
                                const phone = s.phone || c?.contactNumber || '';
                                const address = s.shippingAddress || s.address || s.customerAddress || c?.address || '';
                                return (
                                    <tr key={s._id} className="odd:bg-white even:bg-slate-50/70 hover:bg-violet-50/60">
                                        <td className="px-3 py-2 font-semibold text-slate-400">{start + i + 1}</td>
                                        <td className="px-3 py-2">
                                            <div className="font-bold text-slate-800">{s.customer}</div>
                                            {phone && <div className="text-[11px] text-slate-400">📞 {phone}</div>}
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/sales-details/${s._id}`)}
                                                className="mt-0.5 max-w-full break-all px-1.5 py-0.5 rounded-md bg-brand-50 text-brand-700 font-bold hover:underline cursor-pointer"
                                            >
                                                {s.invoiceNo || s.orderNo}
                                            </button>
                                        </td>
                                        <td className="px-3 py-2 text-slate-600">
                                            {address ? (
                                                <span className="inline-flex items-center gap-1">
                                                    {address.length > 24 ? `${address.slice(0, 24)}...` : address}
                                                    {address.length > 24 && (
                                                        <button
                                                            type="button"
                                                            aria-label="View full address"
                                                            onClick={() => setAddressModal({ name: s.customer, address })}
                                                            className="w-5 h-5 inline-flex items-center justify-center rounded-full bg-brand-50 text-brand-700 cursor-pointer"
                                                        >
                                                            <FaMapMarkerAlt size={10} />
                                                        </button>
                                                    )}
                                                </span>
                                            ) : 'N/A'}
                                            {s.route && <div className="text-[11px] font-semibold text-sky-600">({s.route})</div>}
                                        </td>
                                        <td className="px-3 py-2 text-slate-600">
                                            <div>{s.createdBy || s.sr || 'N/A'}</div>
                                            {s.createdBy && s.createdByRole && <div className="text-[11px] font-semibold text-violet-600">({s.createdByRole})</div>}
                                            {userPhone(s) && <div className="text-[11px] text-slate-400">📞 {userPhone(s)}</div>}
                                        </td>
                                        <td className="px-3 py-2">
                                            <span className="inline-block max-w-full px-1 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-extrabold">{money(billAmount(s))}</span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {list.length > 0 && (
                <div className="px-3 py-1">
                    <Pager page={safePage} total={totalPages} onChange={(n) => n >= 1 && n <= totalPages && setPage(n)} />
                </div>
            )}

            {addressModal && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4" onClick={() => setAddressModal(null)}>
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="text-lg font-bold text-slate-800">Address</h3>
                                <p className="text-xs text-slate-500 truncate">{addressModal.name}</p>
                            </div>
                            <button type="button" aria-label="Close" onClick={() => setAddressModal(null)}
                                className="w-9 h-9 shrink-0 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer">
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 break-words max-h-[50vh] overflow-y-auto">
                            {addressModal.address}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const FILTERS = [['all', 'All Time'], ['today', 'Today'], ['month', 'This Month'], ['week', 'Last 1 Week'], ['custom', 'Custom Date']];

const MainDashboard = () => {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [failed, setFailed] = useState([]);
    const [busy, setBusy] = useState(true);
    const [filter, setFilter] = useState('all');
    const [range, setRange] = useState({ startDate: '', endDate: '' });
    const [showRange, setShowRange] = useState(false);
    const insideRange = useRef(false);

    useEffect(() => {
        const handleOutside = () => {
            if (!insideRange.current) setShowRange(false);
            insideRange.current = false;
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);


    const load = useCallback(async () => {
        setBusy(true);
        const bad = [];
        const results = await Promise.all(ENDPOINTS.map(async (name) => {
            const empty = name === 'bulk-return-stock' ? {} : [];
            try {
                const res = await fetch(`${API}/${name}`);
                if (!res.ok) throw new Error(res.status);
                return [name, await res.json()];
            } catch (e) {
                bad.push(name);
                return [name, empty];
            }
        }));
        setData(Object.fromEntries(results));
        setFailed(bad);
        setBusy(false);
    }, []);

    useEffect(() => { load(); }, [load]);

    const events = useMemo(() => (data ? buildEvents(data) : []), [data]);

    // এগুলো সবসময় current, date filter লাগে না
    const current = useMemo(() => {
        if (!data) return null;
        const seen = new Map();
        Object.values(data['bulk-return-stock']).forEach((p) => (p.batches || []).forEach((b) => seen.set(b.batchId, b)));
        return {
            ...balancesOf(data),
            stock: r2(sum([...seen.values()], (b) => num(b.cost) * num(b.paid))),
            customer: partyDue(data, true),
            company: partyDue(data, false),
        };
    }, [data]);

    const filtered = useMemo(() => {
        const now = new Date();
        const today = ymd(now);
        let from = '';
        let to = '';
        if (filter === 'today') { from = today; to = today; }
        if (filter === 'month') { from = `${today.slice(0, 7)}-01`; to = today; }
        if (filter === 'week') { from = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)); to = today; }
        if (filter === 'custom') { from = range.startDate; to = range.endDate; }
        return events.filter((e) => (!from || e.d >= from) && (!to || (e.d && e.d <= to)));
    }, [events, filter, range]);

    const t = useMemo(() => totalsOf(filtered), [filtered]);
    const rows = useMemo(() => groupRows(filtered), [filtered]);

    const handleRangeChange = (e) => {
        const { name, value } = e.target;
        setRange((r) => ({ ...r, [name]: value }));
    };

    const handleResetRange = () => setRange({ startDate: '', endDate: '' });

    if (!current) {
        return (
            <div className="p-3 md:p-4 grid grid-cols-2 lg:grid-cols-4 gap-3 animate-pulse" aria-busy="true">
                {[...Array(12)].map((_, i) => <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />)}
            </div>
        );
    }

    return (
        <div className="p-2 sm:p-3">
            <PopStyle />
            <div className="max-w-[1600px] mx-auto space-y-2">
                <div className="relative rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 px-3 py-2 text-white flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <FaChartPie size={18} />
                        <h1 className="text-lg font-extrabold">Dashboard</h1>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                        {FILTERS.map(([k, label]) => (
                            <button key={k} type="button" aria-pressed={filter === k}
                                onMouseDown={() => { if (k === 'custom') insideRange.current = true; }}
                                onClick={() => {
                                    setFilter(k);
                                    setShowRange(k === 'custom' ? !(filter === 'custom' && showRange) : false);
                                }}
                                className={`h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition ${filter === k ? 'bg-white text-brand-700' : 'bg-white/15 hover:bg-white/25'}`}>
                                {label}
                            </button>
                        ))}
                        <button type="button" onClick={load} disabled={busy} aria-label="Refresh" className="h-8 w-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer">
                            <FaSyncAlt size={12} className={busy ? 'animate-spin' : ''} />
                        </button>
                    </div>

                    {filter === 'custom' && showRange && (
                        <div onMouseDown={() => { insideRange.current = true; }}
                            className="absolute right-0 top-full mt-1 z-30 w-72 max-w-full bg-slate-100 text-slate-700 rounded-xl border border-slate-300 shadow-xl p-3 space-y-2 [&_input]:text-slate-800 [&_input]:border [&_input]:border-slate-400">
                            <div className="flex justify-end">
                                <button type="button" onClick={handleResetRange} aria-label="Reset dates" title="Reset"
                                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer">
                                    <FaRedo size={11} />
                                </button>
                            </div>
                            <div>
                                <span className={labelCls}>Start Date</span>
                                <DateInput name="startDate" value={range.startDate} onChange={handleRangeChange} placeholder="Start date" />
                            </div>
                            <div>
                                <span className={labelCls}>End Date</span>
                                <DateInput name="endDate" value={range.endDate} onChange={handleRangeChange} placeholder="End date" />
                            </div>
                        </div>
                    )}
                </div>

                {failed.length > 0 && (
                    <p role="alert" className="rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs p-2">
                        কিছু data আসেনি ({failed.join(', ')}), তাই হিসাব অসম্পূর্ণ। Refresh চাপুন বা permission দেখুন।
                    </p>
                )}

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    <StatCard icon={FaShoppingCart} label="Total Sales" value={t.sales} note={`Return: ${money(t.salesReturn)}`} rows={rows} field="sales" color="#10b981" />
                    <StatCard icon={FaTruckLoading} label="Total Purchase" value={t.purchase} note={`Return: ${money(t.purchaseReturn)}`} rows={rows} field="purchase" color="#f59e0b" />
                    <StatCard icon={FaChartLine} label={t.salesProfit >= 0 ? 'Sales Profit' : 'Sales Loss'} value={t.salesProfit} rows={rows} field="salesProfit" color="#0ea5e9" />
                    <StatCard icon={FaCoins} label={t.net >= 0 ? 'Net Profit' : 'Net Loss'} value={t.net} note={`আয় ${money(t.gain)}, খরচ ${money(t.loss)}`} rows={rows} field="profit" color={t.net >= 0 ? '#6366f1' : '#f43f5e'} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    <AssetDonut current={current} />
                    <div className="min-w-0 order-first lg:order-none lg:[&>div]:h-full">
                        <DueChart customer={current.customer} company={current.company} />
                    </div>
                    <div className="min-w-0 lg:order-1 lg:h-[440px] lg:[&>div]:h-full lg:[&>div]:flex lg:[&>div]:flex-col lg:[&>div>div:last-child]:flex-1 lg:[&>div>div:last-child]:min-h-0">
                        <TrendChart rows={rows} />
                    </div>
                    <div className="min-w-0 lg:order-2 lg:h-[440px]">
                        <TodaySales sales={data.sales} customers={data.customer} />
                    </div>
                </div>

                <button type="button" onClick={() => navigate(-1)} className="sm:hidden w-full h-10 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-600">
                    Back
                </button>
            </div>
        </div>
    );
};

const Dashboard = () => {
    const { clientUser } = useClientAuth();
    const isSr = clientUser?.isStaff === true && String(clientUser?.role || '').trim().toLowerCase() === 'sr';
    return isSr ? <SrDashboard TodaySales={TodaySales} /> : <MainDashboard />;
};

export default Dashboard;