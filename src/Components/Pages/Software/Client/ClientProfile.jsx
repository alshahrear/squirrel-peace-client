import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import {
  FaUser,
  FaPhoneAlt,
  FaEnvelope,
  FaMapMarkerAlt,
  FaGlobe,
  FaToggleOn,
  FaArrowLeft,
  FaShieldAlt,
  FaLock,
  FaEye,
  FaEyeSlash,
  FaKey,
  FaSignOutAlt,
  FaHistory,
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
  FaSyncAlt,
  FaStore,
  FaImage,
  FaPen,
  FaTimes,
  FaWhatsapp,
  FaIdCard,
  FaUserEdit,
  FaSave,
  FaDownload,
} from "react-icons/fa";
import { useClientAuth } from "../../../../hooks/ClientAuthContext";
import { readLogoFile, readAvatarFile } from "../../../../hooks/logoImage";
import { enablePush, syncPush, disablePush } from "../../../../hooks/push";

const InfoCard = ({ icon, label, children, iconBg = "bg-brand-50 text-brand-600" }) => (
  <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3.5 flex items-center gap-3 transition hover:border-brand-200">
    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
      {icon}
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none mb-1">{label}</p>
      <div className="text-sm font-semibold text-slate-800 break-words">{children}</div>
    </div>
  </div>
);

const NA = () => <span className="text-slate-400 italic font-normal">N/A</span>;

const SectionTitle = ({ children }) => (
  <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
    <span className="w-1.5 h-5 bg-brand-600 rounded-full inline-block"></span>
    {children}
  </h2>
);

const Skeleton = () => (
  <div className="min-h-screen p-3 sm:p-5 md:p-8">
    <div className="max-w-5xl mx-auto space-y-4 animate-pulse">
      <div className="h-9 w-24 rounded-full bg-white/70"></div>
      <div className="h-40 rounded-3xl bg-white/70"></div>
      <div className="bg-white/70 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-16 rounded-2xl bg-slate-100"></div>
        ))}
      </div>
    </div>
  </div>
);

const EDIT_FIELDS = [
  { key: "businessName", label: "Business Name", icon: <FaStore size={14} />, max: 100 },
  { key: "name", label: "Full Name", icon: <FaUser size={14} />, max: 100, required: true },
  { key: "email", label: "Email", icon: <FaEnvelope size={14} />, max: 150, required: true, type: "email" },
  { key: "phone", label: "Phone", icon: <FaPhoneAlt size={14} />, max: 20, required: true, digits: true },
  { key: "whatsapp", label: "WhatsApp", icon: <FaWhatsapp size={15} />, max: 20, digits: true },
  { key: "address", label: "Address", icon: <FaMapMarkerAlt size={14} />, max: 300, required: true, full: true },
];

const editInputCls =
  "w-full pl-10 pr-3 py-2.5 text-base sm:text-sm rounded-xl border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition";

const EditProfileModal = ({ profile, onClose, onSaved }) => {
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [password, setPassword] = useState("");
  const [form, setForm] = useState(() =>
    Object.fromEntries(EDIT_FIELDS.map((f) => [f.key, profile[f.key] || ""]))
  );

  const emailChanged = form.email.trim().toLowerCase() !== String(profile.email || "").toLowerCase();

  useEffect(() => {
    const timer = setTimeout(() => setShow(true), 10);
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = oldOverflow;
    };
  }, []);

  const close = () => {
    setShow(false);
    setTimeout(onClose, 300);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (emailChanged && !password) {
      toast.error("Email বদলাতে current password দিন!");
      return;
    }
    setSaving(true);
    try {
      const token = localStorage.getItem("clientToken");
      const res = await fetch("http://localhost:5000/client/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...form, currentPassword: emailChanged ? password : "" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to update profile!");
        return;
      }
      onSaved(data.profile);
      toast.success("Profile updated!");
      close();
    } catch (error) {
      toast.error("Something went wrong. Try again!");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) close();
      }}
      className={`fixed inset-0 z-[9990] flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-4 transition-opacity duration-300 ${show ? "opacity-100" : "opacity-0"}`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit Profile"
        className={`w-full sm:max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl transition-all duration-300 ease-out ${show ? "translate-y-0 sm:scale-100" : "translate-y-full sm:translate-y-6 sm:scale-95"}`}
      >
        <div className="relative shrink-0 flex items-center gap-3 px-4 sm:px-6 py-4 bg-gradient-to-br from-brand-500 to-brand-800">
          <div className="w-11 h-11 shrink-0 rounded-2xl bg-white/20 border border-white/30 text-white flex items-center justify-center">
            <FaUserEdit size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">Edit Profile</h3>
            <p className="text-xs text-brand-100">আপনার তথ্য update করুন</p>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={saving}
            aria-label="Close"
            className="w-9 h-9 shrink-0 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer disabled:opacity-60"
          >
            <FaTimes size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {EDIT_FIELDS.map((f) => (
              <div key={f.key} className={f.full ? "sm:col-span-2" : ""}>
                <label htmlFor={`edit-${f.key}`} className="block text-xs font-semibold text-slate-600 mb-1">
                  {f.label} {f.required && <span className="text-rose-500">*</span>}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                    {f.icon}
                  </span>
                  <input
                    id={`edit-${f.key}`}
                    type={f.type || "text"}
                    inputMode={f.digits ? "numeric" : undefined}
                    value={form[f.key]}
                    onChange={(e) => {
                      const v = f.digits ? e.target.value.replace(/\D/g, "") : e.target.value;
                      setForm((prev) => ({ ...prev, [f.key]: v }));
                    }}
                    required={f.required}
                    maxLength={f.max}
                    placeholder={f.label}
                    className={editInputCls}
                  />
                </div>
              </div>
            ))}

            {emailChanged && (
              <div className="sm:col-span-2 rounded-2xl bg-amber-50 border border-amber-200 p-3">
                <label htmlFor="edit-password" className="block text-xs font-semibold text-amber-800 mb-1">
                  Email দিয়ে login হয়, তাই বদলাতে Current Password দিন
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                    <FaLock size={14} />
                  </span>
                  <input
                    id="edit-password"
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    maxLength={128}
                    autoComplete="current-password"
                    placeholder="Current password"
                    className={`${editInputCls} !pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-slate-400 cursor-pointer"
                  >
                    {showPw ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0 grid grid-cols-2 sm:flex sm:justify-end gap-2 sm:gap-3 px-4 sm:px-6 py-3 border-t border-slate-100 bg-slate-50">
            <button
              type="button"
              onClick={close}
              disabled={saving}
              className="min-h-[44px] px-6 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <FaSave size={13} /> {saving ? "Updating..." : "Update Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

const ClientProfile = () => {
  const navigate = useNavigate();
  const { clientUser, clientLogout } = useClientAuth();
  const [profile, setProfile] = useState(clientUser || null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  // ===== Phone notification =====
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    syncPush().then(setPushOn).catch(() => setPushOn(false));
  }, []);

  const togglePush = async () => {
    setPushBusy(true);
    try {
      if (pushOn) {
        await disablePush();
        setPushOn(false);
        toast.success("Phone notification বন্ধ হয়েছে!");
      } else {
        await enablePush();
        setPushOn(true);
        toast.success("Phone notification চালু হয়েছে!");
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setPushBusy(false);
    }
  };

  // ===== App install =====
  const [installed, setInstalled] = useState(
    () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true
  );

  useEffect(() => {
    const onInstalled = () => setInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  const handleInstall = async () => {
    const prompt = window.installPrompt;
    if (!prompt) {
      toast("অ্যাপটি আগে থেকে install থাকতে পারে, অথবা browser এর menu থেকে Install app চাপুন।");
      return;
    }
    prompt.prompt();
    await prompt.userChoice;
    window.installPrompt = null;
  };

  // ===== Profile photo =====
  const [avatarSaving, setAvatarSaving] = useState(false);

  const saveAvatar = async (avatar) => {
    setAvatarSaving(true);
    try {
      const token = localStorage.getItem("clientToken");
      const res = await fetch("http://localhost:5000/client/change-avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ avatar }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to update photo!");
        return;
      }
      setProfile((p) => ({ ...p, avatar }));
      window.dispatchEvent(new Event("brand-change"));
      toast.success(avatar ? "Profile photo updated!" : "Profile photo removed!");
    } catch (error) {
      toast.error("Something went wrong. Try again!");
    } finally {
      setAvatarSaving(false);
    }
  };

  const confirmRemoveAvatar = async () => {
    const result = await Swal.fire({
      title: "প্রোফাইল ছবি মুছে ফেলতে চান?",
      text: "ছবি মুছে ফেললে আগের মতো নামের অক্ষর দেখাবে।",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "হ্যাঁ",
      cancelButtonText: "না",
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      focusCancel: true,
      width: 360,
      customClass: {
        popup: "!rounded-2xl",
        title: "!text-lg !font-bold !text-slate-800",
        htmlContainer: "!text-sm !text-slate-500",
        confirmButton: "!rounded-full !px-6 !text-sm !font-semibold",
        cancelButton: "!rounded-full !px-6 !text-sm !font-semibold",
      },
    });
    if (!result.isConfirmed) return;
    await saveAvatar("");
  };

  const handleAvatarPick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const data = await readAvatarFile(f);
      await saveAvatar(data);
    } catch (err) {
      toast.error(err.message || "Photo upload failed");
    }
  };

  // ===== Business logo =====
  const [logoSaving, setLogoSaving] = useState(false);

  const saveLogo = async (logo) => {
    setLogoSaving(true);
    try {
      const token = localStorage.getItem("clientToken");
      const res = await fetch("http://localhost:5000/client/change-logo", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ logo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to update logo!");
        return;
      }
      setProfile((p) => ({ ...p, logo }));
      window.dispatchEvent(new Event("brand-change"));
      toast.success(logo ? "Logo updated!" : "Logo removed!");
    } catch (error) {
      toast.error("Something went wrong. Try again!");
    } finally {
      setLogoSaving(false);
    }
  };

  const handleLogoPick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const data = await readLogoFile(f);
      await saveLogo(data);
    } catch (err) {
      toast.error(err.message || "Logo upload failed");
    }
  };

  // ===== Change password =====
  const [showPwForm, setShowPwForm] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

  // ===== Login activity =====
  const [actOpen, setActOpen] = useState(false);
  const [actRows, setActRows] = useState([]);
  const [actLoading, setActLoading] = useState(false);
  const [actPage, setActPage] = useState(1);
  const ACT_PER_PAGE = 10;

  const loadActivity = async () => {
    setActLoading(true);
    try {
      const token = localStorage.getItem("clientToken");
      const res = await fetch("http://localhost:5000/client/login-activity", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => []);
      if (res.ok && Array.isArray(data)) setActRows(data);
      else toast.error(data.message || "Failed to load login activity!");
    } catch (error) {
      toast.error("Failed to load login activity!");
    } finally {
      setActLoading(false);
    }
  };

  const toggleActivity = () => {
    const next = !actOpen;
    setActOpen(next);
    if (next) {
      setActPage(1);
      loadActivity();
    }
  };

  const actTotalPages = Math.max(Math.ceil(actRows.length / ACT_PER_PAGE), 1);
  const actStart = (actPage - 1) * ACT_PER_PAGE;
  const actPageRows = actRows.slice(actStart, actStart + ACT_PER_PAGE);

  const handleActLogout = async (r) => {
    const result = await Swal.fire({
      title: "আপনি কি লগ আউট করাতে চান?",
      text: r.isDealer ? "আপনাকে লগ আউট করানো হবে।" : `${r.name} কে লগ আউট করানো হবে।`,
      icon: "question",
      ...(r.isDealer
        ? { input: "checkbox", inputValue: 0, inputPlaceholder: "সব device থেকে লগ আউট করতে চাই" }
        : {}),
      showCancelButton: true,
      confirmButtonText: "হ্যাঁ",
      cancelButtonText: "না",
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      focusCancel: true,
      width: 360,
      customClass: {
        popup: "!rounded-2xl",
        title: "!text-lg !font-bold !text-slate-800",
        htmlContainer: "!text-sm !text-slate-500",
        confirmButton: "!rounded-full !px-6 !text-sm !font-semibold",
        cancelButton: "!rounded-full !px-6 !text-sm !font-semibold",
      },
    });
    if (!result.isConfirmed) return;

    const token = localStorage.getItem("clientToken");
    try {
      if (r.isDealer) {
        if (result.value === 1) {
          await fetch("http://localhost:5000/client/logout-all", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          });
        }
        await clientLogout();
        navigate("/login-client", { replace: true });
        return;
      }
      const resp = await fetch(`http://localhost:5000/user/${r._id}/logout`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        setActRows((prev) =>
          prev.map((x) => (x._id === r._id ? { ...x, active: false, devices: [], deviceCount: 0 } : x))
        );
        toast.success("User logged out successfully!");
      } else {
        const errData = await resp.json().catch(() => ({}));
        toast.error(errData.message || "Failed to logout user!");
      }
    } catch (error) {
      toast.error("Server error!");
    }
  };

  const ActLogin = ({ r }) => (
    <button
      type="button"
      disabled={!r.active}
      onClick={() => r.active && handleActLogout(r)}
      title={r.active ? "Click to logout" : "Logged out"}
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${r.active
        ? "bg-emerald-50 text-emerald-700 hover:bg-rose-50 hover:text-rose-700 cursor-pointer transition-colors"
        : "bg-slate-100 text-slate-500 cursor-default"
        }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${r.active ? "bg-emerald-500" : "bg-slate-400"}`} />
      {r.active ? "Login" : "Logout"}
      {r.active && <FaSignOutAlt size={10} className="opacity-70" />}
    </button>
  );

  const ActDevices = ({ r }) =>
    r.deviceCount > 0 ? (
      <div className="text-xs font-semibold text-slate-700 space-y-0.5">
        {r.devices.map((d, i) => (
          <p key={i}>{d}</p>
        ))}
        <p className="text-brand-700 font-bold">({r.deviceCount})</p>
      </div>
    ) : (
      <span className="text-slate-400 text-xs">—</span>
    );

  const closePwForm = () => {
    setShowPwForm(false);
    setShowPw(false);
    setPw({ current: "", next: "", confirm: "" });
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!pw.current || !pw.next || !pw.confirm) {
      toast.error("All fields are required!");
      return;
    }
    if (!PASSWORD_RULE.test(pw.next)) {
      toast.error("Password must be 8-128 characters and include letters and numbers");
      return;
    }
    if (pw.next !== pw.confirm) {
      toast.error("New password and confirm password do not match!");
      return;
    }
    if (pw.current === pw.next) {
      toast.error("New password must be different from current password!");
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem("clientToken");
      const res = await fetch("http://localhost:5000/client/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: pw.current,
          newPassword: pw.next,
          confirmPassword: pw.confirm,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast.error(data.message || "Failed to update password!");
        setSaving(false);
        return;
      }

      toast.success("Password updated! Please login with your new password.");
      setPw({ current: "", next: "", confirm: "" });
      await clientLogout();
      navigate("/login-client", { replace: true });
    } catch (error) {
      console.error("Change password error:", error);
      toast.error("Something went wrong. Try again!");
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: "আপনি কি লগ আউট করতে চান?",
      text: "লগ আউট করলে আবার লগইন করতে হবে।",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "হ্যাঁ",
      cancelButtonText: "না",
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      focusCancel: true,
      width: 340,
      customClass: {
        popup: "!rounded-2xl",
        title: "!text-lg !font-bold !text-slate-800",
        htmlContainer: "!text-sm !text-slate-500",
        confirmButton: "!rounded-full !px-6 !text-sm !font-semibold",
        cancelButton: "!rounded-full !px-6 !text-sm !font-semibold",
      },
    });
    if (!result.isConfirmed) return;
    await clientLogout();
    navigate("/login-client", { replace: true });
  };

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const token = localStorage.getItem("clientToken");
        if (!token) {
          navigate("/login-client", { replace: true });
          return;
        }
        const res = await fetch("http://localhost:5000/client/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          navigate("/login-client", { replace: true });
          return;
        }
        const data = await res.json();
        if (data && data._id) setProfile(data);
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !profile) return <Skeleton />;
  if (!profile) return null;

  const initials = (profile.name || "C")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const pwInputCls =
    "w-full pl-10 pr-12 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition";

  return (
    <div className="min-h-screen p-3 sm:p-5 md:p-8">
      <div className="max-w-5xl mx-auto flex flex-col gap-4 sm:gap-5">
        {/* Back */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-white text-brand-700 text-xs font-bold border border-slate-200 hover:bg-brand-50 transition cursor-pointer"
        >
          <FaArrowLeft size={11} /> Back
        </button>

        {/* Hero */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 to-brand-800 px-5 py-7 sm:px-8 sm:py-9">
          <div className="absolute -top-14 -right-14 w-52 h-52 bg-white/10 rounded-full"></div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Log Out"
            className="lg:hidden absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-white text-rose-500 border border-rose-100 shadow-sm text-xs font-bold cursor-pointer active:scale-95 transition"
          >
            <FaSignOutAlt size={12} /> Log Out
          </button>
          {!installed && (
            <button
              type="button"
              onClick={handleInstall}
              aria-label="Install App"
              className="lg:hidden absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-white text-brand-700 border border-brand-100 shadow-sm text-xs font-bold cursor-pointer active:scale-95 transition"
            >
              <FaDownload size={12} /> Install App
            </button>
          )}
          <div className="absolute -bottom-20 -left-12 w-56 h-56 bg-white/10 rounded-full"></div>

          <div className="relative flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-center sm:text-left">
            <div className="relative shrink-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-white/20 border border-white/30 overflow-hidden flex items-center justify-center text-white text-2xl sm:text-3xl font-extrabold">
                {profile.avatar ? <img src={profile.avatar} alt="Profile" className="w-full h-full object-cover" /> : initials}
              </div>
              {!profile.isStaff && (
                <>
                  <label
                    title="Change photo"
                    className={`absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-white text-brand-700 shadow-md border border-slate-200 flex items-center justify-center cursor-pointer hover:bg-brand-50 active:scale-95 transition ${avatarSaving ? "opacity-60 pointer-events-none" : ""}`}
                  >
                    <FaPen size={11} />
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarPick} className="hidden" />
                  </label>
                  {profile.avatar && (
                    <button
                      type="button"
                      title="Remove photo"
                      disabled={avatarSaving}
                      onClick={confirmRemoveAvatar}
                      className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-white text-rose-500 shadow-md border border-slate-200 flex items-center justify-center cursor-pointer hover:bg-rose-50 active:scale-95 transition disabled:opacity-60"
                    >
                      <FaTimes size={10} />
                    </button>
                  )}
                </>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-3xl font-extrabold text-white break-words leading-tight">
                {profile.name}
              </h1>
              <p className="text-brand-100 text-sm mt-1">
                {profile.isStaff ? `${profile.role || "Staff"} • ${profile.dealerName || ""}` : "My Profile"}
                {profile.businessName ? ` • ${profile.businessName}` : ""}
              </p>
              <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                {profile.slug && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold">
                    <FaGlobe size={10} /> {profile.slug}.bashaybazar.com
                  </span>
                )}
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${profile.isActive ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                    }`}
                >
                  {profile.isActive ? "Active" : "Non-Active"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2 min-w-0">
              <span className="w-1.5 h-5 shrink-0 bg-brand-600 rounded-full inline-block"></span>
              Profile Information
            </h2>
            {!profile.isStaff && (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="shrink-0 inline-flex items-center gap-1.5 min-h-[38px] px-3 sm:px-4 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer active:scale-95 transition"
              >
                <FaUserEdit size={14} /> Edit Profile
              </button>
            )}
          </div>

          {editOpen && (
            <EditProfileModal
              profile={profile}
              onClose={() => setEditOpen(false)}
              onSaved={(updated) => {
                setProfile((p) => ({ ...p, ...updated }));
                window.dispatchEvent(new Event("brand-change"));
              }}
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InfoCard icon={<FaStore size={16} />} label="Business Name" iconBg="bg-indigo-50 text-indigo-600">
              {profile.businessName || <NA />}
            </InfoCard>
            <InfoCard icon={<FaUser size={16} />} label="Full Name">
              {profile.name || <NA />}
            </InfoCard>
            {(!profile.isStaff || profile.clientCode) && (
              <InfoCard icon={<FaIdCard size={16} />} label="Client ID" iconBg="bg-violet-50 text-violet-600">
                {profile.clientCode || <NA />}
              </InfoCard>
            )}
            <InfoCard icon={<FaEnvelope size={16} />} label="Email" iconBg="bg-sky-50 text-sky-600">
              {profile.email || <NA />}
            </InfoCard>
            <InfoCard icon={<FaPhoneAlt size={16} />} label="Phone" iconBg="bg-emerald-50 text-emerald-600">
              {profile.phone || <NA />}
            </InfoCard>
            {(!profile.isStaff || profile.whatsapp) && (
              <InfoCard icon={<FaWhatsapp size={18} />} label="WhatsApp" iconBg="bg-green-50 text-green-600">
                {profile.whatsapp ? (
                  <a
                    href={`https://wa.me/${profile.whatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-green-700"
                  >
                    {profile.whatsapp}
                  </a>
                ) : (
                  <NA />
                )}
              </InfoCard>
            )}
            <InfoCard icon={<FaMapMarkerAlt size={16} />} label="Address" iconBg="bg-rose-50 text-rose-600">
              {profile.address || <NA />}
            </InfoCard>
            <InfoCard icon={<FaGlobe size={16} />} label="Subdomain" iconBg="bg-amber-50 text-amber-600">
              {profile.slug ? `${profile.slug}.bashaybazar.com` : <NA />}
            </InfoCard>
            <InfoCard icon={<FaToggleOn size={16} />} label="Status" iconBg="bg-brand-50 text-brand-600">
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${profile.isActive ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                  }`}
              >
                {profile.isActive ? "Active" : "Non-Active"}
              </span>
            </InfoCard>
          </div>
        </div>

        {/* Log Out (mobile only, always last) */}
        <div className="hidden">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[46px] rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition"
          >
            Log Out
          </button>
        </div>

        <button
          type="button"
          onClick={togglePush}
          disabled={pushBusy}
          className={`lg:hidden min-h-[46px] rounded-2xl text-sm font-bold cursor-pointer disabled:opacity-60 ${pushOn ? "bg-rose-50 text-rose-600 border border-rose-200" : "bg-brand-600 text-white"}`}
        >
          {pushOn ? "🔕 এই ফোনে Notification বন্ধ করুন" : "🔔 এই ফোনে Notification চালু করুন"}
        </button>

        {/* Business Logo (dealer only) */}
        {!profile.isStaff && (
          <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
            <SectionTitle>Business Logo</SectionTitle>
            <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-20 h-20 shrink-0 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">
                {profile.logo ? (
                  <img src={profile.logo} alt="Logo" className="w-full h-full object-contain p-1" />
                ) : (
                  <FaImage size={24} className="text-slate-300" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className={`inline-flex items-center justify-center min-h-[40px] px-5 rounded-full bg-brand-600 text-white text-sm font-semibold cursor-pointer ${logoSaving ? "opacity-60 pointer-events-none" : ""}`}
                  >
                    {logoSaving ? "Saving..." : profile.logo ? "Change Logo" : "Upload Logo"}
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoPick} className="hidden" />
                  </label>
                  {profile.logo && (
                    <button
                      type="button"
                      disabled={logoSaving}
                      onClick={() => saveLogo("")}
                      className="inline-flex items-center justify-center min-h-[40px] px-5 rounded-full bg-rose-50 text-rose-600 text-sm font-semibold cursor-pointer disabled:opacity-60"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  PNG / JPG / WebP, সর্বোচ্চ 5MB। Recommended: 512×512 px (square)। ছবি নিজে থেকে ছোট (সর্বোচ্চ 256×256 px) হয়ে save হবে।
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Privacy and Security (dealer only) */}
        {!profile.isStaff && (
          <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
            <SectionTitle>Privacy and Security</SectionTitle>

            {!showPwForm ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-brand-50 text-brand-600">
                    <FaShieldAlt size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Password</p>
                    <p className="text-xs text-slate-500">
                      Change your account password. You will be logged out after the change.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPwForm(true)}
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] px-5 bg-brand-600 text-white text-sm font-semibold cursor-pointer"
                >
                  <FaKey size={12} /> Change Password
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleChangePassword}
                autoComplete="off"
                className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4"
              >
                {[
                  { key: "current", label: "Current Password", placeholder: "Enter current password", ac: "current-password" },
                  { key: "next", label: "New Password", placeholder: "Min 8 chars, letters & numbers", ac: "new-password" },
                  { key: "confirm", label: "Confirm New Password", placeholder: "Re-enter new password", ac: "new-password" },
                ].map((f) => (
                  <div key={f.key}>
                    <label htmlFor={`pw-${f.key}`} className="block text-xs font-medium text-slate-600 mb-1">
                      {f.label}
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                        <FaLock size={14} />
                      </span>
                      <input
                        id={`pw-${f.key}`}
                        type={showPw ? "text" : "password"}
                        value={pw[f.key]}
                        onChange={(e) => setPw((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        maxLength={128}
                        required
                        autoComplete={f.ac}
                        placeholder={f.placeholder}
                        className={pwInputCls}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw(!showPw)}
                        aria-label={showPw ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-slate-400 hover:text-brand-600 focus:outline-none"
                      >
                        {showPw ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                      </button>
                    </div>
                  </div>
                ))}

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1">
                  <button
                    type="button"
                    onClick={closePwForm}
                    disabled={saving}
                    className="min-h-[42px] px-5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className={`min-h-[42px] px-6 bg-brand-600 text-white text-sm font-semibold cursor-pointer ${saving ? "opacity-70 cursor-not-allowed" : ""
                      }`}
                  >
                    {saving ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Login Activity (dealer only) */}
        {!profile.isStaff && (
          <div className="bg-white/70 rounded-3xl border border-slate-200 p-4 sm:p-5">
            <button
              type="button"
              onClick={toggleActivity}
              aria-expanded={actOpen}
              className="w-full flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="text-base font-bold text-slate-800 flex items-center gap-2">
                <span className="w-1.5 h-5 bg-brand-600 rounded-full inline-block"></span>
                <FaHistory className="text-brand-600" size={14} /> Login Activity
              </span>
              <span className="flex items-center gap-2">
                {actOpen && (
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Refresh"
                    title="Refresh"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!actLoading) loadActivity();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !actLoading) {
                        e.stopPropagation();
                        loadActivity();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xl text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                  >
                    <FaSyncAlt size={11} className={actLoading ? "animate-spin" : ""} />
                    <span className="hidden sm:inline">Refresh</span>
                  </span>
                )}
                <FaChevronDown
                  size={13}
                  className={`text-slate-500 transition-transform ${actOpen ? "rotate-180" : ""}`}
                />
              </span>
            </button>

            {actOpen && (
              <div className="mt-4 space-y-3">
                {actLoading ? (
                  <div className="space-y-2" aria-busy="true">
                    {[...Array(4)].map((_, i) => (
                      <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : actRows.length === 0 ? (
                  <p className="text-center text-sm text-slate-400 py-8">No data found!</p>
                ) : (
                  <>
                    {/* Mobile cards */}
                    <div className="hidden space-y-2">
                      {actPageRows.map((r, i) => (
                        <div
                          key={r._id}
                          className={`rounded-xl border p-3 ${r.isDealer ? "bg-amber-50 border-amber-300" : "bg-white border-slate-200"
                            }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-800 truncate">
                                <span className="text-slate-400 mr-1">{actStart + i + 1}.</span>
                                {r.isDealer ? "👑 " : ""}
                                {r.name}
                              </p>
                              <span className="inline-block mt-1 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">
                                {r.role || "N/A"}
                              </span>
                            </div>
                            <ActLogin r={r} />
                          </div>
                          <div className="mt-2 flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 text-[11px] text-slate-600 space-y-0.5">
                              <p className="truncate">✉️ {r.email || "N/A"}</p>
                              <p>📞 {r.phone || "N/A"}</p>
                              <p>🌐 IP: {r.ip || "N/A"}</p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Device</p>
                              <ActDevices r={r} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="block overflow-x-auto rounded-xl border border-slate-200 bg-white">
                      <table className="w-full text-left text-xs border-collapse [&_td]:!align-middle [&_td]:whitespace-nowrap [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
                            <th className="py-3 px-4">#</th>
                            <th className="py-3 px-4">User</th>
                            <th className="py-3 px-4">IP</th>
                            <th className="py-3 px-4">Device</th>
                            <th className="py-3 px-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                          {actPageRows.map((r, i) => (
                            <tr key={r._id} className={r.isDealer ? "bg-amber-50" : "hover:bg-slate-50"}>
                              <td className="py-3 px-4 text-slate-400 font-semibold">{actStart + i + 1}</td>
                              <td className="py-3 px-4">
                                <p className="font-bold text-slate-800">
                                  {r.isDealer ? "👑 " : ""}
                                  {r.name}
                                </p>
                                <p className="text-xs text-slate-500">{r.email || "N/A"}</p>
                                <p className="text-xs text-slate-500">{r.phone || "N/A"}</p>
                                <span className="inline-block mt-1 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full text-[10px] font-bold">
                                  {r.role || "N/A"}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{r.ip || "N/A"}</td>
                              <td className="py-3 px-4">
                                <ActDevices r={r} />
                              </td>
                              <td className="py-3 px-4">
                                <ActLogin r={r} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-slate-500">
                        Page <b className="text-slate-700">{actPage}</b> of{" "}
                        <b className="text-slate-700">{actTotalPages}</b>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setActPage((p) => Math.max(p - 1, 1))}
                          disabled={actPage === 1}
                          className="inline-flex items-center gap-1 px-3 h-9 rounded-xl text-xs font-semibold border border-slate-300 bg-slate-50 text-slate-700 hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <FaChevronLeft size={10} /> Prev
                        </button>
                        <button
                          type="button"
                          onClick={() => setActPage((p) => Math.min(p + 1, actTotalPages))}
                          disabled={actPage === actTotalPages}
                          className="inline-flex items-center gap-1 px-3 h-9 rounded-xl text-xs font-semibold border border-slate-300 bg-slate-50 text-slate-700 hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Next <FaChevronRight size={10} />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientProfile;