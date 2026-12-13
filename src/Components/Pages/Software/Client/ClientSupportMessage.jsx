import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import { FaCommentDots, FaTrash, FaTimes, FaPhoneAlt, FaEnvelope, FaFilter, FaRedo, FaCheckCircle, FaUserShield, FaChevronDown, FaBell, FaPaperclip, FaFileAlt, FaReply, FaEdit, FaPaperPlane } from "react-icons/fa";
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

// YYYY-MM-DD (device local date) for date range filter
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

const emptyFilters = { from: "", to: "", name: "", phone: "", email: "", status: "" };

const STATUS_OPTIONS = [
    { value: "", label: "All" },
    { value: "Request", label: "Request" },
    { value: "Solved", label: "Solved" },
];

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

const fmtSize = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(Math.round((n || 0) / 1024), 1)} KB`);

const Attachments = ({ m, axiosSecure }) => {
    const [data, setData] = useState({});
    const [preview, setPreview] = useState(null);
    const list = m.attachments || [];

    useEffect(() => {
        let off = false;
        list.forEach((a, i) => {
            axiosSecure
                .get(`/support/${m._id}/attachment/${i}`)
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
                            <span className="text-[10px] text-slate-400">{fmtSize(a.size)}</span>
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

const REPLY_MAX_FILES = 3;
const REPLY_MAX_DATA_CHARS = 1500000;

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

const ReplyAttachments = ({ id, list, axiosSecure }) => {
    const [data, setData] = useState({});
    const [preview, setPreview] = useState(null);

    useEffect(() => {
        let off = false;
        (list || []).forEach((a, i) => {
            axiosSecure
                .get(`/support/${id}/reply-attachment/${i}`)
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
                            <span className="text-[10px] text-slate-400">{fmtSize(a.size)}</span>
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

const ClientSupportMessage = () => {
    const axiosSecure = useAxiosSecure();
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modal, setModal] = useState(null);
    const [page, setPage] = useState(1);
    const perPage = 30;
    const [filters, setFilters] = useState(emptyFilters);
    const [filterOpen, setFilterOpen] = useState(false);
    const [openId, setOpenId] = useState(null);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const [solvedModal, setSolvedModal] = useState(null);

    // ===== Reply =====
    const [replyModal, setReplyModal] = useState(null); // { m, edit }
    const [replyText, setReplyText] = useState("");
    const [replyFiles, setReplyFiles] = useState([]);
    const [replySending, setReplySending] = useState(false);
    const [replyLoading, setReplyLoading] = useState(false);
    const [viewReply, setViewReply] = useState(null);

    const openReply = (m) => {
        setOpenId(null);
        setReplyText("");
        setReplyFiles([]);
        setReplyModal({ m, edit: false });
    };

    const openEditReply = async (m) => {
        setOpenId(null);
        setReplyText(m.reply?.message || "");
        setReplyFiles([]);
        setReplyModal({ m, edit: true });
        const atts = m.reply?.attachments || [];
        if (!atts.length) return;
        setReplyLoading(true);
        try {
            const out = await Promise.all(
                atts.map((a, i) =>
                    axiosSecure.get(`/support/${m._id}/reply-attachment/${i}`).then((r) => ({
                        name: r.data.name,
                        type: r.data.type,
                        data: r.data.data,
                    }))
                )
            );
            setReplyFiles(out);
        } catch (e) {
            toast.error("Attachment load করা যায়নি!");
        } finally {
            setReplyLoading(false);
        }
    };

    const handleReplyFiles = async (e) => {
        const picked = Array.from(e.target.files || []);
        e.target.value = "";
        if (!picked.length) return;
        if (replyFiles.length + picked.length > REPLY_MAX_FILES) {
            toast.error(`সর্বোচ্চ ${REPLY_MAX_FILES}টি file দেওয়া যাবে!`);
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
                if (data.length > REPLY_MAX_DATA_CHARS) {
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
        if (out.length) setReplyFiles((prev) => [...prev, ...out]);
    };

    const submitReply = async () => {
        if (replySending || replyLoading || !replyModal) return;
        const text = replyText.trim();
        if (!text) {
            toast.error("Please write your reply!");
            return;
        }
        setReplySending(true);
        try {
            const { m, edit } = replyModal;
            const body = { message: text, attachments: replyFiles };
            const res = edit
                ? await axiosSecure.put(`/support/${m._id}/reply`, body)
                : await axiosSecure.post(`/support/${m._id}/reply`, body);
            setList((prev) => prev.map((x) => (x._id === m._id ? { ...x, reply: res.data.reply } : x)));
            setReplyModal(null);
            toast.success(edit ? "Reply updated successfully" : "Reply sent successfully", {
                position: "top-right",
                duration: 3000,
                style: { borderRadius: "14px", background: "#059669", color: "#fff", fontWeight: 600, fontSize: "13px" },
                iconTheme: { primary: "#fff", secondary: "#059669" },
            });
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to send reply", { position: "top-right" });
        } finally {
            setReplySending(false);
        }
    };

    // ===== Notification =====
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifShow, setNotifShow] = useState(false);
    const [notifPage, setNotifPage] = useState(1);
    const [notifSince, setNotifSince] = useState(0);
    const [highlightId, setHighlightId] = useState(null);
    const notifPerPage = 10;
    const [lastSeen, setLastSeen] = useState(() => {
        try {
            const v = localStorage.getItem("supportSeen");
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
            localStorage.setItem("supportSeen", String(now));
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
            const els = [document.getElementById(`support-m-${highlightId}`), document.getElementById(`support-d-${highlightId}`)];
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

    const filtered = list.filter((m) => {
        const has = (v, s) => String(v || "").toLowerCase().includes(s.toLowerCase());
        if (filters.name && !has(m.name, filters.name)) return false;
        if (filters.phone && !has(m.phone, filters.phone)) return false;
        if (filters.email && !has(m.email, filters.email)) return false;
        if (filters.status && (m.status === "Solved" ? "Solved" : "Request") !== filters.status) return false;
        const k = dateKey(m.createdAt);
        if (filters.from && k < filters.from) return false;
        if (filters.to && k > filters.to) return false;
        return true;
    });

    const fetchList = async () => {
        try {
            const res = await axiosSecure.get("/support");
            setList(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Error fetching support messages", error);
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

    // parent এর Message tab এ Request count পাঠানো
    useEffect(() => {
        if (loading) return;
        window.dispatchEvent(
            new CustomEvent("support-counts", { detail: { message: list.filter((m) => m.status !== "Solved").length } })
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
            text: "This message will be deleted!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#4a58e6",
            cancelButtonColor: "#f43f5e",
            confirmButtonText: "Yes, delete it!",
            cancelButtonText: "Cancel",
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                await axiosSecure.delete(`/support/${id}`);
                setList((prev) => prev.filter((m) => m._id !== id));
                toast.success("Deleted successfully");
            } catch (error) {
                toast.error(error.response?.data?.message || "Failed to delete");
            }
        });
    };

    const handleStatus = (id) => {
        setOpenId(null);
        Swal.fire({
            title: "Request solved?",
            text: "এই request টি কি solve হয়ে গেছে?",
            icon: "question",
            showCancelButton: true,
            reverseButtons: true,
            confirmButtonColor: "#059669",
            cancelButtonColor: "#64748b",
            confirmButtonText: "Solved",
            cancelButtonText: "No",
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                const res = await axiosSecure.patch(`/support/${id}/solve`);
                setList((prev) => prev.map((m) => (m._id === id ? { ...m, ...res.data.item } : m)));
                toast.success("Marked as solved");
            } catch (error) {
                toast.error(error.response?.data?.message || "Failed to update status");
            }
        });
    };

    const StatusBadge = ({ m }) =>
        m.status === "Solved" ? (
            <button
                type="button"
                onClick={() => setSolvedModal(m)}
                title="View details"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold border-0 cursor-pointer transition"
            >
                <span className="w-1.5 h-1.5 rounded-full bg-current" /> Solved
            </button>
        ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-current" /> Request
            </span>
        );

    const ReplyBtns = ({ m }) => (
        <div className="inline-flex items-center gap-1.5">
            <button
                type="button"
                disabled={!m.reply}
                onClick={() => m.reply && setViewReply(m)}
                title={m.reply ? "View reply" : "No reply yet"}
                aria-label="View reply"
                className={`relative w-9 h-9 inline-flex items-center justify-center rounded-full transition ${m.reply
                    ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    : "bg-slate-100 text-slate-300 cursor-not-allowed"
                    }`}
            >
                <FaReply size={13} />
                {m.reply?.attachments?.length > 0 && <FaPaperclip size={9} className="absolute -top-0.5 -right-0.5 text-amber-500" />}
            </button>
        </div>
    );

    const MsgBtn = ({ m }) => (
        <button
            type="button"
            onClick={() => setModal(m)}
            title="View message"
            aria-label="View message"
            className="relative w-9 h-9 inline-flex items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer transition"
        >
            <FaCommentDots size={14} />
            {m.attachments?.length > 0 && <FaPaperclip size={9} className="absolute -top-0.5 -right-0.5 text-amber-500" />}
        </button>
    );

    return (
        <div>
            <div className="space-y-4 sm:space-y-5">

                {/* Filters */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div>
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
                                <span className={labelCls}>Status</span>
                                <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setF({ status: v })} placeholder="All" />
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
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3">
                    <div className="flex flex-wrap items-center gap-2 mb-2 sm:mb-3 px-1">
                        <h3 className="text-base font-bold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Messages</span>
                            <span className="hidden sm:inline">Support Messages</span>
                        </h3>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-brand-50 text-brand-700 border-brand-200 text-xs font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                                Total
                                <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{list.length}</span>
                            </span>
                            <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-rose-50 text-rose-600 border-rose-200 text-xs font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                Request
                                <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{list.filter((m) => m.status !== "Solved").length}</span>
                            </span>
                            <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Solved
                                <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{list.filter((m) => m.status === "Solved").length}</span>
                            </span>
                        </div>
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
                        <div className="text-center py-14 text-sm text-slate-400">No support messages found!</div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-14 text-sm text-slate-400">No messages match the filters!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-2">
                                {rows.map((m, i) => (
                                    <div
                                        key={m._id}
                                        id={`support-m-${m._id}`}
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
                                        <div className="mt-3 flex items-center justify-end gap-2">
                                            <ReplyBtns m={m} />
                                            <MsgBtn m={m} />
                                            <RowMenu
                                                compact
                                                items={[
                                                    ...(m.status === "Solved"
                                                        ? []
                                                        : [{ label: "Status", icon: <FaCheckCircle size={12} />, tone: "emerald", onClick: () => handleStatus(m._id) }]),
                                                    ...(m.status !== "Solved" && !m.reply
                                                        ? [{ label: "Reply", icon: <FaReply size={12} />, tone: "emerald", onClick: () => openReply(m) }]
                                                        : []),
                                                    { label: "Delete", icon: <FaTrash size={12} />, tone: "rose", onClick: () => handleDelete(m._id) },
                                                ]}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop table */}
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs [&_td]:!align-middle [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                            <th className="px-4 py-3 hidden md:table-cell">#</th>
                                            <th className="px-4 py-3">Date</th>
                                            <th className="px-4 py-3">Name / Role</th>
                                            <th className="px-4 py-3">Phone / Email</th>
                                            <th className="px-4 py-3 text-center">Message</th>
                                            <th className="px-4 py-3 text-center">Reply</th>
                                            <th className="px-4 py-3 text-center">Status</th>
                                            <th className="px-4 py-3 text-center">Select</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-xs">
                                        {rows.map((m, i) => (
                                            <tr
                                                key={m._id}
                                                id={`support-d-${m._id}`}
                                                data-hl={highlightId === m._id ? "1" : undefined}
                                                className={`transition-colors ${highlightId === m._id ? "bg-amber-50 ring-2 ring-inset ring-amber-300" : "hover:bg-slate-50/70"}`}
                                            >
                                                <td className="px-4 py-3 font-semibold text-slate-400 hidden md:table-cell">{start + i + 1}</td>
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
                                                <td className="px-4 py-3 text-center"><MsgBtn m={m} /></td>
                                                <td className="px-4 py-3 text-center"><ReplyBtns m={m} /></td>
                                                <td className="px-4 py-3 text-center"><StatusBadge m={m} /></td>
                                                <td className="px-4 py-3 text-center">
                                                    <div className="relative inline-block action-dropdown-container">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                const rect = e.currentTarget.getBoundingClientRect();
                                                                const z = window.matchMedia("(min-width: 768px)").matches ? 1 : 0.88;
                                                                setPos({ top: (rect.top - 8) / z, left: rect.right / z });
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
                                                                {m.status !== "Solved" && !m.reply && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openReply(m)}
                                                                        className="w-full px-4 py-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer"
                                                                    >
                                                                        <FaReply size={12} /> Reply
                                                                    </button>
                                                                )}
                                                                {m.status !== "Solved" && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleStatus(m._id)}
                                                                        className="w-full px-4 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer"
                                                                    >
                                                                        <FaCheckCircle size={12} /> Status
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
                    <div className={`relative w-full sm:max-w-3xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden transition-all duration-300 ease-out ${notifShow ? "translate-y-0 sm:scale-100" : "translate-y-8 sm:scale-95"}`}>
                        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-brand-600 text-white">
                            <div>
                                <h3 className="text-base font-bold flex items-center gap-2"><FaBell size={14} /> Notifications</h3>
                                <p className="text-xs text-white/80 mt-0.5">{list.length} messages</p>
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

                        <div className="max-h-[75vh] overflow-y-auto">
                            {list.length === 0 ? (
                                <div className="py-14 text-center text-sm text-slate-400">No notifications</div>
                            ) : (
                                <>
                                    {/* Mobile */}
                                    <div className="md:hidden p-3 space-y-2">
                                        {notifItems.map((m) => (
                                            <div key={m._id} className={`rounded-2xl border p-3 ${new Date(m.createdAt).getTime() > notifSince ? "bg-amber-50 border-amber-300 border-l-4 border-l-amber-500 ring-1 ring-amber-200" : "bg-white border-slate-200"}`}>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-sm text-slate-800 truncate flex items-center gap-1.5">
                                                            {m.name}
                                                            {new Date(m.createdAt).getTime() > notifSince && (
                                                                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold uppercase">New</span>
                                                            )}
                                                        </p>
                                                        <span className="inline-block mt-0.5 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">{m.role || "N/A"}</span>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <p className="text-[11px] font-semibold text-slate-700">{fmtDate(m.createdAt)}</p>
                                                        <p className="text-[10px] text-slate-400">{fmtTime(m.createdAt)}</p>
                                                    </div>
                                                </div>
                                                <div className="mt-2 text-[11px] text-slate-600 space-y-0.5">
                                                    <p className="truncate">📞 {m.phone || "N/A"}</p>
                                                    <p className="break-all">✉️ {m.email || "N/A"}</p>
                                                </div>
                                                <div className="mt-2 flex items-center justify-between gap-2">
                                                    <StatusBadge m={m} />
                                                    <button
                                                        type="button"
                                                        onClick={() => openNotifItem(m)}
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
                                            {notifItems.map((m) => (
                                                <tr key={m._id} className={`transition-colors ${new Date(m.createdAt).getTime() > notifSince ? "bg-amber-100/70 hover:bg-amber-100 shadow-[inset_4px_0_0_0_#f59e0b]" : "hover:bg-slate-50/70"}`}>
                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                        <p className="font-semibold text-slate-800">{fmtDate(m.createdAt)}</p>
                                                        <p className="text-xs text-slate-400">{fmtTime(m.createdAt)}</p>
                                                    </td>
                                                    <td className="py-2.5 px-3">
                                                        <p className="font-bold text-slate-800">{m.name}</p>
                                                        <span className="inline-block mt-1 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">{m.role || "N/A"}</span>
                                                    </td>
                                                    <td className="py-2.5 px-3">
                                                        <p className="whitespace-nowrap">{m.phone || "N/A"}</p>
                                                        <p className="text-xs text-slate-500 break-all">{m.email || "N/A"}</p>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <div className="inline-flex flex-col items-center gap-1">
                                                            <StatusBadge m={m} />
                                                            {new Date(m.createdAt).getTime() > notifSince && (
                                                                <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-extrabold uppercase">New</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => openNotifItem(m)}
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
                        {list.length > 0 && (
                            <div className="px-4 pb-3 border-t border-slate-100">
                                <Pager page={notifSafePage} total={notifTotalPages} onChange={(n) => n >= 1 && n <= notifTotalPages && setNotifPage(n)} />
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Solved modal */}
            {solvedModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setSolvedModal(null)}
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
                                    <h3 className="text-lg font-bold text-slate-800">Solved Details</h3>
                                    <p className="text-xs text-slate-500 truncate">{solvedModal.name}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setSolvedModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4 space-y-3">
                            <div className="flex items-center gap-3">
                                <FaUserShield className="text-emerald-600 shrink-0" size={16} />
                                <div className="min-w-0">
                                    <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1">Solved By</p>
                                    <p className="text-sm font-bold text-slate-800 truncate">{solvedModal.solvedBy?.name || "N/A"}</p>
                                    <p className="text-xs text-slate-500 break-all">{solvedModal.solvedBy?.email || "N/A"}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <FaCheckCircle className="text-emerald-600 shrink-0" size={16} />
                                <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1">Solved At</p>
                                    <p className="text-sm font-bold text-slate-800">{fmtDate(solvedModal.solvedAt)}</p>
                                    <p className="text-xs text-slate-500">{fmtTime(solvedModal.solvedAt)}</p>
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSolvedModal(null)}
                            className="w-full px-5 min-h-[44px] bg-brand-600 text-white text-sm font-semibold rounded-full cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* Reply compose / edit modal */}
            {replyModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => !replySending && setReplyModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-emerald-600 text-white rounded-xl flex items-center justify-center">
                                    {replyModal.edit ? <FaEdit size={16} /> : <FaReply size={16} />}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">{replyModal.edit ? "Edit Reply" : "Send Reply"}</h3>
                                    <p className="text-xs text-slate-500 truncate">
                                        {replyModal.m.name} • {replyModal.m.role || "N/A"}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setReplyModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 leading-relaxed break-words whitespace-pre-wrap max-h-24 overflow-y-auto">
                            {replyModal.m.message}
                        </div>
                        <Attachments m={replyModal.m} axiosSecure={axiosSecure} />

                        <div>
                            <label htmlFor="rp-message" className="block text-xs font-medium text-slate-600 mb-1">
                                Reply <span className="text-rose-500">*</span>
                            </label>
                            <textarea
                                id="rp-message"
                                rows={6}
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                maxLength={1000}
                                placeholder="Write your reply here..."
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition resize-none min-h-[130px]"
                            />
                            <p className="text-[11px] text-slate-400 text-right mt-1">{replyText.length}/1000</p>
                        </div>

                        <div>
                            <span className="block text-xs font-medium text-slate-600 mb-1">Attachment (optional)</span>
                            <label
                                htmlFor="rp-file"
                                className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-600 text-xs font-semibold hover:bg-brand-50 hover:border-brand-300 cursor-pointer transition"
                            >
                                <FaPaperclip size={12} /> Add photo or file
                            </label>
                            <input id="rp-file" type="file" multiple onChange={handleReplyFiles} className="hidden" />
                            <p className="text-[11px] text-slate-400 mt-1">Max {REPLY_MAX_FILES} files, 1MB each</p>
                            {replyLoading && <p className="text-[11px] text-slate-400 mt-1">Loading attachments...</p>}
                            {replyFiles.length > 0 && (
                                <div className="mt-2 space-y-2">
                                    {replyFiles.map((a, i) => (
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
                                                onClick={() => setReplyFiles((prev) => prev.filter((_, x) => x !== i))}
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
                            type="button"
                            onClick={submitReply}
                            disabled={replySending || replyLoading || !replyText.trim()}
                            className={`w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-semibold transition ${replySending || replyLoading || !replyText.trim()
                                ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98] cursor-pointer"
                                }`}
                        >
                            <FaPaperPlane size={12} />
                            {replySending ? "Sending..." : replyModal.edit ? "Update Reply" : "Send Reply"}
                        </button>
                    </div>
                </div>
            )}

            {/* View reply modal */}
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
                                    <h3 className="text-lg font-bold text-slate-800">Reply</h3>
                                    <p className="text-xs text-slate-500 truncate">To: {viewReply.name}</p>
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

                        <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4 space-y-3">
                            <div className="flex items-center gap-3">
                                <FaUserShield className="text-emerald-600 shrink-0" size={16} />
                                <div className="min-w-0">
                                    <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1">Replied By</p>
                                    <p className="text-sm font-bold text-slate-800 truncate">{viewReply.reply.repliedBy?.name || "N/A"}</p>
                                    <p className="text-xs text-slate-500 break-all">{viewReply.reply.repliedBy?.email || "N/A"}</p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        {fmtDate(viewReply.reply.repliedAt)}, {fmtTime(viewReply.reply.repliedAt)}
                                    </p>
                                </div>
                            </div>
                            {viewReply.reply.editedAt && (
                                <div className="flex items-center gap-3 pt-3 border-t border-emerald-100">
                                    <FaEdit className="text-amber-600 shrink-0" size={16} />
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1">Edited By</p>
                                        <p className="text-sm font-bold text-slate-800 truncate">{viewReply.reply.editedBy?.name || "N/A"}</p>
                                        <p className="text-xs text-slate-500 break-all">{viewReply.reply.editedBy?.email || "N/A"}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {fmtDate(viewReply.reply.editedAt)}, {fmtTime(viewReply.reply.editedAt)}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed break-words whitespace-pre-wrap max-h-[40vh] overflow-y-auto">
                            {viewReply.reply.message}
                        </div>
                        <ReplyAttachments id={viewReply._id} list={viewReply.reply.attachments} axiosSecure={axiosSecure} />
                        <button
                            type="button"
                            onClick={() => {
                                const m = viewReply;
                                setViewReply(null);
                                openEditReply(m);
                            }}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 min-h-[44px] bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 text-sm font-semibold rounded-full cursor-pointer transition"
                        >
                            <FaEdit size={13} /> Edit Reply
                        </button>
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
            {modal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaCommentDots size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800 truncate">{modal.name}</h3>
                                    <p className="text-xs text-slate-500">
                                        {modal.role || "N/A"} • {fmtDate(modal.createdAt)}, {fmtTime(modal.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed break-words whitespace-pre-wrap max-h-[50vh] overflow-y-auto">
                            {modal.message}
                        </div>
                        <Attachments m={modal} axiosSecure={axiosSecure} />
                        <button
                            type="button"
                            onClick={() => setModal(null)}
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

export default ClientSupportMessage;