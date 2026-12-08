import React, { useState, useEffect, useRef } from 'react';
import { FaBuilding, FaCalendarAlt, FaCreditCard, FaUniversity, FaMoneyBillWave, FaStickyNote, FaChevronDown, FaExchangeAlt } from 'react-icons/fa';
import { DateInput } from '../Product/ProductUi';
import { inputCls, labelCls, ComboField } from './PurchaseUi';

const SelectBox = ({ value, options, onChange, placeholder = 'Select...', disabled = false }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    useEffect(() => {
        if (disabled) setOpen(false);
    }, [disabled]);
    const cur = options.find((o) => o.value === value);
    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                disabled={disabled}
                onClick={() => setOpen((v) => !v)}
                className={`${inputCls} flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
            >
                <span className={`truncate ${cur ? 'text-slate-800' : 'text-slate-500'}`}>{cur ? cur.label : placeholder}</span>
                <FaChevronDown size={11} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 max-h-60 overflow-y-auto">
                    {options.length === 0 ? (
                        <div className="px-3 py-3 text-sm text-slate-400">No option found</div>
                    ) : (
                        options.map((o) => (
                            <div
                                key={o.value}
                                onClick={() => {
                                    onChange(o.value);
                                    setOpen(false);
                                }}
                                className={`px-3 py-2.5 text-sm font-semibold cursor-pointer border-b border-slate-100 last:border-none hover:bg-brand-50 ${value === o.value ? 'bg-brand-50 text-brand-700' : 'text-slate-800'}`}
                            >
                                {o.label}
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};

const PurchaseDuePaymentForm = ({
    formData,
    setFormData,
    handleSubmit,
    companies,
    accountTypes,
    uniqueAccounts,
    getAccountKey,
    isSubmitting,
    dueAmount = 0,
}) => {
    const [companySearch, setCompanySearch] = useState(formData.company || '');
    const useDue = !!formData.useDue;
    const setUseDue = (v) => setFormData((prev) => ({ ...prev, useDue: v }));

    // company / type sotti change hole tobei checkbox untick + amount clear (draft restore er somoy na)
    const resetKey = useRef(`${formData.company}|${formData.type}`);
    useEffect(() => {
        const key = `${formData.company}|${formData.type}`;
        if (resetKey.current === key) return;
        resetKey.current = key;
        setFormData((prev) => ({ ...prev, amount: '', useDue: false }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData.company, formData.type]);


    // checkbox tick thakle amount box a due amount boshbe
    useEffect(() => {
        if (useDue) setFormData((prev) => ({ ...prev, amount: String(dueAmount) }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [useDue, dueAmount]);

    const companyChosen = !!formData.company;

    const companyOptions = companies
        .filter((c) => {
            const q = companySearch.trim().toLowerCase();
            if (!q) return true;
            return c.businessName?.toLowerCase().includes(q) || c.contactNumber?.toLowerCase().includes(q);
        })
        .map((c) => ({ key: c._id, title: c.businessName, sub: c.contactNumber || '', raw: c }));

    const handleMethodChange = (value) => {
        setFormData((prev) => ({
            ...prev,
            paymentMethod: value,
            accountKey: value && value !== 'Bank' && value !== 'Mobile Banking' ? 'cash' : '',
        }));
    };

    const lbl = 'flex items-center gap-1.5 text-slate-600 text-xs font-medium mb-1';
    const isGet = formData.type === 'Get';

    const statusOptions = [
        { value: 'Pay', label: 'Pay' },
        { value: 'Get', label: 'Get' },
    ];
    const methodOptions = accountTypes.map((t) => ({ value: t, label: t }));
    const accountOptions = uniqueAccounts.map((inv) => ({
        value: getAccountKey(inv),
        label:
            inv.accountType === 'Bank'
                ? `${inv.bankName} - ${inv.accountNumber} (${inv.accountBranch})`
                : inv.accountType === 'Mobile Banking'
                    ? `${inv.accountName} - ${inv.accountNumber}`
                    : 'Cash',
    }));
    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
                <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
                    <FaMoneyBillWave className="text-brand-600" /> Add Due Payment
                </h2>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Company */}
                <div id="pdp-company">
                    <ComboField
                        label="Company Name *"
                        value={companySearch}
                        placeholder="Search or select company..."
                        options={companyOptions}
                        onType={(v) => {
                            setCompanySearch(v);
                            if (formData.company) {
                                setFormData((prev) => ({ ...prev, company: '', companyId: '', companyContact: '' }));
                            }
                        }}
                        onClear={() => {
                            setCompanySearch('');
                            setFormData((prev) => ({ ...prev, company: '', companyId: '', companyContact: '' }));
                        }}
                        onPick={(o) => {
                            setFormData((prev) => ({
                                ...prev,
                                company: o.raw.businessName,
                                companyId: o.raw._id,
                                companyContact: o.raw.contactNumber || '',
                            }));
                            setCompanySearch(o.raw.businessName);
                        }}
                    />
                    {!companyChosen && <p className="text-[11px] text-slate-400 mt-1">Select a company first</p>}
                    {companyChosen && formData.companyContact && <p className="text-[11px] text-slate-500 mt-1">📞 {formData.companyContact}</p>}
                </div>

                {/* Date */}
                <div id="pdp-date">
                    <span className={lbl}><FaCalendarAlt className="text-brand-500" /> Date <span className="text-rose-500">*</span></span>
                    <div className={companyChosen ? '' : 'pointer-events-none opacity-60'}>
                        <DateInput
                            name="date"
                            value={formData.date}
                            onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                            placeholder="Select date"
                        />
                    </div>
                </div>

                {/* Status */}
                <div>
                    <span className={lbl}><FaExchangeAlt className="text-brand-500" /> Status <span className="text-rose-500">*</span></span>
                    <SelectBox
                        value={formData.type}
                        options={statusOptions}
                        onChange={(v) => setFormData((prev) => ({ ...prev, type: v }))}
                        placeholder="Select status..."
                        disabled={!companyChosen}
                    />
                </div>

                {/* Method */}
                <div id="pdp-method">
                    <span className={lbl}><FaCreditCard className="text-brand-500" /> Payment Method <span className="text-rose-500">*</span></span>
                    <SelectBox
                        value={formData.paymentMethod}
                        options={methodOptions}
                        onChange={handleMethodChange}
                        placeholder="Select method..."
                        disabled={!companyChosen}
                    />
                </div>

                {/* Account */}
                <div id="pdp-account">
                    <span className={lbl}><FaUniversity className="text-brand-500" /> Payment Account <span className="text-rose-500">*</span></span>
                    <SelectBox
                        value={formData.accountKey}
                        options={accountOptions}
                        onChange={(v) => setFormData((prev) => ({ ...prev, accountKey: v }))}
                        placeholder={formData.paymentMethod ? 'Select account...' : 'Select method first'}
                        disabled={!companyChosen || !formData.paymentMethod}
                    />
                </div>

                {/* Amount */}
                <div id="pdp-amount">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 mb-1">
                        <span className="flex items-center gap-1.5 text-slate-600 text-xs font-medium">
                            <FaMoneyBillWave className="text-brand-500" /> Amount <span className="text-rose-500">*</span>
                        </span>
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={useDue}
                                disabled={!companyChosen || dueAmount <= 0}
                                onChange={(e) => {
                                    const checked = e.target.checked;
                                    setUseDue(checked);
                                    if (!checked) setFormData((prev) => ({ ...prev, amount: '' }));
                                }}
                                className="w-4 h-4 accent-brand-600 cursor-pointer disabled:cursor-not-allowed"
                            />
                            {isGet ? 'Get' : 'Due'}: ৳ {Number(dueAmount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                        </label>
                    </div>
                    <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={formData.amount}
                        readOnly={useDue}
                        disabled={!companyChosen}
                        onChange={(e) => {
                            const value = e.target.value;
                            if (/^\d*\.?\d{0,2}$/.test(value)) {
                                setFormData((prev) => ({ ...prev, amount: value }));
                            }
                        }}
                        className={inputCls}
                    />
                </div>

                {/* Note */}
                <div>
                    <label className={lbl}><FaStickyNote className="text-brand-500" /> Note</label>
                    <input
                        type="text"
                        placeholder="Write additional notes here..."
                        value={formData.note}
                        disabled={!companyChosen}
                        onChange={(e) => setFormData((prev) => ({ ...prev, note: e.target.value }))}
                        className={inputCls}
                    />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="bg-brand-600 text-white text-sm font-semibold px-8 py-2.5 w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {isGet ? (isSubmitting ? 'Saving...' : 'Get') : isSubmitting ? 'Paying...' : 'Pay'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default PurchaseDuePaymentForm;