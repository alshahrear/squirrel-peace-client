import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import {
    PrintPage, ActionBar, Paper, BusinessHeader, PartySection, InfoLine, InvTag,
    TableBox, headCls, LoadingState, NotFoundState, CardList, ItemCard,
} from '../../Purchase/PurchasePrintUi';

const fmt = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

// 0 হলে সেই অংশ দেখাবে না: "2 Bundle", "2 Bundle 5 Pcs"
const qtyText = (u, s, p, unit, subUnit, parentMode) => {
    const parts = [];
    if (Number(u) > 0) parts.push(`${u} ${unit || 'Unit'}`);
    if (parentMode && Number(s) > 0) parts.push(`${s} ${subUnit || 'Sub'}`);
    if (Number(p) > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const QtyCell = ({ it, label, total, type, u, s, p }) => {
    if (!(Number(total) > 0)) return <span className="text-slate-300">—</span>;
    const isIn = type !== 'out';
    return (
        <div className={`font-semibold ${isIn ? 'text-emerald-600' : 'text-rose-600'}`}>
            {label && <span className="font-bold mr-1">{label}:</span>}
            <span className={`mr-1 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${isIn ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                {isIn ? 'In +' : 'Out −'}
            </span>
            {qtyText(u, s, p, it.unit, it.subUnit, it.parentMode)}
            <b className="ml-1 px-1.5 py-0.5 rounded-md text-[11px] font-extrabold bg-brand-50 text-brand-700">({fmt(total)})</b>
        </div>
    );
};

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

// Main + Free = Total Qty (In হলে যোগ, Out হলে বিয়োগ)
const getCombinedQty = (it) => {
    const main = Number(it.totalQty) || 0;
    const free = Number(it.freeQty) || 0;
    const signed = (it.mainType === 'out' ? -main : main) + (it.freeType === 'out' ? -free : free);
    const total = Math.abs(signed);
    const perSub = Number(it.pcsPerSub) || 0;
    const uQ = Number(it.unitQty) || 0;
    const fuQ = Number(it.freeUnitQty) || 0;
    let perUnit = Number(it.pcsPerUnit) || 0;
    if (!perUnit && uQ > 0) perUnit = (main - (Number(it.pcsQty) || 0) - (Number(it.subQty) || 0) * perSub) / uQ;
    if (!perUnit && fuQ > 0) perUnit = (free - (Number(it.freePcsQty) || 0) - (Number(it.freeSubQty) || 0) * perSub) / fuQ;
    const [u, s, p] = splitQty(total, perUnit, perSub, it.parentMode === true);
    return { u, s, p, total, type: signed < 0 ? 'out' : 'in' };
};

const StockAdjustmentDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [adj, setAdj] = useState(null);
    const [notFound, setNotFound] = useState(false);

    useEffect(() => {
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/stock-adjustment/${id}`)
            .then((res) => res.json())
            .then((data) => {
                if (data && data._id) setAdj(data);
                else setNotFound(true);
                setLoading(false);
            })
            .catch((err) => {
                console.error(err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id]);

    const goBack = () => navigate('/stock-adjustment');

    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading adjustment..." />
            </PrintPage>
        );
    }

    if (notFound || !adj) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Adjustment Not Found"
                    text="This adjustment couldn't be found. It may have been deleted."
                    backLabel="Back to Adjustments"
                    onBack={goBack}
                />
            </PrintPage>
        );
    }

    const items = adj.items || [];
    let totalIn = 0;
    let totalOut = 0;
    items.forEach((it) => {
        const m = Number(it.totalQty) || 0;
        const f = Number(it.freeQty) || 0;
        if (it.mainType === 'out') totalOut += m; else totalIn += m;
        if (it.freeType === 'out') totalOut += f; else totalIn += f;
    });

    const th = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
    const td = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';

    return (
        <PrintPage>
            <ActionBar backLabel="Back to Adjustments" onBack={goBack} onPrint={() => window.print()} />

            <div className="flex flex-col gap-4 print:gap-0">
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden print:border-none print:rounded-none">
                    <BusinessHeader badge="Stock Adjustment" />

                    <PartySection
                        from={{ name: adj.company, phone: adj.phone, address: adj.address }}
                        showShipping={false}
                    >
                        <InfoLine tone="orange">Date: {adj.adjustmentDate || 'N/A'}</InfoLine>
                        <InvTag no={adj.invoiceNo} />
                    </PartySection>
                </div>

                {/* Products */}
                <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                    <CardList>
                        {items.map((it, index) => {
                            const c = getCombinedQty(it);
                            return (
                                <ItemCard
                                    key={index}
                                    index={index + 1}
                                    title={it.productName}
                                    sub={`#${it.batchInvoiceNo}`}
                                    total={`৳${Number(it.costPrice || 0).toFixed(2)}`}
                                    totalLabel="Cost Price"
                                    boxes={[
                                        { label: 'Main', value: <QtyCell it={it} total={it.totalQty} type={it.mainType} u={it.unitQty} s={it.subQty} p={it.pcsQty} /> },
                                        { label: 'Free', value: <QtyCell it={it} total={it.freeQty} type={it.freeType} u={it.freeUnitQty} s={it.freeSubQty} p={it.freePcsQty} /> },
                                        { label: 'Total Qty', value: <QtyCell it={it} total={c.total} type={c.type} u={c.u} s={c.s} p={c.p} /> },
                                        { label: 'Batch', side: 'right', value: it.batchNo || '—' },
                                        { label: 'Net Profit', value: it.inNetProfit !== false ? 'On' : 'Off' },
                                    ]}
                                />
                            );
                        })}
                    </CardList>

                    <TableBox k="main">
                        <thead>
                            <tr className={headCls('brand')}>
                                <th className={`${th} rounded-l-xl`}>SL</th>
                                <th className={th}>Product</th>
                                <th className={th}>Stock Invoice</th>
                                <th className={th}>Qty</th>
                                <th className={th}>Total Qty</th>
                                <th className={th}>Net Profit</th>
                                <th className={`${th} text-right rounded-r-xl`}>Cost Price</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                            {items.map((it, index) => {
                                const c = getCombinedQty(it);
                                const main = Number(it.totalQty) || 0;
                                const free = Number(it.freeQty) || 0;
                                return (
                                    <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                        <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                        <td className={`${td} font-semibold text-slate-800`}>{it.productName}</td>
                                        <td className={`${td} text-slate-600`}>
                                            <div className="font-semibold">#{it.batchInvoiceNo}</div>
                                            <div className="text-[11px] text-slate-400">Batch: {it.batchNo}</div>
                                        </td>
                                        <td className={td}>
                                            <div className="space-y-1">
                                                {main > 0 && (
                                                    <QtyCell it={it} label={free > 0 ? 'Main' : ''} total={main} type={it.mainType} u={it.unitQty} s={it.subQty} p={it.pcsQty} />
                                                )}
                                                {free > 0 && (
                                                    <QtyCell it={it} label="Free" total={free} type={it.freeType} u={it.freeUnitQty} s={it.freeSubQty} p={it.freePcsQty} />
                                                )}
                                                {main <= 0 && free <= 0 && <span className="text-slate-300">—</span>}
                                            </div>
                                        </td>
                                        <td className={td}>
                                            <QtyCell it={it} total={c.total} type={c.type} u={c.u} s={c.s} p={c.p} />
                                        </td>
                                        <td className={`${td} font-semibold ${it.inNetProfit !== false ? 'text-emerald-600' : 'text-slate-400'}`}>{it.inNetProfit !== false ? 'On' : 'Off'}</td>
                                        <td className={`${td} text-right font-bold text-orange-600`}>৳{Number(it.costPrice || 0).toFixed(2)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </TableBox>
                </div>

                {/* Summary + Note */}
                <div className="flex flex-col-reverse sm:flex-row justify-between items-start gap-4">
                    <div className="w-full sm:flex-1 min-w-0">
                        {adj.note && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-2xl shadow-sm print:shadow-none">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{adj.note}</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 lg:w-96 shrink-0 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs print:shadow-none">
                        <h4 className="pb-2 mb-1 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">Adjustment Summary</h4>
                        <div className="flex justify-between py-1 text-slate-600">
                            <span>Total In Stock (+):</span>
                            <span className="font-semibold text-emerald-600 tabular-nums">{fmt(totalIn)} pcs</span>
                        </div>
                        <div className="flex justify-between py-1 border-t border-slate-100 text-slate-600">
                            <span>Total Out Stock (−):</span>
                            <span className="font-semibold text-rose-600 tabular-nums">{fmt(totalOut)} pcs</span>
                        </div>
                    </div>
                </div>
            </div>
        </PrintPage>
    );
};

export default StockAdjustmentDetails;