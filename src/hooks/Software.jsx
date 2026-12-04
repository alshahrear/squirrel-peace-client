import { NavLink } from "react-router-dom";
import { Helmet } from "react-helmet";
import { useEffect, useState } from "react";
import { LuUsers, LuArrowRight, LuHeadset, LuMessageCircle, LuVideo } from "react-icons/lu";
import useAxiosSecure from "../hooks/useAxiosSecure";

const Software = () => {
    const axiosSecure = useAxiosSecure();
    const [counts, setCounts] = useState({ message: 0, meet: 0 });

    useEffect(() => {
        const load = async () => {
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
        load();
        const iv = setInterval(load, 20000);
        window.addEventListener("focus", load);
        return () => {
            clearInterval(iv);
            window.removeEventListener("focus", load);
        };
        // eslint-disable-next-line
    }, []);
    const cards = [
        { to: "/client", title: "Client", sub: "Dealers and their users", icon: LuUsers },
        { to: "/client-support", title: "Support", sub: "Client support requests", icon: LuHeadset },
    ];

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <Helmet>
                <title>Software - Bashay Bazar</title>
            </Helmet>

            <div className="max-w-screen-xl mx-auto">
                <div className="mb-6">
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Software Administration</h1>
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
                                {c.to === "/client-support" && (
                                    <span className="flex items-center gap-2 shrink-0">
                                        {[
                                            { key: "message", Ic: LuMessageCircle },
                                            { key: "meet", Ic: LuVideo },
                                        ].map(({ key, Ic }) => (
                                            <span
                                                key={key}
                                                className="relative w-9 h-9 flex items-center justify-center rounded-xl bg-brand-50 text-brand-600"
                                            >
                                                <Ic size={16} />
                                                {counts[key] > 0 && (
                                                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                                                        {counts[key] > 99 ? "99+" : counts[key]}
                                                    </span>
                                                )}
                                            </span>
                                        ))}
                                    </span>
                                )}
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