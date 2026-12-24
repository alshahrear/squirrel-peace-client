import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

const money = (n) => `${n < -0.004 ? '-' : ''}৳${Math.abs(Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const short = (n) => `৳${Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)}`;
const axis = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: '#94a3b8' } };
const box = 'bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 min-w-0';

export const groupRows = (events) => {
    const dated = events.filter((e) => e.d);
    const days = dated.map((e) => e.d).sort();
    const monthly = days.length && new Date(days[days.length - 1]) - new Date(days[0]) > 31 * 86400000;
    const map = new Map();
    dated.forEach((e) => {
        const k = monthly ? e.d.slice(0, 7) : e.d;
        if (!map.has(k)) map.set(k, { sales: 0, purchase: 0, salesProfit: 0, gain: 0, loss: 0 });
        const row = map.get(k);
        if (e.k in row) row[e.k] += e.v;
    });
    return [...map.keys()].sort().slice(-31).map((k) => {
        const row = map.get(k);
        return {
            ...row,
            profit: Math.round((row.salesProfit + row.gain - row.loss) * 100) / 100,
            name: new Date(`${k}${monthly ? '-01' : ''}T00:00:00`).toLocaleDateString('en-GB', monthly ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }),
        };
    });
};

const CountUp = ({ value }) => {
    const [shown, setShown] = useState(0);
    const last = useRef(0);
    useEffect(() => {
        const from = last.current;
        const start = performance.now();
        let raf;
        const step = (now) => {
            const p = Math.max(0, Math.min((now - start) / 800, 1));
            last.current = from + (value - from) * (1 - Math.pow(1 - p, 3));
            setShown(last.current);
            if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [value]);
    return money(shown);
};

const Tip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="rounded-xl bg-slate-900 text-white shadow-xl px-3 py-2 text-xs">
            {label && <p className="font-bold mb-1">{label}</p>}
            {payload.map((p) => (
                <p key={p.name} className="flex items-center justify-between gap-4">
                    <span className="flex items-center gap-1.5 text-slate-300">
                        <span className="w-2 h-2 rounded-full" style={{ background: p.color || p.payload.color }} />{p.name}
                    </span>
                    <b>{money(p.value)}</b>
                </p>
            ))}
        </div>
    );
};

export const StatCard = ({ icon: Icon, label, value, note, rows, field, color }) => {
    const bars = rows.slice(-7).map((r) => Math.abs(r[field]));
    const max = Math.max(1, ...bars);
    return (
        <div className={`${box} !p-2 sm:!p-4`}>
            <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="w-5 h-5 sm:w-7 sm:h-7 shrink-0 rounded-full flex items-center justify-center" style={{ color, background: `${color}1a` }}><Icon size={11} /></span>
                <p className="text-[11px] sm:text-xs font-semibold text-slate-500">{label}</p>
            </div>
            <div className="mt-1 sm:mt-2 flex items-end justify-between gap-2">
                <p className="text-base sm:text-lg xl:text-2xl font-extrabold text-slate-800 tabular-nums break-all"><CountUp value={value} /></p>
                <span className="hidden sm:flex h-8 items-end gap-1 shrink-0" aria-hidden="true">
                    {bars.map((v, i) => (
                        <span key={i} className="w-1 rounded-full" style={{ height: `${Math.max((v / max) * 100, 8)}%`, background: color, opacity: i === bars.length - 1 ? 1 : 0.3 }} />
                    ))}
                </span>
            </div>
            {note && <p className="sm:mt-1 text-[10px] sm:text-[11px] leading-tight text-slate-400">{note}</p>}
        </div>
    );
};

const TABS = [['all', 'All'], ['sales', 'Sales', '#10b981'], ['purchase', 'Purchase', '#f59e0b'], ['salesProfit', 'Sales Profit', '#0ea5e9'], ['profit', 'Net Profit', '#6366f1']];

export const TrendChart = ({ rows }) => {
    const [tab, setTab] = useState('all');
    const series = tab === 'all' ? TABS.slice(1) : TABS.filter((x) => x[0] === tab);
    return (
        <div className={box}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-800">ব্যবসার Trend</h2>
                <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
                    {TABS.map(([k, l]) => (
                        <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}
                            className={`h-7 px-3 rounded-lg text-xs font-semibold cursor-pointer ${tab === k ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'}`}>
                            {l}
                        </button>
                    ))}
                </div>
            </div>
            <div className="mt-3 h-56 sm:h-64">
                {!rows.length ? <p className="h-full flex items-center justify-center text-sm text-slate-400">এই সময়ে কোনো data নেই।</p> : (
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                            <defs>
                                {series.map(([k, , c]) => (
                                    <linearGradient key={k} id={`fill-${k}`} x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={c} stopOpacity={tab === 'all' ? 0.15 : 0.3} />
                                        <stop offset="100%" stopColor={c} stopOpacity={0} />
                                    </linearGradient>
                                ))}
                            </defs>
                            <CartesianGrid vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="name" minTickGap={16} {...axis} />
                            <YAxis width={52} tickFormatter={short} {...axis} />
                            <Tooltip content={<Tip />} />
                            {series.map(([k, l, c]) => (
                                <Area key={k} type="monotone" dataKey={k} name={l} stroke={c} strokeWidth={2.5} fill={`url(#fill-${k})`} dot={rows.length === 1} activeDot={{ r: 5 }} />
                            ))}
                        </AreaChart>
                    </ResponsiveContainer>
                )}
            </div>
        </div>
    );
};

export const AssetDonut = ({ current }) => {
    const items = useMemo(() => [
        { name: 'Cash', value: current.cash, color: '#10b981' },
        { name: 'Mobile Banking', value: current.mobile, color: '#f43f5e' },
        { name: 'Bank', value: current.bank, color: '#0ea5e9' },
        { name: 'Stock Value', value: current.stock, color: '#f59e0b' },
    ], [current]);
    const slices = items.filter((i) => i.value > 0);
    return (
        <div className={box}>
            <h2 className="text-sm font-bold text-slate-800">টাকা ও Stock <span className="text-[11px] font-medium text-slate-400">(বর্তমান)</span></h2>
            <div className="mt-2 flex flex-col-reverse sm:flex-row items-center gap-3 lg:min-h-[220px]">
                <div className="h-44 w-44 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie data={slices} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={2} stroke="none">
                                {slices.map((s) => <Cell key={s.name} fill={s.color} />)}
                            </Pie>
                            <Tooltip content={<Tip />} />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
                <div className="w-full grid grid-cols-2 gap-2">
                    {items.map((i) => (
                        <div key={i.name} className="rounded-xl bg-slate-50 p-2 lg:p-3 min-w-0">
                            <p className="flex items-center gap-1.5 text-[11px] lg:text-xs font-semibold text-slate-500">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: i.color }} />{i.name}
                            </p>
                            <p className="text-sm lg:text-lg font-extrabold text-slate-800 tabular-nums break-all">{money(i.value)}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export const DueChart = ({ customer, company }) => {
    const data = [
        { name: 'Customer', get: customer.plus, pay: customer.minus },
        { name: 'Company', get: company.minus, pay: company.plus },
    ];
    return (
        <div className={box}>
            <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-800">বাকি হিসাব <span className="text-[11px] font-medium text-slate-400">(বর্তমান)</span></h2>
                <div className="flex gap-3 text-[11px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Get</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" />Pay</span>
                </div>
            </div>
            <div className="mt-2 h-36 lg:h-24">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={6}>
                        <CartesianGrid vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" {...axis} />
                        <YAxis width={52} tickFormatter={short} {...axis} />
                        <Tooltip content={<Tip />} cursor={{ fill: '#f8fafc' }} />
                        <Bar dataKey="get" name="Get" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                        <Bar dataKey="pay" name="Pay" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
                {data.map((d) => {
                    const isGet = d.get >= d.pay;
                    return (
                        <div key={d.name} className="rounded-xl border border-slate-200 bg-slate-50 p-2 min-w-0">
                            <p className="text-xs font-bold text-slate-700">{d.name}</p>
                            <div className="mt-0.5 flex flex-col lg:flex-row lg:justify-between gap-x-2 text-[11px] text-slate-500">
                                <p className="flex flex-wrap justify-between gap-x-1">Get: <b className="text-emerald-600">{money(d.get)}</b></p>
                                <p className="flex flex-wrap justify-between gap-x-1">Pay: <b className="text-rose-600">{money(d.pay)}</b></p>
                            </div>
                            <div className={`mt-1.5 flex flex-col sm:flex-row items-center justify-between gap-x-2 rounded-lg border px-2 py-1 ${isGet ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                                <span className="text-[10px] font-bold uppercase">Net {isGet ? 'Get' : 'Pay'}</span>
                                <span className="text-sm lg:text-base font-extrabold tabular-nums break-all">{money(Math.abs(d.get - d.pay))}</span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};