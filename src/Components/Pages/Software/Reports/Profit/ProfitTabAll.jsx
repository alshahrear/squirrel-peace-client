import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaChartLine } from 'react-icons/fa';
import ProfitSalesWise from './ProfitSalesWise';
import ProfitIncome from './ProfitIncome';
import ProfitExpense from './ProfitExpense';
import ProfitRouteExpense from './ProfitRouteExpense';
import ProfitBulkReturn from './ProfitBulkReturn';
import ProfitDamageReturn from './ProfitDamageReturn';
import ProfitOthers from './ProfitOthers';
import { useClientAuth } from '../../../../../hooks/ClientAuthContext';
import { hasAction } from '../../../../../hooks/permissionConfig';
import { DateInput } from '../../Product/ProductUi';
import { inRange, purchaseBulkNet, adjustmentNet } from './profitCalc';

const TAB_MODULE = {
    profitsaleswise: 'profit_sales_wise',
    profitincome: 'profit_income',
    profitexpense: 'profit_expense',
    profitrouteexpense: 'profit_route_expense',
    profitbulkreturn: 'profit_bulk_return',
    profitdamagereturn: 'profit_damage_return',
    profitothers: 'profit_others',
};

const MODULE_TAB = Object.fromEntries(Object.entries(TAB_MODULE).map(([t, m]) => [m, t]));

// ===== Net Profit helpers =====
const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round(num(n) * 100) / 100;
const fmt = (n) => num(n).toLocaleString('en-US', { maximumFractionDigits: 2 });

const useCountUp = (target, duration = 800) => {
    const [val, setVal] = useState(0);
    const fromRef = useRef(0);
    useEffect(() => {
        const from = fromRef.current;
        const to = Number(target) || 0;
        const t0 = performance.now();
        let raf;
        const step = (now) => {
            const p = Math.min((now - t0) / duration, 1);
            const e = 1 - Math.pow(1 - p, 3);
            const v = from + (to - from) * e;
            fromRef.current = v;
            setVal(v);
            if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [target, duration]);
    return val;
};

const adjustedPay = (doc, sumSub) => {
    const ov =
        doc.overallDiscountValue !== undefined && doc.overallDiscountValue !== null && doc.overallDiscountValue !== ''
            ? num(doc.overallDiscountValue)
            : doc.overallDiscountType === 'percent'
                ? (sumSub * num(doc.overallDiscount)) / 100
                : num(doc.overallDiscount);
    const adj = num(doc.adjustment?.amount);
    return Math.max(sumSub - ov + (doc.adjustment?.type === '-' ? -adj : adj), 0);
};

const getPurchaseItemNetCost = (purchase, item) => {
    const sumSub = (purchase?.items || []).reduce((s, x) => s + num(x.itemTotal ?? x.subtotal), 0);
    if (!item || sumSub <= 0) return null;
    return r2((adjustedPay(purchase, sumSub) * num(item.itemTotal ?? item.subtotal)) / sumSub);
};

const getBatchCostPerPcs = (batch, purchase) => {
    if (!batch || batch.isFreeProduct) return 0;
    let netCost = num(batch.netCost);
    if (purchase) {
        const pIt = (purchase.items || []).find((x) => String(x.productId) === String(batch.productId));
        const nc = pIt ? getPurchaseItemNetCost(purchase, pIt) : null;
        if (nc !== null) netCost = nc;
    }
    const origPaid = num(batch.paidQty);
    return origPaid > 0 ? r2(netCost / origPaid) : 0;
};

const getSaleItemNetPricePerPcs = (sale, item) => {
    const sumSub = (sale?.items || []).reduce((s, x) => s + num(x.itemTotal ?? x.subtotal), 0);
    const paidQty = num(item?.totalPcs);
    if (!item || sumSub <= 0 || paidQty <= 0) return num(item?.sellPricePcs ?? item?.sellPrice);
    const net = (adjustedPay(sale, sumSub) * num(item.itemTotal ?? item.subtotal)) / sumSub;
    return r2(net / paidQty);
};

const getPool = (a) => a.pool || ((a.kind || 'main') === 'main' ? 'paid' : 'free');
const isInside = (v) => (v || 'Inside') === 'Inside';

const TABS = [
    { key: 'profitsaleswise', label: 'Sales Wise Profit', icon: FaChartLine },
    { key: 'profitincome', label: 'Income Net', icon: FaChartLine },
    { key: 'profitexpense', label: 'Expense Net', icon: FaChartLine },
    { key: 'profitrouteexpense', label: 'Route Expense Net', icon: FaChartLine },
    { key: 'profitbulkreturn', label: 'Bulk Return', icon: FaChartLine },
    { key: 'profitdamagereturn', label: 'Damage Return', icon: FaChartLine },
    { key: 'profitothers', label: 'Others Profit', icon: FaChartLine },
];

const DonutCard = ({ parts = [], profit = 0, gain = 0, loss = 0 }) => {
    const [hover, setHover] = useState(null);
    const [ready, setReady] = useState(false);
    const items = parts.filter((p) => Math.abs(p.value) > 0);
    const hasData = items.length > 0;
    useEffect(() => {
        if (!hasData) return undefined;
        const t = setTimeout(() => setReady(true), 60);
        return () => clearTimeout(t);
    }, [hasData]);
    const animProfit = useCountUp(profit);
    const animGain = useCountUp(gain);
    const animLoss = useCountUp(loss);
    const total = items.reduce((s, p) => s + Math.abs(p.value), 0);
    const R = 44;
    const C = 2 * Math.PI * R;
    const gap = items.length > 1 ? 2 : 0;
    let acc = 0;
    const segs = items.map((p) => {
        const frac = Math.abs(p.value) / total;
        const seg = { ...p, frac, offset: acc, len: frac * C };
        acc += frac * C;
        return seg;
    });
    const h = hover !== null ? segs[hover] : null;
    const positive = profit >= 0;

    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-3 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-xs sm:text-sm font-bold text-slate-800">Profit Analysis</p>
                <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-bold">
                    <span className="text-emerald-600">+৳{fmt(animGain)}</span>
                    <span className="text-rose-600">-৳{fmt(animLoss)}</span>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-2 xl:gap-3">
            <div className="relative w-[130px] sm:w-[140px] shrink-0 aspect-square mx-auto xl:mx-0">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    <circle cx="60" cy="60" r={R} fill="none" stroke="#f1f5f9" strokeWidth="16" />
                    {segs.map((s, i) => (
                        <circle
                            key={s.key}
                            cx="60"
                            cy="60"
                            r={R}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={hover === i ? 19 : 16}
                            strokeDasharray={ready ? `${Math.max(s.len - gap, 0.5)} ${C}` : `0 ${C}`}
                            strokeDashoffset={-s.offset}
                            className="cursor-pointer"
                            style={{
                                opacity: hover === null || hover === i ? 1 : 0.35,
                                transition: 'stroke-dasharray 900ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1), stroke-width 200ms, opacity 200ms',
                            }}
                            onMouseEnter={() => setHover(i)}
                            onMouseLeave={() => setHover(null)}
                            onClick={() => setHover(hover === i ? null : i)}
                        />
                    ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-6">
                    {h ? (
                        <>
                            <span className="text-[10px] font-semibold text-slate-500 leading-tight">{h.label}</span>
                            <span className="text-sm sm:text-base font-extrabold leading-tight" style={{ color: h.color }}>
                                {(h.frac * 100).toFixed(1)}%
                            </span>
                            <span className="text-[10px] font-semibold text-slate-600 leading-tight">
                                {h.value >= 0 ? '+' : '-'}৳{fmt(Math.abs(h.value))}
                            </span>
                        </>
                    ) : (
                        <>
                            <span className="text-[10px] font-semibold text-slate-500 leading-tight">{positive ? 'Net Profit' : 'Net Loss'}</span>
                            <span className={`text-sm sm:text-base font-extrabold leading-tight ${positive ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {positive ? '' : '-'}৳{fmt(Math.abs(animProfit))}
                            </span>
                        </>
                    )}
                </div>
            </div>

            {segs.length === 0 ? (
                <p className="text-center text-xs text-slate-400 mt-3">No data yet</p>
            ) : (
                <div className="w-full min-w-0 flex-1 grid grid-cols-1 gap-0">
                    {segs.map((s, i) => (
                        <div
                            key={s.key}
                            onMouseEnter={() => setHover(i)}
                            onMouseLeave={() => setHover(null)}
                            className={`flex items-center justify-between gap-2 rounded-md px-1.5 py-px text-[10px] leading-tight cursor-pointer transition ${hover === i ? 'bg-slate-100' : ''}`}
                        >
                            <span className="flex items-center gap-1.5 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                                <span className="font-semibold text-slate-700 truncate">{s.label}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0 tabular-nums">
                                <span className={`font-bold ${s.value >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                    {s.value >= 0 ? '+' : '-'}৳{fmt(Math.abs(s.value))}
                                </span>
                                <span className="w-10 text-right font-semibold text-slate-400">{(s.frac * 100).toFixed(1)}%</span>
                            </span>
                        </div>
                    ))}
                </div>
            )}
            </div>
        </div>
    );
};

const ProfitTabAll = () => {
    const { clientUser } = useClientAuth();
    const [params, setParams] = useSearchParams();
    const canView = (tabKey) => !clientUser?.isStaff || hasAction(clientUser?.permissions, TAB_MODULE[tabKey], 'get');
    const visibleTabs = TABS.filter((t) => canView(t.key));
    const canSeeSummary = canView('profitsaleswise');
    const [activeTab, setActiveTab] = useState(() => {
        try {
            return sessionStorage.getItem('profitTab') || 'profitsaleswise';
        } catch (e) {
            return 'profitsaleswise';
        }
    });

    useEffect(() => {
        try {
            sessionStorage.setItem('profitTab', activeTab);
        } catch (e) {
            // ignore
        }
    }, [activeTab]);

    useEffect(() => {
        const q = MODULE_TAB[params.get('tab')];
        if (q) {
            setActiveTab(q);
            setParams({}, { replace: true });
        }
        // eslint-disable-next-line
    }, [params]);

    const currentTab = visibleTabs.some((t) => t.key === activeTab) ? activeTab : (visibleTabs[0]?.key || '');

    const [netData, setNetData] = useState({ sales: [], batches: [], purchases: [], incomes: [], expenses: [], routeExpenses: [], damages: [], bulkReturns: [], salesDamages: [] });

    const [netLoaded, setNetLoaded] = useState(false);
    const [range, setRange] = useState({ from: '', to: '' });

    const fetchNet = useCallback(async () => {
        const get = (u) => fetch(`http://localhost:5000/${u}`).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);
        const [sales, batches, purchases, incomes, expenses, routeExpenses, damages, bulkReturns, salesDamages] = await Promise.all([
            get('sales'), get('stock-purchase'), get('purchase'), get('income'), get('expense'), get('routeExpense'), get('damage-return'), get('sales-bulk-return'), get('sales-damage'),
        ]);
        const purBulk = await get('purchase-bulk-return');
        const adjustments = await get('stock-adjustment');
        setNetData({ sales, batches, purchases, incomes, expenses, routeExpenses, damages, bulkReturns, salesDamages, purBulk, adjustments });
        setNetLoaded(true);
    }, []);

    useEffect(() => {
        fetchNet();
    }, [fetchNet, activeTab]);

    const net = useMemo(() => {
        const { batches, purchases } = netData;
        const pick = (list, ...keys) => (list || []).filter((d) => inRange(keys.map((k) => d[k]).find(Boolean), range.from, range.to));
        const sales = pick(netData.sales, 'deliveryDate', 'orderDate', 'createdAt');
        const incomes = pick(netData.incomes, 'date');
        const expenses = pick(netData.expenses, 'date');
        const routeExpenses = pick(netData.routeExpenses, 'date');
        const damages = pick(netData.damages, 'returnDate', 'approvedAt', 'createdAt');
        const bulkReturns = pick(netData.bulkReturns, 'returnDate', 'createdAt');
        const salesDamages = pick(netData.salesDamages, 'damageDate', 'createdAt');
        const datedPurchases = pick(netData.purchases, 'receiveDate', 'purchaseDate', 'createdAt');

        // Sales wise profit
        const batchMap = new Map(batches.map((b) => [String(b._id), b]));
        const purchaseMap = new Map(purchases.map((p) => [String(p._id), p]));
        const costCache = new Map();
        const unitCostOf = (b) => {
            const k = String(b._id);
            if (!costCache.has(k)) costCache.set(k, getBatchCostPerPcs(b, purchaseMap.get(String(b.purchaseId))));
            return costCache.get(k);
        };
        let salesProfit = 0;
        sales.forEach((s) => {
            if (!(s.stockAllocations || []).length) return;
            let pcs = 0, revenue = 0, cost = 0;
            (s.stockAllocations || []).forEach((a) => {
                const q = Math.max(num(a.qty) - num(a.returned), 0);
                if (q <= 0) return;
                const b = batchMap.get(String(a.batchId));
                if ((a.kind || 'main') === 'main') {
                    const it = (s.items || []).find((x) => String(x.productId) === String(a.productId));
                    if (it) revenue += r2(getSaleItemNetPricePerPcs(s, it) * q);
                }
                if (b && getPool(a) === 'paid' && !b.isFreeProduct) cost += r2(unitCostOf(b) * q);
                pcs += q;
            });
            if (pcs <= 0) return;
            salesProfit += r2(r2(revenue) - r2(cost));
        });
        salesProfit = r2(salesProfit);

        // Others profit / loss (damage return)
        const returns = [
            ...damages.filter((x) => x.status === 'Approved').map((x) => x.items || []),
            ...datedPurchases
                .filter((x) => (x.receiveStatus === 'Received' || x.receiveStatus === 'Yes') && (x.damageItems || []).length > 0 && (num(x.damageAdjustmentAmount) > 0 || x.damageStatus === 'Approved'))
                .map((x) => x.damageItems || []),
        ];
        let othersProfit = 0, othersLoss = 0;
        returns.forEach((items) => {
            items.forEach((it) => {
                let qty = 0, stockTotal = 0;
                (it.costBreakdown || []).forEach((l) => {
                    if (l.est) return;
                    qty += num(l.qty);
                    stockTotal += num(l.amount);
                });
                if (qty <= 0) return;
                const p = r2(r2(num(it.buyPrice) * Math.min(qty, num(it.totalQty))) - r2(stockTotal));
                if (p > 0) othersProfit += p;
                else if (p < 0) othersLoss += Math.abs(p);
            });
        });

        const incomeTotal = incomes.filter((i) => isInside(i.incomeType)).reduce((s, i) => s + num(i.amount), 0);
        const expenseTotal = expenses.filter((i) => isInside(i.expenseType)).reduce((s, i) => s + num(i.amount), 0);
        const routeTotal = routeExpenses.filter((i) => isInside(i.routeExpenseType)).reduce((s, i) => s + num(i.amount), 0);

        const purNet = purchaseBulkNet(pick(netData.purBulk, 'returnDate', 'createdAt'), batches, purchases);
        const adjNet = adjustmentNet(pick(netData.adjustments, 'adjustmentDate', 'createdAt'));
        othersProfit += adjNet.profit;
        othersLoss += adjNet.loss;
        const x = r2(salesProfit + incomeTotal + othersProfit + purNet.profit);
        const bulkLoss = bulkReturns.reduce((s, r) => {
            if (r.returnCostAmount === undefined || r.returnCostAmount === null) return s;
            return s + (num(r.returnAmount) - num(r.returnCostAmount));
        }, 0);
        // Damage form theke customer damage return
        const formDamageLoss = salesDamages.reduce((s, d) => {
            if (!d.customer || d.damageCostAmount === undefined || d.damageCostAmount === null) return s;
            return s + (num(d.damageAmount) - num(d.damageCostAmount));
        }, 0);
        // Sales (order) er vitorer damage return
        const orderDamageLoss = sales.reduce((s, sale) => {
            if (sale.status !== 'Delivered') return s;
            const list = (sale.damageItems || []).filter((it) => (num(it.totalQty) > 0 || num(it.freeQty) > 0) && it.itemCostTotal != null);
            if (!list.some((it) => it.itemCostTotal !== undefined && it.itemCostTotal !== null)) return s;
            const sell = r2(list.reduce((t, it) => t + num(it.itemTotal ?? it.subtotal), 0));
            const cost = r2(list.reduce((t, it) => t + num(it.itemCostTotal), 0));
            return s + (sell - cost);
        }, 0);
        const y = r2(expenseTotal + routeTotal + othersLoss + bulkLoss + formDamageLoss + orderDamageLoss + purNet.loss);
        const parts = [
            { key: 'sales', label: salesProfit >= 0 ? 'Sales Profit' : 'Sales Loss', value: salesProfit, color: '#6366f1' },
            { key: 'income', label: 'Income', value: incomeTotal, color: '#10b981' },
            { key: 'othersProfit', label: 'Others Profit', value: othersProfit, color: '#14b8a6' },
            { key: 'purBulk', label: 'Company Return', value: purNet.profit - purNet.loss, color: '#0ea5e9' },
            { key: 'expense', label: 'Expense', value: -expenseTotal, color: '#f43f5e' },
            { key: 'route', label: 'Route Expense', value: -routeTotal, color: '#f97316' },
            { key: 'othersLoss', label: 'Others Loss', value: -othersLoss, color: '#eab308' },
            { key: 'bulk', label: 'Bulk Return', value: -bulkLoss, color: '#a855f7' },
            { key: 'damage', label: 'Damage Return', value: -(formDamageLoss + orderDamageLoss), color: '#ec4899' },
        ].map((p) => ({ ...p, value: r2(p.value) }));
        return { x, y, profit: r2(x - y), salesProfit, parts };
    }, [netData, range]);

    const isPositive = net.profit >= 0;
    const isSalesPositive = net.salesProfit >= 0;
    const animNetProfit = useCountUp(net.profit);
    const animSalesProfit = useCountUp(net.salesProfit);

    const cardBase = 'relative overflow-hidden rounded-2xl text-white px-3 py-2 sm:px-4 sm:py-2.5 min-w-0';

    return (
        <div>
            <div className="max-w-[1700px] mx-auto px-3 sm:px-5 md:px-8 pt-3 sm:pt-5">
                {canSeeSummary && (
                    <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 mb-2">
                        <DateInput name="from" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} placeholder="Start date" />
                        <DateInput name="to" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} placeholder="End date" />
                    </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1.4fr] gap-2 sm:gap-3 items-stretch">
                    {/* Tabs (left, 2/4 jaiga) */}
                    <div className="md:col-span-2 lg:col-span-1 min-w-0">
                        <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-2 h-full flex flex-col justify-center">
                            <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                <div
                                    role="tablist"
                    className="grid grid-rows-2 grid-flow-col auto-cols-max gap-1.5 w-max mx-auto md:grid md:grid-rows-none md:grid-flow-row md:grid-cols-4 lg:grid-cols-2 md:auto-cols-auto md:w-full md:gap-1.5"
                                >
                                    {visibleTabs.map((t) => {
                                        const Icon = t.icon;
                                        const active = currentTab === t.key;
                                        return (
                                            <button
                                                key={t.key}
                                                type="button"
                                                role="tab"
                                                aria-selected={active}
                                                onClick={() => setActiveTab(t.key)}
                                                className={`h-9 sm:h-10 lg:h-9 px-3 sm:px-4 lg:px-2 inline-flex items-center md:justify-center gap-1.5 sm:gap-2 lg:gap-1 rounded-xl border text-[11px] sm:text-sm lg:text-[11px] xl:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${active
                                                    ? 'bg-brand-600 border-brand-600 text-white shadow-sm'
                                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-brand-700'
                                                    }`}
                                            >
                                                <Icon size={12} className={active ? 'text-white' : 'text-slate-400'} />
                                                {t.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Net Profit (upore) + Sales Profit (niche) */}
                    {canSeeSummary && (
                        <div className="grid grid-cols-2 md:grid-cols-1 gap-2 sm:gap-3 min-w-0 md:col-span-1">
                            <div
                                className={`${cardBase} flex flex-col justify-center bg-gradient-to-br ${isPositive ? 'from-emerald-500 to-emerald-700' : 'from-rose-500 to-rose-700'
                                    }`}
                            >
                                <div className="absolute -right-6 -top-8 w-24 h-24 bg-white/10 rounded-full"></div>
                                <div className="relative">
                                    <p className="text-[10px] sm:text-[11px] font-semibold text-white/80 uppercase tracking-wide">
                                        {isPositive ? 'Net Profit' : 'Net Loss'}
                                    </p>
                                    <p className="text-base sm:text-xl xl:text-2xl font-extrabold tracking-tight leading-tight whitespace-nowrap">
                                        {isPositive ? '' : '-'}৳ {fmt(Math.abs(animNetProfit))}
                                    </p>
                                </div>
                            </div>

                            <div
                                className={`${cardBase} flex flex-col justify-center bg-gradient-to-br ${isSalesPositive ? 'from-brand-500 to-brand-700' : 'from-rose-500 to-rose-700'
                                    }`}
                            >
                                <div className="absolute -right-6 -top-8 w-24 h-24 bg-white/10 rounded-full"></div>
                                <div className="relative">
                                    <p className="text-[10px] sm:text-[11px] font-semibold text-white/80 uppercase tracking-wide">
                                        {isSalesPositive ? 'Sales Profit' : 'Sales Loss'}
                                    </p>
                                    <p className="text-base sm:text-xl xl:text-2xl font-extrabold tracking-tight leading-tight whitespace-nowrap">
                                        {isSalesPositive ? '' : '-'}৳ {fmt(Math.abs(animSalesProfit))}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Profit Analysis Chart */}
                    {canSeeSummary && (
                        <div className={`min-w-0 [&>div]:h-full transition-all duration-700 ease-out delay-100 ${netLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
                            <DonutCard parts={net.parts} profit={net.profit} gain={net.x} loss={net.y} />
                        </div>
                    )}
                </div>
            </div>

            {currentTab === 'profitsaleswise' && <ProfitSalesWise />}
            {currentTab === 'profitincome' && <ProfitIncome />}
            {currentTab === 'profitexpense' && <ProfitExpense />}
            {currentTab === 'profitrouteexpense' && <ProfitRouteExpense />}
            {currentTab === 'profitbulkreturn' && <ProfitBulkReturn />}
            {currentTab === 'profitdamagereturn' && <ProfitDamageReturn />}
            {currentTab === 'profitothers' && <ProfitOthers />}
        </div>
    );
};

export default ProfitTabAll;