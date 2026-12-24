import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { FaBell, FaTimes, FaEye, FaReply, FaVideo, FaGift, FaCalendarCheck, FaCheckCircle, FaChevronLeft, FaChevronRight, FaBoxOpen, FaShoppingCart } from "react-icons/fa";
import useAxiosClient from "../../../../hooks/useAxiosClient";
import { useClientAuth } from "../../../../hooks/ClientAuthContext";
import { enablePush } from "../../../../hooks/push";


const PER_PAGE = 10;
const DAY = 24 * 60 * 60 * 1000;
const WEEK_MS = 5 * DAY; // notification 5 din thakbe
const WHOLESALE_PATH = "/wholesale"; // apnar Wholesale page er route din
const SUPPORT_PATH = "/support"; // Support page এর route আলাদা হলে এখানে বদলাবেন
const SUBSCRIPTION_PATH = "/subscription";
const STOCK_ALERT_PATH = "/stock-alert"; // apnar Stock Alert page er route din
const PLAN_NAMES = { smart: "Smart Start", growth: "Growth Pro", visionary: "Visionary" };

const fmtMoney = (n) => `৳${Number(n).toLocaleString("en-IN")}`;
const fmtDay = (v) =>
  new Date(`${v}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

// ===== Central notification source (নতুন page এর notification এখানে যোগ হবে) =====
const SOURCES = [
  // Support reply
  async (axiosClient) => {
    const res = await axiosClient.get("/support/my");
    return (Array.isArray(res.data) ? res.data : [])
      .filter((h) => h.reply)
      .map((h) => ({
        id: `reply-${h._id}`,
        type: "reply",
        seenKey: "supportReplySeen",
        ts: new Date(h.reply.editedAt || h.reply.repliedAt).getTime() || 0,
        showTime: true,
        page: "Support",
        title: "Support থেকে reply এসেছে",
        text: h.reply.message || h.message || "",
        path: SUPPORT_PATH,
        target: { type: "reply", id: h._id },
      }))
      .filter((n) => n.ts >= Date.now() - WEEK_MS);
  },

  // Meet
  async (axiosClient) => {
    const res = await axiosClient.get("/meet/my");
    return (res.data?.history || [])
      .map((m) => ({
        id: `meet-${m._id}`,
        type: "meet",
        seenKey: "supportReplySeen",
        ts: new Date(m.createdAt).getTime() || 0,
        showTime: true,
        page: "Support",
        title: "Online Meeting সেট করা হয়েছে",
        text: m.status === "Close" ? "মিটিং শেষ হয়েছে।" : "মিটিং এ যোগ দিতে open করুন।",
        path: SUPPORT_PATH,
        target: { type: "meet" },
      }))
      .filter((n) => n.ts >= Date.now() - WEEK_MS);
  },

  // New order (2 din), shudhu dealer
  async (axiosClient, { isStaff }) => {
    if (isStaff) return [];
    const res = await axiosClient.get("/order-notif");
    return (Array.isArray(res.data) ? res.data : []).map((o) => ({
      id: `order-${o._id}`,
      type: "order",
      seenKey: "supportReplySeen",
      ts: new Date(o.createdAt).getTime() || 0,
      showTime: true,
      page: "Wholesale",
      title: "নতুন order এসেছে 🛒",
      text: `${o.customer || ""} • #${o.invoiceNo || o.orderNo || ""} • ${fmtMoney(o.payableAmount || 0)}${o.createdBy ? ` • ${o.createdBy}` : ""}`,
      path: WHOLESALE_PATH,
      target: { type: "order", id: o._id },
    }));
  },

  // Stock alert
  async (axiosClient) => {
    const res = await axiosClient.get("/stock-alert");
    const titles = {
      out: "স্টক শেষ হয়ে গেছে ⛔",
      low: "স্টক কমে গেছে ⚠️",
      level: "স্টক alert level এ এসেছে 📊",
    };
    return (Array.isArray(res.data) ? res.data : [])
      .map((p) => ({
        id: `stock-${p.key}-${p.since}`,
        type: p.status === "out" ? "stockOut" : "stock",
        seenKey: "supportReplySeen",
        ts: p.since,
        showTime: true,
        page: "Stock Alert",
        title: titles[p.status],
        text: `${p.productName} (${p.company}): আছে ${p.total} pcs, alert ${p.alertQty} pcs`,
        path: STOCK_ALERT_PATH,
        target: { type: "stock", productName: p.productName, company: p.company },
      }))
      .filter((n) => n.ts >= Date.now() - WEEK_MS);
  },

  // Subscription: package মেয়াদ, offer, payment approve
  async (axiosClient, { isStaff }) => {
    if (isStaff) return [];
    const t0 = Date.now();
    const [me, offerRes, payRes, timeRes] = await Promise.allSettled([
      axiosClient.get("/client/me"),
      axiosClient.get("/offer/my"),
      axiosClient.get("/subscription/my"),
      axiosClient.get("/server-time"),
    ]);
    const data = (r) => (r.status === "fulfilled" ? r.value.data : null);
    const info = data(me);
    const offers = Array.isArray(data(offerRes)) ? data(offerRes) : [];
    const payments = Array.isArray(data(payRes)) ? data(payRes) : [];
    const serverNow = data(timeRes)?.now;
    const now = serverNow ? Date.now() + (serverNow - (t0 + Date.now()) / 2) : Date.now();

    const todayStr = new Date(now + 6 * 3600000).toISOString().slice(0, 10); // Dhaka date
    const todayStart = Date.parse(`${todayStr}T00:00:00+06:00`);
    const daysTo = (d) => Math.round((Date.parse(`${d}T00:00:00+06:00`) - todayStart) / DAY);

    const list = [];
    const add = ({ key, type, at, title, text, target, payId, showTime = false, keep = false }) =>
      list.push({
        id: key,
        type,
        keep,
        seenKey: "subscriptionNotifSeen",
        seenList: true,
        ts: at,
        showTime,
        page: "Subscription",
        title,
        text,
        path: SUBSCRIPTION_PATH,
        target: { type: "subscription", target, payId },
      });

    // প্যাকেজের মেয়াদ
    const planName = PLAN_NAMES[info?.planId];
    const expiry = info?.endDate || "";
    if (planName && info?.startDate && expiry) {
      const left = daysTo(expiry);
      const who = info._id || "";
      const g = Number.isInteger(info.graceDays) && info.graceDays >= 0 ? info.graceDays : 7;
      const expireAt = Date.parse(`${expiry}T00:00:00+06:00`) + (1 + g) * DAY;
      const base = { type: "plan", target: "plan", at: todayStart };

      if (left >= 0 && left <= 7) {
        add({
          ...base,
          key: left <= 3 ? `end-${who}-${expiry}-${left}` : `end-week-${who}-${expiry}`,
          title: left === 0 ? "আজ আপনার প্যাকেজের শেষ দিন ⏰" : `প্যাকেজ শেষ হতে আর ${left} দিন বাকি ⏳`,
          text: `স্যার, আপনার ${planName} প্যাকেজের মেয়াদ ${fmtDay(expiry)} তারিখে শেষ হবে।`,
        });
      } else if (left < 0) {
        const grace = Math.ceil((expireAt - now) / DAY);
        if (grace > 0 && grace <= 3) {
          add({
            ...base,
            key: `grace-${who}-${expiry}-${grace}`,
            title: grace === 1 ? "রিনিউ করার আজই শেষ সুযোগ 🚨" : `রিনিউ করার আর মাত্র ${grace} দিন বাকি 🚨`,
            text: `স্যার, সার্ভিস বন্ধ হওয়ার আগেই অনুগ্রহ করে ${planName} প্যাকেজ রিনিউ করুন।`,
          });
        } else {
          add({
            ...base,
            key: `expired-${who}-${expiry}`,
            at: Date.parse(`${expiry}T00:00:00+06:00`) + DAY,
            title: "আপনার প্যাকেজের মেয়াদ শেষ হয়েছে ⚠️",
            text: `স্যার, ${fmtDay(expiry)} তারিখে আপনার ${planName} প্যাকেজের মেয়াদ শেষ হয়েছে।`,
          });
        }
      }
    }

    // প্যাকেজের মেয়াদ বাড়ানো হয়েছে
    const ext = info?.planExtend;
    const extAt = new Date(ext?.at || 0).getTime();
    if (ext?.to && extAt) {
      add({
        key: `extend-${info._id}-${ext.to}-${extAt}`,
        type: "extend",
        target: "plan",
        at: extAt,
        showTime: true,
        title: "আপনার প্যাকেজের মেয়াদ বাড়ানো হয়েছে ✅",
        text: `স্যার, আপনার ${PLAN_NAMES[ext.planId] || ""} প্যাকেজের মেয়াদ ${fmtDay(ext.from)} থেকে বাড়িয়ে ${fmtDay(ext.to)} করা হয়েছে।`,
      });
    }

    // অফার
    offers.forEach((o) => {
      const left = daysTo(o.endDate);
      if (left < 0) return;
      const off = o.discountType === "percent" ? `${o.discountValue}%` : fmtMoney(o.discountValue);
      const coupon = o.coupon ? ` কুপন কোড: ${o.coupon}` : "";

      if (left <= 3) {
        add({
          key: `offer-end-${o._id}-${left}`,
          type: "offerEnd",
          target: `offer-${o._id}`,
          at: Math.max(todayStart, new Date(o.createdAt || 0).getTime() || 0),
          title: left === 0 ? "অফারটির আজই শেষ দিন 🔥" : `অফার শেষ হতে আর ${left} দিন বাকি 🔥`,
          text: `"${o.name}" অফারে ${off} ছাড়।${coupon}`,
        });
      }
      add({
        key: `offer-${o._id}`,
        type: "offer",
        target: `offer-${o._id}`,
        at: Math.max(new Date(o.createdAt || 0).getTime() || 0, Date.parse(`${o.startDate}T00:00:00+06:00`) || 0) || todayStart,
        showTime: !!o.createdAt,
        keep: true,
        title: "আপনার জন্য নতুন অফার এসেছে 🎁",
        text: `"${o.name}" — ${off} ছাড়!${coupon}`,
      });
    });

    // পেমেন্ট রিজেক্ট
    payments.forEach((p) => {
      const at = new Date(p.rejectedAt || p.createdAt).getTime();
      if (p.status !== "Rejected" || !at) return;
      add({
        key: `reject-${p._id}`,
        type: "rejected",
        target: `pay-${p._id}`,
        payId: p._id,
        at,
        showTime: true,
        title: "পেমেন্ট রিজেক্ট হয়েছে ❌",
        text: `${p.planName} প্যাকেজের (${p.monthCount} মাস) ${fmtMoney(p.amount)} পেমেন্ট রিজেক্ট হয়েছে।`,
      });
    });

    // পেমেন্ট অ্যাপ্রুভ
    payments.forEach((p) => {
      const at = new Date(p.approvedAt || p.createdAt).getTime();
      if (p.status !== "Approved" || !at) return;
      add({
        key: `pay-${p._id}`,
        type: "payment",
        target: `pay-${p._id}`,
        payId: p._id,
        at,
        showTime: true,
        title: "অভিনন্দন! পেমেন্ট অ্যাপ্রুভ হয়েছে 🎉",
        text: `${p.planName} প্যাকেজের (${p.monthCount} মাস) ${fmtMoney(p.amount)} পেমেন্ট অ্যাপ্রুভ হয়েছে।`,
      });
    });

    return list.filter((n) => n.ts >= todayStart - WEEK_MS);
  },
];

const ICONS = {
  reply: { icon: <FaReply size={13} />, cls: "bg-emerald-50 text-emerald-700" },
  meet: { icon: <FaVideo size={13} />, cls: "bg-brand-50 text-brand-700" },
  plan: { icon: <FaCalendarCheck size={13} />, cls: "bg-rose-50 text-rose-600" },
  offer: { icon: <FaGift size={13} />, cls: "bg-brand-50 text-brand-600" },
  offerEnd: { icon: <FaGift size={13} />, cls: "bg-amber-50 text-amber-600" },
  payment: { icon: <FaCheckCircle size={13} />, cls: "bg-emerald-50 text-emerald-600" },
  extend: { icon: <FaCalendarCheck size={13} />, cls: "bg-emerald-50 text-emerald-600" },
  rejected: { icon: <FaTimes size={13} />, cls: "bg-rose-50 text-rose-600" },
  order: { icon: <FaShoppingCart size={13} />, cls: "bg-brand-50 text-brand-700" },
  stock: { icon: <FaBoxOpen size={13} />, cls: "bg-amber-50 text-amber-600" },
  stockOut: { icon: <FaBoxOpen size={13} />, cls: "bg-rose-50 text-rose-600" },
};

const getSeenTime = (key) => {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch (e) {
    return 0;
  }
};

const getSeenList = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
};

// Server এর সময় অনুযায়ী নতুনটা উপরে থাকবে (সব device এ একই order)
const sortByTime = (list) =>
  [...list].sort((a, b) => b.ts - a.ts || String(b.id).localeCompare(String(a.id)));

const isUnseen = (n, server) =>
  n.seenList
    ? !getSeenList(n.seenKey).includes(n.id) && !server.ids.includes(n.id)
    : n.ts > Math.max(getSeenTime(n.seenKey), server.ts);

const fmtWhen = (ts, showTime) =>
  new Date(ts).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    ...(showTime ? { hour: "2-digit", minute: "2-digit", hour12: true } : {}),
  });

const NotificationBell = () => {
  const axiosClient = useAxiosClient();
  const navigate = useNavigate();
  const { clientUser } = useClientAuth();
  const isStaff = !!clientUser?.isStaff;
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [newIds, setNewIds] = useState([]);
  const [serverSeen, setServerSeen] = useState({ ts: 0, ids: [] });

  const load = useCallback(async () => {
    const [seen, results] = await Promise.all([
      axiosClient.get("/client/notif-seen").then((r) => r.data).catch(() => null),
      Promise.allSettled(SOURCES.map((s) => s(axiosClient, { isStaff }))),
    ]);
    if (seen) setServerSeen({ ts: Number(seen.ts) || 0, ids: Array.isArray(seen.ids) ? seen.ids : [] });
    setItems(sortByTime(results.flatMap((r) => (r.status === "fulfilled" ? r.value : []))));
    // eslint-disable-next-line
  }, [isStaff]);

  useEffect(() => {
    const onSeen = () => {
      const ts = getSeenTime("supportReplySeen");
      const ids = getSeenList("subscriptionNotifSeen");
      setServerSeen((p) => ({ ts: Math.max(p.ts, ts), ids: [...new Set([...p.ids, ...ids])] }));
      axiosClient.post("/client/notif-seen", { ts, ids }).catch(() => { });
    };
    load();
    const iv = setInterval(load, 30000);
    window.addEventListener("focus", load);
    window.addEventListener("notif-seen", onSeen);
    return () => {
      clearInterval(iv);
      window.removeEventListener("focus", load);
      window.removeEventListener("notif-seen", onSeen);
    };
  }, [load]);

  // data bodlale sathe sathe notification reload
  const versionRef = useRef(null);
  useEffect(() => {
    if (window.Notification?.permission === "granted") enablePush().catch(() => { });
  }, []);
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { data } = await axiosClient.get("/data-version");
        const v = Number(data?.version) || 0;
        if (versionRef.current !== null && versionRef.current !== v) load();
        versionRef.current = v;
      } catch (e) { }
    };
    check();
    const iv = setInterval(check, 3000);
    return () => clearInterval(iv);
    // eslint-disable-next-line
  }, [load]);

  const newCount = items.filter((n) => isUnseen(n, serverSeen)).length;
  const totalPages = Math.ceil(items.length / PER_PAGE) || 1;
  const safePage = Math.min(page, totalPages);
  const pageItems = items.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const openPanel = () => {
    setNewIds(items.filter((n) => isUnseen(n, serverSeen)).map((n) => n.id));
    setPage(1);
    setOpen(true);
    try {
      localStorage.setItem("supportReplySeen", String(Date.now()));
      const ids = items.filter((n) => n.seenList).map((n) => n.id);
      const next = [...new Set([...getSeenList("subscriptionNotifSeen"), ...ids])].slice(-300);
      localStorage.setItem("subscriptionNotifSeen", JSON.stringify(next));
    } catch (e) { }
    window.dispatchEvent(new Event("notif-seen"));
    load();
  };

  const viewItem = (n) => {
    setOpen(false);
    navigate(n.path, { state: { notif: n.target } });
  };

  return (
    <>
      <button
        type="button"
        onClick={openPanel}
        title="Notification"
        aria-label="Notification"
        className="relative h-9 w-9 shrink-0 flex items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-brand-700 transition active:scale-95 cursor-pointer"
      >
        <FaBell className="text-base" />
        {newCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
            {newCount > 9 ? "9+" : newCount}
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-end sm:items-start justify-center sm:justify-end sm:pt-16 sm:pr-4">
            <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
            <div className="relative w-full sm:max-w-md max-h-[85dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 bg-brand-600 text-white">
                <div>
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <FaBell size={14} /> Notifications
                  </h3>
                  <p className="text-xs text-white/80">গত ৫ দিন • {items.length} টি</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="w-9 h-9 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/30 cursor-pointer"
                >
                  <FaTimes size={13} />
                </button>
              </div>

              <div key={safePage} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-2">
                {pageItems.length === 0 ? (
                  <div className="py-14 text-center text-sm text-slate-400">No notifications</div>
                ) : (
                  pageItems.map((n) => {
                    const isNew = newIds.includes(n.id);
                    return (
                      <div
                        key={n.id}
                        className={`flex items-center gap-3 rounded-xl border p-3 ${isNew ? "bg-amber-50 border-amber-300" : "bg-white border-slate-200"}`}
                      >
                        <span className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${ICONS[n.type]?.cls || "bg-slate-100 text-slate-600"}`}>
                          {ICONS[n.type]?.icon || <FaBell size={13} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-800 leading-snug">{n.title}</p>
                          <p className="text-xs text-slate-500 truncate">{n.text}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {n.page} • {fmtWhen(n.ts, n.showTime)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => viewItem(n)}
                          title="View"
                          aria-label="View"
                          className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer"
                        >
                          <FaEye size={14} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {items.length > 0 && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setPage(safePage - 1)}
                    disabled={safePage === 1}
                    className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <FaChevronLeft size={10} /> Prev
                  </button>
                  <span className="text-xs font-semibold text-slate-500">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage(safePage + 1)}
                    disabled={safePage === totalPages}
                    className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Next <FaChevronRight size={10} />
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default NotificationBell;