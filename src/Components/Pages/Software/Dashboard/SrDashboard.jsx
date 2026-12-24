import React, { useCallback, useEffect, useState } from 'react';
import { ResponsiveContainer, ComposedChart, Area, Line, Bar, BarChart, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { FaBullseye, FaCheckCircle, FaHourglassHalf, FaCalendarAlt, FaBolt, FaSyncAlt } from 'react-icons/fa';
import { MonthField, displayMonthYear } from '../Sales/SalesSrTargetForm';

const currentMonth = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const API = 'http://localhost:5000';
const money = (n) => `৳${(Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const short = (n) => `৳${Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)}`;
const axis = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: '#94a3b8' } };

const Stat = ({ icon: Icon, label, value, note, cls }) => (
    <div className={`rounded-2xl border p-3 lg:p-2 min-w-0 ${cls}`}>
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase opacity-80"><Icon size={11} />{label}</p>
        <p className="mt-1 lg:mt-0.5 text-base sm:text-xl lg:text-base font-extrabold break-all">{value}</p>
        {note && <p className="text-[11px] opacity-70">{note}</p>}
    </div>
);

const TargetCard = ({ data }) => {
    const { target, month, daysInMonth, daily, orderCount } = data;
    const isPast = month < currentMonth();
    const isFuture = month > currentMonth();
    const today = isPast ? daysInMonth : isFuture ? 0 : data.today;
    const goal = target.amount;
    const done = daily.reduce((s, v) => s + v, 0);
    const left = Math.max(goal - done, 0);
    const extra = Math.max(done - goal, 0);
    const percent = goal > 0 ? (done / goal) * 100 : 0;
    const daysLeft = isPast ? 0 : isFuture ? daysInMonth : daysInMonth - today + 1;
    const perDay = daysLeft ? left / daysLeft : 0;
    const expected = (goal / daysInMonth) * today;
    const reached = goal > 0 && done >= goal;
    const ahead = done >= expected;

    let running = 0;
    const chart = daily.map((v, i) => {
        running += v;
        return {
            day: i + 1,
            sale: Math.round(v),
            done: i < today ? Math.round(running) : null,
            goal: Math.round((goal / daysInMonth) * (i + 1)),
        };
    });

    const [y, m] = month.split('-').map(Number);
    const monthName = new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const R = 52;
    const C = 2 * Math.PI * R;

    return (
        <>
        <div className="min-w-0 bg-white rounded-2xl border border-slate-200 overflow-hidden lg:h-[calc(100vh-160px)] lg:min-h-[340px] lg:max-h-[460px] lg:overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-gradient-to-r from-brand-600 to-brand-800 text-white">
                <h2 className="flex items-center gap-2 text-base font-extrabold"><FaBullseye /> SR Target</h2>
                <span className="px-2.5 py-1 rounded-full bg-white/20 text-xs font-bold">{monthName}</span>
            </div>

            <div className="p-3 space-y-3">
                <div className="flex flex-col md:flex-row items-center gap-4 lg:gap-3">
                    <div className="relative w-40 h-40 lg:w-28 lg:h-28 shrink-0">
                        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                            <circle cx="60" cy="60" r={R} fill="none" strokeWidth="12" className="stroke-slate-100" />
                            <circle cx="60" cy="60" r={R} fill="none" strokeWidth="12" strokeLinecap="round"
                                className={reached ? 'stroke-emerald-500' : 'stroke-brand-600'}
                                strokeDasharray={`${(Math.min(percent, 100) / 100) * C} ${C}`} />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-2xl font-extrabold text-slate-800">{Math.round(percent)}%</span>
                            <span className="text-[11px] text-slate-400">সম্পন্ন</span>
                        </div>
                    </div>

                    <div className="w-full grid grid-cols-2 lg:grid-cols-3 gap-2">
                        <Stat icon={FaBullseye} label="Target" value={money(goal)} cls="bg-brand-50 border-brand-100 text-brand-700" />
                        <Stat icon={FaCheckCircle} label="Sale হয়েছে" value={money(done)} note={`${orderCount} টি delivered order`} cls="bg-emerald-50 border-emerald-100 text-emerald-700" />
                        <Stat icon={FaHourglassHalf} label={reached ? 'Extra' : 'বাকি আছে'} value={money(reached ? extra : left)} cls="bg-rose-50 border-rose-100 text-rose-700" />
                        <Stat icon={FaCalendarAlt} label="দিন বাকি" value={`${daysLeft}`} note="আজ সহ" cls="bg-amber-50 border-amber-100 text-amber-700" />
                        <Stat icon={FaBolt} label="প্রতিদিন লাগবে" value={money(Math.ceil(perDay))} cls="bg-violet-50 border-violet-100 text-violet-700" />
                        <Stat icon={FaBolt} label="আপনার দৈনিক গড়" value={money(today ? Math.round(done / today) : 0)} cls="bg-sky-50 border-sky-100 text-sky-700" />
                    </div>
                </div>

                <div>
                    <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-700 ${reached ? 'bg-emerald-500' : 'bg-brand-600'}`} style={{ width: `${Math.min(percent, 100)}%` }} />
                    </div>
                    <p className={`mt-2 rounded-xl px-3 py-2 text-xs font-bold ${reached || ahead ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                        {reached ? '🎉 অভিনন্দন! এই মাসের target পূরণ হয়েছে।'
                            : ahead ? '👍 ভালো চলছে, সময়ের তুলনায় আপনি এগিয়ে আছেন।'
                                : `⚡ সময়ের তুলনায় ${money(Math.round(expected - done))} পিছিয়ে আছেন।`}
                    </p>
                    {target.note && <p className="mt-1 text-xs text-slate-500">Note: {target.note}</p>}
                    <p className="mt-1 text-[11px] text-slate-400">শুধু Delivered order হিসাবে ধরা হয়েছে।</p>
                </div>

            </div>
        </div>

        <div className="order-last lg:col-span-2 min-w-0 bg-white rounded-2xl border border-slate-200 p-3">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-200 p-2 min-w-0">
                        <p className="text-xs font-bold text-slate-700 mb-1">Target বনাম Sale</p>
                        <div className="h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="day" minTickGap={12} {...axis} />
                                    <YAxis width={52} tickFormatter={short} {...axis} />
                                    <Tooltip formatter={money} labelFormatter={(d) => `তারিখ: ${d}`} />
                                    <Area type="monotone" dataKey="done" name="Sale" stroke="#10b981" strokeWidth={2.5} fill="#10b98126" />
                                    <Line type="monotone" dataKey="goal" name="Target" stroke="#6366f1" strokeDasharray="5 4" dot={false} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-2 min-w-0">
                        <p className="text-xs font-bold text-slate-700 mb-1">প্রতিদিনের Sale</p>
                        <div className="h-56">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chart.slice(0, today)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="day" minTickGap={8} {...axis} />
                                    <YAxis width={52} tickFormatter={short} {...axis} />
                                    <Tooltip formatter={money} labelFormatter={(d) => `তারিখ: ${d}`} />
                                    <Bar dataKey="sale" name="Sale" fill="#0ea5e9" radius={[4, 4, 0, 0]} maxBarSize={22} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

const SrDashboard = ({ TodaySales }) => {
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(true);
    const [failed, setFailed] = useState(false);
    const [month, setMonth] = useState(currentMonth);

    const load = useCallback(async () => {
        setBusy(true);
        setFailed(false);
        const get = async (path, fallback) => {
            try {
                const res = await fetch(`${API}/${path}`);
                if (!res.ok) throw new Error(res.status);
                return await res.json();
            } catch (e) {
                setFailed(true);
                return fallback;
            }
        };
        const [target, sales, customers] = await Promise.all([
            get(`sr-dashboard/target?month=${month}`, { target: null }),
            get('sales', []),
            get('customer', []),
        ]);
        setData({ target, sales, customers });
        setBusy(false);
    }, [month]);

    useEffect(() => { load(); }, [load]);

    if (!data) {
        return (
            <div className="p-3 space-y-3 animate-pulse" aria-busy="true">
                {[...Array(3)].map((_, i) => <div key={i} className="h-40 rounded-2xl bg-slate-200/70" />)}
            </div>
        );
    }

    return (
        <div className="p-2 sm:p-3">
            <div className="max-w-[1600px] mx-auto space-y-2">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2">
                    <h1 className="text-lg font-extrabold text-slate-800">Dashboard</h1>
                    <div className="ml-auto">
                        <MonthField iconOnly value={month} onChange={setMonth} />
                    </div>
                    <button type="button" onClick={load} disabled={busy} aria-label="Refresh"
                        className="h-8 w-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center cursor-pointer">
                        <FaSyncAlt size={12} className={busy ? 'animate-spin' : ''} />
                    </button>
                </div>
                {failed && (
                    <p role="alert" className="rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs p-2">
                        কিছু data আসেনি। Refresh চাপুন।
                    </p>
                )}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    {data.target?.target ? <TargetCard data={data.target} /> : !busy && (
                        <p className="lg:col-span-2 rounded-xl bg-white border border-slate-200 py-6 text-center text-sm text-slate-400">
                            {displayMonthYear(month)} মাসের কোনো target নেই।
                        </p>
                    )}
                    <div className={`min-w-0 ${data.target?.target ? 'lg:relative' : 'lg:col-span-2'}`}>
                        <div className={data.target?.target ? 'lg:absolute lg:inset-0' : ''}>
                            <TodaySales sales={data.sales} customers={data.customers} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SrDashboard;