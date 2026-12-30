import { getBatchCostPerPcs } from '../../Inventory/Stock/StockBatch';

const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round(num(n) * 100) / 100;

const toDay = (v) => {
    if (!v) return 0;
    const s = String(v).split(',')[0].trim();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
    const d = iso ? new Date(+iso[1], +iso[2] - 1, +iso[3]) : m ? new Date(+m[3], +m[2] - 1, +m[1]) : new Date(s);
    return isNaN(d) ? 0 : new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

export const inRange = (value, from, to) => {
    const day = toDay(value);
    if (from && day < toDay(from)) return false;
    if (to && day > toDay(to)) return false;
    return true;
};

// company bulk return: return দাম - stock cost
export const purchaseBulkNet = (list, batches, purchases) => {
    const bMap = new Map((batches || []).map((b) => [String(b._id), b]));
    const pMap = new Map((purchases || []).map((p) => [String(p._id), p]));
    let profit = 0;
    let loss = 0;
    (list || []).forEach((r) => {
        if (!r.fromPurchase && r.status !== 'Approved') return;
        (r.items || []).forEach((it) => {
            const qty = num(it.totalPcs);
            const allocs = (r.stockAllocations || []).filter(
                (a) => String(a.productId) === String(it.productId) && (a.kind || (a.pool === 'paid' ? 'main' : 'free')) === 'main'
            );
            if (qty <= 0 || !allocs.length) return;
            const cost = allocs.reduce((s, a) => {
                const b = bMap.get(String(a.batchId));
                return s + (b ? getBatchCostPerPcs(b, pMap.get(String(b.purchaseId))) : 0) * num(a.qty);
            }, 0);
            const p = r2(num(it.buyPrice) * qty - cost);
            if (p > 0) profit += p;
            else loss -= p;
        });
    });
    return { profit: r2(profit), loss: r2(loss) };
};

// customer bulk / damage return এর নিট ক্ষতি
export const customerReturnLoss = (bulkReturns, salesDamages, sales) => {
    let loss = 0;
    (bulkReturns || []).forEach((r) => {
        if (r.returnCostAmount != null) loss += num(r.returnAmount) - num(r.returnCostAmount);
    });
    (salesDamages || []).forEach((d) => {
        if (d.customer && d.damageCostAmount != null) loss += num(d.damageAmount) - num(d.damageCostAmount);
    });
    (sales || []).forEach((s) => {
        if (s.status !== 'Delivered') return;
        (s.damageItems || []).forEach((it) => {
            if ((num(it.totalQty) > 0 || num(it.freeQty) > 0) && it.itemCostTotal != null) {
                loss += num(it.itemTotal ?? it.subtotal) - num(it.itemCostTotal);
            }
        });
    });
    return r2(loss);
};

// stock adjustment (Net Profit toggle On): In = লাভ, Out = ক্ষতি (main qty x cost)
export const adjustmentRows = (list) => {
    const out = [];
    (list || []).forEach((a) => {
        (a.items || []).forEach((it, idx) => {
            if (it.inNetProfit === false) return;
            const qty = num(it.totalQty);
            const cost = num(it.costPrice);
            const amount = r2(qty * cost);
            if (amount <= 0) return;
            out.push({
                key: `adj-${a._id}-${idx}`,
                date: a.adjustmentDate || a.createdAt,
                company: a.company || '',
                phone: a.phone || '',
                invoiceNo: a.invoiceNo,
                product: it.productName,
                qty,
                cost,
                amount,
                profit: it.mainType === 'out' ? -amount : amount,
            });
        });
    });
    return out;
};

export const adjustmentNet = (list) => {
    let profit = 0;
    let loss = 0;
    adjustmentRows(list).forEach((x) => {
        if (x.profit > 0) profit += x.amount;
        else loss += x.amount;
    });
    return { profit: r2(profit), loss: r2(loss) };
};