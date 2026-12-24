import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import {
    FaArrowLeft,
    FaPhoneAlt,
    FaEnvelope,
    FaWhatsapp,
    FaHeadset,
    FaVideo,
    FaChevronLeft,
    FaChevronRight,
    FaPaperPlane,
    FaHistory,
    FaChevronDown,
    FaFilter,
    FaRedo,
    FaCheckCircle,
    FaClock,
    FaUser,
    FaCommentDots,
    FaUserShield,
    FaPaperclip,
    FaTimes,
    FaFileAlt,
    FaReply,
    FaBell,
} from "react-icons/fa";
import { useClientAuth } from "../../../../hooks/ClientAuthContext";
import useAxiosClient from "../../../../hooks/useAxiosClient";
import useCan from "../../../../hooks/useCan";
// ClientSupport এ যে ProductUi আছে, তার সঠিক path এখানে বসাবেন
import { ComboBox, DateInput, labelCls, inputCls as filterInputCls } from "../Product/ProductUi";

// ===== আসল তথ্য এখানে বসাবেন =====
const SUPPORT_PHONE = "+8801612002913";
const SUPPORT_EMAIL = "support@bashaybazar.com";
const SUPPORT_WHATSAPP = "8801570226241"; // + ছাড়া, country code সহ
const WHATSAPP_TEXT = "Hello, I need support.";

const PAGE_SIZE = 5;

const fmtDate = (d) => {
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return "-";
    return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const fmtTime = (d) => {
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return "";
    const time = dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
    const day = dt.toLocaleDateString("en-US", { weekday: "long" });
    return `${time}, ${day}`;
};

const isSolvedStatus = (s) => ["solved", "resolved", "closed"].includes(String(s || "").toLowerCase());

const ContactCard = ({ href, icon, label, value, hint, iconBg, external }) => (
    <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="group bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3 transition hover:border-brand-300 hover:shadow-md active:scale-[0.98]"
    >
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconBg}`}>
            {icon}
        </div>
        <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none mb-1">
                {label}
            </p>
            <p className="text-sm font-semibold text-slate-800 truncate">{value}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{hint}</p>
        </div>
    </a>
);

const SectionTitle = ({ icon, children }) => (
    <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span className="w-1.5 h-5 bg-brand-600 rounded-full inline-block"></span>
        {icon}
        {children}
    </h2>
);

const inputCls =
    "w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition";

const MAX_FILES = 3;
const MAX_DATA_CHARS = 1500000;

const readAsDataURL = (file) =>
    new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
    });

const compressImage = (file) =>
    new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
            const c = document.createElement("canvas");
            c.width = Math.round(img.width * scale);
            c.height = Math.round(img.height * scale);
            const ctx = c.getContext("2d");
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0, c.width, c.height);
            URL.revokeObjectURL(url);
            resolve(c.toDataURL("image/jpeg", 0.72));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("bad image"));
        };
        img.src = url;
    });

const fmtSize = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(Math.round(n / 1024), 1)} KB`);

const emptyFilters = { from: "", to: "", name: "", phone: "", email: "", status: "", role: "" };

const STATUS_OPTIONS = [
    { value: "", label: "All" },
    { value: "Request", label: "Request" },
    { value: "Solved", label: "Solved" },
];

const matchOpts = (list, q) => {
    const s = String(q || "").toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || "").toLowerCase().includes(s))
        .slice(0, 100);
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
                className={`${filterInputCls} flex items-center justify-between text-left cursor-pointer`}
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

const HistoryAttachments = ({ m, axiosClient }) => {
    const [data, setData] = useState({});
    const [preview, setPreview] = useState(null);
    const list = m.attachments || [];

    useEffect(() => {
        let off = false;
        list.forEach((a, i) => {
            axiosClient
                .get(`/support/my/${m._id}/attachment/${i}`)
                .then((r) => {
                    if (!off) setData((p) => ({ ...p, [i]: r.data }));
                })
                .catch(() => { });
        });
        return () => {
            off = true;
        };
        // eslint-disable-next-line
    }, [m._id]);

    if (!list.length) return null;

    return (
        <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5">
                <FaPaperclip size={10} /> Attachments ({list.length})
            </p>
            <div className="grid grid-cols-3 gap-2">
                {list.map((a, i) => {
                    const d = data[i];
                    const isImg = String(a.type).startsWith("image/");
                    if (isImg) {
                        return (
                            <button
                                key={i}
                                type="button"
                                onClick={() => d && setPreview(d)}
                                className="aspect-square rounded-xl border border-slate-200 bg-slate-100 overflow-hidden cursor-pointer"
                            >
                                {d ? <img src={d.data} alt={a.name} className="w-full h-full object-cover" /> : <div className="w-full h-full animate-pulse bg-slate-200" />}
                            </button>
                        );
                    }
                    return (
                        <a
                            key={i}
                            href={d?.data}
                            download={a.name}
                            className="aspect-square rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-1 p-2 text-center text-slate-600 hover:bg-brand-50"
                        >
                            <FaFileAlt size={20} />
                            <span className="text-[10px] font-semibold break-all line-clamp-2">{a.name}</span>
                            <span className="text-[10px] text-slate-400">{fmtSize(a.size || 0)}</span>
                        </a>
                    );
                })}
            </div>
            {preview && (
                <div
                    className="fixed inset-0 z-[10001] bg-black/75 flex flex-col items-center justify-center gap-3 p-4"
                    onClick={() => setPreview(null)}
                >
                    <img src={preview.data} alt={preview.name} className="max-w-full max-h-[80vh] rounded-xl" onClick={(e) => e.stopPropagation()} />
                    <a
                        href={preview.data}
                        download={preview.name}
                        onClick={(e) => e.stopPropagation()}
                        className="px-5 min-h-[40px] inline-flex items-center bg-white text-slate-800 text-xs font-semibold rounded-full"
                    >
                        Download
                    </a>
                </div>
            )}
        </div>
    );
};

const ReplyAttachments = ({ id, list, axiosClient }) => {
    const [data, setData] = useState({});
    const [preview, setPreview] = useState(null);

    useEffect(() => {
        let off = false;
        (list || []).forEach((a, i) => {
            axiosClient
                .get(`/support/my/${id}/reply-attachment/${i}`)
                .then((r) => {
                    if (!off) setData((p) => ({ ...p, [i]: r.data }));
                })
                .catch(() => { });
        });
        return () => {
            off = true;
        };
        // eslint-disable-next-line
    }, [id]);

    if (!list || !list.length) return null;

    return (
        <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5">
                <FaPaperclip size={10} /> Attachments ({list.length})
            </p>
            <div className="grid grid-cols-3 gap-2">
                {list.map((a, i) => {
                    const d = data[i];
                    const isImg = String(a.type).startsWith("image/");
                    if (isImg) {
                        return (
                            <button
                                key={i}
                                type="button"
                                onClick={() => d && setPreview(d)}
                                className="aspect-square rounded-xl border border-slate-200 bg-slate-100 overflow-hidden cursor-pointer"
                            >
                                {d ? <img src={d.data} alt={a.name} className="w-full h-full object-cover" /> : <div className="w-full h-full animate-pulse bg-slate-200" />}
                            </button>
                        );
                    }
                    return (
                        <a
                            key={i}
                            href={d?.data}
                            download={a.name}
                            className="aspect-square rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-1 p-2 text-center text-slate-600 hover:bg-brand-50"
                        >
                            <FaFileAlt size={20} />
                            <span className="text-[10px] font-semibold break-all line-clamp-2">{a.name}</span>
                            <span className="text-[10px] text-slate-400">{fmtSize(a.size || 0)}</span>
                        </a>
                    );
                })}
            </div>
            {preview && (
                <div
                    className="fixed inset-0 z-[10002] bg-black/75 flex flex-col items-center justify-center gap-3 p-4"
                    onClick={() => setPreview(null)}
                >
                    <img src={preview.data} alt={preview.name} className="max-w-full max-h-[80vh] rounded-xl" onClick={(e) => e.stopPropagation()} />
                    <a
                        href={preview.data}
                        download={preview.name}
                        onClick={(e) => e.stopPropagation()}
                        className="px-5 min-h-[40px] inline-flex items-center bg-white text-slate-800 text-xs font-semibold rounded-full"
                    >
                        Download
                    </a>
                </div>
            )}
        </div>
    );
};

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

const Support = () => {
    const navigate = useNavigate();
    const { clientUser } = useClientAuth();
    const axiosClient = useAxiosClient();
    const { canAdd } = useCan("support");

    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [viewMsg, setViewMsg] = useState(null);
    const [viewReply, setViewReply] = useState(null);
    const [meetLink, setMeetLink] = useState("");
    const [meetList, setMeetList] = useState([]);
    const [meetShake, setMeetShake] = useState(false);

    // ===== Reply Notification =====
    const NOTIF_PER_PAGE = 10;
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifShow, setNotifShow] = useState(false);
    const [notifPage, setNotifPage] = useState(1);
    const [highlightId, setHighlightId] = useState(null);
    const [shakeId, setShakeId] = useState(null);
    const [notifSince, setNotifSince] = useState(0);
    const [lastSeen, setLastSeen] = useState(() => {
        try {
            return Number(localStorage.getItem("supportReplySeen")) || 0;
        } catch (e) {
            return 0;
        }
    });

    useEffect(() => {
        const onSeen = () => {
            try {
                setLastSeen(Number(localStorage.getItem("supportReplySeen")) || 0);
            } catch (e) { }
        };
        window.addEventListener("notif-seen", onSeen);
        return () => window.removeEventListener("notif-seen", onSeen);
    }, []);

    const replyTs = (h) => new Date(h.isMeet ? h.createdAt : h.reply?.editedAt || h.reply?.repliedAt).getTime() || 0;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const notifList = [...history.filter((h) => h.reply), ...meetList.map((m) => ({ ...m, isMeet: true }))]
        .filter((h) => replyTs(h) >= weekAgo)
        .sort((a, b) => replyTs(b) - replyTs(a));
    void notifSince;
    const newCount = notifList.filter((h) => replyTs(h) > lastSeen).length;
    const notifTotalPages = Math.ceil(notifList.length / NOTIF_PER_PAGE) || 1;
    const notifSafePage = Math.min(notifPage, notifTotalPages);
    const notifItems = notifList.slice((notifSafePage - 1) * NOTIF_PER_PAGE, notifSafePage * NOTIF_PER_PAGE);

    const openNotif = () => {
        setNotifPage(1);
        setNotifSince(lastSeen);
        setNotifOpen(true);
        setTimeout(() => setNotifShow(true), 10);
        const now = Date.now();
        try {
            localStorage.setItem("supportReplySeen", String(now));
        } catch (e) { }
        setLastSeen(now);
        window.dispatchEvent(new Event("notif-seen"));
    };
    const closeNotif = () => {
        setNotifShow(false);
        setTimeout(() => setNotifOpen(false), 300);
    };
    const openMeetNotif = () => {
        closeNotif();
        setMeetShake(false);
        setTimeout(() => {
            const el = document.getElementById("meet-join-btn");
            if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 350);
        setTimeout(() => setMeetShake(true), 950);
        setTimeout(() => setMeetShake(false), 2800);
    };
    const openNotifItem = (h) => {
        setFilters(emptyFilters);
        const idx = history.findIndex((x) => x._id === h._id);
        if (idx >= 0) setPage(Math.floor(idx / PAGE_SIZE) + 1);
        setHighlightId(h._id);
        setShakeId(null);
        closeNotif();
        setTimeout(() => setShakeId(h._id), 450);
        setTimeout(() => setShakeId(null), 1700);
    };

    useEffect(() => {
        if (!highlightId) return;
        const t = setTimeout(() => {
            const el = document.getElementById(`support-h-${highlightId}`);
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
    const [filterOpen, setFilterOpen] = useState(false);
    const [filters, setFilters] = useState(emptyFilters);
    const [sending, setSending] = useState(false);
    const [form, setForm] = useState({ name: "", role: "", email: "", phone: "", message: "" });
    const [attachments, setAttachments] = useState([]);

    const meetActive = Boolean(meetLink && meetLink.trim());
    const canSubmit = form.message.trim().length > 0 && !sending;

    const dateKey = (v) => {
        const d = new Date(v);
        if (isNaN(d.getTime())) return "";
        const p = (n) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    };

    const roleOptions = [...new Set(history.map((h) => String(h.role || "").trim()).filter(Boolean))];
    const activeCount = Object.values(filters).filter((v) => v !== "").length;
    const setF = (patch) => {
        setFilters((p) => ({ ...p, ...patch }));
        setPage(1);
    };
    const clearFilters = () => {
        setFilters(emptyFilters);
        setPage(1);
    };

    const roleSelectOptions = [{ value: "", label: "All" }, ...roleOptions.map((r) => ({ value: r, label: r }))];

    const nameOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        history.forEach((m) => {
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
    }, [history]);

    const phoneOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        history.forEach((m) => {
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
    }, [history]);

    const emailOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        history.forEach((m) => {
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
    }, [history]);

    const filteredHistory = history.filter((h) => {
        const k = dateKey(h.createdAt);
        if (filters.from && k < filters.from) return false;
        if (filters.to && k > filters.to) return false;
        if (filters.status && (isSolvedStatus(h.status) ? "Solved" : "Request") !== filters.status) return false;
        if (filters.role && String(h.role || "").trim() !== filters.role) return false;
        const has = (v, s) => String(v || "").toLowerCase().includes(s.toLowerCase());
        if (filters.name && !has(h.name, filters.name)) return false;
        if (filters.phone && !has(h.phone, filters.phone)) return false;
        if (filters.email && !has(h.email, filters.email)) return false;
        return true;
    });

    const solvedCount = history.filter((h) => isSolvedStatus(h.status)).length;
    const requestCount = history.length - solvedCount;

    const totalPages = Math.max(Math.ceil(filteredHistory.length / PAGE_SIZE), 1);
    const pagedHistory = filteredHistory.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const fetchHistory = async (silent) => {
        try {
            if (silent !== true) setHistoryLoading(true);
            const res = await axiosClient.get("/support/my");
            const raw = res.data?.data || res.data?.supports || res.data || [];
            const list = Array.isArray(raw) ? raw : [];
            const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
            const filtered = list
                .filter((i) => new Date(i.createdAt).getTime() >= since)
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setHistory(filtered);
            if (silent !== true) setPage(1);
        } catch (err) {
            if (silent !== true) setHistory([]);
        } finally {
            setHistoryLoading(false);
        }
    };

    const fetchMeet = async () => {
        try {
            const res = await axiosClient.get("/meet/my");
            setMeetLink(res.data?.active ? res.data.link || "" : "");
            setMeetList(Array.isArray(res.data?.history) ? res.data.history : []);
        } catch (e) {
            setMeetLink("");
        }
    };

    useEffect(() => {
        fetchHistory();
        fetchMeet();
        const onFocus = () => {
            fetchHistory(true);
            fetchMeet();
        };
        window.addEventListener("focus", onFocus);
        const iv = setInterval(() => {
            fetchHistory(true);
            fetchMeet();
        }, 20000);
        return () => {
            window.removeEventListener("focus", onFocus);
            clearInterval(iv);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleFiles = async (e) => {
        const picked = Array.from(e.target.files || []);
        e.target.value = "";
        if (!picked.length) return;
        if (attachments.length + picked.length > MAX_FILES) {
            toast.error(`সর্বোচ্চ ${MAX_FILES}টি file দেওয়া যাবে!`);
            return;
        }
        const out = [];
        for (const f of picked) {
            try {
                const isImg = f.type.startsWith("image/");
                if (!isImg && f.size > 1000000) {
                    toast.error(`${f.name} অনেক বড় (সর্বোচ্চ 1MB)`);
                    continue;
                }
                const data = isImg ? await compressImage(f) : await readAsDataURL(f);
                if (data.length > MAX_DATA_CHARS) {
                    toast.error(`${f.name} অনেক বড়!`);
                    continue;
                }
                out.push({
                    name: isImg ? f.name.replace(/\.[^.]+$/, "") + ".jpg" : f.name,
                    type: isImg ? "image/jpeg" : f.type || "application/octet-stream",
                    data,
                });
            } catch (err) {
                toast.error(`${f.name} পড়া যায়নি!`);
            }
        }
        if (out.length) setAttachments((prev) => [...prev, ...out]);
    };

    // login করা user এর তথ্য দিয়ে auto fill
    useEffect(() => {
        if (!clientUser) return;
        setForm((prev) => ({
            ...prev,
            name: clientUser.name || "",
            email: clientUser.email || "",
            phone: clientUser.phone || clientUser.contactNumber || "",
            role: clientUser.isStaff ? clientUser.role || "Staff" : "Super Admin",
        }));
    }, [clientUser]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (sending || !canSubmit) return;
        if (!canAdd) {
            toast.error("আপনার Add করার অনুমতি নেই!");
            return;
        }
        if (!form.message.trim()) {
            toast.error("Please write your message!");
            return;
        }
        setSending(true);
        try {
            await axiosClient.post("/support", {
                name: form.name,
                email: form.email,
                phone: form.phone,
                message: form.message.trim(),
                attachments,
            });
            toast.success("Message sent successfully");
            setForm((prev) => ({ ...prev, message: "" }));
            setAttachments([]);
            fetchHistory();
        } catch (error) {
            toast.error(error.response?.data?.message || "Something went wrong, please try again.");
        } finally {
            setSending(false);
        }
    };

    // Navbar এর notification থেকে আসলে সেই item খুলবে
    const location = useLocation();
    const navRetryRef = useRef(null);
    useEffect(() => {
        const target = location.state?.notif;
        if (!target || historyLoading) return;
        const done = () => navigate(location.pathname, { replace: true, state: null });
        const item = target.type === "reply" ? history.find((x) => x._id === target.id) : null;
        if (item) {
            openNotifItem(item);
            done();
        } else if (target.type === "meet" && (meetActive || meetList.length > 0)) {
            openMeetNotif();
            done();
        } else if (navRetryRef.current !== location.key) {
            navRetryRef.current = location.key;
            fetchHistory(true);
            fetchMeet();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.state, historyLoading, history, meetActive, meetList]);


    const handleMeet = () => {
        if (!meetActive) return;
        window.open(meetLink, "_blank", "noopener,noreferrer");
    };

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-5xl mx-auto flex flex-col gap-4 sm:gap-5">
                {/* Back */}
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="self-start inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-white text-brand-700 text-xs font-bold border border-slate-200 hover:bg-brand-50 transition cursor-pointer"
                >
                    <FaArrowLeft size={11} /> Back
                </button>

                {/* Hero */}
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 to-brand-800 px-5 py-7 sm:px-8 sm:py-9">
                    <div className="absolute -top-14 -right-14 w-52 h-52 bg-white/10 rounded-full"></div>
                    <div className="absolute -bottom-20 -left-12 w-56 h-56 bg-white/10 rounded-full"></div>
                    <div className="relative flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-center sm:text-left">
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-white/20 border border-white/30 flex items-center justify-center text-white shrink-0">
                            <FaHeadset size={36} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h1 className="text-xl sm:text-3xl font-extrabold text-white leading-tight">
                                আমরা আপনাকে কীভাবে সাহায্য করতে পারি?
                            </h1>
                            <p className="text-brand-100 text-sm mt-1">
                                যেকোনো সময় আমাদের কল করুন, ইমেইল করুন বা মেসেজ দিন। আমরা সবসময় আপনার পাশে আছি।
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={openNotif}
                            aria-label="Notifications"
                            title="Notifications"
                            className="absolute top-0 right-0 sm:static sm:self-start w-11 h-11 shrink-0 inline-flex items-center justify-center rounded-full bg-white/20 border border-white/30 text-white hover:bg-white/30 cursor-pointer transition"
                        >
                            <FaBell size={17} />
                            {newCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                                    {newCount > 9 ? "9+" : newCount}
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                {/* Contact */}
                <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
                    <SectionTitle>Contact Us</SectionTitle>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <ContactCard
                            href={`tel:${SUPPORT_PHONE}`}
                            icon={<FaPhoneAlt size={18} />}
                            iconBg="bg-emerald-50 text-emerald-600"
                            label="Phone"
                            value={SUPPORT_PHONE}
                            hint="Tap to call"
                        />
                        <ContactCard
                            href={`mailto:${SUPPORT_EMAIL}`}
                            icon={<FaEnvelope size={18} />}
                            iconBg="bg-sky-50 text-sky-600"
                            label="Email"
                            value={SUPPORT_EMAIL}
                            hint="Tap to send email"
                        />
                        <ContactCard
                            href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(WHATSAPP_TEXT)}`}
                            icon={<FaWhatsapp size={22} />}
                            iconBg="bg-green-50 text-green-600"
                            label="WhatsApp"
                            value={`+${SUPPORT_WHATSAPP}`}
                            hint="Tap to chat"
                            external
                        />
                    </div>
                </div>

                {/* Meet */}
                <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
                    <SectionTitle>Live Meeting</SectionTitle>
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div
                                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${meetActive ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-400"
                                    }`}
                            >
                                <FaVideo size={18} />
                            </div>
                            <div>
                                <p className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                                    Online Meet
                                    <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${meetActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                                            }`}
                                    >
                                        <span
                                            className={`w-1.5 h-1.5 rounded-full ${meetActive ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                                                }`}
                                        />
                                        {meetActive ? "Live" : "Inactive"}
                                    </span>
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {meetActive
                                        ? "Meeting is ready. Click the button to join."
                                        : "এই মুহূর্তে কোনো মিটিং নেই। অনুগ্রহ করে পরে আবার দেখুন।"}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleMeet}
                            id="meet-join-btn"
                            style={meetShake ? { animation: "joinWiggle 1s ease-in-out 2" } : undefined}
                            disabled={!meetActive}
                            className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-6 rounded-xl text-sm font-semibold transition ${meetActive
                                ? "bg-brand-600 hover:bg-brand-700 text-white cursor-pointer active:scale-95"
                                : "bg-slate-200 text-slate-400 cursor-not-allowed"
                                }`}
                        >
                            <FaVideo size={13} /> Join Meet
                        </button>
                    </div>
                </div>

                {/* FAQ + Form */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                    {/* History */}
                    <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5 flex flex-col order-2 lg:order-1">
                        <SectionTitle icon={<FaHistory className="text-brand-600" size={14} />}>
                            Message History (Last 30 Days)
                        </SectionTitle>

                        {/* Filter */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-3 mb-3">
                            <div className="flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => setFilterOpen((v) => !v)}
                                    aria-expanded={filterOpen}
                                    className="h-9 inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                                >
                                    <FaFilter className="text-brand-600" size={12} />
                                    Filter
                                    {activeCount > 0 && (
                                        <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[11px] font-bold">{activeCount}</span>
                                    )}
                                    <span className="text-xs font-medium text-brand-600">{filterOpen ? "Hide" : "Show"}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="h-9 px-3 inline-flex items-center gap-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-600 font-medium hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                >
                                    <FaRedo size={10} /> Clear all
                                </button>
                            </div>

                            <div className={`${filterOpen ? "grid" : "hidden"} grid-cols-1 sm:grid-cols-2 gap-x-2.5 gap-y-3 sm:gap-3 mt-4 pt-4 border-t border-slate-100`}>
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
                                    <span className={labelCls}>Role</span>
                                    <SelectBox value={filters.role} options={roleSelectOptions} onChange={(v) => setF({ role: v })} placeholder="All" />
                                </div>
                                <div>
                                    <span className={labelCls}>Status</span>
                                    <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setF({ status: v })} placeholder="All" />
                                </div>
                            </div>
                        </div>

                        {/* Counts */}
                        <div className="flex flex-wrap items-center gap-2 mb-3">
                            <h3 className="text-sm font-bold text-slate-800">Support Messages</h3>
                            <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-brand-50 text-brand-700 border-brand-200 text-xs font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                                Total
                                <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{history.length}</span>
                            </span>
                            <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-rose-50 text-rose-600 border-rose-200 text-xs font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                Request
                                <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{requestCount}</span>
                            </span>
                            <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Solved
                                <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{solvedCount}</span>
                            </span>
                        </div>

                        <div className="flex-1 max-h-[420px] lg:max-h-[520px] overflow-y-auto pr-1 space-y-2.5">
                            {historyLoading ? (
                                <div className="py-10 text-center text-sm text-slate-400">Loading...</div>
                            ) : pagedHistory.length === 0 ? (
                                <div className="py-10 text-center text-sm text-slate-400">
                                    {history.length === 0 ? "No messages in the last 30 days." : "No messages match the filters!"}
                                </div>
                            ) : (
                                pagedHistory.map((h, i) => {
                                    const solved = isSolvedStatus(h.status);
                                    return (
                                        <div
                                            key={h._id || h.id || i}
                                            id={`support-h-${h._id}`}
                                            data-hl={highlightId === h._id ? "1" : undefined}
                                            className={`rounded-2xl border p-3.5 transition-colors ${highlightId === h._id ? "bg-amber-50 border-amber-400 ring-2 ring-amber-300" : "bg-white border-slate-200"} ${shakeId === h._id ? "reply-shake" : ""}`}
                                        >
                                            <div className="flex items-stretch justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="text-[13px] font-bold text-slate-800">{fmtDate(h.createdAt)}</p>
                                                    <p className="text-[11px] text-slate-400">{fmtTime(h.createdAt)}</p>
                                                    <div className="mt-2 min-w-0">
                                                        <p className="text-sm font-bold text-brand-700 truncate">{h.name || "N/A"}</p>
                                                        <span className="inline-block mt-0.5 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">
                                                            {h.role || "N/A"}
                                                        </span>
                                                    </div>
                                                    <div className="mt-2 text-[11px] text-slate-600 space-y-0.5">
                                                        <p className="flex items-center gap-1.5 truncate">
                                                            <FaPhoneAlt size={9} className="text-slate-400" /> {h.phone || "N/A"}
                                                        </p>
                                                        <p className="flex items-center gap-1.5 break-all">
                                                            <FaEnvelope size={9} className="text-slate-400" /> {h.email || "N/A"}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex flex-col items-end justify-between shrink-0 gap-3">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${solved
                                                            ? "bg-emerald-100 text-emerald-700"
                                                            : "bg-amber-100 text-amber-700"
                                                            }`}
                                                    >
                                                        {solved ? <FaCheckCircle size={9} /> : <FaClock size={9} />}
                                                        {solved ? "Solved" : "Request"}
                                                    </span>
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            disabled={!h.reply}
                                                            onClick={() => h.reply && setViewReply(h)}
                                                            title={h.reply ? "View reply" : "No reply yet"}
                                                            aria-label="View reply"
                                                            className={`relative w-9 h-9 inline-flex items-center justify-center rounded-full transition ${h.reply
                                                                ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                                                : "bg-slate-100 text-slate-300 cursor-not-allowed"
                                                                }`}
                                                        >
                                                            <FaReply size={13} />
                                                            {h.reply?.attachments?.length > 0 && (
                                                                <FaPaperclip size={9} className="absolute -top-0.5 -right-0.5 text-amber-500" />
                                                            )}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setViewMsg(h)}
                                                            title="View message"
                                                            aria-label="View message"
                                                            className="relative w-9 h-9 inline-flex items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer transition"
                                                        >
                                                            <FaCommentDots size={14} />
                                                            {h.attachments?.length > 0 && (
                                                                <FaPaperclip size={9} className="absolute -top-0.5 -right-0.5 text-amber-500" />
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {filteredHistory.length > PAGE_SIZE && (
                            <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setPage((p) => Math.max(p - 1, 1))}
                                    disabled={page === 1}
                                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-brand-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition"
                                >
                                    <FaChevronLeft size={10} /> Prev
                                </button>
                                <span className="text-xs font-semibold text-slate-500">
                                    Page {page} of {totalPages}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                                    disabled={page === totalPages}
                                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-brand-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition"
                                >
                                    Next <FaChevronRight size={10} />
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Form */}
                    <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5 order-1 lg:order-2">
                        <SectionTitle icon={<FaCommentDots className="text-brand-600" size={14} />}>
                            Send a Message
                        </SectionTitle>
                        <form onSubmit={handleSubmit} autoComplete="off" className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label htmlFor="sp-name" className="block text-xs font-medium text-slate-600 mb-1">
                                        Name
                                    </label>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                                            <FaUser size={13} />
                                        </span>
                                        <input
                                            id="sp-name"
                                            type="text"
                                            value={form.name}
                                            readOnly
                                            placeholder="Your name"
                                            className={`${inputCls} pl-10 bg-slate-50 cursor-default`}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="sp-role" className="block text-xs font-medium text-slate-600 mb-1">
                                        Role
                                    </label>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                                            <FaUserShield size={13} />
                                        </span>
                                        <input
                                            id="sp-role"
                                            type="text"
                                            value={form.role}
                                            readOnly
                                            placeholder="Your role"
                                            className={`${inputCls} pl-10 bg-slate-50 cursor-default`}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label htmlFor="sp-email" className="block text-xs font-medium text-slate-600 mb-1">
                                        Email
                                    </label>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                                            <FaEnvelope size={13} />
                                        </span>
                                        <input
                                            id="sp-email"
                                            type="email"
                                            value={form.email}
                                            readOnly
                                            placeholder="Your email"
                                            className={`${inputCls} pl-10 bg-slate-50 cursor-default`}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="sp-phone" className="block text-xs font-medium text-slate-600 mb-1">
                                        Phone
                                    </label>
                                    <div className="relative">
                                        <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                                            <FaPhoneAlt size={12} />
                                        </span>
                                        <input
                                            id="sp-phone"
                                            type="tel"
                                            value={form.phone}
                                            readOnly
                                            placeholder="Your phone"
                                            className={`${inputCls} pl-10 bg-slate-50 cursor-default`}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="sp-message" className="block text-xs font-medium text-slate-600 mb-1">
                                    Message <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    id="sp-message"
                                    rows={8}
                                    value={form.message}
                                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                                    maxLength={1000}
                                    required
                                    placeholder="Write your problem or question here..."
                                    className={`${inputCls} resize-none min-h-[140px] lg:min-h-[160px]`}
                                />
                                <p className="text-[11px] text-slate-400 text-right mt-1">{form.message.length}/1000</p>
                            </div>

                            <div>
                                <span className="block text-xs font-medium text-slate-600 mb-1">Attachment (optional)</span>
                                <label
                                    htmlFor="sp-file"
                                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-600 text-xs font-semibold hover:bg-brand-50 hover:border-brand-300 cursor-pointer transition"
                                >
                                    <FaPaperclip size={12} /> Add photo or file
                                </label>
                                <input id="sp-file" type="file" multiple onChange={handleFiles} className="hidden" />
                                <p className="text-[11px] text-slate-400 mt-1">Max {MAX_FILES} files, 1MB each</p>
                                {attachments.length > 0 && (
                                    <div className="mt-2 space-y-2">
                                        {attachments.map((a, i) => (
                                            <div key={i} className="flex items-center gap-3 p-2 rounded-xl border border-slate-200 bg-white">
                                                {a.type.startsWith("image/") ? (
                                                    <img src={a.data} alt={a.name} className="w-12 h-12 rounded-lg object-cover shrink-0" />
                                                ) : (
                                                    <div className="w-12 h-12 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                                                        <FaFileAlt size={18} />
                                                    </div>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-semibold text-slate-700 truncate">{a.name}</p>
                                                    <p className="text-[11px] text-slate-400">{fmtSize(a.data.length * 0.75)}</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    aria-label="Remove"
                                                    onClick={() => setAttachments((prev) => prev.filter((_, x) => x !== i))}
                                                    className="w-8 h-8 shrink-0 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                                                >
                                                    <FaTimes size={11} />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={!canSubmit}
                                className={`w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-semibold transition ${canSubmit
                                    ? "bg-brand-600 hover:bg-brand-700 text-white active:scale-[0.98] cursor-pointer"
                                    : "bg-slate-200 text-slate-400 cursor-not-allowed"
                                    }`}
                            >
                                <FaPaperPlane size={12} />
                                {sending ? "Sending..." : "Submit"}
                            </button>
                        </form>
                    </div>
                </div>
            </div>

            <style>{`@keyframes replyShake{0%,100%{transform:translateX(0)}15%{transform:translateX(-7px)}30%{transform:translateX(7px)}45%{transform:translateX(-7px)}60%{transform:translateX(7px)}75%{transform:translateX(-3px)}90%{transform:translateX(3px)}}.reply-shake{animation:replyShake .55s ease-in-out 2}@keyframes joinWiggle{0%,100%{transform:scale(1) rotate(0);box-shadow:0 0 0 0 rgba(99,102,241,0)}20%{transform:scale(1.1) rotate(-3deg);box-shadow:0 0 0 8px rgba(99,102,241,.3)}40%{transform:scale(1.1) rotate(3deg);box-shadow:0 0 0 10px rgba(99,102,241,.2)}60%{transform:scale(1.1) rotate(-3deg);box-shadow:0 0 0 8px rgba(99,102,241,.3)}80%{transform:scale(1.05) rotate(2deg);box-shadow:0 0 0 4px rgba(99,102,241,.15)}}`}</style>

            {/* Notification modal */}
            {notifOpen && (
                <div className={`fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4 transition-opacity duration-300 ${notifShow ? "opacity-100" : "opacity-0"}`}>
                    <div className="absolute inset-0 bg-slate-900/40" onClick={closeNotif} />
                    <div className={`relative w-full sm:max-w-3xl max-h-[92dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden transition-all duration-300 ease-out ${notifShow ? "translate-y-0 sm:scale-100" : "translate-y-8 sm:scale-95"}`}>
                        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-brand-600 text-white">
                            <div>
                                <h3 className="text-base font-bold flex items-center gap-2"><FaBell size={14} /> Notifications</h3>
                                <p className="text-xs text-white/80 mt-0.5">{notifList.length} notifications</p>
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

                        <div key={notifSafePage} className="flex-1 min-h-0 max-h-[70vh] overflow-y-auto overscroll-contain">
                            {notifList.length === 0 ? (
                                <div className="py-14 text-center text-sm text-slate-400">No notifications</div>
                            ) : (
                                <>
                                    {/* Mobile */}
                                    <div className="md:hidden p-3 space-y-2">
                                        {notifItems.map((h) => h.isMeet ? (
                                            <div key={h._id} className={`rounded-2xl border p-3 ${replyTs(h) > notifSince ? "bg-amber-50 border-amber-300 border-l-4 border-l-amber-500 ring-1 ring-amber-200" : "bg-white border-slate-200"}`}>
                                                <p className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                                                    {fmtDate(h.createdAt)}
                                                    {replyTs(h) > notifSince && (
                                                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold uppercase">New</span>
                                                    )}
                                                </p>
                                                <p className="text-[10px] text-slate-400">{fmtTime(h.createdAt)}</p>
                                                <div className="mt-2 flex items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold">
                                                        <FaVideo size={9} /> Meet
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={openMeetNotif}
                                                        className="h-10 px-4 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer"
                                                    >
                                                        Open
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div key={h._id} className={`rounded-2xl border p-3 ${replyTs(h) > notifSince ? "bg-amber-50 border-amber-300 border-l-4 border-l-amber-500 ring-1 ring-amber-200" : "bg-white border-slate-200"}`}>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-sm text-slate-800 truncate flex items-center gap-1.5">
                                                            {h.name || "N/A"}
                                                            {replyTs(h) > notifSince && (
                                                                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold uppercase">New</span>
                                                            )}
                                                        </p>
                                                        <span className="inline-block mt-0.5 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">{h.role || "N/A"}</span>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <p className="text-[11px] font-semibold text-slate-700">{fmtDate(h.reply.editedAt || h.reply.repliedAt)}</p>
                                                        <p className="text-[10px] text-slate-400">{fmtTime(h.reply.editedAt || h.reply.repliedAt)}</p>
                                                    </div>
                                                </div>
                                                <div className="mt-2 text-[11px] text-slate-600 space-y-0.5">
                                                    <p className="truncate">📞 {h.phone || "N/A"}</p>
                                                    <p className="break-all">✉️ {h.email || "N/A"}</p>
                                                </div>
                                                <div className="mt-2 flex items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                                                        <FaReply size={9} /> Reply
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => openNotifItem(h)}
                                                        className="h-10 px-4 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer"
                                                    >
                                                        Open
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Desktop */}
                                    <table className="hidden md:table w-full text-left border-collapse">
                                        <thead className="sticky top-0">
                                            <tr className="bg-slate-50 text-slate-600 text-xs font-semibold">
                                                <th className="py-2.5 px-3">Date</th>
                                                <th className="py-2.5 px-3">Name / Role</th>
                                                <th className="py-2.5 px-3">Phone / Email</th>
                                                <th className="py-2.5 px-3 text-center">Status</th>
                                                <th className="py-2.5 px-3 text-center">Open</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                                            {notifItems.map((h) => h.isMeet ? (
                                                <tr key={h._id} className={`transition-colors ${replyTs(h) > notifSince ? "bg-amber-100/70 hover:bg-amber-100 shadow-[inset_4px_0_0_0_#f59e0b]" : "hover:bg-slate-50/70"}`}>
                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                        <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                                                            {fmtDate(h.createdAt)}
                                                            {replyTs(h) > notifSince && (
                                                                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold uppercase">New</span>
                                                            )}
                                                        </p>
                                                        <p className="text-xs text-slate-400">{fmtTime(h.createdAt)}</p>
                                                    </td>
                                                    <td className="py-2.5 px-3"></td>
                                                    <td className="py-2.5 px-3"></td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold">
                                                            <FaVideo size={9} /> Meet
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={openMeetNotif}
                                                            className="h-9 px-4 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer"
                                                        >
                                                            Open
                                                        </button>
                                                    </td>
                                                </tr>
                                            ) : (
                                                <tr key={h._id} className={`transition-colors ${replyTs(h) > notifSince ? "bg-amber-100/70 hover:bg-amber-100 shadow-[inset_4px_0_0_0_#f59e0b]" : "hover:bg-slate-50/70"}`}>
                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                        <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                                                            {fmtDate(h.reply.editedAt || h.reply.repliedAt)}
                                                            {replyTs(h) > notifSince && (
                                                                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold uppercase">New</span>
                                                            )}
                                                        </p>
                                                        <p className="text-xs text-slate-400">{fmtTime(h.reply.editedAt || h.reply.repliedAt)}</p>
                                                    </td>
                                                    <td className="py-2.5 px-3">
                                                        <p className="font-bold text-slate-800">{h.name || "N/A"}</p>
                                                        <span className="inline-block mt-1 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">{h.role || "N/A"}</span>
                                                    </td>
                                                    <td className="py-2.5 px-3">
                                                        <p className="whitespace-nowrap">{h.phone || "N/A"}</p>
                                                        <p className="text-xs text-slate-500 break-all">{h.email || "N/A"}</p>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                                                            <FaReply size={9} /> Reply
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => openNotifItem(h)}
                                                            className="h-9 px-4 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold hover:bg-brand-100 cursor-pointer"
                                                        >
                                                            Open
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </>
                            )}
                        </div>

                        {notifList.length > 0 && (
                            <NotifPager page={notifSafePage} total={notifTotalPages} onChange={setNotifPage} />
                        )}
                    </div>
                </div>
            )}

            {/* Reply modal */}
            {viewReply && viewReply.reply && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setViewReply(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-emerald-600 text-white rounded-xl flex items-center justify-center">
                                    <FaReply size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">Support Reply</h3>
                                    <p className="text-xs text-slate-500">
                                        {fmtDate(viewReply.reply.repliedAt)}, {fmtTime(viewReply.reply.repliedAt)}
                                        {viewReply.reply.editedAt ? " • Edited" : ""}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setViewReply(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4 text-sm text-slate-700 leading-relaxed break-words whitespace-pre-wrap max-h-[50vh] overflow-y-auto">
                            {viewReply.reply.message}
                        </div>
                        <ReplyAttachments id={viewReply._id} list={viewReply.reply.attachments} axiosClient={axiosClient} />
                        <button
                            type="button"
                            onClick={() => setViewReply(null)}
                            className="w-full px-5 min-h-[44px] bg-brand-600 text-white text-sm font-semibold rounded-full cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* Message modal */}
            {viewMsg && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setViewMsg(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaCommentDots size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">Your Message</h3>
                                    <p className="text-xs text-slate-500">
                                        {fmtDate(viewMsg.createdAt)}, {fmtTime(viewMsg.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setViewMsg(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed break-words whitespace-pre-wrap max-h-[50vh] overflow-y-auto">
                            {viewMsg.message}
                        </div>
                        <HistoryAttachments m={viewMsg} axiosClient={axiosClient} />
                        <button
                            type="button"
                            onClick={() => setViewMsg(null)}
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

export default Support;