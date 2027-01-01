import React, { useState, useEffect } from 'react';
import { FaTimes, FaChevronDown } from 'react-icons/fa';
import { fetchAccountBalance } from '../../Software/Account/AccountBalance';
import { inputCls, labelCls } from './PurchaseUi';

// Account e koto taka ache -> AccountBalance file theke (refresh lagbe na)
export const getAccountAvailable = (paymentAccount, excludePurchaseId = null) =>
    fetchAccountBalance(paymentAccount, excludePurchaseId);

export const matchesSearch = (text, fields) => {
    const q = (text || '').toString().trim().toLowerCase();
    if (!q) return true;
    return fields.some((f) => (f || '').toString().toLowerCase().includes(q));
};

export const TrashIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
        />
    </svg>
);

// number input er up/down arrow lukano
const NO_SPIN = '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

// compact input
export const compactCls = `${inputCls} !py-1.5 !text-xs sm:!text-[13px] !rounded-lg`;

export const SearchSelect = ({ label, placeholder, searchValue, onSearchChange, onClear, onSelect, items, getKey, emptyText, renderItem }) => {
    const [open, setOpen] = useState(false);
    return (
        <div className="relative">
            <label className={labelCls}>{label}</label>
            <div className="relative">
                <input
                    type="text"
                    value={searchValue}
                    placeholder={placeholder}
                    autoComplete="off"
                    onFocus={() => setOpen(true)}
                    onChange={(e) => {
                        onSearchChange(e.target.value);
                        setOpen(true);
                    }}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    className={`${compactCls} pr-14`}
                />
                <FaChevronDown
                    size={11}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none transition-transform ${open ? 'rotate-180' : ''}`}
                />
                {searchValue && (
                    <button
                        type="button"
                        aria-label="Clear"
                        onMouseDown={(e) => {
                            e.preventDefault();
                            onClear();
                        }}
                        className="absolute right-7 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                        <FaTimes size={11} />
                    </button>
                )}
            </div>
            {open && (
                <div className="absolute z-40 left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg max-h-56 overflow-y-auto">
                    {items.length === 0 ? (
                        <p className="px-3 py-3 text-xs text-slate-400 text-center">{emptyText}</p>
                    ) : (
                        items.map((item) => (
                            <div
                                key={getKey(item)}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    onSelect(item);
                                    setOpen(false);
                                }}
                                className="px-3 py-1.5 cursor-pointer hover:bg-brand-50 border-b border-slate-100 last:border-none"
                            >
                                {renderItem(item)}
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};

// Mobile e item table gulo card hoye jabe (md er niche), tablet / laptop e table-i thakbe
const PA_LABELS = {
    main: ['', '', 'Buy Price', 'Sell Price', 'Unit Qty', 'PCS Qty', 'Free Unit', 'Free PCS', 'Discount', 'Item Total', ''],
    free: ['', '', 'Unit Qty', 'PCS Qty', 'Total Qty', 'Sell Price (PCS)', 'Item Total', ''],
    ret: ['', '', 'Unit Qty', 'PCS Qty', 'Free Unit', 'Free PCS', 'Buy Price (PCS)', 'Item Total', ''],
};
// [column span (out of 6), order] - protiti td er jonno
const PA_LAYOUT = {
    main: [[5, 1], [6, 3], [2, 4], [2, 5], [3, 7], [3, 8], [3, 9], [3, 10], [3, 11], [2, 6], [1, 2]],
    free: [[5, 1], [6, 3], [3, 4], [3, 5], [2, 6], [2, 7], [2, 8], [1, 2]],
    ret: [[5, 1], [6, 3], [3, 4], [3, 5], [3, 6], [3, 7], [3, 8], [3, 9], [1, 2]],
};

export const PurchaseAddStyle = () => {
    const css = Object.keys(PA_LABELS)
        .map(
            (k) =>
                PA_LABELS[k].map((l, i) => (l ? `.pa-${k} td:nth-child(${i + 1})::before{content:"${l}"}` : '')).join('') +
                PA_LAYOUT[k].map(([s, o], i) => `.pa-${k} td:nth-child(${i + 1}){grid-column:span ${s};order:${o}}`).join('')
        )
        .join('');
    return (
        <style>{`
@media (max-width:0px){
  .pa-cards table{display:block!important;min-width:0!important;width:100%!important}
  .pa-cards colgroup,.pa-cards thead{display:none!important}
  .pa-cards tbody{display:block!important}
    .pa-cards tbody tr{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));column-gap:8px;margin:0 0 8px;padding:6px 10px;border:1px solid #e2e8f0;border-radius:.75rem;background:#fff}
  .pa-cards td{display:block!important;width:auto!important;min-width:0;position:relative;padding:3px 0!important}
  .pa-cards td::before{display:block;font-size:10px;font-weight:600;color:#64748b;margin-bottom:2px}
  .pa-cards td:first-child{font-size:14px;padding-top:2px!important}
  .pa-cards td:nth-child(2){font-size:11px;padding-top:0!important;padding-bottom:2px!important}
  .pa-cards td p{margin-top:2px!important;font-size:10px!important}
  .pa-cards td input:not([type=checkbox]){padding-top:5px!important;padding-bottom:5px!important;font-size:13px!important}
  .pa-cards td .space-y-1\\.5>*+*{margin-top:4px!important}
  .pa-cards td > .absolute{position:static!important;translate:none!important;display:inline-block;margin-bottom:6px}
  .pa-cards td:last-child:not([colspan]){text-align:right}
  ${css}
}
.pa-cards th{padding-top:8px!important;padding-bottom:8px!important}
@media (max-width:767px){
   .pa-cards th{font-size:11px!important;padding:7px 6px!important}
  .pa-cards td{font-size:12px!important;padding-top:6px!important;padding-bottom:6px!important}
  .pa-cards td.pa-txt{padding-top:11px!important}
  .pa-cards td input:not([type=checkbox]){font-size:12px!important;padding-top:6px!important;padding-bottom:6px!important}
  .pa-cards td span{font-size:11px!important}
  .pa-cards td div{font-size:12px!important}
  .pa-cards td p{font-size:10px!important;margin-top:2px!important}
  .pa-cards td button{font-size:12px!important}
}
@media (max-width:639px){
  .pa-sum > div{flex-direction:column;align-items:stretch!important;gap:4px}
  .pa-sum > div > label{width:auto!important;text-align:left!important;padding:0!important}
  .pa-sum > div > :not(label){width:100%;flex:none}
}
`}</style>
    );
};

// -----------------------------------------------------
// Chotto reusable input gulo (ei file er bhitore)
// -----------------------------------------------------
const CELL = 'py-2 px-2 align-top';
const CELL_TXT = 'pa-txt pt-3.5 pb-2 px-2 align-top';

const MONEY =
    'w-full min-w-0 px-2 py-1.5 text-[13px] rounded-lg border border-slate-300 bg-white outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';

const MoneyInput = ({ value, onChange, disabled }) => (
    <input
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        placeholder="0"
        disabled={disabled}
        value={value}
        onChange={(e) => {
            const v = e.target.value;
            if (/^\d*\.?\d{0,2}$/.test(v)) onChange(v);
        }}
        className={`${MONEY} ${NO_SPIN}`}
    />
);

// Qty input + unit chip (ekta box e)
const QtyBox = ({ value, onChange, unit, title, tone = 'brand', sub = false }) => {
    const box =
        tone === 'green'
            ? 'border-emerald-200 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100'
            : 'border-slate-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100';
    const chip = sub
        ? 'bg-slate-100 text-slate-600 border-slate-200'
        : tone === 'green'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-brand-50 text-brand-700 border-brand-100';
    return (
        <div className={`flex items-stretch rounded-lg border bg-white overflow-hidden ${box}`}>
            <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={value}
                onChange={(e) => {
                    const v = e.target.value;
                    if (/^\d*$/.test(v)) onChange(v);
                }}
                className={`w-full min-w-0 px-2 py-1.5 bg-transparent text-[13px] text-center outline-none ${NO_SPIN}`}
            />
            <span title={title} className={`shrink-0 max-w-[48%] truncate px-2 flex items-center border-l text-xs font-semibold select-none ${chip}`}>
                {unit}
            </span>
        </div>
    );
};

const DeleteBtn = ({ onClick }) => (
    <button
        type="button"
        aria-label="Remove"
        onClick={onClick}
        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
    >
        <TrashIcon />
    </button>
);

const EmptyBox = ({ text }) => (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 py-5 px-4 text-center text-[13px] text-slate-400">
        {text}
    </div>
);

// =====================================================
// MAIN PURCHASE TABLE
// =====================================================
// ---------- Free column collapse (main, return, damage সবাই ব্যবহার করে) ----------
export const useFreeOpen = (items) => {
    const hasFree = items.some((i) => Number(i.freeQty) > 0);
    const [freeOpen, setFreeOpen] = useState(hasFree);
    useEffect(() => {
        if (hasFree) setFreeOpen(true);
    }, [hasFree]);
    return [freeOpen, setFreeOpen];
};

export const FreeHead = ({ open, setOpen }) =>
    open ? (
        <>
            <th className="py-3 px-2 text-emerald-700 border-l border-slate-200">
                <div className="flex items-center justify-between gap-1">
                    <span>Free Unit</span>
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label="Hide free columns"
                        title="Hide Free"
                        className="w-5 h-5 inline-flex items-center justify-center rounded-full bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                        −
                    </button>
                </div>
            </th>
            <th className="py-3 px-2 text-emerald-700">Free PCS</th>
        </>
    ) : (
        <th className="py-3 px-1 text-center border-l border-slate-200">
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Show free columns"
                title="Show Free"
                className="px-1 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
                + Free
            </button>
        </th>
    );

export const FreeClosedCell = ({ qty, onOpen }) => (
    <td className="pa-txt pt-3.5 pb-2 px-1 align-top text-center border-l border-slate-200">
        {Number(qty) > 0 ? (
            <button
                type="button"
                onClick={onOpen}
                className="px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
            >
                {qty}
            </button>
        ) : (
            <span className="text-slate-300">—</span>
        )}
    </td>
);

export const MainTableSection = ({ c }) => {
    const {
        purchaseItems,
        roundTo2,
        isReceiveMode,
        isReceivedEdit,
        handleItemChange,
        handleToggleDiscountType,
        handleRemoveItem,
    } = c;

    const [freeOpen, setFreeOpen] = useFreeOpen(purchaseItems);

    if (purchaseItems.length === 0) {
        return <EmptyBox text="No products added yet. Please select a company and product above." />;
    }

    return (
        <div className="pa-cards pa-main relative rounded-2xl border border-slate-200 overflow-x-auto">
            <table className={`w-full table-fixed text-left border-collapse ${freeOpen ? 'min-w-[1120px]' : 'min-w-[920px]'}`}>
                <colgroup>
                    {(freeOpen ? [12, 9, 9, 9, 11, 8, 11, 8, 11, 8, 4] : [14, 11, 10, 10, 13, 10, 6, 12, 10, 4]).map((w, i) => (
                        <col key={i} style={{ width: `${w}%` }} />
                    ))}
                </colgroup>

                <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-2">Product Name</th>
                        <th className="py-3 px-2">Company</th>
                        <th className="py-3 px-2">Buy Price</th>
                        <th className="py-3 px-2">Sell Price</th>
                        <th className="py-3 px-2 text-brand-700">Unit Qty</th>
                        <th className="py-3 px-2 text-brand-700">PCS Qty</th>
                        <FreeHead open={freeOpen} setOpen={setFreeOpen} />
                        <th className="py-3 px-2">Discount</th>
                        <th className="py-3 px-2">Item Total</th>
                        <th className="py-3 px-1 text-center"><span className="sr-only">Action</span></th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 text-sm">
                    {purchaseItems.map((item) => {
                        // Row Subtotal
                        const rowGrossTotal = (Number(item.buyPrice) || 0) * (Number(item.totalQty) || 0);

                        const rowEffectiveDiscount =
                            item.discountType === 'percent'
                                ? roundTo2((rowGrossTotal * (Number(item.discount) || 0)) / 100)
                                : roundTo2(Number(item.discount) || 0);

                        const rowDiscountPercent =
                            item.discountType === 'amount'
                                ? (rowGrossTotal > 0 ? roundTo2(((Number(item.discount) || 0) / rowGrossTotal) * 100) : 0)
                                : 0;

                        const rowSubtotal = roundTo2(rowGrossTotal - rowEffectiveDiscount);
                        const currentUnitLabel = item.unit || 'Pcs';
                        const hintValue = item.discountType === 'percent' ? rowEffectiveDiscount : rowDiscountPercent;

                        return (
                            <tr key={item.uniqueId} id={`pur-item-${item.uniqueId}`} className="hover:bg-slate-50/70 transition-colors">
                                {/* Product Name */}
                                <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>

                                {/* Company */}
                                <td className={`${CELL_TXT} text-slate-600 break-words`}>{item.company}{item.companyContact ? <span className="block text-[10px] text-slate-400">{item.companyContact}</span> : null}</td>

                                {/* Buy Price */}
                                <td className={CELL}>
                                    <MoneyInput value={item.buyPrice} onChange={(v) => handleItemChange(item.uniqueId, 'buyPrice', v)} />
                                </td>

                                {/* Sell Price */}
                                <td className={CELL}>
                                    <MoneyInput value={item.sellPrice} onChange={(v) => handleItemChange(item.uniqueId, 'sellPrice', v)} />
                                </td>

                                {/* Main: Unit + PCS */}
                                <td colSpan={2} className="py-1.5 px-1 align-top">
                                    <div className="p-1">
                                        <div className="grid grid-cols-[11fr_8fr] gap-1.5 items-start">
                                            <div className="space-y-1">
                                                <QtyBox
                                                    value={item.unitQty}
                                                    unit={currentUnitLabel}
                                                    title="Unit"
                                                    onChange={(v) => handleItemChange(item.uniqueId, 'unitQty', v)}
                                                />
                                                {item.parentMode && (
                                                    <QtyBox
                                                        sub
                                                        value={item.subQty ?? ''}
                                                        unit={item.subUnit}
                                                        title="Sub Unit"
                                                        onChange={(v) => handleItemChange(item.uniqueId, 'subQty', v)}
                                                    />
                                                )}
                                            </div>
                                            <QtyBox
                                                value={item.pcsQty}
                                                unit="Pcs"
                                                title="Pcs"
                                                onChange={(v) => handleItemChange(item.uniqueId, 'pcsQty', v)}
                                            />
                                        </div>
                                        <p className={`mt-1 text-[11px] font-semibold ${Number(item.totalQty) > 0 ? 'text-brand-700' : 'text-slate-400'}`}>
                                            Total: {item.totalQty}
                                            {(isReceiveMode || isReceivedEdit) && item.orderQty > 0 ? ` (Order: ${item.orderQty})` : ''}
                                        </p>
                                    </div>
                                </td>

                                {/* Free: Unit + PCS */}
                                {!freeOpen ? (
                                    <FreeClosedCell qty={item.freeQty} onOpen={() => setFreeOpen(true)} />
                                ) : (
                                <td colSpan={2} className="py-1.5 px-1 align-top border-l border-slate-200">
                                    <div className="p-1">
                                        <div className="grid grid-cols-[11fr_8fr] gap-1.5 items-start">
                                            <div className="space-y-1">
                                                <QtyBox
                                                    tone="green"
                                                    value={item.freeUnitQty}
                                                    unit={currentUnitLabel}
                                                    title="Unit"
                                                    onChange={(v) => handleItemChange(item.uniqueId, 'freeUnitQty', v)}
                                                />
                                                {item.parentMode && (
                                                    <QtyBox
                                                        tone="green"
                                                        sub
                                                        value={item.freeSubQty ?? ''}
                                                        unit={item.subUnit}
                                                        title="Sub Unit"
                                                        onChange={(v) => handleItemChange(item.uniqueId, 'freeSubQty', v)}
                                                    />
                                                )}
                                            </div>
                                            <QtyBox
                                                tone="green"
                                                value={item.freePcsQty}
                                                unit="Pcs"
                                                title="Pcs"
                                                onChange={(v) => handleItemChange(item.uniqueId, 'freePcsQty', v)}
                                            />
                                        </div>
                                        <p className={`mt-1 text-[11px] font-semibold ${Number(item.freeQty) > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                                            Total: {item.freeQty}
                                        </p>
                                    </div>
                                </td>
                                )}

                                {/* Discount */}
                                <td className={CELL}>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleDiscountType(item.uniqueId)}
                                            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[13px] font-bold cursor-pointer"
                                            title="Click to toggle Amount / Percentage"
                                            aria-label="Toggle discount type"
                                        >
                                            {item.discountType === 'percent' ? '%' : '৳'}
                                        </button>
                                        <MoneyInput
                                            value={item.discount === 0 ? '' : item.discount}
                                            onChange={(v) => handleItemChange(item.uniqueId, 'discount', v)}
                                        />
                                    </div>
                                    <p className={`mt-1.5 text-[11px] font-semibold ${hintValue ? 'text-amber-700' : 'text-slate-400'}`}>
                                        {item.discountType === 'percent'
                                            ? `৳${rowEffectiveDiscount.toFixed(2)}`
                                            : `${rowDiscountPercent.toFixed(2)}%`}
                                    </p>
                                </td>

                                {/* Row Subtotal */}
                                <td className={`${CELL_TXT} font-bold text-emerald-700 tabular-nums`}>{rowSubtotal.toFixed(2)}</td>

                                {/* Action */}
                                <td className={`${CELL} px-0.5 text-center`}>
                                    <DeleteBtn onClick={() => handleRemoveItem(item.uniqueId)} />
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

// =====================================================
// SUMMARY SECTION
// =====================================================
const BOX = 'h-8 rounded-[6px] border text-[13px]';
const GROUP = `${BOX} flex overflow-hidden border-slate-300 bg-white focus-within:border-brand-500`;
const GROUP_RO = `${BOX} flex overflow-hidden border-slate-200 bg-slate-50`;
const IN = 'flex-1 min-w-0 h-full px-2 bg-transparent outline-none';
const SIDE_RO = 'w-20 shrink-0 h-full px-2 border-l border-slate-200 bg-slate-50 text-slate-500 outline-none cursor-default';
const RO = `${BOX} w-full px-2 border-slate-200 bg-slate-50 text-slate-700 outline-none cursor-default`;

const SumRow = ({ label, tone = 'text-slate-600', bold = false, children }) => (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)] gap-2 items-center">
        <span className={`text-right text-[11px] sm:text-[13px] ${bold ? 'font-bold' : 'font-medium'} ${tone}`}>{label}</span>
        <div className="min-w-0">{children}</div>
    </div>
);

// Previous Pay / Get abar dekhate chaile true kore din
const SHOW_PREV_BALANCE = false;

export const SummarySection = ({ c }) => {
    const {
        subTotal,
        productWiseDiscount,
        productWiseDiscountPercent,
        overallDiscountAmount,
        setOverallDiscountAmount,
        overallDiscountType,
        setOverallDiscountType,
        overallDiscountValue,
        overallDiscountPercent,
        adjustmentText,
        setAdjustmentText,
        adjustmentAmount,
        setAdjustmentAmount,
        adjustmentType,
        setAdjustmentType,
        addReturnToAdjustment,
        returnTotalValue,
        addDamageToAdjustment,
        damageTotalValue,
        prevBalance,
        usePrevBalance,
        setUsePrevBalance,
        purchaseFormData,
        payableAmount,
    } = c;

    return (
        <div className="mt-3 flex justify-end">
            <div className="w-full sm:max-w-[480px] space-y-1.5">
                <SumRow label="Subtotal">
                    <input type="text" readOnly value={subTotal.toFixed(2)} className={RO} />
                </SumRow>

                <SumRow label="Product Wise Discount">
                    <div className={GROUP_RO}>
                        <input type="text" readOnly value={productWiseDiscount.toFixed(2)} className={`${IN} cursor-default`} />
                        <input
                            type="text"
                            readOnly
                            value={productWiseDiscountPercent ? `${productWiseDiscountPercent.toFixed(2)}%` : ''}
                            placeholder="0%"
                            title="Grand Total এর তুলনায় Discount percentage"
                            className={SIDE_RO}
                        />
                    </div>
                </SumRow>

                <SumRow label="Overall Discount">
                    <div className={GROUP}>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            placeholder="0"
                            value={overallDiscountAmount === 0 ? '' : overallDiscountAmount}
                            onChange={(e) => {
                                const value = e.target.value;
                                if (/^\d*\.?\d{0,2}$/.test(value)) {
                                    setOverallDiscountAmount(value === '' ? '' : Number(value));
                                }
                            }}
                            className={`${IN} ${NO_SPIN}`}
                        />
                        <input
                            type="text"
                            readOnly
                            value={
                                overallDiscountType === 'percent'
                                    ? (overallDiscountValue ? overallDiscountValue.toFixed(2) : '')
                                    : (overallDiscountPercent ? `${overallDiscountPercent.toFixed(2)}%` : '')
                            }
                            placeholder={overallDiscountType === 'percent' ? '৳0.00' : '0%'}
                            className={SIDE_RO}
                        />
                        <button
                            type="button"
                            onClick={() => setOverallDiscountType((prev) => (prev === 'amount' ? 'percent' : 'amount'))}
                            className="w-9 shrink-0 h-full !rounded-none bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer"
                            title="Click to toggle Amount / Percentage"
                            aria-label="Toggle discount type"
                        >
                            {overallDiscountType === 'percent' ? '%' : '৳'}
                        </button>
                    </div>
                </SumRow>

                <SumRow label="Adjustment">
                    <div className={GROUP}>
                        <input
                            type="text"
                            placeholder="Text"
                            value={adjustmentText}
                            onChange={(e) => setAdjustmentText(e.target.value)}
                            className={IN}
                        />
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            placeholder="0"
                            value={adjustmentAmount === 0 ? '' : adjustmentAmount}
                            onChange={(e) => {
                                const value = e.target.value;
                                if (/^\d*\.?\d{0,2}$/.test(value)) {
                                    setAdjustmentAmount(value === '' ? '' : Number(value));
                                }
                            }}
                            className={`w-20 shrink-0 h-full px-2 border-l border-slate-200 bg-transparent outline-none ${NO_SPIN}`}
                        />
                        <select
                            value={adjustmentType}
                            onChange={(e) => setAdjustmentType(e.target.value)}
                            className="w-12 shrink-0 h-full !rounded-none px-1 border-l border-slate-200 bg-white font-semibold outline-none cursor-pointer"
                        >
                            <option value="+">+</option>
                            <option value="-">-</option>
                        </select>
                    </div>
                </SumRow>

                {addReturnToAdjustment && returnTotalValue > 0 && (
                    <SumRow label="Return Amount" tone="text-violet-600">
                        <input type="text" readOnly value={`- ৳${returnTotalValue.toFixed(2)}`} className={`${RO} !text-violet-700 font-semibold`} />
                    </SumRow>
                )}

                {addDamageToAdjustment && damageTotalValue > 0 && (
                    <SumRow label="Damage Amount" tone="text-red-600">
                        <input type="text" readOnly value={`- ৳${damageTotalValue.toFixed(2)}`} className={`${RO} !text-red-700 font-semibold`} />
                    </SumRow>
                )}

                {SHOW_PREV_BALANCE && <SumRow
                    label={
                        prevBalance.type === 'Due'
                            ? 'Previous Pay'
                            : prevBalance.type === 'Get'
                                ? 'Previous Get'
                                : 'Previous Pay / Get'
                    }
                    tone={prevBalance.type === 'Due' ? 'text-rose-600' : prevBalance.type === 'Get' ? 'text-sky-600' : 'text-slate-500'}
                >
                    {prevBalance.amount > 0 ? (
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={usePrevBalance}
                                onChange={(e) => setUsePrevBalance(e.target.checked)}
                                className={`w-4 h-4 shrink-0 cursor-pointer ${prevBalance.type === 'Due' ? 'accent-rose-600' : 'accent-sky-600'}`}
                            />
                            <input
                                type="text"
                                readOnly
                                value={`${prevBalance.type === 'Due' ? '+' : '-'} ৳${prevBalance.amount.toFixed(2)}`}
                                className={`${RO} flex-1 min-w-0 font-semibold ${prevBalance.type === 'Due' ? '!text-rose-700' : '!text-sky-700'}`}
                            />
                        </div>
                    ) : (
                        <input
                            type="text"
                            readOnly
                            value={purchaseFormData.company ? 'No Previous Pay or Get' : 'Select a company first'}
                            className={`${RO} !text-slate-500`}
                        />
                    )}
                </SumRow>}

                <div className="pt-1.5 border-t border-slate-200">
                    <SumRow
                        bold
                        label={payableAmount < 0 ? 'Receivable Amount' : 'Payable Amount'}
                        tone={payableAmount < 0 ? 'text-sky-700' : 'text-slate-900'}
                    >
                        <div className={`${BOX} flex items-center px-2 border-slate-300 bg-white !text-sm font-bold text-emerald-700 tabular-nums`}>
                            ৳ {Math.abs(payableAmount).toFixed(2)}
                        </div>
                    </SumRow>
                </div>
            </div>
        </div>
    );
};

// =====================================================

// =====================================================
// OTHERS FREE PRODUCT
// =====================================================
export const FreeProductSection = ({ c }) => {
    const {
        freeProductOpen,
        setFreeProductOpen,
        freeProductItems,
        freeSearch,
        setFreeSearch,
        handleClearFreeCategory,
        handleSelectFreeCategory,
        filteredFreeCategories,
        filteredFreeProducts,
        handleAddFreeProduct,
        handleFreeItemChange,
        handleRemoveFreeItem,
        getFreePcsTotal,
        getFreeRowTotal,
    } = c;

    return (
        <div className="mt-4">
            <button
                type="button"
                onClick={() => setFreeProductOpen((prev) => !prev)}
                className="w-full sm:w-auto justify-between sm:justify-start flex items-center gap-2 h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs sm:text-[13px] font-semibold text-white transition cursor-pointer"
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                Others Free Product
                {freeProductItems.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-xs font-bold">{freeProductItems.length}</span>
                )}
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                    className={`w-4 h-4 transition-transform duration-200 ${freeProductOpen ? 'rotate-180' : ''}`}
                >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
            </button>

            {freeProductOpen && (
                <div className="mt-2 bg-emerald-50/50 border border-emerald-100 rounded-xl p-2.5 sm:p-3 max-sm:[&_input:not([type=checkbox])]:!text-xs max-sm:[&_input:not([type=checkbox])]:!py-2 max-sm:[&_label]:!text-xs max-sm:[&_span.block]:!text-xs">
                    <h3 className="text-[13px] sm:text-sm font-bold text-emerald-800 mb-2">Others Free Product</h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <SearchSelect
                            label="Filter by Category"
                            placeholder="Search category..."
                            searchValue={freeSearch.category}
                            onSearchChange={(text) => setFreeSearch((prev) => ({ ...prev, category: text }))}
                            onClear={handleClearFreeCategory}
                            onSelect={handleSelectFreeCategory}
                            items={filteredFreeCategories}
                            getKey={(cat) => cat._id}
                            emptyText="No active category found"
                            renderItem={(cat) => <p className="text-sm font-semibold text-slate-800">{cat.name}</p>}
                        />

                        <SearchSelect
                            label="Select Free Product"
                            placeholder="Search product..."
                            searchValue={freeSearch.product}
                            onSearchChange={(text) => setFreeSearch((prev) => ({ ...prev, product: text }))}
                            onClear={() => setFreeSearch((prev) => ({ ...prev, product: '' }))}
                            onSelect={handleAddFreeProduct}
                            items={filteredFreeProducts}
                            getKey={(prod) => prod._id}
                            emptyText="No matching product found"
                            renderItem={(prod) => (
                                <div className="flex justify-between items-center gap-3">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-slate-800">{prod.productName}</p>
                                        <p className="text-xs text-slate-500 mt-0.5 break-words">
                                            Company: {prod.company}{prod.companyContact ? ` (${prod.companyContact})` : ''}
                                            {prod.category ? ` | Category: ${prod.category}` : ''}
                                        </p>
                                    </div>
                                    {prod.sku && (
                                        <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg font-medium border border-emerald-100 shrink-0">
                                            SKU: {prod.sku}
                                        </span>
                                    )}
                                </div>
                            )}
                        />
                    </div>

                    {freeProductItems.length > 0 && (
                        <div className="pa-cards pa-free relative mt-3 overflow-x-auto rounded-xl border border-emerald-200 bg-white">
                            <table className="w-full min-w-[860px] table-fixed text-left border-collapse">
                                <colgroup>
                                    {[17, 13, 16, 11, 10, 14, 15, 4].map((w, i) => (
                                        <col key={i} style={{ width: `${w}%` }} />
                                    ))}
                                </colgroup>
                                <thead>
                                    <tr className="bg-emerald-100/70 border-b border-emerald-200 text-xs font-semibold text-emerald-800">
                                        <th className="py-3 px-2">Product Name</th>
                                        <th className="py-3 px-2">Company</th>
                                        <th className="py-3 px-2">Unit Qty</th>
                                        <th className="py-3 px-2">PCS Qty</th>
                                        <th className="py-3 px-2">Total Qty</th>
                                        <th className="py-3 px-2">Sell Price (PCS)</th>
                                        <th className="py-3 px-2">Item Total</th>
                                        <th className="py-3 px-1 text-center"><span className="sr-only">Action</span></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-emerald-100 text-sm">
                                    {freeProductItems.map((item) => (
                                        <tr key={item.uniqueId} id={`pur-free-${item.uniqueId}`} className="hover:bg-emerald-50/50 transition-colors">
                                            <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                            <td className={`${CELL_TXT} text-slate-600 text-xs break-words`}>{item.company}{item.companyContact ? <span className="block text-[10px] text-slate-400">{item.companyContact}</span> : null}</td>

                                            {/* Unit + PCS */}
                                            <td colSpan={2} className="py-1.5 px-1 align-top w-72">
                                                <div className="grid grid-cols-[11fr_8fr] gap-1.5 items-start p-1">
                                                    <div className="space-y-1">
                                                        <QtyBox
                                                            tone="green"
                                                            value={item.unitQty}
                                                            unit={item.unit || 'Pcs'}
                                                            title="Unit"
                                                            onChange={(v) => handleFreeItemChange(item.uniqueId, 'unitQty', v)}
                                                        />
                                                        {item.parentMode && (
                                                            <QtyBox
                                                                tone="green"
                                                                sub
                                                                value={item.subQty ?? ''}
                                                                unit={item.subUnit}
                                                                title="Sub Unit"
                                                                onChange={(v) => handleFreeItemChange(item.uniqueId, 'subQty', v)}
                                                            />
                                                        )}
                                                    </div>
                                                    <QtyBox
                                                        tone="green"
                                                        value={item.pcsQty}
                                                        unit="Pcs"
                                                        title="Pcs"
                                                        onChange={(v) => handleFreeItemChange(item.uniqueId, 'pcsQty', v)}
                                                    />
                                                </div>
                                            </td>

                                            {/* Total Qty */}
                                            <td className={CELL}>
                                                <div className="px-2 py-1.5 rounded-lg bg-slate-100 text-[13px] text-slate-600 tabular-nums">
                                                    {item.totalQty ?? 0}
                                                </div>
                                            </td>

                                            {/* Sell Price */}
                                            <td className={`${CELL} w-36`}>
                                                <MoneyInput
                                                    disabled={!(Number(item.totalQty) > 0)}
                                                    value={item.sellPricePcs}
                                                    onChange={(v) => handleFreeItemChange(item.uniqueId, 'sellPricePcs', v)}
                                                />
                                                <p className={`mt-1.5 text-[11px] font-semibold ${getFreePcsTotal(item) > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                                                    ৳{getFreePcsTotal(item).toFixed(2)}
                                                </p>
                                            </td>

                                            <td className={`${CELL_TXT} font-bold text-emerald-700 whitespace-nowrap tabular-nums`}>
                                                {getFreeRowTotal(item).toFixed(2)}
                                            </td>

                                            <td className={`${CELL} px-0.5 text-center`}>
                                                <DeleteBtn onClick={() => handleRemoveFreeItem(item.uniqueId)} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};