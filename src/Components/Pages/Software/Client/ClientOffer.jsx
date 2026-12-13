import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import {
    FaGift, FaChevronDown, FaSearch, FaUsers, FaTimes, FaTrash, FaEdit, FaFilter, FaRedo,
    FaPaperPlane, FaInfinity, FaPhoneAlt, FaEnvelope, FaUserShield, FaCopy, FaBoxOpen, FaPercent, FaCalendarAlt,
} from "react-icons/fa";
import useAxiosSecure from "../../../../hooks/useAxiosSecure";
import { Pager, RowMenu, ComboBox, DateInput, inputCls, labelCls } from "../Product/ProductUi";

const okCls = "border-slate-300 focus:border-brand-500 focus:ring-brand-100";

const PLANS = [
    { id: "smart", name: "Smart Start", months: 1, chip: "bg-sky-50 text-sky-700 border-sky-200" },
    { id: "growth", name: "Growth Pro", months: 3, chip: "bg-lime-50 text-lime-700 border-lime-200" },
    { id: "visionary", name: "Visionary", months: 6, chip: "bg-violet-50 text-violet-700 border-violet-200" },
];

const MONTHS = [
    { id: 1, name: "January" }, { id: 2, name: "February" }, { id: 3, name: "March" },
    { id: 4, name: "April" }, { id: 5, name: "May" }, { id: 6, name: "June" },
    { id: 7, name: "July" }, { id: 8, name: "August" }, { id: 9, name: "September" },
    { id: 10, name: "October" }, { id: 11, name: "November" }, { id: 12, name: "December" },
];
const MONTH_FILTER_OPTIONS = [{ value: "", label: "All" }, ...MONTHS.map((m) => ({ value: String(m.id), label: m.name }))];

const emptyForm = {
    coupon: "",
    name: "",
    startDate: "",
    endDate: "",
    clientIds: [],
    discountType: "amount",
    discountValue: "",
    plans: [],
    months: [],
    limitType: "unlimited",
    limit: "",
    isActive: true,
};

const emptyFilters = { from: "", to: "", name: "", coupon: "", client: "", plan: "", month: "", type: "", status: "", limit: "" };

const STATUS_OPTIONS = [
    { value: "", label: "All" },
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
];
const TYPE_OPTIONS = [
    { value: "", label: "All" },
    { value: "amount", label: "Taka (৳)" },
    { value: "percent", label: "Percent (%)" },
];
const LIMIT_OPTIONS = [
    { value: "", label: "All" },
    { value: "unlimited", label: "Unlimited" },
    { value: "limited", label: "Limited" },
];
const PLAN_FILTER_OPTIONS = [{ value: "", label: "All" }, ...PLANS.map((p) => ({ value: p.id, label: p.name }))];

const fmtDate = (v) => {
    const d = new Date(v);
    if (isNaN(d)) return "";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const fmtTime = (v) => {
    const d = new Date(v);
    if (isNaN(d)) return "";
    const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
    const day = d.toLocaleDateString("en-US", { weekday: "long" });
    return `${time}, ${day}`;
};

const fmtDay = (v) => {
    if (!v) return "-";
    const d = new Date(`${v}T00:00:00`);
    return isNaN(d) ? "-" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const dateKey = (v) => {
    const d = new Date(v);
    if (isNaN(d)) return "";
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const matchOpts = (list, q) => {
    const s = String(q || "").toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || "").toLowerCase().includes(s))
        .slice(0, 100);
};

const copyCoupon = async (text) => {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(String(text));
        } else {
            const ta = document.createElement("textarea");
            ta.value = String(text);
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
        }
        toast.success("Coupon copied");
    } catch (e) {
        toast.error("Copy করা যায়নি!");
    }
};

const CouponCell = ({ code }) =>
    code ? (
        <span className="inline-flex items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-lg border border-dashed border-brand-300 bg-brand-50 text-brand-700 text-xs font-extrabold tracking-wider">
                {code}
            </span>
            <button
                type="button"
                onClick={() => copyCoupon(code)}
                title="Copy coupon"
                aria-label="Copy coupon"
                className="w-6 h-6 inline-flex items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer transition"
            >
                <FaCopy size={10} />
            </button>
        </span>
    ) : (
        <span className="text-xs text-slate-400">-</span>
    );

const isEnded = (o) => !!o.endDate && new Date(`${o.endDate}T23:59:59+06:00`) < new Date();
const todayKey = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());

/* ================= small UI parts ================= */
const SelectBox = ({ value, options, onChange, placeholder = "All" }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, []);
    const cur = options.find((o) => o.value === value);
    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={`${inputCls} flex items-center justify-between text-left cursor-pointer`}
            >
                <span className={value === "" ? "text-slate-500" : "text-slate-800"}>{cur ? cur.label : placeholder}</span>
                <FaChevronDown size={11} className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 max-h-60 overflow-y-auto">
                    {options.map((o) => (
                        <div
                            key={o.value}
                            onClick={() => {
                                onChange(o.value);
                                setOpen(false);
                            }}
                            className={`px-3 py-2.5 text-sm font-semibold cursor-pointer border-b border-slate-100 last:border-none hover:bg-brand-50 ${value === o.value ? "bg-brand-50 text-brand-700" : "text-slate-800"}`}
                        >
                            {o.label}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const Segmented = ({ value, options, onChange }) => (
    <div className="inline-flex w-full sm:w-auto rounded-xl bg-slate-100 p-1">
        {options.map((o) => (
            <button
                key={o.value}
                type="button"
                onClick={() => onChange(o.value)}
                className={`flex-1 sm:flex-none px-4 h-9 rounded-lg text-sm font-semibold transition cursor-pointer ${value === o.value ? "bg-white text-brand-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
            >
                {o.label}
            </button>
        ))}
    </div>
);

const PlanBtn = ({ o, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        title="View packages"
        aria-label="View packages"
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-bold cursor-pointer transition"
    >
        <FaBoxOpen size={13} />
        {(o.plans || []).length}
    </button>
);

const MonthBtn = ({ o, onClick }) =>
    (o.months || []).length ? (
        <button
            type="button"
            onClick={onClick}
            title="View months"
            aria-label="View months"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-bold cursor-pointer transition"
        >
            <FaCalendarAlt size={12} />
            {o.months.length}
        </button>
    ) : (
        <span className="text-xs text-slate-400">-</span>
    );

/* ================= Month dropdown (multi select) ================= */
const MonthSelect = ({ selected, setSelected }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, []);

    const allChecked = MONTHS.every((m) => selected.includes(m.id));
    const toggle = (id) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id].sort((a, b) => a - b));
    const toggleAll = () => setSelected(allChecked ? [] : MONTHS.map((m) => m.id));
    const names = MONTHS.filter((m) => selected.includes(m.id)).map((m) => m.name.slice(0, 3));

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={`${inputCls} ${okCls} flex items-center justify-between gap-2 text-left cursor-pointer`}
            >
                <span className={`truncate ${names.length ? "text-slate-800 font-semibold" : "text-slate-500"}`}>
                    {names.length ? names.join(", ") : "Select months"}
                </span>
                <FaChevronDown size={11} className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden">
                    <label className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border-b border-slate-100 cursor-pointer select-none">
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                            <input type="checkbox" checked={allChecked} onChange={toggleAll} className="w-4 h-4 accent-brand-600 cursor-pointer" />
                            Select all
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold">{selected.length} selected</span>
                    </label>
                    <div className="max-h-64 overflow-y-auto">
                        {MONTHS.map((m) => (
                            <label
                                key={m.id}
                                className={`flex items-center gap-3 px-3 py-2.5 border-b border-slate-100 last:border-none cursor-pointer select-none ${selected.includes(m.id) ? "bg-brand-50/50" : "hover:bg-slate-50"}`}
                            >
                                <input
                                    type="checkbox"
                                    checked={selected.includes(m.id)}
                                    onChange={() => toggle(m.id)}
                                    className="w-4 h-4 shrink-0 accent-brand-600 cursor-pointer"
                                />
                                <span className="text-sm font-bold text-slate-800">{m.name}</span>
                            </label>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const DiscountCell = ({ o }) => (
    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-dashed border-emerald-300 bg-emerald-50 text-emerald-700 text-sm font-extrabold whitespace-nowrap">
        {o.discountType === "percent" ? (
            <>
                {o.discountValue}
                <FaPercent size={11} />
            </>
        ) : (
            <>
                <span className="text-base leading-none">৳</span>
                {o.discountValue}
            </>
        )}
    </span>
);

const LimitCell = ({ o }) =>
    o.limit ? (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">
            {o.limit}
            <span className="text-emerald-700">({o.used || 0})</span>
        </span>
    ) : (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
            <FaInfinity size={11} /> Unlimited
        </span>
    );

const StatusBadge = ({ o }) => (
    <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${o.isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
            }`}
    >
        <span className={`w-1.5 h-1.5 rounded-full ${o.isActive ? "bg-emerald-500" : "bg-rose-500"}`} />
        {o.isActive ? "Active" : "Inactive"}
    </span>
);

/* ================= Package dropdown (multi select) ================= */
const PackageSelect = ({ selected, setSelected }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, []);

    const allChecked = PLANS.every((p) => selected.includes(p.id));
    const toggle = (id) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    const toggleAll = () => setSelected(allChecked ? [] : PLANS.map((p) => p.id));
    const names = PLANS.filter((p) => selected.includes(p.id)).map((p) => p.name);

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={`${inputCls} ${okCls} flex items-center justify-between gap-2 text-left cursor-pointer`}
            >
                <span className={`truncate ${names.length ? "text-slate-800 font-semibold" : "text-slate-500"}`}>
                    {names.length ? names.join(", ") : "Select packages"}
                </span>
                <FaChevronDown size={11} className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden">
                    <label className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border-b border-slate-100 cursor-pointer select-none">
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                            <input type="checkbox" checked={allChecked} onChange={toggleAll} className="w-4 h-4 accent-brand-600 cursor-pointer" />
                            Select all
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold">{selected.length} selected</span>
                    </label>
                    {PLANS.map((p) => (
                        <label
                            key={p.id}
                            className={`flex items-center gap-3 px-3 py-2.5 border-b border-slate-100 last:border-none cursor-pointer select-none ${selected.includes(p.id) ? "bg-brand-50/50" : "hover:bg-slate-50"}`}
                        >
                            <input
                                type="checkbox"
                                checked={selected.includes(p.id)}
                                onChange={() => toggle(p.id)}
                                className="w-4 h-4 shrink-0 accent-brand-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-slate-800">{p.name}</span>
                            <span className="text-[11px] font-semibold text-slate-400">· {p.months} month{p.months > 1 ? "s" : ""}</span>
                        </label>
                    ))}
                </div>
            )}
        </div>
    );
};

/* ================= Client dropdown (multi select) ================= */
const ClientSelect = ({ clients, selected, setSelected, loading }) => {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState("");
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, []);

    const list = useMemo(() => {
        const s = q.trim().toLowerCase();
        if (!s) return clients;
        return clients.filter((c) => [c.name, c.email, c.phone].some((v) => String(v || "").toLowerCase().includes(s)));
    }, [clients, q]);

    const allChecked = list.length > 0 && list.every((c) => selected.includes(c._id));

    const toggleAll = () =>
        setSelected(
            allChecked
                ? selected.filter((id) => !list.some((c) => c._id === id))
                : [...selected, ...list.map((c) => c._id).filter((id) => !selected.includes(id))]
        );

    const toggle = (id) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);


    return (
        <div ref={ref}>
            <div className="relative">
                <button
                    type="button"
                    onClick={() => setOpen((v) => !v)}
                    className={`${inputCls} ${okCls} flex items-center justify-between text-left cursor-pointer`}
                >
                    <span className={selected.length ? "text-slate-800 font-semibold" : "text-slate-500"}>
                        {selected.length ? `${selected.length} client selected` : "Select clients"}
                    </span>
                    <FaChevronDown size={11} className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                </button>

                {open && (
                    <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden">
                        <div className="p-2.5 border-b border-slate-100">
                            <div className="relative">
                                <FaSearch size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={q}
                                    onChange={(e) => setQ(e.target.value)}
                                    placeholder="Search by name, phone or email..."
                                    className={`${inputCls} ${okCls} pl-9`}
                                    autoFocus
                                />
                            </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border-b border-slate-100">
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                                <input type="checkbox" checked={allChecked} onChange={toggleAll} className="w-4 h-4 accent-brand-600 cursor-pointer" />
                                Select all ({list.length})
                            </label>
                            <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold">{selected.length} selected</span>
                        </div>
                        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                            {loading ? (
                                <div className="p-4 space-y-2 animate-pulse">
                                    {[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-lg bg-slate-100" />)}
                                </div>
                            ) : list.length === 0 ? (
                                <div className="py-8 text-center text-sm text-slate-400">No client found</div>
                            ) : (
                                list.map((c) => {
                                    const on = selected.includes(c._id);
                                    return (
                                        <label key={c._id} className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer select-none ${on ? "bg-brand-50/50" : "hover:bg-slate-50"}`}>
                                            <input type="checkbox" checked={on} onChange={() => toggle(c._id)} className="w-4 h-4 shrink-0 accent-brand-600 cursor-pointer" />
                                            <span className="min-w-0 flex-1">
                                                <span className="flex flex-wrap items-center gap-1.5">
                                                    <span className="text-sm font-bold text-slate-800 truncate">{c.name}</span>
                                                    <span className="px-1.5 py-px rounded-full bg-brand-50 text-brand-700 text-[10px] font-bold">Super Admin</span>
                                                </span>
                                                <span className="block text-[11px] text-slate-500 truncate">
                                                    {[c.phone, c.email].filter(Boolean).join("  •  ") || "N/A"}
                                                </span>
                                            </span>
                                        </label>
                                    );
                                })
                            )}
                        </div>
                    </div>
                )}
            </div>

        </div>
    );
};

/* ================= Main ================= */
const ClientOffer = () => {
    const axiosSecure = useAxiosSecure();

    const [clients, setClients] = useState([]);
    const [clientsLoading, setClientsLoading] = useState(true);
    const [offers, setOffers] = useState([]);
    const [loading, setLoading] = useState(true);

    // form
    const [formOpen, setFormOpen] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const formRef = useRef(null);

    // table
    const [filters, setFilters] = useState(emptyFilters);
    const [filterOpen, setFilterOpen] = useState(false);
    const [page, setPage] = useState(1);
    const perPage = 30;
    const [openId, setOpenId] = useState(null);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const [viewModal, setViewModal] = useState(null);
    const [planModal, setPlanModal] = useState(null);
    const [monthModal, setMonthModal] = useState(null);

    // client modal: search + taken filter + pagination
    const CLIENTS_PER_PAGE = 10;
    const [cq, setCq] = useState("");
    const [cStatus, setCStatus] = useState("");
    const [cPage, setCPage] = useState(1);

    const upd = (patch) => setForm((p) => ({ ...p, ...patch }));

    const fetchClients = async () => {
        try {
            const res = await axiosSecure.get("/client");
            setClients(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            console.error("Error fetching clients", e);
        } finally {
            setClientsLoading(false);
        }
    };

    const fetchOffers = async () => {
        try {
            const res = await axiosSecure.get("/offer");
            const list = Array.isArray(res.data) ? res.data : [];
            setOffers(list.map((o) => (isEnded(o) ? { ...o, isActive: false } : o)));
        } catch (e) {
            console.error("Error fetching offers", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchClients();
        fetchOffers();
        // eslint-disable-next-line
    }, []);

    useEffect(() => {
        const h = (e) => {
            if (!e.target.closest(".action-dropdown-container")) setOpenId(null);
        };
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, []);

    useEffect(() => {
        if (openId === null) return;
        const h = () => setOpenId(null);
        window.addEventListener("scroll", h, true);
        return () => window.removeEventListener("scroll", h, true);
    }, [openId]);

    /* ---------- Form ---------- */
    const resetForm = () => {
        setForm(emptyForm);
        setEditingId(null);
        setFormOpen(false);
    };

    const openEdit = (o) => {
        setOpenId(null);
        setEditingId(o._id);
        setForm({
            coupon: o.coupon || "",
            name: o.name || "",
            startDate: o.startDate || "",
            endDate: o.endDate || "",
            clientIds: (o.clients || []).map((c) => String(c.clientId)),
            discountType: o.discountType === "percent" ? "percent" : "amount",
            discountValue: String(o.discountValue ?? ""),
            plans: o.plans || [],
            months: Array.isArray(o.months) ? o.months : [],
            limitType: o.limit ? "limited" : "unlimited",
            limit: o.limit ? String(o.limit) : "",
            isActive: o.isActive !== false,
        });
        setFormOpen(true);
        setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    };

    const submit = async (e) => {
        e.preventDefault();
        if (saving) return;
        if (!form.name.trim()) return toast.error("Offer name দিন!");
        if (form.coupon.length < 3) return toast.error("Coupon name কমপক্ষে ৩ অক্ষরের দিন!");
        if (!form.startDate || !form.endDate) return toast.error("Start date ও End date দিন!");
        if (form.endDate < form.startDate) return toast.error("End date, Start date এর আগে হতে পারবে না!");
        if (form.isActive && form.endDate < todayKey()) return toast.error("Offer এর End date শেষ! Active করতে আগে End date বাড়ান।");
        if (!form.clientIds.length) return toast.error("কমপক্ষে একজন client select করুন!");
        const val = Number(form.discountValue);
        if (!val || val <= 0) return toast.error("Discount এর সংখ্যা দিন!");
        if (form.discountType === "percent" && val > 100) return toast.error("Percent ১০০ এর বেশি হতে পারবে না!");
        if (!form.plans.length) return toast.error("কমপক্ষে একটি package select করুন!");
        if (!form.months.length) return toast.error("কমপক্ষে একটি month select করুন!");
        if (form.limitType === "limited" && !(Number(form.limit) >= 1)) return toast.error("Limit এর সংখ্যা দিন!");

        const payload = {
            coupon: form.coupon,
            name: form.name.trim(),
            startDate: form.startDate,
            endDate: form.endDate,
            clientIds: form.clientIds,
            discountType: form.discountType,
            discountValue: val,
            plans: form.plans,
            months: form.months,
            limitType: form.limitType,
            limit: form.limitType === "limited" ? Number(form.limit) : null,
            isActive: form.isActive && !(form.endDate < todayKey()),
        };

        setSaving(true);
        try {
            if (editingId) {
                const res = await axiosSecure.put(`/offer/${editingId}`, payload);
                setOffers((prev) => prev.map((x) => (x._id === editingId ? res.data.item : x)));
                toast.success("Offer updated successfully");
            } else {
                const res = await axiosSecure.post("/offer", payload);
                setOffers((prev) => [res.data.item, ...prev]);
                setPage(1);
                toast.success("Offer created successfully");
            }
            resetForm();
        } catch (error) {
            toast.error(error.response?.data?.message || "Something went wrong!");
        } finally {
            setSaving(false);
        }
    };

    /* ---------- Delete ---------- */
    const handleDelete = (id) => {
        setOpenId(null);
        Swal.fire({
            title: "Are you sure?",
            text: "This offer will be deleted!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#4a58e6",
            cancelButtonColor: "#f43f5e",
            confirmButtonText: "Yes, delete it!",
            cancelButtonText: "Cancel",
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                await axiosSecure.delete(`/offer/${id}`);
                setOffers((prev) => prev.filter((o) => o._id !== id));
                if (editingId === id) resetForm();
                toast.success("Deleted successfully");
            } catch (error) {
                toast.error(error.response?.data?.message || "Failed to delete");
            }
        });
    };

    /* ---------- Filters ---------- */
    const activeCount = Object.values(filters).filter((v) => v !== "").length;
    const setF = (patch) => {
        setFilters((p) => ({ ...p, ...patch }));
        setPage(1);
    };
    const clearFilters = () => {
        setFilters(emptyFilters);
        setPage(1);
    };

    const nameOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        offers.forEach((o) => {
            const v = String(o.name || "").trim();
            if (!v || seen.has(v.toLowerCase())) return;
            seen.add(v.toLowerCase());
            out.push({ key: `o-${o._id}`, title: v, sub: "", raw: v });
        });
        return out;
    }, [offers]);

    const couponOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        offers.forEach((o) => {
            const v = String(o.coupon || "").trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({ key: `cp-${o._id}`, title: v, sub: o.name || "", raw: v });
        });
        return out;
    }, [offers]);

    const clientOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        offers.forEach((o) =>
            (o.clients || []).forEach((c) => {
                const k = String(c.clientId);
                const v = String(c.name || "").trim();
                if (!v || seen.has(k)) return;
                seen.add(k);
                out.push({
                    key: `c-${k}`,
                    title: v,
                    sub: [c.phone && `📞 ${c.phone}`, c.email && `✉️ ${c.email}`].filter(Boolean).join("  •  "),
                    raw: v,
                });
            })
        );
        return out;
    }, [offers]);

    const filtered = offers.filter((o) => {
        const has = (v, s) => String(v || "").toLowerCase().includes(s.toLowerCase());
        if (filters.name && !has(o.name, filters.name)) return false;
        if (filters.coupon && !has(o.coupon, filters.coupon)) return false;
        if (filters.client && !(o.clients || []).some((c) => has(c.name, filters.client) || has(c.email, filters.client) || has(c.phone, filters.client))) return false;
        if (filters.plan && !(o.plans || []).includes(filters.plan)) return false;
        if (filters.month && !(o.months || []).includes(Number(filters.month))) return false;
        if (filters.type && o.discountType !== filters.type) return false;
        if (filters.status && (o.isActive ? "active" : "inactive") !== filters.status) return false;
        if (filters.limit && (o.limit ? "limited" : "unlimited") !== filters.limit) return false;
        // offer এর (startDate → endDate) সময়ের সাথে search এর (from → to) সময় overlap করলে দেখাবে
        if (filters.from && (o.endDate || "") < filters.from) return false;
        if (filters.to && (o.startDate || "") > filters.to) return false;
        return true;
    });

    const totalPages = Math.ceil(filtered.length / perPage) || 1;
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * perPage;
    const rows = filtered.slice(start, start + perPage);

    const CLIENT_STATUS_OPTIONS = [
        { value: "", label: "All" },
        { value: "taken", label: "Taken" },
        { value: "not", label: "Not taken" },
    ];

    const openClients = (o) => {
        setCq("");
        setCStatus("");
        setCPage(1);
        setViewModal(o);
    };

    const modalClientOptions = (viewModal?.clients || []).map((c) => ({
        key: `mc-${c.clientId}`,
        title: String(c.name || "").trim(),
        sub: [c.phone && `📞 ${c.phone}`, c.email && `✉️ ${c.email}`].filter(Boolean).join("  •  "),
        raw: String(c.name || "").trim(),
    })).filter((o) => o.title);

    const takenSet = new Set((viewModal?.takenBy || []).map((x) => String(x.clientId)));
    const modalClients = (viewModal?.clients || []).filter((c) => {
        const s = cq.trim().toLowerCase();
        if (s && ![c.name, c.phone, c.email].some((v) => String(v || "").toLowerCase().includes(s))) return false;
        const taken = takenSet.has(String(c.clientId));
        if (cStatus === "taken" && !taken) return false;
        if (cStatus === "not" && taken) return false;
        return true;
    });
    const cTotalPages = Math.ceil(modalClients.length / CLIENTS_PER_PAGE) || 1;
    const cSafePage = Math.min(cPage, cTotalPages);
    const cRows = modalClients.slice((cSafePage - 1) * CLIENTS_PER_PAGE, cSafePage * CLIENTS_PER_PAGE);

    const ClientsBtn = ({ o }) => (
        <button
            type="button"
            onClick={() => openClients(o)}
            title="View clients"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-bold cursor-pointer transition"
        >
            <FaUsers size={13} />
            {(o.clients || []).length} client
        </button>
    );

    const PeriodText = ({ o }) => (
        <div className={`mt-0.5 text-[10px] leading-snug font-semibold whitespace-nowrap ${isEnded(o) ? "text-rose-500" : "text-slate-400"}`}>
            <p>{fmtDay(o.startDate)}</p>
            <p>
                {fmtDay(o.endDate)}
                {isEnded(o) && <span className="ml-1 font-bold">(Ended)</span>}
            </p>
        </div>
    );

    const toggleForm = () => {
        if (formOpen) resetForm();
        else setFormOpen(true);
    };

    return (
        <div className="space-y-4 sm:space-y-5">
            {/* ===== Create / Edit Offer (collapsible) ===== */}
            <div ref={formRef} className="scroll-mt-20 bg-white rounded-2xl border border-slate-200">
                <button
                    type="button"
                    onClick={toggleForm}
                    aria-expanded={formOpen}
                    className="w-full flex items-center justify-between gap-3 p-3 sm:p-4 cursor-pointer text-left"
                >
                    <span className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                            <FaGift size={16} />
                        </span>
                        <span className="min-w-0">
                            <span className="flex items-center gap-2">
                                <span className="block text-base sm:text-lg font-bold text-slate-800">
                                    {editingId ? "Update Offer" : "Create Offer"}
                                </span>
                                {editingId && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">Editing</span>
                                )}
                            </span>
                            <span className="block text-xs text-slate-500">Set discount offers for clients and packages</span>
                        </span>
                    </span>
                    <FaChevronDown size={13} className={`text-slate-400 shrink-0 transition-transform duration-200 ${formOpen ? "rotate-180" : ""}`} />
                </button>

                {formOpen && (
                    <form onSubmit={submit} className="px-3 sm:px-5 pb-4 pt-4 space-y-4 border-t border-slate-100">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                                <label htmlFor="of-name" className={labelCls}>Offer Name <span className="text-rose-500">*</span></label>
                                <input
                                    id="of-name"
                                    type="text"
                                    maxLength={100}
                                    value={form.name}
                                    onChange={(e) => upd({ name: e.target.value })}
                                    placeholder="e.g. Eid Special Offer"
                                    className={`${inputCls} ${okCls}`}
                                />
                            </div>
                            <div>
                                <label htmlFor="of-coupon" className={labelCls}>Coupon Name <span className="text-rose-500">*</span></label>
                                <input
                                    id="of-coupon"
                                    type="text"
                                    maxLength={20}
                                    autoCapitalize="characters"
                                    autoComplete="off"
                                    value={form.coupon}
                                    onChange={(e) => upd({ coupon: e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() })}
                                    placeholder="e.g. EID2026"
                                    className={`${inputCls} ${okCls} font-bold tracking-wider`}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Start Date <span className="text-rose-500">*</span></span>
                                <DateInput name="startDate" value={form.startDate} onChange={(e) => upd({ startDate: e.target.value })} placeholder="Start date" />
                            </div>
                            <div>
                                <span className={labelCls}>End Date <span className="text-rose-500">*</span></span>
                                <DateInput name="endDate" value={form.endDate} onChange={(e) => upd({ endDate: e.target.value })} placeholder="End date" />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <span className={labelCls}>Clients <span className="text-rose-500">*</span></span>
                                <ClientSelect
                                    clients={clients}
                                    selected={form.clientIds}
                                    setSelected={(ids) => upd({ clientIds: ids })}
                                    loading={clientsLoading}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Package <span className="text-rose-500">*</span></span>
                                <PackageSelect selected={form.plans} setSelected={(ids) => upd({ plans: ids })} />
                            </div>
                            <div>
                                <span className={labelCls}>Month <span className="text-rose-500">*</span></span>
                                <MonthSelect selected={form.months} setSelected={(ids) => upd({ months: ids })} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <span className={labelCls}>Discount <span className="text-rose-500">*</span></span>
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                                    <Segmented
                                        value={form.discountType}
                                        onChange={(v) =>
                                            upd({
                                                discountType: v,
                                                discountValue: v === "percent" && Number(form.discountValue) > 100 ? "100" : form.discountValue,
                                            })
                                        }
                                        options={[
                                            { value: "amount", label: "৳ Taka" },
                                            { value: "percent", label: "% Percent" },
                                        ]}
                                    />
                                    <div className="relative flex-1">
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            value={form.discountValue}
                                            onChange={(e) => {
                                                let v = e.target.value.replace(/\D/g, "").slice(0, 8);
                                                if (form.discountType === "percent" && Number(v) > 100) v = "100";
                                                upd({ discountValue: v });
                                            }}
                                            placeholder={form.discountType === "percent" ? "e.g. 20" : "e.g. 500"}
                                            className={`${inputCls} ${okCls} pr-14`}
                                        />
                                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg bg-emerald-50 border border-dashed border-emerald-300 text-emerald-700 text-sm font-extrabold">
                                            {form.discountType === "percent" ? <FaPercent size={11} /> : "৳"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <span className={labelCls}>Limit</span>
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                                    <Segmented
                                        value={form.limitType}
                                        onChange={(v) => upd({ limitType: v, limit: v === "unlimited" ? "" : form.limit })}
                                        options={[
                                            { value: "unlimited", label: "Unlimited" },
                                            { value: "limited", label: "Limited" },
                                        ]}
                                    />
                                    {form.limitType === "limited" && (
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            value={form.limit}
                                            onChange={(e) => upd({ limit: e.target.value.replace(/\D/g, "").slice(0, 7) })}
                                            placeholder="Enter limit number"
                                            className={`${inputCls} ${okCls} flex-1`}
                                        />
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={form.isActive && !(form.endDate && form.endDate < todayKey())}
                                    disabled={!!form.endDate && form.endDate < todayKey()}
                                    onChange={(e) => upd({ isActive: e.target.checked })}
                                    className="sr-only peer"
                                />
                                <span className="relative w-11 h-6 shrink-0 rounded-full bg-slate-300 peer-checked:bg-emerald-600 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-300 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"></span>
                                <span className="text-sm font-medium text-slate-700">
                                    {form.endDate && form.endDate < todayKey()
                                        ? "Inactive (Ended)"
                                        : form.isActive ? "Active" : "Inactive"}
                                </span>
                            </label>

                            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3">
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="px-6 py-2.5 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center justify-center gap-2 px-8 py-2.5 rounded-full bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                                >
                                    <FaPaperPlane size={12} />
                                    {saving ? "Saving..." : editingId ? "Update Offer" : "Create Offer"}
                                </button>
                            </div>
                        </div>
                    </form>
                )}
            </div>

            {/* ===== Filters ===== */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => setFilterOpen((v) => !v)}
                        aria-expanded={filterOpen}
                        className="h-10 inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                    >
                        <FaFilter className="text-brand-600" size={13} />
                        Filter & Search
                        {activeCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[11px] font-bold">{activeCount}</span>
                        )}
                        <span className="text-xs font-medium text-brand-600">{filterOpen ? "Hide" : "Show"}</span>
                    </button>
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="h-10 px-3 inline-flex items-center gap-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-600 font-medium hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                        <FaRedo size={11} /> Clear all
                    </button>
                </div>

                <div className={`${filterOpen ? "grid" : "hidden"} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-4 pt-4 border-t border-slate-100`}>
                    <div>
                        <span className={labelCls}>Start Date</span>
                        <DateInput name="from" value={filters.from} onChange={(e) => setF({ from: e.target.value })} placeholder="Start date" />
                    </div>
                    <div>
                        <span className={labelCls}>End Date</span>
                        <DateInput name="to" value={filters.to} onChange={(e) => setF({ to: e.target.value })} placeholder="End date" />
                    </div>
                    <div>
                        <span className={labelCls}>Offer Name</span>
                        <ComboBox
                            value={filters.name}
                            placeholder="Search or select offer..."
                            options={matchOpts(nameOptions, filters.name)}
                            emptyText="No offer found"
                            onType={(v) => setF({ name: v })}
                            onPick={(o) => setF({ name: o.raw })}
                            onClear={() => setF({ name: "" })}
                        />
                    </div>
                    <div>
                        <span className={labelCls}>Coupon</span>
                        <ComboBox
                            value={filters.coupon}
                            placeholder="Search or select coupon..."
                            options={matchOpts(couponOptions, filters.coupon)}
                            emptyText="No coupon found"
                            onType={(v) => setF({ coupon: v.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
                            onPick={(o) => setF({ coupon: o.raw })}
                            onClear={() => setF({ coupon: "" })}
                        />
                    </div>
                    <div>
                        <span className={labelCls}>Client</span>
                        <ComboBox
                            value={filters.client}
                            placeholder="Search or select client..."
                            options={matchOpts(clientOptions, filters.client)}
                            emptyText="No client found"
                            onType={(v) => setF({ client: v })}
                            onPick={(o) => setF({ client: o.raw })}
                            onClear={() => setF({ client: "" })}
                        />
                    </div>
                    <div>
                        <span className={labelCls}>Package</span>
                        <SelectBox value={filters.plan} options={PLAN_FILTER_OPTIONS} onChange={(v) => setF({ plan: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Month</span>
                        <SelectBox value={filters.month} options={MONTH_FILTER_OPTIONS} onChange={(v) => setF({ month: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Discount Type</span>
                        <SelectBox value={filters.type} options={TYPE_OPTIONS} onChange={(v) => setF({ type: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Limit</span>
                        <SelectBox value={filters.limit} options={LIMIT_OPTIONS} onChange={(v) => setF({ limit: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Status</span>
                        <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setF({ status: v })} placeholder="All" />
                    </div>
                </div>
            </div>

            {/* ===== List ===== */}
            <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3">
                <div className="flex flex-wrap items-center gap-1 sm:gap-2 mb-2 sm:mb-3 px-1">
                    <h3 className="text-base font-bold text-slate-800 whitespace-nowrap">Offer List</h3>
                    <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-brand-50 text-brand-700 border-brand-200 text-xs font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                        Total
                        <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{offers.length}</span>
                    </span>
                    <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Active
                        <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{offers.filter((o) => o.isActive).length}</span>
                    </span>
                    <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-rose-50 text-rose-600 border-rose-200 text-xs font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        Inactive
                        <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{offers.filter((o) => !o.isActive).length}</span>
                    </span>
                </div>

                {loading ? (
                    <div className="p-4 space-y-3 animate-pulse">
                        {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 rounded-xl bg-slate-100" />)}
                    </div>
                ) : offers.length === 0 ? (
                    <div className="text-center py-14 text-sm text-slate-400">No offer found!</div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-14 text-sm text-slate-400">No offer matches the filters!</div>
                ) : (
                    <>
                        {/* Mobile cards */}
                        <div className="hidden space-y-2">
                            {rows.map((o, i) => (
                                <div key={o._id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-[13px] font-bold text-slate-800">{fmtDate(o.createdAt)}</p>
                                            <p className="text-[11px] text-slate-400">{fmtTime(o.createdAt)}</p>
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                            <span className="text-[10px] font-bold text-slate-400">#{start + i + 1}</span>
                                            <StatusBadge o={o} />
                                        </div>
                                    </div>
                                    <div className="mt-2">
                                        <p className="text-sm font-bold text-brand-700 break-words">{o.name}</p>
                                        <PeriodText o={o} />
                                    </div>
                                    <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                        <div className="col-span-2">
                                            <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Coupon</p>
                                            <CouponCell code={o.coupon} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Discount</p>
                                            <DiscountCell o={o} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Limit</p>
                                            <LimitCell o={o} />
                                        </div>
                                        <div className="col-span-2">
                                            <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Package</p>
                                            <PlanBtn o={o} onClick={() => setPlanModal(o)} />
                                        </div>
                                        <div className="col-span-2">
                                            <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Month</p>
                                            <MonthBtn o={o} onClick={() => setMonthModal(o)} />
                                        </div>
                                    </div>
                                    <div className="mt-3 flex items-center justify-between gap-2">
                                        <ClientsBtn o={o} />
                                        <RowMenu
                                            compact
                                            items={[
                                                { label: "Edit", icon: <FaEdit size={12} />, tone: "emerald", onClick: () => openEdit(o) },
                                                { label: "Delete", icon: <FaTrash size={12} />, tone: "rose", onClick: () => handleDelete(o._id) },
                                            ]}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Desktop table */}
                        <div className="block overflow-x-auto rounded-xl border border-slate-200">
                            <table className="w-full text-xs [&_th]:!text-center [&_td]:!text-center [&_td]:!align-middle [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                        <th className="px-4 py-3 hidden md:table-cell">#</th>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">Offer Name</th>
                                        <th className="px-4 py-3">Coupon</th>
                                        <th className="px-4 py-3 text-center">Client</th>
                                        <th className="px-4 py-3 text-center">Package</th>
                                        <th className="px-4 py-3 text-center">Month</th>
                                        <th className="px-4 py-3">Discount</th>
                                        <th className="px-4 py-3 text-center">Limit</th>
                                        <th className="px-4 py-3 text-center">Status</th>
                                        <th className="px-4 py-3 text-center">Select</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {rows.map((o, i) => (
                                        <tr key={o._id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3 font-semibold text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <p className="font-semibold text-slate-800">{fmtDate(o.createdAt)}</p>
                                                <p className="text-xs text-slate-400">{fmtTime(o.createdAt)}</p>
                                            </td>
                                            <td className="px-4 py-3 !whitespace-normal">
                                                <p className="mx-auto w-max max-w-[160px] font-bold text-slate-800 break-words">{o.name}</p>
                                                <PeriodText o={o} />
                                            </td>
                                            <td className="px-4 py-3"><CouponCell code={o.coupon} /></td>
                                            <td className="px-4 py-3 text-center"><ClientsBtn o={o} /></td>
                                            <td className="px-4 py-3 text-center"><PlanBtn o={o} onClick={() => setPlanModal(o)} /></td>
                                            <td className="px-4 py-3 text-center"><MonthBtn o={o} onClick={() => setMonthModal(o)} /></td>
                                            <td className="px-4 py-3"><DiscountCell o={o} /></td>
                                            <td className="px-4 py-3 text-center"><LimitCell o={o} /></td>
                                            <td className="px-4 py-3 text-center"><StatusBadge o={o} /></td>
                                            <td className="px-4 py-3 text-center">
                                                <div className="relative inline-block action-dropdown-container">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            const rect = e.currentTarget.getBoundingClientRect();
                                                            const z = window.matchMedia("(min-width: 768px)").matches ? 1 : 0.88;
                                                            setPos({ top: (rect.top - 8) / z, left: rect.right / z });
                                                            setOpenId(openId === o._id ? null : o._id);
                                                        }}
                                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-semibold cursor-pointer transition"
                                                    >
                                                        Select
                                                        <FaChevronDown size={10} className={`transition-transform duration-200 ${openId === o._id ? "rotate-180" : ""}`} />
                                                    </button>

                                                    {openId === o._id && (
                                                        <div
                                                            style={{ top: pos.top, left: pos.left, transform: "translate(-100%, -100%)" }}
                                                            className="fixed w-40 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-[9999] text-left"
                                                        >
                                                            <button
                                                                type="button"
                                                                onClick={() => openEdit(o)}
                                                                className="w-full px-4 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer"
                                                            >
                                                                <FaEdit size={12} /> Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDelete(o._id)}
                                                                className="w-full px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer"
                                                            >
                                                                <FaTrash size={12} /> Delete
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <Pager page={safePage} total={totalPages} onChange={(n) => n >= 1 && n <= totalPages && setPage(n)} />
                    </>
                )}
            </div>

            {/* ===== View clients modal ===== */}
            {viewModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setViewModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-5 sm:p-6 flex flex-col gap-4 max-h-[92vh]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaUsers size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800 truncate">{viewModal.name}</h3>
                                    <p className="text-xs text-slate-500">{(viewModal.clients || []).length} client</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setViewModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        {/* Client search + Taken filter */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[11px] font-semibold text-slate-400">
                                    Showing {modalClients.length} of {(viewModal.clients || []).length} client
                                </p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCq("");
                                        setCStatus("");
                                        setCPage(1);
                                    }}
                                    className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] rounded-lg border border-slate-200 bg-white text-slate-600 font-medium hover:bg-rose-50 hover:text-rose-600 cursor-pointer transition"
                                >
                                    <FaRedo size={9} /> Clear filters
                                </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                    <span className={labelCls}>Client</span>
                                    <ComboBox
                                        value={cq}
                                        placeholder="Search or select client..."
                                        options={matchOpts(modalClientOptions, cq)}
                                        emptyText="No client found"
                                        onType={(v) => {
                                            setCq(v);
                                            setCPage(1);
                                        }}
                                        onPick={(o) => {
                                            setCq(o.raw);
                                            setCPage(1);
                                        }}
                                        onClear={() => {
                                            setCq("");
                                            setCPage(1);
                                        }}
                                    />
                                </div>
                                <div>
                                    <span className={labelCls}>Taken</span>
                                    <SelectBox
                                        value={cStatus}
                                        options={CLIENT_STATUS_OPTIONS}
                                        onChange={(v) => {
                                            setCStatus(v);
                                            setCPage(1);
                                        }}
                                        placeholder="All"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* List */}
                        <div className="flex-1 min-h-[180px] overflow-y-auto space-y-2">
                            {cRows.length === 0 ? (
                                <div className="py-10 text-center text-sm text-slate-400">No client found</div>
                            ) : (
                                cRows.map((c) => {
                                    const t = (viewModal.takenBy || []).find((x) => String(x.clientId) === String(c.clientId));
                                    return (
                                        <div key={c.clientId} className="rounded-xl border border-slate-200 p-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <FaUserShield size={12} className="text-brand-600 shrink-0" />
                                                <p className="text-sm font-bold text-slate-800">{c.name}</p>
                                                <span className="px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">Super Admin</span>
                                                {t ? (
                                                    <span className="ml-auto px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                                        Taken{t.discount > 0 ? ` · ৳${t.discount}` : ""}
                                                    </span>
                                                ) : (
                                                    <span className="ml-auto px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">Not taken</span>
                                                )}
                                            </div>
                                            <p className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1.5"><FaPhoneAlt size={9} className="text-slate-400" /> {c.phone || "N/A"}</p>
                                            <p className="flex items-center gap-1.5 text-[11px] text-slate-500 break-all"><FaEnvelope size={9} className="text-slate-400" /> {c.email || "N/A"}</p>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {modalClients.length > CLIENTS_PER_PAGE && (
                            <Pager
                                page={cSafePage}
                                total={cTotalPages}
                                onChange={(n) => n >= 1 && n <= cTotalPages && setCPage(n)}
                            />
                        )}

                        <button
                            type="button"
                            onClick={() => setViewModal(null)}
                            className="w-full px-5 min-h-[44px] bg-brand-600 text-white text-sm font-semibold rounded-full cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* ===== View months modal ===== */}
            {monthModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setMonthModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaCalendarAlt size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800 truncate">{monthModal.name}</h3>
                                    <p className="text-xs text-slate-500">{(monthModal.months || []).length} month</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setMonthModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            {(monthModal.months || []).map((id) => {
                                const m = MONTHS.find((x) => x.id === id);
                                if (!m) return null;
                                return (
                                    <div key={id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-brand-50/40 px-3 py-2.5">
                                        <FaCalendarAlt size={11} className="text-brand-600 shrink-0" />
                                        <span className="text-sm font-bold text-slate-800">{m.name}</span>
                                    </div>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={() => setMonthModal(null)}
                            className="w-full px-5 min-h-[44px] bg-brand-600 text-white text-sm font-semibold rounded-full cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* ===== View packages modal ===== */}
            {planModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setPlanModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaBoxOpen size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800 truncate">{planModal.name}</h3>
                                    <p className="text-xs text-slate-500">{(planModal.plans || []).length} package</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setPlanModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <div className="space-y-2">
                            {(planModal.plans || []).map((id) => {
                                const p = PLANS.find((x) => x.id === id);
                                if (!p) return null;
                                return (
                                    <div key={id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                                        <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold whitespace-nowrap ${p.chip}`}>
                                            {p.name}
                                        </span>
                                        <span className="text-[11px] font-semibold text-slate-400">
                                            {p.months} month{p.months > 1 ? "s" : ""}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={() => setPlanModal(null)}
                            className="w-full px-5 min-h-[44px] bg-brand-600 text-white text-sm font-semibold rounded-full cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ClientOffer;