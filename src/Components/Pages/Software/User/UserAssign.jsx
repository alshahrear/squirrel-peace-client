import React, { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import { FaUserShield, FaSearch, FaSave, FaCheckDouble, FaEraser, FaUsers, FaTimes } from "react-icons/fa";
import { FiChevronDown } from "react-icons/fi";
import useAxiosClient from "../../../../hooks/useAxiosClient";
import { ACTIONS, PERMISSION_GROUPS, ALL_MODULES, hasAction } from "../../../../hooks/permissionConfig";
import { useClientAuth } from "../../../../hooks/ClientAuthContext";
import useCan from "../../../../hooks/useCan";

const ACTION_KEYS = ACTIONS.map((a) => a.key);

const snap = (p) =>
    JSON.stringify(
        ALL_MODULES.map((m) => [m.key, ACTION_KEYS.filter((a) => (p[m.key] || []).includes(a))]).filter((x) => x[1].length)
    );

const TriCheck = ({ checked, indeterminate, onChange, disabled, title }) => {
    const ref = useRef(null);
    useEffect(() => {
        if (ref.current) ref.current.indeterminate = !!indeterminate && !checked;
    }, [indeterminate, checked]);
    return (
        <input
            ref={ref}
            type="checkbox"
            checked={checked}
            onChange={onChange}
            disabled={disabled}
            title={title}
            className="h-5 w-5 accent-brand-600 cursor-pointer disabled:cursor-not-allowed"
        />
    );
};

const UserAssign = () => {
    const axiosClient = useAxiosClient();
    const [users, setUsers] = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [userSearch, setUserSearch] = useState("");
    const [selected, setSelected] = useState(null);
    const [perms, setPerms] = useState({});
    const [original, setOriginal] = useState(snap({}));
    const [loadingPerm, setLoadingPerm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [pageSearch, setPageSearch] = useState("");
    const reqRef = useRef(0);
    const [isNameOpen, setIsNameOpen] = useState(false);
    const nameFilterRef = useRef(null);

    useEffect(() => {
        const handleOutside = (event) => {
            if (nameFilterRef.current && !nameFilterRef.current.contains(event.target)) {
                setIsNameOpen(false);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, []);
    const permRef = useRef(null);

    const dirty = selected ? snap(perms) !== original : false;

    // staff নিজের যা নেই তা দিতে পারবে না (UX; backend আটকাবেই)
    const { clientUser } = useClientAuth();
    const { canEdit } = useCan("user_assign");
    const isStaff = clientUser?.isStaff === true;
    const isSelf = (u) =>
        isStaff &&
        !!u &&
        (String(u._id) === String(clientUser?._id) ||
            (u.email || "").toLowerCase() === (clientUser?.email || "").toLowerCase());
    const locked = !canEdit || isSelf(selected);
    const myCan = (key, action) => !isStaff || hasAction(clientUser?.permissions, key, action);
    const allowedActs = (key) => ACTION_KEYS.filter((a) => myCan(key, a));
    const modAny = (key) => allowedActs(key).length > 0;
    const allFull = (mods) => {
        const u = mods.filter((m) => modAny(m.key));
        return u.length > 0 && u.every((m) => isFull(m.key));
    };

    useEffect(() => {
        (async () => {
            try {
                const res = await axiosClient.get("/user");
                setUsers(Array.isArray(res.data) ? [...res.data].reverse() : []);
            } catch (e) {
                toast.error("Failed to load users");
            } finally {
                setLoadingUsers(false);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const warn = (e) => {
            if (!dirty) return;
            e.preventDefault();
            e.returnValue = "";
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    const filteredUsers = useMemo(() => {
        const s = userSearch.trim().toLowerCase();
        if (!s) return users;
        return users.filter(
            (u) =>
                u.name?.toLowerCase().includes(s) ||
                u.email?.toLowerCase().includes(s) ||
                u.phone?.toLowerCase().includes(s) ||
                u.role?.toLowerCase().includes(s)
        );
    }, [users, userSearch]);

    const nameSelected =
        !!userSearch && users.some((u) => (u.name || "").toLowerCase() === userSearch.trim().toLowerCase());
    const nameOptions = nameSelected ? users : filteredUsers;

    const selectUser = async (u) => {
        if (selected?._id === u._id) return;
        if (dirty) {
            const r = await Swal.fire({
                title: "Unsaved changes",
                text: "You have unsaved changes. Discard them and switch user?",
                icon: "warning",
                showCancelButton: true,
                confirmButtonColor: "#4f46e5",
                cancelButtonColor: "#f43f5e",
                confirmButtonText: "Discard & switch",
            });
            if (!r.isConfirmed) return;
        }
        const id = ++reqRef.current;
        setSelected(u);
        setPerms({});
        setOriginal(snap({}));
        setLoadingPerm(true);
        // mobile এ user বাছলে permission panel এ scroll
        if (window.innerWidth < 1024) {
            setTimeout(() => permRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
        }
        try {
            const res = await axiosClient.get(`/user-permission/${u._id}`);
            if (id !== reqRef.current) return;
            const p = res.data?.permissions || {};
            setPerms(p);
            setOriginal(snap(p));
        } catch (e) {
            if (id === reqRef.current) {
                toast.error(e?.response?.data?.message || "Failed to load permissions");
                setSelected(null);
            }
        } finally {
            if (id === reqRef.current) setLoadingPerm(false);
        }
    };

    const setModule = (key, acts) =>
        setPerms((prev) => {
            const next = { ...prev };
            if (!acts || acts.length === 0) delete next[key];
            else next[key] = ACTION_KEYS.filter((a) => acts.includes(a));
            return next;
        });

    const isFull = (key) => {
        const al = allowedActs(key);
        return al.length > 0 && al.every((a) => (perms[key] || []).includes(a));
    };

    const toggleFull = (key) => {
        if (locked) return;
        const al = allowedActs(key);
        if (!al.length) return;
        setModule(key, isFull(key) ? [] : al);
    };

    const toggleAction = (key, action) => {
        if (locked || !myCan(key, action)) return;
        const cur = new Set(perms[key] || []);
        if (cur.has(action)) {
            if (action === "get") cur.clear(); // View বন্ধ করলে বাকি সব বন্ধ
            else cur.delete(action);
        } else {
            cur.add(action);
            cur.add("get"); // Add/Edit/Delete দিলে View নিজে থেকে চালু
        }
        setModule(key, [...cur]);
    };

    const toggleGroup = (mods) => {
        if (locked) return;
        const usable = mods.filter((m) => modAny(m.key));
        const all = usable.length > 0 && usable.every((m) => isFull(m.key));
        setPerms((prev) => {
            const next = { ...prev };
            mods.forEach((m) => {
                if (all) delete next[m.key];
                else if (modAny(m.key)) next[m.key] = allowedActs(m.key);
            });
            return next;
        });
    };

    const setAll = (on) => {
        if (locked) return;
        const next = {};
        if (on) ALL_MODULES.forEach((m) => { if (modAny(m.key)) next[m.key] = allowedActs(m.key); });
        setPerms(next);
    };

    const handleSave = async () => {
        if (!selected || saving) return;
        if (locked) {
            toast.error(isSelf(selected) ? "নিজের permission বদলানো যাবে না!" : "আপনার Edit করার অনুমতি নেই!");
            return;
        }
        setSaving(true);
        try {
            const res = await axiosClient.put(`/user-permission/${selected._id}`, { permissions: perms });
            const saved = res.data?.permissions || perms;
            setPerms(saved);
            setOriginal(snap(saved));
            setUsers((prev) => prev.map((u) => (u._id === selected._id ? { ...u, permissions: saved } : u)));
            toast.success("Permissions saved successfully!");
        } catch (e) {
            toast.error(e?.response?.data?.message || "Failed to save permissions");
        } finally {
            setSaving(false);
        }
    };

    const assignedCount = Object.keys(perms).length;

    const visibleGroups = PERMISSION_GROUPS.map((g) => {
        const s = pageSearch.trim().toLowerCase();
        const mods = s
            ? g.modules.filter((m) => m.label.toLowerCase().includes(s) || g.label.toLowerCase().includes(s))
            : g.modules;
        return { ...g, mods };
    }).filter((g) => g.mods.length > 0);

    // sub-group (যেমন Inventory > Stock / Damage): যেসব module দেখা যাচ্ছে তাদের ভাগ করে
    const getSubs = (g) => {
        if (!g.subGroups) return null;
        const subs = g.subGroups
            .map((sg) => ({
                ...sg,
                mods: g.modules.slice(sg.from, sg.to).filter((m) => g.mods.includes(m)),
            }))
            .filter((sg) => sg.mods.length > 0);
        return subs.length ? subs : null;
    };

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-r from-indigo-600 to-pink-600 text-white rounded-2xl shadow-lg shadow-indigo-200">
                        <FaUserShield size={22} />
                    </div>
                    <div>
                        <h2 className="text-2xl font-extrabold bg-gradient-to-r from-indigo-600 to-pink-600 bg-clip-text text-transparent">
                            User Assign
                        </h2>
                        <p className="text-gray-500 text-sm mt-0.5">Select a user and choose which pages and actions they can access</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Users list */}
                    <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 h-fit lg:sticky lg:top-20">
                        <div className="flex items-center gap-2">
                            <FaUsers className="text-indigo-600" />
                            <h3 className="font-bold text-gray-800">Users</h3>
                            <span className="ml-auto px-2.5 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold rounded-full">
                                {users.length}
                            </span>
                        </div>
                        <div className="relative" ref={nameFilterRef}>
                            <label className="block text-slate-600 text-xs font-medium mb-1">Name</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="name"
                                    placeholder="Search or select user..."
                                    value={userSearch}
                                    onChange={(e) => {
                                        setUserSearch(e.target.value);
                                        setIsNameOpen(true);
                                    }}
                                    onFocus={() => setIsNameOpen(true)}
                                    autoComplete="off"
                                    className="w-full px-3 py-2 pr-14 text-sm rounded-xl border border-slate-300 bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none"
                                />
                                <FiChevronDown
                                    className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 transition-transform ${isNameOpen ? "rotate-180" : ""}`}
                                />
                                {userSearch && (
                                    <button
                                        type="button"
                                        aria-label="Clear name"
                                        onClick={() => {
                                            setUserSearch("");
                                            setIsNameOpen(false);
                                        }}
                                        className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                                    >
                                        <FaTimes size={12} />
                                    </button>
                                )}
                            </div>
                            {isNameOpen && (
                                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 max-h-60 overflow-y-auto">
                                    {nameOptions.length > 0 ? (
                                        nameOptions.map((u) => (
                                            <div
                                                key={u._id}
                                                onClick={() => {
                                                    setUserSearch(u.name || "");
                                                    setIsNameOpen(false);
                                                }}
                                                className="px-3 py-2 hover:bg-brand-50 cursor-pointer border-b border-slate-100 last:border-none"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-xs font-semibold text-slate-800 truncate">{u.name}</p>
                                                    {u.role && (
                                                        <span className="shrink-0 px-2 py-0.5 bg-brand-50 text-brand-700 rounded-full font-semibold text-[10px]">
                                                            {u.role}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                                    {u.phone ? `📞 ${u.phone}` : ""}{u.phone && u.email ? " | " : ""}{u.email ? `✉️ ${u.email}` : ""}
                                                </p>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="px-3 py-2 text-xs text-slate-400 text-center">No user found</div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="max-h-[240px] lg:max-h-[560px] overflow-y-auto space-y-2 pr-1">
                            {loadingUsers ? (
                                <div className="space-y-2" aria-busy="true">
                                    {[...Array(4)].map((_, i) => (
                                        <div key={i} className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
                                    ))}
                                </div>
                            ) : filteredUsers.length === 0 ? (
                                <p className="text-center text-sm text-gray-400 py-10">No users found</p>
                            ) : (
                                filteredUsers.map((u) => {
                                    const active = selected?._id === u._id;
                                    const count = Object.keys(u.permissions || {}).length;
                                    return (
                                        <button
                                            key={u._id}
                                            type="button"
                                            onClick={() => selectUser(u)}
                                            className={`w-full text-left px-3.5 py-3 rounded-2xl border transition cursor-pointer ${active
                                                ? "bg-gradient-to-r from-indigo-600 to-pink-600 text-white border-transparent shadow-lg shadow-indigo-200"
                                                : "bg-white hover:bg-indigo-50 border-gray-100 text-gray-800"
                                                }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-bold text-sm truncate">{u.name}</span>
                                                <span
                                                    className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${active ? "bg-white/25 text-white" : "bg-purple-100 text-purple-700"
                                                        }`}
                                                >
                                                    {u.role}
                                                </span>
                                            </div>
                                            <div className={`text-[11px] mt-1 truncate ${active ? "text-indigo-100" : "text-gray-500"}`}>{u.email}</div>
                                            <div className={`text-[11px] mt-1 flex items-center gap-2 ${active ? "text-indigo-100" : "text-gray-400"}`}>
                                                <span>{u.isActive ? "● Active" : "○ Inactive"}</span>
                                                <span>• {count} page{count === 1 ? "" : "s"} assigned</span>
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* Permissions */}
                    <div ref={permRef} className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 md:p-6 space-y-5 scroll-mt-20">
                        {!selected ? (
                            <div className="text-center py-24 text-gray-400">
                                <FaUserShield size={40} className="mx-auto mb-3 text-indigo-200" />
                                <p className="font-semibold">Select a user from the list to assign access</p>
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                                    <div>
                                        <h3 className="text-xl font-extrabold text-gray-800">{selected.name}</h3>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            {selected.email} • <span className="font-semibold text-purple-700">{selected.role}</span>
                                            {!selected.isActive && <span className="ml-2 text-rose-600 font-bold">(Inactive: cannot login)</span>}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="px-3 py-1 bg-indigo-50 border border-indigo-100 text-indigo-700 font-semibold text-xs rounded-full">
                                            {assignedCount} / {ALL_MODULES.length} pages
                                        </span>
                                        {dirty && (
                                            <span className="px-3 py-1 bg-amber-50 border border-amber-200 text-amber-700 font-semibold text-xs rounded-full">
                                                Unsaved
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-col sm:flex-row gap-3">
                                    <div className="relative flex-1">
                                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                                            <FaSearch size={13} />
                                        </span>
                                        <input
                                            type="text"
                                            value={pageSearch}
                                            onChange={(e) => setPageSearch(e.target.value)}
                                            placeholder="Search page..."
                                            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-gray-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none bg-gray-50/50"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setAll(true)}
                                        disabled={loadingPerm}
                                        className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white text-xs font-bold transition cursor-pointer"
                                    >
                                        <FaCheckDouble /> Full Access
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAll(false)}
                                        disabled={loadingPerm}
                                        className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white text-xs font-bold transition cursor-pointer"
                                    >
                                        <FaEraser /> Clear All
                                    </button>
                                </div>

                                {loadingPerm ? (
                                    <div className="space-y-3" aria-busy="true">
                                        {[...Array(5)].map((_, i) => (
                                            <div key={i} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {visibleGroups.map((g) => {
                                            const groupFull = allFull(g.mods);
                                            const groupSome = g.mods.some((m) => (perms[m.key] || []).length > 0);
                                            return (
                                                <div key={g.key} className="rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
                                                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_repeat(4,64px)] items-center gap-1 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-pink-600 text-white">
                                                        <label className="flex items-center gap-2.5 text-sm font-bold cursor-pointer">
                                                            <TriCheck
                                                                checked={groupFull}
                                                                indeterminate={groupSome}
                                                                onChange={() => toggleGroup(g.mods)}
                                                                disabled={locked || !g.mods.some((m) => modAny(m.key))}
                                                                title="Select whole group"
                                                            />
                                                            {g.label}
                                                        </label>
                                                        {ACTIONS.map((a) => (
                                                            <span key={a.key} className="hidden sm:block text-[10px] sm:text-[11px] font-bold uppercase text-center">
                                                                {a.label}
                                                            </span>
                                                        ))}
                                                    </div>

                                                    <div className="divide-y divide-gray-100">
                                                        {(getSubs(g) || [{ key: "_all", label: null, mods: g.mods }]).map((sg) => {
                                                            const sgFull = allFull(sg.mods);
                                                            const sgSome = sg.mods.some((m) => (perms[m.key] || []).length > 0);
                                                            return (
                                                                <div key={sg.key}>
                                                                    {sg.label && (
                                                                        <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-100">
                                                                            <label className="flex items-center gap-2.5 text-[13px] font-extrabold text-indigo-700 cursor-pointer">
                                                                                <TriCheck
                                                                                    checked={sgFull}
                                                                                    indeterminate={sgSome}
                                                                                    onChange={() => toggleGroup(sg.mods)}
                                                                                    disabled={locked || !sg.mods.some((m) => modAny(m.key))}
                                                                                    title={`Select whole ${sg.label}`}
                                                                                />
                                                                                {sg.label}
                                                                            </label>
                                                                        </div>
                                                                    )}
                                                                    <div className="divide-y divide-gray-100">
                                                                        {sg.mods.map((m) => {
                                                                            const cur = perms[m.key] || [];
                                                                            return (
                                                                                <div
                                                                                    key={m.key}
                                                                                    className={`grid grid-cols-1 sm:grid-cols-[1fr_repeat(4,64px)] items-center gap-2 sm:gap-1 py-3 sm:py-2.5 transition ${sg.label ? "pl-6 sm:pl-9 pr-4" : "px-4"} ${cur.length ? "bg-indigo-50/40" : "bg-white"}`}
                                                                                >
                                                                                    <label className="flex items-start gap-2.5 text-sm font-semibold text-gray-700 cursor-pointer min-w-0">
                                                                                        <TriCheck
                                                                                            checked={isFull(m.key)}
                                                                                            indeterminate={cur.length > 0}
                                                                                            onChange={() => toggleFull(m.key)}
                                                                                            disabled={locked || !modAny(m.key)}
                                                                                            title="Full access to this page"
                                                                                        />
                                                                                        <span className="break-words leading-snug min-w-0">{m.label}</span>
                                                                                    </label>
                                                                                    <div className="grid grid-cols-4 sm:contents gap-1 pl-8 sm:pl-0">
                                                                                        {ACTIONS.map((a) => (
                                                                                            <label key={a.key} className="flex sm:justify-center items-center gap-1.5 min-h-[36px] cursor-pointer">
                                                                                                <TriCheck
                                                                                                    checked={cur.includes(a.key)}
                                                                                                    onChange={() => toggleAction(m.key, a.key)}
                                                                                                    disabled={locked || !myCan(m.key, a.key)}
                                                                                                    title={a.label}
                                                                                                />
                                                                                                <span className="sm:hidden text-[11px] font-semibold text-slate-500">{a.label}</span>
                                                                                            </label>
                                                                                        ))}
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {visibleGroups.length === 0 && (
                                            <p className="text-center text-sm text-gray-400 py-10">No page found</p>
                                        )}
                                    </div>
                                )}

                                <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-5 md:-mx-6 -mb-4 sm:-mb-5 md:-mb-6 px-4 sm:px-5 md:px-6 py-3 bg-white/95 border-t border-slate-200 rounded-b-2xl flex justify-end">
                                    <button
                                        type="button"
                                        onClick={handleSave}
                                        disabled={saving || loadingPerm || !dirty}
                                        className="flex items-center justify-center gap-2 w-full sm:w-auto px-8 py-2.5 bg-brand-600 text-white font-semibold text-sm transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        <FaSave /> {saving ? "Saving..." : "Save Permissions"}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UserAssign;