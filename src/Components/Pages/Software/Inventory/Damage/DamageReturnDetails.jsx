import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FileText, Phone, Mail, MapPin, Calendar, Building2 } from 'lucide-react';
import { PrintPage, ActionBar, TableBox, headCls, LoadingState, NotFoundState, CardList, ItemCard, Qty } from '../../Purchase/PurchasePrintUi';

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

// Return Main + Return Free = Total Qty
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
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const f = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

const costStatus = (d) =>
    d > 0
        ? { label: 'Loss', box: 'bg-rose-50 border-rose-200 text-rose-700', tag: 'bg-rose-500', val: 'text-rose-600', ring: 'border-rose-200 bg-rose-50' }
        : d < 0
            ? { label: 'Profit', box: 'bg-emerald-50 border-emerald-200 text-emerald-700', tag: 'bg-emerald-500', val: 'text-emerald-600', ring: 'border-emerald-200 bg-emerald-50' }
            : { label: 'Even', box: 'bg-slate-50 border-slate-200 text-slate-600', tag: 'bg-slate-400', val: 'text-slate-600', ring: 'border-slate-200 bg-slate-50' };

const DamageReturnDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [notFound, setNotFound] = useState(false);

    const goBack = () => navigate('/damage-return-invoice');

    useEffect(() => {
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/damage-return/${id}`)
            .then((res) => res.json())
            .then((d) => {
                if (d && d._id) setData(d);
                else setNotFound(true);
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error fetching damage return:', err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id]);

    const handlePrint = () => window.print();

    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading damage return..." />
            </PrintPage>
        );
    }

    if (notFound || !data) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Damage Return Not Found"
                    text="This record couldn't be found. It may have been deleted."
                    backLabel="Back to Damage Return"
                    onBack={goBack}
                />
            </PrintPage>
        );
    }

    const items = data.items || [];
    const th = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
    const td = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';

    // ---- Cost calculation ----
    const costLines = items
        .filter((it) => (it.costBreakdown || []).length > 0 && Number(it.totalQty) > 0)
        .map((it) => {
            const bd = it.costBreakdown;
            const qty = Number(it.totalQty) || 0;
            const bdQty = bd.reduce((s, l) => s + (Number(l.qty) || 0), 0);
            const stockTotal = r2(bd.reduce((s, l) => s + (Number(l.amount) || 0), 0));
            const retPerPcs = Number(it.buyPrice) || 0;
            return {
                name: it.productName,
                qty,
                stockPerPcs: bdQty > 0 ? stockTotal / bdQty : 0,
                retPerPcs,
                stockTotal,
                retTotal: r2(retPerPcs * qty),
                batches: bd,
            };
        });
    const cStock = r2(costLines.reduce((s, l) => s + l.stockTotal, 0));
    const cRet = r2(costLines.reduce((s, l) => s + l.retTotal, 0));
    const cDiff = r2(cStock - cRet);
    const cSt = costStatus(cDiff);

    // ---- Payment ----
    const totalRet = Number(data.damageAmount) || 0;
    const pay = data.payment;
    const paid = pay ? Number(pay.amount) || 0 : 0;
    const diff = r2(totalRet - paid);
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
            <ActionBar backLabel="Back to Damage Return" onBack={goBack} onPrint={handlePrint} />

            <div className="flex flex-col gap-4 print:gap-0">
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden print:border-none print:rounded-none">
                    <div className="p-3 sm:p-5 bg-slate-50/60 print:bg-white print:p-0 print:pb-3 print:border-b-2">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-4">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-brand-50 flex items-center justify-center shrink-0 print:hidden">
                                    <Building2 className="w-[18px] h-[18px] sm:w-6 sm:h-6 text-brand-600" />
                                </div>
                                <div className="min-w-0">
                                    <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-0.5 sm:mb-1 uppercase">Damage Return</span>
                                    <h1 className="text-sm sm:text-lg font-bold text-slate-800 leading-tight">ইসরাইল এন্টারপ্রাইজ</h1>
                                    <p className="text-[10px] sm:text-xs text-slate-500 flex items-start gap-1 sm:gap-1.5 mt-0.5">
                                        <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 mt-px print:hidden" /> শাহজী পাড়া, বড় বাজার, মেহেরপুর
                                    </p>
                                </div>
                            </div>
                            <div className="text-[10px] sm:text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5 sm:block sm:space-y-1">
                                <p className="flex items-center gap-1.5 sm:gap-2"><Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 print:hidden" /> 01997074920</p>
                                <p className="flex items-center gap-1.5 sm:gap-2 break-all"><Mail className="w-3 h-3 sm:w-3.5 sm:h-3.5 print:hidden" /> jakoberjak2017@gmail.com</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-3 sm:mt-4">
                            <div className="min-w-0 rounded-lg sm:rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4">
                                <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-1 sm:mb-2 uppercase">Bill From</span>
                                <p className="text-xs sm:text-base font-bold text-slate-800 break-words">{data.company}</p>
                                <p className="text-[10px] sm:text-xs text-slate-600 mt-0.5">{data.phone}</p>
                                <p className="text-[10px] sm:text-xs text-slate-600 break-words">{data.address}</p>
                            </div>
                            <div className="min-w-0 rounded-lg sm:rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4">
                                <div className="flex flex-col sm:flex-row justify-between items-start gap-1.5 sm:gap-2">
                                    <div className="min-w-0">
                                        <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-1 sm:mb-2 uppercase">Bill To</span>
                                        <p className="text-xs sm:text-base font-bold text-slate-800">Demo Enterprise</p>
                                        <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5">01612002913</p>
                                        {data.category && (
                                            <p className="text-[10px] sm:text-xs text-slate-500 mt-1 break-words">
                                                Category: <span className="font-semibold text-slate-700">{data.category}</span>
                                            </p>
                                        )}
                                    </div>
                                    <div className="sm:text-right space-y-1">
                                        <p className="text-[10px] sm:text-xs text-orange-600 flex items-center sm:justify-end gap-1">
                                            <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" /> Return Date: {data.returnDate || 'N/A'}
                                        </p>
                                        <p className="text-[10px] sm:text-xs font-semibold text-slate-700 bg-slate-100 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg inline-block">
                                            Inv: <span className="text-brand-700">{data.invoiceNo}</span>
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                </div>

                {/* Products */}
                <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                    <CardList>
                        {items.map((item, index) => {
                            const c = getCombinedQty(item);
                            return (
                                <ItemCard
                                    key={index}
                                    index={index + 1}
                                    title={item.productName}
                                    sub={item.company}
                                    total={money(item.itemTotal ?? item.subtotal ?? 0)}
                                    totalLabel="Return Amount"
                                    totalCls="text-rose-600"
                                    boxes={[
                                        { label: 'Main', cls: 'text-orange-600', value: <Qty u={Number(item.unitQty) || 0} unit={item.unit} s={Number(item.subQty) || 0} sub={item.subUnit} parent={item.parentMode} p={Number(item.pcsQty) || 0} total={Number(item.totalQty) || 0} /> },
                                        { label: 'Free', cls: 'text-emerald-600', value: <Qty u={Number(item.freeUnitQty) || 0} unit={item.unit} s={Number(item.freeSubQty) || 0} sub={item.subUnit} parent={item.parentMode} p={Number(item.freePcsQty) || 0} total={Number(item.freeQty) || 0} /> },
                                        { label: 'Total Qty', cls: 'text-brand-700', value: <Qty u={c.u} unit={item.unit} s={c.s} sub={item.subUnit} parent={item.parentMode} p={c.p} total={c.total} /> },
                                        { label: 'Buy Price (Pcs)', side: 'right', value: money(item.buyPrice) },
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
                                <th className={th}>Company</th>
                                <th className={th}>Return Qty</th>
                                <th className={th}>Total Qty</th>
                                <th className={`${th} text-right`}>Buy Price (PCS)</th>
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
                                        <td className={`${td} text-slate-600`}>{item.company || '-'}</td>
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
                                        <td className={`${td} text-right font-medium text-slate-600`}>{money(item.buyPrice)}</td>
                                        <td className={`${td} text-right font-bold text-rose-600`}>{money(item.itemTotal ?? item.subtotal ?? 0)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </TableBox>
                </div>

                {/* Cost Calculation (screen only) */}
                {costLines.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:hidden">
                        <h4 className="text-sm font-bold text-slate-700 mb-3">🧮 Cost Calculation</h4>
                        <div className={`rounded-xl border px-3 py-3 text-center text-[13px] sm:text-sm font-extrabold mb-3 ${cSt.box}`}>
                            Stock ৳{f(cStock)} vs Return ৳{f(cRet)} → ৳{f(Math.abs(cDiff))}
                            <span className={`ml-2 px-2.5 py-0.5 rounded-full text-[11px] text-white ${cSt.tag}`}>{cSt.label}</span>
                        </div>

                        {/* Mobile cards */}
                        <div className="md:hidden space-y-2">
                            {costLines.map((l, i) => {
                                const d = r2(l.stockTotal - l.retTotal);
                                const ds = costStatus(d);
                                return (
                                    <div key={i} className="rounded-xl border border-slate-200 bg-white p-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="font-bold text-slate-800 text-sm min-w-0">{l.name}</p>
                                            <span className="shrink-0 text-xs font-bold text-orange-600">{f(l.qty)} pcs</span>
                                        </div>
                                        <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                                            <div className="rounded-lg bg-violet-50 px-2 py-1.5">
                                                <p className="text-[9px] uppercase font-bold text-violet-400">Stock / pcs</p>
                                                <p className="font-bold text-violet-700">৳{f(l.stockPerPcs)}</p>
                                            </div>
                                            <div className="rounded-lg bg-violet-50 px-2 py-1.5">
                                                <p className="text-[9px] uppercase font-bold text-violet-400">Stock Total</p>
                                                <p className="font-bold text-violet-700">৳{f(l.stockTotal)}</p>
                                            </div>
                                            <div className="rounded-lg bg-amber-50 px-2 py-1.5">
                                                <p className="text-[9px] uppercase font-bold text-amber-500">Return / pcs</p>
                                                <p className="font-bold text-amber-700">৳{f(l.retPerPcs)}</p>
                                            </div>
                                            <div className="rounded-lg bg-amber-50 px-2 py-1.5">
                                                <p className="text-[9px] uppercase font-bold text-amber-500">Return Total</p>
                                                <p className="font-bold text-amber-700">৳{f(l.retTotal)}</p>
                                            </div>
                                        </div>
                                        <div className={`mt-1.5 rounded-lg border px-2 py-1.5 flex items-center justify-between text-[12px] font-extrabold ${ds.box}`}>
                                            <span>Difference</span>
                                            <span>
                                                ৳{f(Math.abs(d))}
                                                <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[9px] text-white ${ds.tag}`}>{ds.label}</span>
                                            </span>
                                        </div>
                                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                                            <span className="font-bold text-slate-400 uppercase text-[9px]">Source:</span>
                                            {l.batches.map((b, bi) => (
                                                <span key={bi} className="px-2 py-0.5 rounded-md border border-violet-200 bg-violet-50 text-violet-700 font-semibold">
                                                    #{b.invoiceNo} · {f(b.qty)} × ৳{f(b.cost)}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop table */}
                        <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 text-slate-600 text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">
                                        <th className={th}>Product</th>
                                        <th className={`${th} text-center`}>Qty</th>
                                        <th className={`${th} text-right`}>Stock Cost / pcs</th>
                                        <th className={`${th} text-right`}>Stock Total</th>
                                        <th className={`${th} text-right`}>Return / pcs</th>
                                        <th className={`${th} text-right`}>Return Total</th>
                                        <th className={`${th} text-right`}>Difference</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                                    {costLines.map((l, i) => {
                                        const d = r2(l.stockTotal - l.retTotal);
                                        const ds = costStatus(d);
                                        return (
                                            <React.Fragment key={i}>
                                                <tr>
                                                    <td className={`${td} font-semibold text-slate-800`}>{l.name}</td>
                                                    <td className={`${td} text-center font-bold text-orange-600`}>{f(l.qty)} pcs</td>
                                                    <td className={`${td} text-right font-bold text-violet-600`}>৳{f(l.stockPerPcs)}</td>
                                                    <td className={`${td} text-right font-bold text-violet-700`}>৳{f(l.stockTotal)}</td>
                                                    <td className={`${td} text-right font-bold text-amber-600`}>৳{f(l.retPerPcs)}</td>
                                                    <td className={`${td} text-right font-bold text-amber-700`}>৳{f(l.retTotal)}</td>
                                                    <td className={`${td} text-right font-extrabold ${ds.val}`}>
                                                        ৳{f(Math.abs(d))}
                                                        <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[9px] text-white ${ds.tag}`}>{ds.label}</span>
                                                    </td>
                                                </tr>
                                                <tr className="bg-slate-50/60">
                                                    <td colSpan={7} className="px-2 py-1.5">
                                                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                                            <span className="font-bold text-slate-500 uppercase text-[10px]">Stock source:</span>
                                                            {l.batches.map((b, bi) => (
                                                                <span key={bi} className="px-2 py-0.5 rounded-md border border-violet-200 bg-violet-50 text-violet-700 font-semibold whitespace-nowrap">
                                                                    #{b.invoiceNo} · {f(b.qty)} pcs × ৳{f(b.cost)}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </td>
                                                </tr>
                                            </React.Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Summary + Note */}
                <div className="flex flex-col-reverse sm:flex-row justify-between items-start gap-4">
                    <div className="w-full sm:flex-1 min-w-0">
                        {data.note && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-2xl shadow-sm print:shadow-none">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Damage Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{data.note}</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 lg:w-96 shrink-0 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs print:shadow-none">
                        <h4 className="pb-2 mb-1 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">Return Summary</h4>
                        <div className="flex justify-between py-1 text-slate-600">
                            <span>Return Amount:</span>
                            <span className="font-semibold text-rose-600 tabular-nums">{money(totalRet)}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 text-slate-600">
                            <span>Return Payment Received:</span>
                            {pay ? (
                                <span className="font-semibold text-emerald-600 tabular-nums">{money(paid)}</span>
                            ) : (
                                <span className="inline-block px-2 py-0.5 bg-rose-100 text-rose-700 rounded-full font-semibold text-[10px]">Not Received</span>
                            )}
                        </div>
                        {pay && (
                            <div className="flex justify-between py-1 border-t border-slate-100 text-slate-600">
                                <span>{diff > 0 ? 'Get Amount:' : diff < 0 ? 'Pay Amount:' : 'Status:'}</span>
                                <span className={`font-semibold tabular-nums ${diff > 0 ? 'text-sky-600' : diff < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {diff === 0 ? 'Fully Received' : money(Math.abs(diff))}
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

export default DamageReturnDetails;