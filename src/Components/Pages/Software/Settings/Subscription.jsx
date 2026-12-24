import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import useAxiosClient from "../../../../hooks/useAxiosClient";
import {
    FaArrowLeft,
    FaCopy,
    FaChevronLeft,
    FaChevronRight,
    FaCrown,
    FaRocket,
    FaSeedling,
    FaChartLine,
    FaCheckCircle,
    FaCalendarCheck,
    FaDownload,
    FaEye,
    FaPrint,
    FaTimes,
    FaHistory,
    FaHeadset,
    FaShieldAlt,
    FaCloudUploadAlt,
    FaBolt,
    FaUsers,
    FaMobileAlt,
    FaChevronDown,
    FaStar,
    FaGem,
    FaSmile,
    FaGift,
    FaPercent,
    FaBell,
} from "react-icons/fa";
import fav from "../../../../assets/squirrelpeacelogo.png";

// ===== Static data (পরে dynamic করবেন) =====
const CURRENT = {
    planId: "growth",
    planName: "Growth Pro",
    start: "2026-10-05",
    expiry: "2027-01-05",
    status: "সক্রিয়",
};

const PLANS = [
    {
        id: "smart",
        name: "Smart Start",
        tagline: "স্মার্টভাবে শুরু করুন, দ্রুত এগিয়ে যান",
        months: 1,
        price: 1000,
        icon: <FaSeedling size={22} />,
        accent: "from-sky-500 to-sky-700",
        soft: "bg-sky-50 text-sky-600",
        features: ["সফটওয়্যারের পূর্ণ ব্যবহার", "আনলিমিটেড বিক্রয় ও ক্রয় এন্ট্রি", "সব রিপোর্ট অন্তর্ভুক্ত", "স্ট্যান্ডার্ড সাপোর্ট"],
    },
    {
        id: "growth",
        name: "Growth Pro",
        tagline: "বেড়ে ওঠা ব্যবসার জন্য",
        months: 3,
        price: 2700,
        icon: <FaChartLine size={22} />,
        accent: "from-emerald-500 to-emerald-700",
        soft: "bg-emerald-50 text-emerald-600",
        features: ["স্মার্ট স্টার্টের সবকিছু", "মাসিক প্যাকেজের তুলনায় ৳300 সাশ্রয়", "দ্রুত সাপোর্ট রিপ্লাই", "বিনামূল্যে ডাটা ব্যাকআপ চেক"],
    },
    {
        id: "visionary",
        name: "Visionary",
        tagline: "বুদ্ধিমান ডিলারদের পছন্দ",
        months: 6,
        price: 5000,
        icon: <FaCrown size={22} />,
        accent: "from-brand-500 to-brand-800",
        soft: "bg-brand-50 text-brand-600",
        recommended: true,
        features: [
            "গ্রোথ প্রো-এর সবকিছু",
            "6 মাস দুশ্চিন্তাহীন ব্যবসা",
            "মাসিক প্যাকেজের তুলনায় ৳1000 সাশ্রয়",
            "সর্বোচ্চ অগ্রাধিকার সাপোর্ট ও লাইভ মিট সহায়তা",
            "নতুন ফিচার সবার আগে বিনামূল্যে ব্যবহার",
            "আপনার টিমের জন্য বিশেষ অনবোর্ডিং",
        ],
    },
];

const HISTORY_PER_PAGE = 30;

const BENEFITS = [
    { icon: <FaBolt size={18} />, title: "প্রতিদিন ঘণ্টার পর ঘণ্টা সময় বাঁচান", text: "স্টক, বিক্রয়, হিসাব-নিকাশ — সবকিছু এক জায়গায়, মুহূর্তেই প্রস্তুত।", color: "bg-amber-50 text-amber-600" },
    { icon: <FaShieldAlt size={18} />, title: "আপনার ডাটা থাকবে নিরাপদ", text: "আপনার ব্যবসার জন্য আলাদা ও সুরক্ষিত ডাটা। নিশ্চিন্তে ঘুমান।", color: "bg-emerald-50 text-emerald-600" },
    { icon: <FaUsers size={18} />, title: "পুরো টিম থাকবে একসাথে", text: "এসআর, ম্যানেজার, ডেলিভারি ম্যান — সবাই একসাথে সহজে কাজ করতে পারবে।", color: "bg-sky-50 text-sky-600" },
    { icon: <FaMobileAlt size={18} />, title: "যেকোনো জায়গা থেকে কাজ করুন", text: "ফোন, ট্যাবলেট বা কম্পিউটার — আপনার ব্যবসা থাকবে সবসময় আপনার সাথে।", color: "bg-rose-50 text-rose-600" },
];

const FAQ = [
    { q: "আমি কীভাবে আমার প্যাকেজ রিনিউ করব?", a: "উপর থেকে যেকোনো প্যাকেজ বেছে নিয়ে পেমেন্ট সম্পন্ন করুন। আপনার বর্তমান মেয়াদ শেষ হওয়ার পর থেকেই নতুন মেয়াদ শুরু হবে, তাই একটি দিনও নষ্ট হবে না।" },
    { q: "প্যাকেজের মেয়াদ শেষ হয়ে গেলে কি আমার ডাটা নিরাপদ থাকবে?", a: "হ্যাঁ। আপনার ব্যবসার ডাটা সবসময় নিরাপদ থাকে। শুধু রিনিউ করুন এবং যেখানে থেমেছিলেন সেখান থেকেই আবার শুরু করুন।" },
    { q: "আমি কি যেকোনো সময় বড় প্যাকেজে আপগ্রেড করতে পারব?", a: "অবশ্যই। আপনি যখন খুশি বড় প্যাকেজে যেতে পারবেন, আর এতে আমাদের টিম আপনাকে সাহায্য করবে।" },
    { q: "কোন কোন পেমেন্ট মাধ্যম ব্যবহার করা যাবে?", a: "বিকাশ, নগদ ও রকেট। টাকা পাঠিয়ে আমাদের ট্রানজেকশন আইডি দিন, আমরা দ্রুত আপনার প্যাকেজ চালু করে দেব।" },
    { q: "আমার পেমেন্টের রিসিট কোথায় পাব?", a: "পেমেন্ট হিস্ট্রি সেকশনে গিয়ে আপনার পেমেন্টের পাশের ভিউ বাটনে ক্লিক করুন। রিসিট খুলে গেলে সেখান থেকে PDF ডাউনলোড বা প্রিন্ট করতে পারবেন। পেমেন্ট অ্যাপ্রুভ হওয়ার পর রিসিট ভিউ করা যাবে।" },
    { q: "সাপোর্টের সাথে কীভাবে যোগাযোগ করব?", a: "এই পেজের কন্টাক্ট সাপোর্ট বাটনে ক্লিক করে আমাদের টিমের সাথে যোগাযোগ করুন।" },
];

const fmtMoney = (n) => `৳${Number(n).toLocaleString("en-IN")}`;
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fmtDay = (v) => {
    const d = new Date(`${v}T00:00:00`);
    return isNaN(d) ? "-" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

// Demo number (dynamic korar somoy change korben)
const PAY_METHODS = [
    { id: "bkash", name: "bKash", number: "01612002913", color: "bg-pink-600", soft: "bg-pink-50 border-pink-200 text-pink-700" },
    { id: "nagad", name: "Nagad", number: "0171213413412", color: "bg-orange-500", soft: "bg-orange-50 border-orange-200 text-orange-700" },
    { id: "rocket", name: "Rocket", number: "01923134234", color: "bg-purple-600", soft: "bg-purple-50 border-purple-200 text-purple-700" },
];

// Running month theke package er month gulo
const getPackageMonths = (count, endDate) => {
    let y;
    let m;
    if (/^\d{4}-\d{2}-\d{2}$/.test(endDate || "")) {
        // বর্তমান প্যাকেজের End Date যে মাসে, তার পরের মাস থেকে শুরু
        const [ey, em] = endDate.split("-").map(Number);
        y = ey;
        m = em; // JS month index এ em মানে পরের মাস
    } else {
        const now = new Date();
        y = now.getFullYear();
        m = now.getMonth();
    }
    return Array.from({ length: count }, (_, i) =>
        new Date(y, m + i, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    );
};
const fmtDate = (d) =>
    new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const fmtTime = (v) => {
    const d = new Date(v);
    if (isNaN(d)) return "";
    const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
    const day = d.toLocaleDateString("en-US", { weekday: "long" });
    return `${time}, ${day}`;
};
const PayBadge = ({ paid, rejected }) =>
    rejected ? (
        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">Rejected</span>
    ) :
        paid ? (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">Paid</span>
        ) : (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[11px] font-bold">Pending</span>
        );

const OfferTimer = ({ endDate, now }) => {
    const left = Math.floor((new Date(`${endDate}T23:59:59+06:00`).getTime() - now) / 1000);
    if (left <= 0) return null;
    const parts = [
        ["দিন", Math.floor(left / 86400)],
        ["ঘণ্টা", Math.floor((left % 86400) / 3600)],
        ["মিনিট", Math.floor((left % 3600) / 60)],
        ["সেকেন্ড", left % 60],
    ];
    return (
        <div className="flex items-center gap-1">
            {parts.map(([l, v]) => (
                <div key={l} className="min-w-[40px] rounded-lg bg-white border border-brand-100 px-1.5 py-0.5 text-center">
                    <p className="text-xs font-extrabold text-brand-700 tabular-nums leading-tight">{String(v).padStart(2, "0")}</p>
                    <p className="bn-font text-[9px] font-semibold text-slate-400 leading-none">{l}</p>
                </div>
            ))}
        </div>
    );
};

const SectionTitle = ({ icon, children }) => (
    <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span className="w-1.5 h-5 bg-brand-600 rounded-full inline-block"></span>
        {icon}
        {children}
    </h2>
);

const buildReceiptHtml = (p) => {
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
${p.coupon ? `<tr><td>Package Price</td><td>${fmtMoney(p.originalAmount)}</td></tr><tr><td>Coupon (${p.coupon})</td><td>- ${fmtMoney(p.discount)}</td></tr>` : ""}
<tr><td>Transaction ID</td><td>${p.trx}</td></tr>
<tr class="total"><td>Total Paid</td><td>${fmtMoney(p.amount)}</td></tr>
</table>
<p class="foot">Thank you for growing your business with us. 💚</p>
</div></body></html>`;
    return html;
};

const printReceipt = (p) => {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.srcdoc = buildReceiptHtml(p);
    iframe.onload = () => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => iframe.remove(), 60000);
    };
    document.body.appendChild(iframe);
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

const NotifPager = ({ page, total, onChange }) => (
    <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 bg-white">
        <span className="text-xs text-slate-500">
            Page <b className="text-slate-700">{page}</b> of <b className="text-slate-700">{total}</b>
        </span>
        <div className="flex items-center gap-2">
            <button
                type="button"
                onClick={() => onChange(page - 1)}
                disabled={page === 1}
                aria-label="Previous page"
                className="h-10 px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
                <FaChevronLeft size={10} /> <span className="hidden sm:inline">Previous</span>
            </button>
            <button
                type="button"
                onClick={() => onChange(page + 1)}
                disabled={page === total}
                aria-label="Next page"
                className="h-10 px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
                <span className="hidden sm:inline">Next</span> <FaChevronRight size={10} />
            </button>
        </div>
    </div>
);

const Subscription = () => {
    const navigate = useNavigate();
    const axiosClient = useAxiosClient();
    const [sending, setSending] = useState(false);
    const [clientInfo, setClientInfo] = useState(null);
    const [offers, setOffers] = useState([]);
    const offsetRef = useRef(0);
    const [nowTs, setNowTs] = useState(Date.now());
    useEffect(() => {
        const sync = () => {
            const t0 = Date.now();
            axiosClient
                .get("/server-time")
                .then((r) => {
                    if (r.data?.now) offsetRef.current = r.data.now - (t0 + Date.now()) / 2;
                })
                .catch(() => { });
        };
        sync();
        window.addEventListener("focus", sync);
        const t = setInterval(() => setNowTs(Date.now() + offsetRef.current), 1000);
        const s = setInterval(sync, 5 * 60000);
        return () => {
            window.removeEventListener("focus", sync);
            clearInterval(t);
            clearInterval(s);
        };
        // eslint-disable-next-line
    }, []);

    useEffect(() => {
        const load = () =>
            axiosClient
                .get("/client/me")
                .then((r) => setClientInfo(r.data))
                .catch(() => { });
        load();
        window.addEventListener("focus", load);
        return () => window.removeEventListener("focus", load);
        // eslint-disable-next-line
    }, []);

    useEffect(() => {
        const loadOffers = () =>
            axiosClient
                .get("/offer/my")
                .then((r) => setOffers(Array.isArray(r.data) ? r.data : []))
                .catch(() => { });
        loadOffers();
        window.addEventListener("focus", loadOffers);
        const iv = setInterval(loadOffers, 60000);
        return () => {
            window.removeEventListener("focus", loadOffers);
            clearInterval(iv);
        };
        // eslint-disable-next-line
    }, []);

    const CURRENT = useMemo(() => {
        const p = PLANS.find((x) => x.id === clientInfo?.planId);
        const start = clientInfo?.startDate || "";
        const expiry = clientInfo?.endDate || "";
        const has = !!(p && start && expiry);
        const expired = has && new Date(`${expiry}T23:59:59+06:00`).getTime() < nowTs;
        const g = Number.isInteger(clientInfo?.graceDays) && clientInfo.graceDays >= 0 ? clientInfo.graceDays : 7;
        const expireAt = has ? new Date(`${expiry}T00:00:00+06:00`).getTime() + (1 + g) * 86400000 : 0;
        return {
            planId: p ? p.id : "",
            planName: p ? p.name : "কোনো প্যাকেজ নেই",
            start,
            expiry,
            has,
            expireAt,
            graceDays: g,
            status: !has ? "নেই" : expired ? "মেয়াদ শেষ" : "সক্রিয়",
        };
    }, [clientInfo, nowTs]);
    const attemptRef = useRef("");

    // step 1/2/3 complete হলে admin এর Subscription Process এ track হবে
    const trackStep = (step, planId, method) => {
        if (!attemptRef.current) return;
        axiosClient
            .post("/subscription/process", { attemptId: attemptRef.current, planId, step, method: method || "" })
            .catch(() => { });
    };
    const [selected, setSelected] = useState("visionary");
    const [openFaq, setOpenFaq] = useState(-1);
    const [historyPage, setHistoryPage] = useState(1);
    const [payPlan, setPayPlan] = useState(null);
    const [payMethod, setPayMethod] = useState(null);
    const [payStep, setPayStep] = useState("confirm"); // confirm > method > send > verify > done
    const [senderNumber, setSenderNumber] = useState("");
    const [senderError, setSenderError] = useState("");
    const [trxId, setTrxId] = useState("");
    const [trxError, setTrxError] = useState("");
    const [note, setNote] = useState("");
    const [couponInput, setCouponInput] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [couponError, setCouponError] = useState("");
    const [couponLoading, setCouponLoading] = useState(false);
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [receiptModal, setReceiptModal] = useState(null);

    const fetchHistory = async () => {
        try {
            const res = await axiosClient.get("/subscription/my");
            const list = Array.isArray(res.data) ? res.data : [];
            setHistory(
                list.map((x) => {
                    const paid = x.status === "Approved";
                    const rejected = x.status === "Rejected";
                    return {
                        _id: x._id,
                        id: x.invoiceNo || "N/A",
                        date: x.createdAt,
                        approvedAt: x.approvedAt || x.createdAt,
                        rejectedAt: x.rejectedAt || x.createdAt,
                        plan: x.planName,
                        months: x.monthCount,
                        amount: x.amount,
                        method: x.method,
                        sender: x.senderNumber,
                        trx: x.trxId || "N/A",
                        coupon: x.couponCode || "",
                        originalAmount: x.originalAmount || x.amount,
                        discount: x.discountAmount || 0,
                        paid,
                        rejected,
                        status: paid ? "Paid" : rejected ? "Rejected" : "Pending",
                    };
                })
            );
        } catch (error) {
            console.error("Error fetching payment history", error);
        } finally {
            setHistoryLoading(false);
        }
    };

    useEffect(() => {
        fetchHistory();
        window.addEventListener("focus", fetchHistory);
        const iv = setInterval(fetchHistory, 20000);
        return () => {
            window.removeEventListener("focus", fetchHistory);
            clearInterval(iv);
        };
        // eslint-disable-next-line
    }, []);

    const closePayModal = () => {
        attemptRef.current = "";
        setPayPlan(null);
        setPayMethod(null);
        setPayStep("confirm");
        setSenderNumber("");
        setSenderError("");
        setTrxId("");
        setTrxError("");
        setNote("");
        setCouponInput("");
        setAppliedCoupon(null);
        setCouponError("");
    };

    const handleSelectPlan = (plan) => {
        closePayModal();
        setSelected(plan.id);
        setPayPlan(plan);
    };

    // 30 minute por modal nije theke close hobe
    const isPayOpen = Boolean(payPlan);
    useEffect(() => {
        if (!isPayOpen) return;
        const timer = setTimeout(() => {
            setPayPlan(null);
            setPayMethod(null);
            setPayStep("confirm");
            setSenderNumber("");
            setSenderError("");
            setTrxId("");
            setTrxError("");
            setNote("");
            setCouponInput("");
            setAppliedCoupon(null);
            setCouponError("");
        }, 30 * 60 * 1000);
        return () => clearTimeout(timer);
    }, [isPayOpen]);

    const paySave = payPlan ? PLANS.find((x) => x.months === 1).price * payPlan.months - payPlan.price : 0;
    const eligibleOffers = payPlan ? offers.filter((o) => (o.plans || []).includes(payPlan.id)) : [];
    const couponMatch = eligibleOffers.find((o) => String(o.coupon || "") === couponInput);
    const couponDisc = appliedCoupon ? appliedCoupon.discount : 0;
    const payFinal = payPlan ? payPlan.price - couponDisc : 0;
    const totalSave = paySave + couponDisc;

    const handleApplyCoupon = async () => {
        if (!couponMatch || couponLoading || !payPlan) return;
        setCouponLoading(true);
        setCouponError("");
        try {
            const res = await axiosClient.post("/subscription/coupon", { coupon: couponInput, planId: payPlan.id });
            setAppliedCoupon(res.data);
            toast.success("কুপন অ্যাপ্লাই হয়েছে!");
        } catch (error) {
            setCouponError(error.response?.data?.message || "কুপন অ্যাপ্লাই করা যায়নি।");
        } finally {
            setCouponLoading(false);
        }
    };

    const removeCoupon = () => {
        setAppliedCoupon(null);
        setCouponInput("");
        setCouponError("");
    };

    const handleConfirmPackage = () => {
        if (!attemptRef.current) {
            attemptRef.current = window.crypto?.randomUUID
                ? window.crypto.randomUUID()
                : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        }
        trackStep(1, payPlan.id, "");
        setPayStep("method");
    };

    const handleBack = () => {
        if (payStep === "confirm") closePayModal();
        else if (payStep === "method") setPayStep("confirm");
        else if (payStep === "send") setPayStep("method");
        else if (payStep === "verify") setPayStep("send");
    };

    const handleMethod = (method) => {
        if (payMethod?.id !== method.id) {
            setSenderNumber("");
            setSenderError("");
            setTrxId("");
            setTrxError("");
        }
        setPayMethod(method);
        trackStep(2, payPlan.id, method.id);
        setPayStep("send");
    };

    const handleCopy = async (number) => {
        try {
            await navigator.clipboard.writeText(number);
            toast.success("নম্বর কপি হয়েছে!");
        } catch {
            toast.error("নম্বর কপি করা যায়নি।");
        }
    };

    const handleSendMoney = (e) => {
        e.preventDefault();
        if (!/^01\d{9,10}$/.test(senderNumber)) {
            setSenderError(senderNumber ? "স্যার, সঠিক নম্বরটি দিন।" : "স্যার, যে নম্বর থেকে সেন্ড মানি করেছেন সেটি দিন।");
            return;
        }
        if (!/^[A-Z0-9]{6,20}$/.test(trxId)) {
            setTrxError(trxId ? "স্যার, সঠিক ট্রানজেকশন আইডি দিন।" : "স্যার, ট্রানজেকশন আইডি দিন।");
            return;
        }
        trackStep(3, payPlan.id, payMethod?.id);
        setPayStep("verify");
    };

    // সব step শেষ করে "Ji, pathiyechi" চাপলে তবেই request admin এর কাছে যাবে
    const handleConfirmPaid = async () => {
        if (sending || !payPlan || !payMethod) return;
        setSending(true);
        try {
            await axiosClient.post("/subscription", {
                planId: payPlan.id,
                method: payMethod.id,
                attemptId: attemptRef.current,
                coupon: appliedCoupon ? appliedCoupon.coupon : "",
                senderNumber,
                trxId,
                note: note.trim(),
            });
            fetchHistory();
            setPayStep("done");
        } catch (error) {
            toast.error(error.response?.data?.message || "অনুরোধ পাঠানো যায়নি, আবার চেষ্টা করুন।");
        } finally {
            setSending(false);
        }
    };

    const totalPages = Math.ceil(history.length / HISTORY_PER_PAGE) || 1;
    const safePage = Math.min(historyPage, totalPages);
    const currentHistory = history.slice((safePage - 1) * HISTORY_PER_PAGE, safePage * HISTORY_PER_PAGE);
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setHistoryPage(n);
    };

    // ===== Notification =====
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifShow, setNotifShow] = useState(false);
    const [newKeys, setNewKeys] = useState([]);
    const [notifPage, setNotifPage] = useState(1);
    const [highlight, setHighlight] = useState(null);
    const hlKey = highlight?.key;
    const [seenKeys, setSeenKeys] = useState(() => {
        try {
            const v = JSON.parse(localStorage.getItem("subscriptionNotifSeen") || "[]");
            return Array.isArray(v) ? v : [];
        } catch {
            return [];
        }
    });

    useEffect(() => {
        const onSeen = () => {
            try {
                const v = JSON.parse(localStorage.getItem("subscriptionNotifSeen") || "[]");
                if (Array.isArray(v)) setSeenKeys(v);
            } catch {
                // storage বন্ধ থাকলে কিছু করার নেই
            }
        };
        window.addEventListener("notif-seen", onSeen);
        return () => window.removeEventListener("notif-seen", onSeen);
    }, []);

    const DAY = 86400000;
    const todayStr = new Date(nowTs + 6 * 3600000).toISOString().slice(0, 10); // Dhaka date
    const todayStart = Date.parse(`${todayStr}T00:00:00+06:00`);
    const daysTo = (d) => Math.round((Date.parse(`${d}T00:00:00+06:00`) - todayStart) / DAY);

    const notifications = [];

    // প্যাকেজের মেয়াদ
    if (CURRENT.has) {
        const left = daysTo(CURRENT.expiry);
        const base = { type: "plan", target: "plan", at: todayStart, showTime: false };
        const who = clientInfo?._id || "";

        if (left >= 0 && left <= 7) {
            notifications.push({
                ...base,
                key: left <= 3 ? `end-${who}-${CURRENT.expiry}-${left}` : `end-week-${who}-${CURRENT.expiry}`,
                title: left === 0 ? "আজ আপনার প্যাকেজের শেষ দিন ⏰" : `প্যাকেজ শেষ হতে আর ${left} দিন বাকি ⏳`,
                message: `স্যার, আপনার ${CURRENT.planName} প্যাকেজের মেয়াদ ${fmtDay(CURRENT.expiry)} তারিখে শেষ হবে। নিরবচ্ছিন্নভাবে ব্যবসা চালাতে আগেই রিনিউ করে রাখুন।`,
            });
        } else if (left < 0) {
            const grace = Math.ceil((CURRENT.expireAt - nowTs) / DAY);
            if (grace > 0 && grace <= 3) {
                notifications.push({
                    ...base,
                    key: `grace-${who}-${CURRENT.expiry}-${grace}`,
                    title: grace === 1 ? "রিনিউ করার আজই শেষ সুযোগ 🚨" : `রিনিউ করার আর মাত্র ${grace} দিন বাকি 🚨`,
                    message: `স্যার, আপনার ${CURRENT.planName} প্যাকেজের মেয়াদ শেষ হয়ে গেছে। সার্ভিস বন্ধ হওয়ার আগেই অনুগ্রহ করে রিনিউ করুন।`,
                });
            } else {
                notifications.push({
                    ...base,
                    key: `expired-${who}-${CURRENT.expiry}`,
                    at: Date.parse(`${CURRENT.expiry}T00:00:00+06:00`) + DAY,
                    title: "আপনার প্যাকেজের মেয়াদ শেষ হয়েছে ⚠️",
                    message: `স্যার, ${fmtDay(CURRENT.expiry)} তারিখে আপনার ${CURRENT.planName} প্যাকেজের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে রিনিউ করুন।`,
                });
            }
        }
    }

    // প্যাকেজের মেয়াদ বাড়ানো হয়েছে
    const ext = clientInfo?.planExtend;
    const extAt = new Date(ext?.at || 0).getTime();
    if (ext?.to && extAt) {
        notifications.push({
            key: `extend-${clientInfo._id}-${ext.to}-${extAt}`,
            type: "extend",
            target: "plan",
            at: extAt,
            showTime: true,
            title: "আপনার প্যাকেজের মেয়াদ বাড়ানো হয়েছে ✅",
            message: `স্যার, আপনার ${PLANS.find((p) => p.id === ext.planId)?.name || ""} প্যাকেজের মেয়াদ ${fmtDay(ext.from)} থেকে বাড়িয়ে ${fmtDay(ext.to)} করা হয়েছে।`,
        });
    }

    // অফার
    offers.forEach((o) => {
        const left = daysTo(o.endDate);
        if (left < 0) return;
        const off = o.discountType === "percent" ? `${o.discountValue}%` : fmtMoney(o.discountValue);

        if (left <= 3) {
            notifications.push({
                key: `offer-end-${o._id}-${left}`,
                type: "offerEnd",
                target: `offer-${o._id}`,
                at: todayStart,
                showTime: false,
                title: left === 0 ? "অফারটির আজই শেষ দিন 🔥" : `অফার শেষ হতে আর ${left} দিন বাকি 🔥`,
                message: `"${o.name}" অফারে ${off} ছাড় পাওয়ার সুযোগ হাতছাড়া করবেন না স্যার।${o.coupon ? ` কুপন কোড: ${o.coupon}` : ""}`,
            });
        }

        notifications.push({
            key: `offer-${o._id}`,
            type: "offer",
            target: `offer-${o._id}`,
            at: Date.parse(`${o.startDate}T00:00:00+06:00`) || todayStart,
            showTime: false,
            title: "আপনার জন্য নতুন অফার এসেছে 🎁",
            message: `"${o.name}" — ${off} ছাড়!${o.coupon ? ` কুপন কোড: ${o.coupon}।` : ""} অফারটি চলবে ${fmtDay(o.endDate)} পর্যন্ত।`,
        });
    });

    // পেমেন্ট অ্যাপ্রুভ (শেষ ৩০ দিনের)
    history.forEach((h) => {
        const at = new Date(h.approvedAt).getTime();
        if (!h.paid || !at || nowTs - at > 30 * DAY) return;
        notifications.push({
            key: `pay-${h._id}`,
            type: "payment",
            target: `pay-${h._id}`,
            payId: h._id,
            at,
            showTime: true,
            title: "অভিনন্দন! পেমেন্ট অ্যাপ্রুভ হয়েছে 🎉",
            message: `স্যার, আপনার ${h.plan} প্যাকেজের (${h.months} মাস) ${fmtMoney(h.amount)} পেমেন্ট সফলভাবে অ্যাপ্রুভ হয়েছে। আমাদের সাথে থাকার জন্য ধন্যবাদ। 💚`,
        });
    });

    // পেমেন্ট রিজেক্ট
    history.forEach((h) => {
        const at = new Date(h.rejectedAt).getTime();
        if (!h.rejected || !at) return;
        notifications.push({
            key: `reject-${h._id}`,
            type: "rejected",
            target: `pay-${h._id}`,
            payId: h._id,
            at,
            showTime: true,
            title: "পেমেন্ট রিজেক্ট হয়েছে ❌",
            message: `স্যার, আপনার ${h.plan} প্যাকেজের (${h.months} মাস) ${fmtMoney(h.amount)} পেমেন্টটি রিজেক্ট হয়েছে। সঠিক তথ্য দিয়ে আবার চেষ্টা করুন অথবা সাপোর্টে যোগাযোগ করুন।`,
        });
    });

    // শুধু শেষ ৩০ দিনের নোটিফিকেশন
    const NOTIF_PER_PAGE = 10;
    const notifList = notifications.filter((n) => n.at >= todayStart - 7 * DAY).sort((a, b) => b.at - a.at);
    const notifTotalPages = Math.ceil(notifList.length / NOTIF_PER_PAGE) || 1;
    const notifSafePage = Math.min(notifPage, notifTotalPages);
    const notifItems = notifList.slice((notifSafePage - 1) * NOTIF_PER_PAGE, notifSafePage * NOTIF_PER_PAGE);
    const unreadCount = notifList.filter((n) => !seenKeys.includes(n.key)).length;

    const openNotif = () => {
        const keys = notifications.map((n) => n.key);
        setNewKeys(keys.filter((k) => !seenKeys.includes(k)));
        setNotifPage(1);
        const next = [...new Set([...seenKeys, ...keys])].slice(-300);
        setSeenKeys(next);
        try {
            localStorage.setItem("subscriptionNotifSeen", JSON.stringify(next));
        } catch {
            // storage বন্ধ থাকলে কিছু করার নেই
        }
        window.dispatchEvent(new Event("notif-seen"));
        setNotifOpen(true);
        setTimeout(() => setNotifShow(true), 10);
    };

    const closeNotif = () => {
        setNotifShow(false);
        setTimeout(() => setNotifOpen(false), 300);
    };

    const openNotifItem = (n) => {
        if (n.payId) {
            const idx = history.findIndex((x) => x._id === n.payId);
            if (idx >= 0) setHistoryPage(Math.floor(idx / HISTORY_PER_PAGE) + 1);
        }
        setHighlight({ key: n.target, at: Date.now() });
        closeNotif();
    };

    useEffect(() => {
        if (!highlight) return;
        const scroll = setTimeout(() => {
            const el = [...document.querySelectorAll(`[data-sub-target="${highlight.key}"]`)].find((e) => e.offsetParent !== null);
            if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 350);
        const clear = setTimeout(() => setHighlight(null), 4500);
        return () => {
            clearTimeout(scroll);
            clearTimeout(clear);
        };
    }, [highlight]);

    // Navbar এর notification থেকে আসলে সেই জায়গা দেখাবে
    const location = useLocation();
    useEffect(() => {
        const t = location.state?.notif;
        if (t?.type !== "subscription") return;
        if (t.payId) {
            const idx = history.findIndex((x) => x._id === t.payId);
            if (idx < 0) return;
            setHistoryPage(Math.floor(idx / HISTORY_PER_PAGE) + 1);
        } else if (t.target === "plan") {
            if (!clientInfo) return;
        } else if (!offers.some((o) => `offer-${o._id}` === t.target)) {
            return;
        }
        setHighlight({ key: t.target, at: Date.now() });
        navigate(location.pathname, { replace: true, state: null });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.state, history, offers, clientInfo]);

    const NOTIF_STYLE = {
        plan: { icon: <FaCalendarCheck size={16} />, color: "bg-rose-50 text-rose-600" },
        extend: { icon: <FaCalendarCheck size={16} />, color: "bg-emerald-50 text-emerald-600" },
        offer: { icon: <FaGift size={16} />, color: "bg-brand-50 text-brand-600" },
        offerEnd: { icon: <FaGift size={16} />, color: "bg-amber-50 text-amber-600" },
        payment: { icon: <FaCheckCircle size={16} />, color: "bg-emerald-50 text-emerald-600" },
        rejected: { icon: <FaTimes size={16} />, color: "bg-rose-50 text-rose-600" },
    };

    const { daysLeft, totalDays, percent } = useMemo(() => {
        if (!CURRENT.has) return { daysLeft: 0, totalDays: 0, percent: 0 };
        const now = new Date();
        const start = new Date(`${CURRENT.start}T00:00:00+06:00`);
        const end = new Date(`${CURRENT.expiry}T23:59:59+06:00`);
        const total = Math.max(Math.round((end - start) / 86400000), 1);
        const left = Math.max(Math.ceil((end - nowTs) / 86400000), 0);
        return { daysLeft: left, totalDays: total, percent: Math.min(Math.max(((total - left) / total) * 100, 0), 100) };
    }, [CURRENT]);

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@500;600;700&display=swap');
                .bn-font{font-family:'Hind Siliguri','Noto Sans Bengali','Nirmala UI',sans-serif}
            `}</style>
            <div className="max-w-6xl mx-auto flex flex-col gap-4 sm:gap-5">
                {/* Payment modal */}
                {payPlan && (
                    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-2 sm:p-3">
                        <div role="dialog" aria-modal="true" className="w-full max-w-lg max-h-[100dvh] flex flex-col overflow-hidden bg-white rounded-2xl shadow-2xl">
                            {/* Header */}
                            <div className={`relative shrink-0 overflow-hidden bg-gradient-to-br from-brand-500 to-brand-800 px-3 text-center ${payStep === "send" ? "pt-1.5 pb-1.5" : "pt-3 pb-3"}`}>
                                <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full pointer-events-none"></div>
                                <div className="absolute -bottom-14 -left-8 w-32 h-32 bg-white/10 rounded-full pointer-events-none"></div>

                                <div className={`relative flex items-center justify-between ${payStep === "send" ? "min-h-[28px]" : "min-h-[36px]"}`}>
                                    {payStep !== "done" ? (
                                        <button
                                            type="button"
                                            onClick={handleBack}
                                            className={`inline-flex items-center gap-1.5 px-3 rounded-full bg-white text-brand-700 text-xs font-bold hover:bg-brand-50 cursor-pointer active:scale-95 transition ${payStep === "send" ? "h-7" : "h-9"}`}
                                        >
                                            <FaArrowLeft size={10} /> Back
                                        </button>
                                    ) : <span />}
                                    <span className="px-3 py-1 rounded-full bg-white/20 border border-white/30 text-white text-xs font-bold">
                                        {{ confirm: "Step 1", method: "Step 2", send: "Step 3", verify: "Step 4", done: "সম্পন্ন ✓" }[payStep]}
                                    </span>
                                </div>

                                <h3 className={`relative font-extrabold text-white ${payStep === "send" ? "text-sm mt-0.5" : "text-lg mt-3"}`}>
                                    {{
                                        confirm: "স্যার, আপনি কি এই প্যাকেজটি নিতে চান?",
                                        method: "পেমেন্ট মাধ্যম নির্বাচন করুন",
                                        send: `${payMethod?.name} সেন্ড মানি`,
                                        verify: "টাকা পাঠিয়েছেন তো, স্যার?",
                                        done: "ধন্যবাদ স্যার! 🎉",
                                    }[payStep]}
                                </h3>
                                <p className={`relative text-brand-100 ${payStep === "send" ? "text-[11px] mt-0" : "text-xs mt-1"}`}>
                                    {payPlan.name} · {payPlan.months} মাস · {fmtMoney(payFinal)}
                                </p>
                            </div>

                            <div className={`overflow-y-auto ${payStep === "send" ? "p-3" : "p-4 sm:p-5"}`}>
                                {/* Step 1 */}
                                {payStep === "confirm" && (
                                    <div className="space-y-4">
                                        <div className="rounded-3xl border-2 border-dashed border-brand-300 bg-brand-50 p-5 text-center">
                                            <div className={`w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br ${payPlan.accent} text-white flex items-center justify-center shadow-lg`}>
                                                {payPlan.icon}
                                            </div>
                                            <p className="text-xl font-extrabold text-slate-800 mt-3">{payPlan.name}</p>
                                            <p className="text-xs font-semibold text-slate-500 mt-0.5">{payPlan.months} মাসের প্যাকেজ</p>
                                            <p className="text-3xl font-extrabold text-brand-700 mt-2">{fmtMoney(payPlan.price)}</p>
                                            <div className="mt-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-emerald-700">
                                                <p className="text-sm font-bold">
                                                    {paySave > 0 ? `🎁 বিশেষ অফার: ${fmtMoney(paySave)} সাশ্রয় হবে!` : "🌱 শুরু করার জন্য দারুণ একটি পছন্দ!"}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button type="button" onClick={closePayModal} className="min-h-[46px] rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200 cursor-pointer active:scale-95 transition">
                                                না
                                            </button>
                                            <button type="button" onClick={handleConfirmPackage} className="min-h-[46px] rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold cursor-pointer active:scale-95 transition">
                                                হ্যাঁ, নিতে চাই
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Step 2 */}
                                {payStep === "method" && (
                                    <div className="space-y-2.5">
                                        {PAY_METHODS.map((m) => (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => handleMethod(m)}
                                                className="w-full flex items-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-3.5 text-left hover:border-brand-500 hover:bg-brand-50 cursor-pointer active:scale-[0.98] transition"
                                            >
                                                <span className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center ${m.color}`}>
                                                    <FaMobileAlt size={20} />
                                                </span>
                                                <span className="flex-1 text-base font-extrabold text-slate-800">{m.name}</span>
                                                <FaChevronRight size={12} className="text-brand-600" />
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/* Step 3 */}
                                {payStep === "send" && payMethod && (
                                    <form onSubmit={handleSendMoney} noValidate className="space-y-2">
                                        {/* Number card */}
                                        <div className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${payMethod.soft}`}>
                                            <div className="min-w-0">
                                                <p className="text-[10px] font-bold opacity-70 leading-none">{payMethod.name} নম্বর (Send Money)</p>
                                                <p className="text-base font-extrabold tracking-wide break-all mt-1 leading-none">{payMethod.number}</p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleCopy(payMethod.number)}
                                                className="shrink-0 h-8 px-3 rounded-lg bg-white border border-current text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-80 cursor-pointer active:scale-95 transition"
                                            >
                                                <FaCopy size={11} /> Copy
                                            </button>
                                        </div>

                                        {/* Months */}
                                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                                            <p className="text-[10px] font-bold text-slate-500 leading-none">Package Months</p>
                                            <div className="mt-1 grid grid-cols-3 gap-1">
                                                {getPackageMonths(payPlan.months, clientInfo?.endDate).map((month) => (
                                                    <span key={month} className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold text-center px-0.5 py-0.5">
                                                        {month}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Coupon: শুধু প্রযোজ্য কুপন থাকলেই দেখাবে */}
                                        {eligibleOffers.length > 0 && (
                                            <div className="rounded-xl border border-dashed border-brand-300 bg-brand-50/60 px-2.5 py-1.5">
                                                <p className="bn-font text-[11px] font-bold text-brand-700 leading-tight flex items-center gap-1">
                                                    <FaGift size={10} /> কুপন থাকলে এখানে অ্যাপ্লাই করুন
                                                </p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <input
                                                        type="text"
                                                        maxLength={20}
                                                        autoComplete="off"
                                                        value={couponInput}
                                                        disabled={!!appliedCoupon}
                                                        onChange={(e) => {
                                                            setCouponInput(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase());
                                                            setCouponError("");
                                                        }}
                                                        onKeyDown={(e) => {
                                                            if (e.key === "Enter") {
                                                                e.preventDefault();
                                                                if (couponMatch && !appliedCoupon) handleApplyCoupon();
                                                            }
                                                        }}
                                                        placeholder="কুপন কোড লিখুন"
                                                        className="flex-1 min-w-0 h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-bold tracking-wider text-slate-800 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-200 disabled:bg-emerald-50 disabled:text-emerald-700"
                                                    />
                                                    {appliedCoupon ? (
                                                        <button type="button" onClick={removeCoupon} className="shrink-0 h-9 px-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer active:scale-95 transition">
                                                            বাতিল
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={handleApplyCoupon}
                                                            disabled={!couponMatch || couponLoading}
                                                            className="shrink-0 h-9 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold cursor-pointer active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed"
                                                        >
                                                            {couponLoading ? "..." : "Apply"}
                                                        </button>
                                                    )}
                                                </div>
                                                {couponError && <p className="bn-font text-[11px] font-semibold text-rose-600 mt-1 leading-tight">{couponError}</p>}
                                                {appliedCoupon && (
                                                    <p className="bn-font text-[11px] font-semibold text-emerald-700 mt-1 leading-tight">
                                                        ✅ কুপন অ্যাপ্লাই হয়েছে! আপনি {fmtMoney(appliedCoupon.discount)} ছাড় পাচ্ছেন।
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        <p className="bn-font rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800 leading-tight">
                                            💡 আগে সেন্ড মানি করুন, তারপর নিচের ফর্মটি পূরণ করুন।
                                        </p>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <div>
                                                <label htmlFor="senderNumber" className="bn-font text-[11px] font-bold text-slate-600 leading-none">
                                                    যে নম্বর থেকে পাঠিয়েছেন <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    id="senderNumber"
                                                    type="tel"
                                                    inputMode="numeric"
                                                    required
                                                    maxLength={12}
                                                    placeholder="01XXXXXXXXX"
                                                    value={senderNumber}
                                                    onChange={(e) => {
                                                        setSenderNumber(e.target.value.replace(/\D/g, ""));
                                                        setSenderError("");
                                                    }}
                                                    className={`mt-1 w-full h-9 rounded-lg border bg-white px-2.5 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-brand-200 ${senderError ? "border-rose-500" : "border-slate-300 focus:border-brand-600"}`}
                                                />
                                                {senderError && <p className="bn-font text-[11px] font-semibold text-rose-600 mt-0.5 leading-tight">{senderError}</p>}
                                            </div>

                                            <div>
                                                <label htmlFor="trxId" className="bn-font text-[11px] font-bold text-slate-600 leading-none">
                                                    ট্রানজেকশন আইডি <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    id="trxId"
                                                    type="text"
                                                    required
                                                    maxLength={20}
                                                    autoCapitalize="characters"
                                                    placeholder="e.g. BK8H2K9X3Q"
                                                    value={trxId}
                                                    onChange={(e) => {
                                                        setTrxId(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase());
                                                        setTrxError("");
                                                    }}
                                                    className={`mt-1 w-full h-9 rounded-lg border bg-white px-2.5 text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-brand-200 ${trxError ? "border-rose-500" : "border-slate-300 focus:border-brand-600"}`}
                                                />
                                                {trxError && <p className="bn-font text-[11px] font-semibold text-rose-600 mt-0.5 leading-tight">{trxError}</p>}
                                            </div>
                                        </div>

                                        <div>
                                            <label htmlFor="payNote" className="text-[11px] font-bold text-slate-600 leading-none">
                                                Note <span className="text-slate-400 font-medium">(optional)</span>
                                            </label>
                                            <textarea
                                                id="payNote"
                                                rows={1}
                                                maxLength={500}
                                                value={note}
                                                onChange={(e) => setNote(e.target.value)}
                                                placeholder="কোনো কথা থাকলে এখানে লিখুন..."
                                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 outline-none resize-none focus:border-brand-600 focus:ring-2 focus:ring-brand-200"
                                            />
                                        </div>

                                        <button type="submit" className="w-full min-h-[44px] rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 cursor-pointer active:scale-95 transition">
                                            <FaRocket size={13} /> Send Money {couponDisc > 0 && <s className="opacity-70">{fmtMoney(payPlan.price)}</s>} {fmtMoney(payFinal)}
                                            {totalSave > 0 && (
                                                <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/40 text-white text-[11px] font-extrabold whitespace-nowrap">
                                                    ({fmtMoney(totalSave)} সাশ্রয়)
                                                </span>
                                            )}
                                        </button>
                                    </form>
                                )}

                                {/* Step 4 */}
                                {payStep === "verify" && payMethod && (
                                    <div className="text-center space-y-4">
                                        <div className="w-16 h-16 mx-auto rounded-full bg-amber-50 border border-amber-200 text-3xl flex items-center justify-center">💸</div>
                                        <p className="text-sm font-semibold text-slate-700 leading-relaxed">
                                            স্যার, আপনি যদি আগেই টাকা পাঠিয়ে থাকেন তাহলে <b className="text-brand-700">"জি, পাঠিয়েছি"</b> বাটনে ক্লিক করুন। না পাঠিয়ে থাকলে আগে পাঠিয়ে তারপর ক্লিক করুন।
                                        </p>
                                        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs font-semibold text-slate-600 space-y-1">
                                            <p>{payMethod.name}: <b className="text-slate-800">{payMethod.number}</b></p>
                                            <p>আপনার নম্বর: <b className="text-slate-800">{senderNumber}</b></p>
                                            <p>ট্রানজেকশন আইডি: <b className="text-slate-800">{trxId}</b></p>
                                            {appliedCoupon && <p>কুপন: <b className="text-emerald-700">{appliedCoupon.coupon} (−{fmtMoney(appliedCoupon.discount)})</b></p>}
                                            <p>পরিমাণ: <b className="text-slate-800">{fmtMoney(payFinal)}</b></p>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button type="button" onClick={() => setPayStep("send")} className="min-h-[46px] rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200 cursor-pointer active:scale-95 transition">
                                                এখনো পাঠাইনি
                                            </button>
                                            <button type="button" onClick={handleConfirmPaid} disabled={sending} className="min-h-[46px] rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold cursor-pointer active:scale-95 transition disabled:opacity-60 disabled:cursor-not-allowed">
                                                {sending ? "পাঠানো হচ্ছে..." : "জি, পাঠিয়েছি"}
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Review */}
                                {payStep === "done" && (
                                    <div className="text-center space-y-4">
                                        <div className="w-20 h-20 mx-auto rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center">
                                            <FaCheckCircle size={44} />
                                        </div>
                                        <p className="text-sm font-semibold text-slate-700 leading-relaxed">
                                            খুব শীঘ্রই আপনার সাবস্ক্রিপশনটি রিভিউ করা হবে। রিভিউ হয়ে গেলে আপনি নোটিফিকেশন পেয়ে যাবেন। 💚
                                        </p>
                                        <button type="button" onClick={closePayModal} className="w-full min-h-[46px] rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold cursor-pointer active:scale-95 transition">
                                            ঠিক আছে
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Notification modal */}
                {notifOpen && (
                    <div className={`fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4 transition-opacity duration-300 ${notifShow ? "opacity-100" : "opacity-0"}`}>
                        <div className="absolute inset-0 bg-slate-900/40" onClick={closeNotif} />
                        <div className={`relative w-full sm:max-w-xl max-h-[92dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden transition-all duration-300 ease-out ${notifShow ? "translate-y-0 sm:scale-100" : "translate-y-8 sm:scale-95"}`}>
                            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-brand-600 text-white">
                                <div>
                                    <h3 className="bn-font text-base font-bold flex items-center gap-2"><FaBell size={14} /> নোটিফিকেশন</h3>
                                    <p className="bn-font text-xs text-white/80 mt-0.5">শেষ ৭ দিনে মোট {notifList.length}টি নোটিফিকেশন</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={closeNotif}
                                    aria-label="Close"
                                    className="w-10 h-10 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/30 transition cursor-pointer"
                                >
                                    <FaTimes size={13} />
                                </button>
                            </div>

                            <div key={notifSafePage} className="flex-1 min-h-0 max-h-[70vh] overflow-y-auto overscroll-contain p-3 space-y-2">
                                {notifList.length === 0 ? (
                                    <div className="bn-font py-14 text-center text-sm text-slate-400">এখন কোনো নোটিফিকেশন নেই</div>
                                ) : (
                                    notifItems.map((n) => {
                                        const isNew = newKeys.includes(n.key);
                                        return (
                                            <div key={n.key} className={`rounded-2xl border p-3 ${isNew ? "bg-amber-50 border-amber-300 border-l-4 border-l-amber-500" : "bg-white border-slate-200"}`}>
                                                <div className="flex items-start gap-3">
                                                    <div className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${NOTIF_STYLE[n.type].color}`}>
                                                        {NOTIF_STYLE[n.type].icon}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="bn-font text-sm font-bold text-slate-800 leading-snug">
                                                            {n.title}
                                                            {isNew && <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold align-middle">নতুন</span>}
                                                        </p>
                                                        <p className="bn-font text-[12.5px] text-slate-600 leading-relaxed mt-1 break-words">{n.message}</p>
                                                        <div className="mt-2 flex items-center justify-between gap-2">
                                                            <span className="text-[11px] text-slate-400">
                                                                {fmtDate(n.at)}{n.showTime ? ` · ${fmtTime(n.at)}` : ""}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => openNotifItem(n)}
                                                                className="shrink-0 h-9 px-4 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer"
                                                            >
                                                                Open
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                            {notifList.length > 0 && (
                                <NotifPager page={notifSafePage} total={notifTotalPages} onChange={setNotifPage} />
                            )}
                        </div>
                    </div>
                )}

                {/* Receipt modal */}
                {receiptModal && (
                    <div
                        className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3"
                        onClick={() => setReceiptModal(null)}
                    >
                        <div
                            className="w-full max-w-lg max-h-[96vh] flex flex-col overflow-hidden bg-white rounded-3xl shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-br from-brand-500 to-brand-800 text-white">
                                <div className="min-w-0">
                                    <h3 className="text-base font-bold">Invoice</h3>
                                    <p className="text-xs text-white/80 truncate">{receiptModal.id}</p>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Close"
                                    onClick={() => setReceiptModal(null)}
                                    className="w-9 h-9 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/30 transition cursor-pointer"
                                >
                                    <FaTimes size={13} />
                                </button>
                            </div>
                            <div className="p-3 bg-slate-100 overflow-y-auto">
                                <iframe
                                    title="Invoice"
                                    srcDoc={buildReceiptHtml(receiptModal)}
                                    className="w-full h-[400px] rounded-xl bg-white border border-slate-200"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3 p-3 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => printReceipt(receiptModal)}
                                    className="min-h-[44px] rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition"
                                >
                                    <FaDownload size={12} /> Download PDF
                                </button>
                                <button
                                    type="button"
                                    onClick={() => printReceipt(receiptModal)}
                                    className="min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition"
                                >
                                    <FaPrint size={12} /> Print
                                </button>
                            </div>
                        </div>
                    </div>
                )}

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
                    <button
                        type="button"
                        onClick={openNotif}
                        aria-label="Notifications"
                        title="Notifications"
                        className="absolute z-10 top-4 right-4 w-11 h-11 inline-flex items-center justify-center rounded-full bg-white/20 border border-white/30 text-white hover:bg-white/30 cursor-pointer transition"
                    >
                        <FaBell size={17} />
                        {unreadCount > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                                {unreadCount > 9 ? "9+" : unreadCount}
                            </span>
                        )}
                    </button>

                    <div className="relative flex flex-col sm:flex-row items-center gap-5 sm:gap-7 text-center sm:text-left">
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 overflow-hidden">
                            <img src={fav} alt="Logo" className="w-16 h-16 sm:w-20 sm:h-20 object-contain" />
                        </div>
                        <div className="flex-1 min-w-0 sm:pr-14">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold">
                                <FaBolt size={11} /> আপনার ব্যবসা চলছে স্মার্ট কন্ট্রোলে
                            </span>
                            <h1 className="text-lg sm:text-2xl font-semibold text-white leading-snug mt-3">
                                স্মার্ট সফটওয়্যারে ব্যবসা চালালে আপনি এগিয়ে থাকেন সবার চেয়ে 10x বেশি।
                            </h1>
                            <p className="text-brand-100 text-sm sm:text-base mt-2 max-w-xl">
                                আপনার প্রতিদিনের সময়, শ্রম আর কর্মীদের কাজ বাঁচিয়ে ব্যবসা গুছিয়ে দেয় একটাই সফটওয়্যার। স্টক, বিক্রয়,
                                হিসাব ও টিম ম্যানেজমেন্ট হোক সহজ, আর ব্যবসা বড় করুন আত্মবিশ্বাসের সাথে।
                            </p>
                        </div>
                    </div>
                </div>

                {/* Current plan */}
                <div
                    data-sub-target="plan"
                    className={`rounded-3xl border p-4 sm:p-5 transition-all duration-500 ${hlKey === "plan" ? "bg-amber-50 border-amber-400 ring-4 ring-amber-300" : "bg-white/70 border-slate-200"}`}
                >
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-4">
                        <div className="[&>h2]:mb-0">
                            <SectionTitle icon={<FaCalendarCheck className="text-brand-600" size={14} />}>আপনার বর্তমান প্যাকেজ</SectionTitle>
                        </div>
                        {(() => {
                            let d = null;
                            if (clientInfo?.createdAt) d = new Date(clientInfo.createdAt);
                            if ((!d || isNaN(d)) && clientInfo?._id && /^[0-9a-fA-F]{24}$/.test(clientInfo._id)) {
                                d = new Date(parseInt(clientInfo._id.substring(0, 8), 16) * 1000);
                            }
                            if (!d || isNaN(d)) return null;
                            return (
                                <span className="bn-font inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-50 border border-brand-100 text-brand-700 text-xs font-semibold">
                                    🚀 আমাদের সাথে আপনার যাত্রা শুরু: <b className="font-bold">{fmtDate(d)}</b>
                                </span>
                            );
                        })()}
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                        <FaChartLine size={20} />
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-bold text-slate-400 leading-none mb-1">সক্রিয় প্যাকেজ</p>
                                        <p className="text-lg font-extrabold text-slate-800">{CURRENT.planName}</p>
                                    </div>
                                </div>
                                <span className={`inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full text-xs font-bold ${CURRENT.status === "সক্রিয়" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full bg-current ${CURRENT.status === "সক্রিয়" ? "animate-pulse" : ""}`} />
                                    {CURRENT.status}
                                </span>
                            </div>

                            {offers.length > 0 && (
                                <div className="mt-3 space-y-2 max-h-[240px] overflow-y-auto">
                                    {offers.map((o) => (
                                        <div
                                            key={o._id}
                                            data-sub-target={`offer-${o._id}`}
                                            className={`rounded-xl border px-3 py-2.5 transition-all duration-500 ${hlKey === `offer-${o._id}` ? "bg-amber-50 border-amber-400 ring-2 ring-inset ring-amber-400" : "bg-brand-50/50 border-brand-100"}`}
                                        >
                                            <div className="flex items-start gap-2.5">
                                                <div className="shrink-0 w-10 h-10 rounded-xl bg-white border border-brand-100 text-brand-600 flex items-center justify-center">
                                                    <FaGift size={15} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                        <p className="bn-font text-sm font-bold text-slate-800 truncate">{o.name}</p>
                                                        {o.coupon && (
                                                            <div className="inline-flex items-center gap-1.5 pl-2 pr-0.5 py-0.5 rounded-lg border border-dashed border-brand-300 bg-white">
                                                                <span className="bn-font text-[10px] font-semibold text-slate-500">কুপন:</span>
                                                                <span className="text-xs font-extrabold tracking-widest text-brand-700">{o.coupon}</span>
                                                                <button
                                                                    type="button"
                                                                    title="Copy coupon"
                                                                    aria-label="Copy coupon"
                                                                    onClick={() =>
                                                                        navigator.clipboard
                                                                            .writeText(String(o.coupon))
                                                                            .then(() => toast.success("কুপন কপি হয়েছে!"))
                                                                            .catch(() => toast.error("কুপন কপি করা যায়নি।"))
                                                                    }
                                                                    className="w-6 h-6 inline-flex items-center justify-center rounded-md bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer active:scale-95 transition"
                                                                >
                                                                    <FaCopy size={10} />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <p className="bn-font text-[11.5px] font-medium text-slate-600 leading-snug mt-1 flex flex-wrap items-center gap-1.5">
                                                        <span className="inline-flex items-center gap-1 px-2 py-px rounded-md border border-dashed border-emerald-300 bg-emerald-50 text-emerald-700 text-xs font-extrabold">
                                                            {o.discountType === "percent" ? (
                                                                <>
                                                                    {o.discountValue}
                                                                    <FaPercent size={9} />
                                                                </>
                                                            ) : (
                                                                <>
                                                                    ৳{o.discountValue}
                                                                </>
                                                            )}
                                                            OFF
                                                        </span>
                                                        এই অফারে আপনি সাশ্রয় করতে পারবেন! 🎉
                                                    </p>
                                                    {o.limit ? (
                                                        <p className="bn-font mt-1 text-[11px] font-bold text-amber-700">
                                                            🔥 শুধু প্রথম {o.limit} জন এই অফার নিতে পারবেন — বাকি আছে মাত্র {Math.max(o.limit - (o.used || 0), 0)} জন!
                                                        </p>
                                                    ) : null}
                                                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                                        {(o.plans || []).map((id) => {
                                                            const p = PLANS.find((x) => x.id === id);
                                                            return p ? (
                                                                <span key={id} className="px-2 py-px rounded-full bg-white border border-slate-200 text-slate-600 text-[10px] font-bold">
                                                                    {p.name}
                                                                </span>
                                                            ) : null;
                                                        })}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                                <span className="bn-font inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-600">
                                                    <FaCalendarCheck size={10} /> অফারের শেষ তারিখ: {fmtDay(o.endDate)}
                                                </span>
                                                <OfferTimer endDate={o.endDate} now={nowTs} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {CURRENT.status === "মেয়াদ শেষ" && CURRENT.expireAt > nowTs && (() => {
                                const left = Math.floor((CURRENT.expireAt - nowTs) / 1000);
                                const parts = [
                                    ["দিন", Math.floor(left / 86400)],
                                    ["ঘণ্টা", Math.floor((left % 86400) / 3600)],
                                    ["মিনিট", Math.floor((left % 3600) / 60)],
                                    ["সেকেন্ড", left % 60],
                                ];
                                return (
                                    <div className="mt-3 rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-2">
                                        <p className="bn-font text-[11px] font-bold text-rose-700 text-center leading-tight">
                                            স্যার, আপনার প্যাকেজের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে নিচের সময়ের মধ্যে রিনিউ করুন। 🙏
                                        </p>
                                        <div className="grid grid-cols-4 gap-1.5 mt-1.5">
                                            {parts.map(([l, v]) => (
                                                <div key={l} className="rounded-lg bg-white border border-rose-100 py-1 text-center">
                                                    <p className="text-sm font-extrabold text-rose-600 tabular-nums leading-tight">{String(v).padStart(2, "0")}</p>
                                                    <p className="bn-font text-[9px] font-semibold text-slate-500 leading-none">{l}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })()}
                            <div className={`grid grid-cols-2 ${offers.length > 0 || (CURRENT.status === "মেয়াদ শেষ" && CURRENT.expireAt > nowTs) ? "gap-2 mt-2.5" : "gap-3 mt-4"}`}>
                                <div className={`rounded-xl bg-slate-50 border border-slate-100 ${offers.length > 0 || (CURRENT.status === "মেয়াদ শেষ" && CURRENT.expireAt > nowTs) ? "px-3 py-1.5" : "px-3.5 py-3"}`}>
                                    <p className="text-[11px] font-bold text-slate-400">শুরু হয়েছে</p>
                                    <p className="text-sm font-bold text-slate-800 mt-0.5">{CURRENT.start ? fmtDate(CURRENT.start) : "-"}</p>
                                </div>
                                <div className={`rounded-xl bg-brand-50 border border-brand-100 ${offers.length > 0 || (CURRENT.status === "মেয়াদ শেষ" && CURRENT.expireAt > nowTs) ? "px-3 py-1.5" : "px-3.5 py-3"}`}>
                                    <p className="text-[11px] font-bold text-brand-400">মেয়াদ শেষ</p>
                                    <p className="text-sm font-bold text-brand-700 mt-0.5">{CURRENT.expiry ? fmtDate(CURRENT.expiry) : "-"}</p>
                                </div>
                            </div>

                            <div className={offers.length > 0 || (CURRENT.status === "মেয়াদ শেষ" && CURRENT.expireAt > nowTs) ? "mt-2.5" : "mt-4"}>
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1.5">
                                    <span>প্যাকেজ ব্যবহার</span>
                                    {CURRENT.status === "মেয়াদ শেষ" ? (
                                        <span className="text-rose-600 font-bold">প্যাকেজের মেয়াদ শেষ হয়েছে, অনুগ্রহ করে রিনিউ করুন</span>
                                    ) : CURRENT.has ? (
                                        <span className="text-brand-700">{totalDays} দিনের মধ্যে {daysLeft} দিন বাকি</span>
                                    ) : (
                                        <span className="text-slate-400">-</span>
                                    )}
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
                                <p className="bn-font text-[13px] leading-relaxed text-slate-700 font-medium">
                                    “সৎ ও আমানতদার ব্যবসায়ী নবী, সিদ্দীক ও শহীদদের সঙ্গে থাকবে।”
                                </p>
                                <p className="bn-font text-[11px] font-semibold text-amber-700 mt-1">— আত-তিরমিজি, হাদিস: 1209</p>
                            </div>
                            <a
                                href="#packages"
                                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition active:scale-95"
                            >
                                <FaRocket size={12} /> রিনিউ / আপগ্রেড
                            </a>
                        </div>
                    </div>
                </div>

                {/* Benefits */}
                <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
                    <SectionTitle>স্মার্ট ডিলাররা কেন আমাদের সাথেই থাকেন</SectionTitle>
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
                    <SectionTitle icon={<FaGem className="text-brand-600" size={14} />}>আপনার প্যাকেজ বেছে নিন</SectionTitle>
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
                                            <FaStar size={10} /> প্রস্তাবিত · সেরা পছন্দ
                                        </span>
                                    )}
                                    {isCurrent && (
                                        <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                            বর্তমান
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
                                    <p className="text-xs font-semibold text-brand-600 mt-0.5">
                                        মাত্র {fmtMoney(Math.round(p.price / p.months))} প্রতি মাসে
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
                                            handleSelectPlan(p);
                                        }}
                                        className={`mt-5 w-full min-h-[44px] rounded-xl text-sm font-semibold transition cursor-pointer active:scale-95 ${active ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                                            }`}
                                    >
                                        {active ? "✓ নির্বাচিত" : "প্যাকেজ নির্বাচন করুন"}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Payment history section ti niche (ses a) neya hoyeche */}

                {/* FAQ + Support */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
                    <div className="lg:col-span-2 bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
                        <SectionTitle>দ্রুত উত্তর</SectionTitle>
                        <div className="space-y-2 max-h-[282px] overflow-y-auto">
                            {FAQ.map((f, i) => {
                                const open = openFaq === i;
                                return (
                                    <div key={f.q} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                                        <button
                                            type="button"
                                            onClick={() => setOpenFaq(open ? -1 : i)}
                                            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer"
                                        >
                                            <span className="bn-font text-sm font-semibold text-slate-800">{f.q}</span>
                                            <FaChevronDown size={12} className={`text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                                        </button>
                                        {open && <p className="bn-font px-4 pb-4 text-[13px] text-slate-500 leading-relaxed">{f.a}</p>}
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
                            <h3 className="bn-font text-lg font-bold text-white mt-3">আমরা সবসময় আপনার পাশে আছি</h3>
                            <p className="bn-font text-brand-100 text-xs mt-1 leading-relaxed">
                                সঠিক প্যাকেজ বেছে নিতে সাহায্য লাগলে আমাদের টিমের সাথে কথা বলুন, আমরা আনন্দের সাথে গাইড করব।
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate("/support")}
                            className="relative inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-white text-brand-700 text-sm font-semibold hover:bg-brand-50 cursor-pointer active:scale-95 transition"
                        >
                            <FaHeadset size={13} /> সাপোর্টে যোগাযোগ করুন
                        </button>
                    </div>
                </div>

                {/* Payment history */}
                <div className="bg-white/70 rounded-3xl border border-slate-200 p-1.5 sm:p-3">
                    <div className="px-1.5 pt-1.5 sm:p-0 sm:px-1.5 sm:pt-1.5">
                        <SectionTitle icon={<FaHistory className="text-brand-600" size={14} />}>পেমেন্ট হিস্ট্রি</SectionTitle>
                    </div>
                    {historyLoading && <p className="text-center text-sm text-slate-400 py-6">Loading...</p>}
                    {!historyLoading && history.length === 0 && (
                        <p className="text-center text-sm text-slate-400 py-6">No payment history yet.</p>
                    )}

                    {/* Mobile: 5 ta card, tarpor scroll */}
                    <div key={`m-${safePage}`} className="hidden space-y-2 max-h-[742px] overflow-y-auto">
                        {currentHistory.map((h) => (
                            <div
                                key={h._id}
                                data-sub-target={`pay-${h._id}`}
                                className={`rounded-xl border p-3 transition-all duration-500 ${hlKey === `pay-${h._id}` ? "bg-amber-50 border-amber-400 ring-2 ring-inset ring-amber-400" : "bg-white border-slate-200"}`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-800">{h.plan}</p>
                                        <p className="text-[11px] text-slate-400">{h.months} month{h.months > 1 ? "s" : ""}</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {h.paid ? h.id : h.rejected ? <span className="font-semibold text-rose-600">Invoice: Rejected</span> : <span className="font-semibold text-amber-600">Invoice: Coming soon</span>}
                                        </p>
                                    </div>
                                    <PayBadge paid={h.paid} rejected={h.rejected} />
                                </div>
                                <div className="mt-2">
                                    <p className="text-xs font-semibold text-slate-700">{fmtDate(h.date)}</p>
                                    <p className="text-[11px] text-slate-400">{fmtTime(h.date)}</p>
                                </div>
                                <div className="mt-2 flex items-end justify-between gap-2 text-xs text-slate-600">
                                    <div>
                                        <p className="font-semibold">{h.method}{h.sender ? ` · ${h.sender}` : ""}</p>
                                        <p className="text-[11px] text-slate-400">TrxID: {h.trx}</p>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-sm font-extrabold text-slate-800">{fmtMoney(h.amount)}</span>
                                        {h.coupon && <p className="text-[10px] font-bold text-emerald-600">🎁 Coupon: {h.coupon}</p>}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    disabled={!h.paid}
                                    onClick={() => setReceiptModal(h)}
                                    className="mt-2.5 w-full inline-flex items-center justify-center gap-2 min-h-[38px] rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-brand-50"
                                >
                                    <FaEye size={11} /> View Receipt
                                </button>
                            </div>
                        ))}
                    </div>

                    {/* Desktop: 5 ta row, tarpor scroll */}
                    <div key={`d-${safePage}`} className="block max-h-[366px] overflow-auto rounded-xl border border-slate-200 bg-white">
                        <table className="w-full text-left border-collapse text-xs [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 md:[&_th]:!px-2 md:[&_td]:!px-2">
                            <thead className="sticky top-0 z-10 bg-slate-50">
                                <tr className="h-11 bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
                                    <th className="px-4">Date</th>
                                    <th className="px-4">Invoice</th>
                                    <th className="px-4">Package</th>
                                    <th className="px-4">Method</th>
                                    <th className="px-4 text-right">Amount</th>
                                    <th className="px-4 text-center">Status</th>
                                    <th className="px-4 text-center">Receipt</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                                {currentHistory.map((h) => (
                                    <tr
                                        key={h._id}
                                        data-sub-target={`pay-${h._id}`}
                                        className={`h-16 transition-colors duration-500 ${hlKey === `pay-${h._id}` ? "bg-amber-100 ring-2 ring-inset ring-amber-400" : "hover:bg-slate-50"}`}
                                    >
                                        <td className="px-4 py-2 whitespace-nowrap">
                                            <p className="font-semibold">{fmtDate(h.date)}</p>
                                            <p className="text-xs text-slate-400">{fmtTime(h.date)}</p>
                                        </td>
                                        <td className="px-4 whitespace-nowrap text-xs">
                                            {h.paid ? (
                                                <span className="text-slate-500">{h.id}</span>
                                            ) : (
                                                h.rejected ? <span className="font-semibold text-rose-600">Rejected</span> : <span className="font-semibold text-amber-600">Coming soon</span>
                                            )}
                                        </td>
                                        <td className="px-4 whitespace-nowrap">
                                            <p className="font-bold text-slate-800">{h.plan}</p>
                                            <p className="text-xs text-slate-400">{h.months} month{h.months > 1 ? "s" : ""}</p>
                                        </td>
                                        <td className="px-4 whitespace-nowrap">
                                            <p>{h.method}{h.sender ? ` · ${h.sender}` : ""}</p>
                                            <p className="text-[11px] text-slate-400">TrxID: {h.trx}</p>
                                        </td>
                                        <td className="px-4 text-right font-extrabold text-slate-800">
                                            {fmtMoney(h.amount)}
                                            {h.coupon && <p className="text-[10px] font-bold text-emerald-600">🎁 Coupon: {h.coupon}</p>}
                                        </td>
                                        <td className="px-4 text-center">
                                            <PayBadge paid={h.paid} rejected={h.rejected} />
                                        </td>
                                        <td className="px-4 text-center">
                                            <button
                                                type="button"
                                                disabled={!h.paid}
                                                onClick={() => setReceiptModal(h)}
                                                title={h.paid ? "View receipt" : "Available after payment is approved"}
                                                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-brand-50"
                                            >
                                                <FaEye size={11} /> View
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination: 30 tar beshi hole dekhabe */}
                    {history.length > HISTORY_PER_PAGE && (
                        <div className="mt-2 px-1 py-1 flex flex-col sm:flex-row justify-between items-center gap-3">
                            <span className="text-xs text-slate-500 font-medium">
                                Page <span className="font-bold text-slate-700">{safePage}</span> of <span className="font-bold text-slate-700">{totalPages}</span>
                            </span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => handlePageChange(safePage - 1)}
                                    disabled={safePage === 1}
                                    className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-full border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    <FaChevronLeft size={10} /> Prev
                                </button>
                                <div className="hidden sm:flex items-center gap-1">
                                    {[...Array(totalPages)].map((_, i) => {
                                        const n = i + 1;
                                        if (n === 1 || n === totalPages || (n >= safePage - 1 && n <= safePage + 1)) {
                                            return (
                                                <button
                                                    key={n}
                                                    type="button"
                                                    onClick={() => handlePageChange(n)}
                                                    className={`w-9 h-9 rounded-full text-xs font-bold cursor-pointer border ${safePage === n
                                                        ? "bg-brand-600 text-white border-transparent"
                                                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                                                        }`}
                                                >
                                                    {n}
                                                </button>
                                            );
                                        } else if (n === safePage - 2 || n === safePage + 2) {
                                            return <span key={n} className="text-slate-400 px-1">...</span>;
                                        }
                                        return null;
                                    })}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handlePageChange(safePage + 1)}
                                    disabled={safePage === totalPages}
                                    className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-full border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    Next <FaChevronRight size={10} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer vibe */}
                <div className="text-center py-4">
                    <p className="text-sm font-semibold text-slate-600 flex items-center justify-center gap-2">
                        <FaCloudUploadAlt className="text-brand-500" /> আপনার ডাটা নিরাপদ, আপনার ব্যবসা এগিয়ে চলেছে, আর আপনার এই পথচলার অংশ হতে পেরে আমরা গর্বিত।
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Subscription;