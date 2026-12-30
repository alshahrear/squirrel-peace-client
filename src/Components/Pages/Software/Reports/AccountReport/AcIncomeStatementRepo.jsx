// AcIncomeStatementRepo.jsx  (full file)

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaFileInvoiceDollar } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { purchaseBulkNet, customerReturnLoss, adjustmentNet } from '../Profit/profitCalc';
import { inputCls, labelCls, DateInput } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round(num(n) * 100) / 100;
const fmt = (n) => num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ===== Date helpers =====
const parseDate = (d) => {
    if (!d) return 0;
    const s = String(d).trim();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]).getTime();
    const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]).getTime();
    const t = Date.parse(s);
    return !isNaN(t) ? t : 0;
};
const dayOnly = (ts) => {
    if (!ts) return 0;
    const dt = new Date(ts);
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
};

// ===== Cost / price helpers (Profit page er moto same) =====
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

// ===== UI parts =====
const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const COLORS = {
    indigo: 'text-indigo-600',
    violet: 'text-violet-600',
    emerald: 'text-emerald-600',
    rose: 'text-rose-600',
    amber: 'text-amber-600',
    gray: 'text-slate-800',
};

const SectionTitle = ({ children }) => (
    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-slate-500 mt-4 mb-1.5 px-1">{children}</p>
);

const Card = ({ children, className = '' }) => (
    <div className={`rounded-xl border border-slate-200 overflow-hidden bg-white ${className}`}>{children}</div>
);

// inner = ভিতরের column (ছোট amount), outer = ডান পাশের মূল column
const Row = ({ label, labelClass = 'text-slate-800', inner, outer, innerColor = 'gray', outerColor = 'gray', highlight = '' }) => (
    <div className={`flex items-stretch border-b border-slate-100 last:border-b-0 text-[12.5px] sm:text-sm font-bold hover:bg-slate-50 ${highlight}`}>
        <div className={`flex-1 min-w-0 py-3 px-3 sm:px-5 ${labelClass}`}>{label}</div>
        <div className={`w-[92px] sm:w-40 md:w-56 py-3 px-2 sm:px-5 text-right tabular-nums whitespace-nowrap ${COLORS[innerColor]}`}>
            {inner !== undefined ? inner : ''}
        </div>
        <div className={`w-[92px] sm:w-40 md:w-56 py-3 px-2 sm:px-5 text-right tabular-nums whitespace-nowrap border-l border-slate-100 ${COLORS[outerColor]}`}>
            {outer !== undefined ? outer : ''}
        </div>
    </div>
);

const EMPTY_FILTERS = { startDate: '', endDate: '' };

const AcIncomeStatementRepo = () => {
    const [data, setData] = useState({
        sales: [], batches: [], purchases: [], incomes: [], expenses: [], routeExpenses: [], damages: [], purBulk: [], salesBulk: [], salesDamages: [],
    });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);

    const fetchAll = useCallback(async (manual = false) => {
        if (manual) setRefreshing(true);
        const get = (u) =>
            fetch(`${API}/${u}`)
                .then((r) => r.json())
                .then((d) => (Array.isArray(d) ? d : []))
                .catch(() => []);
        const [sales, batches, purchases, incomes, expenses, routeExpenses, damages] = await Promise.all([
            get('sales'), get('stock-purchase'), get('purchase'), get('income'), get('expense'), get('routeExpense'), get('damage-return'),
        ]);
        const [purBulk, salesBulk, salesDamages] = await Promise.all([
            get('purchase-bulk-return'), get('sales-bulk-return'), get('sales-damage'),
        ]);
        const adjustments = await get('stock-adjustment');
        setData({ sales, batches, purchases, incomes, expenses, routeExpenses, damages, purBulk, salesBulk, salesDamages, adjustments });
        setLoading(false);
        setRefreshing(false);
    }, []);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    const report = useMemo(() => {
        const { sales, batches, purchases, incomes, expenses, routeExpenses, damages } = data;
        const st = filters.startDate ? dayOnly(parseDate(filters.startDate)) : 0;
        const en = filters.endDate ? dayOnly(parseDate(filters.endDate)) : 0;
        const inRange = (ts) => {
            const day = dayOnly(ts);
            if (st && day < st) return false;
            if (en && day > en) return false;
            return true;
        };

        // ===== Sales (Total Sell) & Cost =====
        const batchMap = new Map(batches.map((b) => [String(b._id), b]));
        const purchaseMap = new Map(purchases.map((p) => [String(p._id), p]));
        const costCache = new Map();
        const unitCostOf = (b) => {
            const k = String(b._id);
            if (!costCache.has(k)) costCache.set(k, getBatchCostPerPcs(b, purchaseMap.get(String(b.purchaseId))));
            return costCache.get(k);
        };

        let totalSell = 0;
        let totalCost = 0;
        let orderCount = 0;

        sales.forEach((s) => {
            if (!(s.stockAllocations || []).length) return;

            const dateRaw = s.deliveryDate || s.orderDate || s.createdAt || '';
            const ts = (s.deliveredAt ? Date.parse(s.deliveredAt) : 0) || parseDate(dateRaw) || Date.parse(s.createdAt) || 0;
            const saleTs = parseDate(dateRaw) || ts;
            if (!inRange(saleTs)) return;

            let pcs = 0;
            let revenue = 0;
            let cost = 0;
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
            totalSell += r2(revenue);
            totalCost += r2(cost);
            orderCount += 1;
        });
        totalSell = r2(totalSell);
        totalCost = r2(totalCost);
        const grossProfit = r2(totalSell - totalCost);

        // ===== Others profit / loss (Approved damage return) =====
        const returns = [
            ...damages
                .filter((x) => x.status === 'Approved')
                .map((x) => ({
                    ts: parseDate(x.returnDate) || Date.parse(x.approvedAt || x.createdAt) || 0,
                    items: x.items || [],
                })),
            ...purchases
                .filter(
                    (x) =>
                        (x.receiveStatus === 'Received' || x.receiveStatus === 'Yes') &&
                        (x.damageItems || []).length > 0 &&
                        (num(x.damageAdjustmentAmount) > 0 || x.damageStatus === 'Approved')
                )
                .map((x) => ({
                    ts:
                        parseDate(x.receiveDate || x.purchaseDate) ||
                        Date.parse(x.damageApprovedAt || x.damageAt || x.createdAt) ||
                        0,
                    items: x.damageItems || [],
                })),
        ];
        let othersProfit = 0;
        let othersLoss = 0;
        returns.forEach((r) => {
            if (!inRange(r.ts)) return;
            r.items.forEach((it) => {
                let qty = 0;
                let stockTotal = 0;
                (it.costBreakdown || []).forEach((l) => {
                    if (l.est) return;
                    qty += num(l.qty);
                    stockTotal += num(l.amount);
                });
                if (qty <= 0) return;
                const p = r2(r2(num(it.buyPrice) * qty) - r2(stockTotal));
                if (p > 0) othersProfit += p;
                else if (p < 0) othersLoss += Math.abs(p);
            });
        });
        othersProfit = r2(othersProfit);
        othersLoss = r2(othersLoss);

        // ===== Income / Expense / Route Expense (Inside only) =====
        const sumInside = (list, typeKey) =>
            r2(
                list
                    .filter((i) => isInside(i[typeKey]))
                    .filter((i) => inRange(parseDate(i.date)))
                    .reduce((s, i) => s + num(i.amount), 0)
            );
        const incomeTotal = sumInside(incomes, 'incomeType');
        const expenseTotal = sumInside(expenses, 'expenseType');
        const routeTotal = sumInside(routeExpenses, 'routeExpenseType');

        const dated = (list, ...keys) => list.filter((d) => inRange(parseDate(keys.map((k) => d[k]).find(Boolean))));
        const purNet = purchaseBulkNet(dated(data.purBulk, 'returnDate', 'createdAt'), batches, purchases);
        const custLoss = customerReturnLoss(
            dated(data.salesBulk, 'returnDate', 'createdAt'),
            dated(data.salesDamages, 'damageDate', 'createdAt'),
            dated(sales, 'deliveryDate', 'orderDate', 'createdAt')
        );
        othersProfit = r2(othersProfit + purNet.profit + Math.max(-custLoss, 0));
        othersLoss = r2(othersLoss + purNet.loss + Math.max(custLoss, 0));
        const adjNet = adjustmentNet(dated(data.adjustments || [], 'adjustmentDate', 'createdAt'));
        othersProfit = r2(othersProfit + adjNet.profit);
        othersLoss = r2(othersLoss + adjNet.loss);

        const netProfit = r2(grossProfit + incomeTotal + othersProfit - expenseTotal - routeTotal - othersLoss);

        return {
            totalSell, totalCost, grossProfit, orderCount,
            incomeTotal, othersProfit, expenseTotal, routeTotal, othersLoss, netProfit,
        };
    }, [data, filters]);

    const handleFilterChange = (e) => setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    const handleClearFilters = () => setFilters(EMPTY_FILTERS);
    const activeCount = Object.values(filters).filter(Boolean).length;

    const isGrossPositive = report.grossProfit >= 0;
    const isNetPositive = report.netProfit >= 0;

    const printRows = [
        { key: 'h-sales', label: 'SALES', inner: '', outer: '' },
        { key: 'sell', label: 'Total Sell', inner: '', outer: fmt(report.totalSell), amount: report.totalSell },
        { key: 'h-cost', label: 'COST OF SOLD PRODUCT', inner: '', outer: '' },
        { key: 'cost', label: 'Total Cost', inner: '', outer: fmt(report.totalCost), amount: report.totalCost },
        {
            key: 'gross',
            label: isGrossPositive ? 'Gross Profit' : 'Gross Loss',
            inner: '',
            outer: `${isGrossPositive ? '' : '-'}${fmt(Math.abs(report.grossProfit))}`,
            amount: report.grossProfit,
        },
        { key: 'h-other', label: 'OTHERS INCOME & EXPENSE', inner: '', outer: '' },
        { key: 'income', label: '(+) Income', inner: fmt(report.incomeTotal), outer: '' },
        ...(report.othersProfit > 0
            ? [{ key: 'oprofit', label: '(+) Others Profit', inner: fmt(report.othersProfit), outer: '' }]
            : []),
        { key: 'expense', label: '(-) Expense', inner: `(${fmt(report.expenseTotal)})`, outer: '' },
        { key: 'route', label: '(-) Route Expense', inner: `(${fmt(report.routeTotal)})`, outer: '' },
        ...(report.othersLoss > 0
            ? [{ key: 'oloss', label: '(-) Others Loss', inner: `(${fmt(report.othersLoss)})`, outer: '' }]
            : []),
        {
            key: 'net',
            label: isNetPositive ? 'Net Profit' : 'Net Loss',
            inner: '',
            outer: `${isNetPositive ? '' : '-'}${fmt(Math.abs(report.netProfit))}`,
            amount: report.netProfit,
            orders: report.orderCount,
        },
    ];

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">

            <div className="max-w-5xl mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaFileInvoiceDollar size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Income Statement</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Sales, cost, income ও expense এর পূর্ণ হিসাব</p>
                        </div>
                    </div>
                    <div className="no-print flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => fetchAll(true)}
                            aria-label="Refresh"
                            className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                            <FaSyncAlt size={12} className={refreshing ? 'animate-spin' : ''} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                    </div>
                </div>

                {/* Filter */}
                <div className="no-print bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            aria-expanded={showFilters}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <span className="text-xs font-medium text-brand-600">{showFilters ? 'Hide' : 'Show'}</span>
                        </button>
                        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2 ml-auto">
                            <WhatsAppButton page="acIncomeStatementReport" rows={printRows} disabled={loading} />
                            <PrintButton page="acIncomeStatementReport" rows={printRows} disabled={loading} />
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>
                    </div>

                    <div className={`${showFilters ? 'block' : 'hidden'} mt-4 pt-4 border-t border-slate-100`}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3">
                            <div>
                                <span className={labelCls}>Start Date</span>
                                <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                            </div>
                            <div>
                                <span className={labelCls}>End Date</span>
                                <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Statement */}
                <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">Statement</h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {report.orderCount} sales order(s)
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Sell: </span>
                                <span className="hidden sm:inline">Total Sell: </span>
                                ৳{fmt(report.totalSell)}
                            </span>
                            <span className={`${chip} bg-violet-50 text-violet-700`}>
                                <span className="sm:hidden">Cost: </span>
                                <span className="hidden sm:inline">Total Cost: </span>
                                ৳{fmt(report.totalCost)}
                            </span>
                            <span className={`${chip} ${isGrossPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                                <span className="sm:hidden">{isGrossPositive ? 'Gross: ' : 'G.Loss: '}</span>
                                <span className="hidden sm:inline">{isGrossPositive ? 'Gross Profit: ' : 'Gross Loss: '}</span>
                                ৳{fmt(Math.abs(report.grossProfit))}
                            </span>
                            <span className={`${chip} ${isNetPositive ? 'bg-sky-50 text-sky-700' : 'bg-rose-50 text-rose-700'}`}>
                                <span className="sm:hidden">{isNetPositive ? 'Net: ' : 'N.Loss: '}</span>
                                <span className="hidden sm:inline">{isNetPositive ? 'Net Profit: ' : 'Net Loss: '}</span>
                                ৳{fmt(Math.abs(report.netProfit))}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : (
                        <div className="px-0.5 pb-1">
                            {/* Sales */}
                            <SectionTitle>Sales</SectionTitle>
                            <Card>
                                <Row label="Total Sell" labelClass="text-indigo-700" outer={fmt(report.totalSell)} outerColor="indigo" highlight="bg-indigo-50/40" />
                            </Card>

                            {/* Cost of Sold Product */}
                            <SectionTitle>Cost of Sold Product</SectionTitle>
                            <Card>
                                <Row label="Total Cost" labelClass="text-violet-700" outer={fmt(report.totalCost)} outerColor="violet" highlight="bg-violet-50/40" />
                            </Card>

                            {/* Gross Profit */}
                            <div className="mt-4">
                                <Card className={isGrossPositive ? 'border-emerald-200' : 'border-rose-200'}>
                                    <Row
                                        label={isGrossPositive ? 'Gross Profit' : 'Gross Loss'}
                                        labelClass={isGrossPositive ? 'text-emerald-700' : 'text-rose-700'}
                                        outer={`${isGrossPositive ? '' : '-'}${fmt(Math.abs(report.grossProfit))}`}
                                        outerColor={isGrossPositive ? 'emerald' : 'rose'}
                                        highlight={isGrossPositive ? 'bg-emerald-50/60' : 'bg-rose-50/60'}
                                    />
                                </Card>
                            </div>

                            {/* Others Income & Expense */}
                            <SectionTitle>Others Income &amp; Expense</SectionTitle>
                            <Card>
                                <Row label="(+) Income" labelClass="text-emerald-700" inner={fmt(report.incomeTotal)} innerColor="emerald" />
                                {report.othersProfit > 0 && (
                                    <Row label="(+) Others Profit" labelClass="text-emerald-700" inner={fmt(report.othersProfit)} innerColor="emerald" />
                                )}
                                <Row label="(-) Expense" labelClass="text-rose-700" inner={`(${fmt(report.expenseTotal)})`} innerColor="rose" />
                                <Row label="(-) Route Expense" labelClass="text-amber-700" inner={`(${fmt(report.routeTotal)})`} innerColor="amber" />
                                {report.othersLoss > 0 && (
                                    <Row label="(-) Others Loss" labelClass="text-rose-700" inner={`(${fmt(report.othersLoss)})`} innerColor="rose" />
                                )}
                            </Card>

                            {/* Net Profit */}
                            <div className="mt-4">
                                <Card className={isNetPositive ? 'border-emerald-200' : 'border-rose-200'}>
                                    <Row
                                        label={isNetPositive ? 'Net Profit' : 'Net Loss'}
                                        labelClass={isNetPositive ? 'text-emerald-700' : 'text-rose-700'}
                                        outer={`${isNetPositive ? '' : '-'}${fmt(Math.abs(report.netProfit))}`}
                                        outerColor={isNetPositive ? 'emerald' : 'rose'}
                                        highlight={isNetPositive ? 'bg-emerald-50/60' : 'bg-rose-50/60'}
                                    />
                                </Card>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AcIncomeStatementRepo;