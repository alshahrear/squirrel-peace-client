// InvestmentForm.jsx
import React, { useState, useRef } from 'react';
import { FiDollarSign, FiCreditCard, FiSmartphone, FiX, FiCalendar, FiEdit3, FiPlusCircle } from 'react-icons/fi';
import useDraftState, { clearDraft } from '../../../../../hooks/useDraftState';
import useCan from '../../../../../hooks/useCan';
import { highlightField } from '../../../../../hooks/fieldHighlight';

const inputCls =
    'w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-700 placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition';
const labelCls = 'block text-xs font-medium text-slate-600 mb-1.5';

const ACCOUNT_TYPES = [
    { value: 'Cash', label: 'Cash', icon: <FiDollarSign className="w-4 h-4" />, on: 'border-emerald-300 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-100' },
    { value: 'Bank', label: 'Bank', icon: <FiCreditCard className="w-4 h-4" />, on: 'border-indigo-300 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100' },
    { value: 'Mobile Banking', label: 'Mobile Banking', icon: <FiSmartphone className="w-4 h-4" />, on: 'border-amber-300 bg-amber-50 text-amber-700 ring-2 ring-amber-100' },
];

const InvestmentForm = ({
    fetchInvestments,
    setShowForm,
    editingInvestment,
    setEditingInvestment,
    showToast,
    scrollToTable,
    investments = [],
}) => {
    // আজকের ডেট ফরম্যাট করার ফাংশন (যেমন: "31 Aug 2026")
    const getFormattedToday = () => {
        const today = new Date();
        return today.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    const emptyForm = {
        date: getFormattedToday(),
        accountType: '',
        bankName: '',
        accountNumber: '',
        accountBranch: '',
        accountName: '',
        amount: '',
        note: '',
    };

    const draftKey = editingInvestment?._id ? `investmentForm:${editingInvestment._id}` : 'investmentForm:new';

    const [formData, setFormData] = useDraftState(draftKey, () =>
        editingInvestment
            ? {
                date: editingInvestment.date || getFormattedToday(),
                accountType: editingInvestment.accountType || '',
                bankName: editingInvestment.bankName || '',
                accountNumber: editingInvestment.accountNumber || '',
                accountBranch: editingInvestment.accountBranch || '',
                accountName: editingInvestment.accountName || '',
                amount: editingInvestment.amount ?? '',
                note: editingInvestment.note || '',
            }
            : emptyForm
    );
    const [loading, setLoading] = useState(false);
    const { canAdd, canEdit } = useCan('account_investment');

    const dateInputRef = useRef(null);

    // ক্যালেন্ডার থেকে ডেট সিলেক্ট করলে সেটি ফরম্যাট হয়ে যাবে
    const handleDateChange = (e) => {
        const rawDate = e.target.value; // yyyy-mm-dd
        if (rawDate) {
            const [year, month, day] = rawDate.split('-');
            const dateObj = new Date(year, month - 1, day);
            const formatted = dateObj.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
            setFormData({ ...formData, date: formatted });
        }
    };

    const openPicker = () => {
        try {
            dateInputRef.current?.showPicker?.();
        } catch (err) {
            /* পুরনো browser এ native click ই কাজ করে */
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;

        // অ্যাকাউন্ট টাইপ পরিবর্তন করলে আগের অতিরিক্ত ফিল্ডগুলো ক্লিয়ার করে দেওয়া ভালো
        if (name === 'accountType') {
            setFormData({
                ...formData,
                accountType: value,
                bankName: '',
                accountNumber: '',
                accountBranch: '',
                accountName: '',
            });
        } else {
            setFormData({
                ...formData,
                [name]: value,
            });
        }
    };

    const handleCancel = () => {
        clearDraft(draftKey);
        setEditingInvestment(null);
        setShowForm(false);
        if (scrollToTable) {
            scrollToTable();
        }
    };

    const handleSubmit = async (e) => {
        if (!((editingInvestment && editingInvestment._id) ? canEdit : canAdd)) {
            e.preventDefault();
            showToast('আপনার Add / Edit করার অনুমতি নেই!', 'error');
            return;
        }
        e.preventDefault();

        const form = e.target;

        if (!formData.accountType) {
            showToast('Please select an account type!', 'error');
            highlightField(document.getElementById('investment-account-type'));
            return;
        }

        setLoading(true);

        // অ্যাকাউন্ট টাইপ অনুযায়ী অপ্রয়োজনীয় ফিল্ডগুলো বাদ দিয়ে ফাইনাল ডাটা অবজেক্ট তৈরি
        const finalData = {
            date: formData.date,
            accountType: formData.accountType,
            amount: Number(formData.amount),
            note: formData.note,
            bankName: '',
            accountNumber: '',
            accountBranch: '',
            accountName: '',
        };

        if (formData.accountType === 'Bank') {
            finalData.bankName = formData.bankName;
            finalData.accountNumber = formData.accountNumber;
            finalData.accountBranch = formData.accountBranch;
        } else if (formData.accountType === 'Mobile Banking') {
            finalData.accountName = formData.accountName;
            finalData.accountNumber = formData.accountNumber;
        }

        const isEditing = Boolean(editingInvestment && editingInvestment._id);

        // Duplicate account চেক করা (Mobile Banking: accountName + accountNumber, Bank: bankName + accountNumber)
        const normalize = (val) => (val || '').toString().trim().toLowerCase();
        const isDuplicate = investments.some((inv) => {
            if (isEditing && inv._id === editingInvestment._id) return false; // নিজেকে বাদ দিয়ে চেক করা হচ্ছে
            if (formData.accountType === 'Cash' && inv.accountType === 'Cash') {
                return true;
            }
            if (formData.accountType === 'Mobile Banking' && inv.accountType === 'Mobile Banking') {
                return (
                    normalize(inv.accountName) === normalize(formData.accountName) &&
                    normalize(inv.accountNumber) === normalize(formData.accountNumber)
                );
            }
            if (formData.accountType === 'Bank' && inv.accountType === 'Bank') {
                return (
                    normalize(inv.bankName) === normalize(formData.bankName) &&
                    normalize(inv.accountNumber) === normalize(formData.accountNumber)
                );
            }
            return false;
        });

        if (isDuplicate) {
            const duplicateLabel =
                formData.accountType === 'Bank'
                    ? 'This bank account'
                    : formData.accountType === 'Cash'
                        ? 'A Cash account'
                        : 'This mobile banking account';
            showToast(`${duplicateLabel} already exists!`, 'error');
            if (formData.accountType !== 'Cash') {
                highlightField(form.elements.accountNumber);
            }
            setLoading(false);
            return;
        }

        const url = isEditing
            ? `http://localhost:5000/investment/${editingInvestment._id}`
            : 'http://localhost:5000/investment';
        const method = isEditing ? 'PUT' : 'POST';

        try {
            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(finalData),
            });

            if (response.ok) {
                showToast(
                    isEditing
                        ? 'Investment updated successfully!'
                        : 'Investment added successfully!',
                    'success'
                );

                // টেবিল রিফ্রেশ করা (parent থেকে ডাটা আবার fetch করা হবে)
                if (fetchInvestments) {
                    await fetchInvestments();
                }

                // ফর্ম রিসেট ও ক্লোজ (draft মুছে ফেলা)
                clearDraft(draftKey);
                setEditingInvestment(null);
                setShowForm(false);

                // টেবিল সেকশনে অটো স্ক্রল
                if (scrollToTable) {
                    scrollToTable();
                }
            } else {
                showToast(
                    isEditing
                        ? 'Failed to update investment!'
                        : 'Something went wrong, please try again.',
                    'error'
                );
            }
        } catch (error) {
            console.error('Error:', error);
            showToast('Failed to connect to the server.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const isEditing = Boolean(editingInvestment && editingInvestment._id);

    return (
        <div className="relative">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-brand-600 flex items-center justify-center text-white">
                        {isEditing ? <FiEdit3 className="w-[18px] h-[18px]" /> : <FiPlusCircle className="w-[18px] h-[18px]" />}
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-base sm:text-xl font-bold text-slate-800 truncate">
                            {isEditing ? 'Edit Investment Record' : 'New Investment Record'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {isEditing ? 'Update the investment details below' : 'Enter the investment details below'}
                        </p>
                    </div>
                </div>

                <button
                    onClick={handleCancel}
                    aria-label="Close form"
                    className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    type="button"
                >
                    <FiX className="w-5 h-5" />
                </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                {/* Date */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className={labelCls}>
                            Date <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                            <div className={`${inputCls} flex items-center justify-between gap-2`}>
                                <span className="truncate">{formData.date || 'Select date'}</span>
                                <FiCalendar className="text-slate-400 shrink-0" size={14} />
                            </div>
                            <input
                                ref={dateInputRef}
                                type="date"
                                onChange={handleDateChange}
                                onClick={openPicker}
                                aria-label="Select date"
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                        </div>
                    </div>

                    {/* Amount */}
                    <div>
                        <label className={labelCls}>
                            Amount <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold pointer-events-none">৳</span>
                            <input
                                type="number"
                                inputMode="decimal"
                                name="amount"
                                value={formData.amount}
                                onChange={(e) => {
                                    const value = e.target.value;
                                    if (/^\d*\.?\d{0,2}$/.test(value)) {
                                        handleChange(e);
                                    }
                                }}
                                required
                                placeholder="0.00"
                                step="0.01"
                                min="0"
                                className={`${inputCls} pl-8 font-semibold`}
                            />
                        </div>
                    </div>
                </div>

                {/* Account Type */}
                <div>
                    <label className={labelCls}>
                        Account Type <span className="text-rose-500">*</span>
                    </label>
                    <div id="investment-account-type" tabIndex={-1} className="grid grid-cols-3 gap-2 rounded-xl outline-none">
                        {ACCOUNT_TYPES.map((t) => {
                            const active = formData.accountType === t.value;
                            return (
                                <button
                                    key={t.value}
                                    type="button"
                                    onClick={() => handleChange({ target: { name: 'accountType', value: t.value } })}
                                    aria-pressed={active}
                                    className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2 min-h-[56px] sm:min-h-[44px] rounded-xl border text-[11px] sm:text-sm font-semibold text-center leading-tight cursor-pointer transition ${active ? t.on : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                        }`}
                                >
                                    {t.icon}
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Conditional Fields for Bank */}
                {formData.accountType === 'Bank' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 p-3 sm:p-4 rounded-2xl border border-indigo-100 bg-indigo-50/40">
                        <div>
                            <label className={labelCls}>
                                Bank Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                name="bankName"
                                value={formData.bankName}
                                onChange={handleChange}
                                required
                                placeholder="e.g. City Bank"
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>
                                Account Number <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                name="accountNumber"
                                value={formData.accountNumber}
                                onChange={handleChange}
                                required
                                placeholder="Enter account no"
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>
                                Account Branch <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                name="accountBranch"
                                value={formData.accountBranch}
                                onChange={handleChange}
                                required
                                placeholder="e.g. Gulshan Branch"
                                className={inputCls}
                            />
                        </div>
                    </div>
                )}

                {/* Conditional Fields for Mobile Banking */}
                {formData.accountType === 'Mobile Banking' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 p-3 sm:p-4 rounded-2xl border border-amber-100 bg-amber-50/40">
                        <div>
                            <label className={labelCls}>
                                Account Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                name="accountName"
                                value={formData.accountName}
                                onChange={handleChange}
                                required
                                placeholder="e.g. bKash / Nagad"
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>
                                Account Number <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                inputMode="tel"
                                name="accountNumber"
                                value={formData.accountNumber}
                                onChange={handleChange}
                                required
                                placeholder="Enter mobile number"
                                className={inputCls}
                            />
                        </div>
                    </div>
                )}

                {/* Note */}
                <div>
                    <label className={labelCls}>Note</label>
                    <input
                        type="text"
                        name="note"
                        value={formData.note}
                        onChange={handleChange}
                        placeholder="Optional note or description"
                        className={inputCls}
                    />
                </div>

                {/* Submit / Cancel Buttons */}
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                    {isEditing && (
                        <button
                            type="button"
                            onClick={handleCancel}
                            className="w-full sm:w-auto px-6 min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer transition"
                        >
                            Cancel Edit
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={loading}
                        className={`w-full sm:w-auto px-8 min-h-[46px] rounded-xl text-white text-sm font-semibold cursor-pointer transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed ${isEditing ? 'bg-amber-500 hover:bg-amber-600' : 'bg-brand-600 hover:bg-brand-700'
                            }`}
                    >
                        {loading
                            ? isEditing
                                ? 'Updating Investment...'
                                : 'Submitting Investment...'
                            : isEditing
                                ? 'Update Investment'
                                : 'Submit Investment'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default InvestmentForm;