import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaSearch, FaTimes } from "react-icons/fa";
import { PERMISSION_GROUPS, hasAction } from "../../../../hooks/permissionConfig";

const HIDDEN_KEYS = ["sales_delivery", "purchase_receive"];

const buildItems = (clientUser) => {
    const items = [];
    const routeCount = {};
    PERMISSION_GROUPS.forEach((g) =>
        g.modules.forEach((m) => {
            if (HIDDEN_KEYS.includes(m.key)) return;
            routeCount[m.routes[0]] = (routeCount[m.routes[0]] || 0) + 1;
        })
    );

    PERMISSION_GROUPS.forEach((g) => {
        if (clientUser?.isStaff && g.key === "users") return;
        g.modules.forEach((m, i) => {
            if (HIDDEN_KEYS.includes(m.key)) return;
            if (clientUser?.isStaff && !hasAction(clientUser.permissions, m.key, "get")) return;
            const sub = g.subGroups?.find((s) => i >= s.from && i < s.to);
            const path = m.routes[0];
            items.push({
                id: m.key,
                label: m.label,
                group: [g.label, sub?.label].filter(Boolean).join(" › "),
                to: routeCount[path] > 1 ? `${path}?tab=${m.key}` : path,
            });
        });
    });

    return items;
};

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const isSubseq = (n, h) => {
    let i = 0;
    for (const c of h) {
        if (c === n[i]) i++;
        if (i === n.length) break;
    }
    return i === n.length;
};

const lev = (a, b) => {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++)
        for (let j = 1; j <= b.length; j++)
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            );
    return dp[a.length][b.length];
};

const tokenMatch = (tok, words) => {
    const tol = tok.length >= 6 ? 2 : tok.length >= 4 ? 1 : 0;
    return words.some(
        (w) =>
            w.includes(tok) ||
            (tok.length >= 2 && tok[0] === w[0] && isSubseq(tok, w)) ||
            (tol > 0 && (lev(tok, w) <= tol || lev(tok, w.slice(0, tok.length)) <= tol))
    );
};

const fuzzyScore = (item, query) => {
    const words = `${item.label} ${item.group}`
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
    const tokens = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    if (tokens.length === 0) return 0;
    const joined = norm(item.label);
    const full = norm(`${item.label} ${item.group}`);
    const qn = norm(query);
    if (!qn) return 0;
    if (joined === qn) return 100;
    if (joined.startsWith(qn)) return 90;
    if (joined.includes(qn)) return 80;
    if (tokens.every((t) => tokenMatch(t, words))) return 70;
    if (full.includes(qn)) return 60;
    // purret -> Purchase Return (space ছাড়া, অক্ষর বাদ দিয়ে লিখলেও)
    if (qn.length >= 3 && qn[0] === joined[0] && isSubseq(qn, joined)) return 50;
    // বানান ভুল (purchse retrn)
    const tol = qn.length >= 8 ? 2 : qn.length >= 4 ? 1 : 0;
    if (tol > 0 && (lev(qn, joined) <= tol || lev(qn, joined.slice(0, qn.length)) <= tol)) return 40;
    return 0;
};

const SearchMenu = ({ clientUser, variant = "navbar", onSelect }) => {
    const navigate = useNavigate();
    const wrapRef = useRef(null);
    const keyNav = useRef(false);
    const [q, setQ] = useState("");
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);

    const items = useMemo(() => buildItems(clientUser), [clientUser]);

    const results = useMemo(() => {
        const t = q.trim().toLowerCase();
        if (!t) return items;
        return items
            .map((i) => ({ i, s: fuzzyScore(i, t) }))
            .filter((x) => x.s > 0)
            .sort((a, b) => b.s - a.s)
            .map((x) => x.i);
    }, [items, q]);

    const sections = useMemo(() => {
        const map = new Map();
        results.forEach((item, idx) => {
            if (!map.has(item.group)) map.set(item.group, []);
            map.get(item.group).push({ item, idx });
        });
        return Array.from(map.entries());
    }, [results]);

    useEffect(() => {
        const handler = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    useEffect(() => setActive(0), [q]);

    useEffect(() => {
        if (!keyNav.current) return;
        keyNav.current = false;
        wrapRef.current
            ?.querySelector(`[data-idx="${active}"]`)
            ?.scrollIntoView({ block: "nearest" });
    }, [active]);

    const go = (item) => {
        if (!item) return;
        navigate(item.to);
        setQ("");
        setOpen(false);
        onSelect?.();
    };

    const onKeyDown = (e) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            keyNav.current = true;
            setOpen(true);
            setActive((p) => Math.min(p + 1, results.length - 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            keyNav.current = true;
            setActive((p) => Math.max(p - 1, 0));
        } else if (e.key === "Enter") {
            e.preventDefault();
            if (open) go(results[active]);
        } else if (e.key === "Escape") {
            setOpen(false);
        }
    };

    const isDrawer = variant === "drawer";

    return (
        <>
        <style>{`
            @keyframes searchDropIn {
                from { opacity: 0; transform: translateY(-14px) scaleY(0.92); }
                to   { opacity: 1; transform: translateY(0) scaleY(1); }
            }
            .search-drop-in { animation: searchDropIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both; transform-origin: top; }
        `}</style>
        <div ref={wrapRef} className={`relative ${isDrawer ? "w-full" : "w-64 xl:w-80"}`}>
            <div className="relative">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400" />
                <input
                    type="text"
                    value={q}
                    onChange={(e) => {
                        setQ(e.target.value);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={onKeyDown}
                    placeholder="Search menu..."
                    className={`w-full pl-9 pr-8 rounded-full bg-slate-100 border border-transparent text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand-300 transition ${isDrawer ? "h-11 text-[15px]" : "h-9 text-sm"}`}
                />
                {q && (
                    <button
                        type="button"
                        onClick={() => setQ("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                        aria-label="Clear"
                    >
                        <FaTimes className="text-[12px]" />
                    </button>
                )}
            </div>

            {open && (
                <div
                    className={`search-drop-in ${isDrawer ? "mt-2" : "absolute left-0 top-full mt-2 w-80 z-50 shadow-lg"} max-h-[60vh] overflow-y-auto bg-white border border-slate-200 rounded-xl p-1.5`}
                >
                    {results.length === 0 ? (
                        <p className="px-3 py-3 text-sm text-slate-400">Nothing found</p>
                    ) : (
                        sections.map(([group, rows]) => (
                            <div key={group} className="mb-1.5 last:mb-0">
                                <p className="sticky top-0 bg-white px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-brand-700">
                                    {group}
                                </p>
                                {rows.map(({ item, idx }) => (
                                    <button
                                        key={item.id + item.to}
                                        data-idx={idx}
                                        type="button"
                                        onMouseEnter={() => setActive(idx)}
                                        onClick={() => go(item)}
                                        className={`w-full text-left px-3 py-2 rounded-lg cursor-pointer transition ${idx === active ? "bg-brand-50" : "hover:bg-slate-50"}`}
                                    >
                                        <p className="text-sm font-medium text-slate-700 truncate">{item.label}</p>
                                    </button>
                                ))}
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
        </>
    );
};

export default SearchMenu;