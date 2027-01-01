// TransferForm.jsx
import React, { useState, useEffect, useRef } from 'react';
import useDraftState, { clearDraft } from '../../../../../hooks/useDraftState';
import useCan from '../../../../../hooks/useCan';
import { highlightField } from '../../../../../hooks/fieldHighlight';
import { FiRepeat, FiEdit3, FiCalendar, FiCheck, FiX, FiArrowRight, FiArrowDown } from 'react-icons/fi';
import { inputCls, labelCls } from '../../Product/ProductUi';
import { fetchAccountBalance } from '../AccountBalance';

const SOURCE_TYPES = [
    { value: 'Cash', on: 'border-emerald-300 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-100' },
    { value: 'Mobile Banking', on: 'border-amber-300 bg-amber-50 text-amber-700 ring-2 ring-amber-100' },
    { value: 'Bank', on: 'border-indigo-300 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100' },
];

const readOnlyCls = `${inputCls} !bg-slate-50 cursor-not-allowed`;

const TransferForm = ({
    showToast,
    fetchTransfers,
    setShowForm,
    editingTransfer,
    setEditingTransfer,
    scrollToTable,
}) => {
    const isEditing = Boolean(editingTransfer && editingTransfer._id);

    // আজকের ডেট ফরম্যাট (যেমন: "03 Sep 2026")
    const getFormattedToday = () => {
        const today = new Date();
        return today.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    const draftKey = editingTransfer?._id ? `transferForm:${editingTransfer._id}` : 'transferForm:new';
    const [formData, setFormData] = useDraftState(draftKey, () =>
        editingTransfer
            ? {
                transferFrom: editingTransfer.transferFrom || '',
                transferTo: editingTransfer.transferTo || '',
                date: editingTransfer.date || getFormattedToday(),
                fromAccount: editingTransfer.fromAccount || '',
                toAccount: editingTransfer.toAccount || '',
                amount: editingTransfer.amount || '',
                note: editingTransfer.note || '',
            }
            : {
                transferFrom: '',
                transferTo: '',
                date: getFormattedToday(),
                fromAccount: '',
                toAccount: '',
                amount: '',
                note: '',
            }
    );

    const [loading, setLoading] = useState(false);
    const { canAdd, canEdit } = useCan('account_transfer');
    const [accounts, setAccounts] = useState([]);
    const [allInvestments, setAllInvestments] = useState([]);
    const [adjustments, setAdjustments] = useState([]);
    const [incomes, setIncomes] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [routeExpenses, setRouteExpenses] = useState([]);
    const [transfers, setTransfers] = useState([]);
    const dateInputRef = useRef(null);

    // Accounts + balance সংক্রান্ত সব ডেটা ফেচ
    useEffect(() => {
        const fetchAccounts = async () => {
            try {
                const [invRes, adjRes, incomeRes, expenseRes, routeExpenseRes, transferRes] = await Promise.all([
                    fetch('http://localhost:5000/investment'),
                    fetch('http://localhost:5000/adjustment'),
                    fetch('http://localhost:5000/income'),
                    fetch('http://localhost:5000/expense'),
                    fetch('http://localhost:5000/routeExpense'),
                    fetch('http://localhost:5000/transfer'),
                ]);

                const data = invRes.ok ? await invRes.json() : [];
                const adjData = adjRes.ok ? await adjRes.json() : [];
                const incomeData = incomeRes.ok ? await incomeRes.json() : [];
                const expenseData = expenseRes.ok ? await expenseRes.json() : [];
                const routeExpenseData = routeExpenseRes.ok ? await routeExpenseRes.json() : [];
                const transferData = transferRes.ok ? await transferRes.json() : [];

                const uniqueAccounts = data.reduce((acc, current) => {
                    const x = acc.find(
                        (item) =>
                            item.accountType === current.accountType &&
                            item.accountName === current.accountName &&
                            item.accountNumber === current.accountNumber &&
                            item.bankName === current.bankName
                    );
                    return x ? acc : acc.concat([current]);
                }, []);

                setAccounts(uniqueAccounts);
                setAllInvestments(Array.isArray(data) ? data : []);
                setAdjustments(Array.isArray(adjData) ? adjData : []);
                setIncomes(Array.isArray(incomeData) ? incomeData : []);
                setExpenses(Array.isArray(expenseData) ? expenseData : []);
                setRouteExpenses(Array.isArray(routeExpenseData) ? routeExpenseData : []);
                setTransfers(Array.isArray(transferData) ? transferData : []);
            } catch (error) {
                console.error('Failed to fetch accounts:', error);
            }
        };

        fetchAccounts();
    }, []);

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
        setFormData((prev) => {
            const updated = { ...prev, [name]: value };

            if (name === 'transferFrom') {
                updated.fromAccount = value === 'Cash' ? 'Cash' : '';

                if (value === 'Cash' && prev.transferTo === 'Cash') {
                    updated.transferTo = '';
                    updated.toAccount = '';
                }
            }

            if (name === 'transferTo') {
                updated.toAccount = value === 'Cash' ? 'Cash' : '';
            }

            if (name === 'fromAccount' && value === prev.toAccount && value !== 'Cash') {
                updated.toAccount = '';
            }

            return updated;
        });
    };

    // Type button click handlers (select এর বদলে)
    const handleFromTypeClick = (value) => {
        if (formData.transferFrom === value) return;
        handleChange({ target: { name: 'transferFrom', value } });
    };

    const handleToTypeClick = (value) => {
        if (formData.transferTo === value) return;
        handleChange({ target: { name: 'transferTo', value } });
    };

    // Account label
    const getAccountLabel = (acc) => {
        if (acc.accountType === 'Cash') return 'Cash';
        if (acc.accountType === 'Mobile Banking') {
            return `${acc.accountName} (${acc.accountNumber})`;
        }
        if (acc.accountType === 'Bank') {
            return `${acc.bankName} - ${acc.accountNumber} (${acc.accountBranch || 'Main'})`;
        }
        return acc.accountNumber || acc.accountType;
    };

    const getCategory = (accountType = '') => {
        const type = accountType.toLowerCase();
        if (type.includes('cash')) return 'cash';
        if (type.includes('mobile')) return 'mobile';
        if (type.includes('bank')) return 'bank';
        return 'others';
    };

    // AccountBalance পেজের সাথে মিলিয়ে account key
    const getAccountKey = (item) => {
        const accountName = item.accountName || item.bankName || 'N/A';
        const accountNumber = item.accountNumber || '';
        const accountBranch = item.accountBranch || '';
        return `${accountName}||${accountNumber}||${accountBranch}`;
    };

    const getRemainingInvestment = (investment) => {
        const relatedAdjustments = adjustments.filter((adj) => adj.adjustmentID === investment._id);
        const totalDeposit = relatedAdjustments
            .filter((adj) => adj.mode === 'Deposit')
            .reduce((sum, adj) => sum + Number(adj.amount || 0), 0);
        const totalWithdraw = relatedAdjustments
            .filter((adj) => adj.mode === 'Withdraw')
            .reduce((sum, adj) => sum + Number(adj.amount || 0), 0);
        return Number(investment.amount || 0) + totalDeposit - totalWithdraw;
    };

    const resolveTransferKey = (transferType, transferLabel) => {
        if (transferLabel === 'Cash') {
            const cashAcc = allInvestments.find((a) => getCategory(a.accountType) === 'cash');
            return cashAcc ? getAccountKey(cashAcc) : 'N/A||||';
        }
        const acc = allInvestments.find((a) => a.accountType === transferType && getAccountLabel(a) === transferLabel);
        return acc ? getAccountKey(acc) : null;
    };

    const getAccountBalance = (type, label) => {
        if (!type || !label) return 0;

        const matchedKey = resolveTransferKey(type, label);
        if (!matchedKey) return 0;

        let balance = 0;

        allInvestments.forEach((inv) => {
            if (getAccountKey(inv) === matchedKey) balance += getRemainingInvestment(inv);
        });

        incomes.forEach((item) => {
            if (getAccountKey(item) === matchedKey) balance += Number(item.amount) || 0;
        });

        expenses.forEach((item) => {
            if (getAccountKey(item) === matchedKey) balance -= Number(item.amount) || 0;
        });

        routeExpenses.forEach((item) => {
            if (getAccountKey(item) === matchedKey) balance -= Number(item.amount) || 0;
        });

        transfers.forEach((item) => {
            // Edit মোডে থাকা transfer টা বাদ, কারণ সেটার effect আগে থেকেই ধরা আছে
            if (editingTransfer && item._id === editingTransfer._id) return;

            const amt = Number(item.amount) || 0;

            const fromKey = resolveTransferKey(item.transferFrom, item.fromAccount);
            if (fromKey && fromKey === matchedKey) balance -= amt;

            const toKey = resolveTransferKey(item.transferTo, item.toAccount);
            if (toKey && toKey === matchedKey) balance += amt;
        });

        return balance;
    };

    const handleCancelEdit = () => {
        clearDraft(draftKey);
        setEditingTransfer(null);
        setShowForm(false);
        if (scrollToTable) {
            scrollToTable();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!((editingTransfer && editingTransfer._id) ? canEdit : canAdd)) {
            showToast('আপনার Add / Edit করার অনুমতি নেই!', 'error');
            return;
        }
        if (loading) return;

        const form = e.target;

        // Selected "From" account এ পর্যাপ্ত ব্যালেন্স আছে কিনা চেক
        const fromObj =
            formData.transferFrom === 'Cash'
                ? {}
                : allInvestments.find((a) => a.accountType === formData.transferFrom && getAccountLabel(a) === formData.fromAccount);
        if (!fromObj) {
            showToast('From account পাওয়া যায়নি!', 'error');
            highlightField(form.elements.fromAccount);
            return;
        }
        setLoading(true);
        let availableBalance;
        try {
            availableBalance = await fetchAccountBalance(fromObj, null, null, { transferId: editingTransfer?._id });
        } catch (error) {
            setLoading(false);
            return;
        }
        if (Number(formData.amount) > availableBalance) {
            setLoading(false);
            showToast('Insufficient balance in the selected account!', 'error');
            highlightField(form.elements.amount);
            return;
        }

        const finalData = { ...formData };

        const url = isEditing
            ? `http://localhost:5000/transfer/${editingTransfer._id}`
            : 'http://localhost:5000/transfer';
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
                showToast(isEditing ? 'Transfer updated successfully!' : 'Transfer created successfully!', 'success');

                if (fetchTransfers) {
                    await fetchTransfers();
                }

                clearDraft(draftKey);
                setEditingTransfer(null);
                setShowForm(false);

                if (scrollToTable) {
                    scrollToTable();
                }
            } else {
                const d = await response.json().catch(() => ({}));
showToast(d.message || (isEditing ? 'Failed to update transfer!' : 'Something went wrong, please try again.'), 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            showToast('Failed to connect to the server.', 'error');
        } finally {
            setLoading(false);
        }
    };

    // From / To account list
    const fromAccountList = accounts.filter((acc) => acc.accountType === formData.transferFrom);
    const toAccountList = accounts.filter((acc) => {
        if (acc.accountType !== formData.transferTo) return false;
        if (formData.transferFrom === formData.transferTo) {
            return (
                JSON.stringify(acc) !==
                JSON.stringify(
                    accounts.find(
                        (a) => getAccountLabel(a) === formData.fromAccount && a.accountType === formData.transferFrom
                    )
                )
            );
        }
        return true;
    });

    const areTransferDropdownsEmpty = !formData.transferFrom || !formData.transferTo;

    return (
        <div className="relative">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-white ${isEditing ? 'bg-amber-500' : 'bg-indigo-600'
                            }`}
                    >
                        {isEditing ? <FiEdit3 size={17} /> : <FiRepeat size={17} />}
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-lg sm:text-xl font-bold text-slate-800 truncate">
                            {isEditing ? 'Edit Transfer Information' : 'New Balance Transfer'}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">Fill out the essential transfer details below</p>
                    </div>
                </div>
                {isEditing && (
                    <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="shrink-0 flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 h-9 rounded-full cursor-pointer"
                    >
                        <FiX /> Cancel Edit
                    </button>
                )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
                {/* Transfer From / To */}
                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 md:gap-4 items-start">
                    <div>
                        <label className={labelCls}>
                            Transfer From <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {SOURCE_TYPES.map((t) => {
                                const active = formData.transferFrom === t.value;
                                return (
                                    <button
                                        key={t.value}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => handleFromTypeClick(t.value)}
                                        className={`flex items-center justify-center text-center px-1 min-h-[44px] rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition ${active ? t.on : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                            }`}
                                    >
                                        {t.value}
                                    </button>
                                );
                            })}
                        </div>
                        <input
                            tabIndex={-1}
                            aria-hidden="true"
                            required
                            value={formData.transferFrom}
                            onChange={() => { }}
                            className="sr-only"
                        />
                    </div>

                    <div className="flex justify-center md:pt-7">
                        <span className="w-9 h-9 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FiArrowDown className="w-4 h-4 md:hidden" />
                            <FiArrowRight className="w-4 h-4 hidden md:block" />
                        </span>
                    </div>

                    <div className={!formData.transferFrom ? 'opacity-50' : ''}>
                        <label className={labelCls}>
                            Transfer To <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {SOURCE_TYPES.map((t) => {
                                const active = formData.transferTo === t.value;
                                const blocked = !formData.transferFrom || (t.value === 'Cash' && formData.transferFrom === 'Cash');
                                return (
                                    <button
                                        key={t.value}
                                        type="button"
                                        disabled={blocked}
                                        aria-pressed={active}
                                        onClick={() => handleToTypeClick(t.value)}
                                        className={`flex items-center justify-center text-center px-1 min-h-[44px] rounded-xl border text-xs sm:text-sm font-semibold transition ${blocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                                            } ${active ? t.on : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}
                                    >
                                        {t.value}
                                    </button>
                                );
                            })}
                        </div>
                        <input
                            tabIndex={-1}
                            aria-hidden="true"
                            required
                            value={formData.transferTo}
                            onChange={() => { }}
                            className="sr-only"
                        />
                    </div>
                </div>

                {/* From Account / To Account */}
                <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 transition-opacity duration-200 ${areTransferDropdownsEmpty ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
                    <div>
                        <label className={labelCls}>
                            From Account <span className="text-rose-500">*</span>
                        </label>
                        {formData.transferFrom === 'Cash' ? (
                            <input type="text" name="fromAccount" value="Cash" disabled className={readOnlyCls} />
                        ) : (
                            <select
                                name="fromAccount"
                                value={formData.fromAccount}
                                onChange={handleChange}
                                disabled={areTransferDropdownsEmpty}
                                required
                                className={`${inputCls} cursor-pointer`}
                            >
                                <option value="" disabled>Select from account</option>
                                {fromAccountList.map((acc, index) => {
                                    const label = getAccountLabel(acc);
                                    return (
                                        <option key={index} value={label}>{label}</option>
                                    );
                                })}
                            </select>
                        )}
                    </div>

                    <div>
                        <label className={labelCls}>
                            To Account <span className="text-rose-500">*</span>
                        </label>
                        {formData.transferTo === 'Cash' ? (
                            <input type="text" name="toAccount" value="Cash" disabled className={readOnlyCls} />
                        ) : (
                            <select
                                name="toAccount"
                                value={formData.toAccount}
                                onChange={handleChange}
                                disabled={areTransferDropdownsEmpty}
                                required
                                className={`${inputCls} cursor-pointer`}
                            >
                                <option value="" disabled>Select to account</option>
                                {toAccountList.map((acc, index) => {
                                    const label = getAccountLabel(acc);
                                    return (
                                        <option key={index} value={label}>{label}</option>
                                    );
                                })}
                            </select>
                        )}
                    </div>
                </div>

                {/* Date / Amount / Note */}
                <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 transition-opacity duration-200 ${areTransferDropdownsEmpty ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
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
                                disabled={areTransferDropdownsEmpty}
                                onClick={openPicker}
                                onChange={handleDateChange}
                                aria-label="Select date"
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                        </div>
                    </div>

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
                                    if (/^\d*\.?\d{0,2}$/.test(e.target.value)) {
                                        handleChange(e);
                                    }
                                }}
                                disabled={areTransferDropdownsEmpty}
                                required
                                placeholder="0.00"
                                step="0.01"
                                min="0"
                                className={`${inputCls} pl-8 font-semibold`}
                            />
                        </div>
                    </div>

                    <div className="sm:col-span-2 lg:col-span-1">
                        <label className={labelCls}>Note</label>
                        <input
                            type="text"
                            name="note"
                            value={formData.note}
                            onChange={handleChange}
                            disabled={areTransferDropdownsEmpty}
                            placeholder="Optional note or description"
                            className={inputCls}
                        />
                    </div>
                </div>

                {/* Buttons */}
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                    {isEditing && (
                        <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="w-full sm:w-auto px-6 min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer transition"
                        >
                            Cancel Edit
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={loading || areTransferDropdownsEmpty}
                        className={`w-full sm:w-auto px-8 min-h-[46px] rounded-xl text-white text-sm font-semibold cursor-pointer transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${isEditing ? 'bg-amber-500 hover:bg-amber-600' : 'bg-indigo-600 hover:bg-indigo-700'
                            }`}
                    >
                        <FiCheck className="w-4 h-4" />
                        {loading
                            ? isEditing
                                ? 'Updating Transfer...'
                                : 'Processing Transfer...'
                            : isEditing
                                ? 'Update Transfer'
                                : 'Transfer'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default TransferForm;