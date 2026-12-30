import React, { useState, useEffect, useRef } from 'react';
import useDraftState, { clearDraft } from '../../../../../hooks/useDraftState';
import useCan from '../../../../../hooks/useCan';
import { highlightField } from '../../../../../hooks/fieldHighlight';
import { FiTrendingUp, FiEdit3, FiCalendar, FiCheck, FiX } from 'react-icons/fi';
import { inputCls, labelCls } from '../../Product/ProductUi';

const INCOME_TYPES = [
    { value: 'Inside', on: 'border-teal-300 bg-teal-50 text-teal-700 ring-2 ring-teal-100' },
    { value: 'Outside', on: 'border-orange-300 bg-orange-50 text-orange-700 ring-2 ring-orange-100' },
];

const ACCOUNT_TYPES = [
    { value: 'Cash', on: 'border-emerald-300 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-100' },
    { value: 'Bank', on: 'border-indigo-300 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100' },
    { value: 'Mobile Banking', on: 'border-amber-300 bg-amber-50 text-amber-700 ring-2 ring-amber-100' },
];

const readOnlyCls = `${inputCls} !bg-slate-50 cursor-not-allowed`;

const IncomeForm = ({
    fetchIncomes,
    setShowForm,
    editingIncome,
    setEditingIncome,
    showToast,
    scrollToTable,
}) => {
    // আজকের ডেট ফরম্যাট (যেমন: "01 Sep 2026")
    const getFormattedToday = () => {
        const today = new Date();
        return today.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    const emptyForm = {
        incomeType: 'Inside',
        incomeCategory: '',
        date: getFormattedToday(),
        accountType: '',
        bankName: '',
        accountNumber: '',
        accountBranch: '',
        accountName: '',
        amount: '',
        note: '',
    };

    const draftKey = editingIncome?._id ? `incomeForm:${editingIncome._id}` : 'incomeForm:new';
    const [formData, setFormData] = useDraftState(draftKey, () =>
        editingIncome
            ? {
                incomeType: editingIncome.incomeType || 'Inside',
                incomeCategory: editingIncome.incomeCategory || '',
                date: editingIncome.date || getFormattedToday(),
                accountType: editingIncome.accountType || '',
                bankName: editingIncome.bankName || '',
                accountNumber: editingIncome.accountNumber || '',
                accountBranch: editingIncome.accountBranch || '',
                accountName: editingIncome.accountName || '',
                amount: editingIncome.amount ?? '',
                note: editingIncome.note || '',
            }
            : emptyForm
    );
    const [loading, setLoading] = useState(false);
    const { canAdd, canEdit } = useCan('account_income');
    const [investments, setInvestments] = useState([]);

    const dateInputRef = useRef(null);

    // Investment API থেকে ব্যাংক বা অ্যাকাউন্ট ডেটা ফেচ করা
    useEffect(() => {
        const fetchInvestments = async () => {
            try {
                const res = await fetch('http://localhost:5000/investment');
                const data = await res.json();
                setInvestments(data);
            } catch (error) {
                console.error('Error fetching investments:', error);
            }
        };

        fetchInvestments();
    }, []);

    // ইউনিক ইনভয়েস নম্বর (যেমন: 260901035526)
    const generateInvoiceNumber = () => {
        const now = new Date();
        const yy = String(now.getFullYear()).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        return `${yy}${mm}${dd}${hh}${min}${ss}`;
    };

    const openPicker = () => {
        try {
            dateInputRef.current?.showPicker?.();
        } catch (e) {
            /* পুরনো browser এ native click ই কাজ করে */
        }
    };

    // ক্যালেন্ডার থেকে ডেট সিলেক্ট করলে ফরম্যাট হয়ে যাবে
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
            setFormData((prev) => ({
                ...prev,
                date: formatted,
            }));
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({
            ...formData,
            [name]: value,
        });
    };

    // অ্যাকাউন্ট টাইপ পরিবর্তন করলে আগের অতিরিক্ত ফিল্ড ক্লিয়ার
    const handleAccountTypeChange = (value) => {
        if (formData.accountType === value) return;
        setFormData({
            ...formData,
            accountType: value,
            bankName: '',
            accountNumber: '',
            accountBranch: '',
            accountName: '',
        });
    };

    // ব্যাংক অ্যাকাউন্ট সিলেক্ট করলে অটো ফিলআপ
    const handleBankSelectChange = (e) => {
        const selectedId = e.target.value;
        const matched = investments.find((item) => item._id === selectedId);
        setFormData({
            ...formData,
            bankName: matched?.bankName || '',
            accountNumber: matched?.accountNumber || '',
            accountBranch: matched?.accountBranch || '',
        });
    };

    // মোবাইল ব্যাংকিং সিলেক্ট করলে অটো ফিলআপ
    const handleMobileBankingSelectChange = (e) => {
        const selectedId = e.target.value;
        const matched = investments.find((item) => item._id === selectedId);
        setFormData({
            ...formData,
            accountName: matched?.accountName || '',
            accountNumber: matched?.accountNumber || '',
        });
    };

    const handleCancel = () => {
        clearDraft(draftKey);
        setEditingIncome(null);
        setShowForm(false);
        if (scrollToTable) {
            scrollToTable();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!((editingIncome && editingIncome._id) ? canEdit : canAdd)) {
            showToast('আপনার Add / Edit করার অনুমতি নেই!', 'error');
            return;
        }
        if (loading) return;

        if (!formData.accountType) {
            showToast('Account Type select করুন', 'error');
            highlightField(document.getElementById('income-account-type'));
            return;
        }

        setLoading(true);

        const isEditingNow = Boolean(editingIncome && editingIncome._id);

        const finalData = {
            incomeType: formData.incomeType || 'Inside',
            incomeCategory: formData.incomeCategory,
            date: formData.date,
            accountType: formData.accountType,
            amount: Number(formData.amount),
            note: formData.note,
            bankName: '',
            accountNumber: '',
            accountBranch: '',
            accountName: '',
            invoiceNumber: isEditingNow && editingIncome.invoiceNumber
                ? editingIncome.invoiceNumber
                : generateInvoiceNumber(),
        };

        if (formData.accountType === 'Bank') {
            finalData.bankName = formData.bankName;
            finalData.accountNumber = formData.accountNumber;
            finalData.accountBranch = formData.accountBranch;
        } else if (formData.accountType === 'Mobile Banking') {
            finalData.accountName = formData.accountName;
            finalData.accountNumber = formData.accountNumber;
        }

        const url = isEditingNow
            ? `http://localhost:5000/income/${editingIncome._id}`
            : 'http://localhost:5000/income';
        const method = isEditingNow ? 'PUT' : 'POST';

        try {
            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(finalData),
            });

            if (response.ok) {
                showToast(isEditingNow ? 'Income updated successfully!' : 'Income added successfully!', 'success');

                if (fetchIncomes) {
                    await fetchIncomes();
                }

                clearDraft(draftKey);
                setEditingIncome(null);
                setShowForm(false);

                if (scrollToTable) {
                    scrollToTable();
                }
            } else {
                const d = await response.json().catch(() => ({}));
                showToast(d.message || (isEditingNow ? 'Failed to update income!' : 'Something went wrong, please try again.'), 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            showToast('Failed to connect to the server.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const isEditing = Boolean(editingIncome && editingIncome._id);

    const bankInvestments = investments.filter((item) => item.accountType === 'Bank');
    const mobileInvestments = investments.filter((item) => item.accountType === 'Mobile Banking');

    return (
        <div className="relative">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-white ${isEditing ? 'bg-amber-500' : 'bg-brand-600'
                            }`}
                    >
                        {isEditing ? <FiEdit3 size={17} /> : <FiTrendingUp size={17} />}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-800 truncate">
                        {isEditing ? 'Edit Income Record' : 'New Income Record'}
                    </h3>
                </div>
                {isEditing && (
                    <button
                        type="button"
                        onClick={handleCancel}
                        className="shrink-0 flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 h-9 rounded-full cursor-pointer"
                    >
                        <FiX /> Cancel Edit
                    </button>
                )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
                {/* Income Type */}
                <div>
                    <label className={labelCls}>
                        Income Type <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2 sm:max-w-md">
                        {INCOME_TYPES.map((t) => {
                            const active = (formData.incomeType || 'Inside') === t.value;
                            return (
                                <button
                                    key={t.value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => setFormData({ ...formData, incomeType: t.value })}
                                    className={`flex items-center justify-center min-h-[44px] rounded-xl border text-sm font-semibold cursor-pointer transition ${active ? t.on : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                        }`}
                                >
                                    {t.value}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Category / Date / Amount */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                        <label className={labelCls}>
                            Income Category <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            name="incomeCategory"
                            value={formData.incomeCategory}
                            onChange={handleChange}
                            required
                            placeholder="Enter income category"
                            className={inputCls}
                        />
                    </div>

                    <div>
                        <label className={labelCls}>
                            Date <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                            <div className={`${inputCls} flex items-center justify-between gap-2 ${formData.date ? '' : 'text-slate-400'}`}>
                                <span className="truncate">{formData.date || 'Select date'}</span>
                                <FiCalendar className="text-slate-400 shrink-0" size={14} />
                            </div>
                            <input
                                ref={dateInputRef}
                                type="date"
                                onClick={openPicker}
                                onChange={handleDateChange}
                                aria-label="Select date"
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                        </div>
                    </div>

                    <div className="sm:col-span-2 lg:col-span-1">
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
                                    if (/^\d*\.?\d{0,2}$/.test(e.target.value)) {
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
                    <div id="income-account-type" tabIndex={-1} className="grid grid-cols-3 gap-2 sm:max-w-xl rounded-xl outline-none">
                        {ACCOUNT_TYPES.map((t) => {
                            const active = formData.accountType === t.value;
                            return (
                                <button
                                    key={t.value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => handleAccountTypeChange(t.value)}
                                    className={`flex items-center justify-center text-center px-1 min-h-[44px] rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition ${active ? t.on : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                        }`}
                                >
                                    {t.value}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Bank Fields */}
                {formData.accountType === 'Bank' && (
                    <div className="space-y-4 p-3 sm:p-4 rounded-2xl border border-indigo-100 bg-indigo-50/40">
                        <div>
                            <label className={labelCls}>
                                Select Bank Account <span className="text-rose-500">*</span>
                            </label>
                            <select
                                value={
                                    bankInvestments.find(
                                        (inv) =>
                                            inv.bankName === formData.bankName &&
                                            inv.accountNumber === formData.accountNumber &&
                                            inv.accountBranch === formData.accountBranch
                                    )?._id || ''
                                }
                                onChange={handleBankSelectChange}
                                required
                                className={`${inputCls} cursor-pointer`}
                            >
                                <option value="" disabled>Select saved bank account</option>
                                {bankInvestments.map((inv) => (
                                    <option key={inv._id} value={inv._id}>
                                        {inv.bankName} - {inv.accountNumber} ({inv.accountBranch})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className={labelCls}>Bank Name</label>
                                <input type="text" name="bankName" value={formData.bankName} readOnly required placeholder="e.g. City Bank" className={readOnlyCls} />
                            </div>
                            <div>
                                <label className={labelCls}>Account Number</label>
                                <input type="text" name="accountNumber" value={formData.accountNumber} readOnly required placeholder="Account no" className={readOnlyCls} />
                            </div>
                            <div>
                                <label className={labelCls}>Account Branch</label>
                                <input type="text" name="accountBranch" value={formData.accountBranch} readOnly required placeholder="e.g. Gulshan Branch" className={readOnlyCls} />
                            </div>
                        </div>
                    </div>
                )}

                {/* Mobile Banking Fields */}
                {formData.accountType === 'Mobile Banking' && (
                    <div className="space-y-4 p-3 sm:p-4 rounded-2xl border border-amber-100 bg-amber-50/40">
                        <div>
                            <label className={labelCls}>
                                Select Mobile Account <span className="text-rose-500">*</span>
                            </label>
                            <select
                                value={
                                    mobileInvestments.find(
                                        (inv) =>
                                            inv.accountName === formData.accountName &&
                                            inv.accountNumber === formData.accountNumber
                                    )?._id || ''
                                }
                                onChange={handleMobileBankingSelectChange}
                                required
                                className={`${inputCls} cursor-pointer`}
                            >
                                <option value="" disabled>Select saved mobile account</option>
                                {mobileInvestments.map((inv) => (
                                    <option key={inv._id} value={inv._id}>
                                        {inv.accountName} - {inv.accountNumber}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className={labelCls}>Account Name</label>
                                <input type="text" name="accountName" value={formData.accountName} readOnly required placeholder="e.g. bKash / Nagad" className={readOnlyCls} />
                            </div>
                            <div>
                                <label className={labelCls}>Account Number</label>
                                <input type="text" name="accountNumber" value={formData.accountNumber} readOnly required placeholder="Mobile number" className={readOnlyCls} />
                            </div>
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

                {/* Buttons */}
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
                        className={`w-full sm:w-auto px-8 min-h-[46px] rounded-xl text-white text-sm font-semibold cursor-pointer transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${isEditing ? 'bg-amber-500 hover:bg-amber-600' : 'bg-brand-600 hover:bg-brand-700'
                            }`}
                    >
                        <FiCheck className="w-4 h-4" />
                        {loading
                            ? isEditing
                                ? 'Updating Income...'
                                : 'Submitting Income...'
                            : isEditing
                                ? 'Update Income'
                                : 'Submit Income'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default IncomeForm;