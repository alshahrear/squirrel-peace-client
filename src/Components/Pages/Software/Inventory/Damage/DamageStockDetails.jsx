import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { FileText, Phone, Mail, MapPin, Calendar, Building2 } from 'lucide-react';
// path: Software/Inventory/Damage/ থেকে Purchase ফোল্ডারে যায়। ফোল্ডার আলাদা হলে শুধু এই লাইন ঠিক করুন
import { PrintPage, ActionBar, Paper, TableBox, headCls, LoadingState, NotFoundState, CardList, ItemCard, Qty } from '../../Purchase/PurchasePrintUi';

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

    const handlePrint = () => window.print();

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
    const th = 'py-3 px-3.5';
    const td = 'py-4 px-3.5';

    // দাম / cost অংশ (customer থাকলে sell price, না থাকলে batch cost)
    const priceNode = (item, compact = false) => {
        if (hasCustomer) {
            return (
                <div className={compact ? '' : 'space-y-0.5'}>
                    {item.costPricePcs !== undefined && item.costPricePcs !== null && (
                        <div className="text-slate-500">Cost {item.unit}: {money(item.costPriceUnit)}</div>
                    )}
                    <div>Sell {item.unit}: {money(item.sellPriceUnit)}</div>
                    {item.costPricePcs !== undefined && item.costPricePcs !== null && (
                        <div className="text-[11px] text-slate-400">Cost Pcs: {money(item.costPricePcs)}</div>
                    )}
                    <div className="text-[11px] text-slate-400">Sell Pcs: {money(item.sellPricePcs)}</div>
                </div>
            );
        }
        const lines = item.costBreakdown || [];
        if (lines.length === 0) return <span className="text-slate-300">—</span>;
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

    return (
        <PrintPage>
            <ActionBar backLabel={backLabel} onBack={goBack} onPrint={handlePrint} />

            <Paper>
                <div className="p-3 sm:p-5 border-b border-slate-200 bg-slate-50/60 print:bg-white print:p-0 print:pb-3 print:border-b-2">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-4">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-brand-50 flex items-center justify-center shrink-0 print:hidden">
                                <Building2 className="w-[18px] h-[18px] sm:w-6 sm:h-6 text-brand-600" />
                            </div>
                            <div className="min-w-0">
                                <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-0.5 sm:mb-1 uppercase">Damage</span>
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
                            <p className="text-xs sm:text-base font-bold text-slate-800 break-words">{damage.customer || 'Stock Damage (No Customer)'}</p>
                            <p className="text-[10px] sm:text-xs text-slate-600 mt-0.5">{damage.phone}</p>
                            <p className="text-[10px] sm:text-xs text-slate-600 break-words">{damage.address}</p>
                        </div>
                        <div className="min-w-0 rounded-lg sm:rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4">
                            <div className="flex flex-col sm:flex-row justify-between items-start gap-1.5 sm:gap-2">
                                <div className="min-w-0">
                                    <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-1 sm:mb-2 uppercase">Bill To</span>
                                    <p className="text-xs sm:text-base font-bold text-slate-800">Demo Enterprise</p>
                                    <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5">01612002913</p>
                                    {damage.collectedBy && (
                                        <p className="text-[10px] sm:text-xs text-slate-500 mt-1 break-words">
                                            Collected By: <span className="font-semibold text-slate-700">{`${damage.collectedBy}${damage.collectedByRole ? ` (${damage.collectedByRole})` : ''}`}</span>
                                        </p>
                                    )}
                                    {damage.company && (
                                        <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 break-words">
                                            Company: <span className="font-semibold text-slate-700">{damage.company}</span>
                                        </p>
                                    )}
                                </div>
                                <div className="sm:text-right space-y-1">
                                    <p className="text-[10px] sm:text-xs text-orange-600 flex items-center sm:justify-end gap-1">
                                        <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" /> Damage Date: {damage.damageDate || 'N/A'}
                                    </p>
                                    <p className="text-[10px] sm:text-xs font-semibold text-slate-700 bg-slate-100 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg inline-block">
                                        Inv: <span className="text-brand-700">{damage.invoiceNo}</span>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Products */}
                <div className="p-4 sm:p-6">
                    {/* Mobile cards */}
                    <CardList>
                        {items.map((item, index) => (
                            <ItemCard
                                key={index}
                                index={index + 1}
                                title={item.productName}
                                sub={`${item.company || ''}${item.companyContact ? ` (${item.companyContact})` : ''}`}
                                total={money(item.itemTotal ?? item.subtotal ?? 0)}
                                totalCls="text-rose-600"
                                boxes={[
                                    {
                                        label: 'Damage Qty',
                                        cls: 'text-orange-600',
                                        value: (
                                            <Qty
                                                u={Number(item.unitQty) || 0}
                                                unit={item.unit}
                                                s={Number(item.subQty) || 0}
                                                sub={item.subUnit}
                                                parent={item.parentMode}
                                                p={Number(item.pcsQty) || 0}
                                                total={Number(item.totalQty) || 0}
                                            />
                                        ),
                                    },
                                    {
                                        label: 'Damage Free Qty',
                                        cls: 'text-emerald-600',
                                        value: (
                                            <Qty
                                                u={Number(item.freeUnitQty) || 0}
                                                unit={item.unit}
                                                s={Number(item.freeSubQty) || 0}
                                                sub={item.subUnit}
                                                parent={item.parentMode}
                                                p={Number(item.freePcsQty) || 0}
                                                total={Number(item.freeQty) || 0}
                                            />
                                        ),
                                    },
                                    {
                                        label: hasCustomer ? 'Sell Price' : 'Cost Price',
                                        value: priceNode(item, true),
                                        side: 'right',
                                    },
                                ]}
                            />
                        ))}
                    </CardList>

                    {/* Tablet / Desktop / Print table */}
                    <TableBox k="main">
                        <thead>
                            <tr className={headCls('brand')}>
                                <th className={`${th} rounded-l-xl`}>SL</th>
                                <th className={th}>Product Name</th>
                                <th className={th}>Company</th>
                                <th className={`${th} text-right`}>{hasCustomer ? 'Cost / Sell Price' : 'Cost Price'}</th>
                                <th className={`${th} text-center`}>Damage Qty</th>
                                <th className={`${th} text-center`}>Damage Free Qty</th>
                                <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                            {items.map((item, index) => (
                                <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                    <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                    <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                    <td className={`${td} text-slate-600`}>{item.company}{item.companyContact ? ` (${item.companyContact})` : ''}</td>
                                    <td className={`${td} text-right font-medium text-slate-600`}>{priceNode(item)}</td>
                                    <td className={`${td} text-center font-semibold text-orange-600`}>
                                        {Number(item.unitQty) || 0} {item.unit}{' '}
                                        {item.parentMode && <>{Number(item.subQty) || 0} {item.subUnit} </>}
                                        {Number(item.pcsQty) || 0} Pcs
                                        <span className="text-[10px] text-brand-700 ml-1 font-bold">(Total: {Number(item.totalQty) || 0})</span>
                                    </td>
                                    <td className={`${td} text-center font-semibold text-emerald-600`}>
                                        {Number(item.freeUnitQty) || 0} {item.unit}{' '}
                                        {item.parentMode && <>{Number(item.freeSubQty) || 0} {item.subUnit} </>}
                                        {Number(item.freePcsQty) || 0} Pcs
                                        <span className="text-[10px] text-emerald-700 ml-1 font-bold">(Total: {Number(item.freeQty) || 0})</span>
                                    </td>
                                    <td className={`${td} text-right font-bold text-rose-600`}>
                                        {item.itemCostTotal !== undefined && item.itemCostTotal !== null && (
                                            <div className="text-[11px] font-semibold text-slate-500">
                                                Cost {money(item.itemCostTotal)} - Sell {money(item.itemTotal ?? 0)}
                                            </div>
                                        )}
                                        {money(item.itemTotal ?? item.subtotal ?? 0)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </TableBox>
                </div>

                {/* Totals + Note */}
                <div className="p-4 sm:p-6 bg-slate-50/60 border-t border-slate-200 flex flex-col-reverse sm:flex-row justify-between items-start gap-4 print:bg-white">
                    <div className="w-full sm:w-1/2">
                        {damage.note && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-xl">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Damage Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{damage.note}</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 space-y-2.5 text-xs sm:text-sm">
                        <div className="flex justify-between py-1 text-sm sm:text-base font-bold text-slate-900">
                            <span>Damage Amount:</span>
                            <span className="text-rose-600 text-right">
                                {money(damage.damageAmount)}
                                {damage.damageCostAmount !== undefined && damage.damageCostAmount !== null && (
                                    <span className="block text-[11px] font-semibold text-slate-500">
                                        Cost {money(damage.damageCostAmount)} - Sell {money(damage.damageAmount)}
                                    </span>
                                )}
                            </span>
                        </div>
                    </div>
                </div>
            </Paper>
        </PrintPage>
    );
};

export default DamageStockDetails;