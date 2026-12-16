import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FileText, PackageX, User, Truck, AlertTriangle, Undo2, Phone, Mail, MapPin, Calendar, Building2 } from 'lucide-react';
// NOTE: SalesDetails file এ যে path আছে, সেই একই path
import {
    PrintPage,
    ActionBar,
    TableBox,
    headCls,
    SectionHeading,
    LoadingState,
    NotFoundState,
    CardList,
    ItemCard,
    Qty,
} from '../../Purchase/PurchasePrintUi';

const BUSINESS = {
    name: 'ইসরাইল এন্টারপ্রাইজ',
    address: 'শাহজী পাড়া, বড় বাজার, মেহেরপুর',
    phone: '01997074920',
    email: 'jakoberjak2017@gmail.com',
};

const th = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
const td = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';

// ---------- helpers ----------
const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round(n(v) * 100) / 100;
const money = (v) => `৳${n(v).toFixed(2)}`;
const uniq = (arr) => [...new Set(arr.filter(Boolean))];
const avg = (amt, qty, fallback) => (n(qty) > 0 ? n(amt) / n(qty) : n(fallback));

const getRowGross = (it) =>
    n(it.unitQty) * n(it.sellPriceUnit) + n(it.subQty) * n(it.sellPriceSub) + n(it.pcsQty) * n(it.sellPricePcs);

const getRowCost = (it) =>
    n(it.unitQty) * n(it.costPriceUnit) + n(it.subQty) * n(it.costPriceSub) + n(it.pcsQty) * n(it.costPricePcs);

const getItemDiscount = (it) => {
    if (it.discountAmount !== undefined && it.discountAmount !== null) return n(it.discountAmount);
    return it.discountType === 'percent' ? (getRowGross(it) * n(it.discount)) / 100 : n(it.discount);
};

const getOrderSubTotal = (o) => {
    const v = o.subTotal ?? o.grandTotal;
    if (v !== undefined && v !== null && v !== '') return n(v);
    return (o.items || []).reduce((s, it) => s + getRowGross(it), 0);
};

const getOrderPwd = (o) => {
    if (o.productWiseDiscount !== undefined && o.productWiseDiscount !== null && o.productWiseDiscount !== '')
        return n(o.productWiseDiscount);
    return (o.items || []).reduce((s, it) => s + getItemDiscount(it), 0);
};

const getOrderOverall = (o) => {
    if (o.overallDiscountValue !== undefined && o.overallDiscountValue !== null && o.overallDiscountValue !== '')
        return n(o.overallDiscountValue);
    const after = getOrderSubTotal(o) - getOrderPwd(o);
    return o.overallDiscountType === 'percent' ? (after * n(o.overallDiscount)) / 100 : n(o.overallDiscount);
};

const getOrderAdjustment = (o) => (o.adjustment?.type === '-' ? -n(o.adjustment?.amount) : n(o.adjustment?.amount));

// একই product এর সব invoice এর row এক করা
const mergeItems = (lists, { withDiscount = false } = {}) => {
    const map = new Map();
    lists.forEach((list) => {
        (list || []).forEach((it) => {
            const key = String(it.productId || it.productName);
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    productName: it.productName,
                    company: it.company,
                    companyContact: it.companyContact,
                    unit: it.unit,
                    subUnit: it.subUnit,
                    parentMode: it.parentMode === true,
                    pcsPerUnit: it.pcsPerUnit,
                    pcsPerSub: it.pcsPerSub,
                    sellPriceUnit: it.sellPriceUnit,
                    sellPriceSub: it.sellPriceSub,
                    sellPricePcs: it.sellPricePcs,
                    costPriceUnit: it.costPriceUnit,
                    costPriceSub: it.costPriceSub,
                    costPricePcs: it.costPricePcs,
                    unitQty: 0, subQty: 0, pcsQty: 0, totalQty: 0,
                    freeUnitQty: 0, freeSubQty: 0, freePcsQty: 0, freeQty: 0,
                    unitAmt: 0, subAmt: 0, pcsAmt: 0,
                    costUnitAmt: 0, costSubAmt: 0, costPcsAmt: 0, costTotal: 0,
                    hasCost: false,
                    discountAmt: 0,
                    itemTotal: 0,
                });
            }
            const g = map.get(key);
            ['unitQty', 'subQty', 'pcsQty', 'freeUnitQty', 'freeSubQty', 'freePcsQty', 'freeQty'].forEach((f) => {
                g[f] += n(it[f]);
            });
            g.totalQty += n(it.totalPcs ?? it.totalQty);
            g.unitAmt += n(it.unitQty) * n(it.sellPriceUnit);
            g.subAmt += n(it.subQty) * n(it.sellPriceSub);
            g.pcsAmt += n(it.pcsQty) * n(it.sellPricePcs);
            g.costUnitAmt += n(it.unitQty) * n(it.costPriceUnit);
            g.costSubAmt += n(it.subQty) * n(it.costPriceSub);
            g.costPcsAmt += n(it.pcsQty) * n(it.costPricePcs);
            g.costTotal += n(it.itemCostTotal ?? getRowCost(it));
            if ([it.itemCostTotal, it.costPriceUnit, it.costPriceSub, it.costPricePcs].some((v) => v !== undefined && v !== null && v !== '')) {
                g.hasCost = true;
            }
            const disc = withDiscount ? getItemDiscount(it) : 0;
            g.discountAmt += disc;
            g.itemTotal += n(it.itemTotal ?? it.subtotal ?? getRowGross(it) - disc);
        });
    });
    return Array.from(map.values());
};

const mergeFreeItems = (lists) => {
    const map = new Map();
    lists.forEach((list) => {
        (list || []).forEach((it) => {
            const key = String(it.productId || it.productName);
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    productName: it.productName,
                    company: it.company,
                    companyContact: it.companyContact,
                    unit: it.unit,
                    subUnit: it.subUnit,
                    parentMode: it.parentMode === true,
                    unitQty: 0, subQty: 0, pcsQty: 0, totalQty: 0,
                });
            }
            const g = map.get(key);
            ['unitQty', 'subQty', 'pcsQty', 'totalQty'].forEach((f) => {
                g[f] += n(it[f]);
            });
        });
    });
    return Array.from(map.values());
};

const splitQty = (total, perUnit, perSub, parentMode) => {
    if (perUnit > 0) {
        const u = Math.floor(total / perUnit);
        let rest = total - u * perUnit;
        let s = 0;
        if (parentMode && perSub > 0) {
            s = Math.floor(rest / perSub);
            rest -= s * perSub;
        }
        return [u, s, r2(rest)];
    }
    return [0, 0, total];
};

// Main + Free + Others Free
const getCombinedQty = (row, othersQty) => {
    const total = n(row.totalQty) + n(row.freeQty) + n(othersQty);
    const perSub = n(row.pcsPerSub);
    const perUnit =
        n(row.pcsPerUnit) > 0
            ? n(row.pcsPerUnit)
            : n(row.unitQty) > 0
                ? (n(row.totalQty) - n(row.pcsQty) - n(row.subQty) * perSub) / n(row.unitQty)
                : 0;
    const [u, s, p] = splitQty(total, perUnit, perSub, row.parentMode);
    return { u, s, p, total };
};

const compTxt = (it) => (it.companyContact ? `${it.company} (${it.companyContact})` : it.company);
const compNode = (it) => (
    <>
        {it.company}
        {it.companyContact && <div className="text-[11px] text-slate-400">{it.companyContact}</div>}
    </>
);

// 0 হলে সেই অংশ দেখাবে না
const qtyText = (u, s, p, item) => {
    const parts = [];
    if (n(u) > 0) parts.push(`${u} ${item.unit || 'Unit'}`);
    if (item.parentMode && n(s) > 0) parts.push(`${s} ${item.subUnit || 'Sub'}`);
    if (n(p) > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const QtyLine = ({ label, cls, u, s, p, total, item }) => (
    <div className={`font-semibold ${cls}`}>
        {label && <span className="font-bold mr-1">{label}:</span>}
        {qtyText(u, s, p, item)}
        <b className="ml-1 px-1.5 py-0.5 rounded-md text-[11px] font-extrabold bg-brand-50 text-brand-700">({total})</b>
    </div>
);

// Unit / Sub / Pcs এর price line
const priceLines = (row, type) => {
    const cost = type === 'cost';
    const line = (key, label, amt, qty, fallback) => ({ key, label, total: amt, price: avg(amt, qty, fallback) });
    return [
        line('unit', row.unit || 'Unit', cost ? row.costUnitAmt : row.unitAmt, row.unitQty, cost ? row.costPriceUnit : row.sellPriceUnit),
        row.parentMode && line('sub', row.subUnit || 'Sub', cost ? row.costSubAmt : row.subAmt, row.subQty, cost ? row.costPriceSub : row.sellPriceSub),
        line('pcs', 'Pcs', cost ? row.costPcsAmt : row.pcsAmt, row.pcsQty, cost ? row.costPricePcs : row.sellPricePcs),
    ].filter(Boolean);
};

const PriceStack = ({ row, type }) => {
    if (type === 'cost' && !row.hasCost) return <span className="text-slate-400">—</span>;
    return (
        <div className="space-y-1">
            {priceLines(row, type).map((l) => (
                <div key={l.key} className="whitespace-nowrap tabular-nums">
                    <span className={`block font-bold ${type === 'cost' ? 'text-orange-600' : 'text-emerald-600'}`}>{money(l.total)}</span>
                    <span className="block text-[10px] text-slate-400">({money(l.price)}/{l.label})</span>
                </div>
            ))}
        </div>
    );
};

const PriceBox = ({ row, type }) => {
    const cost = type === 'cost';
    return (
        <div className={`min-w-0 rounded-lg border p-2 ${cost ? 'border-amber-200 bg-amber-50/60 print:hidden' : 'border-emerald-200 bg-emerald-50/60'}`}>
            <p className={`text-[11px] font-bold ${cost ? 'text-amber-700' : 'text-emerald-700'}`}>{cost ? 'Cost Price' : 'Sell Price'}</p>
            {!cost || row.hasCost ? (
                <>
                    <div className="mt-1 space-y-1">
                        {priceLines(row, type).map((l) => (
                            <div key={l.key} className="min-w-0">
                                <p className="text-[9px] text-slate-500 truncate">{l.label} × {money(l.price)}</p>
                                <p className="text-[11px] font-semibold text-slate-800 tabular-nums">{money(l.total)}</p>
                            </div>
                        ))}
                    </div>
                    <div className={`mt-1.5 pt-1.5 border-t flex flex-wrap items-center justify-between gap-x-1 ${cost ? 'border-amber-200 text-amber-700' : 'border-emerald-200 text-emerald-700'}`}>
                        <span className="text-[10px] font-semibold">Total</span>
                        <span className="text-xs font-extrabold tabular-nums">{money(cost ? row.costTotal : row.itemTotal)}</span>
                    </div>
                </>
            ) : (
                <p className="mt-1 text-xs text-slate-400">—</p>
            )}
        </div>
    );
};

// ---------- UI ----------
const Tag = ({ children }) => (
    <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-1 sm:mb-2 uppercase">
        {children}
    </span>
);

const InfoBox = ({ icon, iconCls, label, value }) => (
    <div className="min-w-0 bg-white p-2 sm:p-4 rounded-lg sm:rounded-xl border border-slate-200 flex items-center gap-2 sm:gap-3 print:border-none print:p-0">
        <div className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 print:hidden ${iconCls}`}>{icon}</div>
        <div className="min-w-0">
            <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide">{label}</p>
            <p className="text-xs sm:text-sm font-semibold text-slate-800 break-words">{value || 'N/A'}</p>
        </div>
    </div>
);

const SumLine = ({ label, value, cls = 'text-slate-800', extra }) => (
    <div className="flex justify-between gap-2 py-1 text-slate-600">
        <span>{label}</span>
        <span className={`font-semibold tabular-nums text-right ${cls}`}>
            {value}
            {extra && <span className="text-[10px] text-slate-400 ml-1">({extra})</span>}
        </span>
    </div>
);

// Damage / Return (mobile card + desktop table)
const AdjList = ({ rows, tone, divide, hover }) => (
    <>
        <CardList>
            {rows.map((row, i) => (
                <div key={row.key} className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <div className="flex items-start gap-2">
                        <span className="w-5 h-5 shrink-0 rounded-md bg-slate-100 text-[10px] font-bold text-slate-500 flex items-center justify-center">{i + 1}</span>
                        <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold text-slate-800 break-words">{row.productName}</p>
                            <p className="text-[10px] text-slate-500 break-words">{compTxt(row)}</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 p-2 text-[11px]">
                            <p className="font-bold text-orange-600 mb-1">Quantity</p>
                            <Qty u={row.unitQty} unit={row.unit} s={row.subQty} sub={row.subUnit} parent={row.parentMode} p={row.pcsQty} total={row.totalQty} />
                        </div>
                        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 p-2 text-[11px]">
                            <p className="font-bold text-emerald-600 mb-1">Free Quantity</p>
                            <Qty u={row.freeUnitQty} unit={row.unit} s={row.freeSubQty} sub={row.subUnit} parent={row.parentMode} p={row.freePcsQty} total={row.freeQty} />
                        </div>
                        <PriceBox row={row} type="cost" />
                        <PriceBox row={row} type="sell" />
                    </div>
                </div>
            ))}
        </CardList>

        <TableBox k="ret">
            <thead>
                <tr className={headCls(tone)}>
                    <th className={`${th} rounded-l-xl`}>SL</th>
                    <th className={th}>Product</th>
                    <th className={th}>Company</th>
                    <th className={th}>Quantity</th>
                    <th className={th}>Free Quantity</th>
                    <th className={`${th} text-right print:hidden`}>Cost Price</th>
                    <th className={`${th} text-right`}>Sell Price</th>
                    <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
                </tr>
            </thead>
            <tbody className={`divide-y ${divide} text-xs text-slate-700`}>
                {rows.map((row, i) => (
                    <tr key={row.key} className={`${hover} transition-colors`}>
                        <td className={`${td} font-medium text-slate-400`}>{i + 1}</td>
                        <td className={`${td} font-semibold text-slate-800`}>{row.productName}</td>
                        <td className={`${td} text-slate-600`}>{compNode(row)}</td>
                        <td className={td}>
                            {row.totalQty > 0 ? (
                                <QtyLine cls="text-orange-600" u={row.unitQty} s={row.subQty} p={row.pcsQty} total={row.totalQty} item={row} />
                            ) : '-'}
                        </td>
                        <td className={td}>
                            {row.freeQty > 0 ? (
                                <QtyLine cls="text-emerald-600" u={row.freeUnitQty} s={row.freeSubQty} p={row.freePcsQty} total={row.freeQty} item={row} />
                            ) : '-'}
                        </td>
                        <td className={`${td} text-right print:hidden`}><PriceStack row={row} type="cost" /></td>
                        <td className={`${td} text-right`}><PriceStack row={row} type="sell" /></td>
                        <td className={`${td} text-right tabular-nums`}>
                            <div className="font-bold text-slate-900">{money(row.itemTotal)}</div>
                            {row.hasCost && <div className="text-[11px] font-semibold text-amber-700 print:hidden">Cost {money(row.costTotal)}</div>}
                        </td>
                    </tr>
                ))}
            </tbody>
        </TableBox>
    </>
);

const SaleCustomerSumDetails = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const ids = location.state?.ids || [];
    const backTo = location.state?.from || -1;

    const [loading, setLoading] = useState(true);
    const [orders, setOrders] = useState([]);
    const [users, setUsers] = useState([]);

    useEffect(() => {
        fetch('http://localhost:5000/user')
            .then((r) => r.json())
            .then((d) => setUsers(Array.isArray(d) ? d : []))
            .catch(() => { });
    }, []);

    useEffect(() => {
        if (!ids.length) {
            setLoading(false);
            return;
        }
        Promise.all(
            ids.map((id) =>
                fetch(`http://localhost:5000/sales/${id}`)
                    .then((r) => r.json())
                    .catch(() => null)
            )
        ).then((list) => {
            setOrders(list.filter((o) => o && o._id));
            setLoading(false);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const goBack = () => navigate(backTo);

    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading summary..." />
            </PrintPage>
        );
    }

    if (orders.length === 0) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Summary Not Found"
                    text="Report page theke customer e click kore ashun (page refresh korle data hariye jay)."
                    backLabel="Back"
                    onBack={goBack}
                />
            </PrintPage>
        );
    }

    const first = orders[0];
    const withPh = (name, uid) => {
        const ph = users.find((u) => String(u._id) === String(uid))?.phone;
        return name && ph ? `${name} (${ph})` : name;
    };

    // ---------- merge ----------
    const items = mergeItems(orders.map((o) => o.items), { withDiscount: true });
    const freeItems = mergeFreeItems(orders.map((o) => o.freeItems));
    const damageItems = mergeItems(orders.map((o) => o.damageItems));
    const returnItems = mergeItems(orders.map((o) => o.returnItems));

    const sum = (fn) => orders.reduce((s, o) => s + fn(o), 0);
    const subTotal = sum(getOrderSubTotal);
    const pwd = sum(getOrderPwd);
    const pwdPct = subTotal > 0 ? (pwd / subTotal) * 100 : 0;
    const overall = sum(getOrderOverall);
    const afterProduct = subTotal - pwd;
    const overallPct = afterProduct > 0 ? (overall / afterProduct) * 100 : 0;
    const adjustment = sum(getOrderAdjustment);
    const damageAdj = sum((o) => n(o.damageAdjustmentAmount));
    const returnAdj = sum((o) => n(o.returnAdjustmentAmount));
    const prevGet = sum((o) => (o.previousBalanceType === 'Due' ? n(o.previousBalanceAmount) : 0));
    const prevPay = sum((o) => (o.previousBalanceType === 'Get' ? n(o.previousBalanceAmount) : 0));
    const payable = r2(sum((o) => n(o.payableAmount ?? o.grandTotal)));
    const paid = sum((o) => n(o.paidAmount));
    const due = r2(
        sum((o) => {
            const p = n(o.payableAmount ?? o.grandTotal);
            return p < 0 ? p + n(o.paidAmount) : p - n(o.paidAmount);
        })
    );

    const normal = orders.filter((o) => !o.directSales);
    const srList = uniq(normal.map((o) => withPh(o.sr, o.srId)));
    const deliveryList = uniq(normal.map((o) => withPh(o.deliveredBy, o.deliveredById)));
    const routeList = uniq(normal.map((o) => o.route));
    const dates = uniq(orders.map((o) => o.orderDate));
    const directCount = orders.length - normal.length;
    const notes = uniq(orders.map((o) => o.orderNote));

    const rowInfo = (row) => {
        const gross = row.unitAmt + row.subAmt + row.pcsAmt;
        const others = freeItems.find((f) => f.key === row.key)?.totalQty || 0;
        return {
            discPct: gross > 0 ? (row.discountAmt / gross) * 100 : 0,
            cq: getCombinedQty(row, others),
        };
    };

    return (
        <PrintPage>
            <ActionBar backLabel="Back" onBack={goBack} onPrint={() => window.print()} printLabel="Print Summary" />

            <div className="flex flex-col gap-4 print:gap-0">
                {/* Party */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden print:border-none print:rounded-none">
                    <div className="p-3 sm:p-5 bg-slate-50/60 print:bg-white print:p-0 print:pb-3 print:border-b-2">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-4">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-brand-50 flex items-center justify-center shrink-0 print:hidden">
                                    <Building2 className="w-[18px] h-[18px] sm:w-6 sm:h-6 text-brand-600" />
                                </div>
                                <div className="min-w-0">
                                    <h1 className="text-sm sm:text-lg font-bold text-slate-800 leading-tight">{BUSINESS.name}</h1>
                                    <p className="text-[10px] sm:text-xs text-slate-500 flex items-start gap-1 sm:gap-1.5 mt-0.5">
                                        <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 mt-px print:hidden" /> {BUSINESS.address}
                                    </p>
                                </div>
                            </div>
                            <div className="text-[10px] sm:text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5 sm:block sm:space-y-1">
                                <p className="flex items-center gap-1.5 sm:gap-2"><Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 print:hidden" /> {BUSINESS.phone}</p>
                                <p className="flex items-center gap-1.5 sm:gap-2 break-all"><Mail className="w-3 h-3 sm:w-3.5 sm:h-3.5 print:hidden" /> {BUSINESS.email}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-3 sm:mt-4">
                            <div className="min-w-0 rounded-lg sm:rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4">
                                <Tag>Bill From</Tag>
                                <p className="text-xs sm:text-base font-bold text-slate-800 break-words">{BUSINESS.name}</p>
                                <p className="text-[10px] sm:text-xs text-slate-600 mt-0.5">{BUSINESS.phone}</p>
                                <p className="text-[10px] sm:text-xs text-slate-600 break-words">{BUSINESS.address}</p>
                            </div>
                            <div className="min-w-0 rounded-lg sm:rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4">
                                <div className="flex flex-col sm:flex-row justify-between items-start gap-1.5 sm:gap-2">
                                    <div className="min-w-0">
                                        <Tag>Bill To</Tag>
                                        <p className="text-xs sm:text-base font-bold text-slate-800 break-words">{first.customer}</p>
                                        <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5">{first.phone}</p>
                                        <p className="text-[10px] sm:text-xs text-slate-500 break-words">{first.shippingAddress || first.address || 'N/A'}</p>
                                        <div className="flex flex-wrap gap-1 mt-1">
                                            {routeList.map((r) => (
                                                <span key={r} className="text-[9px] sm:text-[10px] font-semibold bg-teal-50 text-teal-700 px-1.5 sm:px-2 py-0.5 rounded-md border border-teal-100">
                                                    Route: {r}
                                                </span>
                                            ))}
                                            {directCount > 0 && (
                                                <span className="text-[9px] sm:text-[10px] font-bold bg-emerald-600 text-white px-1.5 py-0.5 rounded-md">
                                                    ⚡ Direct Sales ({directCount})
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="sm:text-right space-y-1">
                                        <p className="text-[10px] sm:text-xs text-slate-500 flex items-start sm:justify-end gap-1">
                                            <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-brand-500 shrink-0" />
                                            <span>
                                                {dates.length > 1 ? `${dates.length} দিনের Order` : `Order Date: ${dates[0] || 'N/A'}`}
                                            </span>
                                        </p>
                                        <p className="text-[10px] sm:text-xs font-semibold text-slate-700 bg-slate-100 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md inline-block">
                                            Invoices: <span className="text-brand-700">{orders.length}</span>
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-2 sm:mt-3 rounded-lg sm:rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4 print:border-none print:p-0">
                            <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Included Invoices</p>
                            <div className="flex flex-wrap gap-1.5">
                                {orders.map((o) => (
                                    <button
                                        key={o._id}
                                        type="button"
                                        onClick={() => navigate(`/sales-details/${o._id}`)}
                                        className="text-[10px] sm:text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 px-2 py-0.5 rounded-md cursor-pointer"
                                    >
                                        {o.orderNo || o.invoiceNo}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-2 sm:mt-3">
                            <InfoBox icon={<User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-600" />} iconCls="bg-brand-50" label="SR" value={srList.join(', ')} />
                            <InfoBox icon={<Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600" />} iconCls="bg-emerald-50" label="Delivery Man" value={deliveryList.join(', ')} />
                        </div>
                    </div>
                </div>

                {/* Main products */}
                {items.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                        <CardList>
                            {items.map((row, index) => {
                                const { discPct, cq } = rowInfo(row);
                                const boxes = [
                                    { label: 'Main', cls: 'text-orange-600', value: <Qty u={row.unitQty} unit={row.unit} s={row.subQty} sub={row.subUnit} parent={row.parentMode} p={row.pcsQty} total={row.totalQty} /> },
                                    { label: 'Free', cls: 'text-emerald-600', value: <Qty u={row.freeUnitQty} unit={row.unit} s={row.freeSubQty} sub={row.subUnit} parent={row.parentMode} p={row.freePcsQty} total={row.freeQty} /> },
                                    { label: 'Total Qty', cls: 'text-brand-700', value: <Qty u={cq.u} unit={row.unit} s={cq.s} sub={row.subUnit} parent={row.parentMode} p={cq.p} total={cq.total} /> },
                                    { label: 'Price (Unit)', side: 'right', value: `${money(row.unitAmt)} (${money(avg(row.unitAmt, row.unitQty, row.sellPriceUnit))})` },
                                    row.parentMode && { label: 'Price (Sub)', side: 'right', cls: 'text-fuchsia-600', value: `${money(row.subAmt)} (${money(avg(row.subAmt, row.subQty, row.sellPriceSub))})` },
                                    { label: 'Price (PCS)', side: 'right', value: `${money(row.pcsAmt)} (${money(avg(row.pcsAmt, row.pcsQty, row.sellPricePcs))})` },
                                    { label: 'Discount', side: 'right', cls: 'text-rose-600', value: `${money(row.discountAmt)} (${discPct.toFixed(2)}%)` },
                                ].filter(Boolean);
                                return (
                                    <ItemCard key={row.key} index={index + 1} title={row.productName} sub={compTxt(row)} total={money(row.itemTotal)} boxes={boxes} />
                                );
                            })}
                        </CardList>

                        <TableBox k="main">
                            <thead>
                                <tr className={headCls('brand')}>
                                    <th className={`${th} rounded-l-xl`}>SL</th>
                                    <th className={th}>Product Name</th>
                                    <th className={th}>Company</th>
                                    <th className={th}>Quantity</th>
                                    <th className={th}>Total Qty</th>
                                    <th className={`${th} text-right`}>Price (Unit)</th>
                                    <th className={`${th} text-right`}>Price (PCS)</th>
                                    <th className={`${th} text-right`}>Discount</th>
                                    <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                                {items.map((row, index) => {
                                    const { discPct, cq } = rowInfo(row);
                                    return (
                                        <tr key={row.key} className="hover:bg-slate-50/70 transition-colors">
                                            <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                            <td className={`${td} font-semibold text-slate-800`}>{row.productName}</td>
                                            <td className={`${td} text-slate-600`}>{compNode(row)}</td>
                                            <td className={td}>
                                                <div className="space-y-0.5">
                                                    {(row.totalQty > 0 || row.freeQty <= 0) && (
                                                        <QtyLine label={row.freeQty > 0 ? 'Main' : ''} cls="text-orange-600" u={row.unitQty} s={row.subQty} p={row.pcsQty} total={row.totalQty} item={row} />
                                                    )}
                                                    {row.freeQty > 0 && (
                                                        <QtyLine label="Free" cls="text-emerald-600" u={row.freeUnitQty} s={row.freeSubQty} p={row.freePcsQty} total={row.freeQty} item={row} />
                                                    )}
                                                </div>
                                            </td>
                                            <td className={td}>
                                                <QtyLine cls="text-brand-700" u={cq.u} s={cq.s} p={cq.p} total={cq.total} item={row} />
                                            </td>
                                            <td className={`${td} text-right`}>
                                                <span className="block font-bold text-orange-600">{money(row.unitAmt)}</span>
                                                <span className="block text-[10px] text-slate-400">({money(avg(row.unitAmt, row.unitQty, row.sellPriceUnit))}/{row.unit || 'unit'})</span>
                                                {row.parentMode && (
                                                    <div className="mt-1">
                                                        <span className="block font-bold text-fuchsia-600">{money(row.subAmt)}</span>
                                                        <span className="block text-[10px] text-slate-400">({money(avg(row.subAmt, row.subQty, row.sellPriceSub))}/{row.subUnit || 'sub'})</span>
                                                    </div>
                                                )}
                                            </td>
                                            <td className={`${td} text-right`}>
                                                <span className="block font-bold text-emerald-600">{money(row.pcsAmt)}</span>
                                                <span className="block text-[10px] text-slate-400">({money(avg(row.pcsAmt, row.pcsQty, row.sellPricePcs))}/pcs)</span>
                                            </td>
                                            <td className={`${td} text-right`}>
                                                <span className="block font-bold text-rose-600">{money(row.discountAmt)}</span>
                                                <span className="block text-[10px] text-slate-400">({discPct.toFixed(2)}%)</span>
                                            </td>
                                            <td className={`${td} text-right font-bold text-slate-900`}>{money(row.itemTotal)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </TableBox>
                    </div>
                )}

                {/* Others Free */}
                {freeItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0 print:pt-4">
                        <SectionHeading tone="amber">
                            <PackageX className="w-3.5 h-3.5" /> Others Free Products
                        </SectionHeading>
                        <CardList>
                            {freeItems.map((row, index) => (
                                <ItemCard
                                    key={row.key}
                                    index={index + 1}
                                    title={row.productName}
                                    sub={compTxt(row)}
                                    boxes={[
                                        {
                                            label: 'Quantity',
                                            cls: 'text-emerald-600',
                                            value: <Qty u={row.unitQty} unit={row.unit} s={row.subQty} sub={row.subUnit} parent={row.parentMode} p={row.pcsQty} total={row.totalQty} />,
                                        },
                                    ]}
                                />
                            ))}
                        </CardList>
                        <TableBox k="free">
                            <thead>
                                <tr className={headCls('amber')}>
                                    <th className={`${th} rounded-l-xl`}>SL</th>
                                    <th className={th}>Product</th>
                                    <th className={th}>Company</th>
                                    <th className={`${th} rounded-r-xl`}>Quantity</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-amber-100 text-xs text-slate-700">
                                {freeItems.map((row, index) => (
                                    <tr key={row.key} className="hover:bg-amber-50/40 transition-colors">
                                        <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                        <td className={`${td} font-semibold text-slate-800`}>{row.productName}</td>
                                        <td className={`${td} text-slate-600`}>{compNode(row)}</td>
                                        <td className={td}>
                                            <QtyLine cls="text-emerald-600" u={row.unitQty} s={row.subQty} p={row.pcsQty} total={row.totalQty} item={row} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </TableBox>
                    </div>
                )}

                {/* Damage */}
                {damageItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                        <SectionHeading tone="red">
                            <AlertTriangle className="w-3.5 h-3.5" /> Damage Products
                        </SectionHeading>
                        <AdjList rows={damageItems} tone="red" divide="divide-red-100" hover="hover:bg-red-50/40" />
                    </div>
                )}

                {/* Return */}
                {returnItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                        <SectionHeading tone="violet">
                            <Undo2 className="w-3.5 h-3.5" /> Return Products
                        </SectionHeading>
                        <AdjList rows={returnItems} tone="violet" divide="divide-violet-100" hover="hover:bg-violet-50/40" />
                    </div>
                )}

                {/* Totals + Note */}
                <div className="order-1 flex flex-col-reverse sm:flex-row justify-between items-start gap-4">
                    <div className="w-full sm:flex-1 min-w-0">
                        {notes.length > 0 && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-xl">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Order Note:
                                </h4>
                                {notes.map((t) => (
                                    <p key={t} className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{t}</p>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 lg:w-96 shrink-0 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs print:shadow-none">
                        <h4 className="pb-2 mb-1 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">Invoice Summary</h4>
                        <SumLine label="Subtotal:" value={money(subTotal)} />
                        <SumLine label="Product Wise Discount:" value={`- ${money(pwd)}`} cls="text-rose-600" extra={`${pwdPct.toFixed(2)}%`} />
                        {overall > 0 && (
                            <SumLine label="Overall Discount:" value={`- ${money(overall)}`} cls="text-rose-600" extra={`${overallPct.toFixed(2)}%`} />
                        )}
                        {Math.abs(adjustment) > 0.004 && (
                            <SumLine label="Adjustment:" value={`${adjustment < 0 ? '- ' : '+ '}${money(Math.abs(adjustment))}`} cls={adjustment < 0 ? 'text-rose-600' : 'text-slate-800'} />
                        )}
                        {damageAdj > 0 && <SumLine label="Damage Products Amount:" value={`- ${money(damageAdj)}`} cls="text-red-600" />}
                        {returnAdj > 0 && <SumLine label="Return Products Amount:" value={`- ${money(returnAdj)}`} cls="text-violet-600" />}
                        {prevGet > 0 && <SumLine label="Previous Get:" value={`+ ${money(prevGet)}`} cls="text-sky-600" />}
                        {prevPay > 0 && <SumLine label="Previous Pay:" value={`- ${money(prevPay)}`} cls="text-rose-600" />}
                        <div className="border-t border-slate-100">
                            <SumLine label={payable < 0 ? 'Payable Amount:' : 'Receivable Amount:'} value={money(Math.abs(payable))} />
                        </div>
                        <SumLine label={payable < 0 ? 'Paid Amount:' : 'Received Amount:'} value={money(paid)} />
                        <SumLine
                            label={due < 0 ? 'Pay Amount:' : 'Due Amount:'}
                            value={money(Math.abs(due))}
                            cls={due < 0 ? 'text-rose-600' : 'text-sky-600'}
                        />
                    </div>
                </div>
            </div>
        </PrintPage>
    );
};

export default SaleCustomerSumDetails;