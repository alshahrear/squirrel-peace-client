import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaHeadset, FaCommentDots, FaVideo } from "react-icons/fa";
import ClientSupportMessage from "./ClientSupportMessage";
import ClientSupportMeet from "./ClientSupportMeet";
import useAxiosSecure from "../../../../hooks/useAxiosSecure";

const TABS = [
    { key: "message", label: "Message", icon: <FaCommentDots size={13} /> },
    { key: "meet", label: "Meet", icon: <FaVideo size={13} /> },
];

const ClientSupport = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const urlTab = searchParams.get("tab");
    const tab = TABS.some((t) => t.key === urlTab) ? urlTab : "message";
    const setTab = (key) => setSearchParams({ tab: key }, { replace: true });

    const axiosSecure = useAxiosSecure();
    const [counts, setCounts] = useState({ message: 0, meet: 0 });

    // Request status এর message ও Continue status এর meet গুনে আনা
    const loadCounts = async () => {
        try {
            const [m, mt] = await Promise.all([axiosSecure.get("/support"), axiosSecure.get("/meet")]);
            const msgs = Array.isArray(m.data) ? m.data : [];
            const meets = Array.isArray(mt.data) ? mt.data : [];
            setCounts({
                message: msgs.filter((x) => x.status !== "Solved").length,
                meet: meets.filter((x) => x.status !== "Close").length,
            });
        } catch (e) { }
    };

    useEffect(() => {
        loadCounts();
        const iv = setInterval(loadCounts, 20000);
        window.addEventListener("focus", loadCounts);

        // child tab এ কিছু বদলালে সাথে সাথে count update
        const onCount = (e) => setCounts((p) => ({ ...p, ...e.detail }));
        window.addEventListener("support-counts", onCount);
        return () => {
            clearInterval(iv);
            window.removeEventListener("focus", loadCounts);
            window.removeEventListener("support-counts", onCount);
        };
        // eslint-disable-next-line
    }, []);

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
                {/* Page title + tabs */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 shrink-0 flex items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                            <FaHeadset size={15} />
                        </span>
                        <h1 className="text-lg sm:text-xl font-bold text-slate-800">Client Support</h1>
                    </div>

                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 sm:w-72">
                        {TABS.map((t) => {
                            const active = tab === t.key;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setTab(t.key)}
                                    aria-pressed={active}
                                    className={`min-h-[36px] inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition cursor-pointer ${active
                                        ? "bg-white text-brand-700 shadow-sm"
                                        : "text-slate-500 hover:text-slate-700"
                                        }`}
                                >
                                    {t.icon}
                                    {t.label}
                                    {counts[t.key] > 0 && (
                                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold inline-flex items-center justify-center">
                                            {counts[t.key] > 99 ? "99+" : counts[t.key]}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Tab content */}
                {tab === "message" ? <ClientSupportMessage /> : <ClientSupportMeet />}
            </div>
        </div>
    );
};

export default ClientSupport;