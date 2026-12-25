import { NavLink } from "react-router-dom";
import { Helmet } from "react-helmet";
import { LuUsers, LuArrowRight } from "react-icons/lu";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import useAxiosSecure from "../hooks/useAxiosSecure";
import { enableAdminPush } from "../hooks/push";


const Software = () => {
    const cards = [
        { to: "/client", title: "Client", sub: "Dealers and their users", icon: LuUsers },
    ];

    const axiosSecure = useAxiosSecure();
    const [pushOn, setPushOn] = useState(window.Notification?.permission === "granted");

    useEffect(() => {
        if (window.Notification?.permission === "granted") enableAdminPush(axiosSecure).catch(() => { });
        // eslint-disable-next-line
    }, []);

    const turnOn = () =>
        enableAdminPush(axiosSecure)
            .then(() => { setPushOn(true); toast.success("Notification চালু হয়েছে"); })
            .catch((e) => toast.error(e.message));

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <Helmet>
                <title>Software - Bashay Bazar</title>
            </Helmet>

            <div className="max-w-screen-xl mx-auto">
                <div className="mb-6">
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Software Administration</h1>
                    {!pushOn && (
                        <button type="button" onClick={turnOn} className="mt-3 px-4 py-2 rounded-full bg-brand-600 text-white text-xs font-semibold cursor-pointer">
                            🔔 Notification চালু করুন
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    {cards.map((c) => {
                        const Icon = c.icon;
                        return (
                            <NavLink
                                key={c.to}
                                to={c.to}
                                className="group flex items-center gap-4 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                            >
                                <span className="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl bg-brand-50 text-brand-600 text-2xl">
                                    <Icon />
                                </span>
                                <span className="flex-1 min-w-0">
                                    <span className="block font-bold text-slate-800">{c.title}</span>
                                    <span className="block text-sm text-slate-500 truncate">{c.sub}</span>
                                </span>
                                <LuArrowRight className="text-slate-300 group-hover:text-brand-600 transition shrink-0" />
                            </NavLink>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default Software;