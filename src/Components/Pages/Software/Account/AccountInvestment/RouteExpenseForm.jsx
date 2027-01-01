// RouteExpenseForm.jsx
import React, { useState, useEffect, useRef } from 'react';
import useDraftState, { clearDraft } from '../../../../../hooks/useDraftState';
import useCan from '../../../../../hooks/useCan';
import { highlightField } from '../../../../../hooks/fieldHighlight';
import { FiNavigation, FiEdit3, FiCalendar, FiCheck, FiX } from 'react-icons/fi';
import { inputCls, labelCls } from '../../Product/ProductUi';
// NOTE: PurchaseUi er path tomar folder structure onujayi thik kore nio
import { ComboField } from '../../Purchase/PurchaseUi';
import { fetchAccountBalance } from '../AccountBalance';

const EXPENSE_TYPES = [
    { value: 'Inside', on: 'border-teal-300 bg-teal-50 text-teal-700 ring-2 ring-teal-100' },
    { value: 'Outside', on: 'border-orange-300 bg-orange-50 text-orange-700 ring-2 ring-orange-100' },
];

const ACCOUNT_TYPES = [
    { value: 'Cash', on: 'border-emerald-300 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-100' },
    { value: 'Bank', on: 'border-indigo-300 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100' },
    { value: 'Mobile Banking', on: 'border-amber-300 bg-amber-50 text-amber-700 ring-2 ring-amber-100' },
];

const readOnlyCls = `${inputCls} !bg-slate-50 cursor-not-allowed`;

const RouteExpenseForm = ({
    fetchRouteExpenses,
    setShowForm,
    editingRouteExpense,
    setEditingRouteExpense,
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
        routeExpenseType: 'Inside',
        dailyStatementCollection: '',
        deliveredBy: '',
        deliveredById: '',
        routeName: '',
        routeExpenseCategory: '',
        date: getFormattedToday(),
        accountType: '',
        bankName: '',
        accountNumber: '',
        accountBranch: '',
        accountName: '',
        amount: '',
        note: '',
    };

    const draftKey = editingRouteExpense?._id ? `routeExpenseForm:${editingRouteExpense._id}` : 'routeExpenseForm:new';
    const [formData, setFormData] = useDraftState(draftKey, () =>
        editingRouteExpense
            ? {
                routeExpenseType: editingRouteExpense.routeExpenseType || 'Inside',
                dailyStatementCollection: editingRouteExpense.dailyStatementCollection || '',
                deliveredBy: editingRouteExpense.deliveredBy || '',
                deliveredById: editingRouteExpense.deliveredById || '',
                routeName: editingRouteExpense.routeName || '',
                routeExpenseCategory: editingRouteExpense.routeExpenseCategory || '',
                date: editingRouteExpense.date || getFormattedToday(),
                accountType: editingRouteExpense.accountType || '',
                bankName: editingRouteExpense.bankName || '',
                accountNumber: editingRouteExpense.accountNumber || '',
                accountBranch: editingRouteExpense.accountBranch || '',
                accountName: editingRouteExpense.accountName || '',
                amount: editingRouteExpense.amount ?? '',
                note: editingRouteExpense.note || '',
            }
            : emptyForm
    );
    const [loading, setLoading] = useState(false);
    const { canAdd, canEdit } = useCan('account_route_expense');
    const [investments, setInvestments] = useState([]);
    const [deliveryMen, setDeliveryMen] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [adjustments, setAdjustments] = useState([]);
    const [allIncomes, setAllIncomes] = useState([]);
    const [allExpenses, setAllExpenses] = useState([]);
    const [allRouteExpenses, setAllRouteExpenses] = useState([]);
    const [allTransfers, setAllTransfers] = useState([]);

    const dateInputRef = useRef(null);

    // Investment + Balance সংক্রান্ত সব ডেটা ফেচ করা (Account Balance check করার জন্য)
    useEffect(() => {
        const fetchInvestments = async () => {
            try {
                const [invRes, adjRes, incomeRes, expenseRes, routeExpenseRes, transferRes] = await Promise.all([
                    fetch('http://localhost:5000/investment'),
                    fetch('http://localhost:5000/adjustment'),
                    fetch('http://localhost:5000/income'),
                    fetch('http://localhost:5000/expense'),
                    fetch('http://localhost:5000/routeExpense'),
                    fetch('http://localhost:5000/transfer'),
                ]);
                const data = await invRes.json();
                const adjData = await adjRes.json();
                const incomeData = await incomeRes.json();
                const expenseData = await expenseRes.json();
                const routeExpenseData = await routeExpenseRes.json();
                const transferData = await transferRes.json();

                setInvestments(data);
                setAdjustments(Array.isArray(adjData) ? adjData : []);
                setAllIncomes(Array.isArray(incomeData) ? incomeData : []);
                setAllExpenses(Array.isArray(expenseData) ? expenseData : []);
                setAllRouteExpenses(Array.isArray(routeExpenseData) ? routeExpenseData : []);
                setAllTransfers(Array.isArray(transferData) ? transferData : []);
            } catch (error) {
                console.error('Error fetching investments:', error);
            }
        };

        fetchInvestments();
    }, []);

    // Active Delivery Man (Delivered By ফিল্ডের জন্য)
    useEffect(() => {
        const fetchDeliveryMen = async () => {
            try {
                const res = await fetch('http://localhost:5000/user');
                const data = await res.json();
                setDeliveryMen(data.filter((user) => user.role === 'Delivery Man' && user.isActive === true));
            } catch (error) {
                console.error('Error fetching delivery men:', error);
            }
        };

        fetchDeliveryMen();
    }, []);

    // Active Route (Route Name ফিল্ডের জন্য)
    useEffect(() => {
        const fetchRoutes = async () => {
            try {
                const res = await fetch('http://localhost:5000/route');
                const data = await res.json();
                setRoutes(data.filter((route) => route.isActive === true));
            } catch (error) {
                console.error('Error fetching routes:', error);
            }
        };

        fetchRoutes();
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

    // accountType কে normalize করে cash/mobile/bank ক্যাটাগরিতে ভাগ করা (AccountBalance পেজের সাথে মিলিয়ে)
    const getCategory = (accountType = '') => {
        const type = accountType.toLowerCase();
        if (type.includes('cash')) return 'cash';
        if (type.includes('mobile')) return 'mobile';
        if (type.includes('bank')) return 'bank';
        return 'others';
    };

    // AccountBalance পেজের ensureKey এর সাথে মিলিয়ে account key বানানো
    const buildAccountKey = (item) => {
        const accountName = item.accountName || item.bankName || 'N/A';
        const accountNumber = item.accountNumber || '';
        const accountBranch = item.accountBranch || '';
        return `${accountName}||${accountNumber}||${accountBranch}`;
    };

    // Transfer এর label এর সাথে investment মিলানোর জন্য
    const getAccountLabelForTransfer = (acc) => {
        if (acc.accountType === 'Cash') return 'Cash';
        if (acc.accountType === 'Mobile Banking') {
            return `${acc.accountName} (${acc.accountNumber})`;
        }
        if (acc.accountType === 'Bank') {
            return `${acc.bankName} - ${acc.accountNumber} (${acc.accountBranch || 'Main'})`;
        }
        return acc.accountNumber || acc.accountType;
    };

    const resolveTransferAccountKey = (type, label) => {
        if (label === 'Cash') {
            const cashAcc = investments.find((inv) => getCategory(inv.accountType) === 'cash');
            return cashAcc ? buildAccountKey(cashAcc) : 'N/A||||';
        }
        const acc = investments.find((inv) => inv.accountType === type && getAccountLabelForTransfer(inv) === label);
        return acc ? buildAccountKey(acc) : null;
    };

    // একটা investment এর remaining amount (Deposit/Withdraw ধরে)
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

    // বর্তমান ফর্মে সিলেক্ট করা account এর key বের করা
    const getSelectedAccountKey = () => {
        if (formData.accountType === 'Cash') {
            return 'N/A||||';
        }
        if (formData.accountType === 'Bank') {
            const accountName = formData.bankName || 'N/A';
            return `${accountName}||${formData.accountNumber || ''}||${formData.accountBranch || ''}`;
        }
        if (formData.accountType === 'Mobile Banking') {
            const accountName = formData.accountName || 'N/A';
            return `${accountName}||${formData.accountNumber || ''}||`;
        }
        return null;
    };

    // নির্দিষ্ট account key এর বর্তমান remaining balance
    const getAccountBalance = (targetKey) => {
        if (!targetKey) return 0;

        let balance = 0;

        investments.forEach((inv) => {
            if (buildAccountKey(inv) === targetKey) balance += getRemainingInvestment(inv);
        });

        allIncomes.forEach((item) => {
            if (buildAccountKey(item) === targetKey) balance += Number(item.amount) || 0;
        });

        allExpenses.forEach((item) => {
            if (buildAccountKey(item) === targetKey) balance -= Number(item.amount) || 0;
        });

        allRouteExpenses.forEach((item) => {
            // এডিট মোডে থাকা রুট এক্সপেন্স টা বাদ, কারণ সেটার effect আগে থেকেই ধরা আছে
            if (editingRouteExpense && item._id === editingRouteExpense._id) return;
            if (buildAccountKey(item) === targetKey) balance -= Number(item.amount) || 0;
        });

        allTransfers.forEach((item) => {
            const amt = Number(item.amount) || 0;

            const fromKey = resolveTransferAccountKey(item.transferFrom, item.fromAccount);
            if (fromKey && fromKey === targetKey) balance -= amt;

            const toKey = resolveTransferAccountKey(item.transferTo, item.toAccount);
            if (toKey && toKey === targetKey) balance += amt;
        });

        return balance;
    };

    const handleCancel = () => {
        clearDraft(draftKey);
        setEditingRouteExpense(null);
        setShowForm(false);
        if (scrollToTable) {
            scrollToTable();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!((editingRouteExpense && editingRouteExpense._id) ? canEdit : canAdd)) {
            showToast('আপনার Add / Edit করার অনুমতি নেই!', 'error');
            return;
        }
        if (loading) return;

        const form = e.target;

        if (!formData.deliveredById) {
            showToast('Please select a delivery man from the list!', 'error');
            highlightField(document.getElementById('route-delivered-by'));
            return;
        }
        if (!routes.some((r) => r.name === formData.routeName)) {
            showToast('Please select a route from the list!', 'error');
            highlightField(document.getElementById('route-route-name'));
            return;
        }
        if (!formData.accountType) {
            showToast('Account Type select করুন', 'error');
            highlightField(document.getElementById('route-account-type'));
            return;
        }

        // সিলেক্ট করা account এ পর্যাপ্ত ব্যালেন্স আছে কিনা চেক
        const selectedAccountKey = getSelectedAccountKey();
        const accObj =
            formData.accountType === 'Bank'
                ? { bankName: formData.bankName, accountNumber: formData.accountNumber, accountBranch: formData.accountBranch }
                : formData.accountType === 'Mobile Banking'
                    ? { accountName: formData.accountName, accountNumber: formData.accountNumber }
                    : {};
        setLoading(true);
        let availableBalance;
        try {
            availableBalance = await fetchAccountBalance(accObj, null, null, { routeExpenseId: editingRouteExpense?._id });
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

        const isEditingNow = Boolean(editingRouteExpense && editingRouteExpense._id);

        const finalData = {
            routeExpenseType: formData.routeExpenseType || 'Inside',
            dailyStatementCollection: formData.dailyStatementCollection || '',
            deliveredBy: deliveryMen.find((u) => String(u._id) === String(formData.deliveredById))?.name || formData.deliveredBy,
            deliveredById: formData.deliveredById,
            deliveredByPhone: deliveryMen.find((u) => String(u._id) === String(formData.deliveredById))?.phone || '',
            routeName: formData.routeName,
            routeExpenseCategory: formData.routeExpenseCategory,
            date: formData.date,
            accountType: formData.accountType,
            amount: Number(formData.amount),
            note: formData.note,
            bankName: '',
            accountNumber: '',
            accountBranch: '',
            accountName: '',
            invoiceNumber: isEditingNow && editingRouteExpense.invoiceNumber
                ? editingRouteExpense.invoiceNumber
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
            ? `http://localhost:5000/routeExpense/${editingRouteExpense._id}`
            : 'http://localhost:5000/routeExpense';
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
                showToast(isEditingNow ? 'Route Expense updated successfully!' : 'Route Expense added successfully!', 'success');

                if (fetchRouteExpenses) {
                    await fetchRouteExpenses();
                }

                clearDraft(draftKey);
                setEditingRouteExpense(null);
                setShowForm(false);

                if (scrollToTable) {
                    scrollToTable();
                }
            } else {
                const d = await response.json().catch(() => ({}));
showToast(d.message || (isEditingNow ? 'Failed to update route expense!' : 'Something went wrong, please try again.'), 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            showToast('Failed to connect to the server.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const isEditing = Boolean(editingRouteExpense && editingRouteExpense._id);

    const deliveryOptions = deliveryMen
        .filter((u) => (u.name || '').toLowerCase().includes((formData.deliveredBy || '').toLowerCase()))
        .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', raw: u }));

    const routeOptions = routes
        .filter((r) => (r.name || '').toLowerCase().includes((formData.routeName || '').toLowerCase()))
        .map((r) => ({ key: r._id, title: r.name, sub: '', raw: r }));

    const bankInvestments = investments.filter((item) => item.accountType === 'Bank');
    const mobileInvestments = investments.filter((item) => item.accountType === 'Mobile Banking');

    return (
        <div className="relative">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-white ${isEditing ? 'bg-amber-500' : 'bg-rose-600'
                            }`}
                    >
                        {isEditing ? <FiEdit3 size={17} /> : <FiNavigation size={17} />}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-800 truncate">
                        {isEditing ? 'Edit Route Expense Record' : 'New Route Expense Record'}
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
                {/* Route Expense Type */}
                <div>
                    <label className={labelCls}>
                        Route Expense Type <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2 sm:max-w-md">
                        {EXPENSE_TYPES.map((t) => {
                            const active = (formData.routeExpenseType || 'Inside') === t.value;
                            return (
                                <button
                                    key={t.value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => setFormData({ ...formData, routeExpenseType: t.value })}
                                    className={`flex items-center justify-center min-h-[44px] rounded-xl border text-sm font-semibold cursor-pointer transition ${active ? t.on : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                        }`}
                                >
                                    {t.value}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Statement / Delivered By / Route */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                        <label className={labelCls}>Daily Statement Collection</label>
                        <select
                            name="dailyStatementCollection"
                            value={formData.dailyStatementCollection || ''}
                            onChange={handleChange}
                            className={`${inputCls} cursor-pointer`}
                        >
                            <option value="">Select option</option>
                            <option value="Yes">Yes</option>
                            <option value="No">No</option>
                        </select>
                    </div>

                    <div id="route-delivered-by" tabIndex={-1} className="rounded-xl outline-none">
                        <ComboField
                            label="Delivered By *"
                            value={formData.deliveredBy || ''}
                            placeholder="Search delivery man..."
                            options={deliveryOptions}
                            onType={(v) => setFormData((prev) => ({ ...prev, deliveredBy: v, deliveredById: '' }))}
                            onClear={() => setFormData((prev) => ({ ...prev, deliveredBy: '', deliveredById: '' }))}
                            onPick={(o) => setFormData((prev) => ({ ...prev, deliveredBy: o.raw.name, deliveredById: o.raw._id }))}
                        />
                    </div>

                    <div id="route-route-name" tabIndex={-1} className="sm:col-span-2 lg:col-span-1 rounded-xl outline-none">
                        <ComboField
                            label="Route Name *"
                            value={formData.routeName || ''}
                            placeholder="Search route..."
                            options={routeOptions}
                            onType={(v) => setFormData((prev) => ({ ...prev, routeName: v }))}
                            onClear={() => setFormData((prev) => ({ ...prev, routeName: '' }))}
                            onPick={(o) => setFormData((prev) => ({ ...prev, routeName: o.raw.name }))}
                        />
                    </div>
                </div>

                {/* Category / Date / Amount */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                        <label className={labelCls}>
                            Route Expense Category <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            name="routeExpenseCategory"
                            value={formData.routeExpenseCategory}
                            onChange={handleChange}
                            required
                            placeholder="Enter route expense category"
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
                    <div id="route-account-type" tabIndex={-1} className="grid grid-cols-3 gap-2 sm:max-w-xl rounded-xl outline-none">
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
                        className={`w-full sm:w-auto px-8 min-h-[46px] rounded-xl text-white text-sm font-semibold cursor-pointer transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${isEditing ? 'bg-amber-500 hover:bg-amber-600' : 'bg-rose-600 hover:bg-rose-700'
                            }`}
                    >
                        <FiCheck className="w-4 h-4" />
                        {loading
                            ? isEditing
                                ? 'Updating Route Expense...'
                                : 'Submitting Route Expense...'
                            : isEditing
                                ? 'Update Route Expense'
                                : 'Submit Route Expense'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default RouteExpenseForm;