import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import {
    FaVideo, FaChevronDown, FaSearch, FaUsers, FaUserTie, FaTimes, FaTrash, FaEdit, FaFilter, FaRedo,
    FaCopy, FaExternalLinkAlt, FaUserShield, FaLink, FaPaperPlane, FaLockOpen, FaRegClock,
} from "react-icons/fa";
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

const fmtDuration = (ms) => {
    const total = Math.max(Math.floor((Number(ms) || 0) / 1000), 0);
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const mi = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, "0");
    return `${d > 0 ? `${d}d ` : ""}${p(h)}:${p(mi)}:${p(s)}`;
};

const MeetTimer = ({ m }) => {
    const closed = m.status === "Close";
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        if (closed) return;
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, [closed]);

    const start = new Date(m.createdAt).getTime();
    const ms = closed
        ? (m.durationMs ?? (m.closedAt ? new Date(m.closedAt).getTime() - start : 0))
        : now - start;

    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums whitespace-nowrap ${closed ? "bg-slate-100 text-slate-600" : "bg-brand-50 text-brand-700"
                }`}
        >
            <FaRegClock size={10} className={closed ? "" : "animate-pulse"} />
            {fmtDuration(ms)}
        </span>
    );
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

const STATUS_OPTIONS = [
    { value: "", label: "All" },
    { value: "Continue", label: "Continue" },
    { value: "Close", label: "Close" },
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

const URL_RE = /^https?:\/\/\S+$/i;
const emptyFilters = { from: "", to: "", admin: "", status: "" };
const meetStatus = (m) => (m.status === "Close" ? "Close" : "Continue");

const staffCount = (m) => (m.clients || []).reduce((n, c) => n + (c.staffs?.length || 0), 0);

const toSelected = (m) => {
    const out = {};
    (m.clients || []).forEach((c) => {
        out[String(c.clientId)] = (c.staffs || []).map((s) => String(s.staffId));
    });
    return out;
};

const toPayload = (selected) =>
    Object.entries(selected).map(([clientId, staffIds]) => ({ clientId, staffIds }));

const copyLink = async (link) => {
    try {
        await navigator.clipboard.writeText(link);
        toast.success("Link copied");
    } catch (e) {
        toast.error("Copy করা যায়নি!");
    }
};

/* ================= Client + Staff picker ================= */
const ClientPicker = ({ clients, selected, setSelected, loading, busyClients = new Set(), busyStaff = new Set() }) => {
    const cBusy = (c) => busyClients.has(String(c._id));
    const sBusy = (id) => busyStaff.has(String(id));
    const [q, setQ] = useState("");
    const [hidden, setHidden] = useState({});

    const list = useMemo(() => {
        const s = q.trim().toLowerCase();
        if (!s) return clients;
        return clients.filter((c) => [c.name, c.email, c.phone].some((v) => String(v || "").toLowerCase().includes(s)));
    }, [clients, q]);

    const selectable = list.filter((c) => !cBusy(c));

    const isFull = (c) => {
        const sel = selected[c._id];
        return !!sel && (c.staffs || []).filter((s) => !sBusy(s._id)).every((s) => sel.includes(s._id));
    };

    const allChecked = selectable.length > 0 && selectable.every(isFull);
    const selClients = Object.keys(selected).length;
    const selStaff = Object.values(selected).reduce((n, a) => n + a.length, 0);

    const toggleAll = () =>
        setSelected((prev) => {
            const next = { ...prev };
            if (allChecked) selectable.forEach((c) => delete next[c._id]);
            else selectable.forEach((c) => (next[c._id] = (c.staffs || []).filter((s) => !sBusy(s._id)).map((s) => s._id)));
            return next;
        });

    const toggleClient = (c) => {
        if (cBusy(c)) return;
        setSelected((prev) => {
            const next = { ...prev };
            if (next[c._id]) delete next[c._id];
            else next[c._id] = [];
            return next;
        });
        setHidden((p) => ({ ...p, [c._id]: false }));
    };

    const toggleStaff = (c, sid) =>
        sBusy(sid) ? null : setSelected((prev) => {
            const cur = prev[c._id] || [];
            return { ...prev, [c._id]: cur.includes(sid) ? cur.filter((x) => x !== sid) : [...cur, sid] };
        });

    const toggleClientStaffAll = (c) =>
        setSelected((prev) => {
            const cur = prev[c._id] || [];
            const all = (c.staffs || []).map((s) => s._id).filter((id) => !sBusy(id));
            const full = all.length > 0 && all.every((id) => cur.includes(id));
            return { ...prev, [c._id]: full ? [] : all };
        });

    return (
        <div className="rounded-xl border border-slate-200 bg-white">
            <div className="p-2.5 border-b border-slate-100">
                <div className="relative">
                    <FaSearch size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Search client by name, phone or email..."
                        className={`${inputCls} pl-9`}
                    />
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border-b border-slate-100">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                    <input type="checkbox" checked={allChecked} onChange={toggleAll} className="w-4 h-4 accent-brand-600 cursor-pointer" />
                    Select all ({selectable.length})
                </label>
                <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">{selClients} client</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">{selStaff} staff</span>
                </div>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {loading ? (
                    <div className="p-4 space-y-2 animate-pulse">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="h-10 rounded-lg bg-slate-100" />
                        ))}
                    </div>
                ) : list.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-400">No client found</div>
                ) : (
                    list.map((c) => {
                        const checked = !!selected[c._id];
                        const staffs = c.staffs || [];
                        const sel = selected[c._id] || [];
                        const staffAll = staffs.length > 0 && staffs.every((s) => sel.includes(s._id));
                        const showStaff = checked && !hidden[c._id];
                        return (
                            <div key={c._id} className={checked ? "bg-brand-50/40" : ""}>
                                <div className="flex items-center gap-3 px-3 py-2.5">
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleClient(c)}
                                        disabled={cBusy(c)}
                                        className="w-4 h-4 shrink-0 accent-brand-600 cursor-pointer"
                                    />
                                    <div className={`min-w-0 flex-1 ${cBusy(c) ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`} onClick={() => toggleClient(c)}>
                                        <p className="text-sm font-bold text-slate-800 truncate">
                                            {c.name}
                                            {cBusy(c) && (
                                                <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold">In meeting</span>
                                            )}
                                        </p>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            {[c.phone, c.email].filter(Boolean).join("  •  ") || "N/A"}
                                        </p>
                                    </div>
                                    {staffs.length > 0 && (
                                        <span className="shrink-0 text-[10px] font-bold text-slate-500 bg-slate-100 rounded-full px-2 py-0.5">
                                            {checked ? `${sel.length}/${staffs.length}` : staffs.length} staff
                                        </span>
                                    )}
                                    {checked && (
                                        <button
                                            type="button"
                                            aria-label="Toggle staff"
                                            onClick={() => setHidden((p) => ({ ...p, [c._id]: !p[c._id] }))}
                                            className="w-8 h-8 shrink-0 rounded-full bg-white border border-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                                        >
                                            <FaChevronDown size={10} className={`transition-transform ${showStaff ? "rotate-180" : ""}`} />
                                        </button>
                                    )}
                                </div>

                                {showStaff && (
                                    <div className="ml-7 mr-3 mb-3 pl-3 border-l-2 border-brand-200 space-y-1">
                                        {staffs.length === 0 ? (
                                            <p className="text-[11px] text-slate-400 py-1">No staff</p>
                                        ) : (
                                            <>
                                                <label className="flex items-center gap-2 py-1 text-[11px] font-bold text-brand-700 cursor-pointer select-none">
                                                    <input
                                                        type="checkbox"
                                                        checked={staffAll}
                                                        onChange={() => toggleClientStaffAll(c)}
                                                        className="w-3.5 h-3.5 accent-brand-600 cursor-pointer"
                                                    />
                                                    Select all staff
                                                </label>
                                                {staffs.map((s) => (
                                                    <label
                                                        key={s._id}
                                                        className="flex items-center gap-2 py-1 cursor-pointer select-none"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={sel.includes(s._id)}
                                                            onChange={() => toggleStaff(c, s._id)}
                                                            disabled={sBusy(s._id)}
                                                            className="w-3.5 h-3.5 accent-brand-600 cursor-pointer"
                                                        />
                                                        <FaUserTie size={11} className="text-slate-400 shrink-0" />
                                                        <span className="min-w-0">
                                                            <span className={`block text-xs font-semibold text-slate-700 truncate ${sBusy(s._id) ? "opacity-50" : ""}`}>
                                                                {s.name}
                                                                {sBusy(s._id) && (
                                                                    <span className="ml-2 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-bold">In meeting</span>
                                                                )}
                                                            </span>
                                                            <span className="block text-[10px] text-slate-400 truncate">
                                                                {[s.phone, s.email].filter(Boolean).join("  •  ")}
                                                            </span>
                                                        </span>
                                                    </label>
                                                ))}
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};

/* ================= Main ================= */
const ClientSupportMeet = () => {
    const axiosSecure = useAxiosSecure();

    const [clients, setClients] = useState([]);
    const [clientsLoading, setClientsLoading] = useState(true);
    const [meets, setMeets] = useState([]);
    const [loading, setLoading] = useState(true);

    // set meet form
    const [formOpen, setFormOpen] = useState(false);
    const [link, setLink] = useState("");
    const [selected, setSelected] = useState({});
    const [saving, setSaving] = useState(false);

    // table
    const [filters, setFilters] = useState(emptyFilters);
    const [filterOpen, setFilterOpen] = useState(false);
    const [page, setPage] = useState(1);
    const perPage = 30;
    const [openId, setOpenId] = useState(null);
    const [pos, setPos] = useState({ top: 0, left: 0 });

    // modals
    const [viewModal, setViewModal] = useState(null);
    const [linkModal, setLinkModal] = useState(null);
    const [editModal, setEditModal] = useState(null);
    const [editLink, setEditLink] = useState("");
    const [editSel, setEditSel] = useState({});
    const [editSaving, setEditSaving] = useState(false);

    const fetchClients = async () => {
        try {
            const res = await axiosSecure.get("/meet/clients");
            setClients(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            console.error("Error fetching clients", e);
        } finally {
            setClientsLoading(false);
        }
    };

    const fetchMeets = async () => {
        try {
            const res = await axiosSecure.get("/meet");
            setMeets(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            console.error("Error fetching meets", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchClients();
        fetchMeets();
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

    /* ---------- Set meet ---------- */
    const selClientCount = Object.keys(selected).length;
    const selStaffCount = Object.values(selected).reduce((n, a) => n + a.length, 0);

    const submitMeet = async () => {
        if (saving) return;
        if (!selClientCount) return toast.error("কমপক্ষে একজন client select করুন!");
        if (!URL_RE.test(link.trim())) return toast.error("সঠিক meet link দিন! (https://...)");
        setSaving(true);
        try {
            const res = await axiosSecure.post("/meet", { link: link.trim(), clients: toPayload(selected) });
            setMeets((prev) => [res.data.item, ...prev]);
            setLink("");
            setSelected({});
            setFormOpen(false);
            setPage(1);
            toast.success("Meet set successfully");
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to set meet");
        } finally {
            setSaving(false);
        }
    };

    /* ---------- Edit ---------- */
    const openEdit = (m) => {
        setOpenId(null);
        if (meetStatus(m) === "Close") return toast.error("Close করা meet edit করা যাবে না!");
        setEditLink(m.link || "");
        setEditSel(toSelected(m));
        setEditModal(m);
    };

    const submitEdit = async () => {
        if (editSaving || !editModal) return;
        if (!Object.keys(editSel).length) return toast.error("কমপক্ষে একজন client select করুন!");
        if (!URL_RE.test(editLink.trim())) return toast.error("সঠিক meet link দিন! (https://...)");
        setEditSaving(true);
        try {
            const res = await axiosSecure.put(`/meet/${editModal._id}`, { link: editLink.trim(), clients: toPayload(editSel) });
            setMeets((prev) => prev.map((x) => (x._id === editModal._id ? res.data.item : x)));
            setEditModal(null);
            toast.success("Meet updated successfully");
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to update meet");
        } finally {
            setEditSaving(false);
        }
    };

    /* ---------- Close meeting ---------- */
    const handleClose = (id) => {
        setOpenId(null);
        Swal.fire({
            title: "Close this meeting?",
            text: "Meeting status will be changed to Close!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#4a58e6",
            cancelButtonColor: "#f43f5e",
            confirmButtonText: "Yes, close it!",
            cancelButtonText: "Cancel",
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                const res = await axiosSecure.patch(`/meet/${id}/close`);
                setMeets((prev) => prev.map((x) => (x._id === id ? res.data.item : x)));
                toast.success("Meeting closed");
            } catch (error) {
                toast.error(error.response?.data?.message || "Failed to close meeting");
            }
        });
    };

    /* ---------- Delete ---------- */
    const handleDelete = (id) => {
        setOpenId(null);
        Swal.fire({
            title: "Are you sure?",
            text: "This meet will be deleted!",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#4a58e6",
            cancelButtonColor: "#f43f5e",
            confirmButtonText: "Yes, delete it!",
            cancelButtonText: "Cancel",
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                await axiosSecure.delete(`/meet/${id}`);
                setMeets((prev) => prev.filter((m) => m._id !== id));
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

    const adminOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        meets.forEach((m) => {
            const email = String(m.setBy?.email || "").trim();
            const name = String(m.setBy?.name || "").trim();
            const k = (email || name).toLowerCase();
            if (!k || seen.has(k)) return;
            seen.add(k);
            out.push({ key: `a-${m._id}`, title: name || email, sub: email, raw: name || email });
        });
        return out;
    }, [meets]);

    const filtered = meets.filter((m) => {
        const has = (v, s) => String(v || "").toLowerCase().includes(s.toLowerCase());
        if (filters.admin && !has(m.setBy?.name, filters.admin) && !has(m.setBy?.email, filters.admin)) return false;
        if (filters.status && meetStatus(m) !== filters.status) return false;
        const k = dateKey(m.createdAt);
        if (filters.from && k < filters.from) return false;
        if (filters.to && k > filters.to) return false;
        return true;
    });

    const getBusy = (excludeId) => {
        const c = new Set();
        const s = new Set();
        meets.forEach((m) => {
            if (meetStatus(m) !== "Continue" || String(m._id) === String(excludeId)) return;
            (m.clients || []).forEach((cl) => {
                c.add(String(cl.clientId));
                (cl.staffs || []).forEach((st) => s.add(String(st.staffId)));
            });
        });
        return { c, s };
    };
    const busyNew = getBusy(null);
    const busyEdit = getBusy(editModal?._id);

    // parent এর Meet tab এ Continue count পাঠানো
    useEffect(() => {
        if (loading) return;
        window.dispatchEvent(
            new CustomEvent("support-counts", { detail: { meet: meets.filter((m) => meetStatus(m) === "Continue").length } })
        );
    }, [meets, loading]);

    const totalPages = Math.ceil(filtered.length / perPage) || 1;
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * perPage;
    const rows = filtered.slice(start, start + perPage);

    /* ---------- small UI parts ---------- */
    const LinkCell = ({ m }) => (
        <div className="inline-flex items-center gap-1.5 max-w-full">
            <a
                href={m.link}
                target="_blank"
                rel="noreferrer"
                title={m.link}
                className="inline-flex items-center gap-1.5 min-w-0 text-xs font-semibold text-brand-700 hover:underline"
            >
                <FaExternalLinkAlt size={10} className="shrink-0" />
                <span className="truncate max-w-[180px]">{m.link}</span>
            </a>
            <button
                type="button"
                onClick={() => copyLink(m.link)}
                title="Copy link"
                aria-label="Copy link"
                className="w-7 h-7 shrink-0 rounded-full bg-slate-100 hover:bg-brand-50 text-slate-500 hover:text-brand-700 flex items-center justify-center cursor-pointer"
            >
                <FaCopy size={10} />
            </button>
        </div>
    );

    const StatusBadge = ({ m }) => {
        const closed = meetStatus(m) === "Close";
        return (
            <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${closed ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700"
                    }`}
            >
                <span className={`w-1.5 h-1.5 rounded-full ${closed ? "bg-rose-500" : "bg-emerald-500"}`} />
                {closed ? "Close" : "Continue"}
            </span>
        );
    };

    const MeetIconBtn = ({ m }) => (
        <button
            type="button"
            onClick={() => setLinkModal(m)}
            title="View meet link"
            aria-label="View meet link"
            className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer transition"
        >
            <FaVideo size={14} />
        </button>
    );

    const PeopleBtn = ({ m }) => (
        <button
            type="button"
            onClick={() => setViewModal(m)}
            title="View participants"
            aria-label="View participants"
            className="relative inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-bold cursor-pointer transition"
        >
            <FaUsers size={14} />
            {(m.clients || []).length}
            <span className="text-slate-400">+</span>
            {staffCount(m)}
        </button>
    );

    return (
        <div className="space-y-4 sm:space-y-5">
            {/* ===== Set Meet (collapsible) ===== */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <button
                    type="button"
                    onClick={() => setFormOpen((v) => !v)}
                    aria-expanded={formOpen}
                    className="w-full flex items-center justify-between gap-3 p-3 sm:p-4 cursor-pointer text-left"
                >
                    <span className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                            <FaVideo size={16} />
                        </span>
                        <span className="min-w-0">
                            <span className="block text-base sm:text-lg font-bold text-slate-800">Set Meet</span>
                            <span className="block text-xs text-slate-500">Select clients & staff, then send the meet link</span>
                        </span>
                    </span>
                    <FaChevronDown size={13} className={`text-slate-400 shrink-0 transition-transform duration-200 ${formOpen ? "rotate-180" : ""}`} />
                </button>

                {formOpen && (
                    <div className="px-4 sm:px-5 pb-5 pt-1 space-y-4 border-t border-slate-100">
                        <div className="pt-4">
                            <span className={labelCls}>Clients & Staff</span>
                            <ClientPicker clients={clients} selected={selected} setSelected={setSelected} loading={clientsLoading} busyClients={busyNew.c} busyStaff={busyNew.s} />
                        </div>

                        <div>
                            <label htmlFor="meet-link" className={labelCls}>
                                Meet Link <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <FaLink size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    id="meet-link"
                                    type="url"
                                    value={link}
                                    onChange={(e) => setLink(e.target.value)}
                                    placeholder="https://meet.google.com/xxx-xxxx-xxx"
                                    className={`${inputCls} pl-9`}
                                />
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={submitMeet}
                            disabled={saving || !selClientCount || !link.trim()}
                            className={`w-full sm:w-auto sm:min-w-[200px] inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-xl text-sm font-semibold transition ${saving || !selClientCount || !link.trim()
                                ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                : "bg-brand-600 hover:bg-brand-700 text-white active:scale-[0.98] cursor-pointer"
                                }`}
                        >
                            <FaPaperPlane size={12} />
                            {saving ? "Saving..." : `Set Meet (${selClientCount} client, ${selStaffCount} staff)`}
                        </button>
                    </div>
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
                        <span className={labelCls}>Status</span>
                        <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setF({ status: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Set By (Admin)</span>
                        <ComboBox
                            value={filters.admin}
                            placeholder="Search or select admin..."
                            options={matchOpts(adminOptions, filters.admin)}
                            emptyText="No admin found"
                            onType={(v) => setF({ admin: v })}
                            onPick={(o) => setF({ admin: o.raw })}
                            onClear={() => setF({ admin: "" })}
                        />
                    </div>
                </div>
            </div>

            {/* ===== List ===== */}
            <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3">
                <div className="flex flex-wrap items-center gap-2 mb-2 sm:mb-3 px-1">
                    <h3 className="text-base font-bold text-slate-800">Meet List</h3>
                    <span className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-full border bg-brand-50 text-brand-700 border-brand-200 text-xs font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                        Total
                        <span className="px-1.5 rounded-full bg-white/80 text-[11px] font-extrabold">{meets.length}</span>
                    </span>
                </div>

                {loading ? (
                    <div className="p-4 space-y-3 animate-pulse">
                        {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="h-14 rounded-xl bg-slate-100" />
                        ))}
                    </div>
                ) : meets.length === 0 ? (
                    <div className="text-center py-14 text-sm text-slate-400">No meet found!</div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-14 text-sm text-slate-400">No meet matches the filters!</div>
                ) : (
                    <>
                        {/* Mobile cards */}
                        <div className="hidden space-y-2">
                            {rows.map((m, i) => (
                                <div key={m._id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-[13px] font-bold text-slate-800">{fmtDate(m.createdAt)}</p>
                                            <p className="text-[11px] text-slate-400">{fmtTime(m.createdAt)}</p>
                                        </div>
                                        <span className="text-[10px] font-bold text-slate-400">#{start + i + 1}</span>
                                    </div>
                                    <div className="mt-2 flex items-center gap-2 min-w-0">
                                        <FaUserShield size={13} className="text-brand-600 shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-slate-800 truncate">{m.setBy?.name || "N/A"}</p>
                                            <p className="text-[11px] text-slate-500 break-all">{m.setBy?.email || "N/A"}</p>
                                        </div>
                                    </div>
                                    <div className="mt-3 flex items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <MeetTimer m={m} />
                                            <StatusBadge m={m} />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <MeetIconBtn m={m} />
                                            <PeopleBtn m={m} />
                                            <RowMenu
                                                compact
                                                items={[
                                                    ...(meetStatus(m) === "Continue"
                                                        ? [{ label: "Close Meeting", icon: <FaLockOpen size={12} />, tone: "rose", onClick: () => handleClose(m._id) }]
                                                        : []),
                                                    ...(meetStatus(m) === "Continue"
                                                        ? [{ label: "Edit", icon: <FaEdit size={12} />, tone: "emerald", onClick: () => openEdit(m) }]
                                                        : []),
                                                    { label: "Delete", icon: <FaTrash size={12} />, tone: "rose", onClick: () => handleDelete(m._id) },
                                                ]}
                                            />
                                        </div>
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
                                        <th className="px-4 py-3">Set By</th>
                                        <th className="px-4 py-3 text-center">Meet</th>
                                        <th className="px-4 py-3 text-center">Participants</th>
                                        <th className="px-4 py-3 text-center">Timer</th>
                                        <th className="px-4 py-3 text-center">Status</th>
                                        <th className="px-4 py-3 text-center">Select</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {rows.map((m, i) => (
                                        <tr key={m._id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-3 font-semibold text-slate-400 hidden md:table-cell">{start + i + 1}</td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <p className="font-semibold text-slate-800">{fmtDate(m.createdAt)}</p>
                                                <p className="text-xs text-slate-400">{fmtTime(m.createdAt)}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-bold text-slate-800">{m.setBy?.name || "N/A"}</p>
                                                <p className="text-xs text-slate-500 break-all">{m.setBy?.email || "N/A"}</p>
                                            </td>
                                            <td className="px-4 py-3 text-center"><MeetIconBtn m={m} /></td>
                                            <td className="px-4 py-3 text-center"><PeopleBtn m={m} /></td>
                                            <td className="px-4 py-3 text-center"><MeetTimer m={m} /></td>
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
                                                        <FaChevronDown size={10} className={`transition-transform duration-200 ${openId === m._id ? "rotate-180" : ""}`} />
                                                    </button>

                                                    {openId === m._id && (
                                                        <div
                                                            style={{ top: pos.top, left: pos.left, transform: "translate(-100%, -100%)" }}
                                                            className="fixed w-40 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-[9999] text-left"
                                                        >
                                                            {meetStatus(m) === "Continue" && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleClose(m._id)}
                                                                    className="w-full px-4 py-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer"
                                                                >
                                                                    <FaLockOpen size={12} /> Close Meeting
                                                                </button>
                                                            )}
                                                            {meetStatus(m) === "Continue" && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEdit(m)}
                                                                    className="w-full px-4 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer"
                                                                >
                                                                    <FaEdit size={12} /> Edit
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

            {/* ===== Meet link modal ===== */}
            {linkModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setLinkModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 sm:p-6 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaVideo size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">Meet Link</h3>
                                    <p className="text-xs text-slate-500">
                                        {fmtDate(linkModal.createdAt)}, {fmtTime(linkModal.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setLinkModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <div className="rounded-xl bg-brand-50 border border-brand-100 p-4 space-y-3">
                            <LinkCell m={linkModal} />
                            <StatusBadge m={linkModal} />
                        </div>

                        <a
                            href={linkModal.link}
                            target="_blank"
                            rel="noreferrer"
                            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
                        >
                            <FaExternalLinkAlt size={12} /> Open Meet
                        </a>
                    </div>
                </div>
            )}

            {/* ===== View participants modal ===== */}
            {viewModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setViewModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaUsers size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">Meet Participants</h3>
                                    <p className="text-xs text-slate-500">
                                        {fmtDate(viewModal.createdAt)}, {fmtTime(viewModal.createdAt)}
                                    </p>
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

                        <div className="rounded-xl bg-brand-50 border border-brand-100 p-4 space-y-3">
                            <div>
                                <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1.5">Meet Link</p>
                                <LinkCell m={viewModal} />
                            </div>
                            <div className="flex items-center justify-between pt-3 border-t border-brand-100">
                                <p className="text-[10px] font-bold uppercase text-slate-400 leading-none">Status</p>
                                <StatusBadge m={viewModal} />
                            </div>
                            <div className="flex items-center gap-3 pt-3 border-t border-brand-100">
                                <FaUserShield className="text-brand-600 shrink-0" size={16} />
                                <div className="min-w-0">
                                    <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1">Set By</p>
                                    <p className="text-sm font-bold text-slate-800 truncate">{viewModal.setBy?.name || "N/A"}</p>
                                    <p className="text-xs text-slate-500 break-all">{viewModal.setBy?.email || "N/A"}</p>
                                </div>
                            </div>
                            {viewModal.editedAt && (
                                <div className="flex items-center gap-3 pt-3 border-t border-brand-100">
                                    <FaEdit className="text-amber-600 shrink-0" size={16} />
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-bold uppercase text-slate-400 leading-none mb-1">Edited By</p>
                                        <p className="text-sm font-bold text-slate-800 truncate">{viewModal.editedBy?.name || "N/A"}</p>
                                        <p className="text-xs text-slate-500 break-all">{viewModal.editedBy?.email || "N/A"}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {fmtDate(viewModal.editedAt)}, {fmtTime(viewModal.editedAt)}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="space-y-2">
                            {(viewModal.clients || []).map((c) => (
                                <div key={c.clientId} className="rounded-xl border border-slate-200 p-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="text-sm font-bold text-slate-800">{c.name}</p>
                                        <span className="px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">
                                            Super Admin
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-1">📞 {c.phone || "N/A"}</p>
                                    <p className="text-[11px] text-slate-500 break-all">✉️ {c.email || "N/A"}</p>
                                    {c.staffs?.length > 0 && (
                                        <div className="mt-2 pl-3 border-l-2 border-brand-200 space-y-1">
                                            {c.staffs.map((s) => (
                                                <div key={s.staffId} className="text-xs text-slate-600 py-1">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <FaUserTie size={10} className="text-slate-400 shrink-0" />
                                                        <span className="font-semibold text-slate-800">{s.name}</span>
                                                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-bold">
                                                            {s.role || "N/A"}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-slate-500 mt-0.5 pl-4">📞 {s.phone || "N/A"}</p>
                                                    <p className="text-[11px] text-slate-500 break-all pl-4">✉️ {s.email || "N/A"}</p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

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

            {/* ===== Edit modal ===== */}
            {editModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => !editSaving && setEditModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-emerald-600 text-white rounded-xl flex items-center justify-center">
                                    <FaEdit size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">Edit Meet</h3>
                                    <p className="text-xs text-slate-500">
                                        {fmtDate(editModal.createdAt)}, {fmtTime(editModal.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setEditModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <div>
                            <label htmlFor="meet-edit-link" className={labelCls}>
                                Meet Link <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <FaLink size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    id="meet-edit-link"
                                    type="url"
                                    value={editLink}
                                    onChange={(e) => setEditLink(e.target.value)}
                                    placeholder="https://meet.google.com/xxx-xxxx-xxx"
                                    className={`${inputCls} pl-9`}
                                />
                            </div>
                        </div>

                        <div>
                            <span className={labelCls}>Clients & Staff</span>
                            <ClientPicker clients={clients} selected={editSel} setSelected={setEditSel} loading={clientsLoading} busyClients={busyEdit.c} busyStaff={busyEdit.s} />
                        </div>

                        <button
                            type="button"
                            onClick={submitEdit}
                            disabled={editSaving || !editLink.trim() || !Object.keys(editSel).length}
                            className={`w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-semibold transition ${editSaving || !editLink.trim() || !Object.keys(editSel).length
                                ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98] cursor-pointer"
                                }`}
                        >
                            <FaPaperPlane size={12} />
                            {editSaving ? "Saving..." : "Update Meet"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ClientSupportMeet;