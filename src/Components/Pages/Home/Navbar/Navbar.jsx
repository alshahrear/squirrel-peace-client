import { useState, useEffect } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { FaBars, FaTimes, FaSignOutAlt, FaUserCircle, FaPlus, FaPhoneAlt, FaExclamationTriangle, FaGift } from "react-icons/fa";
import { RiAdminFill } from "react-icons/ri";
import Swal from "sweetalert2";
import useAuth from "../../../../hooks/useAuth";
import useAdmin from "../../../../hooks/useAdmin";
import { isDraftEnabled, setDraftEnabled } from "../../../../hooks/useDraftState";
import { useClientAuth } from "../../../../hooks/ClientAuthContext";
import useAxiosClient from "../../../../hooks/useAxiosClient";
import fav from "../../../../assets/squirrelpeacelogo.png";
import Drawer from "./Drawer";
import SearchMenu from "./SearchMenu";
import NotificationBell from "./NotificationBell";
import MobileBottomNav from "./MobileBottomNav";
import { canAccessPath } from "../../../../hooks/permissionConfig";

// Draft Save Toggle (ডিফল্ট OFF)
const DraftToggle = () => {
  const [on, setOn] = useState(isDraftEnabled());

  useEffect(() => {
    const handler = () => setOn(isDraftEnabled());
    window.addEventListener("draft-toggle-change", handler);
    return () => window.removeEventListener("draft-toggle-change", handler);
  }, []);

  return (
    <button
      type="button"
      onClick={() => setDraftEnabled(!on)}
      title={on ? "Draft Save ON (৩ ঘণ্টা)" : "Draft Save OFF"}
      className="flex flex-col items-center gap-0.5 cursor-pointer focus:outline-none"
    >
      <span className={`relative inline-block w-8 h-[18px] rounded-full transition-colors duration-200 ${on ? "bg-brand-600" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 bg-white rounded-full shadow transition-transform duration-200 ${on ? "translate-x-3.5" : ""}`} />
      </span>
      <span className="text-[9px] leading-none font-medium text-slate-500 whitespace-nowrap">Save Draft</span>
    </button>
  );
};

// Business name: ১ শব্দ = ১ লাইন, ২ = ১+১, ৩ = ২+১, ৪ = ২+২ (center), বড় নাম হলে ছোট font, কখনো ... হবে না

const BrandName = ({ name }) => {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  const n = words.length;
  let lines;
  if (n <= 1) lines = [words.join(" ")];
  else if (n === 2) lines = [words[0], words[1]];
  else {
    const first = Math.ceil(n / 2);
    lines = [words.slice(0, first).join(" "), words.slice(first).join(" ")];
  }
  const longest = Math.max(...lines.map((l) => l.length), 0);
  const size =
    longest > 22 ? "text-[8px] sm:text-[11px]"
      : longest > 16 ? "text-[9px] sm:text-[13px]"
        : longest > 11 ? "text-[10.5px] sm:text-[15px]"
          : "text-[13px] sm:text-[18px]";
  return (
    <span
      title={name}
      className={`flex flex-col items-center justify-center text-center select-none font-extrabold leading-[1.1] tracking-tight ${size}`}
    >
      {lines.map((l, i) => (
        <span key={i} className="whitespace-nowrap">
          {l.split("").map((ch, j, arr) => (
            <span
              key={j}
              className={j === 0 ? "text-rose-600" : j === arr.length - 1 ? "text-violet-600" : "text-slate-900"}
            >
              {ch}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
};

const getInitials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "U";

const ProfileAvatar = ({ name, src, size = "h-9 w-9", text = "text-sm" }) => (
  <span className="relative inline-block">
    {src ? (
      <img src={src} alt="Profile" className={`${size} rounded-full object-cover border border-slate-200`} />
    ) : (
      <span className={`${size} ${text} rounded-full bg-brand-600 text-white font-semibold flex items-center justify-center`}>
        {getInitials(name)}
      </span>
    )}
    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
  </span>
);

const ProfileCard = ({ clientUser, handleLogout, avatar }) => {
  const navigate = useNavigate();
  return (
    <div
      tabIndex={0}
      className="dropdown-content mt-3 z-[1] w-max min-w-[18rem] max-w-[min(90vw,26rem)] bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden"
    >
      <div className="flex items-center gap-3 p-4 border-b border-slate-100">
        <span className="shrink-0">
          <ProfileAvatar name={clientUser.name} src={avatar} size="h-11 w-11" text="text-base" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-800 text-sm leading-snug break-words">{clientUser.name}</p>
          <span className="inline-block my-0.5 px-1.5 py-px rounded-full bg-brand-100 text-brand-700 text-[10px] font-bold leading-tight">
            {clientUser.isStaff ? clientUser.role || "Staff" : "Super Admin"}
          </span>
          <p className="text-slate-500 text-xs truncate">{clientUser.email}</p>
          {(clientUser.phone || clientUser.contactNumber) && (
            <p className="flex items-center gap-1 text-slate-500 text-xs truncate">
              <FaPhoneAlt className="text-[9px] text-slate-400" />
              {clientUser.phone || clientUser.contactNumber}
            </p>
          )}
        </div>
      </div>
      <div className="p-2">
        <button
          onClick={() => {
            if (document.activeElement) document.activeElement.blur();
            navigate("/client-profile");
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-100 transition cursor-pointer"
        >
          <FaUserCircle className="text-slate-400" /> Profile
        </button>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-rose-600 hover:bg-rose-50 transition cursor-pointer"
        >
          <FaSignOutAlt /> Log Out
        </button>
      </div>
    </div>
  );
};

// প্যাকেজের End Date শেষ, কিন্তু Expire Date (End + Grace) এখনো আসেনি — তখন দেখাবে
const RenewNotice = ({ mobile = false }) => {
  const axiosClient = useAxiosClient();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const load = () =>
      axiosClient
        .get("/client/me")
        .then((r) => setInfo(r.data))
        .catch(() => { });
    load();
    window.addEventListener("focus", load);
    const tick = setInterval(() => setNow(Date.now()), 60000);
    const refetch = setInterval(load, 5 * 60000);
    return () => {
      window.removeEventListener("focus", load);
      clearInterval(tick);
      clearInterval(refetch);
    };
    // eslint-disable-next-line
  }, []);

  const { planId, startDate, endDate } = info || {};
  if (!planId || !startDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate || "")) return null;

  const g = Number.isInteger(info.graceDays) && info.graceDays >= 0 ? info.graceDays : 7;
  const endAt = new Date(`${endDate}T23:59:59+06:00`).getTime();
  const expireAt = new Date(`${endDate}T00:00:00+06:00`).getTime() + (1 + g) * 86400000;
  if (now <= endAt || now >= expireAt) return null;

  const expireLabel = new Date(expireAt - 1).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Dhaka",
  });

  return (
    <button
      type="button"
      onClick={() => navigate("/subscription")}
      className={
        mobile
          ? "xl:hidden w-full flex items-center gap-2.5 px-3 py-2 bg-gradient-to-r from-amber-50 to-rose-50 border-b border-amber-200 text-left cursor-pointer"
          : "hidden xl:flex ml-1 items-center gap-2.5 max-w-[380px] pl-1.5 pr-2 py-1 rounded-2xl bg-gradient-to-r from-amber-50 to-rose-50 border border-amber-200 hover:border-rose-300 hover:shadow-sm transition text-left cursor-pointer"
      }
    >
      <span className="relative shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white flex items-center justify-center shadow-sm">
        <FaExclamationTriangle size={13} />
        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white animate-pulse" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className={`block text-[12px] font-bold text-rose-700 ${mobile ? "" : "truncate"}`}>
          স্যার, আপনার প্যাকেজের মেয়াদ শেষ হয়েছে
        </span>
        <span className={`block text-[11px] font-medium text-slate-600 ${mobile ? "" : "truncate"}`}>
          অনুগ্রহ করে {expireLabel} এর মধ্যে রিনিউ করুন
        </span>
      </span>
      <span className="shrink-0 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold">
        রিনিউ
      </span>
    </button>
  );
};

// রিনিউ নোটিশ + অফার কার্ড (রিনিউ থাকলে তার ডানে, না থাকলে সার্চের পাশে অফার)
// data একবারই আনা হয়, সব notice একই data ব্যবহার করে
const useNoticeData = (enabled) => {
  const axiosClient = useAxiosClient();
  const [info, setInfo] = useState(null);
  const [offers, setOffers] = useState([]);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!enabled) return;
    const load = () => {
      axiosClient.get("/client/me").then((r) => setInfo(r.data)).catch(() => { });
      axiosClient.get("/offer/my").then((r) => setOffers(Array.isArray(r.data) ? r.data : [])).catch(() => { });
      const t0 = Date.now();
      axiosClient
        .get("/server-time")
        .then((r) => {
          if (r.data?.now) setOffset(r.data.now - (t0 + Date.now()) / 2);
        })
        .catch(() => { });
    };
    load();
    window.addEventListener("focus", load);
    const tick = setInterval(() => setNow(Date.now()), 60000);
    const refetch = setInterval(load, 5 * 60000);
    return () => {
      window.removeEventListener("focus", load);
      clearInterval(tick);
      clearInterval(refetch);
    };
    // eslint-disable-next-line
  }, [enabled]);

  useEffect(() => {
    if (!enabled || offers.length === 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [enabled, offers.length]);

  return { info, offers, now: now + offset };
};

const ClientNotice = ({ mobile = false, offerOnly = false, info = null, offers = [], now = Date.now() }) => {
  const navigate = useNavigate();

  const bnDate = (ms) =>
    new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Dhaka" });

  // ---- renew ----
  let renewLabel = null;
  const { planId, startDate, endDate } = info || {};
  if (planId && startDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate || "")) {
    const g = Number.isInteger(info.graceDays) && info.graceDays >= 0 ? info.graceDays : 7;
    const endAt = new Date(`${endDate}T23:59:59+06:00`).getTime();
    const expireAt = new Date(`${endDate}T00:00:00+06:00`).getTime() + (1 + g) * 86400000;
    if (now > endAt && now < expireAt) renewLabel = bnDate(expireAt - 1);
  }

  // ---- offer ----
  const liveOffers = offers.filter(
    (o) =>
      new Date(`${o.startDate}T00:00:00+06:00`).getTime() <= now &&
      new Date(`${o.endDate}T23:59:59+06:00`).getTime() >= now
  );
  const offer = liveOffers[0];
  const offerText = offer ? `${offer.discountType === "percent" ? `${offer.discountValue}%` : `৳${offer.discountValue}`} ছাড়` : "";
  const offerEnd = offer ? bnDate(new Date(`${offer.endDate}T12:00:00+06:00`).getTime()) : "";
  const more = liveOffers.length > 1 ? ` +${liveOffers.length - 1}` : "";
  const leftSec = offer ? Math.max(Math.floor((new Date(`${offer.endDate}T23:59:59+06:00`).getTime() - now) / 1000), 0) : 0;
  const pad2 = (n) => String(n).padStart(2, "0");
  const timerText = `${Math.floor(leftSec / 86400)}d ${pad2(Math.floor((leftSec % 86400) / 3600))}:${pad2(Math.floor((leftSec % 3600) / 60))}:${pad2(leftSec % 60)}`;

  const renewBtn = renewLabel && (
    <button
      type="button"
      onClick={() => navigate("/subscription")}
      className={
        mobile
          ? "xl:hidden w-full flex items-center gap-2 px-3 py-1.5 bg-rose-50 border-b border-rose-200 text-left cursor-pointer"
          : "hidden xl:flex ml-1 items-center gap-2 max-w-[290px] pl-1 pr-1.5 py-0.5 rounded-xl bg-gradient-to-r from-amber-50 to-rose-50 border border-amber-200 hover:border-rose-300 transition text-left cursor-pointer"
      }
    >
      <span className="relative shrink-0 w-7 h-7 rounded-lg bg-rose-500 text-white flex items-center justify-center">
        <FaExclamationTriangle size={11} />
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 border border-white animate-pulse" />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className={`block text-[11.5px] font-bold text-rose-700 ${mobile ? "" : "truncate"}`}>
          স্যার, প্যাকেজের মেয়াদ শেষ হয়েছে
        </span>
        <span className={`block text-[10px] font-medium text-slate-600 ${mobile ? "" : "truncate"}`}>
          অনুগ্রহ করে {renewLabel} এর মধ্যে রিনিউ করুন
        </span>
      </span>
      <span className="shrink-0 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">রিনিউ</span>
    </button>
  );

  const offerBtn = offer && (
    <button
      type="button"
      onClick={() => navigate("/subscription")}
      title={offer.name}
      className={
        mobile
          ? "xl:hidden flex w-full min-w-0 items-center gap-1.5 pl-1 pr-1.5 py-0.5 rounded-xl bg-white border border-slate-200 text-left cursor-pointer"
          : "hidden xl:flex ml-1 shrink-0 items-center gap-2 pl-1 pr-2.5 py-0.5 rounded-xl bg-white border border-slate-200 hover:border-brand-300 hover:bg-brand-50 transition text-left cursor-pointer"
      }
    >
      <span className="shrink-0 w-7 h-7 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
        <FaGift size={12} />
      </span>
      {mobile ? (
        <span className="flex-1 min-w-0 flex items-center justify-between gap-1.5">
          <span className="min-w-0 leading-tight">
            <span className="block text-[10.5px] font-bold text-slate-800 truncate">অফার চলছে</span>
            <span className="block text-[9.5px] font-semibold text-rose-600 truncate tabular-nums">শেষ হতে: {timerText}</span>
          </span>
          <span className="shrink-0 px-2 py-0.5 rounded-full bg-brand-600 text-white text-[11px] font-extrabold">{offerText}{more}</span>
        </span>
      ) : (
        <span className="leading-tight">
          <span className="block text-[12px] font-extrabold text-brand-700 whitespace-nowrap">অফার · {offerText}{more}</span>
          <span className="block text-[10px] font-semibold text-slate-500 whitespace-nowrap tabular-nums">
            শেষ: {offerEnd} · <span className="text-rose-600">{timerText}</span>
          </span>
        </span>
      )}
    </button>
  );

  if (mobile) return (offerOnly ? offerBtn : renewBtn) || null;
  return (
    <>
      {renewBtn}
      {offerBtn}
    </>
  );
};

const Navbar = () => {
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draftFeatureOn, setDraftFeatureOn] = useState(false);

  useEffect(() => {
    const loadFeatures = () => {
      fetch(`http://localhost:5000/feature`)
        .then((res) => res.json())
        .then((data) => {
          const on = data?.saveDraft === true;
          setDraftFeatureOn(on);
          if (!on && isDraftEnabled()) setDraftEnabled(false);
        })
        .catch((error) => console.error("Error fetching features:", error));
    };

    loadFeatures();
    window.addEventListener("feature-change", loadFeatures);
    return () => window.removeEventListener("feature-change", loadFeatures);
  }, []);

  const [isAdmin] = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const { clientUser, clientLogout } = useClientAuth();
  const canCreateOrder = !clientUser?.isStaff || canAccessPath(clientUser?.permissions, "/create-order");
  const onLoginPage = location.pathname === "/login-client";
  const noticeData = useNoticeData(!!clientUser && !clientUser.isStaff && !onLoginPage);

  const axiosBrand = useAxiosClient();
  const [brand, setBrand] = useState({ businessName: "", logo: "", avatar: "" });
  const [brandReady, setBrandReady] = useState(false);
  useEffect(() => {
    if (!clientUser || onLoginPage) {
      setBrand({ businessName: "", logo: "", avatar: "" });
      setBrandReady(false);
      return;
    }
    const load = () =>
      axiosBrand
        .get("/client/me")
        .then((r) => {
          setBrand({ businessName: r.data?.businessName || "", logo: r.data?.logo || "", avatar: r.data?.avatar || "" });
          setBrandReady(true);
        })
        .catch(() => setBrandReady(true));
    load();
    window.addEventListener("focus", load);
    window.addEventListener("brand-change", load);
    const t = setInterval(load, 2 * 60000);
    return () => {
      window.removeEventListener("focus", load);
      window.removeEventListener("brand-change", load);
      clearInterval(t);
    };
    // eslint-disable-next-line
  }, [clientUser?._id, onLoginPage]);

  const handleLogout = async () => {
    if (document.activeElement) document.activeElement.blur();
    const result = await Swal.fire({
      title: "আপনি কি লগ আউট করতে চান?",
      text: "লগ আউট করলে আবার লগইন করতে হবে।",
      icon: "question",
      ...(!clientUser?.isStaff
        ? { input: "checkbox", inputValue: 0, inputPlaceholder: "সব device থেকে লগ আউট করতে চাই" }
        : {}),
      showCancelButton: true,
      confirmButtonText: "হ্যাঁ",
      cancelButtonText: "না",
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      focusCancel: true,
      width: 380,
      customClass: {
        popup: "!rounded-2xl",
        title: "!text-lg !font-bold !text-slate-800",
        htmlContainer: "!text-sm !text-slate-500",
        confirmButton: "!rounded-full !px-6 !text-sm !font-semibold",
        cancelButton: "!rounded-full !px-6 !text-sm !font-semibold",
      },
    });
    if (!result.isConfirmed) return;
    if (!clientUser?.isStaff && result.value === 1) {
      try {
        const token = localStorage.getItem("clientToken");
        await fetch("http://localhost:5000/client/logout-all", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (e) { }
    }
    await clientLogout();
    navigate("/login-client");
  };

  // মোবাইলের উপরের status bar এ software এর theme color
  useEffect(() => {
    const probe = document.createElement("div");
    probe.className = "bg-brand-600";
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    const hex = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", hex);
  }, []);

  const enter = !!clientUser && !onLoginPage;
  const hasSession = !!clientUser || !!localStorage.getItem("clientToken");
  const waitingBrand = hasSession && !onLoginPage && !brandReady;
  const showBrand = !waitingBrand;


  return (
    <>
      <style>{`
        @keyframes navLogoIn {
          from { opacity: 0; transform: translateX(-48px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes navNameIn {
          from { opacity: 0; transform: translateY(-28px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .nav-logo-in { animation: navLogoIn 0.8s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .nav-name-in { animation: navNameIn 0.8s cubic-bezier(0.22, 1, 0.36, 1) both; }
      `}</style>
      <div className="bg-white relative z-50">
        <div className="max-w-[1700px] mx-auto h-[60px] px-3 sm:px-5 flex items-center justify-between gap-3">

          {/* Left: menu + logo */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <NavLink to="/" aria-label="Go to Home" className="flex items-center gap-2">
              {!showBrand && (
                <>
                  <span className="h-8 w-8 rounded-md bg-slate-200 animate-pulse shrink-0" />
                  <span className="flex flex-col gap-1">
                    <span className="h-2.5 w-20 sm:w-24 rounded bg-slate-200 animate-pulse" />
                    <span className="h-2.5 w-14 sm:w-16 rounded bg-slate-200 animate-pulse" />
                  </span>
                </>
              )}
              {showBrand && (
                <>
                  <img
                    src={brand.logo || fav}
                    alt="Logo"
                    className={`h-9 w-9 rounded-md shrink-0 ${brand.logo ? "object-contain" : "object-cover"} ${enter ? "nav-logo-in" : ""}`}
                  />
                  <span className={enter ? "nav-name-in" : ""}>
                    {brand.businessName ? (
                      <BrandName name={brand.businessName} />
                    ) : (
                      <span className="flex flex-col items-center sm:items-start sm:flex-row sm:gap-1.5 leading-[1.05] sm:leading-none font-black text-brand-700 text-[13px] sm:text-[18px] tracking-tight">
                        <span>Squirrel</span>
                        <span className="text-center sm:text-left text-slate-800">Peace</span>
                      </span>
                    )}
                  </span>
                </>
              )}
            </NavLink>

            {clientUser && (
              <button
                type="button"
                onClick={() => setDrawerOpen(!drawerOpen)}
                aria-label={drawerOpen ? "Close Menu" : "Open Menu"}
                aria-expanded={drawerOpen}
                className={`drawer-toggle-btn hidden lg:flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 cursor-pointer ${drawerOpen
                  ? "bg-brand-100 text-brand-700 shadow-inner"
                  : "bg-brand-50 text-brand-700 hover:bg-brand-100 shadow-sm"
                  }`}
              >
                <span className="inline-flex">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <rect x="3" y="4" width="18" height="16" rx="3" />
                    <path d="M9 4v16" />
                    {drawerOpen ? <path d="M15 9l-3 3 3 3" /> : <path d="M13 9l3 3-3 3" />}
                  </svg>
                </span>
              </button>
            )}

            {clientUser && !onLoginPage && (
              <div className="hidden lg:block w-[230px] shrink-0 [&>*]:!w-full [&_input]:!h-9 [&_input]:!text-[13px]">
                <SearchMenu clientUser={clientUser} />
              </div>
            )}

            {clientUser && !clientUser.isStaff && !onLoginPage && <ClientNotice {...noticeData} />}

          </div>

          {/* Mobile offer (navbar এর ফাঁকা জায়গায়) */}
          {clientUser && !clientUser.isStaff && !onLoginPage && (
            <div className="flex-1 min-w-0 flex xl:hidden">
              <ClientNotice mobile offerOnly {...noticeData} />
            </div>
          )}

          {/* Right */}
          <div className="flex items-center gap-2 sm:gap-3">
            {draftFeatureOn && clientUser && !onLoginPage && <DraftToggle />}

            {clientUser && !onLoginPage && (
              <NavLink
                to="/create-order"
                className={`h-7 px-2.5 items-center gap-1 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-[12px] font-semibold transition ${canCreateOrder ? "hidden lg:inline-flex" : "hidden"}`}
              >
                <FaPlus className="text-[10px]" />
                <span className="hidden sm:inline">New Order</span>
                <span className="sm:hidden">Order</span>
              </NavLink>
            )}

            {clientUser && !onLoginPage && <NotificationBell />}

            {user && isAdmin && (
              <NavLink
                to="/admin-pages"
                title="Admin Dashboard"
                className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
              >
                <RiAdminFill className="text-lg" />
              </NavLink>
            )}

            {clientUser
              ? !onLoginPage && (
                <div className="dropdown dropdown-end hidden lg:block">
                  <div tabIndex={0} role="button" className="cursor-pointer rounded-full">
                    <ProfileAvatar name={clientUser.name} src={brand.avatar} />
                  </div>
                  <ProfileCard clientUser={clientUser} handleLogout={handleLogout} avatar={brand.avatar} />
                </div>
              )
              : null}
          </div>
        </div>
      </div>

      {clientUser && !clientUser.isStaff && !onLoginPage && <ClientNotice mobile {...noticeData} />}

      {clientUser && !onLoginPage && (
        <MobileBottomNav
          clientUser={clientUser}
          drawerOpen={drawerOpen}
          setDrawerOpen={setDrawerOpen}
          avatar={brand.avatar}
        />
      )}
      <Drawer
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
        clientUser={clientUser}
      />
    </>
  );
};

export default Navbar;