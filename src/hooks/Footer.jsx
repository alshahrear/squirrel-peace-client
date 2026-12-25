import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaSignOutAlt, FaUser, FaUserShield } from "react-icons/fa";
import useAuth from "./useAuth";
import useAdmin from "./useAdmin";

const Footer = () => {
  const { user, logOut } = useAuth();
  const [isAdmin] = useAdmin();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [thanks, setThanks] = useState(false);
  const footerRef = useRef(null);
  const pressAt = useRef(0);
  const taps = useRef(0);
  const timer = useRef(null);
  const secretOn = !user && pathname === "/";

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleAdminLogout = () => {
    logOut().then(() => navigate("/"));
  };

  const startPress = (e) => {
    if (!secretOn || e.pointerType !== "touch") return;
    pressAt.current = Date.now();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const movePress = (e) => {
    if (!pressAt.current || Date.now() - pressAt.current < 500) return;
    if (e.clientX < footerRef.current.getBoundingClientRect().right - 60) return;
    pressAt.current = 0;
    taps.current = 0;
    setThanks(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setThanks(false), 5000);
  };

  const endPress = () => {
    pressAt.current = 0;
  };

  const tapYou = () => {
    taps.current += 1;
    if (taps.current >= 3) {
      clearTimeout(timer.current);
      setThanks(false);
      navigate("/burger");
    }
  };

  return (
    <footer ref={footerRef} className="mt-auto w-full px-3 sm:px-5 pb-3 pt-2">
      <div className="max-w-[1700px] mx-auto rounded-2xl border border-white/80 bg-white/70 px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px] text-slate-500">
        {thanks && secretOn ? (
          <p className="w-full text-center font-semibold text-brand-600 select-none">
            Thank{" "}
            <button
              type="button"
              onClick={tapYou}
              className="p-0 border-0 bg-transparent font-semibold text-brand-600 touch-manipulation"
            >
              You
            </button>
          </p>
        ) : (
          <p className="select-none">
            <span
              onPointerDown={startPress}
              onPointerMove={movePress}
              onPointerUp={endPress}
              onPointerCancel={endPress}
              onContextMenu={(e) => e.preventDefault()}
              className="inline-block p-2 -m-2 touch-none"
            >
              ©
            </span>{" "}
            {new Date().getFullYear()} All Rights Reserved. Powered by{" "}
            <span className="font-semibold text-brand-600">Bashay Bazar</span>
          </p>
        )}

        {user && (
          <div className="flex items-center gap-2">
            {isAdmin ? (
              <span title="Logged in as Admin" className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-brand-700 font-medium">
                <FaUserShield className="text-sm" /> Admin
              </span>
            ) : (
              <span title="Logged in as User" className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-slate-600 font-medium">
                <FaUser className="text-xs" /> User
              </span>
            )}
            <button
              onClick={handleAdminLogout}
              title="Logout"
              className="h-8 w-8 flex items-center justify-center rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <FaSignOutAlt className="text-sm" />
            </button>
          </div>
        )}
      </div>
    </footer>
  );
};

export default Footer;