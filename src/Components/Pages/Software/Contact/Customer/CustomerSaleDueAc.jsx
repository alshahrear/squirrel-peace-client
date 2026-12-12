import React from 'react';
import { FaClock } from 'react-icons/fa';
import { LedgerTable, MethodPill, GetPayPill, fmt } from '../LedgerUi';

const MOBILE_STRIPE = { Get: 'bg-sky-500', Pay: 'bg-rose-500' };

const formatDateOnly = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (isNaN(date)) return String(value);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const COLUMNS = [
    { key: 'customer', label: 'Customer', cls: 'font-bold text-slate-900', cell: (r) => r.company },
    {
        key: 'date',
        label: 'Date',
        cell: (r) => (
            <div className="flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                <FaClock className="text-emerald-500" size={10} />
                {formatDateOnly(r.date) || 'N/A'}
            </div>
        ),
    },
    {
        key: 'inv',
        label: 'Invoice',
        cell: (r) => (
            <span className="inline-block bg-brand-50 text-brand-700 px-2 py-1 rounded-lg text-xs font-semibold">
                {r.invoiceNo || 'N/A'}
            </span>
        ),
    },
    { key: 'sr', label: 'SR', cell: (r) => r.sr || 'N/A' },
    { key: 'dsr', label: 'Delivery Man', cell: (r) => r.deliveredBy || 'N/A' },
    { key: 'method', label: 'Pay Method', cell: (r) => <MethodPill>{r.method}</MethodPill> },
    {
        key: 'account',
        label: 'Pay Ac',
        cell: (r) => r.account || <span className="text-slate-400 italic">N/A</span>,
    },
    { key: 'amount', label: 'Amt', cls: 'font-semibold text-emerald-600', cell: (r) => `৳ ${fmt(r.total)}` },
    { key: 'status', label: 'Status', cell: (r) => <GetPayPill status={r.status} /> },
];

const CustomerSaleDueAc = ({ rows = [], loading = false }) => (
    <>
        {/* Mobile compact cards */}
        <div className="hidden p-1.5 space-y-1.5">
            {loading ? (
                <div className="py-8 text-center text-xs text-slate-400">Loading...</div>
            ) : rows.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">No records found for this customer!</div>
            ) : (
                rows.map((r) => (
                    <div
                        key={r.key}
                        className="relative rounded-xl border border-slate-200 bg-white pl-3 pr-2 py-1.5 shadow-sm"
                    >
                        <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${MOBILE_STRIPE[r.status] || 'bg-emerald-500'}`} />
                        <div className="flex items-stretch gap-2">
                            <div className="min-w-0 flex-1 flex flex-col justify-between gap-0.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="shrink-0 bg-slate-100 text-slate-700 px-1.5 py-px rounded-full text-[11px] font-bold leading-tight">
                                        #{r.invoiceNo || 'N/A'}
                                    </span>
                                    {r.method && <MethodPill>{r.method}</MethodPill>}
                                </div>
                                <p className="text-[11px] font-bold text-slate-800 leading-snug truncate">{r.company}</p>
                                <p className="text-[10.5px] text-slate-500 leading-snug">
                                    <span className="uppercase text-slate-400 font-bold">Date: </span>
                                    {formatDateOnly(r.date) || 'N/A'}
                                </p>
                                {(r.sr || r.deliveredBy) && (
                                    <p className="text-[10.5px] text-slate-500 leading-snug break-words">
                                        {r.sr && (
                                            <>
                                                <span className="uppercase text-slate-400 font-bold">SR: </span>
                                                {r.sr}
                                            </>
                                        )}
                                        {r.sr && r.deliveredBy && <span className="mx-1 text-slate-300">|</span>}
                                        {r.deliveredBy && (
                                            <>
                                                <span className="uppercase text-slate-400 font-bold">DM: </span>
                                                {r.deliveredBy}
                                            </>
                                        )}
                                    </p>
                                )}
                                <p className="text-[10.5px] text-slate-500 leading-snug break-words">
                                    <span className="uppercase text-slate-400 font-bold">AC: </span>
                                    {r.account || <span className="text-slate-400 italic">N/A</span>}
                                </p>
                            </div>
                            <div className="shrink-0 w-[108px] flex flex-col justify-center gap-1">
                                <div className="flex items-center justify-between rounded-md bg-slate-50 px-1.5 py-px">
                                    <span className="text-[9px] font-bold text-slate-400 uppercase">Amount</span>
                                    <span className="text-[10.5px] font-bold whitespace-nowrap text-emerald-600">৳{fmt(r.total)}</span>
                                </div>
                                <div className="flex items-center justify-center">
                                    <GetPayPill status={r.status} />
                                </div>
                            </div>
                        </div>
                    </div>
                ))
            )}
        </div>

        {/* Desktop table */}
        <div className="block w-full min-w-0 [&_tbody_td]:!h-[68px] md:[&_tbody_td]:!h-[56px]">
            <LedgerTable columns={COLUMNS} rows={rows} loading={loading} emptyText="No records found for this customer!" />
        </div>
    </>
);

export default CustomerSaleDueAc;