import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { FaTimes, FaChevronDown } from 'react-icons/fa';

// =====================================================
// Shared helpers / UI (OrderForm, OrderAddTwo ew eikhan theke nibe)
// =====================================================
export const inputCls =
    'w-full px-3 py-1.5 text-xs sm:text-[13px] rounded-lg border border-slate-300 bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';
export const labelCls = 'block text-slate-600 text-xs font-medium mb-1';

// number input er up/down arrow lukano
export const NO_SPIN =
    '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

export const matchesSearch = (text, fields) => {
    const q = (text || '').toString().trim().toLowerCase();
    if (!q) return true;
    return fields.some((f) => (f || '').toString().toLowerCase().includes(q));
};

const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

// "06 Sep 2026" -> "2026-09-06"
export const labelToISO = (s) => {
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = String(s).match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/);
    if (!m || MONTHS[m[2]] === undefined) return '';
    return `${m[3]}-${String(MONTHS[m[2]] + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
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

// Search + Select dropdown (component er baire rakha, jate type korar somoy focus na hariye jay)
export const SearchSelect = ({
    id,
    label,
    required = false,
    hint = '',
    placeholder,
    searchValue,
    onSearchChange,
    onClear,
    onSelect,
    items,
    getKey,
    renderItem,
    emptyText = 'No data found',
    disabled = false,
    checkbox = null,
    action = null,
    hidden = false,
}) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    return (
        <div id={id} className={`relative min-w-0 ${hidden ? 'hidden' : ''}`} ref={ref}>
            <div className="flex items-center justify-between gap-2 mb-1 min-h-[18px]">
                <span className="text-slate-600 text-xs font-medium">
                    {label} {required && <span className="text-rose-500">*</span>}
                    {hint && <span className="ml-1 text-[11px] text-amber-500 font-normal">{hint}</span>}
                </span>
                {checkbox && (
                    <label
                        className={`flex items-center gap-1.5 text-[11px] font-semibold select-none whitespace-nowrap ${checkbox.disabled ? 'text-slate-300 cursor-not-allowed' : 'text-brand-700 cursor-pointer'}`}
                    >
                        <input
                            type="checkbox"
                            checked={checkbox.checked}
                            disabled={checkbox.disabled}
                            onChange={(e) => checkbox.onChange(e.target.checked)}
                            className="w-4 h-4 accent-brand-600 cursor-pointer disabled:cursor-not-allowed"
                        />
                        {checkbox.label}
                    </label>
                )}
                {!checkbox && action}
            </div>

            <div className="relative">
                <input
                    type="text"
                    value={searchValue}
                    placeholder={placeholder}
                    autoComplete="off"
                    disabled={disabled}
                    onFocus={() => setOpen(true)}
                    onChange={(e) => {
                        onSearchChange(e.target.value);
                        setOpen(true);
                    }}
                    className={`${inputCls} pr-14`}
                />
                <FaChevronDown
                    size={11}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none transition-transform ${open ? 'rotate-180' : ''}`}
                />
                {searchValue && !disabled && (
                    <button
                        type="button"
                        aria-label="Clear"
                        onMouseDown={(e) => {
                            e.preventDefault();
                            onClear();
                            setOpen(false);
                        }}
                        className="absolute right-7 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                        <FaTimes size={11} />
                    </button>
                )}
            </div>

            {open && !disabled && (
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

// Chotto screen e table scroll hobe, tai font / padding chotto kora
export const OrderAddStyle = () => (
    <style>{`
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
@media (min-width:1024px){
  .pa-main th{font-size:11px!important;padding-left:4px!important;padding-right:4px!important}
  .pa-main td{padding-left:4px!important;padding-right:4px!important;overflow-wrap:anywhere}
  .pa-main td input{padding-left:3px!important;padding-right:3px!important;font-size:12px!important}
  .pa-main td input + span{padding-left:4px!important;padding-right:4px!important;font-size:10px!important}
  .pa-main td button.pa-dtype{width:24px!important}
}
`}</style>
);

// -----------------------------------------------------
// Chotto reusable input gulo
// -----------------------------------------------------
export const CELL = 'py-2 px-2 align-top';
export const CELL_TXT = 'pa-txt pt-3.5 pb-2 px-2 align-top';

const MONEY =
    'w-full min-w-0 px-2 py-1.5 text-[13px] rounded-lg border border-slate-300 bg-white outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';

export const MoneyInput = ({ value, onChange, disabled, title }) => (
    <input
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        placeholder="0"
        title={title}
        disabled={disabled}
        value={value ?? ''}
        onChange={(e) => {
            const v = e.target.value;
            if (/^\d*\.?\d{0,2}$/.test(v)) onChange(v);
        }}
        className={`${MONEY} ${NO_SPIN}`}
    />
);

// Tone gulo full class name hishebe lekha, jate Tailwind chinte pare
const QTY_TONES = {
    brand: {
        box: 'border-slate-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100',
        chip: 'bg-brand-50 text-brand-700 border-brand-100',
    },
    green: {
        box: 'border-emerald-200 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100',
        chip: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    violet: {
        box: 'border-violet-200 focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-100',
        chip: 'bg-violet-50 text-violet-700 border-violet-100',
    },
    red: {
        box: 'border-red-200 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-100',
        chip: 'bg-red-50 text-red-700 border-red-100',
    },
};

// Qty input + unit chip (ekta box e)
export const QtyBox = ({ value, onChange, unit, title, tone = 'brand', sub = false }) => {
    const p = QTY_TONES[tone] || QTY_TONES.brand;
    const chip = sub ? 'bg-slate-100 text-slate-600 border-slate-200' : p.chip;
    return (
        <div className={`flex items-stretch rounded-lg border bg-white overflow-hidden ${p.box}`}>
            <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="0"
                value={value ?? ''}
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

export const DeleteBtn = ({ onClick }) => (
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

// Sell price header er jonno unit er nam (shob product er unit ek hole sheta, na hole "Unit")
export const unitLabelOf = (items) => {
    const u = [...new Set(items.map((i) => i.unit || 'Pcs'))];
    return u.length === 1 ? u[0] : 'Unit';
};

// Sell Price (Unit) + Sell Price (PCS) cell gulo (Main / Damage / Return ek-i design)
export const SellUnitCell = ({ item, c, onChange }) => {
    const { getUnitTotal, getSubTotal } = c;
    return (
        <td className={CELL}>
            <MoneyInput
                title="প্রতি Unit এর দাম (edit করা যাবে)"
                disabled={!(Number(item.unitQty) > 0)}
                value={item.sellPriceUnit}
                onChange={(v) => onChange(item.uniqueId, 'sellPriceUnit', v)}
            />
            <p className={`mt-1.5 text-[11px] font-semibold ${getUnitTotal(item) > 0 ? 'text-brand-700' : 'text-slate-400'}`}>
                ৳{getUnitTotal(item).toFixed(2)}
            </p>
            {item.parentMode && (
                <div className="mt-2">
                    <MoneyInput
                        title="প্রতি Sub Unit এর দাম (edit করা যাবে)"
                        disabled={!(Number(item.subQty) > 0)}
                        value={item.sellPriceSub}
                        onChange={(v) => onChange(item.uniqueId, 'sellPriceSub', v)}
                    />
                    <p className={`mt-1.5 text-[11px] font-semibold ${getSubTotal(item) > 0 ? 'text-fuchsia-700' : 'text-slate-400'}`}>
                        {item.subUnit}: ৳{getSubTotal(item).toFixed(2)}
                    </p>
                </div>
            )}
        </td>
    );
};

export const SellPcsCell = ({ item, c, onChange }) => {
    const { getPcsTotal } = c;
    return (
        <td className={CELL}>
            <MoneyInput
                disabled={!(Number(item.pcsQty) > 0)}
                value={item.sellPricePcs}
                onChange={(v) => onChange(item.uniqueId, 'sellPricePcs', v)}
            />
            <p className={`mt-1.5 text-[11px] font-semibold ${getPcsTotal(item) > 0 ? 'text-brand-700' : 'text-slate-400'}`}>
                ৳{getPcsTotal(item).toFixed(2)}
            </p>
        </td>
    );
};

// =====================================================
// MAIN ORDER TABLE
// =====================================================
// ---------- Free column collapse ----------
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
                        className="w-5 h-5 shrink-0 inline-flex items-center justify-center rounded-full bg-emerald-600 text-white text-xs font-bold cursor-pointer"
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

const useLastPrices = (items) => {
    const location = useLocation();
    const excludeId = location.state?.order?._id || '';
    const [prices, setPrices] = useState({});
    const ids = [...new Set(items.map((i) => i._id).filter(Boolean))].sort().join(',');

    useEffect(() => {
        if (!ids) return;
        fetch(`http://localhost:5000/sales/last-prices?productIds=${ids}&excludeId=${excludeId}`)
            .then((res) => (res.ok ? res.json() : {}))
            .then((data) => setPrices(data || {}))
            .catch(() => { });
    }, [ids, excludeId]);

    return prices;
};

const LastPrice = ({ data }) => {
    if (!data) return null;
    const lines = [
        (data.parentMode || data.pcsPerUnit > 1) && [data.sellPriceUnit, data.unit],
        data.parentMode && [data.sellPriceSub, data.subUnit],
        [data.sellPricePcs, 'pcs'],
    ].filter((x) => x && x[0] > 0);

    return (
        <span className="flex flex-wrap gap-x-1.5 mt-1 text-[10px] leading-tight font-semibold text-indigo-600" title="Last order price">
            {lines.map(([price, label]) => (
                <span key={label} className="whitespace-nowrap">
                    {price.toLocaleString('en-US', { maximumFractionDigits: 2 })} ({String(label || 'unit').toLowerCase()})
                </span>
            ))}
        </span>
    );
};

export const MainTableSection = ({ c }) => {
    const {
        orderItems,
        roundTo2,
        isLimitMode,
        getOrderItem,
        getRowGross,
        handleItemChange,
        handleToggleDiscountType,
        handleRemoveItem,
        getStock,
    } = c;

    const lastPrices = useLastPrices(orderItems);
    const [freeOpen, setFreeOpen] = useFreeOpen(orderItems);

    if (orderItems.length === 0) {
        return <EmptyBox text="No products added yet. Please fill the order information above and select a product." />;
    }

    return (
        <div className="pa-cards pa-main relative rounded-xl border border-slate-200 overflow-x-auto">
            <table className={`w-full lg:min-w-0 table-fixed text-left border-collapse ${freeOpen ? 'min-w-[1120px]' : 'min-w-[960px]'}`}>
                <colgroup>
                    {(freeOpen ? [3, 12, 10, 10, 7.5, 10, 7.5, 8.5, 8, 11, 8.5, 4] : [3, 14, 11, 12, 9, 6, 10.5, 10, 12, 8.5, 4]).map((w, i) => (
                        <col key={i} style={{ width: `${w}%` }} />
                    ))}
                </colgroup>

                <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-2">SL</th>
                        <th className="py-3 px-2">Product</th>
                        <th className="py-3 px-2">Company</th>
                        <th className="py-3 px-2">Unit Qty</th>
                        <th className="py-3 px-2">PCS Qty</th>
                        <FreeHead open={freeOpen} setOpen={setFreeOpen} />
                        <th className="py-3 px-2">Sell ({unitLabelOf(orderItems)})</th>
                        <th className="py-3 px-2">Sell (PCS)</th>
                        <th className="py-3 px-2">Discount</th>
                        <th className="py-3 px-2">Item Total</th>
                        <th className="py-3 px-1 text-center"><span className="sr-only">Action</span></th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 text-sm">
                    {orderItems.map((item, index) => {
                        const rowGrossTotal = getRowGross(item);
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
                        const orderItem = isLimitMode ? getOrderItem(item.productName, item.company) : null;
                        const stock = getStock(item);

                        return (
                            <tr key={item.uniqueId} data-row={item.uniqueId} className="hover:bg-slate-50/70 transition-colors">
                                <td className={`${CELL_TXT} text-xs font-semibold text-slate-500`}>{index + 1}</td>
                                <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>
                                    {item.productName}
                                    <span
                                        className={`mt-1.5 flex w-fit max-w-full flex-wrap items-center gap-x-1 rounded-md border px-1.5 py-0.5 leading-tight ${stock === null
                                            ? 'border-slate-200 bg-slate-50 text-slate-400'
                                            : stock > 0
                                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                : 'border-rose-200 bg-rose-50 text-rose-600'}`}
                                    >
                                        <small className="text-[9px] md:text-[10px] font-normal">Stock:</small>
                                        <span className="text-[9px] font-semibold tabular-nums">
                                            {stock === null ? '...' : `${stock.toLocaleString('en-US', { maximumFractionDigits: 2 })} pcs`}
                                        </span>
                                    </span>
                                </td>
                                <td className={`${CELL_TXT} text-slate-600 text-xs break-words`}>
                                    {item.company}
                                    {item.companyContact ? <span className="block text-[10px] text-slate-400">{item.companyContact}</span> : null}
                                    <LastPrice data={lastPrices[item._id]} />
                                </td>

                                {/* Unit Qty */}
                                <td className={CELL}>
                                    <div className="space-y-1.5">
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
                                    <p className={`mt-1.5 text-[11px] font-semibold ${Number(item.totalQty) > 0 ? 'text-brand-700' : 'text-slate-400'}`}>
                                        Total: {item.totalQty}
                                        {orderItem ? ` (Order: ${orderItem.totalPcs})` : ''}
                                    </p>
                                </td>

                                {/* PCS Qty */}
                                <td className={CELL}>
                                    <QtyBox
                                        value={item.pcsQty}
                                        unit="Pcs"
                                        title="Pcs"
                                        onChange={(v) => handleItemChange(item.uniqueId, 'pcsQty', v)}
                                    />
                                </td>

                                {!freeOpen ? (
                                    <FreeClosedCell qty={item.freeQty} onOpen={() => setFreeOpen(true)} />
                                ) : (
                                    <>
                                        {/* Free Unit */}
                                        <td className={`${CELL} border-l border-slate-200`}>
                                            <div className="space-y-1.5">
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
                                            <p className={`mt-1.5 text-[11px] font-semibold ${Number(item.freeQty) > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                                                Total: {item.freeQty}
                                            </p>
                                        </td>

                                        {/* Free PCS */}
                                        <td className={CELL}>
                                            <QtyBox
                                                tone="green"
                                                value={item.freePcsQty}
                                                unit="Pcs"
                                                title="Pcs"
                                                onChange={(v) => handleItemChange(item.uniqueId, 'freePcsQty', v)}
                                            />
                                        </td>

                                    </>
                                )}

                                <SellUnitCell item={item} c={c} onChange={handleItemChange} />
                                <SellPcsCell item={item} c={c} onChange={handleItemChange} />

                                {/* Discount */}
                                <td className={CELL}>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleDiscountType(item.uniqueId)}
                                            className="pa-dtype shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[13px] font-bold cursor-pointer"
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

                                <td className={`${CELL_TXT} font-bold text-emerald-700 tabular-nums`}>{rowSubtotal.toFixed(2)}</td>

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

// Previous Get / Pay abar dekhate chaile true kore din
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
        addDamageToAdjustment,
        damageTotalValue,
        addReturnToAdjustment,
        returnTotalValue,
        prevBalance,
        usePrevBalance,
        setUsePrevBalance,
        orderFormData,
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
                                if (/^\d*\.?\d{0,2}$/.test(value)) setOverallDiscountAmount(value === '' ? '' : Number(value));
                            }}
                            className={`${IN} ${NO_SPIN}`}
                        />
                        {overallDiscountType === 'percent' ? (
                            <input
                                type="text"
                                readOnly
                                value={overallDiscountValue ? overallDiscountValue.toFixed(2) : ''}
                                placeholder="৳0.00"
                                title="Discount amount in Taka"
                                className={SIDE_RO}
                            />
                        ) : (
                            <input
                                type="text"
                                readOnly
                                value={overallDiscountPercent ? `${overallDiscountPercent.toFixed(2)}%` : ''}
                                placeholder="0%"
                                title="Discount percentage"
                                className={SIDE_RO}
                            />
                        )}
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
                                if (/^\d*\.?\d{0,2}$/.test(value)) setAdjustmentAmount(value === '' ? '' : Number(value));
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

                {addDamageToAdjustment && damageTotalValue > 0 && (
                    <SumRow label="Damage Products Amount" tone="text-red-600">
                        <input
                            type="text"
                            readOnly
                            value={`- ৳${damageTotalValue.toFixed(2)}`}
                            className={`${BOX} w-full px-2 border-red-200 bg-red-50 text-red-700 font-semibold outline-none cursor-default`}
                        />
                    </SumRow>
                )}

                {addReturnToAdjustment && returnTotalValue > 0 && (
                    <SumRow label="Return Products Amount" tone="text-violet-600">
                        <input
                            type="text"
                            readOnly
                            value={`- ৳${returnTotalValue.toFixed(2)}`}
                            className={`${BOX} w-full px-2 border-violet-200 bg-violet-50 text-violet-700 font-semibold outline-none cursor-default`}
                        />
                    </SumRow>
                )}

                {/* Previous Get / Pay (Customer Account theke) */}
                {SHOW_PREV_BALANCE && <SumRow
                    label={
                        prevBalance.type === 'Due'
                            ? 'Previous Get'
                            : prevBalance.type === 'Get'
                                ? 'Previous Pay'
                                : 'Previous Get / Pay'
                    }
                    tone={prevBalance.type === 'Due' ? 'text-sky-600' : prevBalance.type === 'Get' ? 'text-rose-600' : 'text-slate-500'}
                >
                    {prevBalance.amount > 0 ? (
                        <div className="flex items-center gap-2.5">
                            <input
                                type="checkbox"
                                checked={usePrevBalance}
                                onChange={(e) => setUsePrevBalance(e.target.checked)}
                                className={`w-5 h-5 shrink-0 cursor-pointer ${prevBalance.type === 'Due' ? 'accent-sky-600' : 'accent-rose-600'}`}
                            />
                            <input
                                type="text"
                                readOnly
                                value={`${prevBalance.type === 'Due' ? '+' : '-'} ৳${prevBalance.amount.toFixed(2)}`}
                                className={`${BOX} flex-1 min-w-0 px-2 font-semibold outline-none cursor-default ${prevBalance.type === 'Due' ? 'border-sky-200 bg-sky-50 text-sky-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}
                            />
                        </div>
                    ) : (
                        <input
                            type="text"
                            readOnly
                            value={orderFormData.customer ? 'No Previous Get or Pay' : 'Select a customer first'}
                            className={`${RO} text-slate-500`}
                        />
                    )}
                </SumRow>}

                <div className="pt-1.5 border-t border-slate-200">
                    <SumRow
                        bold
                        label={payableAmount < 0 ? 'Payable Amount' : 'Receivable Amount'}
                        tone={payableAmount < 0 ? 'text-rose-700' : 'text-slate-900'}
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
// OTHERS FREE PRODUCT
// =====================================================
export const FreeProductSection = ({ c }) => {
    const {
        freeProductOpen,
        setFreeProductOpen,
        freeProductItems,
        freeSearch,
        setFreeSearch,
        handleClearFreeCompany,
        handleSelectFreeCompany,
        filteredFreeCompanies,
        handleClearFreeCategory,
        handleSelectFreeCategory,
        filteredFreeCategories,
        filteredFreeProducts,
        handleAddFreeProduct,
        handleFreeItemChange,
        handleRemoveFreeItem,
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
                <div className="mt-2 bg-emerald-50/50 border border-emerald-100 rounded-xl p-2.5 sm:p-3 max-sm:[&_input:not([type=checkbox])]:!text-xs max-sm:[&_input:not([type=checkbox])]:!py-2 max-sm:[&_label]:!text-xs">
                    <h3 className="text-[13px] sm:text-sm font-bold text-emerald-800 mb-2">Others Free Product</h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <SearchSelect
                            label="Filter by Company"
                            placeholder="Search company..."
                            searchValue={freeSearch.company}
                            onSearchChange={(text) => setFreeSearch((prev) => ({ ...prev, company: text }))}
                            onClear={handleClearFreeCompany}
                            onSelect={handleSelectFreeCompany}
                            items={filteredFreeCompanies}
                            getKey={(comp) => comp._id}
                            emptyText="No company found"
                            renderItem={(comp) => (
                                <>
                                    <p className="text-sm font-semibold text-slate-800">{comp.businessName}</p>
                                    {comp.contactNumber && <p className="text-xs text-slate-500 mt-0.5">{comp.contactNumber}</p>}
                                </>
                            )}
                        />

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
                        <div className="pa-cards relative mt-3 overflow-x-auto rounded-xl border border-emerald-200 bg-white">
                            <table className="w-full min-w-[760px] table-fixed text-left border-collapse">
                                <colgroup>
                                    {[24, 18, 24, 18, 12, 4].map((w, i) => (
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
                                        <th className="py-3 px-1 text-center"><span className="sr-only">Action</span></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-emerald-100 text-sm">
                                    {freeProductItems.map((item) => (
                                        <tr key={item.uniqueId} data-row={item.uniqueId} className="hover:bg-emerald-50/50 transition-colors">
                                            <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
                                            <td className={`${CELL_TXT} text-slate-600 text-xs break-words`}>{item.company}{item.companyContact ? <span className="block text-[10px] text-slate-400">{item.companyContact}</span> : null}</td>

                                            <td className={`${CELL} w-44`}>
                                                <div className="space-y-1.5">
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
                                            </td>

                                            <td className={`${CELL} w-32`}>
                                                <QtyBox
                                                    tone="green"
                                                    value={item.pcsQty}
                                                    unit="Pcs"
                                                    title="Pcs"
                                                    onChange={(v) => handleFreeItemChange(item.uniqueId, 'pcsQty', v)}
                                                />
                                            </td>

                                            <td className={CELL}>
                                                <div className="px-2 py-1.5 rounded-lg bg-slate-100 text-[13px] text-slate-600 tabular-nums">
                                                    {item.totalQty ?? 0}
                                                </div>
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