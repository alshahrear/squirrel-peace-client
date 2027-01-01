import React from 'react';
import { DateInput } from '../Product/ProductUi';
import {
    SearchSelect,
    MoneyInput,
    QtyBox,
    DeleteBtn,
    SellUnitCell,
    SellPcsCell,
    unitLabelOf,
    useFreeOpen,
    FreeHead,
    FreeClosedCell,
    CELL,
    CELL_TXT,
    NO_SPIN,
    inputCls,
    labelCls,
    labelToISO,
} from './OrderAddOne';

// Tone gulo full class name hishebe lekha, jate Tailwind chinte pare
const TONES = {
    violet: {
        qty: 'violet',
        qtyLabel: 'Return Qty',
        btn: 'bg-violet-600 hover:bg-violet-700',
        panel: 'bg-violet-50/50 border-violet-100',
        title: 'text-violet-800',
        sub: 'text-violet-700',
        on: 'bg-violet-500',
        pill: 'bg-violet-100 text-violet-700 border-violet-200',
        wrap: 'border-violet-200',
        head: 'bg-violet-100/70 border-violet-200 text-violet-800',
        divide: 'divide-violet-100',
        hover: 'hover:bg-violet-50/50',
        chip: 'bg-violet-50 text-violet-700 border-violet-100',
    },
    red: {
        qty: 'red',
        qtyLabel: 'Damage Qty',
        btn: 'bg-rose-600 hover:bg-rose-700',
        panel: 'bg-red-50/50 border-red-100',
        title: 'text-red-800',
        sub: 'text-red-700',
        on: 'bg-red-500',
        pill: 'bg-red-100 text-red-700 border-red-200',
        wrap: 'border-red-200',
        head: 'bg-red-100/70 border-red-200 text-red-800',
        divide: 'divide-red-100',
        hover: 'hover:bg-red-50/50',
        chip: 'bg-red-50 text-red-700 border-red-100',
    },
};

const Switch = ({ on, onClick, onCls }) => (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="h-8 flex items-center cursor-pointer">
        <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? onCls : 'bg-slate-300'}`}>
            <span className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition-transform ${on ? 'translate-x-6' : 'translate-x-1'}`} />
        </span>
    </button>
);

// =====================================================
// Damage ar Return dutor table ek-i design, tai ekta shared component
// =====================================================
// Cost (Unit / Sub) cell
const CostUnitCell = ({ item, c, onChange }) => (
    <td className={CELL}>
        <MoneyInput
            title="প্রতি Unit এর cost (edit করা যাবে)"
            disabled={!(Number(item.unitQty) > 0)}
            value={item.costPriceUnit}
            onChange={(v) => onChange(item.uniqueId, 'costPriceUnit', v)}
        />
        <p className={`mt-1.5 text-[11px] font-semibold ${c.getUnitCost(item) > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
            ৳{c.getUnitCost(item).toFixed(2)}
        </p>
        {item.parentMode && (
            <div className="mt-2">
                <MoneyInput
                    title="প্রতি Sub Unit এর cost (edit করা যাবে)"
                    disabled={!(Number(item.subQty) > 0)}
                    value={item.costPriceSub}
                    onChange={(v) => onChange(item.uniqueId, 'costPriceSub', v)}
                />
                <p className={`mt-1.5 text-[11px] font-semibold ${c.getSubCost(item) > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
                    {item.subUnit}: ৳{c.getSubCost(item).toFixed(2)}
                </p>
            </div>
        )}
    </td>
);

// Cost (PCS) cell
const CostPcsCell = ({ item, c, onChange }) => (
    <td className={CELL}>
        <MoneyInput
            disabled={!(Number(item.pcsQty) > 0)}
            value={item.costPricePcs}
            onChange={(v) => onChange(item.uniqueId, 'costPricePcs', v)}
        />
        <p className={`mt-1.5 text-[11px] font-semibold ${c.getPcsCost(item) > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
            ৳{c.getPcsCost(item).toFixed(2)}
        </p>
    </td>
);

// Mobile card (Return Qty | Free Qty পাশাপাশি, Cost | Sell পাশাপাশি)
const AdjustCard = ({ item, t, c, onChange, onRemove, freeOpen, setFreeOpen }) => {
    const set = (field) => (v) => onChange(item.uniqueId, field, v);
    const unit = item.unit || 'Pcs';
    const priceBox = (label, field, qtyField, hint, hintCls) => (
        <label className="block min-w-0">
            <span className="flex items-center justify-between gap-1 text-[10px] font-medium text-slate-500 mb-0.5">
                <span className="truncate">{label}</span>
                <span className={`font-bold shrink-0 ${hintCls}`}>{hint}</span>
            </span>
            <MoneyInput disabled={!(Number(item[qtyField]) > 0)} value={item[field]} onChange={set(field)} />
        </label>
    );

    return (
        <div data-row={item.uniqueId} className={`rounded-xl border bg-white p-2 max-sm:[&_input]:!text-xs max-sm:[&_input]:!py-1.5 ${t.wrap}`}>
            <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                    <p className="font-bold text-[13px] text-slate-800 truncate">{item.productName}</p>
                    <p className="text-[10px] text-slate-500 truncate">
                        {item.company}{item.companyContact ? ` (${item.companyContact})` : ''}
                    </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                    <div className="text-right">
                        <p className="text-[9px] text-slate-400 leading-none">Item Total</p>
                        <p className="text-sm font-bold text-emerald-700 tabular-nums">৳{c.getRowGross(item).toFixed(2)}</p>
                        <p className="text-[9px] font-semibold text-slate-500 whitespace-nowrap">
                            Cost ৳{c.getRowCost(item).toFixed(2)} - Sell ৳{c.getRowGross(item).toFixed(2)}
                        </p>
                    </div>
                    <DeleteBtn onClick={() => onRemove(item.uniqueId)} />
                </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
                {/* Return Qty */}
                <div className={`min-w-0 rounded-lg border p-1.5 space-y-1.5 ${t.panel}`}>
                    <div className="flex flex-wrap items-center justify-between gap-x-1">
                        <span className={`text-[11px] font-bold ${t.sub}`}>{t.qtyLabel}</span>
                        <span className={`text-[10px] font-bold ${Number(item.totalQty) > 0 ? t.sub : 'text-slate-400'}`}>
                            Total: {item.totalQty ?? 0}
                        </span>
                    </div>
                    <QtyBox tone={t.qty} value={item.unitQty} unit={unit} title="Unit" onChange={set('unitQty')} />
                    {item.parentMode && (
                        <QtyBox sub tone={t.qty} value={item.subQty ?? ''} unit={item.subUnit} title="Sub Unit" onChange={set('subQty')} />
                    )}
                    <QtyBox tone={t.qty} value={item.pcsQty} unit="Pcs" title="Pcs" onChange={set('pcsQty')} />
                </div>

                {/* Free Qty */}
{!freeOpen ? (
    <button
        type="button"
        onClick={() => setFreeOpen(true)}
        className="min-w-0 rounded-lg border border-dashed border-emerald-300 bg-emerald-50/50 text-xs font-bold text-emerald-700 cursor-pointer"
    >
        + Free
    </button>
) : (
                <div className="min-w-0 rounded-lg border border-emerald-100 bg-emerald-50/50 p-1.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-1">
                        <button type="button" onClick={() => setFreeOpen(false)} className="text-[11px] font-bold text-emerald-700 cursor-pointer">
    Free Qty −
</button>
                        <span className={`text-[10px] font-bold ${Number(item.freeQty) > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                            Total: {item.freeQty ?? 0}
                        </span>
                    </div>
                    <QtyBox tone="green" value={item.freeUnitQty} unit={unit} title="Unit" onChange={set('freeUnitQty')} />
                    {item.parentMode && (
                        <QtyBox sub tone="green" value={item.freeSubQty ?? ''} unit={item.subUnit} title="Sub Unit" onChange={set('freeSubQty')} />
                    )}
                    <QtyBox tone="green" value={item.freePcsQty} unit="Pcs" title="Pcs" onChange={set('freePcsQty')} />
                </div>

                )}

{/* Cost Price */}
                <div className="min-w-0 rounded-lg border border-amber-100 bg-amber-50/50 p-1.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-1">
                        <span className="text-[11px] font-bold text-amber-700">Cost Price</span>
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white border border-amber-200 text-amber-700">
                            ৳{c.getRowCost(item).toFixed(2)}
                        </span>
                    </div>
                    {priceBox(unit, 'costPriceUnit', 'unitQty', `৳${c.getUnitCost(item).toFixed(2)}`, 'text-amber-700')}
                    {item.parentMode && priceBox(item.subUnit || 'Sub', 'costPriceSub', 'subQty', `৳${c.getSubCost(item).toFixed(2)}`, 'text-amber-700')}
                    {priceBox('Pcs', 'costPricePcs', 'pcsQty', `৳${c.getPcsCost(item).toFixed(2)}`, 'text-amber-700')}
                </div>

                {/* Sell Price */}
                <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 p-1.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-1">
                        <span className="text-[11px] font-bold text-slate-700">Sell Price</span>
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white border border-slate-200 text-emerald-700">
                            ৳{c.getRowGross(item).toFixed(2)}
                        </span>
                    </div>
                    {priceBox(unit, 'sellPriceUnit', 'unitQty', `৳${c.getUnitTotal(item).toFixed(2)}`, 'text-brand-700')}
                    {item.parentMode && priceBox(item.subUnit || 'Sub', 'sellPriceSub', 'subQty', `৳${c.getSubTotal(item).toFixed(2)}`, 'text-fuchsia-700')}
                    {priceBox('Pcs', 'sellPricePcs', 'pcsQty', `৳${c.getPcsTotal(item).toFixed(2)}`, 'text-teal-700')}
                </div>
            </div>
        </div>
    );
};

const AdjustRow = ({ item, t, c, onChange, onRemove, showCost = false, freeOpen, setFreeOpen }) => {
    const set = (field) => (v) => onChange(item.uniqueId, field, v);
    const unit = item.unit || 'Pcs';

    return (
        <tr data-row={item.uniqueId} className={`${t.hover} transition-colors`}>
            <td className={`${CELL_TXT} font-semibold text-slate-800 break-words`}>{item.productName}</td>
            <td className={`${CELL_TXT} text-slate-600 text-xs break-words`}>{item.company}{item.companyContact ? <span className="block text-[10px] text-slate-400">{item.companyContact}</span> : null}</td>

            {/* Unit Qty */}
            <td className={CELL}>
                <div className="space-y-1.5">
                    <QtyBox tone={t.qty} value={item.unitQty} unit={unit} title="Unit" onChange={set('unitQty')} />
                    {item.parentMode && (
                        <QtyBox sub tone={t.qty} value={item.subQty ?? ''} unit={item.subUnit} title="Sub Unit" onChange={set('subQty')} />
                    )}
                </div>
                <p className={`mt-1.5 text-[11px] font-semibold ${Number(item.totalQty) > 0 ? t.sub : 'text-slate-400'}`}>
                    Total: {item.totalQty ?? 0}
                </p>
            </td>

            {/* PCS Qty */}
            <td className={CELL}>
                <QtyBox tone={t.qty} value={item.pcsQty} unit="Pcs" title="Pcs" onChange={set('pcsQty')} />
            </td>

            {!freeOpen ? (
    <FreeClosedCell qty={item.freeQty} onOpen={() => setFreeOpen(true)} />
) : (
<>
{/* Free Unit */}
            <td className={`${CELL} border-l border-slate-200`}>
                <div className="space-y-1.5">
                    <QtyBox tone="green" value={item.freeUnitQty} unit={unit} title="Unit" onChange={set('freeUnitQty')} />
                    {item.parentMode && (
                        <QtyBox sub tone="green" value={item.freeSubQty ?? ''} unit={item.subUnit} title="Sub Unit" onChange={set('freeSubQty')} />
                    )}
                </div>
                <p className={`mt-1.5 text-[11px] font-semibold ${Number(item.freeQty) > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                    Total: {item.freeQty ?? 0}
                </p>
            </td>

            {/* Free PCS */}
            <td className={CELL}>
                <QtyBox tone="green" value={item.freePcsQty} unit="Pcs" title="Pcs" onChange={set('freePcsQty')} />
            </td>

            </>
)}

{showCost && <CostUnitCell item={item} c={c} onChange={onChange} />}
            {showCost && <CostPcsCell item={item} c={c} onChange={onChange} />}
            <SellUnitCell item={item} c={c} onChange={onChange} />
            <SellPcsCell item={item} c={c} onChange={onChange} />

            <td className={`${CELL_TXT} font-bold text-emerald-700 whitespace-nowrap tabular-nums`}>
                {c.getRowGross(item).toFixed(2)}
                {showCost && (
                    <div className="text-[11px] font-semibold text-slate-500">
                        Cost {c.getRowCost(item).toFixed(2)} - Sell {c.getRowGross(item).toFixed(2)}
                    </div>
                )}
            </td>

            <td className={`${CELL} px-0.5 text-center`}>
                <DeleteBtn onClick={() => onRemove(item.uniqueId)} />
            </td>
        </tr>
    );
};

const AdjustBlock = ({
    c,
    t,
    id,
    title,
    iconPath,
    open,
    setOpen,
    enabled,
    disabledTip,
    items,
    toAdjust,
    setToAdjust,
    adjustLabel,
    totalValue,
    company,
    category,
    product,
    onItemChange,
    onItemRemove,
    showCost = false,
    costValue = 0,
}) => {
    const [freeOpen, setFreeOpen] = useFreeOpen(items);
    return (
    <div className="mt-4">
        <button
            type="button"
            disabled={!enabled}
            title={!enabled ? disabledTip : ''}
            aria-expanded={open && enabled}
            onClick={() => enabled && setOpen((prev) => !prev)}
            className={`w-full sm:w-auto justify-between sm:justify-start flex items-center gap-2 h-9 px-4 rounded-lg text-xs sm:text-[13px] font-semibold text-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${t.btn}`}
        >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d={iconPath} />
            </svg>
            {title}
            {items.length > 0 && <span className="px-2 py-0.5 rounded-full bg-white/20 text-xs font-bold">{items.length}</span>}
            <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className={`w-4 h-4 transition-transform duration-200 ${open && enabled ? 'rotate-180' : ''}`}
            >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
            </svg>
        </button>

        {!enabled && disabledTip && <p className="mt-1.5 text-[11px] text-slate-400">{disabledTip}</p>}

        {open && enabled && (
            <div
                id={id}
                className={`mt-2 scroll-mt-6 border rounded-xl p-2.5 sm:p-3 max-sm:[&_input:not([type=checkbox])]:!text-xs max-sm:[&_input:not([type=checkbox])]:!py-2 max-sm:[&_label]:!text-xs ${t.panel}`}
            >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2">
                    <h3 className={`text-[13px] sm:text-sm font-bold ${t.title}`}>{title}</h3>
                    {items.length > 0 && (
                        <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold tabular-nums ${t.pill}`}>
                            Total Value: ৳{totalValue.toFixed(2)}
                            {showCost && ` | Cost: ৳${(costValue || 0).toFixed(2)}`}
                        </span>
                    )}
                </div>

                <div className={`mb-2 flex items-center justify-between gap-3 rounded-lg border bg-white/70 px-2.5 ${t.wrap}`}>
                    <span className={`text-[11px] sm:text-sm font-semibold ${t.sub}`}>{adjustLabel}</span>
                    <Switch on={toAdjust} onCls={t.on} onClick={() => setToAdjust((prev) => !prev)} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <SearchSelect
                        label="Filter by Company"
                        placeholder="Search company..."
                        searchValue={company.search}
                        onSearchChange={company.setSearch}
                        onClear={company.onClear}
                        onSelect={company.onSelect}
                        items={company.items}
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
                        searchValue={category.search}
                        onSearchChange={category.setSearch}
                        onClear={category.onClear}
                        onSelect={category.onSelect}
                        items={category.items}
                        getKey={(cat) => cat._id}
                        emptyText="No active category found"
                        renderItem={(cat) => <p className="text-sm font-semibold text-slate-800">{cat.name}</p>}
                    />

                    <SearchSelect
                        label={product.label}
                        placeholder="Search product..."
                        searchValue={product.search}
                        onSearchChange={product.setSearch}
                        onClear={() => product.setSearch('')}
                        onSelect={product.onSelect}
                        items={product.items}
                        getKey={(prod) => prod._id}
                        emptyText="No matching product found"
                        renderItem={(prod) => (
                            <div className="flex justify-between items-center gap-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-800">{prod.productName}</p>
                                    <p className="text-xs text-slate-500 mt-0.5 break-words">
                                        Company: {prod.company}{prod.companyContact ? ` (${prod.companyContact})` : ''}
                                        {prod.category ? ` | Category: ${prod.category}` : ''}
                                        {product.stockHint ? product.stockHint(prod) : ''}
                                    </p>
                                </div>
                                {prod.sku && (
                                    <span className={`text-xs px-2.5 py-1 rounded-lg font-medium border shrink-0 ${t.chip}`}>
                                        SKU: {prod.sku}
                                    </span>
                                )}
                            </div>
                        )}
                    />
                </div>

                {items.length > 0 ? (
                    <>
                        {showCost && (
                            <div className="md:hidden mt-3 space-y-2">
                                {items.map((item) => (
                                    <AdjustCard key={item.uniqueId} item={item} t={t} c={c} onChange={onItemChange} onRemove={onItemRemove} freeOpen={freeOpen} setFreeOpen={setFreeOpen} />
                                ))}
                            </div>
                        )}
                        <div className={`pa-cards relative mt-3 overflow-x-auto rounded-xl border bg-white ${t.wrap} ${showCost ? 'hidden md:block' : ''}`}>
                            <table className={`w-full table-fixed text-left border-collapse ${showCost ? (freeOpen ? 'min-w-[1360px]' : 'min-w-[1180px]') : (freeOpen ? 'min-w-[1100px]' : 'min-w-[920px]')}`}>
                                <colgroup>
                                    {(showCost
    ? (freeOpen ? [11, 9, 10, 7, 10, 7, 9, 8, 9, 8, 9, 3] : [12, 10, 11, 8, 6, 10, 9, 10, 9, 12, 3])
    : (freeOpen ? [13, 11, 12, 9, 12, 9, 11, 9, 10, 4] : [16, 13, 14, 11, 7, 13, 11, 11, 4])
).map((w, i) => (
                                        <col key={i} style={{ width: `${w}%` }} />
                                    ))}
                                </colgroup>
                                <thead>
                                    <tr className={`border-b text-xs font-semibold ${t.head}`}>
                                        <th className="py-3 px-2">Product Name</th>
                                        <th className="py-3 px-2">Company</th>
                                        <th className="py-3 px-2">Unit Qty</th>
                                        <th className="py-3 px-2">PCS Qty</th>
                                        <FreeHead open={freeOpen} setOpen={setFreeOpen} />
                                        {showCost && <th className="py-3 px-2">Cost ({unitLabelOf(items)})</th>}
                                        {showCost && <th className="py-3 px-2">Cost (PCS)</th>}
                                        <th className="py-3 px-2">Sell ({unitLabelOf(items)})</th>
                                        <th className="py-3 px-2">Sell (PCS)</th>
                                        <th className="py-3 px-2">Item Total</th>
                                        <th className="py-3 px-1 text-center"><span className="sr-only">Action</span></th>
                                    </tr>
                                </thead>
                                <tbody className={`divide-y text-sm ${t.divide}`}>
                                    {items.map((item) => (
                                        <AdjustRow key={item.uniqueId} item={item} t={t} c={c} onChange={onItemChange} onRemove={onItemRemove} showCost={showCost} freeOpen={freeOpen} setFreeOpen={setFreeOpen} />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                ) : (
                    <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white/60 py-4 px-4 text-center text-[13px] text-slate-400">
                        No product added yet. Select a product above.
                    </div>
                )}
            </div>
        )}
    </div>
    );
};

// =====================================================
// BULK RETURN
// =====================================================
export const ReturnSection = ({ c }) => (
    <AdjustBlock
        c={c}
        t={TONES.violet}
        title="Bulk Return Product"
        iconPath="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3"
        open={c.returnProductOpen}
        setOpen={c.setReturnProductOpen}
        enabled={c.hasMainProduct}
        disabledTip={c.disabledTip}
        items={c.returnItems}
        toAdjust={c.addReturnToAdjustment}
        setToAdjust={c.setAddReturnToAdjustment}
        adjustLabel="Add to the Return Adjustment"
        showCost
        totalValue={c.returnTotalValue}
        costValue={c.returnCostValue}
        company={{
            search: c.returnSearch.company,
            setSearch: (text) => c.setReturnSearch((prev) => ({ ...prev, company: text })),
            onClear: c.handleClearReturnCompany,
            onSelect: c.handleSelectReturnCompany,
            items: c.filteredReturnCompanies,
        }}
        category={{
            search: c.returnSearch.category,
            setSearch: (text) => c.setReturnSearch((prev) => ({ ...prev, category: text })),
            onClear: c.handleClearReturnCategory,
            onSelect: c.handleSelectReturnCategory,
            items: c.filteredReturnCategories,
        }}
        product={{
            label: 'Select Return Product',
            stockHint: (p) => (c.hasStockInvoice(p) ? '' : ' | ❌ Stock এ নেই'),
            search: c.returnSearch.product,
            setSearch: (text) => c.setReturnSearch((prev) => ({ ...prev, product: text })),
            onSelect: c.handleAddReturnProduct,
            items: c.filteredReturnProducts,
        }}
        onItemChange={c.handleReturnItemChange}
        onItemRemove={c.handleRemoveReturnItem}
    />
);

// =====================================================
// DAMAGE PRODUCT
// =====================================================
export const DamageSection = ({ c }) => (
    <AdjustBlock
        c={c}
        t={TONES.red}
        id="damage-section"
        title="Damage Product"
        iconPath="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
        open={c.damageProductOpen}
        setOpen={c.setDamageProductOpen}
        enabled={c.hasMainProduct}
        disabledTip={c.disabledTip}
        items={c.damageItems}
        toAdjust={c.addDamageToAdjustment}
        setToAdjust={c.setAddDamageToAdjustment}
        adjustLabel="Add to the Damage Adjustment"
        showCost
        totalValue={c.damageTotalValue}
        costValue={c.damageCostValue}
        company={{
            search: c.damageSearch.company,
            setSearch: (text) => c.setDamageSearch((prev) => ({ ...prev, company: text })),
            onClear: c.handleClearDamageCompany,
            onSelect: c.handleSelectDamageCompany,
            items: c.filteredDamageCompanies,
        }}
        category={{
            search: c.damageSearch.category,
            setSearch: (text) => c.setDamageSearch((prev) => ({ ...prev, category: text })),
            onClear: c.handleClearDamageCategory,
            onSelect: c.handleSelectDamageCategory,
            items: c.filteredDamageCategories,
        }}
        product={{
            label: 'Select Damage Product',
            search: c.damageSearch.product,
            setSearch: (text) => c.setDamageSearch((prev) => ({ ...prev, product: text })),
            onSelect: c.handleAddDamageProduct,
            items: c.filteredDamageProducts,
        }}
        onItemChange={c.handleDamageItemChange}
        onItemRemove={c.handleRemoveDamageItem}
    />
);

// =====================================================
// ORDER NOTE
// =====================================================
export const OrderNoteSection = ({ c }) => {
    const { orderNote, setOrderNote } = c;
    return (
        <div className="mt-8">
            <label className={labelCls}>Order Note</label>
            <textarea
                rows="2"
                placeholder="Write any note about this order..."
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                className={`${inputCls} resize-y !min-h-0 h-12`}
            />
        </div>
    );
};

// =====================================================
// PAYMENT
// =====================================================
export const PaymentSection = ({ c }) => {
    const {
        showPayment,
        paymentSectionRef,
        payableAmount,
        deliveryDateValue,
        handleDeliveryDateChange,
        paymentAmount,
        setPaymentAmount,
        setPaymentAmountTouched,
        paymentAccountType,
        setPaymentAccountType,
        selectedAccountKey,
        setSelectedAccountKey,
        savePaymentMethod,
        setSavePaymentMethod,
        handleSavePaymentToggle,
        persistPaymentMethod,
        accountTypes,
        uniqueAccounts,
        getAccountKey,
        paymentNote,
        setPaymentNote,
    } = c;

    if (!showPayment) return null;

    const paying = payableAmount < 0;
    const canSave = !!(paymentAccountType && selectedAccountKey);

    const onAmount = (v) => {
        if (/^\d*\.?\d{0,2}$/.test(v)) {
            setPaymentAmount(v);
            setPaymentAmountTouched(true);
        }
    };

    const accountLabel = (inv) =>
        inv.accountType === 'Bank'
            ? `${inv.bankName} - ${inv.accountNumber} (${inv.accountBranch})`
            : inv.accountType === 'Mobile Banking'
                ? `${inv.accountName} - ${inv.accountNumber}`
                : 'Cash';

    return (
        <div
            ref={paymentSectionRef}
            className="mt-4 scroll-mt-6 bg-emerald-50/50 border border-emerald-100 rounded-xl p-2.5 sm:p-3 [&_input:not([type=checkbox])]:!py-1.5 [&_select]:!py-1.5 [&_input:not([type=checkbox])]:!text-[13px] [&_select]:!text-[13px] [&_input:not([type=checkbox])]:!rounded-lg [&_select]:!rounded-lg max-sm:[&_input:not([type=checkbox])]:!text-xs max-sm:[&_input:not([type=checkbox])]:!py-2 max-sm:[&_select]:!text-xs max-sm:[&_select]:!py-2 max-sm:[&_label]:!text-xs"
        >
            <div className="flex flex-nowrap items-center justify-between gap-2 mb-2">
                <h3 className="text-sm sm:text-base font-bold text-emerald-800">Received Payment</h3>

                <label
                    className={`min-h-10 flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap ${canSave ? 'text-emerald-700 cursor-pointer' : 'text-slate-400 cursor-not-allowed'}`}
                    title={canSave ? '' : 'আগে Payment Method ও Account select করুন'}
                >
                    <input
                        type="checkbox"
                        checked={savePaymentMethod}
                        disabled={!canSave}
                        onChange={(e) => handleSavePaymentToggle(e.target.checked)}
                        className="w-5 h-5 shrink-0 accent-emerald-600 cursor-pointer disabled:cursor-not-allowed"
                    />
                    Save <span className="hidden sm:inline">Payment </span>Method
                </label>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {/* Ami customer ke dibo hole ei bar dekhabe */}
                {paying && (
                    <div className="col-span-full flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5">
                        <span className="text-xs sm:text-sm font-semibold text-rose-700">Payable Amount</span>
                        <span className="text-base font-extrabold text-rose-700 tabular-nums">৳ {Math.abs(payableAmount).toFixed(2)}</span>
                    </div>
                )}

                {/* Delivered Date */}
                <div>
                    <span className={labelCls}>Delivered Date <span className="text-rose-500">*</span></span>
                    <DateInput
                        name="deliveryDate"
                        value={labelToISO(deliveryDateValue)}
                        onChange={handleDeliveryDateChange}
                        placeholder="Select delivered date"
                    />
                </div>

                {/* Payment Amount */}
                <div id="ord-pay-amount">
                    <label className={labelCls}>
                        {paying ? 'My Payment' : 'Received Amount'} <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400 pointer-events-none">৳</span>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            placeholder="0"
                            value={paymentAmount}
                            onChange={(e) => onAmount(e.target.value)}
                            className={`${inputCls} pl-6 sm:pl-7 !pr-2 sm:!pr-3 ${NO_SPIN}`}
                        />
                    </div>
                    {paying && <p className="text-[11px] text-slate-500 mt-1">How much you gave the customer</p>}
                </div>

                {/* Method */}
                <div id="ord-pay-method">
                    <label className={labelCls}>
                        Receive Method <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={paymentAccountType}
                        onChange={(e) => {
                            const v = e.target.value;
                            setPaymentAccountType(v);
                            setSelectedAccountKey(v && v !== 'Bank' && v !== 'Mobile Banking' ? 'cash' : '');
                            if (savePaymentMethod) {
                                setSavePaymentMethod(false);
                                persistPaymentMethod(false, '', '');
                            }
                        }}
                        className={`${inputCls} cursor-pointer !px-2 sm:!px-3`}
                    >
                        <option value="">Method...</option>
                        {accountTypes.map((type) => (
                            <option key={type} value={type}>{type}</option>
                        ))}
                    </select>
                </div>

                {/* Account */}
                <div id="ord-pay-account">
                    <label className={labelCls}>
                        Account <span className="text-rose-500">*</span>
                    </label>
                    <select
                        value={selectedAccountKey}
                        onChange={(e) => {
                            setSelectedAccountKey(e.target.value);
                            if (savePaymentMethod) persistPaymentMethod(true, paymentAccountType, e.target.value);
                        }}
                        disabled={!paymentAccountType}
                        className={`${inputCls} cursor-pointer !px-2 sm:!px-3`}
                    >
                        <option value="">{paymentAccountType ? 'Account...' : 'Select method first'}</option>
                        {uniqueAccounts.map((inv) => {
                            const key = getAccountKey(inv);
                            return <option key={key} value={key}>{accountLabel(inv)}</option>;
                        })}
                    </select>
                </div>
            </div>

            <div className="mt-4">
                <label className={labelCls}>
                    Payment Note <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                    rows="2"
                    placeholder="Payment note..."
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    className={`${inputCls} resize-y !min-h-0 h-12`}
                />
            </div>
        </div>
    );
};