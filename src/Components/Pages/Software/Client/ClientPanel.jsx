import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { FaUsers, FaCrown, FaCommentDots, FaVideo, FaHourglassHalf, FaGift } from "react-icons/fa";
import ClientSubscriptionMessage from "./ClientSubscriptionMessage";
import ClientOffer from "./ClientOffer";
import useAxiosSecure from "../../../../hooks/useAxiosSecure";
import Client from "./Client";
import ClientSubscriptionProcess from "./ClientSubscriptionProcess";
import ClientSupportMessage from "./ClientSupportMessage";
import ClientSupportMeet from "./ClientSupportMeet";

const TABS = [
    { key: "client", label: "Client", icon: FaUsers },
    { key: "subscription", label: "Subscription Message", icon: FaCrown },
    { key: "process", label: "Subscription Process", icon: FaHourglassHalf },
    { key: "message", label: "Support Message", icon: FaCommentDots },
    { key: "meet", label: "Support Meet", icon: FaVideo },
    { key: "offer", label: "Offer", icon: FaGift },
];

// পুরনো /client-support link থেকে সঠিক tab এ পাঠানো
export const ClientSupportRedirect = () => {
    const [searchParams] = useSearchParams();
    const tab = searchParams.get("tab") === "meet" ? "meet" : "message";
    return <Navigate to={`/client-panel?tab=${tab}`} replace />;
};

const ClientPanel = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const urlTab = searchParams.get("tab");
    const tab = TABS.some((t) => t.key === urlTab) ? urlTab : "client";

    const axiosSecure = useAxiosSecure();
    const [counts, setCounts] = useState({ message: 0, meet: 0, subscription: 0, process: 0 });

    // Request status এর message ও Continue status এর meet গুনে আনা
    const loadCounts = async () => {
        try {
            const [m, mt, sb, pr] = await Promise.all([axiosSecure.get("/support"), axiosSecure.get("/meet"), axiosSecure.get("/subscription"), axiosSecure.get("/subscription/process")]);
            const msgs = Array.isArray(m.data) ? m.data : [];
            const meets = Array.isArray(mt.data) ? mt.data : [];
            const subs = Array.isArray(sb.data) ? sb.data : [];
            const procs = Array.isArray(pr.data) ? pr.data : [];
            setCounts({
                message: msgs.filter((x) => x.status !== "Solved").length,
                meet: meets.filter((x) => x.status !== "Close").length,
                subscription: subs.filter((x) => x.status !== "Approved" && x.status !== "Rejected").length,
                process: procs.filter((x) => x.status !== "Checked").length,
            });
        } catch (e) {
            console.error("Error loading support counts", e);
        }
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

    const tabs = TABS.map((t) => ({
        key: t.key,
        icon: t.icon,
        label: counts[t.key] > 0 ? (
            <span className="inline-flex items-center gap-1.5">
                {t.label}
                <span className="min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold inline-flex items-center justify-center">
                    {counts[t.key] > 99 ? "99+" : counts[t.key]}
                </span>
            </span>
        ) : t.label,
        active: tab === t.key,
        onClick: () => setSearchParams({ tab: t.key }, { replace: true }),
    }));

    return (
        <div>
            <div className="px-2 sm:px-3 md:px-4 pt-2 sm:pt-3 md:pt-4">
                <div className="max-w-[1600px] mx-auto">
                    <div className="bg-white rounded-2xl border border-slate-200 p-1 sm:p-1.5">
                        <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <div role="tablist" className="flex flex-nowrap gap-1 w-max md:flex-wrap md:w-auto md:gap-1.5">
                                {tabs.map((t) => {
                                    const Icon = t.icon;
                                    return (
                                        <button
                                            key={t.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={t.active}
                                            onClick={t.onClick}
                                            className={`h-8 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${t.active
                                                ? "bg-brand-600 border-brand-600 text-white shadow-sm"
                                                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-brand-700"
                                                }`}
                                        >
                                            <Icon size={12} className={t.active ? "text-white" : "text-slate-400"} />
                                            {t.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {tab === "client" && <Client />}

            {tab !== "client" && (
                <div className="min-h-screen p-2 sm:p-3 md:p-4">
                    <div className="max-w-[1600px] mx-auto">
                        {tab === "subscription" && <ClientSubscriptionMessage />}
                        {tab === "process" && <ClientSubscriptionProcess />}
                        {tab === "message" && <ClientSupportMessage />}
                        {tab === "meet" && <ClientSupportMeet />}
                        {tab === "offer" && <ClientOffer />}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ClientPanel;