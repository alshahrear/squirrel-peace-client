import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import toast from "react-hot-toast";
import { FiRotateCcw } from "react-icons/fi";
import useAxiosClient from "./useAxiosClient";

const UNDO_MS = 5000;

// page বদলালেও যেন timer আর লুকানো item ঠিক থাকে, তাই component এর বাইরে রাখা
let hidden = new Set();
let waiting = 0; // কয়টা delete এখনো শেষ হয়নি
const listeners = new Set();

const subscribe = (cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
};
const getSnapshot = () => hidden;
const setHidden = (key, hide) => {
    const next = new Set(hidden);
    if (hide) next.add(key);
    else next.delete(key);
    hidden = next;
    listeners.forEach((l) => l());
};

// delete বাকি থাকা অবস্থায় tab বন্ধ / reload করলে browser সতর্ক করবে
if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", (e) => {
        if (waiting === 0) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

function UndoToast({ name, endsAt, onUndo }) {
    const [left, setLeft] = useState(() => Math.max(endsAt - Date.now(), 0));

    useEffect(() => {
        const i = setInterval(() => setLeft(Math.max(endsAt - Date.now(), 0)), 50);
        return () => clearInterval(i);
    }, [endsAt]);

    const circle = 2 * Math.PI * 9;

    return (
        <div
            style={{ pointerEvents: "auto", backgroundColor: "#ffffff", opacity: 1, border: "1px solid #e2e8f0", fontSize: "14px", boxShadow: "0 8px 24px rgba(15,23,42,.12)" }}
            onClick={(e) => e.stopPropagation()}
            className={`flex max-w-[92vw] items-center gap-2.5 rounded-2xl py-2 pl-3 pr-2`}
        >
            <span className="relative h-6 w-6 shrink-0">
                <svg viewBox="0 0 24 24" className="h-6 w-6 -rotate-90">
                    <circle cx="12" cy="12" r="9" fill="none" stroke="#e2e8f0" strokeWidth="2.5" />
                    <circle
                        cx="12" cy="12" r="9" fill="none" stroke="#e11d48" strokeWidth="2.5" strokeLinecap="round"
                        strokeDasharray={circle}
                        strokeDashoffset={circle * (1 - left / UNDO_MS)}
                    />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-slate-700">
                    {Math.ceil(left / 1000)}
                </span>
            </span>
            <span className="max-w-[140px] truncate text-slate-800">{name} deleted</span>
            <button
                type="button"
                onClick={onUndo}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-semibold text-emerald-700 hover:bg-emerald-50"
            >
                <FiRotateCcw size={13} /> Recovery
            </button>
        </div>
    );
}

// id      : item এর unique id
// name    : toast এ যে নাম দেখাবে
// request : আসল delete API call
const startDelete = async ({ id, name = "Item", request, onSuccess, errorMessage = "Failed to delete!" }, isUndoOn) => {
    const key = String(id);
    if (hidden.has(key)) return;

    waiting += 1;
    setHidden(key, true);

    // server এ আসল delete পাঠানো
    const send = async () => {
        try {
            const res = await request();
            onSuccess?.(res);
            return true;
        } catch (error) {
            // server delete না করলে item আবার ফিরে আসবে
            setHidden(key, false);
            toast.error(error?.response?.data?.message || errorMessage);
            return false;
        } finally {
            waiting -= 1;
        }
    };

    let undoOn = true;
    try {
        undoOn = await isUndoOn();
    } catch {
        undoOn = true; // setting জানা না গেলে Recovery সহ delete
    }

    // toggle OFF: আগের মতো সরাসরি delete
    if (!undoOn) {
        if (await send()) toast.success(`${name} deleted successfully!`);
        return;
    }

    const endsAt = Date.now() + UNDO_MS;
    const toastId = `undo-${key}-${endsAt}`;
    let finished = false;
    let timer = null;

    const undo = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        waiting -= 1;
        setHidden(key, false);
        setTimeout(() => toast.remove(toastId), 300); // একটু পরে সরবে, যাতে দ্বিতীয় tap নিচের বাটনে না পড়ে
        toast.success(`${name} recovered!`);
    };

    toast.custom(
        () => <UndoToast name={name} endsAt={endsAt} onUndo={undo} />,
        { id: toastId, duration: Infinity }
    );

    timer = setTimeout(() => {
        finished = true;
        toast.remove(toastId);
        send();
    }, UNDO_MS);
};

export default function useUndoDelete() {
    const axiosClient = useAxiosClient();
    const current = useSyncExternalStore(subscribe, getSnapshot);
    const isHidden = useCallback((id) => current.has(String(id)), [current]);

    const deleteWithUndo = (options) =>
        startDelete(options, async () => {
            const res = await axiosClient.get("/feature");
            return res.data?.deleteUndo !== false; // কখনো সেট না করলে ON
        });

    return { isHidden, deleteWithUndo };
}