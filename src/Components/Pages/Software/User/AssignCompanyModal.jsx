import React, { useEffect, useMemo, useState } from 'react';
import { FaBuilding, FaTimes, FaCheck, FaRedo, FaEye, FaUserPlus } from 'react-icons/fa';
import { Skeleton, Pager, labelCls, ComboBox } from '../Product/ProductUi';

const PER_PAGE = 30;
const keyOf = (name, phone) =>
    `${String(name || '').trim().toLowerCase()}|${String(phone || '').trim()}`;

const AssignCompanyModal = ({ user, onClose, onSaved, showToast }) => {
    const [companies, setCompanies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [nameSearch, setNameSearch] = useState('');
    const [contactFilter, setContactFilter] = useState('');
    const [page, setPage] = useState(1);
    const [tab, setTab] = useState('assign'); // 'assign' | 'view'
    const initialKeys = useMemo(
        () => (user.assignedCompanies || []).map((c) => keyOf(c.businessName, c.contactNumber)).sort().join('~'),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
    );
    const [selected, setSelected] = useState(() => {
        const m = new Map();
        (user.assignedCompanies || []).forEach((c) =>
            m.set(keyOf(c.businessName, c.contactNumber), {
                companyId: c.companyId || '',
                businessName: c.businessName,
                contactNumber: c.contactNumber || '',
            })
        );
        return m;
    });

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch('http://localhost:5000/company');
                const data = await res.json();
                setCompanies(Array.isArray(data) ? data : []);
            } catch (e) {
                showToast('Company load করা যায়নি!', 'error');
            } finally {
                setLoading(false);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && !saving && onClose();
        document.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [saving]);

    // View tab এ শুধু আগে database এ assign করা company গুলো দেখাবে
    const savedKeys = useMemo(
        () => new Set((user.assignedCompanies || []).map((c) => keyOf(c.businessName, c.contactNumber))),
        [user.assignedCompanies]
    );

    const filtered = useMemo(() => {
        const q = nameSearch.trim().toLowerCase();
        let base;
        if (tab === 'view') {
            const real = new Map(companies.map((c) => [keyOf(c.businessName, c.contactNumber), c]));
            base = (user.assignedCompanies || []).map((a) => {
                const k = keyOf(a.businessName, a.contactNumber);
                return real.get(k) || { _id: a.companyId || k, businessName: a.businessName, contactNumber: a.contactNumber || '' };
            });
        } else {
            base = [...companies];
        }
        return base
            .sort((a, b) => String(a.businessName || '').localeCompare(String(b.businessName || '')))
            .filter((c) => {
                if (
                    q &&
                    !String(c.businessName || '').toLowerCase().includes(q) &&
                    !String(c.contactNumber || '').toLowerCase().includes(q)
                )
                    return false;
                if (contactFilter && c.contactNumber && String(c.contactNumber) !== contactFilter) return false;
                return true;
            });
    }, [companies, nameSearch, contactFilter, tab, user.assignedCompanies]);

    // নাম exact মিললে (select করার পর) সব company দেখাবে, না মিললে টাইপ অনুযায়ী filter
    // Assign ও View দুই tab এই সব company API থেকে আসবে
    const companyOptions = useMemo(() => {
        const q = nameSearch.trim().toLowerCase();
        const exact =
            !!q && companies.some((c) => String(c.businessName || '').trim().toLowerCase() === q);
        return [...companies]
            .filter(
                (c) =>
                    exact ||
                    !q ||
                    String(c.businessName || '').toLowerCase().includes(q) ||
                    String(c.contactNumber || '').toLowerCase().includes(q)
            )
            .sort((a, b) => String(a.businessName || '').localeCompare(String(b.businessName || '')))
            .slice(0, 200)
            .map((c, i) => ({
                key: `${c._id || keyOf(c.businessName, c.contactNumber)}-${i}`,
                title: c.businessName || '',
                sub: c.contactNumber ? `📞 ${c.contactNumber}` : '',
                value: c.businessName || '',
                phone: c.contactNumber || '',
            }));
    }, [companies, nameSearch]);

    const switchTab = (t) => {
        setTab(t);
        setNameSearch('');
        setContactFilter('');
        setPage(1);
    };

    const totalPages = Math.ceil(filtered.length / PER_PAGE) || 1;
    const safePage = Math.min(page, totalPages);
    const rows = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);
    const allSelected =
        companies.length > 0 && companies.every((c) => selected.has(keyOf(c.businessName, c.contactNumber)));

    const pack = (c) => ({ companyId: c._id, businessName: c.businessName, contactNumber: c.contactNumber || '' });

    // আগের assign এর সাথে কোনো পরিবর্তন না হলে Assign button disabled থাকবে
    const hasChanged = [...selected.keys()].sort().join('~') !== initialKeys;

    const toggle = (c) => {
        const k = keyOf(c.businessName, c.contactNumber);
        setSelected((prev) => {
            const m = new Map(prev);
            if (m.has(k)) m.delete(k);
            else m.set(k, pack(c));
            return m;
        });
    };

    // সব company (সব page, database এর সব) select / unselect
    const toggleAll = () => {
        if (allSelected) {
            setSelected(new Map());
        } else {
            const m = new Map();
            companies.forEach((c) => m.set(keyOf(c.businessName, c.contactNumber), pack(c)));
            setSelected(m);
        }
    };

    const clearFilters = () => {
        setNameSearch('');
        setContactFilter('');
        setPage(1);
    };

    const handleAssign = async () => {
        if (saving || !hasChanged) return;
        setSaving(true);
        const list = [...selected.values()];
        try {
            const res = await fetch(`http://localhost:5000/user/${user._id}/companies`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ assignedCompanies: list }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                const saved = Array.isArray(data.assignedCompanies) ? data.assignedCompanies : list;
                showToast(`${saved.length} টি company assign হয়েছে!`, 'success');
                onSaved(user._id, saved);
                onClose();
            } else {
                showToast(data.message || 'Assign করা যায়নি!', 'error');
            }
        } catch (e) {
            showToast('Server error!', 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-slate-900/60 sm:p-4 overflow-x-hidden"
            onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Assign Company"
                className="flex flex-col w-full max-w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
            >
                <div className="flex items-start justify-between gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-slate-200">
                    <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
                            <FaBuilding className="text-brand-600 shrink-0" /> Assign Company
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            SR: <b className="text-slate-700">{user.name}</b> · এই SR শুধু নিচের company-র product দিয়ে order কাটতে পারবে
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Close"
                        className="w-10 h-10 shrink-0 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                    >
                        <FaTimes size={13} />
                    </button>
                </div>

                <div className="px-4 sm:px-6 pt-3">
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-slate-100">
                        <button
                            type="button"
                            onClick={() => switchTab('assign')}
                            aria-pressed={tab === 'assign'}
                            className={`inline-flex items-center justify-center gap-2 min-h-[40px] rounded-full text-sm font-semibold cursor-pointer transition-colors ${tab === 'assign' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <FaUserPlus size={13} /> Assign
                        </button>
                        <button
                            type="button"
                            onClick={() => switchTab('view')}
                            aria-pressed={tab === 'view'}
                            className={`inline-flex items-center justify-center gap-2 min-h-[40px] rounded-full text-sm font-semibold cursor-pointer transition-colors ${tab === 'view' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <FaEye size={13} /> View
                            <span className={`px-1.5 py-px rounded-full text-[10px] font-bold ${tab === 'view' ? 'bg-brand-100 text-brand-700' : 'bg-slate-200 text-slate-600'}`}>
                                {savedKeys.size}
                            </span>
                        </button>
                    </div>
                </div>

                <div className="px-4 sm:px-6 py-3 space-y-2.5 border-b border-slate-100">
                    <div className="min-w-0">
                        <label htmlFor="ac-name" className={labelCls}>Company</label>
                        <ComboBox
                            value={nameSearch}
                            placeholder="Search company..."
                            options={companyOptions}
                            onType={(v) => {
                                setNameSearch(v);
                                setContactFilter('');
                                setPage(1);
                            }}
                            onPick={(o) => {
                                setNameSearch(o.value);
                                setContactFilter(o.phone || '');
                                setPage(1);
                            }}
                            onClear={() => {
                                setNameSearch('');
                                setContactFilter('');
                                setPage(1);
                            }}
                            emptyText="No company found"
                        />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            {tab === 'assign' && (
                                <button
                                    type="button"
                                    onClick={toggleAll}
                                    disabled={companies.length === 0}
                                    className={`min-h-[36px] px-4 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-40 ${allSelected ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-brand-50 hover:text-brand-700'}`}
                                >
                                    {allSelected ? 'All Selected ✓' : 'All Select'}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full text-xs font-semibold bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 cursor-pointer"
                            >
                                <FaRedo size={10} /> Clear Filters
                            </button>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-bold">
                            {tab === 'assign'
                                ? `Selected: ${selected.size} / ${companies.length}`
                                : `Assigned: ${savedKeys.size}`}
                        </span>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-3 min-h-[200px]">
                    {loading ? (
                        <Skeleton rows={6} h="h-14" />
                    ) : rows.length === 0 ? (
                        <div className="text-center py-12 text-slate-400">
                            <FaBuilding size={30} className="mx-auto mb-2 opacity-40" />
                            <p className="text-sm font-medium">
                                {tab === 'view' && savedKeys.size === 0
                                    ? 'এই SR এর কোনো company assign করা নেই'
                                    : 'কোনো company পাওয়া যায়নি'}
                            </p>
                        </div>
                    ) : (
                        <ul className="space-y-1.5">
                            {rows.map((c) => {
                                const on = selected.has(keyOf(c.businessName, c.contactNumber));
                                if (tab === 'view') {
                                    return (
                                        <li key={c._id}>
                                            <div className="w-full flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 min-h-[52px]">
                                                <span className="w-8 h-8 shrink-0 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
                                                    <FaBuilding size={13} />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block text-sm font-bold text-slate-800 truncate">{c.businessName}</span>
                                                    <span className="block text-xs text-slate-500 truncate">📞 {c.contactNumber || 'N/A'}</span>
                                                </span>
                                            </div>
                                        </li>
                                    );
                                }
                                return (
                                    <li key={c._id}>
                                        <button
                                            type="button"
                                            onClick={() => toggle(c)}
                                            aria-pressed={on}
                                            className={`w-full flex items-center gap-3 text-left rounded-xl border px-3 py-2.5 min-h-[52px] cursor-pointer transition-colors ${on ? 'border-brand-400 bg-brand-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
                                        >
                                            <span
                                                className={`w-6 h-6 shrink-0 rounded-md flex items-center justify-center border ${on ? 'bg-brand-600 border-brand-600 text-white' : 'border-slate-300 bg-white text-transparent'}`}
                                            >
                                                <FaCheck size={11} />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-sm font-bold text-slate-800 truncate">{c.businessName}</span>
                                                <span className="block text-xs text-slate-500 truncate">
                                                    📞 {c.contactNumber || 'N/A'}
                                                    {c.contactName ? ` · ${c.contactName}` : ''}
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <div className="px-4 sm:px-6 py-3 border-t border-slate-200 bg-slate-50/70 space-y-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                    {filtered.length > PER_PAGE && (
                        <Pager page={safePage} total={totalPages} onChange={(n) => n >= 1 && n <= totalPages && setPage(n)} />
                    )}
                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="min-h-[44px] px-5 rounded-full text-sm font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                            {tab === 'view' ? 'Close' : 'Cancel'}
                        </button>
                        {tab === 'assign' && (
                            <button
                                type="button"
                                onClick={handleAssign}
                                disabled={saving || loading || !hasChanged}
                                title={!hasChanged ? 'কোনো পরিবর্তন করা হয়নি' : ''}
                                className="min-h-[44px] px-6 bg-brand-600 text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {saving ? 'Assigning...' : `Assign (${selected.size})`}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AssignCompanyModal;