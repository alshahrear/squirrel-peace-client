import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
    FaArrowLeft,
    FaCrown,
    FaRocket,
    FaSeedling,
    FaChartLine,
    FaCheckCircle,
    FaCalendarCheck,
    FaDownload,
    FaHistory,
    FaHeadset,
    FaShieldAlt,
    FaCloudUploadAlt,
    FaBolt,
    FaUsers,
    FaMobileAlt,
    FaUniversity,
    FaChevronDown,
    FaStar,
    FaGem,
    FaSmile,
} from "react-icons/fa";
import fav from "../../../../assets/squirrelpeacelogo.png";

// ===== Static data (পরে dynamic করবেন) =====
const CURRENT = {
    planId: "growth",
    planName: "Growth Pro",
    start: "2026-10-05",
    expiry: "2027-01-05",
    status: "Active",
};

const PLANS = [
    {
        id: "smart",
        name: "Smart Start",
        tagline: "Begin smart, move fast",
        months: 1,
        price: 1000,
        icon: <FaSeedling size={22} />,
        accent: "from-sky-500 to-sky-700",
        soft: "bg-sky-50 text-sky-600",
        features: ["Full software access", "Unlimited sales & purchase entry", "All reports included", "Standard support"],
    },
    {
        id: "growth",
        name: "Growth Pro",
        tagline: "For businesses on the rise",
        months: 3,
        price: 2700,
        icon: <FaChartLine size={22} />,
        accent: "from-emerald-500 to-emerald-700",
        soft: "bg-emerald-50 text-emerald-600",
        features: ["Everything in Smart Start", "Save ৳300 compared to monthly", "Priority support replies", "Free data backup check"],
    },
    {
        id: "visionary",
        name: "Visionary",
        tagline: "The choice of wise dealers",
        months: 6,
        price: 5000,
        icon: <FaCrown size={22} />,
        accent: "from-brand-500 to-brand-800",
        soft: "bg-brand-50 text-brand-600",
        recommended: true,
        features: [
            "Everything in Growth Pro",
            "6 months of worry-free business",
            "Save ৳1000 compared to monthly",
            "Top priority support & live meet help",
            "Free new-feature early access",
            "Dedicated onboarding for your team",
        ],
    },
];

const HISTORY = [
    { id: "INV-261005-01", date: "2026-10-05", plan: "Growth Pro", months: 3, amount: 2700, method: "bKash", trx: "BK8H2K9X3Q", status: "Paid" },
    { id: "INV-260705-01", date: "2026-07-05", plan: "Smart Start", months: 1, amount: 1000, method: "Nagad", trx: "NG4T7M2L9P", status: "Paid" },
    { id: "INV-260605-01", date: "2026-06-05", plan: "Smart Start", months: 1, amount: 1000, method: "Cash", trx: "CASH-0605", status: "Paid" },
];

const BENEFITS = [
    { icon: <FaBolt size={18} />, title: "Save hours every day", text: "Stock, sales, accounts — everything in one place, ready in seconds.", color: "bg-amber-50 text-amber-600" },
    { icon: <FaShieldAlt size={18} />, title: "Your data stays safe", text: "Secure, separate data for your business. Sleep peacefully.", color: "bg-emerald-50 text-emerald-600" },
    { icon: <FaUsers size={18} />, title: "Your whole team, aligned", text: "SR, manager, delivery man — everyone works smoothly together.", color: "bg-sky-50 text-sky-600" },
    { icon: <FaMobileAlt size={18} />, title: "Work from anywhere", text: "Phone, tablet or computer. Your business travels with you.", color: "bg-rose-50 text-rose-600" },
];

const FAQ = [
    { q: "How do I renew my package?", a: "Choose any package above and complete the payment. Your new period starts right after your current expiry, so you never lose a day." },
    { q: "Will my data be safe if my package expires?", a: "Yes. Your business data is always kept safe. Just renew and continue exactly where you stopped." },
    { q: "Can I upgrade to a longer package anytime?", a: "Absolutely. You can move to a longer package whenever you want, and our team will help you with it." },
    { q: "Which payment methods are available?", a: "bKash, Nagad, Rocket, bank transfer and cash. Send us the transaction ID and we activate your package quickly." },
];

const fmtMoney = (n) => `৳${Number(n).toLocaleString("en-IN")}`;
const fmtDate = (d) =>
    new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const addMonths = (d, m) => {
    const x = new Date(d);
    x.setMonth(x.getMonth() + m);
    return x;
};

const SectionTitle = ({ icon, children }) => (
    <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span className="w-1.5 h-5 bg-brand-600 rounded-full inline-block"></span>
        {icon}
        {children}
    </h2>
);

const downloadReceipt = (p) => {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Receipt ${p.id}</title>
<style>
body{font-family:Arial,sans-serif;background:#f1f5f9;margin:0;padding:24px;color:#1e293b}
.card{max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:28px;border:1px solid #e2e8f0}
h1{margin:0;font-size:20px}.muted{color:#64748b;font-size:12px}
.badge{display:inline-block;background:#d1fae5;color:#047857;padding:3px 12px;border-radius:99px;font-size:12px;font-weight:700}
table{width:100%;border-collapse:collapse;margin-top:18px}td{padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:14px}
td:last-child{text-align:right;font-weight:700}.total td{font-size:17px;border-bottom:0;padding-top:16px}
.foot{text-align:center;margin-top:22px;color:#64748b;font-size:12px}
</style></head><body><div class="card">
<h1>Bashay Bazar</h1><p class="muted">Subscription Payment Receipt</p>
<span class="badge">${p.status}</span>
<table>
<tr><td>Invoice No</td><td>${p.id}</td></tr>
<tr><td>Date</td><td>${fmtDate(p.date)}</td></tr>
<tr><td>Package</td><td>${p.plan} (${p.months} month${p.months > 1 ? "s" : ""})</td></tr>
<tr><td>Payment Method</td><td>${p.method}</td></tr>
<tr><td>Transaction ID</td><td>${p.trx}</td></tr>
<tr class="total"><td>Total Paid</td><td>${fmtMoney(p.amount)}</td></tr>
</table>
<p class="foot">Thank you for growing your business with us. 💚</p>
</div></body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${p.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Receipt downloaded!");
};

const Man = ({ suit, tie, skin, hair }) => (
    <g>
        {/* neck */}
        <rect x="58" y="70" width="13" height="21" rx="4" fill={skin} />
        {/* body */}
        <path d="M20 160 Q20 95 64 89 Q106 95 106 160 Z" fill={suit} />
        {/* shirt */}
        <path d="M54 89 L64.5 113 L75 89 Z" fill="#ffffff" />
        {/* lapels */}
        <path d="M50 92 L64.5 120 L55 160 L40 160 Z" fill="#00000026" />
        <path d="M79 92 L64.5 120 L74 160 L89 160 Z" fill="#00000026" />
        {/* collar */}
        <path d="M54 89 L60 98 L64.5 93 Z" fill="#f1f5f9" />
        <path d="M75 89 L69 98 L64.5 93 Z" fill="#f1f5f9" />
        {/* tie */}
        <path d="M62.5 95 L66.5 95 L67.5 100 L66 104 L68 126 L64.5 131 L61 126 L63 104 L61.5 100 Z" fill={tie} />
        {/* ear */}
        <ellipse cx="52" cy="59" rx="2.6" ry="4.2" fill={skin} />
        {/* face */}
        <path d="M52 52 Q52 40 66 40 Q80 40 80 54 L80 62 Q79 74 66 76 Q53 74 52 62 Z" fill={skin} />
        {/* nose */}
        <path d="M80 56 L84 62.5 L80 63.5" fill={skin} stroke="#00000030" strokeWidth="1" strokeLinejoin="round" />
        {/* hair */}
        <path d="M51 57 Q47 35 66 34 Q85 34 81 52 Q76 43 66 43.5 Q56 44 55 58 Z" fill={hair} />
        {/* eyebrow, eye */}
        <path d="M69.5 52 L78 50.8" stroke={hair} strokeWidth="1.9" strokeLinecap="round" />
        <ellipse cx="74" cy="56" rx="1.7" ry="1.2" fill="#1f2937" />
        {/* calm, serious mouth */}
        <path d="M70 68.5 Q74 69.5 77.5 67.8" stroke="#7c2d12" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </g>
);

const HandshakeArt = () => (
    <div className="w-full max-w-[250px] mx-auto">
        <style>{`
            @keyframes hsShake{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-2.5px) rotate(-2deg)}75%{transform:translateY(2.5px) rotate(2deg)}}
            @keyframes hsFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
            @keyframes hsTwinkle{0%,100%{opacity:.25;transform:scale(.7)}50%{opacity:1;transform:scale(1.15)}}
            .hs-shake{animation:hsShake 1.1s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
            .hs-coin{animation:hsFloat 2.4s ease-in-out infinite}
            .hs-coin2{animation:hsFloat 2.9s ease-in-out .6s infinite}
            .hs-star{animation:hsTwinkle 1.6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
        `}</style>
        <svg viewBox="0 0 240 160" className="w-full h-auto" role="img" aria-label="Two business partners shaking hands">
            <circle cx="120" cy="92" r="64" fill="#fef3c7" opacity=".75" />

            {/* Title banner */}
            <rect x="34" y="3" width="172" height="20" rx="10" fill="#f59e0b" />
            <text x="120" y="16.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">Software Access Partners</text>

            {/* Left man (faces right) */}
            <Man suit="#1e3a8a" tie="#dc2626" skin="#f5c6a0" hair="#1f2937" />

            {/* Right man (mirrored, faces left) */}
            <g transform="translate(240 0) scale(-1 1)">
                <Man suit="#047857" tie="#f59e0b" skin="#e8b48a" hair="#451a03" />
            </g>

            {/* Handshake */}
            <g className="hs-shake">
                <line x1="90" y1="106" x2="114" y2="103" stroke="#1e3a8a" strokeWidth="13" strokeLinecap="round" />
                <line x1="150" y1="106" x2="126" y2="103" stroke="#047857" strokeWidth="13" strokeLinecap="round" />
                <ellipse cx="120" cy="103" rx="12" ry="8.5" fill="#f5c6a0" />
                <path d="M112 101 Q120 97 128 101" stroke="#d99a6c" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                <path d="M114 106 Q120 109 126 106" stroke="#d99a6c" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            </g>

            {/* Floating coins */}
            <g className="hs-coin">
                <circle cx="120" cy="42" r="10" fill="#fbbf24" stroke="#d97706" strokeWidth="2" />
                <text x="120" y="46.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#92400e">৳</text>
            </g>
            <g className="hs-coin2">
                <circle cx="100" cy="34" r="6" fill="#fcd34d" stroke="#d97706" strokeWidth="1.5" />
                <circle cx="140" cy="34" r="6" fill="#fcd34d" stroke="#d97706" strokeWidth="1.5" />
            </g>

            {/* Sparkles */}
            <path className="hs-star" d="M104 80 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#f59e0b" />
            <path className="hs-star" style={{ animationDelay: ".5s" }} d="M136 80 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#10b981" />
        </svg>
    </div>
);

const Subscription = () => {
    const navigate = useNavigate();
    const [selected, setSelected] = useState("visionary");
    const [openFaq, setOpenFaq] = useState(0);

    const { daysLeft, totalDays, percent } = useMemo(() => {
        const now = new Date();
        const start = new Date(CURRENT.start);
        const end = new Date(CURRENT.expiry);
        const total = Math.max(Math.round((end - start) / 86400000), 1);
        const left = Math.max(Math.ceil((end - now) / 86400000), 0);
        return { daysLeft: left, totalDays: total, percent: Math.min(Math.max(((total - left) / total) * 100, 0), 100) };
    }, []);

    const selectedPlan = PLANS.find((p) => p.id === selected);
    const newExpiry = addMonths(CURRENT.expiry, selectedPlan.months);

    const handlePay = () => {
        toast.success(`${selectedPlan.name} selected! Payment option coming soon.`);
    };

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-6xl mx-auto flex flex-col gap-4 sm:gap-5">
                {/* Back */}
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="self-start inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-white text-brand-700 text-xs font-bold border border-slate-200 hover:bg-brand-50 transition cursor-pointer"
                >
                    <FaArrowLeft size={11} /> Back
                </button>

                {/* Hero */}
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 to-brand-800 px-5 py-8 sm:px-8 sm:py-10">
                    <div className="absolute -top-14 -right-14 w-56 h-56 bg-white/10 rounded-full"></div>
                    <div className="absolute -bottom-20 -left-12 w-60 h-60 bg-white/10 rounded-full"></div>
                    <div className="absolute top-6 right-10 text-4xl opacity-30 hidden sm:block">✨</div>
                    <div className="absolute bottom-6 right-24 text-3xl opacity-30 hidden sm:block">🌿</div>

                    <div className="relative flex flex-col sm:flex-row items-center gap-5 sm:gap-7 text-center sm:text-left">
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 overflow-hidden">
                            <img src={fav} alt="Logo" className="w-16 h-16 sm:w-20 sm:h-20 object-contain" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold">
                                <FaSmile size={11} /> Your business is in good hands
                            </span>
                            <h1 className="text-lg sm:text-2xl font-semibold text-white leading-snug mt-3">
                                Smart dealers invest in peace of mind.
                            </h1>
                            <p className="text-brand-100 text-sm sm:text-base mt-2 max-w-xl">
                                Every taka you invest here brings back time, clarity and confidence. Relax, run your business
                                smartly and let us take care of the rest.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Current plan */}
                <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
                    <SectionTitle icon={<FaCalendarCheck className="text-brand-600" size={14} />}>Your Current Package</SectionTitle>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                        <FaChartLine size={20} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none mb-1">Active Package</p>
                                        <p className="text-lg font-extrabold text-slate-800">{CURRENT.planName}</p>
                                    </div>
                                </div>
                                <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    {CURRENT.status}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-3 mt-4">
                                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-3">
                                    <p className="text-[10px] font-bold uppercase text-slate-400">Started</p>
                                    <p className="text-sm font-bold text-slate-800 mt-0.5">{fmtDate(CURRENT.start)}</p>
                                </div>
                                <div className="rounded-xl bg-brand-50 border border-brand-100 px-3.5 py-3">
                                    <p className="text-[10px] font-bold uppercase text-brand-400">Expires On</p>
                                    <p className="text-sm font-bold text-brand-700 mt-0.5">{fmtDate(CURRENT.expiry)}</p>
                                </div>
                            </div>

                            <div className="mt-4">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1.5">
                                    <span>Package usage</span>
                                    <span className="text-brand-700">{daysLeft} days left of {totalDays}</span>
                                </div>
                                <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all"
                                        style={{ width: `${percent}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl border border-amber-200 p-4 sm:p-5 flex flex-col justify-between gap-3">
                            <div>
                                <HandshakeArt />
                            </div>
                            <div className="rounded-xl bg-white/70 border border-amber-200 px-3 py-2.5">
                                <p className="text-[12px] leading-relaxed text-slate-700 font-medium">
                                    “সৎ ও আমানতদার ব্যবসায়ী নবী, সিদ্দীক ও শহীদদের সঙ্গে থাকবে।”
                                </p>
                                <p className="text-[10px] font-semibold text-amber-700 mt-1">— আত-তিরমিজি, হাদিস: ১২০৯</p>
                            </div>
                            <a
                                href="#packages"
                                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition active:scale-95"
                            >
                                <FaRocket size={12} /> Renew / Upgrade
                            </a>
                        </div>
                    </div>
                </div>

                {/* Benefits */}
                <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
                    <SectionTitle>Why Smart Dealers Stay With Us</SectionTitle>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {BENEFITS.map((b) => (
                            <div key={b.title} className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-brand-200 hover:shadow-sm transition">
                                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${b.color}`}>{b.icon}</div>
                                <p className="text-sm font-bold text-slate-800 mt-3">{b.title}</p>
                                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{b.text}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Packages */}
                <div id="packages" className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5 scroll-mt-20">
                    <SectionTitle icon={<FaGem className="text-brand-600" size={14} />}>Choose Your Package</SectionTitle>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3">
                        {PLANS.map((p) => {
                            const active = selected === p.id;
                            const isCurrent = CURRENT.planId === p.id;
                            return (
                                <div
                                    key={p.id}
                                    onClick={() => setSelected(p.id)}
                                    className={`relative cursor-pointer bg-white rounded-3xl border-2 p-5 flex flex-col transition-all ${active ? "border-brand-500 shadow-xl shadow-brand-100 md:-translate-y-1" : "border-slate-200 hover:border-brand-300"
                                        } ${p.recommended ? "md:scale-[1.03]" : ""}`}
                                >
                                    {p.recommended && (
                                        <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-white text-[11px] font-extrabold uppercase tracking-wide shadow-md whitespace-nowrap">
                                            <FaStar size={10} /> Recommended · Best Choice
                                        </span>
                                    )}
                                    {isCurrent && (
                                        <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                            Current
                                        </span>
                                    )}

                                    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${p.accent} text-white flex items-center justify-center shadow-lg`}>
                                        {p.icon}
                                    </div>
                                    <h3 className="text-xl font-extrabold text-slate-800 mt-4">{p.name}</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">{p.tagline}</p>

                                    <div className="mt-4 flex items-end gap-1.5">
                                        <span className="text-3xl font-extrabold text-slate-900">{fmtMoney(p.price)}</span>
                                        <span className="text-xs font-semibold text-slate-400 pb-1.5">/ {p.months} month{p.months > 1 ? "s" : ""}</span>
                                    </div>
                                    <p className="text-[11px] font-semibold text-brand-600 mt-0.5">
                                        Only {fmtMoney(Math.round(p.price / p.months))} per month
                                    </p>

                                    <ul className="mt-4 space-y-2 flex-1">
                                        {p.features.map((f) => (
                                            <li key={f} className="flex items-start gap-2 text-xs text-slate-600">
                                                <FaCheckCircle size={13} className="text-emerald-500 mt-0.5 shrink-0" />
                                                <span>{f}</span>
                                            </li>
                                        ))}
                                    </ul>

                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setSelected(p.id);
                                        }}
                                        className={`mt-5 w-full min-h-[44px] rounded-xl text-sm font-semibold transition cursor-pointer active:scale-95 ${active ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                                            }`}
                                    >
                                        {active ? "✓ Selected" : "Select Package"}
                                    </button>
                                </div>
                            );
                        })}
                    </div>

                    {/* Summary */}
                    <div className="mt-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${selectedPlan.soft}`}>{selectedPlan.icon}</div>
                            <div>
                                <p className="text-sm font-extrabold text-slate-800">
                                    {selectedPlan.name} · {selectedPlan.months} month{selectedPlan.months > 1 ? "s" : ""}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Your package will run until{" "}
                                    <b className="text-brand-700">{fmtDate(newExpiry)}</b>
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <p className="text-2xl font-extrabold text-slate-900">{fmtMoney(selectedPlan.price)}</p>
                            <button
                                type="button"
                                onClick={handlePay}
                                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-7 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold cursor-pointer active:scale-95 transition"
                            >
                                <FaRocket size={13} /> Continue to Payment
                            </button>
                        </div>
                    </div>

                    {/* Payment methods */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-600">Pay easily with:</span>
                        {["bKash", "Nagad", "Rocket", "Bank Transfer", "Cash"].map((m) => (
                            <span key={m} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 font-semibold text-slate-600">
                                {m === "Bank Transfer" ? <FaUniversity size={10} /> : <FaMobileAlt size={10} />} {m}
                            </span>
                        ))}
                    </div>
                </div>

                {/* Payment history */}
                <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
                    <SectionTitle icon={<FaHistory className="text-brand-600" size={14} />}>Payment History</SectionTitle>

                    {/* Mobile */}
                    <div className="md:hidden space-y-2">
                        {HISTORY.map((h) => (
                            <div key={h.id} className="bg-white rounded-xl border border-slate-200 p-3">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-800">{h.plan}</p>
                                        <p className="text-[11px] text-slate-400">{h.id}</p>
                                    </div>
                                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">{h.status}</span>
                                </div>
                                <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                                    <span>{fmtDate(h.date)} · {h.method}</span>
                                    <span className="text-sm font-extrabold text-slate-800">{fmtMoney(h.amount)}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => downloadReceipt(h)}
                                    className="mt-2.5 w-full inline-flex items-center justify-center gap-2 min-h-[38px] rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer"
                                >
                                    <FaDownload size={11} /> Download Receipt
                                </button>
                            </div>
                        ))}
                    </div>

                    {/* Desktop */}
                    <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                        <table className="w-full min-w-[720px] text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
                                    <th className="py-3 px-4">Date</th>
                                    <th className="py-3 px-4">Invoice</th>
                                    <th className="py-3 px-4">Package</th>
                                    <th className="py-3 px-4">Method</th>
                                    <th className="py-3 px-4 text-right">Amount</th>
                                    <th className="py-3 px-4 text-center">Status</th>
                                    <th className="py-3 px-4 text-center">Receipt</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                                {HISTORY.map((h) => (
                                    <tr key={h.id} className="hover:bg-slate-50">
                                        <td className="py-3 px-4 whitespace-nowrap font-semibold">{fmtDate(h.date)}</td>
                                        <td className="py-3 px-4 text-xs text-slate-500">{h.id}</td>
                                        <td className="py-3 px-4">
                                            <p className="font-bold text-slate-800">{h.plan}</p>
                                            <p className="text-xs text-slate-400">{h.months} month{h.months > 1 ? "s" : ""}</p>
                                        </td>
                                        <td className="py-3 px-4">
                                            <p>{h.method}</p>
                                            <p className="text-[11px] text-slate-400">{h.trx}</p>
                                        </td>
                                        <td className="py-3 px-4 text-right font-extrabold text-slate-800">{fmtMoney(h.amount)}</td>
                                        <td className="py-3 px-4 text-center">
                                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">{h.status}</span>
                                        </td>
                                        <td className="py-3 px-4 text-center">
                                            <button
                                                type="button"
                                                onClick={() => downloadReceipt(h)}
                                                title="Download receipt"
                                                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer"
                                            >
                                                <FaDownload size={11} /> Download
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* FAQ + Support */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
                    <div className="lg:col-span-2 bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
                        <SectionTitle>Quick Answers</SectionTitle>
                        <div className="space-y-2">
                            {FAQ.map((f, i) => {
                                const open = openFaq === i;
                                return (
                                    <div key={f.q} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                                        <button
                                            type="button"
                                            onClick={() => setOpenFaq(open ? -1 : i)}
                                            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer"
                                        >
                                            <span className="text-sm font-semibold text-slate-800">{f.q}</span>
                                            <FaChevronDown size={12} className={`text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                                        </button>
                                        {open && <p className="px-4 pb-4 text-xs text-slate-500 leading-relaxed">{f.a}</p>}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 to-brand-800 p-5 flex flex-col justify-between gap-4">
                        <div className="absolute -top-10 -right-10 w-36 h-36 bg-white/10 rounded-full"></div>
                        <div className="relative">
                            <div className="w-12 h-12 rounded-2xl bg-white/20 border border-white/30 text-white flex items-center justify-center">
                                <FaHeadset size={20} />
                            </div>
                            <h3 className="text-lg font-extrabold text-white mt-3">We're always with you</h3>
                            <p className="text-brand-100 text-xs mt-1 leading-relaxed">
                                Need help choosing the right package? Talk to our team, we'll gladly guide you.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate("/support")}
                            className="relative inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-white text-brand-700 text-sm font-semibold hover:bg-brand-50 cursor-pointer active:scale-95 transition"
                        >
                            <FaHeadset size={13} /> Contact Support
                        </button>
                    </div>
                </div>

                {/* Footer vibe */}
                <div className="text-center py-4">
                    <p className="text-sm font-semibold text-slate-600 flex items-center justify-center gap-2">
                        <FaCloudUploadAlt className="text-brand-500" /> Your data is safe, your business is growing, and we're proud to be part of your journey.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Subscription;