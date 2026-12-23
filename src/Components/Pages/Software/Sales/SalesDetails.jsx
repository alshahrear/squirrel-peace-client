import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { FileText, PackageX, AlertTriangle, Undo2, Phone, MapPin, Calendar, Building2, ArrowLeft } from 'lucide-react';
// NOTE: PurchasePrintUi er path tomar folder structure onujayi thik kore nio
import {
    PrintPage,
    Toggle,
    TableBox,
    headCls,
    SectionHeading,
    LoadingState,
    NotFoundState,
    CardList,
    ItemCard,
    Qty,
} from '../Purchase/PurchasePrintUi';
import PrintButton from '../Reports/Print/PrintButton';
import { fetchCustomerBalance, calcCustomerBalance } from '../Contact/Customer/CustomerAccountAc';

const th = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
const td = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';

// 0 হলে সেই অংশ দেখাবে না: "2 Bundle", "2 Bundle 5 Pcs"
const qtyText = (u, s, p, unit, subUnit, parentMode) => {
    const parts = [];
    if (Number(u) > 0) parts.push(`${u} ${unit || 'Unit'}`);
    if (parentMode && Number(s) > 0) parts.push(`${s} ${subUnit || 'Sub'}`);
    if (Number(p) > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const QtyLine = ({ label, cls, u, s, p, total, item }) => (
    <div className={`font-semibold ${cls}`}>
        {label && <span className="font-bold mr-1">{label}:</span>}
        {qtyText(u, s, p, item.unit, item.subUnit, item.parentMode)}
        <b className="ml-1 px-1.5 py-0.5 rounded-md text-[11px] font-extrabold bg-brand-50 text-brand-700">({total})</b>
    </div>
);

// ---------- small pure helpers ----------
const splitQty = (total, perUnit, perSub, parentMode) => {
    if (perUnit > 0) {
        const u = Math.floor(total / perUnit);
        let rest = total - u * perUnit;
        let s = 0;
        if (parentMode && perSub > 0) {
            s = Math.floor(rest / perSub);
            rest = rest - s * perSub;
        }
        return [u, s, Math.round(rest * 100) / 100];
    }
    return [0, 0, total];
};

const getUnitTotal = (item) => (Number(item.unitQty) || 0) * (Number(item.sellPriceUnit) || 0);
const getSubTotal = (item) => (Number(item.subQty) || 0) * (Number(item.sellPriceSub) || 0);
const getPcsTotal = (item) => (Number(item.pcsQty) || 0) * (Number(item.sellPricePcs) || 0);
const getRowGross = (item) => getUnitTotal(item) + getSubTotal(item) + getPcsTotal(item);
const money = (v) => `৳${(Number(v) || 0).toFixed(2)}`;
const compTxt = (it) => (it.companyContact ? `${it.company} (${it.companyContact})` : it.company);
const compNode = (it) => (
    <>
        {it.company}
        {it.companyContact && <div className="text-[11px] text-slate-400">{it.companyContact}</div>}
    </>
);

const PriceCell = ({ total, price, unit, subTotal, subPrice, subUnit, parentMode }) => (
    <>
        <span className="block font-bold text-orange-600">{money(total)}</span>
        <span className="block text-[10px] text-slate-400">({money(price)}/{unit || 'unit'})</span>
        {parentMode && (
            <div className="mt-1">
                <span className="block font-bold text-fuchsia-600">{money(subTotal)}</span>
                <span className="block text-[10px] text-slate-400">({money(subPrice)}/{subUnit || 'sub'})</span>
            </div>
        )}
    </>
);

// Damage / Return er Cost Price (order page theke je field e save hoy)
const hasCost = (item) =>
    [item.itemCostTotal, item.costPriceUnit, item.costPriceSub, item.costPricePcs].some((v) => v !== undefined && v !== null && v !== '');
const getUnitCost = (item) => (Number(item.unitQty) || 0) * (Number(item.costPriceUnit) || 0);
const getSubCost = (item) => (Number(item.subQty) || 0) * (Number(item.costPriceSub) || 0);
const getPcsCost = (item) => (Number(item.pcsQty) || 0) * (Number(item.costPricePcs) || 0);
const getCostTotal = (item) => item.itemCostTotal ?? getUnitCost(item) + getSubCost(item) + getPcsCost(item);
const getSellTotal = (item) => item.itemTotal ?? item.subtotal ?? getRowGross(item);

// Unit / Sub / Pcs er price line gulo
const priceLines = (item, type) => {
    const isCost = type === 'cost';
    return [
        { key: 'unit', label: item.unit || 'Unit', price: isCost ? item.costPriceUnit : item.sellPriceUnit, total: isCost ? getUnitCost(item) : getUnitTotal(item) },
        item.parentMode && { key: 'sub', label: item.subUnit || 'Sub', price: isCost ? item.costPriceSub : item.sellPriceSub, total: isCost ? getSubCost(item) : getSubTotal(item) },
        { key: 'pcs', label: 'Pcs', price: isCost ? item.costPricePcs : item.sellPricePcs, total: isCost ? getPcsCost(item) : getPcsTotal(item) },
    ].filter(Boolean);
};

// Mobile card er Cost / Sell box
const PriceBox = ({ item, type }) => {
    const isCost = type === 'cost';
    const show = !isCost || hasCost(item);
    return (
        <div className={`min-w-0 rounded-lg border p-2 ${isCost ? 'border-amber-200 bg-amber-50/60 print:hidden' : 'border-emerald-200 bg-emerald-50/60'}`}>
            <p className={`text-[11px] font-bold ${isCost ? 'text-amber-700' : 'text-emerald-700'}`}>{isCost ? 'Cost Price' : 'Sell Price'}</p>
            {show ? (
                <>
                    <div className="mt-1 space-y-1">
                        {priceLines(item, type).map((l) => (
                            <div key={l.key} className="min-w-0">
                                <p className="text-[9px] text-slate-500 truncate">{l.label} × {money(l.price)}</p>
                                <p className="text-[11px] font-semibold text-slate-800 tabular-nums">{money(l.total)}</p>
                            </div>
                        ))}
                    </div>
                    <div className={`mt-1.5 pt-1.5 border-t flex flex-wrap items-center justify-between gap-x-1 ${isCost ? 'border-amber-200 text-amber-700' : 'border-emerald-200 text-emerald-700'}`}>
                        <span className="text-[10px] font-semibold">Total</span>
                        <span className="text-xs font-extrabold tabular-nums">{money(isCost ? getCostTotal(item) : getSellTotal(item))}</span>
                    </div>
                </>
            ) : (
                <p className="mt-1 text-xs text-slate-400">—</p>
            )}
        </div>
    );
};

// Table er Cost / Sell cell
const PriceStack = ({ item, type }) => {
    if (type === 'cost' && !hasCost(item)) return <span className="text-slate-400">—</span>;
    return (
        <div className="space-y-1">
            {priceLines(item, type).map((l) => (
                <div key={l.key} className="whitespace-nowrap tabular-nums">
                    <span className={`block font-bold ${type === 'cost' ? 'text-orange-600' : 'text-emerald-600'}`}>{money(l.total)}</span>
                    <span className="block text-[10px] text-slate-400">({money(l.price)}/{l.label})</span>
                </div>
            ))}
        </div>
    );
};

// Damage / Return: Main + Free miliye Total Qty
const getAdjTotalQty = (item) => {
    const total = (Number(item.totalQty) || 0) + (Number(item.freeQty) || 0);
    const perSub = Number(item.pcsPerSub) || 0;
    const unitQty = Number(item.unitQty) || 0;
    const perUnit =
        Number(item.pcsPerUnit) > 0
            ? Number(item.pcsPerUnit)
            : unitQty > 0
                ? ((Number(item.totalQty) || 0) - (Number(item.pcsQty) || 0) - (Number(item.subQty) || 0) * perSub) / unitQty
                : 0;
    const [u, s, p] = splitQty(total, perUnit, perSub, item.parentMode === true);
    return { u, s, p, total };
};

// Damage / Return products (mobile cards)
const SellItemCards = ({ items }) => (
    <CardList>
        {items.map((item, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-2.5">
                <div className="flex items-start gap-2">
                    <span className="w-5 h-5 shrink-0 rounded-md bg-slate-100 text-[10px] font-bold text-slate-500 flex items-center justify-center">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-slate-800 break-words">{item.productName}</p>
                        <p className="text-[10px] text-slate-500 break-words">{compTxt(item)}</p>
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 mt-2">
                    <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 p-2 text-[11px]">
                        <p className="text-[11px] font-bold text-orange-600 mb-1">Main</p>
                        <Qty u={item.unitQty || 0} unit={item.unit} s={item.subQty || 0} sub={item.subUnit} parent={item.parentMode} p={item.pcsQty || 0} total={item.totalQty || 0} />
                    </div>
                    <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 p-2 text-[11px]">
                        <p className="text-[11px] font-bold text-emerald-600 mb-1">Free</p>
                        <Qty u={item.freeUnitQty || 0} unit={item.unit} s={item.freeSubQty || 0} sub={item.subUnit} parent={item.parentMode} p={item.freePcsQty || 0} total={item.freeQty || 0} />
                    </div>
                    <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 p-2 text-[11px]">
                        <p className="text-[11px] font-bold text-brand-700 mb-1">Total Qty</p>
                        <Qty u={getAdjTotalQty(item).u} unit={item.unit} s={getAdjTotalQty(item).s} sub={item.subUnit} parent={item.parentMode} p={getAdjTotalQty(item).p} total={getAdjTotalQty(item).total} />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                    <PriceBox item={item} type="cost" />
                    <PriceBox item={item} type="sell" />
                </div>
            </div>
        ))}
    </CardList>
);

// Damage / Return products (table)
const SellItemTable = ({ items, tone, divide, hover }) => (
    <TableBox k="ret">
        <thead>
            <tr className={headCls(tone)}>
                <th className={`${th} rounded-l-xl`}>SL</th>
                <th className={th}>Product</th>
                <th className={th}>Company</th>
                <th className={th}>Quantity</th>
                <th className={th}>Total Qty</th>
                <th className={`${th} text-right print:hidden`}>Cost Price</th>
                <th className={`${th} text-right`}>Sell Price</th>
                <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
            </tr>
        </thead>
        <tbody className={`divide-y ${divide} text-xs text-slate-700`}>
            {items.map((item, index) => (
                <tr key={index} className={`${hover} transition-colors`}>
                    <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                    <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                    <td className={`${td} text-slate-600`}>{compNode(item)}</td>
                    <td className={td}>
                        <div className="space-y-0.5">
                            {(Number(item.totalQty) > 0 || Number(item.freeQty) <= 0) && (
                                <QtyLine label={Number(item.freeQty) > 0 ? 'Main' : ''} cls="text-orange-600" u={item.unitQty} s={item.subQty} p={item.pcsQty} total={item.totalQty || 0} item={item} />
                            )}
                            {Number(item.freeQty) > 0 && (
                                <QtyLine label="Free" cls="text-emerald-600" u={item.freeUnitQty} s={item.freeSubQty} p={item.freePcsQty} total={item.freeQty} item={item} />
                            )}
                        </div>
                    </td>
                    <td className={td}>
                        <QtyLine cls="text-brand-700" {...getAdjTotalQty(item)} item={item} />
                    </td>
                    <td className={`${td} text-right text-amber-700 print:hidden`}>
                        <PriceStack item={item} type="cost" />
                    </td>
                    <td className={`${td} text-right text-slate-700`}>
                        <PriceStack item={item} type="sell" />
                    </td>
                    <td className={`${td} text-right whitespace-nowrap tabular-nums`}>
                        <div className="font-bold text-slate-900">{money(getSellTotal(item))}</div>
                        {hasCost(item) && (
                            <div className="text-[11px] font-semibold text-amber-700 print:hidden">Cost {money(getCostTotal(item))}</div>
                        )}
                    </td>
                </tr>
            ))}
        </tbody>
    </TableBox>
);

// Onno page theke invoice print er somoy data pathanor jonno
const SendPrintData = ({ data, onSend }) => {
    useEffect(() => {
        onSend(data);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
};

const SalesDetails = ({ printOrder, mergedOrder, withPrevDue, onPrintData }) => {
    const { id: routeId } = useParams();
    const givenOrder = printOrder || mergedOrder;
    const printId = printOrder?._id;
    const id = givenOrder?._id || routeId;
    const location = useLocation();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(!givenOrder);
    const [notFound, setNotFound] = useState(false);
    const [rawOrder, setSelectedOrder] = useState(givenOrder || null);
    const [showOrder, setShowOrder] = useState(false);
    const [showRemainingToggle, setShowRemaining] = useState(!givenOrder && !location.state?.fromReport); // report থেকে এলে default OFF, নাহলে ON

    // Order r Delivery er moddhe parthokko thakle tobei toggle dekhabe
    const hasOrderSnapshot = (() => {
        const snap = rawOrder?.orderSnapshot;
        if (!snap) return false;
        const n = (v) => Number(v) || 0;
        const mainSig = (list) =>
            (list || [])
                .map((i) =>
                    [i.productName, n(i.totalPcs), n(i.freeQty), n(i.sellPriceUnit), n(i.sellPriceSub), n(i.sellPricePcs), n(i.discount), i.discountType || 'amount'].join('|')
                )
                .join(';');
        const freeSig = (list) => (list || []).map((i) => [i.productName, n(i.totalQty)].join('|')).join(';');
        const totalSig = (o) =>
            [n(o.subTotal ?? o.grandTotal), n(o.overallDiscount), o.overallDiscountType || 'amount', n(o.adjustment?.amount), o.adjustment?.type || '+', n(o.payableAmount)].join('|');
        return (
            mainSig(snap.items) !== mainSig(rawOrder.items) ||
            freeSig(snap.freeItems) !== freeSig(rawOrder.freeItems) ||
            totalSig(snap) !== totalSig(rawOrder)
        );
    })();
    const orderView = showOrder && hasOrderSnapshot;
    const selectedOrder = orderView
        ? {
            ...rawOrder,
            ...rawOrder.orderSnapshot,
            subTotal: rawOrder.orderSnapshot.subTotal ?? rawOrder.orderSnapshot.grandTotal,
            returnItems: [],
            damageItems: [],
            returnHistory: [],
            returnAdjustmentAmount: 0,
            damageAdjustmentAmount: 0,
            paidAmount: 0,
            paymentNote: '',
        }
        : rawOrder;

    // কোনো Return হয়েছে কিনা
    const hasReturn = (selectedOrder?.returnHistory || []).some((r) => {
        if (
            (Number(r.totalReturnPcs) || 0) > 0 ||
            (Number(r.totalReturnFreeQty) || 0) > 0 ||
            (Number(r.totalReturnFreeItemsQty) || 0) > 0
        )
            return true;
        const mainHit = (r.items || []).some(
            (it) =>
                (Number(it.returnTotalQty) || 0) > 0 ||
                (Number(it.returnFreeTotalQty ?? it.returnFreeQty) || 0) > 0
        );
        const freeHit = (r.freeItems || []).some((it) => (Number(it.returnTotalQty) || 0) > 0);
        return mainHit || freeHit;
    });
    // Return না থাকলে Remaining feature কাজ করবে না
    const showRemaining = showRemainingToggle && hasReturn;

    // Return বাদ দিয়ে Remaining Quantity / Free / Price / Subtotal হিসাব
    const getRemainingInfo = (item) => {
        let retQty = 0;
        let retFree = 0;
        (selectedOrder?.returnHistory || []).forEach((ret) => {
            const found = (ret.items || []).find((it) => it.productId === item.productId);
            if (found) {
                retQty += Number(found.returnTotalQty) || 0;
                retFree += Number(found.returnFreeTotalQty ?? found.returnFreeQty) || 0;
            }
        });

        const totalPcs = Number(item.totalPcs) || 0;
        const freeTotal = Number(item.freeQty) || 0;
        const remQty = Math.max(totalPcs - retQty, 0);
        const remFree = Math.max(freeTotal - retFree, 0);

        const parentMode = item.parentMode === true;
        const perSub = Number(item.pcsPerSub) || 0;
        const unitQty = Number(item.unitQty) || 0;
        const subQty = Number(item.subQty) || 0;
        const pcsQty = Number(item.pcsQty) || 0;
        const perUnit =
            Number(item.pcsPerUnit) > 0
                ? Number(item.pcsPerUnit)
                : unitQty > 0
                    ? (totalPcs - pcsQty - subQty * perSub) / unitQty
                    : 0;

        const [remUnit, remSub, remPcs] =
            retQty > 0 ? splitQty(remQty, perUnit, perSub, parentMode) : [unitQty, subQty, pcsQty];
        const [remFreeUnit, remFreeSub, remFreePcs] =
            retFree > 0
                ? splitQty(remFree, perUnit, perSub, parentMode)
                : [Number(item.freeUnitQty) || 0, Number(item.freeSubQty) || 0, Number(item.freePcsQty) || 0];

        const remUnitTotal = remUnit * (Number(item.sellPriceUnit) || 0);
        const remSubUnitTotal = remSub * (Number(item.sellPriceSub) || 0);
        const remPcsTotal = remPcs * (Number(item.sellPricePcs) || 0);
        const remGross = remUnitTotal + remSubUnitTotal + remPcsTotal;

        const fullGross = getRowGross(item);
        const fullDiscRow =
            Number(
                item.discountAmount ??
                (item.discountType === 'percent' ? (fullGross * Number(item.discount)) / 100 : Number(item.discount))
            ) || 0;
        const remSubtotal = Math.max(remGross - fullDiscRow, 0);

        return {
            remQty, remFree, remUnit, remSub, remPcs,
            remFreeUnit, remFreeSub, remFreePcs,
            remUnitTotal, remSubUnitTotal, remPcsTotal, remGross, remSubtotal,
        };
    };

    // Others Free Product: Return বাদ দিয়ে Remaining হিসাব
    const getFreeItemRemaining = (item) => {
        let retTotal = 0;
        (selectedOrder?.returnHistory || []).forEach((ret) => {
            const found = (ret.freeItems || []).find((it) => it.productId === item.productId);
            if (found) retTotal += Number(found.returnTotalQty) || 0;
        });

        const total = Number(item.totalQty) || 0;
        const unitQty = Number(item.unitQty) || 0;
        const subQty = Number(item.subQty) || 0;
        const pcsQty = Number(item.pcsQty) || 0;
        const parentMode = item.parentMode === true;
        const perSub = Number(item.pcsPerSub) || 0;
        const perUnit =
            Number(item.pcsPerUnit) > 0
                ? Number(item.pcsPerUnit)
                : unitQty > 0
                    ? (total - pcsQty - subQty * perSub) / unitQty
                    : 0;

        const remTotal = Math.max(total - retTotal, 0);
        if (retTotal <= 0) return { remTotal, remUnit: unitQty, remSub: subQty, remPcs: pcsQty };
        const [remUnit, remSub, remPcs] = splitQty(remTotal, perUnit, perSub, parentMode);
        return { remTotal, remUnit, remSub, remPcs };
    };

    // Main + Free + Others Free = ekshathe Quantity
    const getCombinedQty = (item) => {
        const rem = getRemainingInfo(item);
        let others = 0;
        (selectedOrder?.freeItems || [])
            .filter((f) => f.productId === item.productId)
            .forEach((f) => {
                others += showRemaining ? getFreeItemRemaining(f).remTotal : Number(f.totalQty) || 0;
            });
        const main = showRemaining ? rem.remQty : Number(item.totalPcs) || 0;
        const free = showRemaining ? rem.remFree : Number(item.freeQty) || 0;
        const total = main + free + others;
        const parentMode = item.parentMode === true;
        const perSub = Number(item.pcsPerSub) || 0;
        const uQ = Number(item.unitQty) || 0;
        const sQ = Number(item.subQty) || 0;
        const pQ = Number(item.pcsQty) || 0;
        const perUnit =
            Number(item.pcsPerUnit) > 0
                ? Number(item.pcsPerUnit)
                : uQ > 0
                    ? ((Number(item.totalPcs) || 0) - pQ - sQ * perSub) / uQ
                    : 0;
        const [u, s, p] = splitQty(total, perUnit, perSub, parentMode);
        return { u, s, p, total };
    };

    // Return বাদ দিয়ে Grand Total / Discount / Payable / Due হিসাব
    const getTotals = () => {
        const inv = selectedOrder;
        const paid = Number(inv.paidAmount || 0);

        let grand = 0;
        let pwd = 0;
        (inv.items || []).forEach((item) => {
            const info = getRemainingInfo(item);
            const gross = getRowGross(item);
            const fullDisc =
                Number(
                    item.discountAmount ??
                    (item.discountType === 'percent' ? (gross * Number(item.discount)) / 100 : Number(item.discount))
                ) || 0;
            grand += info.remGross;
            pwd += fullDisc;
        });

        const afterProduct = grand - pwd;
        const overallAmt =
            inv.overallDiscountType === 'percent'
                ? (afterProduct * (Number(inv.overallDiscount) || 0)) / 100
                : Number(inv.overallDiscountValue ?? inv.overallDiscount) || 0;
        const adjAmt = Number(inv.adjustment?.amount) || 0;
        let payable = afterProduct - overallAmt;
        payable = inv.adjustment?.type === '-' ? payable - adjAmt : payable + adjAmt;
        payable -= Number(inv.damageAdjustmentAmount) || 0;
        payable -= Number(inv.returnAdjustmentAmount) || 0;
        if (Number(inv.previousBalanceAmount) > 0) {
            if (inv.previousBalanceType === 'Due') payable += Number(inv.previousBalanceAmount);
            else if (inv.previousBalanceType === 'Get') payable -= Number(inv.previousBalanceAmount);
        }
        // payable negative হলেও আসল হিসাব থাকবে

        return {
            grand,
            pwd,
            pwdPct: grand > 0 ? (pwd / grand) * 100 : 0,
            afterProduct,
            overallAmt,
            payable,
            due: payable - paid,
        };
    };

    useEffect(() => {
        if (givenOrder) return;
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/sales/${id}`)
            .then((res) => res.json())
            .then((data) => {
                if (data && data._id) setSelectedOrder(data);
                else setNotFound(true);
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error fetching sales data:', err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id]);

    // DamageProducts / ReturnProducts থেকে এলে সংশ্লিষ্ট section এ scroll করবে
    useEffect(() => {
        const target =
            location.state?.scrollTo ||
            (new URLSearchParams(location.search).get('scrollToReturn') ? 'return-products-section' : null);
        if (loading || !selectedOrder || !target) return;
        const t = setTimeout(() => {
            document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 200);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, selectedOrder, location.state, location.search]);

    const [showPrev, setShowPrev] = useState(false);
    const [customerNet, setCustomerNet] = useState(null); // + hole Get, - hole Pay
    const [toastMsg, setToastMsg] = useState('');
    useEffect(() => {
        setShowPrev(false);
        setCustomerNet(null);
    }, [id]);
    useEffect(() => {
        if (!toastMsg) return;
        const t = setTimeout(() => setToastMsg(''), 2500);
        return () => clearTimeout(t);
    }, [toastMsg]);
    const togglePrev = async () => {
        if (showPrev) {
            setShowPrev(false);
            return;
        }
        if (!rawOrder?.customer) return;
        const b = await fetchCustomerBalance(rawOrder.customer, null, rawOrder.phone || '');
        if (!b.net) {
            setToastMsg('This customer has no Pay or Get balance.');
            return;
        }
        setCustomerNet(-b.net);
        setShowPrev(true);
    };

    const [printReady, setPrintReady] = useState(false);
    useEffect(() => {
        if (!printId || !rawOrder) return;
        let cancelled = false;
        const loadPrev = async () => {
            if (withPrevDue && rawOrder.customer) {
                try {
                    const b = await fetchCustomerBalance(rawOrder.customer, null, rawOrder.phone || '');
                    if (!cancelled && b.net) {
                        setCustomerNet(-b.net);
                        setShowPrev(true);
                    }
                } catch (error) {
                    console.error('Error fetching customer balance:', error);
                }
            }
            if (!cancelled) setPrintReady(true);
        };
        loadPrev();
        return () => {
            cancelled = true;
        };
    }, [printId, rawOrder, withPrevDue]);

    if (printId) {
        if (notFound) return <SendPrintData data={null} onSend={onPrintData} />;
        if (loading || !printReady) return null;
    }

    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading invoice..." />
            </PrintPage>
        );
    }

    if (notFound || !selectedOrder) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Invoice Not Found"
                    text="This order record couldn't be found. It may have been deleted."
                    backLabel="Back to Wholesale"
                    onBack={() => navigate('/wholesale')}
                />
            </PrintPage>
        );
    }

    const totals = showRemaining ? getTotals() : null;
    const shownPayable = totals ? totals.payable : Number(selectedOrder.payableAmount) || 0;
    const due = shownPayable - Number(selectedOrder.paidAmount || 0);

    // Customer system: beshi dile Due er jaigay Pay Amount (positive) dekhabe
    const getBalanceInfo = () => {
        const payable = shownPayable;
        const paid = Number(selectedOrder.paidAmount || 0);
        if (payable < 0) {
            const net = payable + paid;
            return {
                balanceLabel: net < 0 ? 'Pay Amount:' : 'Due Amount:',
                balance: Math.abs(net),
                balanceClass: net < 0 ? 'text-rose-600' : 'text-sky-600',
            };
        }
        if (due < 0) return { balanceLabel: 'Pay Amount:', balance: Math.abs(due), balanceClass: 'text-rose-600' };
        return { balanceLabel: 'Due Amount:', balance: due, balanceClass: 'text-sky-600' };
    };
    const bal = getBalanceInfo();

    const baseSubTotal = Number(selectedOrder.subTotal ?? selectedOrder.grandTotal) || 0;
    const shownGrand = totals ? totals.grand : baseSubTotal;
    const shownPwd = totals ? totals.pwd : Number(selectedOrder.productWiseDiscount) || 0;
    const shownPwdPct = totals
        ? totals.pwdPct
        : selectedOrder.productWiseDiscountPercent ??
        (baseSubTotal > 0 ? (shownPwd / baseSubTotal) * 100 : 0);
    // এক row এর সব হিসাব (mobile card + desktop table দুটোতেই লাগে)
    const rowCalc = (item) => {
        const rem = getRemainingInfo(item);
        const gross = getRowGross(item);
        const discAmt =
            Number(
                item.discountAmount ??
                (item.discountType === 'percent' ? (gross * Number(item.discount)) / 100 : Number(item.discount))
            ) || 0;
        const remGross = showRemaining ? rem.remGross : gross;
        const discPct =
            item.discountType === 'percent' && !showRemaining
                ? Number(item.discount) || 0
                : remGross > 0 ? (discAmt / remGross) * 100 : 0;
        return {
            discAmt,
            discPct,
            qUnit: showRemaining ? rem.remUnit : item.unitQty || 0,
            qSub: showRemaining ? rem.remSub : item.subQty || 0,
            qPcs: showRemaining ? rem.remPcs : item.pcsQty || 0,
            qTotal: showRemaining ? rem.remQty : item.totalPcs || 0,
            fUnit: showRemaining ? rem.remFreeUnit : item.freeUnitQty || 0,
            fSub: showRemaining ? rem.remFreeSub : item.freeSubQty || 0,
            fPcs: showRemaining ? rem.remFreePcs : item.freePcsQty || 0,
            fTotal: showRemaining ? rem.remFree : item.freeQty || 0,
            unitTotal: showRemaining ? rem.remUnitTotal : getUnitTotal(item),
            subUnitTotal: showRemaining ? rem.remSubUnitTotal : getSubTotal(item),
            pcsTotal: showRemaining ? rem.remPcsTotal : getPcsTotal(item),
            rowSubtotal: showRemaining ? rem.remSubtotal : Number(item.itemTotal ?? item.subtotal) || 0,
        };
    };

    // ---------- Print data ----------
    const num = (v) => Number(v) || 0;
    const amt = (v) => num(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

    const getPrintPpu = (item) =>
        num(item.pcsPerUnit) ||
        (num(item.unitQty) > 0
            ? (num(item.totalPcs ?? item.totalQty) - num(item.pcsQty) - num(item.subQty) * num(item.pcsPerSub)) / num(item.unitQty)
            : 0);

    // boro unit er rate dekhabe; choto unit er rate alada kore bodlano thakle sheta o dekhabe
    const printPrice = (item, qUnit, qSub, qPcs) => {
        const levels = [
            [qUnit, item.sellPriceUnit, item.unit || 'Unit', getPrintPpu(item)],
            item.parentMode && [qSub, item.sellPriceSub, item.subUnit || 'Sub', num(item.pcsPerSub)],
            [qPcs, item.sellPricePcs, 'pcs', 1],
        ].filter((x) => x && num(x[0]) > 0 && num(x[1]) > 0);
        const rates = [];
        let base = null;
        levels.forEach(([, price, label, size]) => {
            const expected = base && base.size > 0 ? (base.price / base.size) * size : null;
            if (expected !== null && Math.abs(expected - num(price)) <= 0.0051) return;
            base = { price: num(price), size };
            rates.push(`${amt(price)} (${String(label).toLowerCase()})`);
        });
        return rates.length ? rates.join('\n') : '-';
    };

    const mainPrintRows = (selectedOrder.items || []).map((item) => {
        const r = rowCalc(item);
        const lines = [];
        if (num(r.qTotal) > 0 || num(r.fTotal) <= 0) {
            const text = qtyText(r.qUnit, r.qSub, r.qPcs, item.unit, item.subUnit, item.parentMode);
            lines.push(num(r.fTotal) > 0 ? `Main: ${text}` : text);
        }
        if (num(r.fTotal) > 0) {
            lines.push(`Free: ${qtyText(r.fUnit, r.fSub, r.fPcs, item.unit, item.subUnit, item.parentMode)}`);
        }
        const c = getCombinedQty(item);
        return {
            product: item.productName,
            company: item.company || '-',
            qty: lines.join('\n'),
            totalQty: qtyText(c.u, c.s, c.p, item.unit, item.subUnit, item.parentMode),
            totalPcs: c.total,
            price: printPrice(item, r.qUnit, r.qSub, r.qPcs),
            discount: r.discAmt > 0 ? amt(r.discAmt) : '-',
            discAmt: r.discAmt,
            total: amt(r.rowSubtotal),
        };
    });

    const freePrintRows = (selectedOrder.freeItems || []).map((item, i) => {
        const fr = getFreeItemRemaining(item);
        return {
            printSection: i === 0 ? 'Others Free Products' : '',
            product: item.productName,
            company: item.company || '-',
            qty: qtyText(
                showRemaining ? fr.remUnit : item.unitQty,
                showRemaining ? fr.remSub : item.subQty,
                showRemaining ? fr.remPcs : item.pcsQty,
                item.unit, item.subUnit, item.parentMode
            ),
            totalQty: qtyText(
                showRemaining ? fr.remUnit : item.unitQty,
                showRemaining ? fr.remSub : item.subQty,
                showRemaining ? fr.remPcs : item.pcsQty,
                item.unit, item.subUnit, item.parentMode
            ),
            totalPcs: showRemaining ? fr.remTotal : num(item.totalQty),
            price: '-',
            discount: '-',
            total: '-',
        };
    });

    // Damage / Return product (Cost Price print hobe na)
    const adjPrintRows = (list, title) =>
        (list || []).map((item, i) => {
            const hasFree = num(item.freeQty) > 0;
            const lines = [];
            if (num(item.totalQty) > 0 || !hasFree) {
                const text = qtyText(item.unitQty, item.subQty, item.pcsQty, item.unit, item.subUnit, item.parentMode);
                lines.push(hasFree ? `Main: ${text}` : text);
            }
            if (hasFree) {
                lines.push(`Free: ${qtyText(item.freeUnitQty, item.freeSubQty, item.freePcsQty, item.unit, item.subUnit, item.parentMode)}`);
            }
            const total = num(item.totalQty) + num(item.freeQty);
            const [u, s, p] = splitQty(total, getPrintPpu(item), num(item.pcsPerSub), item.parentMode === true);
            return {
                printSection: i === 0 ? title : '',
                product: item.productName,
                company: item.company || '-',
                qty: lines.join('\n'),
                totalQty: qtyText(u, s, p, item.unit, item.subUnit, item.parentMode),
                totalPcs: total,
                price: printPrice(item, item.unitQty, item.subQty, item.pcsQty),
                discount: '-',
                total: amt(getSellTotal(item)),
            };
        });

    const allPrintRows = [
        ...mainPrintRows,
        ...freePrintRows,
        ...adjPrintRows(selectedOrder.damageItems, Number(selectedOrder.damageAdjustmentAmount) > 0 ? 'Damage Products (Adjusted)' : 'Damage Products'),
        ...adjPrintRows(selectedOrder.returnItems, Number(selectedOrder.returnAdjustmentAmount) > 0 ? 'Return Products (Adjusted)' : 'Return Products'),
    ];

    const overallShown = totals
        ? num(totals.overallAmt)
        : num(selectedOrder.overallDiscountValue ??
            (selectedOrder.overallDiscountType === 'percent'
                ? ((baseSubTotal - shownPwd) * num(selectedOrder.overallDiscount)) / 100
                : selectedOrder.overallDiscount));
    const adj = selectedOrder.adjustment;

    const addPrev = showPrev && customerNet !== null;
    const paidAmt = num(selectedOrder.paidAmount);
    const isDelivered = rawOrder.status === 'Delivered';
    // Invoice e age theke jog kora Previous Get (+) / Pay (-)
    const prevSigned = num(rawOrder.previousBalanceAmount) *
        (rawOrder.previousBalanceType === 'Due' ? 1 : rawOrder.previousBalanceType === 'Get' ? -1 : 0);
    // shudhu ei invoice er hisab: + hole Get, - hole Pay
    const ownNet = -calcCustomerBalance({ sales: rawOrder.sourceOrders || [rawOrder] }, rawOrder.customer).net;
    const curBalance = Math.round((ownNet + (isDelivered ? prevSigned : 0)) * 100) / 100;
    // ei invoice bade baki Previous Get / Pay (delivery na hole invoice er previous double hobe na)
    const prevBal = customerNet === null
        ? 0
        : Math.round((customerNet - curBalance - (isDelivered ? 0 : prevSigned)) * 100) / 100;
    const totalBill = Math.round((shownPayable + (addPrev ? prevBal : 0)) * 100) / 100;
    const netBal = Math.round((totalBill - (shownPayable < 0 ? -paidAmt : paidAmt)) * 100) / 100;
    const totalLabel = totalBill < 0 ? 'Total Pay:' : 'Total Bill:';
    const netLabel = netBal < 0 ? 'Pay Amount:' : 'Due Amount:';

    // invoice e age theke jog kora previous + toggle er previous, ekshathe
    const storedPrev = num(selectedOrder.previousBalanceAmount) *
        (selectedOrder.previousBalanceType === 'Due' ? 1 : selectedOrder.previousBalanceType === 'Get' ? -1 : 0);
    const prevShown = Math.round((storedPrev + (addPrev ? prevBal : 0)) * 100) / 100;

    const otherLines = [
        num(shownPwd) > 0 && ['Product Wise Discount:', `- ${amt(shownPwd)}`],
        num(selectedOrder.overallDiscount) > 0 && ['Overall Discount:', `- ${amt(overallShown)}`],
        num(adj?.amount) > 0 && [`${adj.text || 'Adjustment'}:`, `${adj.type === '-' ? '-' : '+'} ${amt(adj.amount)}`],
        num(selectedOrder.damageAdjustmentAmount) > 0 && ['Damage Products Amount:', `- ${amt(selectedOrder.damageAdjustmentAmount)}`],
        num(selectedOrder.returnAdjustmentAmount) > 0 && ['Return Products Amount:', `- ${amt(selectedOrder.returnAdjustmentAmount)}`],
    ].filter(Boolean);

    const printTotals = [
        ['Subtotal:', amt(shownGrand)],
        ...otherLines,
        prevShown === 0 && otherLines.length === 0 && ['Others:', '- 0'],
        prevShown !== 0 && [
            prevShown > 0 ? 'Previous Due:' : 'Previous Get:',
            `${prevShown > 0 ? '+' : '-'} ${amt(Math.abs(prevShown))}`,
        ],
        [totalLabel, amt(Math.abs(totalBill))],
        paidAmt > 0 && [shownPayable < 0 ? 'Paid Amount:' : 'Payment Amount:', amt(paidAmt)],
        paidAmt > 0 && [netLabel, amt(Math.abs(netBal))],
    ].filter(Boolean);

    const printInfo = {
        customer: selectedOrder.customer,
        phone: selectedOrder.phone,
        address: selectedOrder.address || selectedOrder.shippingAddress,
        orderDate: selectedOrder.orderDate || 'N/A',
        invoiceNo: selectedOrder.isMerged ? '' : selectedOrder.orderNo || selectedOrder.invoiceNo,
        orderBy: selectedOrder.isMerged ? '' : selectedOrder.createdBy || 'N/A',
        route: selectedOrder.route,
    };

    if (printId) {
        return (
            <SendPrintData
                data={{ rows: allPrintRows, options: { info: printInfo, totals: printTotals } }}
                onSend={onPrintData}
            />
        );
    }

    return (
        <PrintPage>
            <div className="mb-3 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 print:hidden">
                <button
                    type="button"
                    onClick={() => navigate(mergedOrder ? -1 : '/wholesale')}
                    className="shrink-0 inline-flex items-center gap-1 sm:gap-2 h-10 px-2.5 sm:px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span>Back{!mergedOrder && <span className="hidden sm:inline"> to Wholesale</span>}</span>
                </button>
                <button
                    type="button"
                    role="switch"
                    aria-checked={showPrev}
                    onClick={togglePrev}
                    className="ml-auto min-w-0 inline-flex items-center gap-1.5 sm:gap-2 h-10 px-2 sm:px-3 rounded-xl border border-slate-200 bg-white cursor-pointer"
                >
                    <span className="truncate text-[11px] sm:text-sm font-semibold text-slate-700">Previous Pay / Get</span>
                    <span className={`relative shrink-0 w-9 h-5 rounded-full transition-colors ${showPrev ? 'bg-brand-500' : 'bg-slate-300'}`}>
                        <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${showPrev ? 'translate-x-4' : ''}`} />
                    </span>
                </button>
                <div className="shrink-0">
                    <PrintButton
                        page="salesInvoice"
                        disabled={showPrev && customerNet === null}
                        rows={allPrintRows}
                        options={{ info: printInfo, totals: printTotals }}
                    />
                </div>
                {toastMsg && (
                    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] w-max max-w-[90vw] text-center px-4 py-2.5 rounded-xl bg-slate-800 text-white text-xs sm:text-sm font-semibold shadow-lg">
                        {toastMsg}
                    </div>
                )}
            </div>

            <div className="flex flex-col gap-4 print:gap-0">
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 print:border-slate-300 print:p-3 print:mb-3">
                    <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-2 uppercase">Bill To</span>
                    <div className="grid grid-cols-2 gap-3 sm:gap-6">
                        <div className="min-w-0 space-y-1 text-[10px] sm:text-xs text-slate-600">
                            <p className="flex items-start gap-1.5 text-xs sm:text-base font-bold text-slate-800">
                                <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mt-0.5 text-brand-500 shrink-0 print:hidden" />
                                <span className="break-words min-w-0">{selectedOrder.customer}</span>
                            </p>
                            {selectedOrder.phone && (
                                <p className="flex items-center gap-1.5">
                                    <Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-brand-500 shrink-0 print:hidden" />
                                    {selectedOrder.phone}
                                </p>
                            )}
                            {(selectedOrder.address || selectedOrder.shippingAddress) && (
                                <p className="flex items-start gap-1.5">
                                    <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5 text-brand-500 shrink-0 print:hidden" />
                                    <span className="break-words min-w-0">{selectedOrder.address || selectedOrder.shippingAddress}</span>
                                </p>
                            )}
                        </div>

                        <div className="min-w-0 space-y-1 text-right text-[10px] sm:text-xs text-slate-600">
                            <p className="flex items-center justify-end gap-1.5">
                                <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-brand-500 shrink-0 print:hidden" />
                                <span><b className="font-bold text-slate-800">Order:</b> {selectedOrder.orderDate || 'N/A'}</span>
                            </p>
                            {!selectedOrder.isMerged && (
                                <>
                                    <p className="break-words">
                                        <b className="font-bold text-slate-800">Bill:</b> <span className="font-semibold text-brand-700">{selectedOrder.orderNo || selectedOrder.invoiceNo}</span>
                                    </p>
                                    <p className="break-words">
                                        <b className="font-bold text-slate-800">Order By:</b> {selectedOrder.createdBy || 'N/A'}
                                    </p>
                                </>
                            )}
                            {selectedOrder.route && (
                                <p className="break-words">
                                    <b className="font-bold text-slate-800">Route:</b> {selectedOrder.route}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Toggles */}
                {(hasReturn || hasOrderSnapshot) && (
                    <div className="px-3 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-x-6 rounded-2xl border border-slate-200 bg-white print:hidden">
                        {hasReturn ? (
                            <Toggle label="Remaining After Return" on={showRemaining} onClick={() => setShowRemaining((prev) => !prev)} />
                        ) : (
                            <span />
                        )}
                        {hasOrderSnapshot && (
                            <Toggle
                                label="Original Order View"
                                on={showOrder}
                                onClick={() => setShowOrder((prev) => !prev)}
                                onCls="bg-amber-500"
                                txtCls="text-amber-600"
                            />
                        )}
                    </div>
                )}

                {/* Main products */}
                <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                    <CardList>
                        {(selectedOrder.items || []).map((item, index) => {
                            const r = rowCalc(item);
                            const c = getCombinedQty(item);
                            const boxes = [
                                { label: 'Main', cls: 'text-orange-600', value: <Qty u={r.qUnit} unit={item.unit} s={r.qSub} sub={item.subUnit} parent={item.parentMode} p={r.qPcs} total={r.qTotal} /> },
                                { label: 'Free', cls: 'text-emerald-600', value: <Qty u={r.fUnit} unit={item.unit} s={r.fSub} sub={item.subUnit} parent={item.parentMode} p={r.fPcs} total={r.fTotal} /> },
                                { label: 'Total Qty', cls: 'text-brand-700', value: <Qty u={c.u} unit={item.unit} s={c.s} sub={item.subUnit} parent={item.parentMode} p={c.p} total={c.total} /> },
                                { label: 'Price (Unit)', side: 'right', value: `${money(r.unitTotal)} (${money(item.sellPriceUnit)})` },
                                item.parentMode && { label: 'Price (Sub)', side: 'right', cls: 'text-fuchsia-600', value: `${money(r.subUnitTotal)} (${money(item.sellPriceSub)})` },
                                { label: 'Price (PCS)', side: 'right', value: `${money(r.pcsTotal)} (${money(item.sellPricePcs)})` },
                                { label: 'Discount', side: 'right', cls: 'text-rose-600', value: `${money(r.discAmt)} (${r.discPct.toFixed(2)}%)` },
                            ].filter(Boolean);
                            return (
                                <ItemCard
                                    key={index}
                                    index={index + 1}
                                    title={item.productName}
                                    sub={compTxt(item)}
                                    total={money(r.rowSubtotal)}
                                    boxes={boxes}
                                />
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
                            {(selectedOrder.items || []).map((item, index) => {
                                const r = rowCalc(item);
                                const c = getCombinedQty(item);
                                return (
                                    <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                        <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                        <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                        <td className={`${td} text-slate-600`}>{compNode(item)}</td>
                                        <td className={td}>
                                            <div className="space-y-0.5">
                                                {(Number(r.qTotal) > 0 || Number(r.fTotal) <= 0) && (
                                                    <QtyLine label={Number(r.fTotal) > 0 ? 'Main' : ''} cls="text-orange-600" u={r.qUnit} s={r.qSub} p={r.qPcs} total={r.qTotal} item={item} />
                                                )}
                                                {Number(r.fTotal) > 0 && (
                                                    <QtyLine label="Free" cls="text-emerald-600" u={r.fUnit} s={r.fSub} p={r.fPcs} total={r.fTotal} item={item} />
                                                )}
                                            </div>
                                        </td>
                                        <td className={td}>
                                            <QtyLine cls="text-brand-700" u={c.u} s={c.s} p={c.p} total={c.total} item={item} />
                                        </td>
                                        <td className={`${td} text-right font-medium text-slate-600`}>
                                            <PriceCell
                                                total={r.unitTotal}
                                                price={item.sellPriceUnit}
                                                unit={item.unit}
                                                subTotal={r.subUnitTotal}
                                                subPrice={item.sellPriceSub}
                                                subUnit={item.subUnit}
                                                parentMode={item.parentMode}
                                            />
                                        </td>
                                        <td className={`${td} text-right font-medium text-slate-600`}>
                                            <span className="block font-bold text-emerald-600">{money(r.pcsTotal)}</span>
                                            <span className="block text-[10px] text-slate-400">({money(item.sellPricePcs)}/pcs)</span>
                                        </td>
                                        <td className={`${td} text-right font-medium`}>
                                            <span className="block font-bold text-rose-600">
                                                {money(r.discAmt)}
                                            </span>
                                            <span className={`block text-[10px] ${item.discountType === 'percent' ? 'text-rose-600 font-bold' : 'text-slate-400 font-medium'}`}>
                                                ({r.discPct.toFixed(2)}%)
                                            </span>
                                        </td>
                                        <td className={`${td} text-right font-bold text-slate-900`}>{money(r.rowSubtotal)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </TableBox>
                </div>

                {/* Others Free */}
                {selectedOrder.freeItems && selectedOrder.freeItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0 print:pt-4">
                        <SectionHeading tone="amber">
                            <PackageX className="w-3.5 h-3.5" /> Others Free Products
                        </SectionHeading>
                        <CardList>
                            {selectedOrder.freeItems.map((item, index) => {
                                const fr = getFreeItemRemaining(item);
                                const dTotal = showRemaining ? fr.remTotal : Number(item.totalQty) || 0;
                                return (
                                    <ItemCard
                                        key={index}
                                        index={index + 1}
                                        title={item.productName}
                                        sub={compTxt(item)}
                                        boxes={[
                                            {
                                                label: 'Quantity',
                                                cls: 'text-emerald-600',
                                                value: (
                                                    <Qty
                                                        u={showRemaining ? fr.remUnit : Number(item.unitQty) || 0}
                                                        unit={item.unit}
                                                        s={showRemaining ? fr.remSub || 0 : Number(item.subQty) || 0}
                                                        sub={item.subUnit}
                                                        parent={item.parentMode}
                                                        p={showRemaining ? fr.remPcs : Number(item.pcsQty) || 0}
                                                        total={dTotal}
                                                    />
                                                ),
                                            },
                                        ]}
                                    />
                                );
                            })}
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
                                {selectedOrder.freeItems.map((item, index) => {
                                    const fr = getFreeItemRemaining(item);
                                    const dUnit = showRemaining ? fr.remUnit : Number(item.unitQty) || 0;
                                    const dSub = showRemaining ? fr.remSub || 0 : Number(item.subQty) || 0;
                                    const dPcs = showRemaining ? fr.remPcs : Number(item.pcsQty) || 0;
                                    const dTotal = showRemaining ? fr.remTotal : Number(item.totalQty) || 0;
                                    return (
                                        <tr key={index} className="hover:bg-amber-50/40 transition-colors">
                                            <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                            <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                            <td className={`${td} text-slate-600`}>{compNode(item)}</td>
                                            <td className={td}>
                                                <QtyLine cls="text-emerald-600" u={dUnit} s={dSub} p={dPcs} total={dTotal} item={item} />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </TableBox>
                    </div>
                )}

                {/* Damage Products */}
                {selectedOrder.damageItems && selectedOrder.damageItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                        <SectionHeading id="damage-section" tone="red">
                            <AlertTriangle className="w-3.5 h-3.5" /> Damage Products
                            {Number(selectedOrder.damageAdjustmentAmount) > 0 && <span className="text-emerald-600">(Adjusted)</span>}
                        </SectionHeading>
                        <SellItemCards items={selectedOrder.damageItems} />
                        <SellItemTable items={selectedOrder.damageItems} tone="red" divide="divide-red-100" hover="hover:bg-red-50/40" />
                    </div>
                )}

                {/* Return Products */}
                {selectedOrder.returnItems && selectedOrder.returnItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                        <SectionHeading id="return-products-section" tone="violet">
                            <Undo2 className="w-3.5 h-3.5" /> Return Products
                            {Number(selectedOrder.returnAdjustmentAmount) > 0 && <span className="text-emerald-600">(Adjusted)</span>}
                        </SectionHeading>
                        <SellItemCards items={selectedOrder.returnItems} />
                        <SellItemTable items={selectedOrder.returnItems} tone="violet" divide="divide-violet-100" hover="hover:bg-violet-50/40" />
                    </div>
                )}

                {/* Totals + Note */}
                <div className="order-1 flex flex-col-reverse sm:flex-row justify-between items-start gap-4">
                    <div className="w-full sm:flex-1 min-w-0">
                        {selectedOrder.orderNote && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-xl">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Order Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{selectedOrder.orderNote}</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 lg:w-96 shrink-0 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs print:shadow-none">
                        <h4 className="pb-2 mb-1 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">Invoice Summary</h4>
                        <div className="flex justify-between py-1 text-slate-600">
                            <span>Subtotal:</span>
                            <span className="font-semibold text-slate-800">{money(shownGrand)}</span>
                        </div>
                        <div className="flex justify-between py-1 text-slate-600">
                            <span>Product Wise Discount:</span>
                            <span className="font-semibold text-rose-600">
                                - {money(shownPwd)}
                                <span className="text-[10px] text-slate-400 ml-1">({Number(shownPwdPct).toFixed(2)}%)</span>
                            </span>
                        </div>
                        {Number(selectedOrder.overallDiscount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>Overall Discount:</span>
                                <span className="font-semibold">
                                    {(() => {
                                        const afterProductDiscount = totals
                                            ? totals.afterProduct
                                            : baseSubTotal - (Number(selectedOrder.productWiseDiscount) || 0);
                                        const overallAmt = totals
                                            ? totals.overallAmt
                                            : Number(
                                                selectedOrder.overallDiscountValue ??
                                                (selectedOrder.overallDiscountType === 'percent'
                                                    ? (afterProductDiscount * Number(selectedOrder.overallDiscount)) / 100
                                                    : Number(selectedOrder.overallDiscount))
                                            ) || 0;
                                        const overallPct =
                                            selectedOrder.overallDiscountType === 'percent'
                                                ? Number(selectedOrder.overallDiscount) || 0
                                                : afterProductDiscount > 0
                                                    ? (overallAmt / afterProductDiscount) * 100
                                                    : 0;
                                        return (
                                            <>
                                                <span className={selectedOrder.overallDiscountType === 'amount' ? 'text-rose-600 font-bold' : 'text-slate-400 font-medium'}>
                                                    - {money(overallAmt)}
                                                </span>{' '}
                                                <span className={selectedOrder.overallDiscountType === 'percent' ? 'text-rose-600 font-bold' : 'text-slate-400 font-medium'}>
                                                    ({overallPct.toFixed(2)}%)
                                                </span>
                                            </>
                                        );
                                    })()}
                                </span>
                            </div>
                        )}
                        {selectedOrder.adjustment && Number(selectedOrder.adjustment.amount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span className="truncate pr-2">
                                    {selectedOrder.adjustment.text || 'Adjustment'} ({selectedOrder.adjustment.type}):
                                </span>
                                <span className={`font-semibold shrink-0 ${selectedOrder.adjustment.type === '-' ? 'text-rose-600' : 'text-slate-800'}`}>
                                    {selectedOrder.adjustment.type === '-' ? '- ' : '+ '}
                                    {money(selectedOrder.adjustment.amount)}
                                    <span className="text-[10px] text-slate-400 ml-1">
                                        ({(() => {
                                            const base = totals
                                                ? totals.afterProduct - totals.overallAmt
                                                : baseSubTotal -
                                                (Number(selectedOrder.productWiseDiscount) || 0) -
                                                (Number(selectedOrder.overallDiscountValue) || 0);
                                            return base > 0 ? ((Number(selectedOrder.adjustment.amount) / base) * 100).toFixed(2) : '0.00';
                                        })()}%)
                                    </span>
                                </span>
                            </div>
                        )}
                        {Number(selectedOrder.damageAdjustmentAmount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>Damage Products Amount:</span>
                                <span className="font-semibold text-red-600">- {money(selectedOrder.damageAdjustmentAmount)}</span>
                            </div>
                        )}
                        {Number(selectedOrder.returnAdjustmentAmount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>Return Products Amount:</span>
                                <span className="font-semibold text-violet-600">- {money(selectedOrder.returnAdjustmentAmount)}</span>
                            </div>
                        )}
                        {Number(selectedOrder.previousBalanceAmount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>{selectedOrder.previousBalanceType === 'Due' ? 'Previous Get:' : 'Previous Pay:'}</span>
                                <span className={`font-semibold ${selectedOrder.previousBalanceType === 'Due' ? 'text-sky-600' : 'text-rose-600'}`}>
                                    {selectedOrder.previousBalanceType === 'Due' ? '+ ' : '- '}
                                    {money(selectedOrder.previousBalanceAmount)}
                                </span>
                            </div>
                        )}
                        <div className="flex justify-between py-1 border-t border-slate-100 text-slate-600">
                            <span>{shownPayable < 0 ? 'Payable Amount:' : 'Receivable Amount:'}</span>
                            <span className="font-semibold text-slate-800 tabular-nums">{money(Math.abs(shownPayable))}</span>
                        </div>
                        {addPrev && prevBal !== 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>{prevBal > 0 ? 'Previous Get:' : 'Previous Pay:'}</span>
                                <span className={`font-semibold tabular-nums ${prevBal > 0 ? 'text-sky-600' : 'text-rose-600'}`}>
                                    {prevBal > 0 ? '+ ' : '- '}{money(Math.abs(prevBal))}
                                </span>
                            </div>
                        )}
                        <div className="flex justify-between py-1.5 border-t border-slate-400 text-sm font-bold text-slate-800">
                            <span>{totalLabel}</span>
                            <span className="tabular-nums">{money(Math.abs(totalBill))}</span>
                        </div>
                        {paidAmt > 0 && (
                            <>
                                <div className="flex justify-between py-1 text-slate-600">
                                    <span>{shownPayable < 0 ? 'Paid Amount:' : 'Received Amount:'}</span>
                                    <span className="font-semibold text-slate-800 tabular-nums">{money(paidAmt)}</span>
                                </div>
                                <div className="flex justify-between py-1 border-t border-slate-200 text-slate-600">
                                    <span>{netLabel}</span>
                                    <span className={`font-semibold tabular-nums ${netBal < 0 ? 'text-rose-600' : 'text-sky-600'}`}>{money(Math.abs(netBal))}</span>
                                </div>
                            </>
                        )}

                        {selectedOrder.receiveStatus && (
                            <div className="flex justify-between py-1 text-slate-500 text-xs">
                                <span>Payment Status:</span>
                                <span className={`font-semibold ${selectedOrder.receiveStatus === 'Received' ? 'text-emerald-600' : 'text-amber-600'}`}>
                                    {selectedOrder.receiveStatus}
                                </span>
                            </div>
                        )}

                        {selectedOrder.paymentNote && (
                            <div className="pt-2 mt-1 border-t border-slate-200">
                                <h4 className="text-[11px] font-bold text-slate-500 uppercase mb-1">Payment Note:</h4>
                                <p className="text-xs text-slate-600 italic leading-relaxed">{selectedOrder.paymentNote}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </PrintPage>
    );
};

export default SalesDetails;