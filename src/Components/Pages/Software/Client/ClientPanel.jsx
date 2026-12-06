import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { FaUsers, FaCrown, FaCommentDots, FaVideo, FaHourglassHalf, FaGift } from "react-icons/fa";
import ClientSubscriptionMessage from "./ClientSubscriptionMessage";
import ClientOffer from "./ClientOffer";
import TabBar from "../../../../hooks/TabBar";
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
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold inline-flex items-center justify-center">
                    {counts[t.key] > 99 ? "99+" : counts[t.key]}
                </span>
            </span>
        ) : t.label,
        active: tab === t.key,
        onClick: () => setSearchParams({ tab: t.key }, { replace: true }),
    }));

    return (
        <div>
            <TabBar tabs={tabs} />

            {tab === "client" && <Client />}

            {tab !== "client" && (
                <div className="min-h-screen p-3 sm:p-5 md:p-8">
                    <div className="max-w-7xl mx-auto">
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