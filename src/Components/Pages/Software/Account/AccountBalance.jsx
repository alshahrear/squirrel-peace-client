import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    FiDollarSign,
    FiSmartphone,
    FiCreditCard,
    FiTrendingUp,
    FiTrendingDown,
    FiHash,
    FiMapPin,
    FiLayers,
    FiArrowUpCircle,
    FiArrowDownCircle,
    FiRepeat,
    FiArrowRight,
    FiBell,
    FiShoppingCart,
    FiShoppingBag,
    FiChevronDown,
    FiX,
    FiRotateCcw
} from 'react-icons/fi';
import { FaRoute, FaSyncAlt } from 'react-icons/fa';
import { IoWalletOutline } from 'react-icons/io5';
import { getBatchCostPerPcs } from '../Inventory/Stock/StockBatch';

// প্রতি কত সেকেন্ড পর পর ডাটা অটো-রিফ্রেশ হবে (পেজ রিলোড ছাড়াই)
const POLL_INTERVAL = 5000;

// Parent tab গুলো — নতুন parent tab যোগ করতে এখানে নতুন object দিন
const TABS = [
    {
        key: 'accounts',
        label: 'Accounts',
        icon: <FiLayers className="w-4 h-4" />,
        children: [
            { key: 'accounts', label: 'Accounts', icon: <FiLayers className="w-3.5 h-3.5" /> },
            { key: 'income', label: 'Income', icon: <FiArrowUpCircle className="w-3.5 h-3.5" /> },
            { key: 'expense', label: 'Expense', icon: <FiArrowDownCircle className="w-3.5 h-3.5" /> },
            { key: 'routeExpense', label: 'Route Expense', icon: <FaRoute className="w-3.5 h-3.5" /> },
            { key: 'transfer', label: 'Transfer', icon: <FiRepeat className="w-3.5 h-3.5" /> },
        ],
    },
    {
        key: 'purchaseParent',
        label: 'Purchase',
        icon: <FiShoppingCart className="w-4 h-4" />,
        children: [
            { key: 'purchase', label: 'Purchase', icon: <FiShoppingCart className="w-3.5 h-3.5" /> },
            { key: 'purchaseReturn', label: 'Purchase Return', icon: <FiRotateCcw className="w-3.5 h-3.5" /> },
            { key: 'purchaseBulkReturn', label: 'Bulk Return', icon: <FiLayers className="w-3.5 h-3.5" /> },
            { key: 'purchaseDamageReturn', label: 'Damage Return', icon: <FiLayers className="w-3.5 h-3.5" /> },
            { key: 'purchaseDue', label: 'Due Payment', icon: <FiCreditCard className="w-3.5 h-3.5" /> },
        ],
    },
    {
        key: 'salesParent',
        label: 'Sales',
        icon: <FiShoppingBag className="w-4 h-4" />,
        children: [
            { key: 'sales', label: 'Wholesale', icon: <FiShoppingBag className="w-3.5 h-3.5" /> },
            { key: 'salesReturn', label: 'Sales Return', icon: <FiRotateCcw className="w-3.5 h-3.5" /> },
            { key: 'salesBulkReturn', label: 'Sales Bulk Return', icon: <FiLayers className="w-3.5 h-3.5" /> },
            { key: 'salesDamageReturn', label: 'Sales Damage Return', icon: <FiLayers className="w-3.5 h-3.5" /> },
            { key: 'salesDue', label: 'Due Payment', icon: <FiCreditCard className="w-3.5 h-3.5" /> },
        ],
    },
];

// ---------- Shared account balance (PurchaseAdd o eta use kore) ----------
// Same-name party: show phone with the name (screen only, R7 #57)
const withPhone = (name, phone) => (phone ? `${name || ''} (${phone})` : name);
const ACC_BAL_API = 'http://localhost:5000';
const accBalSafe = (url) =>
    fetch(url).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);

const accBalCategory = (t = '') => {
    const type = String(t).toLowerCase();
    if (type.includes('cash')) return 'cash';
    if (type.includes('mobile')) return 'mobile';
    if (type.includes('bank')) return 'bank';
    return 'others';
};

const accBalKeyOf = (i = {}) =>
    `${i.accountName || i.bankName || 'Cash'}||${i.accountNumber || ''}||${i.accountBranch || ''}`;

const accBalLabelOf = (acc) => {
    if (acc.accountType === 'Cash') return 'Cash';
    if (acc.accountType === 'Mobile Banking') return `${acc.accountName} (${acc.accountNumber})`;
    if (acc.accountType === 'Bank') return `${acc.bankName} - ${acc.accountNumber} (${acc.accountBranch || 'Main'})`;
    return acc.accountNumber || acc.accountType;
};

// ---------- Purchase Bulk Return helpers (profit / loss + payment) ----------
const accBalR2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Purchase Due Payment: Get = account e taka ashe (+), Pay = account theke taka jay (-)
const accBalIsGetDue = (p) =>
    p?.type === 'Get' || p?.status === 'Get' || p?.paymentAccount?.dueType === 'Get';

// Sales Due Payment: Get = customer theke nilam (account e plus), Pay = customer ke dilam (account theke minus)
const accBalIsPaySalesDue = (p) =>
    p?.type === 'Pay' || p?.status === 'Pay' || p?.paymentAccount?.dueType === 'Pay';

export const buildBatchCostMap = (stockBatches = [], purchases = []) => {
    const pMap = new Map((purchases || []).map((p) => [String(p._id), p]));
    return new Map(
        (stockBatches || []).map((b) => [
            String(b._id),
            getBatchCostPerPcs(b, pMap.get(String(b.purchaseId))),
        ])
    );
};

// Bulk return e payment enable thakle: account e ashbe = payment + profit (ba - loss)
export const getBulkReturnEffect = (row, batchCostMap) => {
    const pay = row?.payment;
    const paid = pay && Number(pay.amount) > 0 && pay.method ? Number(pay.amount) : 0;
    if (!paid) return null;

    let stockTotal = 0;
    let bulkTotal = 0;
    (row.items || []).forEach((it) => {
        const qty = Number(it.totalPcs) || 0;
        if (qty <= 0) return;
        const allocs = (row.stockAllocations || []).filter((a) => {
            const kind = a.kind || (a.pool === 'paid' ? 'main' : 'free');
            return String(a.productId) === String(it.productId) && kind === 'main';
        });
        stockTotal += allocs.reduce(
            (s, a) => s + (batchCostMap.get(String(a.batchId)) || 0) * (Number(a.qty) || 0),
            0
        );
        bulkTotal += (Number(it.buyPrice) || 0) * qty;
    });

    // Bulk Cost beshi = Profit, Stock Cost beshi = Loss
    const profit = accBalR2(bulkTotal - stockTotal);
    return { paid: accBalR2(paid), profit, total: accBalR2(paid + profit) };
};

// Damage Return (stock theke company k return) e payment enable thakle: account e ashbe = payment + profit (ba - loss)
// Customer theke ashা damage (est flag) e profit/loss hisab hobe na
export const getDamageReturnEffect = (row) => {
    const pay = row?.payment;
    const paid = pay && Number(pay.amount) > 0 && pay.method ? Number(pay.amount) : 0;
    if (!paid) {
        // Payment nai, kintu Approved hole shudhu stock theke asha product er profit/loss hisab hobe
        if (row?.status !== 'Approved') return null;
        let p = 0;
        (row.items || []).forEach((it) => {
            const bp = Number(it.buyPrice) || 0;
            (it.costBreakdown || []).forEach((l) => {
                if (l.est) return;
                const q = Number(l.qty) || 0;
                p += bp * q - (Number(l.amount) || 0);
            });
        });
        p = accBalR2(p);
        if (!p) return null;
        return { paid: 0, profit: p, total: p, noAccount: true };
    }
    let profit = 0;
    (row.items || []).forEach((it) => {
        const bp = Number(it.buyPrice) || 0;
        (it.costBreakdown || []).forEach((l) => {
            if (l.est) return;
            const q = Number(l.qty) || 0;
            profit += bp * q - (Number(l.amount) || 0);
        });
    });
    profit = accBalR2(profit);
    return { paid: accBalR2(paid), profit, total: accBalR2(paid + profit) };
};

// Fresh data fetch kore, nirdishto account e ekhon koto taka ache ta dey
// paymentAccount = { bankName, accountNumber, accountBranch } / { accountName, accountNumber } / { accountName: 'Cash' }
export const fetchAccountBalance = async (paymentAccount, excludePurchaseId = null, excludeSaleId = null, excl = {}) => {
    const [inv, adj, inc, exp, rexp, tr, pur, bulk, stk, dmgRet, dueP, salesList, salesBulkList, salesDmgList, salesDueList] = await Promise.all([
        accBalSafe(`${ACC_BAL_API}/investment`),
        accBalSafe(`${ACC_BAL_API}/adjustment`),
        accBalSafe(`${ACC_BAL_API}/income`),
        accBalSafe(`${ACC_BAL_API}/expense`),
        accBalSafe(`${ACC_BAL_API}/routeExpense`),
        accBalSafe(`${ACC_BAL_API}/transfer`),
        accBalSafe(`${ACC_BAL_API}/purchase`),
        accBalSafe(`${ACC_BAL_API}/purchase-bulk-return`),
        accBalSafe(`${ACC_BAL_API}/stock-purchase`),
        accBalSafe(`${ACC_BAL_API}/damage-return`),
        accBalSafe(`${ACC_BAL_API}/purchase-due-payment`),
        accBalSafe(`${ACC_BAL_API}/sales`),
        accBalSafe(`${ACC_BAL_API}/sales-bulk-return`),
        accBalSafe(`${ACC_BAL_API}/sales-damage`),
        accBalSafe(`${ACC_BAL_API}/sales-due-payment`),
    ]);

    const target = accBalKeyOf(paymentAccount || {});
    let bal = 0;

    inv.forEach((i) => {
        if (accBalKeyOf(i) !== target) return;
        const rel = adj.filter((a) => a.adjustmentID === i._id);
        const dep = rel.filter((a) => a.mode === 'Deposit').reduce((s, a) => s + (Number(a.amount) || 0), 0);
        const wd = rel.filter((a) => a.mode === 'Withdraw').reduce((s, a) => s + (Number(a.amount) || 0), 0);
        bal += (Number(i.amount) || 0) + dep - wd;
    });

    inc.forEach((i) => { if (accBalKeyOf(i) === target) bal += Number(i.amount) || 0; });
    exp.forEach((i) => { if (excl.expenseId && String(i._id) === String(excl.expenseId)) return; if (accBalKeyOf(i) === target) bal -= Number(i.amount) || 0; });
    rexp.forEach((i) => { if (excl.routeExpenseId && String(i._id) === String(excl.routeExpenseId)) return; if (accBalKeyOf(i) === target) bal -= Number(i.amount) || 0; });

    const resolve = (type, label) => {
        if (label === 'Cash') {
            const c = inv.find((x) => accBalCategory(x.accountType) === 'cash');
            return c ? accBalKeyOf(c) : 'Cash||||';
        }
        const a = inv.find((x) => x.accountType === type && accBalLabelOf(x) === label);
        return a ? accBalKeyOf(a) : null;
    };
    tr.forEach((t) => {
        if (excl.transferId && String(t._id) === String(excl.transferId)) return;
        const amt = Number(t.amount) || 0;
        if (resolve(t.transferFrom, t.fromAccount) === target) bal -= amt;
        if (resolve(t.transferTo, t.toAccount) === target) bal += amt;
    });

    pur.forEach((p) => {
        (p.returnHistory || []).forEach((ret) => {
            const rp = ret.payment;
            if (!rp || !(Number(rp.amount) > 0) || !rp.method) return;
            if (accBalKeyOf(rp.account || {}) !== target) return;
            bal += Number(rp.amount) || 0;
        });
        if (excludePurchaseId && String(p._id) === String(excludePurchaseId)) return;
        const paid = Number(p.paidAmount) || 0;
        if (!(paid > 0) || !p.paymentMethod) return;
        if (accBalKeyOf(p.paymentAccount || {}) !== target) return;
        bal += (Number(p.payableAmount) || 0) < 0 ? paid : -paid;
    });

    const costMap = buildBatchCostMap(stk, pur);
    bulk.forEach((r) => {
        const eff = getBulkReturnEffect(r, costMap);
        if (!eff) return;
        if (accBalKeyOf(r.payment.account || {}) !== target) return;
        bal += eff.total;
    });

    dmgRet.forEach((r) => {
        const eff = getDamageReturnEffect(r);
        if (!eff || eff.noAccount) return;
        if (accBalKeyOf(r.payment.account || {}) !== target) return;
        bal += eff.total;
    });

    dueP.forEach((p) => {
        const amt = Number(p.amount) || 0;
        if (!(amt > 0) || !p.paymentMethod) return;
        if (accBalKeyOf(p.paymentAccount || {}) !== target) return;
        bal += accBalIsGetDue(p) ? amt : -amt;
    });

    // Sales (Wholesale): customer dile account e ashe, payable negative hole account theke jay
    salesList.forEach((s) => {
        if (excludeSaleId && String(s._id) === String(excludeSaleId)) return;
        if (s.status !== 'Delivered') return;
        const paid = Number(s.paidAmount) || 0;
        if (!(paid > 0) || !s.paymentMethod) return;
        if (accBalKeyOf(s.paymentAccount || {}) !== target) return;
        bal += (Number(s.payableAmount) || 0) < 0 ? -paid : paid;
    });

    // Sales Return payment: customer ke return er taka dile account theke jay
    salesList.forEach((s) => {
        (s.returnHistory || []).forEach((ret) => {
            const rp = ret.payment;
            if (!rp || !(Number(rp.amount) > 0) || !rp.method) return;
            if (accBalKeyOf(rp.account || {}) !== target) return;
            bal -= Number(rp.amount) || 0;
        });
    });

    // Sales Bulk Return payment: customer ke taka dile account theke jay
    salesBulkList.forEach((r) => {
        const rp = r.payment;
        if (!rp || !(Number(rp.amount) > 0) || !rp.method) return;
        if (accBalKeyOf(rp.account || {}) !== target) return;
        bal -= Number(rp.amount) || 0;
    });

    // Sales Damage (customer er damage) payment: customer ke taka dile account theke jay
    salesDmgList.forEach((d) => {
        if (!d.customerId) return;
        const rp = d.payment;
        if (!rp || !(Number(rp.amount) > 0) || !rp.method) return;
        if (accBalKeyOf(rp.account || {}) !== target) return;
        bal -= Number(rp.amount) || 0;
    });
    // Sales Due Payment: Get = account e plus, Pay = account theke minus
    salesDueList.forEach((p) => {
        const amt = Number(p.amount) || 0;
        if (!(amt > 0) || !p.paymentMethod) return;
        if (accBalKeyOf(p.paymentAccount || {}) !== target) return;
        bal += accBalIsPaySalesDue(p) ? -amt : amt;
    });

    return Math.round(bal * 100) / 100;
};

// ======================= UI helpers (component er baire, tai re-render e remount hoy na) =======================
const formatAmount = (amount) =>
    Number(amount || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });

const money = (n) => `${Number(n) < 0 ? '-' : ''}৳${formatAmount(Math.abs(Number(n) || 0))}`;

const HERO_TONES = {
    indigo: 'from-indigo-600 via-violet-600 to-purple-600',
    violet: 'from-violet-600 via-purple-600 to-fuchsia-600',
    fuchsia: 'from-fuchsia-600 via-purple-600 to-indigo-600',
    emerald: 'from-emerald-600 via-teal-600 to-cyan-600',
    teal: 'from-teal-600 via-emerald-600 to-cyan-600',
    rose: 'from-rose-600 via-red-600 to-orange-600',
    orange: 'from-rose-600 via-orange-500 to-amber-500',
    sky: 'from-sky-600 via-indigo-600 to-violet-600',
    cyan: 'from-cyan-600 via-blue-600 to-sky-600',
    pink: 'from-rose-600 via-pink-600 to-fuchsia-600',
};

const CAT_META = {
    cash: { label: 'Cash', short: 'Cash', icon: <FiDollarSign />, accent: 'bg-emerald-500', bar: 'bg-emerald-500', box: 'bg-emerald-50/60 border-emerald-100' },
    mobile: { label: 'Mobile Banking', short: 'Mobile', icon: <FiSmartphone />, accent: 'bg-amber-500', bar: 'bg-amber-500', box: 'bg-amber-50/60 border-amber-100' },
    bank: { label: 'Bank', short: 'Bank', icon: <FiCreditCard />, accent: 'bg-indigo-500', bar: 'bg-indigo-500', box: 'bg-indigo-50/60 border-indigo-100' },
};

const FLOW_COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6', '#ef4444', '#14b8a6', '#84cc16', '#f97316'];

const Card = ({ className = '', children }) => (
    <div className={`bg-white rounded-2xl border border-slate-200 ${className}`}>{children}</div>
);

const EmptyBox = ({ text }) => (
    <div className="text-center py-10 sm:py-12 text-slate-400 text-sm font-medium bg-white rounded-2xl border border-slate-200">
        {text}
    </div>
);

const Hero = ({ tone = 'indigo', icon, label, amount, note, noteCls = 'text-emerald-200', lines = [] }) => (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-r ${HERO_TONES[tone]} p-4 sm:p-6 text-white`}>
        <div className="absolute -right-8 -top-8 w-32 h-32 sm:w-44 sm:h-44 bg-white/10 rounded-full" />
        <div className="absolute right-16 -bottom-14 w-24 h-24 sm:w-32 sm:h-32 bg-white/10 rounded-full" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <div className="w-11 h-11 sm:w-14 sm:h-14 shrink-0 rounded-xl sm:rounded-2xl bg-white/20 flex items-center justify-center text-xl sm:text-2xl">
                    {icon}
                </div>
                <div className="min-w-0">
                    <p className="text-white/80 text-xs sm:text-sm font-medium leading-snug">{label}</p>
                    <p className="text-2xl sm:text-4xl font-extrabold tracking-tight break-words leading-tight">{money(amount)}</p>
                    {note && <p className={`text-xs sm:text-sm font-bold mt-0.5 ${noteCls}`}>{note}</p>}
                </div>
            </div>
            {lines.length > 0 && (
                <div className="flex flex-wrap md:flex-col md:items-end gap-x-4 gap-y-1 text-[11px] sm:text-sm text-white/80 font-medium">
                    {lines.map((l, i) => (
                        <span key={i} className={`inline-flex items-center gap-1.5 ${l.cls || ''}`}>
                            {l.icon} {l.text}
                        </span>
                    ))}
                </div>
            )}
        </div>
    </div>
);

const StatCard = ({ cat, amount, count }) => {
    const m = CAT_META[cat];
    return (
        <div className="relative bg-white rounded-xl sm:rounded-2xl border border-slate-200 pl-2.5 sm:pl-4 pr-1.5 sm:pr-3 py-2 sm:py-4 overflow-hidden min-w-0">
            <span className={`absolute left-0 top-0 bottom-0 w-1 ${m.bar}`} />
            <div className="flex items-center justify-between gap-1">
                <p className="text-[8.5px] sm:text-xs font-semibold text-slate-500 uppercase tracking-tight sm:tracking-wide leading-tight whitespace-nowrap overflow-hidden text-ellipsis">
                    <span className="sm:hidden">{m.short}</span>
                    <span className="hidden sm:inline">{m.label}</span>
                </p>
                {count > 0 && (
                    <span className="hidden sm:inline text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full whitespace-nowrap">
                        {count} A/C
                    </span>
                )}
            </div>
            <p className={`text-[12px] sm:text-2xl font-extrabold mt-0.5 sm:mt-1 leading-tight whitespace-nowrap overflow-hidden text-ellipsis ${Number(amount) < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                {money(amount)}
            </p>
        </div>
    );
};

const DetailPanel = ({ cat, title, accounts, total, showNumberBranch, amountColor = 'text-emerald-600', dynamicColor = false }) => {
    if (accounts.length === 0) return null;
    const m = CAT_META[cat];
    return (
        <div className={`rounded-2xl border p-3 sm:p-4 ${m.box}`}>
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white">
                <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-lg sm:rounded-xl flex items-center justify-center text-white ${m.accent}`}>
                        {m.icon}
                    </span>
                    <h3 className="text-sm font-bold text-slate-800 truncate">{title}</h3>
                </div>
                <span className={`text-sm font-extrabold whitespace-nowrap ${dynamicColor && total < 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                    {money(total)}
                </span>
            </div>
            <div className="space-y-1.5">
                {accounts.map((acc, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white border border-slate-100 text-xs">
                        <div className="min-w-0">
                            <p className="font-semibold text-slate-800 break-words">{acc.accountName}</p>
                            {showNumberBranch && (acc.accountNumber || acc.accountBranch) && (
                                <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-x-2 flex-wrap">
                                    {acc.accountNumber && (
                                        <span className="flex items-center gap-1">
                                            <FiHash className="w-3 h-3" /> {acc.accountNumber}
                                        </span>
                                    )}
                                    {acc.accountBranch && (
                                        <span className="flex items-center gap-1">
                                            <FiMapPin className="w-3 h-3" /> {acc.accountBranch}
                                        </span>
                                    )}
                                </p>
                            )}
                        </div>
                        <p className={`font-extrabold whitespace-nowrap text-right ${dynamicColor ? (acc.amount < 0 ? 'text-rose-600' : 'text-emerald-600') : amountColor}`}>
                            {money(acc.amount)}
                            {acc.note && (
                                <span className={`block text-[10px] font-bold ${acc.noteColor || 'text-slate-500'}`}>{acc.note}</span>
                            )}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
};

// Ekta tab er pura layout: Hero + 3 ta stat card + 3 ta panel
const AccountTab = ({
    tone,
    icon,
    label,
    amount,
    note,
    noteCls,
    lines,
    cash,
    mobile,
    bank,
    panelNames,
    dynamicColor = false,
    amountColor,
    emptyText,
    isEmpty,
    children,
}) => (
    <div className="space-y-3 sm:space-y-4">
        <Hero tone={tone} icon={icon} label={label} amount={amount} note={note} noteCls={noteCls} lines={lines} />

        <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
            <StatCard cat="cash" amount={cash.total} count={cash.accounts.length} />
            <StatCard cat="mobile" amount={mobile.total} count={mobile.accounts.length} />
            <StatCard cat="bank" amount={bank.total} count={bank.accounts.length} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4 items-start">
            <DetailPanel cat="cash" title={panelNames[0]} accounts={cash.accounts} total={cash.total} showNumberBranch={false} dynamicColor={dynamicColor} amountColor={amountColor} />
            <DetailPanel cat="mobile" title={panelNames[1]} accounts={mobile.accounts} total={mobile.total} showNumberBranch dynamicColor={dynamicColor} amountColor={amountColor} />
            <DetailPanel cat="bank" title={panelNames[2]} accounts={bank.accounts} total={bank.total} showNumberBranch dynamicColor={dynamicColor} amountColor={amountColor} />
        </div>

        {children}

        {isEmpty && <EmptyBox text={emptyText} />}
    </div>
);

const NodeLabel = ({ label, align }) => (
    <div className={`${align} leading-tight`}>
        {label.split(' - ').map((part, index) => (
            <div key={index} className={index === 0 ? 'font-bold text-slate-700 text-[11px]' : 'text-[10px] text-slate-500'}>
                {index === 0 ? part : `(${part})`}
            </div>
        ))}
    </div>
);

const FlowDiagram = ({ fromNodes, toNodes, pairs }) => {
    if (pairs.length === 0) {
        return <div className="text-center py-10 text-slate-400 font-medium text-sm">No transfer flow to show!</div>;
    }

    const svgWidth = 640;
    const nodeCount = Math.max(fromNodes.length, toNodes.length, 1);
    const svgHeight = Math.max(220, nodeCount * 62 + 50);
    const leftX = 140;
    const rightX = svgWidth - 140;
    const maxAmount = Math.max(...pairs.map((p) => p.amount), 1);

    const getY = (index, total) => {
        if (total <= 1) return svgHeight / 2;
        const usableHeight = svgHeight - 60;
        return 30 + (usableHeight / (total - 1)) * index;
    };

    const fromYMap = {};
    fromNodes.forEach((node, i) => {
        fromYMap[node.key] = getY(i, fromNodes.length);
    });
    const toYMap = {};
    toNodes.forEach((node, i) => {
        toYMap[node.key] = getY(i, toNodes.length);
    });

    return (
        <div className="overflow-x-auto">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} width="100%" height={svgHeight} style={{ overflow: 'visible', minWidth: '520px' }}>
                {pairs.map((pair, idx) => {
                    const fromY = fromYMap[pair.fromKey];
                    const toY = toYMap[pair.toKey];
                    const strokeWidth = 2 + (pair.amount / maxAmount) * 8;
                    const color = FLOW_COLORS[idx % FLOW_COLORS.length];
                    const path = `M ${leftX} ${fromY} C ${leftX + 130} ${fromY}, ${rightX - 130} ${toY}, ${rightX} ${toY}`;
                    return (
                        <path key={idx} d={path} fill="none" stroke={color} strokeWidth={strokeWidth} strokeOpacity="0.55" strokeLinecap="round">
                            <title>{`${pair.fromLabel} → ${pair.toLabel}: ৳${pair.amount.toLocaleString()}`}</title>
                        </path>
                    );
                })}

                {fromNodes.map((node, i) => {
                    const y = getY(i, fromNodes.length);
                    return (
                        <g key={node.key}>
                            <circle cx={leftX} cy={y} r="5" fill="#4f46e5" />
                            <foreignObject x={leftX - 145} y={y - 25} width="135" height="55">
                                <NodeLabel label={node.label} align="text-right" />
                            </foreignObject>
                            <text x={leftX - 12} y={y + 10} textAnchor="end" fontSize="9" fill="#9ca3af">
                                ৳{node.total.toLocaleString()}
                            </text>
                        </g>
                    );
                })}

                {toNodes.map((node, i) => {
                    const y = getY(i, toNodes.length);
                    return (
                        <g key={node.key}>
                            <circle cx={rightX} cy={y} r="5" fill="#db2777" />
                            <foreignObject x={rightX + 12} y={y - 25} width="135" height="55">
                                <NodeLabel label={node.label} align="text-left" />
                            </foreignObject>
                            <text x={rightX + 12} y={y + 10} textAnchor="start" fontSize="9" fill="#9ca3af">
                                ৳{node.total.toLocaleString()}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
};

const hideScroll = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

// ======================= Main component =======================
const AccountBalance = () => {
    const [investments, setInvestments] = useState([]);
    const [adjustments, setAdjustments] = useState([]);
    const [incomes, setIncomes] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [routeExpenses, setRouteExpenses] = useState([]);
    const [transfers, setTransfers] = useState([]);
    const [purchasePays, setPurchasePays] = useState([]);
    const [returnPays, setReturnPays] = useState([]);
    const [bulkPays, setBulkPays] = useState([]);
    const [dmgPays, setDmgPays] = useState([]);
    const [dmgAdjPays, setDmgAdjPays] = useState([]);
    const [duePays, setDuePays] = useState([]);
    const [salesPays, setSalesPays] = useState([]);
    const [salesReturnPays, setSalesReturnPays] = useState([]);
    const [salesBulkPays, setSalesBulkPays] = useState([]);
    const [salesDmgPays, setSalesDmgPays] = useState([]);
    const [salesDuePays, setSalesDuePays] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState(null);
    const [activeParent, setActiveParent] = useState(null);
    const isFirstLoad = useRef(true);

    const [seenTime, setSeenTime] = useState(() => {
        try {
            return Number(localStorage.getItem('notifSeenTime')) || 0;
        } catch {
            return 0;
        }
    });
    const [showNotifications, setShowNotifications] = useState(false);
    const [notifVisible, setNotifVisible] = useState(false);
    const [notifPage, setNotifPage] = useState(1);
    const [notifSince, setNotifSince] = useState(0);

    // Investment + Adjustment + Income + Expense + Route Expense ডাটা fetch করা (silent background refresh সাপোর্ট করে)
    const fetchAllData = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [invRes, adjRes, incomeRes, expenseRes, routeExpenseRes, purchaseRes, transferRes, bulkRes, stockRes, dmgRes] = await Promise.all([
                fetch('http://localhost:5000/investment'),
                fetch('http://localhost:5000/adjustment'),
                fetch('http://localhost:5000/income'),
                fetch('http://localhost:5000/expense'),
                fetch('http://localhost:5000/routeExpense'),
                fetch('http://localhost:5000/purchase'),
                fetch('http://localhost:5000/transfer'),
                fetch('http://localhost:5000/purchase-bulk-return'),
                fetch('http://localhost:5000/stock-purchase'),
                fetch('http://localhost:5000/damage-return')
            ]);
            const invData = await invRes.json();
            const adjData = await adjRes.json();
            const incomeData = await incomeRes.json();
            const expenseData = await expenseRes.json();
            const routeExpenseData = await routeExpenseRes.json();
            const transferData = await transferRes.json();
            const purchaseData = await purchaseRes.json();
            const safePurchasePays = (Array.isArray(purchaseData) ? purchaseData : [])
                .filter((p) => (Number(p.paidAmount) || 0) > 0 && p.paymentMethod)
                .map((p) => {
                    const a = p.paymentAccount || {};
                    return {
                        _id: p._id,
                        createdAt: p.paymentEditedAt || p.paymentDate,
                        accountType: p.paymentMethod,
                        accountName: a.accountName || '',
                        bankName: a.bankName || '',
                        accountNumber: a.accountNumber || '',
                        accountBranch: a.accountBranch || '',
                        amount: Number(p.paidAmount) || 0,
                        isOut: (Number(p.payableAmount) || 0) >= 0,
                        company: withPhone(p.company, p.phone || p.companyContact),
                    };
                });

            const safeInv = Array.isArray(invData) ? invData : [];
            const safeAdj = Array.isArray(adjData) ? adjData : [];
            const safeIncome = Array.isArray(incomeData) ? incomeData : [];
            const safeExpense = Array.isArray(expenseData) ? expenseData : [];
            const safeRouteExpense = Array.isArray(routeExpenseData) ? routeExpenseData : [];
            const safeTransfer = Array.isArray(transferData) ? transferData : [];

            setInvestments(safeInv);
            setAdjustments(safeAdj);
            setIncomes(safeIncome);
            setExpenses(safeExpense);
            setRouteExpenses(safeRouteExpense);
            setTransfers(safeTransfer);
            setPurchasePays(safePurchasePays);

            const safeReturnPays = [];
            (Array.isArray(purchaseData) ? purchaseData : []).forEach((p) => {
                (p.returnHistory || []).forEach((ret) => {
                    const pay = ret.payment;
                    if (!pay || !(Number(pay.amount) > 0) || !pay.method) return;
                    const a = pay.account || {};
                    safeReturnPays.push({
                        _id: `${p._id}-${ret.returnId}`,
                        createdAt: ret.editedAt || ret.createdAt,
                        accountType: pay.method,
                        accountName: a.accountName || '',
                        bankName: a.bankName || '',
                        accountNumber: a.accountNumber || '',
                        accountBranch: a.accountBranch || '',
                        amount: Number(pay.amount) || 0,
                        company: withPhone(p.company, p.phone || p.companyContact),
                    });
                });
            });
            setReturnPays(safeReturnPays);

            const bulkRaw = await bulkRes.json().catch(() => []);
            const stockRaw = await stockRes.json().catch(() => []);
            const costMap = buildBatchCostMap(
                Array.isArray(stockRaw) ? stockRaw : [],
                Array.isArray(purchaseData) ? purchaseData : []
            );
            const safeBulkPays = [];
            (Array.isArray(bulkRaw) ? bulkRaw : []).forEach((r) => {
                const eff = getBulkReturnEffect(r, costMap);
                if (!eff) return;
                const a = r.payment.account || {};
                safeBulkPays.push({
                    _id: r._id,
                    createdAt: r.editedAt || r.createdAt,
                    accountType: r.payment.method,
                    accountName: a.accountName || '',
                    bankName: a.bankName || '',
                    accountNumber: a.accountNumber || '',
                    accountBranch: a.accountBranch || '',
                    amount: eff.total,
                    paid: eff.paid,
                    profit: eff.profit,
                    company: withPhone(r.company, r.phone || r.companyContact),
                });
            });
            setBulkPays(safeBulkPays);

            const dmgRaw = await dmgRes.json().catch(() => []);
            const safeDmgPays = [];
            const safeDmgAdj = [];
            (Array.isArray(dmgRaw) ? dmgRaw : []).forEach((r) => {
                const eff = getDamageReturnEffect(r);
                if (!eff) return;
                if (eff.noAccount) {
                    safeDmgAdj.push({
                        _id: r._id,
                        createdAt: r.approvedAt || r.editedAt || r.createdAt,
                        amount: eff.total,
                        profit: eff.profit,
                        company: withPhone(r.company, r.phone || r.companyContact),
                    });
                    return;
                }
                const a = r.payment.account || {};
                safeDmgPays.push({
                    _id: r._id,
                    createdAt: r.editedAt || r.createdAt,
                    accountType: r.payment.method,
                    accountName: a.accountName || '',
                    bankName: a.bankName || '',
                    accountNumber: a.accountNumber || '',
                    accountBranch: a.accountBranch || '',
                    amount: eff.total,
                    paid: eff.paid,
                    profit: eff.profit,
                    company: withPhone(r.company, r.phone || r.companyContact),
                });
            });
            setDmgPays(safeDmgPays);
            setDmgAdjPays(safeDmgAdj);

            const dueRaw = await fetch('http://localhost:5000/purchase-due-payment')
                .then((r) => r.json())
                .catch(() => []);
            const safeDuePays = (Array.isArray(dueRaw) ? dueRaw : [])
                .filter((p) => (Number(p.amount) || 0) > 0 && p.paymentMethod)
                .map((p) => {
                    const a = p.paymentAccount || {};
                    return {
                        _id: p._id,
                        accountType: p.paymentMethod,
                        accountName: a.accountName || '',
                        bankName: a.bankName || '',
                        accountNumber: a.accountNumber || '',
                        accountBranch: a.accountBranch || '',
                        amount: Number(p.amount) || 0,
                        isGet: accBalIsGetDue(p),
                        company: withPhone(p.company, p.companyContact || p.phone),
                    };
                });
            setDuePays(safeDuePays);

            const salesRaw = await fetch('http://localhost:5000/sales')
                .then((r) => r.json())
                .catch(() => []);
            const safeSalesPays = (Array.isArray(salesRaw) ? salesRaw : [])
                .filter((s) => s.status === 'Delivered' && (Number(s.paidAmount) || 0) > 0 && s.paymentMethod)
                .map((s) => {
                    const a = s.paymentAccount || {};
                    return {
                        _id: s._id,
                        createdAt: s.deliveredAt || s.createdAt,
                        accountType: s.paymentMethod,
                        accountName: a.accountName || '',
                        bankName: a.bankName || '',
                        accountNumber: a.accountNumber || '',
                        accountBranch: a.accountBranch || '',
                        amount: Number(s.paidAmount) || 0,
                        isOut: (Number(s.payableAmount) || 0) < 0,
                        company: withPhone(s.customer, s.phone),
                    };
                });
            setSalesPays(safeSalesPays);

            const safeSalesReturnPays = [];
            (Array.isArray(salesRaw) ? salesRaw : []).forEach((s) => {
                (s.returnHistory || []).forEach((ret) => {
                    const pay = ret.payment;
                    if (!pay || !(Number(pay.amount) > 0) || !pay.method) return;
                    const a = pay.account || {};
                    safeSalesReturnPays.push({
                        _id: `${s._id}-${ret.returnId}`,
                        createdAt: ret.editedAt || ret.createdAt,
                        accountType: pay.method,
                        accountName: a.accountName || '',
                        bankName: a.bankName || '',
                        accountNumber: a.accountNumber || '',
                        accountBranch: a.accountBranch || '',
                        amount: Number(pay.amount) || 0,
                        company: withPhone(s.customer, s.phone),
                    });
                });
            });
            setSalesReturnPays(safeSalesReturnPays);

            const salesBulkRaw = await fetch('http://localhost:5000/sales-bulk-return')
                .then((r) => r.json())
                .catch(() => []);
            const safeSalesBulkPays = [];
            (Array.isArray(salesBulkRaw) ? salesBulkRaw : []).forEach((r) => {
                const pay = r.payment;
                if (!pay || !(Number(pay.amount) > 0) || !pay.method) return;
                const a = pay.account || {};
                safeSalesBulkPays.push({
                    _id: r._id,
                    createdAt: r.editedAt || r.createdAt,
                    accountType: pay.method,
                    accountName: a.accountName || '',
                    bankName: a.bankName || '',
                    accountNumber: a.accountNumber || '',
                    accountBranch: a.accountBranch || '',
                    amount: Number(pay.amount) || 0,
                    company: withPhone(r.customer, r.phone),
                });
            });
            setSalesBulkPays(safeSalesBulkPays);

            const salesDmgRaw = await fetch('http://localhost:5000/sales-damage')
                .then((r) => r.json())
                .catch(() => []);
            const safeSalesDmgPays = [];
            (Array.isArray(salesDmgRaw) ? salesDmgRaw : []).forEach((d) => {
                if (!d.customerId) return;
                const pay = d.payment;
                if (!pay || !(Number(pay.amount) > 0) || !pay.method) return;
                const a = pay.account || {};
                safeSalesDmgPays.push({
                    _id: d._id,
                    createdAt: d.editedAt || d.createdAt,
                    accountType: pay.method,
                    accountName: a.accountName || '',
                    bankName: a.bankName || '',
                    accountNumber: a.accountNumber || '',
                    accountBranch: a.accountBranch || '',
                    amount: Number(pay.amount) || 0,
                    company: withPhone(d.customer, d.phone),
                });
            });
            setSalesDmgPays(safeSalesDmgPays);

            const salesDueRaw = await fetch('http://localhost:5000/sales-due-payment')
                .then((r) => r.json())
                .catch(() => []);
            const safeSalesDuePays = (Array.isArray(salesDueRaw) ? salesDueRaw : [])
                .filter((p) => (Number(p.amount) || 0) > 0 && p.paymentMethod)
                .map((p) => {
                    const a = p.paymentAccount || {};
                    return {
                        _id: p._id,
                        accountType: p.paymentMethod,
                        accountName: a.accountName || '',
                        bankName: a.bankName || '',
                        accountNumber: a.accountNumber || '',
                        accountBranch: a.accountBranch || '',
                        amount: Number(p.amount) || 0,
                        isGet: !accBalIsPaySalesDue(p),
                        company: withPhone(p.customer, p.customerContact || p.phone),
                    };
                });
            setSalesDuePays(safeSalesDuePays);
        } catch (error) {
            console.error('Error fetching balance data:', error);
        } finally {
            setRefreshing(false);
            if (isFirstLoad.current) {
                setLoading(false);
                isFirstLoad.current = false;
            }
        }
    }, []);

    useEffect(() => {
        fetchAllData();
        const intervalId = setInterval(fetchAllData, POLL_INTERVAL);
        return () => clearInterval(intervalId);
    }, [fetchAllData]);

    // OpeningInvestment.jsx এর মতোই remaining amount হিসাব (Deposit/Withdraw ধরে)
    const getRemainingAmount = (investment) => {
        const relatedAdjustments = adjustments.filter(adj => adj.adjustmentID === investment._id);
        const totalDeposit = relatedAdjustments
            .filter(adj => adj.mode === 'Deposit')
            .reduce((sum, adj) => sum + Number(adj.amount || 0), 0);
        const totalWithdraw = relatedAdjustments
            .filter(adj => adj.mode === 'Withdraw')
            .reduce((sum, adj) => sum + Number(adj.amount || 0), 0);
        return Number(investment.amount || 0) + totalDeposit - totalWithdraw;
    };

    // accountType কে normalize করে Cash / Mobile Banking / Bank -- তিনটা ক্যাটাগরিতে ভাগ করা
    const getCategory = (accountType = '') => {
        const type = accountType.toLowerCase();
        if (type.includes('cash')) return 'cash';
        if (type.includes('mobile')) return 'mobile';
        if (type.includes('bank')) return 'bank';
        return 'others';
    };

    // TransferForm এ ব্যবহৃত label এর সাথে মিলানোর জন্য (Transfer From/To match করতে লাগবে)
    const getAccountLabel = (acc) => {
        if (acc.accountType === 'Cash') return 'Cash';
        if (acc.accountType === 'Mobile Banking') {
            return `${acc.accountName} (${acc.accountNumber})`;
        }
        if (acc.accountType === 'Bank') {
            return `${acc.bankName} - ${acc.accountNumber} (${acc.accountBranch || 'Main'})`;
        }
        return acc.accountNumber || acc.accountType;
    };

    // একই Account Name + Account No + Branch হলে সেগুলোর amount যোগ করে একটা row বানানো (Investment এর জন্য)
    const groupByAccount = (category) => {
        const grouped = {};
        investments.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const accountName = item.accountName || item.bankName || 'Cash';
            const accountNumber = item.accountNumber || '';
            const accountBranch = item.accountBranch || '';
            const key = `${accountName}||${accountNumber}||${accountBranch}`;

            if (!grouped[key]) {
                grouped[key] = { accountName, accountNumber, accountBranch, amount: 0 };
            }
            grouped[key].amount += getRemainingAmount(item);
        });
        return Object.values(grouped).sort((a, b) => b.amount - a.amount);
    };

    // একই ধরনের গ্রুপিং — কিন্তু Income/Expense/Route Expense লিস্টের জন্য (সরাসরি amount যোগ হবে, কোনো adjustment নেই)
    const groupTransactionsByAccount = (list, category) => {
        const grouped = {};
        list.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const accountName = item.accountName || item.bankName || 'Cash';
            const accountNumber = item.accountNumber || '';
            const accountBranch = item.accountBranch || '';
            const key = `${accountName}||${accountNumber}||${accountBranch}`;

            if (!grouped[key]) {
                grouped[key] = { accountName, accountNumber, accountBranch, amount: 0 };
            }
            grouped[key].amount += Number(item.amount) || 0;
        });
        return Object.values(grouped).sort((a, b) => b.amount - a.amount);
    };

    // ---- Account-wise Net Remaining Balance (Investment + Income - Expense - Route Expense ...), একই account key দিয়ে গ্রুপ করা ----
    const groupNetRemainingByAccount = (category) => {
        const grouped = {};

        const ensureKey = (item) => {
            const accountName = item.accountName || item.bankName || 'Cash';
            const accountNumber = item.accountNumber || '';
            const accountBranch = item.accountBranch || '';
            const key = `${accountName}||${accountNumber}||${accountBranch}`;
            if (!grouped[key]) {
                grouped[key] = { accountName, accountNumber, accountBranch, amount: 0 };
            }
            return key;
        };

        investments.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += getRemainingAmount(item);
        });

        incomes.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += Number(item.amount) || 0;
        });

        expenses.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount -= Number(item.amount) || 0;
        });

        routeExpenses.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount -= Number(item.amount) || 0;
        });

        purchasePays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += item.isOut ? -item.amount : item.amount;
        });

        returnPays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += item.amount;
        });

        bulkPays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += item.amount;
        });

        dmgPays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += item.amount;
        });

        duePays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += item.isGet ? item.amount : -item.amount;
        });

        salesPays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += item.isOut ? -item.amount : item.amount;
        });

        salesReturnPays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount -= item.amount;
        });

        salesDuePays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount += item.isGet ? item.amount : -item.amount;
        });

        salesDmgPays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount -= item.amount;
        });

        salesBulkPays.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const key = ensureKey(item);
            grouped[key].amount -= item.amount;
        });

        // Transfer এর effect: source account থেকে minus, destination account এ plus
        const resolveTransferAccountItem = (type, label) => {
            if (label === 'Cash') {
                return investments.find(inv => getCategory(inv.accountType) === 'cash') || { accountName: 'Cash', accountNumber: '', accountBranch: '' };
            }
            return investments.find(inv => inv.accountType === type && getAccountLabel(inv) === label) || null;
        };

        transfers.forEach((item) => {
            const amount = Number(item.amount) || 0;

            if (getCategory(item.transferFrom) === category) {
                const accItem = resolveTransferAccountItem(item.transferFrom, item.fromAccount);
                if (accItem) {
                    const key = ensureKey(accItem);
                    grouped[key].amount -= amount;
                }
            }

            if (getCategory(item.transferTo) === category) {
                const accItem = resolveTransferAccountItem(item.transferTo, item.toAccount);
                if (accItem) {
                    const key = ensureKey(accItem);
                    grouped[key].amount += amount;
                }
            }
        });

        return Object.values(grouped).sort((a, b) => b.amount - a.amount);
    };

    const sumOf = (accounts) => accounts.reduce((sum, acc) => sum + acc.amount, 0);

    // 3 ta category ke {accounts,total} object e bhange dey
    const triple = (build) => {
        const mk = (cat) => {
            const accounts = build(cat);
            return { accounts, total: sumOf(accounts) };
        };
        return { cash: mk('cash'), mobile: mk('mobile'), bank: mk('bank') };
    };

    // ---- Investment (Accounts tab) breakdown ----
    const acc = triple(groupByAccount);
    const grandTotal = acc.cash.total + acc.mobile.total + acc.bank.total;

    // ---- Income ----
    const inc = triple((c) => groupTransactionsByAccount(incomes, c));
    const incomeGrandTotal = inc.cash.total + inc.mobile.total + inc.bank.total;

    // ---- Expense ----
    const exp = triple((c) => groupTransactionsByAccount(expenses, c));
    const expenseGrandTotal = exp.cash.total + exp.mobile.total + exp.bank.total;

    // ---- Route Expense ----
    const rexp = triple((c) => groupTransactionsByAccount(routeExpenses, c));
    const routeExpenseGrandTotal = rexp.cash.total + rexp.mobile.total + rexp.bank.total;

    const transferGrandTotal = transfers.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    // ---- Purchase (signed: paid = minus, received = plus) ----
    const purchaseSigned = purchasePays.map((p) => ({ ...p, amount: p.isOut ? -p.amount : p.amount }));
    const pur = triple((c) => groupTransactionsByAccount(purchaseSigned, c));
    const purchaseNetTotal = pur.cash.total + pur.mobile.total + pur.bank.total;
    const purchasePaidTotal = purchasePays.filter((p) => p.isOut).reduce((s, p) => s + p.amount, 0);
    const purchaseReceivedTotal = purchasePays.filter((p) => !p.isOut).reduce((s, p) => s + p.amount, 0);

    // ---- Purchase Return (company theke asha taka) ----
    const ret = triple((c) => groupTransactionsByAccount(returnPays, c));
    const returnGrandTotal = ret.cash.total + ret.mobile.total + ret.bank.total;

    // ---- Bulk / Damage Return grouping (payment +/- profit/loss) ----
    const groupPaidProfitByAccount = (list, category) => {
        const fmtN = (n) => Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });
        const grouped = {};
        list.forEach((item) => {
            if (getCategory(item.accountType) !== category) return;
            const accountName = item.accountName || item.bankName || 'Cash';
            const accountNumber = item.accountNumber || '';
            const accountBranch = item.accountBranch || '';
            const key = `${accountName}||${accountNumber}||${accountBranch}`;
            if (!grouped[key]) {
                grouped[key] = { accountName, accountNumber, accountBranch, amount: 0, paid: 0, profit: 0 };
            }
            grouped[key].amount += item.amount;
            grouped[key].paid += item.paid;
            grouped[key].profit += item.profit;
        });
        return Object.values(grouped)
            .map((g) => {
                const profit = Math.round(g.profit * 100) / 100;
                return {
                    ...g,
                    profit,
                    note: profit !== 0 ? `(${fmtN(g.paid)}${profit > 0 ? '+' : '-'}${fmtN(Math.abs(profit))})` : '',
                    noteColor: profit > 0 ? 'text-emerald-500' : 'text-rose-500',
                };
            })
            .sort((a, b) => b.amount - a.amount);
    };

    const bulk = triple((c) => groupPaidProfitByAccount(bulkPays, c));
    const bulkGrandTotal = bulk.cash.total + bulk.mobile.total + bulk.bank.total;
    const bulkPaidTotal = bulkPays.reduce((s, i) => s + i.paid, 0);
    const bulkProfitTotal = Math.round(bulkPays.reduce((s, i) => s + i.profit, 0) * 100) / 100;

    const dmg = triple((c) => groupPaidProfitByAccount(dmgPays, c));
    const dmgAdjTotal = Math.round(dmgAdjPays.reduce((s, i) => s + i.amount, 0) * 100) / 100;
    const dmgGrandTotal = dmg.cash.total + dmg.mobile.total + dmg.bank.total + dmgAdjTotal;
    const dmgPaidTotal = dmgPays.reduce((s, i) => s + i.paid, 0);
    const dmgProfitTotal = Math.round((dmgPays.reduce((s, i) => s + i.profit, 0) + dmgAdjPays.reduce((s, i) => s + i.profit, 0)) * 100) / 100;

    // ---- Purchase Due Payment (Get = plus, Pay = minus) ----
    const dueSigned = duePays.map((p) => ({ ...p, amount: p.isGet ? p.amount : -p.amount }));
    const due = triple((c) => groupTransactionsByAccount(dueSigned, c));
    const dueNetTotal = due.cash.total + due.mobile.total + due.bank.total;
    const dueGetTotal = duePays.filter((p) => p.isGet).reduce((s, p) => s + p.amount, 0);
    const duePayTotal = duePays.filter((p) => !p.isGet).reduce((s, p) => s + p.amount, 0);

    // ---- Sales (Wholesale) (received = plus, paid = minus) ----
    const salesSigned = salesPays.map((p) => ({ ...p, amount: p.isOut ? -p.amount : p.amount }));
    const sal = triple((c) => groupTransactionsByAccount(salesSigned, c));
    const salesNetTotal = sal.cash.total + sal.mobile.total + sal.bank.total;
    const salesReceivedTotal = salesPays.filter((p) => !p.isOut).reduce((s, p) => s + p.amount, 0);
    const salesPaidTotal = salesPays.filter((p) => p.isOut).reduce((s, p) => s + p.amount, 0);

    // ---- Sales Return (customer ke dewa taka, account theke minus) ----
    const salesReturnSigned = salesReturnPays.map((p) => ({ ...p, amount: -p.amount }));
    const sret = triple((c) => groupTransactionsByAccount(salesReturnSigned, c));
    const salesReturnPaidTotal = salesReturnPays.reduce((s, p) => s + p.amount, 0);

    // ---- Sales Bulk Return ----
    const salesBulkSigned = salesBulkPays.map((p) => ({ ...p, amount: -p.amount }));
    const sbulk = triple((c) => groupTransactionsByAccount(salesBulkSigned, c));
    const salesBulkPaidTotal = salesBulkPays.reduce((s, p) => s + p.amount, 0);

    // ---- Sales Damage Return ----
    const salesDmgSigned = salesDmgPays.map((p) => ({ ...p, amount: -p.amount }));
    const sdmg = triple((c) => groupTransactionsByAccount(salesDmgSigned, c));
    const salesDmgPaidTotal = salesDmgPays.reduce((s, p) => s + p.amount, 0);

    // ---- Sales Due Payment (Get = plus, Pay = minus) ----
    const salesDueSigned = salesDuePays.map((p) => ({ ...p, amount: p.isGet ? p.amount : -p.amount }));
    const sdue = triple((c) => groupTransactionsByAccount(salesDueSigned, c));
    const salesDueNetTotal = sdue.cash.total + sdue.mobile.total + sdue.bank.total;
    const salesDueGetTotal = salesDuePays.filter((p) => p.isGet).reduce((s, p) => s + p.amount, 0);
    const salesDuePayTotal = salesDuePays.filter((p) => !p.isGet).reduce((s, p) => s + p.amount, 0);

    // ---- Flow Data: kon account theke kon account e koto taka gese ----
    const getFlowData = () => {
        const pairs = {};
        const fromNodesMap = {};
        const toNodesMap = {};

        transfers.forEach((item) => {
            const fromLabel = item.fromAccount || item.transferFrom || 'Cash';
            const toLabel = item.toAccount || item.transferTo || 'Cash';
            const amount = Number(item.amount) || 0;
            const fromKey = `${item.transferFrom || 'Others'}::${fromLabel}`;
            const toKey = `${item.transferTo || 'Others'}::${toLabel}`;
            const pairKey = `${fromKey}=>${toKey}`;

            if (!pairs[pairKey]) {
                pairs[pairKey] = { fromKey, toKey, fromLabel, toLabel, amount: 0 };
            }
            pairs[pairKey].amount += amount;

            if (!fromNodesMap[fromKey]) fromNodesMap[fromKey] = { key: fromKey, label: fromLabel, total: 0 };
            fromNodesMap[fromKey].total += amount;

            if (!toNodesMap[toKey]) toNodesMap[toKey] = { key: toKey, label: toLabel, total: 0 };
            toNodesMap[toKey].total += amount;
        });

        return {
            pairs: Object.values(pairs).sort((a, b) => b.amount - a.amount),
            fromNodes: Object.values(fromNodesMap).sort((a, b) => b.total - a.total),
            toNodes: Object.values(toNodesMap).sort((a, b) => b.total - a.total),
        };
    };

    const flowData = getFlowData();

    // ---- Notification Bell er jonno unread count ----
    // Database er data theke latest 30 ta notification (notun upore)
    const oidTime = (id) => (/^[0-9a-f]{24}$/i.test(String(id)) ? parseInt(String(id).slice(0, 8), 16) * 1000 : 0);
    const getTs = (o) => {
        const c = o?.createdAt ? Date.parse(o.createdAt) : NaN;
        return !isNaN(c) ? c : oidTime(o?._id);
    };
    const getAccName = (item) => item.accountName || item.bankName || 'Cash';
    const getAccNum = (item) => item.accountNumber || '';

    const notifications = [
        ...investments.map((item) => ({
            id: `accounts-${item._id}`,
            tab: 'Account',
            accountNumber: getAccNum(item),
            accountName: getAccName(item),
            amount: Number(item.amount) || 0,
            isPositive: true,
            isTransfer: false,
            time: getTs(item),
        })),
        ...adjustments.map((item) => {
            const relatedInv = investments.find((inv) => inv._id === item.adjustmentID);
            return {
                id: `adjustment-${item._id}`,
                tab: 'Adjustment',
                accountNumber: relatedInv ? getAccNum(relatedInv) : '',
                accountName: relatedInv ? getAccName(relatedInv) : 'Cash',
                amount: Number(item.amount) || 0,
                isPositive: item.mode === 'Deposit',
                isTransfer: false,
                time: getTs(item),
            };
        }),
        ...incomes.map((item) => ({
            id: `income-${item._id}`,
            tab: 'Income',
            accountNumber: getAccNum(item),
            accountName: getAccName(item),
            amount: Number(item.amount) || 0,
            isPositive: true,
            isTransfer: false,
            time: getTs(item),
        })),
        ...expenses.map((item) => ({
            id: `expense-${item._id}`,
            tab: 'Expense',
            accountNumber: getAccNum(item),
            accountName: getAccName(item),
            amount: Number(item.amount) || 0,
            isPositive: false,
            isTransfer: false,
            time: getTs(item),
        })),
        ...routeExpenses.map((item) => ({
            id: `routeExpense-${item._id}`,
            tab: 'Route Expense',
            accountNumber: getAccNum(item),
            accountName: getAccName(item),
            amount: Number(item.amount) || 0,
            isPositive: false,
            isTransfer: false,
            time: getTs(item),
        })),
        ...purchasePays.map((item) => ({
            id: `purchase-${item._id}`,
            tab: 'Purchase',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: item.amount,
            isPositive: !item.isOut,
            isTransfer: false,
            time: getTs(item),
        })),
        ...returnPays.map((item) => ({
            id: `purchaseReturn-${item._id}`,
            tab: 'Purchase Return',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: item.amount,
            isPositive: true,
            isTransfer: false,
            time: getTs(item),
        })),
        ...bulkPays.map((item) => ({
            id: `purchaseBulkReturn-${item._id}`,
            tab: 'Bulk Return',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: Math.abs(item.amount),
            isPositive: item.amount >= 0,
            isTransfer: false,
            time: getTs(item),
        })),
        ...dmgPays.map((item) => ({
            id: `purchaseDamageReturn-${item._id}`,
            tab: 'Damage Return',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: Math.abs(item.amount),
            isPositive: item.amount >= 0,
            isTransfer: false,
            time: getTs(item),
        })),
        ...duePays.map((item) => ({
            id: `purchaseDue-${item._id}`,
            tab: item.isGet ? 'Due Payment (Get)' : 'Due Payment (Pay)',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: item.amount,
            isPositive: item.isGet,
            isTransfer: false,
            time: getTs(item),
        })),
        ...salesPays.map((item) => ({
            id: `sales-${item._id}`,
            tab: 'Sales',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: item.amount,
            isPositive: !item.isOut,
            isTransfer: false,
            time: getTs(item),
        })),
        ...salesReturnPays.map((item) => ({
            id: `salesReturn-${item._id}`,
            tab: 'Sales Return',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: item.amount,
            isPositive: false,
            isTransfer: false,
            time: getTs(item),
        })),
        ...salesBulkPays.map((item) => ({
            id: `salesBulkReturn-${item._id}`,
            tab: 'Sales Bulk Return',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: item.amount,
            isPositive: false,
            isTransfer: false,
            time: getTs(item),
        })),
        ...salesDuePays.map((item) => ({
            id: `salesDue-${item._id}`,
            tab: item.isGet ? 'Sales Due (Get)' : 'Sales Due (Pay)',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: item.amount,
            isPositive: item.isGet,
            isTransfer: false,
            time: getTs(item),
        })),
        ...salesDmgPays.map((item) => ({
            id: `salesDamageReturn-${item._id}`,
            tab: 'Sales Damage Return',
            accountNumber: getAccNum(item),
            accountName: `${item.company || ''} - ${getAccName(item)}`,
            amount: item.amount,
            isPositive: false,
            isTransfer: false,
            time: getTs(item),
        })),
        ...dmgAdjPays.map((item) => ({
            id: `purchaseDamageReturnAdj-${item._id}`,
            tab: 'Damage Return',
            accountNumber: '',
            accountName: `${item.company || ''} - Profit/Loss (No Account)`,
            amount: Math.abs(item.amount),
            isPositive: item.amount >= 0,
            isTransfer: false,
            time: getTs(item),
        })),
        ...transfers.map((item) => ({
            id: `transfer-${item._id}`,
            tab: 'Transfer',
            fromLabel: item.fromAccount || item.transferFrom || 'Cash',
            toLabel: item.toAccount || item.transferTo || 'Cash',
            amount: Number(item.amount) || 0,
            isTransfer: true,
            time: getTs(item),
        })),
    ]
        .filter((n) => n.time >= Date.now() - 30 * 24 * 60 * 60 * 1000)
        .sort((a, b) => b.time - a.time);

    const unreadCount = notifications.filter((n) => n.time > seenTime).length;

    const notifTotalPages = Math.ceil(notifications.length / 30) || 1;
    const notifSafePage = Math.min(notifPage, notifTotalPages);
    const notifPageItems = notifications.slice((notifSafePage - 1) * 30, notifSafePage * 30);

    const openNotifications = () => {
        setNotifPage(1);
        setNotifSince(seenTime);
        setShowNotifications(true);
        setTimeout(() => setNotifVisible(true), 10);
        const latest = Math.max(0, ...notifications.map((n) => n.time));
        setSeenTime(latest);
        try {
            localStorage.setItem('notifSeenTime', String(latest));
        } catch (error) {
            console.error(error);
        }
    };

    const closeNotifications = () => {
        setNotifVisible(false);
        setTimeout(() => setShowNotifications(false), 250);
    };

    const formatNotifTime = (date) => {
        try {
            return new Date(date).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
        } catch {
            return '';
        }
    };

    // ---- Total Remaining Balance ----
    const totalRemainingBalance =
        (grandTotal + incomeGrandTotal) - (expenseGrandTotal + routeExpenseGrandTotal) +
        purchasePays.reduce((s, i) => s + (i.isOut ? -i.amount : i.amount), 0) +
        returnPays.reduce((s, i) => s + i.amount, 0) +
        bulkPays.reduce((s, i) => s + i.amount, 0) +
        dmgPays.reduce((s, i) => s + i.amount, 0) +
        dmgAdjPays.reduce((s, i) => s + i.amount, 0) +
        duePays.reduce((s, i) => s + (i.isGet ? i.amount : -i.amount), 0) +
        salesPays.reduce((s, i) => s + (i.isOut ? -i.amount : i.amount), 0) -
        salesReturnPays.reduce((s, i) => s + i.amount, 0) -
        salesBulkPays.reduce((s, i) => s + i.amount, 0) -
        salesDmgPays.reduce((s, i) => s + i.amount, 0) +
        salesDuePays.reduce((s, i) => s + (i.isGet ? i.amount : -i.amount), 0);

    // ---- Account-wise Net Remaining Balance breakdown ----
    const rem = triple(groupNetRemainingByAccount);
    const remainingEmpty = rem.cash.accounts.length === 0 && rem.mobile.accounts.length === 0 && rem.bank.accounts.length === 0;

    if (loading) {
        return (
            <div className="min-h-screen p-3 sm:p-5 md:p-8">
                <div className="max-w-[1600px] mx-auto space-y-3 sm:space-y-4" aria-busy="true">
                    <div className="h-20 rounded-2xl bg-slate-100 animate-pulse" />
                    <div className="h-28 rounded-2xl bg-slate-100 animate-pulse" />
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="h-16 sm:h-24 rounded-xl bg-slate-100 animate-pulse" />
                        ))}
                    </div>
                    <div className="h-40 rounded-2xl bg-slate-100 animate-pulse" />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            {/* Notifications Modal */}
            {showNotifications && (
                <div
                    className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 transition-all duration-300 ${notifVisible ? 'bg-black/40 opacity-100' : 'bg-black/0 opacity-0'}`}
                    onClick={closeNotifications}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh] transform transition-all duration-300 ${notifVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
                    >
                        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-slate-200 bg-brand-50/60">
                            <div className="min-w-0">
                                <h3 className="text-base font-bold text-slate-800">Notifications</h3>
                                <p className="text-xs text-slate-500">শেষ ৩০ দিনের transaction ও update ({notifications.length}টি)</p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={closeNotifications}
                                className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 sm:p-4 space-y-1.5 overflow-y-auto">
                            {notifications.length === 0 ? (
                                <div className="text-center py-10 text-slate-400 font-medium text-sm">No notifications yet!</div>
                            ) : (
                                notifPageItems.map((n) => (
                                    <div key={n.id} className={`flex items-start gap-3 p-2.5 sm:p-3 rounded-xl border ${n.time > notifSince ? 'bg-amber-50 border-amber-300 border-l-4 border-l-amber-500 ring-1 ring-amber-200' : 'bg-slate-50 border-slate-100'}`}>
                                        <div className="w-[84px] sm:w-28 shrink-0">
                                            {n.time > notifSince && (
                                                <span className="inline-block mb-1 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold uppercase">New</span>
                                            )}
                                            <p className="text-[10px] font-bold text-brand-700 uppercase tracking-wide leading-tight">{n.tab}</p>
                                            <p className="text-[10px] text-slate-400 mt-0.5">{formatNotifTime(n.time)}</p>
                                        </div>
                                        {n.isTransfer ? (
                                            <div className="min-w-0 flex-1 text-xs font-semibold text-slate-700 space-y-0.5">
                                                <div className="truncate">{n.fromLabel}</div>
                                                <FiArrowRight className="w-3 h-3 text-slate-400 rotate-90" />
                                                <div className="truncate">{n.toLabel}</div>
                                            </div>
                                        ) : (
                                            <div className="min-w-0 flex-1">
                                                {(() => {
                                                    // "Name (phone) - Account" কে ভেঙে: Name - Account, নিচে (phone)
                                                    const m = String(n.accountName || '').match(/^(.*?)\s*\(([^()]*)\)\s*(?:-\s*(.*))?$/);
                                                    const title = m ? `${m[1]}${m[3] ? ` - ${m[3]}` : ''}` : n.accountName;
                                                    const phone = m ? m[2] : '';
                                                    return (
                                                        <>
                                                            <p className="font-bold text-slate-800 text-[13px] break-words leading-tight">{title}</p>
                                                            {phone && <p className="text-[11px] text-slate-500 mt-0.5 leading-tight">({phone})</p>}
                                                        </>
                                                    );
                                                })()}
                                                {n.accountNumber && (
                                                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                                                        <FiHash className="w-3 h-3 shrink-0" /> {n.accountNumber}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                        <div className="text-right shrink-0">
                                            {n.isTransfer ? (
                                                <span className="font-extrabold text-brand-700 text-[13px] whitespace-nowrap">৳{n.amount.toLocaleString()}</span>
                                            ) : (
                                                <span className={`font-extrabold text-[13px] whitespace-nowrap ${n.isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                    {n.isPositive ? '+' : '-'}৳{n.amount.toLocaleString()}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                        {notifications.length > 0 && (
                            <div className="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
                                <span className="text-xs text-slate-500">
                                    Page <b className="text-slate-700">{notifSafePage}</b> of <b className="text-slate-700">{notifTotalPages}</b>
                                </span>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setNotifPage(notifSafePage - 1)}
                                        disabled={notifSafePage === 1}
                                        className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer"
                                    >
                                        Previous
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNotifPage(notifSafePage + 1)}
                                        disabled={notifSafePage === notifTotalPages}
                                        className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className="max-w-[1600px] mx-auto space-y-3 sm:space-y-4">
                {/* Header */}
                <Card className="p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <IoWalletOutline size={18} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-2xl font-bold text-slate-800 leading-tight">Account Balance</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Cash, Mobile Banking ও Bank balance এর live overview
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline-flex items-center gap-2 px-3 h-10 bg-emerald-50 border border-emerald-100 text-emerald-600 font-semibold text-xs rounded-xl">
                            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            Live
                        </span>
                        <button
                            type="button"
                            onClick={() => fetchAllData(true)}
                            aria-label="Refresh"
                            className="h-9 w-9 sm:h-10 sm:w-10 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                            <FaSyncAlt size={12} className={refreshing ? 'animate-spin' : ''} />
                        </button>
                        <button
                            type="button"
                            onClick={openNotifications}
                            aria-label="Notifications"
                            className="relative h-9 w-9 sm:h-10 sm:w-10 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-700 hover:bg-brand-50 cursor-pointer"
                        >
                            <FiBell className="w-4 h-4 sm:w-5 sm:h-5" />
                            {unreadCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-rose-500 text-white text-[10px] font-bold rounded-full">
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                            )}
                        </button>
                    </div>
                </Card>

                {/* Total Remaining Balance */}
                <Hero
                    tone="fuchsia"
                    icon={<IoWalletOutline />}
                    label="Total Remaining Balance"
                    amount={totalRemainingBalance}
                    lines={[
                        { icon: <FiLayers className="w-3.5 h-3.5" />, text: `Accounts: ${money(grandTotal)}` },
                        { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `+ Income: ${money(incomeGrandTotal)}`, cls: 'text-emerald-200' },
                        { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `- Expense: ${money(expenseGrandTotal)}`, cls: 'text-rose-200' },
                        { icon: <FaRoute className="w-3.5 h-3.5" />, text: `- Route Expense: ${money(routeExpenseGrandTotal)}`, cls: 'text-rose-200' },
                    ]}
                />

                {/* Account-wise Remaining Balance */}
                <div className="space-y-3 sm:space-y-4">
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                        <StatCard cat="cash" amount={rem.cash.total} count={rem.cash.accounts.length} />
                        <StatCard cat="mobile" amount={rem.mobile.total} count={rem.mobile.accounts.length} />
                        <StatCard cat="bank" amount={rem.bank.total} count={rem.bank.accounts.length} />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4 items-start">
                        <DetailPanel cat="cash" title="Cash Wise Remaining" accounts={rem.cash.accounts} total={rem.cash.total} showNumberBranch={false} dynamicColor />
                        <DetailPanel cat="mobile" title="Mobile Banking Wise Remaining" accounts={rem.mobile.accounts} total={rem.mobile.total} showNumberBranch dynamicColor />
                        <DetailPanel cat="bank" title="Bank Wise Remaining" accounts={rem.bank.accounts} total={rem.bank.total} showNumberBranch dynamicColor />
                    </div>

                    {remainingEmpty && <EmptyBox text="No account-wise remaining balance data found yet!" />}
                </div>

                {/* Parent / Child Tab Switcher */}
                <Card className="p-1.5 sm:p-2 space-y-1.5 sm:space-y-2">
                    <div className={`flex gap-1.5 sm:gap-2 overflow-x-auto ${hideScroll}`}>
                        {TABS.map((parent) => {
                            const isOpen = activeParent === parent.key;
                            const hasActiveChild = parent.children.some((c) => c.key === activeTab);
                            const on = isOpen || hasActiveChild;
                            return (
                                <button
                                    key={parent.key}
                                    type="button"
                                    onClick={() => {
                                        if (isOpen) {
                                            setActiveParent(null);
                                            setActiveTab(null);
                                        } else {
                                            setActiveParent(parent.key);
                                            if (!hasActiveChild) setActiveTab(parent.children[0].key);
                                        }
                                    }}
                                    className={`shrink-0 flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 h-10 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer transition ${on
                                        ? 'bg-brand-600 text-white'
                                        : 'text-slate-600 bg-slate-50 border border-slate-200 hover:bg-brand-50'
                                        }`}
                                >
                                    {parent.icon}
                                    {parent.label}
                                    <FiChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                                </button>
                            );
                        })}
                    </div>

                    {TABS.filter((p) => p.key === activeParent).map((parent) => (
                        <div key={parent.key} className={`flex gap-1.5 pt-1.5 sm:pt-2 border-t border-slate-100 overflow-x-auto ${hideScroll}`}>
                            {parent.children.map((child) => (
                                <button
                                    key={child.key}
                                    type="button"
                                    onClick={() => setActiveTab(child.key)}
                                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 h-9 rounded-lg font-semibold text-xs whitespace-nowrap cursor-pointer transition ${activeTab === child.key
                                        ? 'bg-brand-100 text-brand-700 border border-brand-200'
                                        : 'text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100'
                                        }`}
                                >
                                    {child.icon}
                                    {child.label}
                                </button>
                            ))}
                        </div>
                    ))}
                </Card>

                {/* ================= Purchase Tab ================= */}
                {activeTab === 'purchase' && (
                    <AccountTab
                        tone="violet"
                        icon={<FiShoppingCart />}
                        label="Net Purchase Payment (Paid - Received)"
                        amount={purchaseNetTotal}
                        lines={[
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `- Paid: ${money(purchasePaidTotal)}`, cls: 'text-rose-200' },
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `+ Received: ${money(purchaseReceivedTotal)}`, cls: 'text-emerald-200' },
                            { icon: <FiShoppingCart className="w-3.5 h-3.5" />, text: `${purchasePays.length} purchase payment record${purchasePays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={pur.cash}
                        mobile={pur.mobile}
                        bank={pur.bank}
                        panelNames={['Cash Purchase', 'Mobile Banking Purchase', 'Bank Purchase']}
                        dynamicColor
                        isEmpty={purchasePays.length === 0}
                        emptyText="No purchase payment data found yet!"
                    />
                )}

                {/* ================= Purchase Bulk Return Tab ================= */}
                {activeTab === 'purchaseBulkReturn' && (
                    <AccountTab
                        tone="fuchsia"
                        icon={<FiLayers />}
                        label="Total Bulk Return (Received ± Profit/Loss)"
                        amount={bulkGrandTotal}
                        note={bulkProfitTotal !== 0 ? `(${formatAmount(bulkPaidTotal)}${bulkProfitTotal > 0 ? '+' : '-'}${formatAmount(Math.abs(bulkProfitTotal))})` : ''}
                        noteCls={bulkProfitTotal > 0 ? 'text-emerald-200' : 'text-rose-200'}
                        lines={[
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `Received: ${money(bulkPaidTotal)}`, cls: 'text-emerald-200' },
                            {
                                icon: bulkProfitTotal >= 0 ? <FiTrendingUp className="w-3.5 h-3.5" /> : <FiTrendingDown className="w-3.5 h-3.5" />,
                                text: `${bulkProfitTotal >= 0 ? 'Profit' : 'Loss'}: ${money(Math.abs(bulkProfitTotal))}`,
                                cls: bulkProfitTotal >= 0 ? 'text-emerald-200' : 'text-rose-200',
                            },
                            { icon: <FiLayers className="w-3.5 h-3.5" />, text: `${bulkPays.length} bulk return record${bulkPays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={bulk.cash}
                        mobile={bulk.mobile}
                        bank={bulk.bank}
                        panelNames={['Cash Bulk Return', 'Mobile Banking Bulk Return', 'Bank Bulk Return']}
                        dynamicColor
                        isEmpty={bulkPays.length === 0}
                        emptyText="No bulk return payment data found yet!"
                    />
                )}

                {/* ================= Purchase Damage Return Tab ================= */}
                {activeTab === 'purchaseDamageReturn' && (
                    <AccountTab
                        tone="rose"
                        icon={<FiLayers />}
                        label="Total Damage Return (Received ± Profit/Loss)"
                        amount={dmgGrandTotal}
                        note={dmgProfitTotal !== 0 ? `(${formatAmount(dmgPaidTotal)}${dmgProfitTotal > 0 ? '+' : '-'}${formatAmount(Math.abs(dmgProfitTotal))})` : ''}
                        noteCls={dmgProfitTotal > 0 ? 'text-emerald-200' : 'text-yellow-200'}
                        lines={[
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `Received: ${money(dmgPaidTotal)}`, cls: 'text-emerald-200' },
                            {
                                icon: dmgProfitTotal >= 0 ? <FiTrendingUp className="w-3.5 h-3.5" /> : <FiTrendingDown className="w-3.5 h-3.5" />,
                                text: `${dmgProfitTotal >= 0 ? 'Profit' : 'Loss'}: ${money(Math.abs(dmgProfitTotal))}`,
                                cls: dmgProfitTotal >= 0 ? 'text-emerald-200' : 'text-yellow-200',
                            },
                            {
                                icon: <FiLayers className="w-3.5 h-3.5" />,
                                text: `${dmgPays.length + dmgAdjPays.length} damage return record${dmgPays.length + dmgAdjPays.length !== 1 ? 's' : ''}`,
                            },
                        ]}
                        cash={dmg.cash}
                        mobile={dmg.mobile}
                        bank={dmg.bank}
                        panelNames={['Cash Damage Return', 'Mobile Banking Damage Return', 'Bank Damage Return']}
                        dynamicColor
                        isEmpty={dmgPays.length === 0 && dmgAdjPays.length === 0}
                        emptyText="No damage return payment data found yet!"
                    >
                        {dmgAdjPays.length > 0 && (
                            <Card className="p-3 sm:p-4">
                                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100">
                                    <h3 className="text-sm font-bold text-slate-800">No Account (Profit / Loss only)</h3>
                                    <span className={`text-sm font-extrabold whitespace-nowrap ${dmgAdjTotal < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                        {dmgAdjTotal < 0 ? '-' : '+'}৳{formatAmount(Math.abs(dmgAdjTotal))}
                                    </span>
                                </div>
                                <div className="space-y-1.5">
                                    {dmgAdjPays.map((item) => (
                                        <div key={item._id} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                                            <span className="font-semibold text-slate-700 break-words min-w-0">{item.company}</span>
                                            <span className={`font-extrabold whitespace-nowrap ${item.amount < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                {item.amount < 0 ? '-' : '+'}৳{formatAmount(Math.abs(item.amount))}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        )}
                    </AccountTab>
                )}

                {/* ================= Purchase Due Payment Tab ================= */}
                {activeTab === 'purchaseDue' && (
                    <AccountTab
                        tone="sky"
                        icon={<FiCreditCard />}
                        label="Net Due Payment (Get - Pay)"
                        amount={dueNetTotal}
                        lines={[
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `+ Get: ${money(dueGetTotal)}`, cls: 'text-emerald-200' },
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `- Pay: ${money(duePayTotal)}`, cls: 'text-rose-200' },
                            { icon: <FiCreditCard className="w-3.5 h-3.5" />, text: `${duePays.length} due payment record${duePays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={due.cash}
                        mobile={due.mobile}
                        bank={due.bank}
                        panelNames={['Cash Due Payment', 'Mobile Banking Due Payment', 'Bank Due Payment']}
                        dynamicColor
                        isEmpty={duePays.length === 0}
                        emptyText="No due payment data found yet!"
                    />
                )}

                {/* ================= Sales (Wholesale) Tab ================= */}
                {activeTab === 'sales' && (
                    <AccountTab
                        tone="teal"
                        icon={<FiShoppingBag />}
                        label="Net Sales Payment (Received - Paid)"
                        amount={salesNetTotal}
                        lines={[
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `+ Received: ${money(salesReceivedTotal)}`, cls: 'text-emerald-200' },
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `- Paid: ${money(salesPaidTotal)}`, cls: 'text-rose-200' },
                            { icon: <FiShoppingBag className="w-3.5 h-3.5" />, text: `${salesPays.length} sales payment record${salesPays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={sal.cash}
                        mobile={sal.mobile}
                        bank={sal.bank}
                        panelNames={['Cash Sales', 'Mobile Banking Sales', 'Bank Sales']}
                        dynamicColor
                        isEmpty={salesPays.length === 0}
                        emptyText="No sales payment data found yet!"
                    />
                )}

                {/* ================= Sales Return Tab ================= */}
                {activeTab === 'salesReturn' && (
                    <AccountTab
                        tone="orange"
                        icon={<FiRotateCcw />}
                        label="Total Sales Return Paid (Customer ke dewa)"
                        amount={salesReturnPaidTotal}
                        lines={[
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `${salesReturnPays.length} sales return payment record${salesReturnPays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={sret.cash}
                        mobile={sret.mobile}
                        bank={sret.bank}
                        panelNames={['Cash Sales Return', 'Mobile Banking Sales Return', 'Bank Sales Return']}
                        dynamicColor
                        isEmpty={salesReturnPays.length === 0}
                        emptyText="No sales return payment data found yet!"
                    />
                )}

                {/* ================= Sales Bulk Return Tab ================= */}
                {activeTab === 'salesBulkReturn' && (
                    <AccountTab
                        tone="pink"
                        icon={<FiLayers />}
                        label="Total Sales Bulk Return Paid (Customer ke dewa)"
                        amount={salesBulkPaidTotal}
                        lines={[
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `${salesBulkPays.length} sales bulk return payment record${salesBulkPays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={sbulk.cash}
                        mobile={sbulk.mobile}
                        bank={sbulk.bank}
                        panelNames={['Cash Sales Bulk Return', 'Mobile Banking Sales Bulk Return', 'Bank Sales Bulk Return']}
                        dynamicColor
                        isEmpty={salesBulkPays.length === 0}
                        emptyText="No sales bulk return payment data found yet!"
                    />
                )}

                {/* ================= Sales Damage Return Tab ================= */}
                {activeTab === 'salesDamageReturn' && (
                    <AccountTab
                        tone="rose"
                        icon={<FiLayers />}
                        label="Total Sales Damage Return Paid (Customer ke dewa)"
                        amount={salesDmgPaidTotal}
                        lines={[
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `${salesDmgPays.length} sales damage return payment record${salesDmgPays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={sdmg.cash}
                        mobile={sdmg.mobile}
                        bank={sdmg.bank}
                        panelNames={['Cash Sales Damage Return', 'Mobile Banking Sales Damage Return', 'Bank Sales Damage Return']}
                        dynamicColor
                        isEmpty={salesDmgPays.length === 0}
                        emptyText="No sales damage return payment data found yet!"
                    />
                )}

                {/* ================= Sales Due Payment Tab ================= */}
                {activeTab === 'salesDue' && (
                    <AccountTab
                        tone="cyan"
                        icon={<FiCreditCard />}
                        label="Net Sales Due Payment (Get - Pay)"
                        amount={salesDueNetTotal}
                        lines={[
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `+ Get: ${money(salesDueGetTotal)}`, cls: 'text-emerald-200' },
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `- Pay: ${money(salesDuePayTotal)}`, cls: 'text-rose-200' },
                            { icon: <FiCreditCard className="w-3.5 h-3.5" />, text: `${salesDuePays.length} sales due payment record${salesDuePays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={sdue.cash}
                        mobile={sdue.mobile}
                        bank={sdue.bank}
                        panelNames={['Cash Sales Due', 'Mobile Banking Sales Due', 'Bank Sales Due']}
                        dynamicColor
                        isEmpty={salesDuePays.length === 0}
                        emptyText="No sales due payment data found yet!"
                    />
                )}

                {/* ================= Purchase Return Tab ================= */}
                {activeTab === 'purchaseReturn' && (
                    <AccountTab
                        tone="emerald"
                        icon={<FiRotateCcw />}
                        label="Total Purchase Return Received"
                        amount={returnGrandTotal}
                        lines={[
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `${returnPays.length} return payment record${returnPays.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={ret.cash}
                        mobile={ret.mobile}
                        bank={ret.bank}
                        panelNames={['Cash Return', 'Mobile Banking Return', 'Bank Return']}
                        amountColor="text-emerald-600"
                        isEmpty={returnPays.length === 0}
                        emptyText="No purchase return payment data found yet!"
                    />
                )}

                {/* ================= Accounts Tab ================= */}
                {activeTab === 'accounts' && (
                    <AccountTab
                        tone="indigo"
                        icon={<IoWalletOutline />}
                        label="Total Balance (All Accounts)"
                        amount={grandTotal}
                        lines={[
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `${investments.length} investment record${investments.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={acc.cash}
                        mobile={acc.mobile}
                        bank={acc.bank}
                        panelNames={['Cash Accounts', 'Mobile Banking Accounts', 'Bank Accounts']}
                        isEmpty={grandTotal === 0}
                        emptyText="No investment data found yet!"
                    />
                )}

                {/* ================= Income Tab ================= */}
                {activeTab === 'income' && (
                    <AccountTab
                        tone="emerald"
                        icon={<FiTrendingUp />}
                        label="Total Income (All Sources)"
                        amount={incomeGrandTotal}
                        lines={[
                            { icon: <FiTrendingUp className="w-3.5 h-3.5" />, text: `${incomes.length} income record${incomes.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={inc.cash}
                        mobile={inc.mobile}
                        bank={inc.bank}
                        panelNames={['Cash Income', 'Mobile Banking Income', 'Bank Income']}
                        amountColor="text-emerald-600"
                        isEmpty={incomeGrandTotal === 0}
                        emptyText="No income data found yet!"
                    />
                )}

                {/* ================= Expense Tab ================= */}
                {activeTab === 'expense' && (
                    <AccountTab
                        tone="orange"
                        icon={<FiTrendingDown />}
                        label="Total Expense (All Sources)"
                        amount={expenseGrandTotal}
                        lines={[
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `${expenses.length} expense record${expenses.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={exp.cash}
                        mobile={exp.mobile}
                        bank={exp.bank}
                        panelNames={['Cash Expense', 'Mobile Banking Expense', 'Bank Expense']}
                        amountColor="text-rose-600"
                        isEmpty={expenseGrandTotal === 0}
                        emptyText="No expense data found yet!"
                    />
                )}

                {/* ================= Route Expense Tab ================= */}
                {activeTab === 'routeExpense' && (
                    <AccountTab
                        tone="cyan"
                        icon={<FaRoute />}
                        label="Total Route Expense (All Sources)"
                        amount={routeExpenseGrandTotal}
                        lines={[
                            { icon: <FiTrendingDown className="w-3.5 h-3.5" />, text: `${routeExpenses.length} route expense record${routeExpenses.length !== 1 ? 's' : ''}` },
                        ]}
                        cash={rexp.cash}
                        mobile={rexp.mobile}
                        bank={rexp.bank}
                        panelNames={['Cash Route Expense', 'Mobile Banking Route Expense', 'Bank Route Expense']}
                        amountColor="text-cyan-600"
                        isEmpty={routeExpenseGrandTotal === 0}
                        emptyText="No route expense data found yet!"
                    />
                )}

                {/* ================= Transfer Tab ================= */}
                {activeTab === 'transfer' && (
                    <div className="space-y-3 sm:space-y-4">
                        <Hero
                            tone="teal"
                            icon={<FiRepeat />}
                            label="Total Transferred (All Accounts)"
                            amount={transferGrandTotal}
                            lines={[
                                { icon: <FiRepeat className="w-3.5 h-3.5" />, text: `${transfers.length} transfer record${transfers.length !== 1 ? 's' : ''}` },
                            ]}
                        />

                        <Card className="p-3 sm:p-5">
                            <p className="text-xs font-bold text-brand-700 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 bg-brand-600 rounded-full" />
                                Transfer Flow Diagram
                            </p>
                            <div className="bg-slate-50 rounded-xl border border-slate-100 p-2 sm:p-4">
                                <FlowDiagram fromNodes={flowData.fromNodes} toNodes={flowData.toNodes} pairs={flowData.pairs} />
                            </div>
                        </Card>

                        <Card className="p-3 sm:p-5">
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 bg-slate-500 rounded-full" />
                                Flow List (Exact Amount)
                            </p>
                            {flowData.pairs.length === 0 ? (
                                <div className="text-center py-6 text-slate-400 font-medium text-sm">No data to show!</div>
                            ) : (
                                <div className="space-y-1.5">
                                    {flowData.pairs.map((pair, idx) => (
                                        <div
                                            key={idx}
                                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                                        >
                                            <div className="flex items-center gap-2 min-w-0 font-semibold text-slate-700">
                                                <span
                                                    className="w-2 h-2 rounded-full shrink-0"
                                                    style={{ backgroundColor: FLOW_COLORS[idx % FLOW_COLORS.length] }}
                                                />
                                                <span className="truncate">{pair.fromLabel}</span>
                                                <FiArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                <span className="truncate">{pair.toLabel}</span>
                                            </div>
                                            <span className="font-bold text-brand-700 whitespace-nowrap pl-4 sm:pl-0">
                                                ৳{pair.amount.toLocaleString()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>

                        {transferGrandTotal === 0 && <EmptyBox text="No transfer data found yet!" />}
                    </div>
                )}
            </div>
        </div>
    );
};

export default AccountBalance;