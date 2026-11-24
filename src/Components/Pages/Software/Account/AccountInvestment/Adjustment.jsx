// Adjustment.jsx
import React, { useState, useRef, useEffect } from 'react';
import { FiCalendar, FiCheck, FiArrowDownLeft, FiArrowUpRight, FiAlertCircle } from 'react-icons/fi';
import useCan from '../../../../../hooks/useCan';

const inputCls =
    'w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-700 placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition';
const labelCls = 'block text-xs font-medium text-slate-600 mb-1.5';

const MODES = [
    { value: 'Deposit', icon: <FiArrowDownLeft className="w-4 h-4" />, on: 'border-emerald-300 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-100' },
    { value: 'Withdraw', icon: <FiArrowUpRight className="w-4 h-4" />, on: 'border-rose-300 bg-rose-50 text-rose-700 ring-2 ring-rose-100' },
];

const AdjustmentForm = ({ onClose, showToast, selectedInvestment, editingAdjustment, availableAmount = 0 }) => {
    const [adjustmentData, setAdjustmentData] = useState({
        date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        mode: 'Deposit',
        amount: '',
        note: '',
    });
    const [adjustmentLoading, setAdjustmentLoading] = useState(false);
    const { canAdd, canEdit } = useCan('account_investment');
    const [localToast, setLocalToast] = useState({ show: false, message: '' });
    const adjDateInputRef = useRef(null);

    // Edit করার সময় পুরনো adjustment-এর প্রভাব বাদ দিয়ে আসল available balance বের করা হচ্ছে
    const baseAvailableAmount = availableAmount + (editingAdjustment
        ? (editingAdjustment.mode === 'Withdraw'
            ? Number(editingAdjustment.amount || 0)
            : -Number(editingAdjustment.amount || 0))
        : 0);

    // Edit মোডে থাকলে ফর্মে আগের ডেটা বসিয়ে দেওয়া হচ্ছে
    useEffect(() => {
        if (editingAdjustment) {
            setAdjustmentData({
                date: editingAdjustment.date || '',
                mode: editingAdjustment.mode || 'Deposit',
                amount: editingAdjustment.amount || '',
                note: editingAdjustment.note || '',
            });
        }
    }, [editingAdjustment]);

    const openPicker = () => {
        try {
            adjDateInputRef.current?.showPicker?.();
        } catch (err) {
            /* পুরনো browser এ native click ই কাজ করে */
        }
    };

    const handleAdjustmentSubmit = async (e) => {
        if (!(editingAdjustment ? canEdit : canAdd)) {
            e.preventDefault();
            showToast('আপনার Add / Edit করার অনুমতি নেই!', 'error');
            return;
        }
        e.preventDefault();

        if (adjustmentData.mode === 'Withdraw' && Number(adjustmentData.amount) > baseAvailableAmount) {
            setLocalToast({ show: true, message: `Withdraw amount cannot exceed available balance (৳ ${baseAvailableAmount})!` });
            setTimeout(() => setLocalToast({ show: false, message: '' }), 3000);
            return;
        }

        setAdjustmentLoading(true);

        const finalData = {
            adjustmentID: selectedInvestment?._id,
            date: adjustmentData.date,
            mode: adjustmentData.mode,
            amount: Number(adjustmentData.amount),
            note: adjustmentData.note,
        };

        try {
            const url = editingAdjustment
                ? `http://localhost:5000/adjustment/${editingAdjustment._id}`
                : 'http://localhost:5000/adjustment';
            const method = editingAdjustment ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(finalData),
            });

            if (response.ok) {
                showToast(editingAdjustment ? 'Adjustment updated successfully!' : 'Adjustment added successfully!', 'success');
                onClose();
            } else {
                const errBody = await response.json().catch(() => ({}));
                showToast(errBody.message || 'Something went wrong, please try again.', 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            showToast('Failed to connect to the server.', 'error');
        } finally {
            setAdjustmentLoading(false);
        }
    };

    return (
        <form onSubmit={handleAdjustmentSubmit} className="relative space-y-4">
            {/* Local Toast */}
            {localToast.show && (
                <div className="fixed top-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-md z-[9999] flex items-center gap-2 px-4 py-3 bg-rose-600 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-lg">
                    <FiAlertCircle className="w-4 h-4 shrink-0" />
                    <span className="break-words min-w-0">{localToast.message}</span>
                </div>
            )}

            {/* Available Balance Banner */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-brand-50/60 border border-brand-100 rounded-xl">
                <span className="text-xs font-semibold text-slate-600">Available Balance</span>
                <span className={`text-base sm:text-lg font-extrabold whitespace-nowrap ${baseAvailableAmount < 0 ? 'text-rose-600' : 'text-brand-700'}`}>
                    ৳{baseAvailableAmount.toLocaleString()}
                </span>
            </div>

            {/* Mode */}
            <div>
                <label className={labelCls}>
                    Mode <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                    {MODES.map((m) => {
                        const active = adjustmentData.mode === m.value;
                        return (
                            <button
                                key={m.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setAdjustmentData({ ...adjustmentData, mode: m.value })}
                                className={`flex items-center justify-center gap-2 min-h-[44px] rounded-xl border text-sm font-semibold cursor-pointer transition ${active ? m.on : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                {m.icon}
                                {m.value}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Date Field */}
                <div>
                    <label className={labelCls}>
                        Date <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                        <div className={`${inputCls} flex items-center justify-between gap-2`}>
                            <span className="truncate">{adjustmentData.date || 'Select date'}</span>
                            <FiCalendar className="text-slate-400 shrink-0" size={14} />
                        </div>
                        <input
                            ref={adjDateInputRef}
                            type="date"
                            onClick={openPicker}
                            aria-label="Select date"
                            onChange={(e) => {
                                const rawDate = e.target.value;
                                if (rawDate) {
                                    const [year, month, day] = rawDate.split('-');
                                    const dateObj = new Date(year, month - 1, day);
                                    const formatted = dateObj.toLocaleDateString('en-GB', {
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric',
                                    });
                                    setAdjustmentData((prev) => ({ ...prev, date: formatted }));
                                }
                            }}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                    </div>
                </div>

                {/* Amount Field */}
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
                            value={adjustmentData.amount}
                            onChange={(e) => {
                                const value = e.target.value;

                                if (/^\d*\.?\d{0,2}$/.test(value)) {
                                    setAdjustmentData({
                                        ...adjustmentData,
                                        amount: value,
                                    });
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

            {/* Note Field */}
            <div>
                <label className={labelCls}>Note</label>
                <input
                    type="text"
                    name="note"
                    value={adjustmentData.note}
                    onChange={(e) => setAdjustmentData({ ...adjustmentData, note: e.target.value })}
                    placeholder="Optional note"
                    className={inputCls}
                />
            </div>

            {/* Buttons */}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto px-6 min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer transition"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={adjustmentLoading}
                    className={`w-full sm:w-auto px-8 min-h-[46px] rounded-xl text-white text-sm font-semibold cursor-pointer transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${editingAdjustment ? 'bg-amber-500 hover:bg-amber-600' : 'bg-brand-600 hover:bg-brand-700'
                        }`}
                >
                    <FiCheck className="w-4 h-4" />
                    {adjustmentLoading ? 'Submitting...' : editingAdjustment ? 'Update Adjustment' : 'Submit Adjustment'}
                </button>
            </div>
        </form>
    );
};

export default AdjustmentForm;