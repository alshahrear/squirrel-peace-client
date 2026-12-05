import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import { FaTrash, FaTimes, FaPhoneAlt, FaEnvelope, FaFilter, FaRedo, FaCheckCircle, FaUserShield, FaChevronDown, FaBell, FaCopy, FaGem, FaStickyNote } from "react-icons/fa";
import useAxiosSecure from "../../../../hooks/useAxiosSecure";
import { Pager, RowMenu, ComboBox, DateInput, inputCls, labelCls } from "../Product/ProductUi";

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

const dateKey = (v) => {
    const d = new Date(v);
    if (isNaN(d)) return "";
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// "2026-12" -> "Dec 26"
const fmtMonth = (k) => {
    const [y, m] = String(k).split("-").map(Number);
    if (!y || !m) return k;
    return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};

const fmtMoney = (n) => `৳${Number(n || 0).toLocaleString("en-IN")}`;

const matchOpts = (list, q) => {
    const s = String(q || "").toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || "").toLowerCase().includes(s))
        .slice(0, 100);
};

const emptyFilters = { from: "", to: "", name: "", phone: "", email: "", plan: "", status: "", method: "", sender: "", trx: "", approvedBy: "" };

const STATUS_OPTIONS = [
    { value: "", label: "All" },
    { value: "Request", label: "Request" },
    { value: "Approved", label: "Approved" },
    { value: "Rejected", label: "Rejected" },
];

const PLAN_OPTIONS = [
    { value: "", label: "All" },
    { value: "smart", label: "Smart Start" },
    { value: "growth", label: "Growth Pro" },
    { value: "visionary", label: "Visionary" },
];

const METHOD_STYLE = {
    bKash: "bg-pink-50 text-pink-700 border-pink-200",
    Nagad: "bg-orange-50 text-orange-700 border-orange-200",
    Rocket: "bg-purple-50 text-purple-700 border-purple-200",
};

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

const MonthChips = ({ list }) => {
    const arr = list || [];
    if (arr.length === 0) return null;
    if (arr.length === 1) {
        return (
            <span className="inline-block px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold whitespace-nowrap">
                {fmtMonth(arr[0])}
            </span>
        );
    }
    return (
        <div className="flex flex-col items-start gap-0.5">
            <span className="inline-block px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold whitespace-nowrap">
                {fmtMonth(arr[0])}
            </span>
            <span className="text-[10px] font-bold text-slate-400 pl-1">to</span>
            <span className="inline-block px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold whitespace-nowrap">
                {fmtMonth(arr[arr.length - 1])}
            </span>
        </div>
    );
};

const handleCopy = async (text) => {
    try {
        await navigator.clipboard.writeText(String(text));
        toast.success("Copied!");
    } catch (e) {
        toast.error("Could not copy.");
    }
};

const MethodCell = ({ m, onNote }) => (
    <div className="space-y-1">
        <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">{m.senderNumber}</span>
            <button
                type="button"
                onClick={() => handleCopy(m.senderNumber)}
                title="Copy number"
                aria-label="Copy number"
                className="w-6 h-6 inline-flex items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer transition"
            >
                <FaCopy size={10} />
            </button>
        </div>
        <div className="flex items-center gap-1.5">
            <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${METHOD_STYLE[m.method] || "bg-slate-50 text-slate-700 border-slate-200"}`}>
                {m.method}
            </span>
            {m.note && (
                <button
                    type="button"
                    onClick={() => onNote(m)}
                    title="View note"
                    aria-label="View note"
                    className="w-6 h-6 inline-flex items-center justify-center rounded-full bg-amber-50 text-amber-600 hover:bg-amber-100 cursor-pointer transition"
                >
                    <FaStickyNote size={10} />
                </button>
            )}
        </div>
        <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">TrxID: {m.trxId || "N/A"}</span>
            {m.trxId && (
                <button
                    type="button"
                    onClick={() => handleCopy(m.trxId)}
                    title="Copy transaction ID"
                    aria-label="Copy transaction ID"
                    className="w-6 h-6 inline-flex items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer transition"
                >
                    <FaCopy size={10} />
                </button>
            )}
        </div>
    </div>
);

const PackageCell = ({ m }) => (
    <div>
        <p className="font-bold text-slate-800 flex items-center gap-1.5">
            <FaGem size={11} className="text-brand-600" /> {m.planName}
        </p>
        <p className="text-xs text-slate-500 mt-0.5">
            {fmtMoney(m.amount)} · {m.monthCount} month{m.monthCount > 1 ? "s" : ""}
        </p>
    </div>
);

const ClientSubscriptionMessage = () => {
    const axiosSecure = useAxiosSecure();
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const perPage = 30;
    const [filters, setFilters] = useState(emptyFilters);
    const [filterOpen, setFilterOpen] = useState(false);
    const [openId, setOpenId] = useState(null);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const [approvedModal, setApprovedModal] = useState(null);
    const [noteModal, setNoteModal] = useState(null);

    // ===== Notification =====
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifShow, setNotifShow] = useState(false);
    const [notifPage, setNotifPage] = useState(1);
    const [notifSince, setNotifSince] = useState(0);
    const [highlightId, setHighlightId] = useState(null);
    const notifPerPage = 10;
    const [lastSeen, setLastSeen] = useState(() => {
        try {
            const v = localStorage.getItem("subscriptionSeen");
            return v ? Number(v) : Date.now();
        } catch (e) {
            return Date.now();
        }
    });

    const newCount = list.filter((m) => new Date(m.createdAt).getTime() > lastSeen).length;
    const notifTotalPages = Math.ceil(list.length / notifPerPage) || 1;
    const notifSafePage = Math.min(notifPage, notifTotalPages);
    const notifItems = list.slice((notifSafePage - 1) * notifPerPage, notifSafePage * notifPerPage);

    const openNotif = () => {
        setNotifPage(1);
        setNotifSince(lastSeen);
        setNotifOpen(true);
        setTimeout(() => setNotifShow(true), 10);
        const now = Date.now();
        try {
            localStorage.setItem("subscriptionSeen", String(now));
        } catch (e) { }
        setLastSeen(now);
    };
    const closeNotif = () => {
        setNotifShow(false);
        setTimeout(() => setNotifOpen(false), 300);
    };
    const openNotifItem = (m) => {
        setFilters(emptyFilters);
        const idx = list.findIndex((x) => x._id === m._id);
        if (idx >= 0) setPage(Math.floor(idx / perPage) + 1);
        setHighlightId(m._id);
        closeNotif();
    };

    useEffect(() => {
        if (!highlightId) return;
        const t = setTimeout(() => {
            const els = [document.getElementById(`sub-m-${highlightId}`), document.getElementById(`sub-d-${highlightId}`)];
            const el = els.find((e) => e && e.offsetParent !== null);
            if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 400);
        return () => clearTimeout(t);
    }, [highlightId]);

    useEffect(() => {
        if (!highlightId || notifOpen) return;
        const onDown = (ev) => {
            if (ev.target.closest && ev.target.closest('[data-hl="1"]')) return;
            setHighlightId(null);
        };
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, [highlightId, notifOpen]);

    const activeCount = Object.values(filters).filter((v) => v !== "").length;
    const setF = (patch) => {
        setFilters((p) => ({ ...p, ...patch }));
        setPage(1);
    };
    const clearFilters = () => {
        setFilters(emptyFilters);
        setPage(1);
    };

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

    const nameOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        list.forEach((m) => {
            const v = String(m.name || "").trim();
            if (!v || seen.has(v.toLowerCase())) return;
            seen.add(v.toLowerCase());
            out.push({
                key: `n-${m._id}`,
                title: v,
                sub: [m.role ? `👤 ${m.role}` : "", m.phone ? `📞 ${m.phone}` : ""].filter(Boolean).join("  •  "),
                raw: { name: v, phone: m.phone || "" },
            });
        });
        return out;
    }, [list]);

    const phoneOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        list.forEach((m) => {
            const v = String(m.phone || "").trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({
                key: `p-${m._id}`,
                title: v,
                sub: [String(m.name || "").trim(), m.role ? `👤 ${m.role}` : ""].filter(Boolean).join("  •  "),
                raw: { name: String(m.name || "").trim(), phone: v },
            });
        });
        return out;
    }, [list]);

    const emailOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        list.forEach((m) => {
            const v = String(m.email || "").trim();
            if (!v || seen.has(v.toLowerCase())) return;
            seen.add(v.toLowerCase());
            out.push({
                key: `e-${m._id}`,
                title: v,
                sub: [String(m.name || "").trim(), m.role ? `👤 ${m.role}` : ""].filter(Boolean).join("  •  "),
                raw: v,
            });
        });
        return out;
    }, [list]);

    const methodOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        list.forEach((m) => {
            const v = String(m.method || "").trim();
            if (!v || seen.has(v.toLowerCase())) return;
            seen.add(v.toLowerCase());
            out.push({ key: `m-${v}`, title: v, sub: "", raw: v });
        });
        return out;
    }, [list]);

    const senderOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        list.forEach((m) => {
            const v = String(m.senderNumber || "").trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({
                key: `s-${m._id}`,
                title: v,
                sub: [String(m.name || "").trim(), m.method ? `💳 ${m.method}` : ""].filter(Boolean).join("  •  "),
                raw: v,
            });
        });
        return out;
    }, [list]);

    const trxOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        list.forEach((m) => {
            const v = String(m.trxId || "").trim();
            if (!v || seen.has(v.toLowerCase())) return;
            seen.add(v.toLowerCase());
            out.push({
                key: `t-${m._id}`,
                title: v,
                sub: [String(m.name || "").trim(), m.method ? `💳 ${m.method}` : ""].filter(Boolean).join("  •  "),
                raw: v,
            });
        });
        return out;
    }, [list]);

    const approvedByOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        list.forEach((m) => {
            const name = String(m.approvedBy?.name || "").trim();
            const email = String(m.approvedBy?.email || "").trim();
            const title = name || email;
            const k = (email || name).toLowerCase();
            if (!title || seen.has(k)) return;
            seen.add(k);
            out.push({
                key: `a-${k}`,
                title,
                sub: name && email ? `✉️ ${email}` : "",
                raw: title,
            });
        });
        return out;
    }, [list]);

    const filtered = list.filter((m) => {
        const has = (v, s) => String(v || "").toLowerCase().includes(s.toLowerCase());
        if (filters.name && !has(m.name, filters.name)) return false;
        if (filters.phone && !has(m.phone, filters.phone)) return false;
        if (filters.email && !has(m.email, filters.email)) return false;
        if (filters.plan && m.planId !== filters.plan) return false;
        if (filters.method && !has(m.method, filters.method)) return false;
        if (filters.sender && !has(m.senderNumber, filters.sender)) return false;
        if (filters.trx && !has(m.trxId, filters.trx)) return false;
        if (filters.approvedBy && !(has(m.approvedBy?.name, filters.approvedBy) || has(m.approvedBy?.email, filters.approvedBy))) return false;
        if (filters.status && (m.status === "Approved" ? "Approved" : m.status === "Rejected" ? "Rejected" : "Request") !== filters.status) return false;
        const k = dateKey(m.createdAt);
        if (filters.from && k < filters.from) return false;
        if (filters.to && k > filters.to) return false;
        return true;
    });

    const fetchList = async () => {
        try {
            const res = await axiosSecure.get("/subscription");
            setList(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Error fetching subscription messages", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchList();
        window.addEventListener("focus", fetchList);
        const iv = setInterval(fetchList, 20000);
        return () => {
            window.removeEventListener("focus", fetchList);
            clearInterval(iv);
        };
        // eslint-disable-next-line
    }, []);

    // parent এর Subscription tab এ Request count পাঠানো
    useEffect(() => {
        if (loading) return;
        window.dispatchEvent(
            new CustomEvent("support-counts", { detail: { subscription: list.filter((m) => m.status !== "Approved" && m.status !== "Rejected").length } })
        );
    }, [list, loading]);

    const totalPages = Math.ceil(filtered.length / perPage) || 1;
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * perPage;
    const rows = filtered.slice(start, start + perPage);

    const handleDelete = (id) => {
        setOpenId(null);
        Swal.fire({
            title: "Are you sure?",
            text: "This subscription request will be deleted!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#4a58e6",
            cancelButtonColor: "#f43f5e",
            confirmButtonText: "Yes, delete it!",
            cancelButtonText: "Cancel",
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                await axiosSecure.delete(`/subscription/${id}`);
                setList((prev) => prev.filter((m) => m._id !== id));
                toast.success("Deleted successfully");
            } catch (error) {
                toast.error(error.response?.data?.message || "Failed to delete");
            }
        });
    };

    const handleApprove = (id) => {
        setOpenId(null);
        Swal.fire({
            title: "Approve subscription?",
            text: "আপনি কি এই subscription approve করবেন?",
            icon: "question",
            showCancelButton: true,
            reverseButtons: true,
            confirmButtonColor: "#059669",
            cancelButtonColor: "#64748b",
            confirmButtonText: "Approve",
            cancelButtonText: "No",
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                const res = await axiosSecure.patch(`/subscription/${id}/approve`);
                setList((prev) => prev.map((m) => (m._id === id ? { ...m, ...res.data.item } : m)));
                toast.success("Subscription approved");
            } catch (error) {
                toast.error(error.response?.data?.message || "Failed to approve");
            }
        });
    };

    const handleReject = (id) => {
        setOpenId(null);
        Swal.fire({
            title: "Reject subscription?",
            text: "আপনি কি এই subscription reject করবেন?",
            icon: "warning",
            showCancelButton: true,
            reverseButtons: true,
            confirmButtonColor: "#e11d48",
            cancelButtonColor: "#64748b",
            confirmButtonText: "Reject",
            cancelButtonText: "No",
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                const res = await axiosSecure.patch(`/subscription/${id}/reject`);
                setList((prev) => prev.map((m) => (m._id === id ? { ...m, ...res.data.item } : m)));
                toast.success("Subscription rejected");
            } catch (error) {
                toast.error(error.response?.data?.message || "Failed to reject");
            }
        });
    };

    const StatusBadge = ({ m }) =>
        m.status === "Rejected" ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-current" /> Rejected
            </span>
        ) :
            m.status === "Approved" ? (
                <button
                    type="button"
                    onClick={() => setApprovedModal(m)}
                    title="View details"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold border-0 cursor-pointer transition"
                >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" /> Approved
                </button>
            ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 text-xs font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-current" /> Request
                </span>
            );

    return (
        <div>
            <div className="space-y-4 sm:space-y-5">

                {/* Filters */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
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
                            <span className={labelCls}>Name</span>
                            <ComboBox
                                value={filters.name}
                                placeholder="Search or select name..."
                                options={matchOpts(nameOptions, filters.name)}
                                emptyText="No name found"
                                onType={(v) => setF({ name: v, phone: "" })}
                                onPick={(o) => setF({ name: o.raw.name, phone: o.raw.phone || "" })}
                                onClear={() => setF({ name: "", phone: "" })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Phone</span>
                            <ComboBox
                                value={filters.phone}
                                placeholder="Search or select phone..."
                                options={matchOpts(phoneOptions, filters.phone)}
                                emptyText="No phone found"
                                onType={(v) => setF({ phone: v })}
                                onPick={(o) => setF({ name: o.raw.name, phone: o.raw.phone })}
                                onClear={() => setF({ phone: "" })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Email</span>
                            <ComboBox
                                value={filters.email}
                                placeholder="Search or select email..."
                                options={matchOpts(emailOptions, filters.email)}
                                emptyText="No email found"
                                onType={(v) => setF({ email: v })}
                                onPick={(o) => setF({ email: o.raw })}
                                onClear={() => setF({ email: "" })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Package</span>
                            <SelectBox value={filters.plan} options={PLAN_OPTIONS} onChange={(v) => setF({ plan: v })} placeholder="All" />
                        </div>
                        <div>
                            <span className={labelCls}>Status</span>
                            <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setF({ status: v })} placeholder="All" />
                        </div>
                        <div>
                            <span className={labelCls}>Method</span>
                            <ComboBox
                                value={filters.method}
                                placeholder="Search or select method..."
                                options={matchOpts(methodOptions, filters.method)}
                                emptyText="No method found"
                                onType={(v) => setF({ method: v })}
                                onPick={(o) => setF({ method: o.raw })}
                                onClear={() => setF({ method: "" })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Payment Number</span>
                            <ComboBox
                                value={filters.sender}
                                placeholder="Search or select number..."
                                options={matchOpts(senderOptions, filters.sender)}
                                emptyText="No number found"
                                onType={(v) => setF({ sender: v })}
                                onPick={(o) => setF({ sender: o.raw })}
                                onClear={() => setF({ sender: "" })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Transaction ID</span>
                            <ComboBox
                                value={filters.trx}
                                placeholder="Search or select transaction ID..."
                                options={matchOpts(trxOptions, filters.trx)}
                                emptyText="No transaction ID found"
                                onType={(v) => setF({ trx: v })}
                                onPick={(o) => setF({ trx: o.raw })}
                                onClear={() => setF({ trx: "" })}
                            />
                        </div>
                        <div>
                            <span className={labelCls}>Approved By</span>
                            <ComboBox
                                value={filters.approvedBy}
                                placeholder="Search or select admin..."
                                options={matchOpts(approvedByOptions, filters.approvedBy)}
                                emptyText="No admin found"
                                onType={(v) => setF({ approvedBy: v })}
                                onPick={(o) => setF({ approvedBy: o.raw })}
                                onClear={() => setF({ approvedBy: "" })}
                            />
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4">
                    <div className="flex flex-wrap items-center gap-2 mb-2 sm:mb-3 px-1">
                        <h3 className="text-base sm:text-lg font-bold text-slate-800">Subscription Requests</h3>
                        <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-brand-50 text-brand-700 border-brand-200 text-xs font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                            Total
                            <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{list.length}</span>
                        </span>
                        <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-rose-50 text-rose-600 border-rose-200 text-xs font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            Request
                            <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{list.filter((m) => m.status !== "Approved" && m.status !== "Rejected").length}</span>
                        </span>
                        <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Approved
                            <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{list.filter((m) => m.status === "Approved").length}</span>
                        </span>
                        <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-slate-100 text-slate-600 border-slate-300 text-xs font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                            Rejected
                            <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{list.filter((m) => m.status === "Rejected").length}</span>
                        </span>
                        <button
                            type="button"
                            onClick={openNotif}
                            aria-label="Notifications"
                            title="Notifications"
                            className="relative ml-auto w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer transition"
                        >
                            <FaBell size={15} />
                            {newCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                                    {newCount > 99 ? "99+" : newCount}
                                </span>
                            )}
                        </button>
                    </div>

                    {loading ? (
                        <div className="p-4 space-y-3 animate-pulse">
                            {[0, 1, 2, 3].map((i) => (
                                <div key={i} className="h-14 rounded-xl bg-slate-100" />
                            ))}
                        </div>
                    ) : list.length === 0 ? (
                        <div className="text-center py-14 text-sm text-slate-400">No subscription requests found!</div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-14 text-sm text-slate-400">No requests match the filters!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden p-2 space-y-2">
                                {rows.map((m, i) => (
                                    <div
                                        key={m._id}
                                        id={`sub-m-${m._id}`}
                                        data-hl={highlightId === m._id ? "1" : undefined}
                                        className={`rounded-xl border p-3 shadow-sm ${highlightId === m._id ? "bg-amber-50 border-amber-400 ring-2 ring-amber-300" : "bg-white border-slate-200"}`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-[13px] font-bold text-slate-800">{fmtDate(m.createdAt)}</p>
                                                <p className="text-[11px] text-slate-400">{fmtTime(m.createdAt)}</p>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <span className="text-[10px] font-bold text-slate-400">#{start + i + 1}</span>
                                                <StatusBadge m={m} />
                                            </div>
                                        </div>
                                        <div className="mt-2 min-w-0">
                                            <p className="text-sm font-bold text-brand-700 truncate">{m.name}</p>
                                            <span className="inline-block mt-0.5 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">
                                                {m.role || "N/A"}
                                            </span>
                                        </div>
                                        <div className="mt-2 text-[11px] text-slate-600 space-y-0.5">
                                            <p className="flex items-center gap-1.5 truncate"><FaPhoneAlt size={9} className="text-slate-400" /> {m.phone || "N/A"}</p>
                                            <p className="flex items-center gap-1.5 break-all"><FaEnvelope size={9} className="text-slate-400" /> {m.email || "N/A"}</p>
                                        </div>
                                        <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                            <div>
                                                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Package</p>
                                                <PackageCell m={m} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Method</p>
                                                <MethodCell m={m} onNote={setNoteModal} />
                                            </div>
                                            <div className="col-span-2">
                                                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Month</p>
                                                <MonthChips list={m.monthList} />
                                            </div>
                                        </div>
                                        <div className="mt-3 flex items-center justify-end">
                                            <RowMenu
                                                compact
                                                items={[
                                                    ...(m.status === "Approved" || m.status === "Rejected"
                                                        ? []
                                                        : [
                                                            { label: "Approve", icon: <FaCheckCircle size={12} />, tone: "emerald", onClick: () => handleApprove(m._id) },
                                                            { label: "Reject", icon: <FaTimes size={12} />, tone: "rose", onClick: () => handleReject(m._id) },
                                                        ]),
                                                    { label: "Delete", icon: <FaTrash size={12} />, tone: "rose", onClick: () => handleDelete(m._id) },
                                                ]}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[1080px] text-left">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                            <th className="px-4 py-3 w-12">#</th>
                                            <th className="px-4 py-3">Date</th>
                                            <th className="px-4 py-3">Name / Role</th>
                                            <th className="px-4 py-3">Phone / Email</th>
                                            <th className="px-4 py-3">Package</th>
                                            <th className="px-4 py-3">Month</th>
                                            <th className="px-4 py-3">Method</th>
                                            <th className="px-4 py-3 text-center">Status</th>
                                            <th className="px-4 py-3 text-center">Select</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-sm">
                                        {rows.map((m, i) => (
                                            <tr
                                                key={m._id}
                                                id={`sub-d-${m._id}`}
                                                data-hl={highlightId === m._id ? "1" : undefined}
                                                className={`transition-colors ${highlightId === m._id ? "bg-amber-50 ring-2 ring-inset ring-amber-300" : "hover:bg-slate-50/70"}`}
                                            >
                                                <td className="px-4 py-3 font-semibold text-slate-400">{start + i + 1}</td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <p className="font-semibold text-slate-800">{fmtDate(m.createdAt)}</p>
                                                    <p className="text-xs text-slate-400">{fmtTime(m.createdAt)}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-bold text-slate-800">{m.name}</p>
                                                    <span className="inline-block mt-1 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">
                                                        {m.role || "N/A"}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="text-slate-700 whitespace-nowrap">{m.phone || "N/A"}</p>
                                                    <p className="text-xs text-slate-500 break-all">{m.email || "N/A"}</p>
                                                </td>
                                                <td className="px-4 py-3"><PackageCell m={m} /></td>
                                                <td className="px-4 py-3"><MonthChips list={m.monthList} /></td>
                                                <td className="px-4 py-3"><MethodCell m={m} onNote={setNoteModal} /></td>
                                                <td className="px-4 py-3 text-center"><StatusBadge m={m} /></td>
                                                <td className="px-4 py-3 text-center">
                                                    <div className="relative inline-block action-dropdown-container">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                const rect = e.currentTarget.getBoundingClientRect();
                                                                setPos({ top: rect.top - 8, left: rect.right });
                                                                setOpenId(openId === m._id ? null : m._id);
                                                            }}
                                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-semibold cursor-pointer transition"
                                                        >
                                                            Select
                                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
                                                                className={`w-3.5 h-3.5 transition-transform duration-200 ${openId === m._id ? "rotate-180" : ""}`}>
                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                                            </svg>
                                                        </button>

                                                        {openId === m._id && (
                                                            <div
                                                                style={{ top: pos.top, left: pos.left, transform: "translate(-100%, -100%)" }}
                                                                className="fixed w-40 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-[9999] text-left"
                                                            >
                                                                {m.status !== "Approved" && m.status !== "Rejected" && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleApprove(m._id)}
                                                                        className="w-full px-4 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer"
                                                                    >
                                                                        <FaCheckCircle size={12} /> Approve
                                                                    </button>
                                                                )}
                                                                {m.status !== "Approved" && m.status !== "Rejected" && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleReject(m._id)}
                                                                        className="w-full px-4 py-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer"
                                                                    >
                                                                        <FaTimes size={12} /> Reject
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(m._id)}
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
            </div>

            {/* Notification modal */}
            {notifOpen && (
                <div className={`fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4 transition-opacity duration-300 ${notifShow ? "opacity-100" : "opacity-0"}`}>
                    <div className="absolute inset-0 bg-slate-900/40" onClick={closeNotif} />
                    <div className={`relative w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden transition-all duration-300 ease-out ${notifShow ? "translate-y-0 sm:scale-100" : "translate-y-8 sm:scale-95"}`}>
                        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-brand-600 text-white">
                            <div>
                                <h3 className="text-base font-bold flex items-center gap-2"><FaBell size={14} /> Notifications</h3>
                                <p className="text-xs text-white/80 mt-0.5">{list.length} subscription requests</p>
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

                        <div className="max-h-[75vh] overflow-y-auto p-3 space-y-2">
                            {list.length === 0 ? (
                                <div className="py-14 text-center text-sm text-slate-400">No notifications</div>
                            ) : (
                                notifItems.map((m) => {
                                    const isNew = new Date(m.createdAt).getTime() > notifSince;
                                    return (
                                        <div key={m._id} className={`rounded-2xl border p-3 ${isNew ? "bg-amber-50 border-amber-300 border-l-4 border-l-amber-500 ring-1 ring-amber-200" : "bg-white border-slate-200"}`}>
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="font-bold text-sm text-slate-800 truncate flex items-center gap-1.5">
                                                        {m.name}
                                                        {isNew && <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold uppercase">New</span>}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                                        {m.planName} · {fmtMoney(m.amount)} · {m.method}
                                                    </p>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <p className="text-[11px] font-semibold text-slate-700">{fmtDate(m.createdAt)}</p>
                                                    <p className="text-[10px] text-slate-400">{fmtTime(m.createdAt)}</p>
                                                </div>
                                            </div>
                                            <div className="mt-2 flex items-center justify-between gap-2">
                                                <StatusBadge m={m} />
                                                <button
                                                    type="button"
                                                    onClick={() => openNotifItem(m)}
                                                    className="h-9 px-4 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer"
                                                >
                                                    Open
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                        {list.length > 0 && (
                            <div className="px-4 pb-3 border-t border-slate-100">
                                <Pager page={notifSafePage} total={notifTotalPages} onChange={(n) => n >= 1 && n <= notifTotalPages && setNotifPage(n)} />
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Note modal */}
            {noteModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setNoteModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-amber-500 text-white rounded-xl flex items-center justify-center">
                                    <FaStickyNote size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800 truncate">{noteModal.name}</h3>
                                    <p className="text-xs text-slate-500">
                                        {noteModal.planName} • {fmtDate(noteModal.createdAt)}, {fmtTime(noteModal.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setNoteModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed break-words whitespace-pre-wrap max-h-[50vh] overflow-y-auto">
                            {noteModal.note}
                        </div>
                        <button
                            type="button"
                            onClick={() => setNoteModal(null)}
                            className="w-full px-5 min-h-[44px] bg-brand-600 text-white text-sm font-semibold rounded-full cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* Approved modal */}
            {approvedModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setApprovedModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 sm:p-6 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-emerald-600 text-white rounded-xl flex items-center justify-center">
                                    <FaCheckCircle size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">Approved Details</h3>
                                    <p className="text-xs text-slate-500 truncate">
                                        {approvedModal.name} · {approvedModal.planName}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setApprovedModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4 space-y-3">
                            <div className="flex items-center gap-3">
                                <FaUserShield className="text-emerald-600 shrink-0" size={16} />
                                <div className="min-w-0">
                                    <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1">Approved By</p>
                                    <p className="text-sm font-bold text-slate-800 truncate">{approvedModal.approvedBy?.name || "N/A"}</p>
                                    <p className="text-xs text-slate-500 break-all">{approvedModal.approvedBy?.email || "N/A"}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <FaCheckCircle className="text-emerald-600 shrink-0" size={16} />
                                <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1">Approved At</p>
                                    <p className="text-sm font-bold text-slate-800">{fmtDate(approvedModal.approvedAt)}</p>
                                    <p className="text-xs text-slate-500">{fmtTime(approvedModal.approvedAt)}</p>
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setApprovedModal(null)}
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

export default ClientSubscriptionMessage;