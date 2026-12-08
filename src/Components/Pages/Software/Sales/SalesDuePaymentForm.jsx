import React, { useState, useEffect, useRef } from 'react';
import { FaCalendarAlt, FaCreditCard, FaUniversity, FaMoneyBillWave, FaStickyNote, FaChevronDown } from 'react-icons/fa';
import { DateInput } from '../Product/ProductUi';
import { inputCls, labelCls, ComboField } from '../Purchase/PurchaseUi';

const personName = (u) => u.name || u.userName || u.fullName || u.email || '';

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

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

const PersonField = ({ label, placeholder, list, value, onSelect, onClear, disabled = false, required = false }) => {
    const [search, setSearch] = useState(null);

    const selected = value ? list.find((u) => String(u._id) === String(value)) : null;
    const selectedPhone = selected?.phone || selected?.contactNumber;
    const shownText = search ?? (selected ? `${personName(selected)}${selectedPhone ? ` (${selectedPhone})` : ''}` : '');

    const options = list
        .filter((u) => {
            const q = (search || '').trim().toLowerCase();
            if (!q) return true;
            return personName(u).toLowerCase().includes(q) || String(u.phone || u.contactNumber || '').toLowerCase().includes(q);
        })
        .map((u) => ({
            key: u._id,
            title: personName(u),
            sub: u.phone || u.contactNumber ? `📞 ${u.phone || u.contactNumber}` : '',
            raw: u,
        }));

    return (
        <div className={disabled ? 'pointer-events-none opacity-50' : ''}>
            <ComboField
                label={required ? `${label} *` : `${label} (Optional)`}
                value={shownText}
                placeholder={disabled ? 'Disabled' : placeholder}
                options={options}
                onType={(v) => {
                    setSearch(v);
                    if (value) onClear();
                }}
                onClear={() => {
                    setSearch('');
                    onClear();
                }}
                onPick={(o) => {
                    setSearch(`${personName(o.raw)}${o.raw.phone || o.raw.contactNumber ? ` (${o.raw.phone || o.raw.contactNumber})` : ''}`);
                    onSelect(o.raw);
                }}
            />
        </div>
    );
};

const SalesDuePaymentForm = ({
    formData,
    setFormData,
    handleSubmit,
    customers,
    accountTypes,
    uniqueAccounts,
    getAccountKey,
    isSubmitting,
    dueAmount = 0,
    roles = [],
    users = [],
}) => {
    const collectedRoleOptions = (() => {
        const out = ['Super Admin'];
        const seen = new Set(['superadmin']);
        roles.forEach((r) => {
            const n = String(r.role || '').trim();
            if (!n || seen.has(roleKey(n))) return;
            seen.add(roleKey(n));
            out.push(n);
        });
        return out;
    })();
    const isSuperAdmin = roleKey(formData.collectedRole) === 'superadmin';
    const collectedUserList = formData.collectedRole && !isSuperAdmin
        ? users.filter((u) => roleKey(u.role) === roleKey(formData.collectedRole))
        : [];
    const [customerSearch, setCustomerSearch] = useState(
        formData.customer
            ? `${formData.customer}${formData.customerContact ? ` (${formData.customerContact})` : ''}`
            : ''
    );
    const useDue = !!formData.useDue;
    const setUseDue = (v) => setFormData((prev) => ({ ...prev, useDue: v }));

    // customer / type sotti change hole tobei amount reset hobe (draft restore er somoy na)
    const resetKey = useRef(`${formData.customer}|${formData.type}`);
    useEffect(() => {
        const key = `${formData.customer}|${formData.type}`;
        if (resetKey.current === key) return;
        resetKey.current = key;
        setFormData((prev) => ({ ...prev, amount: '', useDue: false }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData.customer, formData.type]);

    useEffect(() => {
        if (useDue) setFormData((prev) => ({ ...prev, amount: String(dueAmount) }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [useDue, dueAmount]);

    const customerChosen = !!formData.customer;
    const isPay = formData.type === 'Pay';

    const customerOptions = customers
        .filter((c) => {
            const q = customerSearch.trim().toLowerCase();
            if (!q) return true;
            return c.businessName?.toLowerCase().includes(q) || c.contactNumber?.toLowerCase().includes(q);
        })
        .map((c) => ({ key: c._id, title: c.businessName, sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', raw: c }));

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

    const handleMethodChange = (value) => {
        setFormData((prev) => ({
            ...prev,
            paymentMethod: value,
            accountKey: value && value !== 'Bank' && value !== 'Mobile Banking' ? 'cash' : '',
        }));
    };

    const lbl = 'flex items-center gap-1.5 text-slate-600 text-xs font-medium mb-1';

    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
                <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
                    <FaMoneyBillWave className="text-brand-600" /> Add Due Payment
                </h2>
                <div className="inline-flex bg-slate-100 rounded-xl p-1 gap-1">
                    <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, type: 'Get' }))}
                        className={`h-9 px-5 rounded-lg text-sm font-semibold cursor-pointer ${!isPay ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Get
                    </button>
                    <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, type: 'Pay' }))}
                        className={`h-9 px-5 rounded-lg text-sm font-semibold cursor-pointer ${isPay ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Pay
                    </button>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Collected By (role) */}
                <div id="sdp-role">
                    <label className={lbl}>Collected By <span className="text-rose-500">*</span></label>
                    <SelectBox
                        value={formData.collectedRole}
                        options={collectedRoleOptions.map((r) => ({ value: r, label: r }))}
                        onChange={(v) =>
                            setFormData((prev) => ({ ...prev, collectedRole: v, collectedById: '', collectedBy: '' }))
                        }
                        placeholder="Select role..."
                    />
                </div>

                {/* Collected By (name) */}
                {formData.collectedRole && !isSuperAdmin && (
                    <div id="sdp-person" className="min-w-0">
                        <PersonField
                            key={formData.collectedRole}
                            label={`${formData.collectedRole} Name`}
                            placeholder={`Search or select ${formData.collectedRole}...`}
                            list={collectedUserList}
                            required
                            value={formData.collectedById}
                            onSelect={(u) => setFormData((prev) => ({ ...prev, collectedById: u._id, collectedBy: personName(u) }))}
                            onClear={() => setFormData((prev) => ({ ...prev, collectedById: '', collectedBy: '' }))}
                        />
                    </div>
                )}

                {/* Customer */}
                <div id="sdp-customer">
                    <ComboField
                        label="Customer Name *"
                        value={customerSearch}
                        placeholder="Search or select customer..."
                        options={customerOptions}
                        onType={(v) => {
                            setCustomerSearch(v);
                            if (formData.customer) {
                                setFormData((prev) => ({ ...prev, customer: '', customerId: '', customerContact: '' }));
                            }
                        }}
                        onClear={() => {
                            setCustomerSearch('');
                            setFormData((prev) => ({ ...prev, customer: '', customerId: '', customerContact: '' }));
                        }}
                        onPick={(o) => {
                            setFormData((prev) => ({
                                ...prev,
                                customer: o.raw.businessName,
                                customerId: o.raw._id,
                                customerContact: o.raw.contactNumber || '',
                            }));
                            setCustomerSearch(`${o.raw.businessName}${o.raw.contactNumber ? ` (${o.raw.contactNumber})` : ''}`);
                        }}
                    />
                    {!customerChosen && <p className="text-[11px] text-slate-400 mt-1">Select a customer first</p>}
                </div>

                {/* Date */}
                <div id="sdp-date">
                    <span className={lbl}><FaCalendarAlt className="text-brand-500" /> Date <span className="text-rose-500">*</span></span>
                    <div className={customerChosen ? '' : 'pointer-events-none opacity-60'}>
                        <DateInput
                            name="date"
                            value={formData.date}
                            onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                            placeholder="Select date"
                        />
                    </div>
                </div>

                {/* Method */}
                <div id="sdp-method">
                    <label className={lbl}><FaCreditCard className="text-brand-500" /> Payment Method <span className="text-rose-500">*</span></label>
                    <SelectBox
                        value={formData.paymentMethod}
                        options={methodOptions}
                        onChange={handleMethodChange}
                        placeholder="Select method..."
                        disabled={!customerChosen}
                    />
                </div>

                {/* Account */}
                <div id="sdp-account">
                    <label className={lbl}><FaUniversity className="text-brand-500" /> Payment Account <span className="text-rose-500">*</span></label>
                    <SelectBox
                        value={formData.accountKey}
                        options={accountOptions}
                        onChange={(v) => setFormData((prev) => ({ ...prev, accountKey: v }))}
                        placeholder={formData.paymentMethod ? 'Select account...' : 'Select method first'}
                        disabled={!customerChosen || !formData.paymentMethod}
                    />
                </div>

                {/* Amount */}
                <div id="sdp-amount">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 mb-1">
                        <span className="flex items-center gap-1.5 text-slate-600 text-xs font-medium">
                            <FaMoneyBillWave className="text-brand-500" /> Amount <span className="text-rose-500">*</span>
                        </span>
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={useDue}
                                disabled={!customerChosen || dueAmount <= 0}
                                onChange={(e) => {
                                    const checked = e.target.checked;
                                    setUseDue(checked);
                                    if (!checked) setFormData((prev) => ({ ...prev, amount: '' }));
                                }}
                                className="w-4 h-4 accent-brand-600 cursor-pointer disabled:cursor-not-allowed"
                            />
                            {isPay ? 'Pay' : 'Get'}: ৳ {Number(dueAmount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                        </label>
                    </div>
                    <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={formData.amount}
                        readOnly={useDue}
                        disabled={!customerChosen}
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
                        disabled={!customerChosen}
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
                        {isPay ? (isSubmitting ? 'Paying...' : 'Pay') : isSubmitting ? 'Saving...' : 'Get'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default SalesDuePaymentForm;