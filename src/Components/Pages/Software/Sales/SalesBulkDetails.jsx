import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FileText, Phone, Mail, MapPin, Calendar, Building2 } from 'lucide-react';
// NOTE: PurchasePrintUi er path tomar folder structure onujayi thik kore nio
import {
    PrintPage,
    ActionBar,
    TableBox,
    headCls,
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

// Original design er moto Return To = Demo Enterprise (dealer info pore change korle ekhane korbe)
const RETURN_TO = { name: 'Demo Enterprise', phone: '01612002913' };

const th = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
const td = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
const compTxt = (it) => (it.companyContact ? `${it.company} (${it.companyContact})` : it.company);
const hasCost = (it) => it.costPricePcs !== undefined && it.costPricePcs !== null;

const Tag = ({ children }) => (
    <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-1 sm:mb-2 uppercase">
        {children}
    </span>
);

const PartyBlock = ({ bulk }) => (
    <div className="p-3 sm:p-5 bg-slate-50/60 print:bg-white print:p-0 print:pb-3 print:border-b-2">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-brand-50 flex items-center justify-center shrink-0 print:hidden">
                    <Building2 className="w-[18px] h-[18px] sm:w-6 sm:h-6 text-brand-600" />
                </div>
                <div className="min-w-0">
                    <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-0.5 sm:mb-1 uppercase">Sales Bulk Return</span>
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
                <Tag>Return From</Tag>
                <p className="text-xs sm:text-base font-bold text-slate-800 break-words">{bulk.customer}</p>
                <p className="text-[10px] sm:text-xs text-slate-600 mt-0.5">{bulk.phone}</p>
                <p className="text-[10px] sm:text-xs text-slate-600 break-words">{bulk.address}</p>
                <p className="text-[10px] sm:text-xs text-slate-500 mt-1 break-words">
                    Collected By: <span className="font-semibold text-slate-700">{bulk.collectedBy ? `${bulk.collectedBy}${bulk.collectedByRole ? ` (${bulk.collectedByRole})` : ''}` : 'N/A'}</span>
                </p>
                {bulk.company && (
                    <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 break-words">
                        Company: <span className="font-semibold text-slate-700">{bulk.company}</span>
                    </p>
                )}
            </div>
            <div className="min-w-0 rounded-lg sm:rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-1.5 sm:gap-2">
                    <div className="min-w-0">
                        <Tag>Return To</Tag>
                        <p className="text-xs sm:text-base font-bold text-slate-800">{RETURN_TO.name}</p>
                        <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5">{RETURN_TO.phone}</p>
                    </div>
                    <div className="sm:text-right space-y-1">
                        <p className="text-[10px] sm:text-xs text-orange-600 flex items-center sm:justify-end gap-1">
                            <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" /> Return Date: {bulk.returnDate || 'N/A'}
                        </p>
                        <p className="text-[10px] sm:text-xs font-semibold text-slate-700 bg-slate-100 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg inline-block">
                            Inv: <span className="text-brand-700">{bulk.invoiceNo}</span>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    </div>
);

const SalesBulkDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [bulkReturn, setBulkReturn] = useState(null);
    const [notFound, setNotFound] = useState(false);
    const [users, setUsers] = useState([]);
    useEffect(() => {
        fetch('http://localhost:5000/user')
            .then((r) => r.json())
            .then((d) => setUsers(Array.isArray(d) ? d : []))
            .catch(() => { });
    }, []);

    useEffect(() => {
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/sales-bulk-return/${id}`)
            .then((res) => res.json())
            .then((data) => {
                if (data && data._id) setBulkReturn(data);
                else setNotFound(true);
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error fetching bulk return:', err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id]);

    const handlePrint = () => window.print();

    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading bulk return..." />
            </PrintPage>
        );
    }

    if (notFound || !bulkReturn) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Bulk Return Not Found"
                    text="This bulk return couldn't be found. It may have been deleted."
                    backLabel="Back to Bulk Returns"
                    onBack={() => navigate('/sales-bulk-return')}
                />
            </PrintPage>
        );
    }

    const items = bulkReturn.items || [];
    const num = (v) => Number(v) || 0;
    const money = (v) => `৳${num(v).toFixed(2)}`;

    const totalRet = num(bulkReturn.returnAmount);
    const pay = bulkReturn.payment;
    const paid = pay ? num(pay.amount) : 0;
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
            <ActionBar backLabel="Back to Bulk Returns" onBack={() => navigate('/sales-bulk-return')} onPrint={handlePrint} />

            <div className="flex flex-col gap-4 print:gap-0">
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden print:border-none print:rounded-none">
                    <PartyBlock
                        bulk={{
                            ...bulkReturn,
                            collectedBy: (() => {
                                const ph = users.find((u) => String(u._id) === String(bulkReturn.collectedById))?.phone;
                                return bulkReturn.collectedBy && ph ? `${bulkReturn.collectedBy} (${ph})` : bulkReturn.collectedBy;
                            })(),
                        }}
                    />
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
                                    sub={compTxt(item)}
                                    total={money(item.itemTotal ?? item.subtotal ?? 0)}
                                    totalLabel="Return Amount"
                                    totalCls="text-orange-600"
                                    boxes={[
                                        { label: 'Main', cls: 'text-orange-600', value: <Qty u={num(item.unitQty)} unit={item.unit} s={num(item.subQty)} sub={item.subUnit} parent={item.parentMode} p={num(item.pcsQty)} total={num(item.totalQty)} /> },
                                        { label: 'Free', cls: 'text-emerald-600', value: <Qty u={num(item.freeUnitQty)} unit={item.unit} s={num(item.freeSubQty)} sub={item.subUnit} parent={item.parentMode} p={num(item.freePcsQty)} total={num(item.freeQty)} /> },
                                        { label: 'Total Qty', cls: 'text-brand-700', value: <Qty u={c.u} unit={item.unit} s={c.s} sub={item.subUnit} parent={item.parentMode} p={c.p} total={c.total} /> },
                                        ...(hasCost(item) ? [{ label: 'Cost Price', side: 'right', value: `${money(item.costPriceUnit)}/${item.unit || 'Unit'} (${money(item.costPricePcs)}/pcs)` }] : []),
                                        { label: 'Sell Price', side: 'right', value: `${money(item.sellPriceUnit)}/${item.unit || 'Unit'} (${money(item.sellPricePcs)}/pcs)` },
                                    ]}
                                />
                            );
                        })}
                    </CardList>
                    <TableBox k="bulk">
                        <thead>
                            <tr className={headCls('brand')}>
                                <th className={`${th} rounded-l-xl`}>SL</th>
                                <th className={th}>Product</th>
                                <th className={th}>Company</th>
                                <th className={th}>Return Qty</th>
                                <th className={th}>Total Qty</th>
                                <th className={`${th} text-right`}>Cost Price</th>
                                <th className={`${th} text-right`}>Sell Price</th>
                                <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                            {items.map((item, index) => {
                                const c = getCombinedQty(item);
                                const main = num(item.totalQty);
                                const free = num(item.freeQty);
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
                                        <td className={`${td} text-right`}>
                                            {hasCost(item) ? (
                                                <>
                                                    <span className="font-bold text-orange-600">{money(item.costPriceUnit)}/{item.unit || 'Unit'}</span>
                                                    <span className="block text-[10px] text-slate-400">({money(item.costPricePcs)}/pcs)</span>
                                                </>
                                            ) : '-'}
                                        </td>
                                        <td className={`${td} text-right`}>
                                            <span className="font-bold text-emerald-600">{money(item.sellPriceUnit)}/{item.unit || 'Unit'}</span>
                                            <span className="block text-[10px] text-slate-400">({money(item.sellPricePcs)}/pcs)</span>
                                        </td>
                                        <td className={`${td} text-right font-bold text-orange-600`}>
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
                        {bulkReturn.note && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-2xl shadow-sm print:shadow-none">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Return Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{bulkReturn.note}</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 lg:w-96 shrink-0 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs print:shadow-none">
                        <h4 className="pb-2 mb-1 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">Return Summary</h4>
                        {bulkReturn.returnCostAmount !== undefined && bulkReturn.returnCostAmount !== null && (
                            <>
                                <div className="flex justify-between py-1 text-slate-600">
                                    <span>Return Cost Amount:</span>
                                    <span className="font-semibold text-slate-800 tabular-nums">{money(bulkReturn.returnCostAmount)}</span>
                                </div>
                                <div className="flex justify-between py-1 text-slate-600">
                                    <span>Profit Gap (Sell - Cost):</span>
                                    <span className="font-semibold text-rose-600 tabular-nums">{money(totalRet - num(bulkReturn.returnCostAmount))}</span>
                                </div>
                            </>
                        )}
                        <div className="flex justify-between py-1 border-t border-slate-100 text-slate-600">
                            <span>Return Amount:</span>
                            <span className="font-semibold text-orange-600 tabular-nums">{money(totalRet)}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 text-slate-600">
                            <span>Return Payment Paid:</span>
                            {pay ? (
                                <span className="font-semibold text-emerald-600 tabular-nums">{money(paid)}</span>
                            ) : (
                                <span className="inline-block px-2 py-0.5 bg-rose-100 text-rose-700 rounded-full font-semibold text-[10px]">Not Paid</span>
                            )}
                        </div>
                        {pay && (
                            <div className="flex justify-between py-1 border-t border-slate-100 text-slate-600">
                                <span>{diff > 0 ? 'Still Payable:' : diff < 0 ? 'Extra Paid:' : 'Status:'}</span>
                                <span className={`font-semibold tabular-nums ${diff > 0 ? 'text-rose-600' : diff < 0 ? 'text-sky-600' : 'text-emerald-600'}`}>
                                    {diff === 0 ? 'Fully Paid' : money(Math.abs(diff))}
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

export default SalesBulkDetails;