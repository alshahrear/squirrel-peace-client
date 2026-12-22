import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { FileText, ArrowLeft } from 'lucide-react';
// path: Software/Inventory/Damage/ থেকে Purchase ফোল্ডারে যায়। ফোল্ডার আলাদা হলে শুধু এই লাইন ঠিক করুন
import { PrintPage, TableBox, headCls, LoadingState, NotFoundState, CardList, ItemCard, Qty } from '../../Purchase/PurchasePrintUi';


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

// total pcs কে Unit / Sub Unit / Pcs এ ভাঙার helper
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

// Damage Main + Damage Free = Total Qty
const getCombinedQty = (item) => {
    const main = Number(item.totalQty) || 0;
    const total = main + (Number(item.freeQty) || 0);
    const parentMode = item.parentMode === true;
    const perSub = Number(item.pcsPerSub) || 0;
    const uQ = Number(item.unitQty) || 0;
    const sQ = Number(item.subQty) || 0;
    const pQ = Number(item.pcsQty) || 0;
    const perUnit = Number(item.pcsPerUnit) > 0
        ? Number(item.pcsPerUnit)
        : (uQ > 0 ? (main - pQ - sQ * perSub) / uQ : 0);
    const [u, s, p] = splitQty(total, perUnit, perSub, parentMode);
    return { u, s, p, total };
};

const money = (n) => `৳${Number(n || 0).toFixed(2)}`;

const DamageStockDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const fromProfit = useLocation().state?.fromProfit === true;
    const backLabel = fromProfit ? 'Back to Profit' : 'Back to Damage';
    const goBack = () => (fromProfit ? navigate(-1) : navigate('/damage-stock-invoice'));
    const [loading, setLoading] = useState(true);
    const [damage, setDamage] = useState(null);
    const [notFound, setNotFound] = useState(false);

    useEffect(() => {
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/sales-damage/${id}`)
            .then((res) => res.json())
            .then((data) => {
                if (data && data._id) {
                    setDamage(data);
                } else {
                    setNotFound(true);
                }
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error fetching damage:', err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id]);


    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading damage..." />
            </PrintPage>
        );
    }

    if (notFound || !damage) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Damage Not Found"
                    text="This damage record couldn't be found. It may have been deleted."
                    backLabel={backLabel}
                    onBack={goBack}
                />
            </PrintPage>
        );
    }

    const items = damage.items || [];
    const hasCustomer = !!damage.customerId;
    const th = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
    const td = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
    const dash = <span className="text-slate-300">—</span>;

    // Cost Price (customer থাকলে item cost, না থাকলে batch cost)
    const costNode = (item) => {
        if (hasCustomer) {
            if (item.costPricePcs === undefined || item.costPricePcs === null) return dash;
            return (
                <>
                    <span className="font-bold text-orange-600">{money(item.costPriceUnit)}/{item.unit || 'Unit'}</span>
                    <span className="block text-[10px] text-slate-400">({money(item.costPricePcs)}/pcs)</span>
                </>
            );
        }
        const lines = item.costBreakdown || [];
        if (lines.length === 0) return dash;
        return (
            <div className="space-y-0.5">
                {lines.map((l, i) => (
                    <div key={i} className="text-[11px] text-slate-500">
                        #{l.invoiceNo}: {l.qty} pcs × {money(l.cost)} ={' '}
                        <span className="font-semibold text-slate-700">{money(l.amount)}</span>
                    </div>
                ))}
            </div>
        );
    };

    // Sell Price (শুধু customer থাকলে)
    const sellNode = (item) => {
        if (!hasCustomer) return dash;
        return (
            <>
                <span className="font-bold text-emerald-600">{money(item.sellPriceUnit)}/{item.unit || 'Unit'}</span>
                <span className="block text-[10px] text-slate-400">({money(item.sellPricePcs)}/pcs)</span>
            </>
        );
    };

    return (
        <PrintPage>
            <div className="mb-3 print:hidden">
                <button
                    type="button"
                    onClick={goBack}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                    <ArrowLeft className="w-4 h-4" /> {backLabel}
                </button>
            </div>

            <div className="flex flex-col gap-4 print:gap-0">

                {/* Products */}
                <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                    {/* Mobile cards */}
                    <CardList>
                        {items.map((item, index) => {
                            const c = getCombinedQty(item);
                            return (
                                <ItemCard
                                    key={index}
                                    index={index + 1}
                                    title={item.productName}
                                    sub={`${item.company || ''}${item.companyContact ? ` (${item.companyContact})` : ''}`}
                                    total={money(item.itemTotal ?? item.subtotal ?? 0)}
                                    totalLabel="Damage Amount"
                                    totalCls="text-rose-600"
                                    boxes={[
                                        { label: 'Main', cls: 'text-orange-600', value: <Qty u={Number(item.unitQty) || 0} unit={item.unit} s={Number(item.subQty) || 0} sub={item.subUnit} parent={item.parentMode} p={Number(item.pcsQty) || 0} total={Number(item.totalQty) || 0} /> },
                                        { label: 'Free', cls: 'text-emerald-600', value: <Qty u={Number(item.freeUnitQty) || 0} unit={item.unit} s={Number(item.freeSubQty) || 0} sub={item.subUnit} parent={item.parentMode} p={Number(item.freePcsQty) || 0} total={Number(item.freeQty) || 0} /> },
                                        { label: 'Total Qty', cls: 'text-brand-700', value: <Qty u={c.u} unit={item.unit} s={c.s} sub={item.subUnit} parent={item.parentMode} p={c.p} total={c.total} /> },
                                        { label: 'Cost Price', side: 'right', value: costNode(item) },
                                        { label: 'Sell Price', side: 'right', value: sellNode(item) },
                                    ]}
                                />
                            );
                        })}
                    </CardList>

                    {/* Tablet / Desktop / Print table */}
                    <TableBox k="main">
                        <thead>
                            <tr className={headCls('brand')}>
                                <th className={`${th} rounded-l-xl`}>SL</th>
                                <th className={th}>Product</th>
                                <th className={th}>Company</th>
                                <th className={th}>Qty</th>
                                <th className={th}>Total Qty</th>
                                <th className={`${th} text-right`}>Cost Price</th>
                                <th className={`${th} text-right`}>Sell Price</th>
                                <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                            {items.map((item, index) => {
                                const c = getCombinedQty(item);
                                const main = Number(item.totalQty) || 0;
                                const free = Number(item.freeQty) || 0;
                                return (
                                    <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                        <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                        <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                        <td className={`${td} text-slate-600`}>
                                            {item.company || '-'}
                                            {item.companyContact && <div className="text-[11px] text-slate-400">{item.companyContact}</div>}
                                        </td>
                                        <td className={td}>
                                            <div className="space-y-0.5">
                                                {main > 0 && (
                                                    <QtyLine label={free > 0 ? 'Main' : ''} cls="text-orange-600" u={item.unitQty} s={item.subQty} p={item.pcsQty} total={main} item={item} />
                                                )}
                                                {free > 0 && (
                                                    <QtyLine label="Free" cls="text-emerald-600" u={item.freeUnitQty} s={item.freeSubQty} p={item.freePcsQty} total={free} item={item} />
                                                )}
                                                {c.total <= 0 && '-'}
                                            </div>
                                        </td>
                                        <td className={td}>
                                            {c.total > 0 ? <QtyLine cls="text-brand-700" u={c.u} s={c.s} p={c.p} total={c.total} item={item} /> : '-'}
                                        </td>
                                        <td className={`${td} text-right`}>{costNode(item)}</td>
                                        <td className={`${td} text-right`}>{sellNode(item)}</td>
                                        <td className={`${td} text-right font-bold text-rose-600`}>
                                            {money(item.itemTotal ?? item.subtotal ?? 0)}
                                            {item.itemCostTotal !== undefined && item.itemCostTotal !== null && (
                                                <div className="text-[10px] font-semibold text-slate-500">
                                                    Cost {money(item.itemCostTotal)} - Sell {money(item.itemTotal ?? 0)}
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </TableBox>
                </div>

                {/* Summary + Note */}
                <div className="flex flex-col-reverse sm:flex-row justify-between items-start gap-4">
                    <div className="w-full sm:flex-1 min-w-0">
                        {damage.note && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-2xl shadow-sm print:shadow-none">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Damage Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{damage.note}</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 lg:w-96 shrink-0 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs print:shadow-none">
                        <h4 className="pb-2 mb-1 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">Damage Summary</h4>
                        <div className="flex justify-between py-1 text-slate-600">
                            <span>Damage Amount:</span>
                            <span className="font-semibold text-rose-600 text-right tabular-nums">
                                {money(damage.damageAmount)}
                                {damage.damageCostAmount !== undefined && damage.damageCostAmount !== null && (
                                    <span className="block text-[10px] font-semibold text-slate-500">
                                        Cost {money(damage.damageCostAmount)} - Sell {money(damage.damageAmount)}
                                    </span>
                                )}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </PrintPage>
    );
};

export default DamageStockDetails;