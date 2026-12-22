import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, ArrowLeft } from 'lucide-react';
// NOTE: PurchasePrintUi er path tomar folder structure onujayi thik kore nio
import {
    PrintPage,
    TableBox,
    headCls,
    SectionHeading,
    LoadingState,
    NotFoundState,
    CardList,
    ItemCard,
    Qty,
} from '../Purchase/PurchasePrintUi';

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

// Return Main + Return Free = Total Return Qty
const getCombinedQty = (item, r) => {
    const total = r.returnTotalQty + r.returnFreeTotalQty;
    const parentMode = item.parentMode === true;
    const perSub = Number(item.pcsPerSub) || 0;
    const uQ = Number(item.unitQty) || 0;
    const sQ = Number(item.subQty) || 0;
    const pQ = Number(item.pcsQty) || 0;
    const perUnit = Number(item.pcsPerUnit) > 0
        ? Number(item.pcsPerUnit)
        : (uQ > 0 ? ((Number(item.totalPcs) || 0) - pQ - sQ * perSub) / uQ : 0);
    const [u, s, p] = splitQty(total, perUnit, perSub, parentMode);
    return { u, s, p, total };
};


const th = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
const td = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
const compTxt = (it) => (it.companyContact ? `${it.company} (${it.companyContact})` : it.company || '-');
const compCell = (it) => (
    <>
        {it.company || '-'}
        {it.companyContact && <div className="text-[11px] text-slate-400">{it.companyContact}</div>}
    </>
);

const SalesReturnView = () => {
    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const returnId = searchParams.get('returnId');
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [returnEntry, setReturnEntry] = useState(null);
    const [notFound, setNotFound] = useState(false);

    useEffect(() => {
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/sales/${id}`)
            .then((res) => res.json())
            .then((data) => {
                const foundReturn = (data?.returnHistory || []).find((ret) => ret.returnId === returnId);
                if (data && data._id && foundReturn) {
                    setSelectedOrder(data);
                    setReturnEntry(foundReturn);
                } else {
                    setNotFound(true);
                }
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error fetching return data:', err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id, returnId]);

    // Nirdishto return entry theke item-wise return info ber kora
    const getReturnItemInfo = (productId) => {
        const found = returnEntry?.items?.find((it) => it.productId === productId);
        const n = (k) => (found ? Number(found[k]) || 0 : 0);
        return {
            returnUnitQty: n('returnUnitQty'),
            returnSubQty: n('returnSubQty'),
            returnPcsQty: n('returnPcsQty'),
            returnTotalQty: n('returnTotalQty'),
            returnFreeUnitQty: n('returnFreeUnitQty'),
            returnFreeSubQty: n('returnFreeSubQty'),
            returnFreePcsQty: n('returnFreePcsQty'),
            returnFreeTotalQty: n('returnFreeTotalQty'),
            returnAmount: n('returnAmount'),
        };
    };

    // Others Free Product er return info
    const getReturnFreeItemInfo = (productId) => {
        const found = returnEntry?.freeItems?.find((it) => it.productId === productId);
        const n = (k) => (found ? Number(found[k]) || 0 : 0);
        return {
            returnUnitQty: n('returnUnitQty'),
            returnSubQty: n('returnSubQty'),
            returnPcsQty: n('returnPcsQty'),
            returnTotalQty: n('returnTotalQty'),
        };
    };

    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading return details..." />
            </PrintPage>
        );
    }

    if (notFound || !selectedOrder) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Return Not Found"
                    text="This return record couldn't be found. It may have been deleted."
                    backLabel="Back to Returns"
                    onBack={() => navigate('/sales-return')}
                />
            </PrintPage>
        );
    }

    const totalRet = Number(returnEntry?.totalReturnAmount) || 0;
    const pay = returnEntry?.payment;
    const paid = pay ? Number(pay.amount) || 0 : 0;
    const diff = Math.round((totalRet - paid) * 100) / 100;
    const pa = pay?.account || {};
    const accText =
        pay?.method === 'Bank'
            ? `${pa.bankName} - ${pa.accountNumber} (${pa.accountBranch})`
            : pay?.method === 'Mobile Banking'
                ? `${pa.accountName} - ${pa.accountNumber}`
                : pay?.method
                    ? 'Cash'
                    : '';

    return (
        <PrintPage>
            <div className="mb-3 print:hidden">
                <button
                    type="button"
                    onClick={() => navigate('/sales-return')}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                    <ArrowLeft className="w-4 h-4" /> Back to Returns
                </button>
            </div>

            <div className="flex flex-col gap-4 print:gap-0">

                {/* Products */}
                <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                    <CardList>
                        {(selectedOrder.items || []).map((item, index) => {
                            const r = getReturnItemInfo(item.productId);
                            const c = getCombinedQty(item, r);
                            return (
                                <ItemCard
                                    key={index}
                                    index={index + 1}
                                    title={item.productName}
                                    sub={compTxt(item)}
                                    total={`৳${Number(r.returnAmount).toFixed(2)}`}
                                    totalLabel="Return Amount"
                                    totalCls="text-orange-600"
                                    boxes={[
                                        { label: 'Main', cls: 'text-orange-600', value: <Qty u={r.returnUnitQty} unit={item.unit} s={r.returnSubQty} sub={item.subUnit} parent={item.parentMode} p={r.returnPcsQty} total={r.returnTotalQty} /> },
                                        { label: 'Free', cls: 'text-emerald-600', value: <Qty u={r.returnFreeUnitQty} unit={item.unit} s={r.returnFreeSubQty} sub={item.subUnit} parent={item.parentMode} p={r.returnFreePcsQty} total={r.returnFreeTotalQty} /> },
                                        { label: 'Total Qty', cls: 'text-brand-700', value: <Qty u={c.u} unit={item.unit} s={c.s} sub={item.subUnit} parent={item.parentMode} p={c.p} total={c.total} /> },
                                        { label: 'Sell Price', side: 'right', value: `৳${Number(item.sellPricePcs || 0).toFixed(2)}/pcs` },
                                    ]}
                                />
                            );
                        })}
                    </CardList>
                    <TableBox k="rv">
                        <thead>
                            <tr className={headCls('brand')}>
                                <th className={`${th} rounded-l-xl`}>SL</th>
                                <th className={th}>Product</th>
                                <th className={th}>Company</th>
                                <th className={th}>Return Qty</th>
                                <th className={th}>Total Qty</th>
                                <th className={`${th} text-right`}>Sell Price</th>
                                <th className={`${th} text-right rounded-r-xl`}>Return Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                            {(selectedOrder.items || []).map((item, index) => {
                                const r = getReturnItemInfo(item.productId);
                                const c = getCombinedQty(item, r);
                                return (
                                    <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                        <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                        <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                        <td className={`${td} text-slate-600`}>{compCell(item)}</td>
                                        <td className={td}>
                                            <div className="space-y-0.5">
                                                {r.returnTotalQty > 0 && (
                                                    <QtyLine label={r.returnFreeTotalQty > 0 ? 'Main' : ''} cls="text-orange-600" u={r.returnUnitQty} s={r.returnSubQty} p={r.returnPcsQty} total={r.returnTotalQty} item={item} />
                                                )}
                                                {r.returnFreeTotalQty > 0 && (
                                                    <QtyLine label="Free" cls="text-emerald-600" u={r.returnFreeUnitQty} s={r.returnFreeSubQty} p={r.returnFreePcsQty} total={r.returnFreeTotalQty} item={item} />
                                                )}
                                                {c.total <= 0 && '-'}
                                            </div>
                                        </td>
                                        <td className={td}>
                                            {c.total > 0 ? <QtyLine cls="text-brand-700" u={c.u} s={c.s} p={c.p} total={c.total} item={item} /> : '-'}
                                        </td>
                                        <td className={`${td} text-right font-medium text-slate-600`}>
                                            ৳{Number(item.sellPricePcs || 0).toFixed(2)}
                                            <span className="text-[10px] text-slate-400 ml-1">/pcs</span>
                                        </td>
                                        <td className={`${td} text-right font-bold text-orange-600`}>৳{Number(r.returnAmount).toFixed(2)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </TableBox>
                </div>

                {/* Others Free Return */}
                {selectedOrder.freeItems && selectedOrder.freeItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0 print:pt-4">
                        <SectionHeading tone="amber">Others Free Product Return</SectionHeading>
                        <CardList>
                            {selectedOrder.freeItems.map((item, index) => {
                                const r = getReturnFreeItemInfo(item.productId);
                                return (
                                    <ItemCard
                                        key={index}
                                        index={index + 1}
                                        title={item.productName}
                                        sub={compTxt(item)}
                                        boxes={[
                                            { label: 'Quantity', cls: 'text-emerald-600', value: <Qty u={item.unitQty || 0} unit={item.unit || 'Unit'} s={item.subQty || 0} sub={item.subUnit} parent={item.parentMode} p={item.pcsQty || 0} total={item.totalQty || 0} /> },
                                            { label: 'Return Qty', side: 'right', cls: 'text-amber-600', value: <Qty u={r.returnUnitQty} unit={item.unit || 'Unit'} s={r.returnSubQty} sub={item.subUnit} parent={item.parentMode} p={r.returnPcsQty} total={r.returnTotalQty} /> },
                                        ]}
                                    />
                                );
                            })}
                        </CardList>
                        <TableBox k="rvf">
                            <thead>
                                <tr className={headCls('amber')}>
                                    <th className={`${th} rounded-l-xl`}>SL</th>
                                    <th className={th}>Product</th>
                                    <th className={th}>Company</th>
                                    <th className={th}>Quantity</th>
                                    <th className={`${th} text-center rounded-r-xl`}>Return Qty</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-amber-100 text-xs text-slate-700">
                                {selectedOrder.freeItems.map((item, index) => {
                                    const r = getReturnFreeItemInfo(item.productId);
                                    return (
                                        <tr key={index} className="hover:bg-amber-50/40 transition-colors">
                                            <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                            <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                            <td className={`${td} text-slate-600`}>{compCell(item)}</td>
                                            <td className={td}>
                                                <QtyLine cls="text-emerald-600" u={item.unitQty || 0} s={item.subQty || 0} p={item.pcsQty || 0} total={item.totalQty || 0} item={item} />
                                            </td>
                                            <td className={`${td} text-center`}>
                                                {r.returnTotalQty > 0 ? (
                                                    <QtyLine cls="text-amber-600" u={r.returnUnitQty} s={r.returnSubQty} p={r.returnPcsQty} total={r.returnTotalQty} item={item} />
                                                ) : '-'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </TableBox>
                    </div>
                )}

                {/* Summary + Notes */}
                <div className="order-1 flex flex-col-reverse sm:flex-row justify-between items-start gap-4">
                    <div className="w-full sm:flex-1 min-w-0 space-y-3">
                        {returnEntry?.returnNote && (
                            <div className="bg-orange-50/60 border border-orange-200/70 p-4 rounded-2xl shadow-sm print:shadow-none">
                                <h4 className="text-xs font-bold text-orange-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-orange-600" /> Return Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-orange-900/90 italic leading-relaxed">{returnEntry.returnNote}</p>
                            </div>
                        )}
                        {selectedOrder.orderNote && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-2xl shadow-sm print:shadow-none">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Order Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{selectedOrder.orderNote}</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 lg:w-96 shrink-0 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs print:shadow-none">
                        <h4 className="pb-2 mb-1 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">Return Summary</h4>
                        <div className="flex justify-between gap-3 py-1 text-slate-600">
                            <span>Total Return Amount (Customer Pabe):</span>
                            <span className="font-semibold text-orange-600 shrink-0 tabular-nums">৳{totalRet.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 text-slate-600">
                            <span>Return Payment Paid:</span>
                            {pay ? (
                                <span className="font-semibold text-emerald-600 tabular-nums">৳{paid.toFixed(2)}</span>
                            ) : (
                                <span className="inline-block px-2 py-0.5 bg-rose-100 text-rose-700 rounded-full font-semibold text-[10px]">Not Paid</span>
                            )}
                        </div>
                        {pay && (
                            <div className="flex justify-between py-1 border-t border-slate-100 text-slate-600">
                                <span>{diff > 0 ? 'Still Payable:' : diff < 0 ? 'Extra Paid:' : 'Status:'}</span>
                                <span className={`font-semibold tabular-nums ${diff > 0 ? 'text-rose-600' : diff < 0 ? 'text-sky-600' : 'text-emerald-600'}`}>
                                    {diff === 0 ? 'Fully Paid' : `৳${Math.abs(diff).toFixed(2)}`}
                                </span>
                            </div>
                        )}
                        {pay && (
                            <div className="pt-2 mt-1 border-t border-slate-200 text-[11px] text-slate-500 break-words">
                                <div>
                                    Method: <b className="text-slate-700">{pay.method}</b>
                                    {accText && pay.method !== 'Cash' ? ` | ${accText}` : ''}
                                </div>
                                {pay.note && <div className="italic mt-1">Note: {pay.note}</div>}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </PrintPage>
    );
};

export default SalesReturnView;