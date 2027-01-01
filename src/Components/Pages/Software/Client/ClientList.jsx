import React, { useState, useEffect, useMemo, useRef } from 'react';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { FaEye, FaEdit, FaTrash, FaUsers, FaFilter, FaRedo, FaChevronDown, FaChevronLeft, FaChevronRight, FaMapMarkerAlt, FaTimes, FaPhoneAlt, FaEnvelope, FaStore } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import useAxiosSecure from '../../../../hooks/useAxiosSecure';
import { RowMenu, ComboBox, DateInput, inputCls, labelCls } from '../Product/ProductUi';

const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.title.toLowerCase() === s);
    return list
        .filter((o) => exact || !s || o.title.toLowerCase().includes(s) || String(o.sub || '').toLowerCase().includes(s))
        .slice(0, 100);
};

const copyText = async (text) => {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch (e) { /* fallback below */ }
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        ta.style.fontSize = '16px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
    } catch (e) {
        return false;
    }
};

const STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'true', label: 'Active' },
    { value: 'false', label: 'Non-Active' },
];

const LOGIN_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'yes', label: 'Logged In' },
    { value: 'no', label: 'Logged Out' },
];

const PLAN_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'smart', label: 'Smart Start' },
    { value: 'growth', label: 'Growth Pro' },
    { value: 'visionary', label: 'Visionary' },
];

const SUB_STATUS_OPTIONS = [
    { value: '', label: 'All' },
    { value: 'continue', label: 'Continue' },
    { value: 'over', label: 'Over' },
];

const SelectBox = ({ value, options, onChange, placeholder = 'All' }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        const h = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    const cur = options.find((o) => o.value === value);
    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={`${inputCls} flex items-center justify-between text-left cursor-pointer`}
            >
                <span className={value === '' ? 'text-slate-500' : 'text-slate-800'}>{cur ? cur.label : placeholder}</span>
                <FaChevronDown size={11} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="absolute z-[100] left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 max-h-60 overflow-y-auto">
                    {options.map((o) => (
                        <div
                            key={o.value}
                            onClick={() => {
                                onChange(o.value);
                                setOpen(false);
                            }}
                            className={`px-3 py-2.5 text-sm font-semibold cursor-pointer border-b border-slate-100 last:border-none hover:bg-brand-50 ${value === o.value ? 'bg-brand-50 text-brand-700' : 'text-slate-800'}`}
                        >
                            {o.label}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const AddressCell = ({ name, address, limit = 22, onView }) => {
    if (!address) return <span>N/A</span>;
    const long = address.length > limit;
    return (
        <span className="inline-flex items-center gap-1.5 max-w-full">
            <span className="truncate">{long ? `${address.slice(0, limit)}...` : address}</span>
            {long && (
                <button
                    type="button"
                    aria-label="View full address"
                    title="View full address"
                    onClick={() => onView({ name, address })}
                    className="shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer"
                >
                    <FaMapMarkerAlt size={10} />
                </button>
            )}
        </span>
    );
};

const SUB_PLAN_NAMES = { smart: 'Smart Start', growth: 'Growth Pro', visionary: 'Visionary' };

const fmtSubDate = (v) => {
    if (!v) return '-';
    const d = new Date(`${v}T00:00:00`);
    return isNaN(d) ? '-' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const getSubInfo = (c) => {
    const name = SUB_PLAN_NAMES[c.planId];
    if (!name || !c.startDate || !c.endDate) return { has: false };
    const expired = new Date(`${c.endDate}T23:59:59+06:00`) < new Date();
    const g = Number.isInteger(c.graceDays) && c.graceDays >= 0 ? c.graceDays : 7;
    const ed = new Date(`${c.endDate}T00:00:00`);
    ed.setDate(ed.getDate() + g);
    const exp = ed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    return { has: true, name, start: fmtSubDate(c.startDate), end: fmtSubDate(c.endDate), exp, expired };
};

const SubCell = ({ c }) => {
    const s = getSubInfo(c);
    if (!s.has) return <span className="text-xs text-slate-400">No package</span>;
    return (
        <div className="space-y-1">
            <div className="flex items-center justify-center gap-1.5">
                <span className="text-[13px] font-bold text-slate-800">{s.name}</span>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${s.expired ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    {s.expired ? 'Over' : 'Continue'}
                </span>
            </div>
            <p className={`text-[11px] font-semibold whitespace-nowrap ${s.expired ? 'text-rose-600' : 'text-slate-500'}`}>
                {s.start} → {s.end}
                <span className="block text-[10px] font-medium text-slate-400">Expire: {s.exp}</span>
            </p>
        </div>
    );
};

const StatusBadge = ({ active }) => (
    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
        {active ? 'Active' : 'Non-Active'}
    </span>
);

const ClientList = ({ onEdit, refreshTrigger }) => {
    const axiosSecure = useAxiosSecure();
    const navigate = useNavigate();
    const [clients, setClients] = useState([]);
    const [avatars, setAvatars] = useState({});
    useEffect(() => {
        axiosSecure.get('/client/avatars').then((r) => setAvatars(r.data || {})).catch(() => { });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshTrigger]);
    const [openDropdownId, setOpenDropdownId] = useState(null);
    const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
    const [loading, setLoading] = useState(true);
    const [filterOpen, setFilterOpen] = useState(false);
    const [addressModal, setAddressModal] = useState(null);
    const [avatarModal, setAvatarModal] = useState(null);
    const [avatarShow, setAvatarShow] = useState(false);

    const openAvatar = (c) => {
        setAvatarModal({
            name: c.name || '',
            src: avatars[c._id] || '',
            initials: String(c.name || 'C').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
        });
        requestAnimationFrame(() => requestAnimationFrame(() => setAvatarShow(true)));
    };
    const closeAvatar = () => {
        setAvatarShow(false);
        setTimeout(() => setAvatarModal(null), 220);
    };

    useEffect(() => {
        if (!avatarModal) return;
        const onKey = (e) => {
            if (e.key === 'Escape') closeAvatar();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [avatarModal]);

    const emptyFilters = { name: '', phone: '', email: '', address: '', status: '', login: '', subFrom: '', subTo: '', plan: '', subStatus: '' };
    const [filters, setFilters] = useState(emptyFilters);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const activeCount = Object.values(filters).filter((v) => v !== '').length;

    const handleFilterChange = (e) => {
        setFilters((p) => ({ ...p, [e.target.name]: e.target.value }));
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(emptyFilters);
        setCurrentPage(1);
    };

    // created date: createdAt na thakle (purono client) _id theke ber kora
    const getCreatedDate = (c) => {
        if (c.createdAt) {
            const d = new Date(c.createdAt);
            if (!isNaN(d)) return d;
        }
        if (c._id && /^[0-9a-fA-F]{24}$/.test(c._id)) return new Date(parseInt(c._id.substring(0, 8), 16) * 1000);
        return null;
    };
    const formatDate = (c) => {
        const d = getCreatedDate(c);
        return d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
    };

    const setF = (patch) => {
        setFilters((p) => ({ ...p, ...patch }));
        setCurrentPage(1);
    };

    const nameOptions = useMemo(
        () =>
            clients
                .map((c) => ({
                    key: `n-${c._id}`,
                    title: String(c.name || '').trim(),
                    sub: c.phone ? `📞 ${c.phone}` : '',
                    raw: { name: String(c.name || '').trim(), phone: c.phone || '' },
                }))
                .filter((o) => o.title),
        [clients]
    );

    const phoneOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        clients.forEach((c) => {
            const v = String(c.phone || '').trim();
            if (!v || seen.has(v)) return;
            seen.add(v);
            out.push({ key: `p-${c._id}`, title: v, sub: String(c.name || '').trim(), raw: { name: String(c.name || '').trim(), phone: v } });
        });
        return out;
    }, [clients]);

    const emailOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        clients.forEach((c) => {
            const v = String(c.email || '').trim();
            if (!v || seen.has(v.toLowerCase())) return;
            seen.add(v.toLowerCase());
            out.push({ key: `e-${c._id}`, title: v, sub: String(c.name || '').trim(), raw: v });
        });
        return out;
    }, [clients]);

    const addressOptions = useMemo(() => {
        const seen = new Set();
        const out = [];
        clients.forEach((c) => {
            const v = String(c.address || '').trim();
            if (!v || seen.has(v.toLowerCase())) return;
            seen.add(v.toLowerCase());
            out.push({
                key: `a-${c._id}`,
                title: v.length > 60 ? `${v.slice(0, 60)}...` : v,
                sub: String(c.name || '').trim(),
                raw: v,
            });
        });
        return out;
    }, [clients]);

    const summary = (() => {
        const t = { total: clients.length, staff: 0, withPkg: 0, active: 0, loggedIn: 0, continueCnt: 0, overCnt: 0, inactive: 0, loggedOut: 0, plans: { smart: 0, growth: 0, visionary: 0 } };
        clients.forEach((c) => {
            t.staff += Number(c.staffCount) || 0;
            if (c.isActive) t.active += 1;
            else t.inactive += 1;
            if (c.login === 'yes') t.loggedIn += 1;
            else t.loggedOut += 1;
            const si = getSubInfo(c);
            if (si.has) {
                t.withPkg += 1;
                if (t.plans[c.planId] !== undefined) t.plans[c.planId] += 1;
                if (si.expired) t.overCnt += 1;
                else t.continueCnt += 1;
            }
        });
        return t;
    })();

    const filteredClients = [...clients].reverse().filter((c) => {
        const has = (v, s) => String(v || '').toLowerCase().includes(s.toLowerCase());
        if (filters.name && !has(c.name, filters.name)) return false;
        if (filters.phone && !has(c.phone, filters.phone)) return false;
        if (filters.email && !has(c.email, filters.email)) return false;
        if (filters.address && !has(c.address, filters.address)) return false;
        if (filters.status !== '' && String(!!c.isActive) !== filters.status) return false;
        if (filters.login !== '' && (c.login === 'yes' ? 'yes' : 'no') !== filters.login) return false;
        if (filters.plan && c.planId !== filters.plan) return false;
        if (filters.subStatus) {
            const si = getSubInfo(c);
            if (!si.has) return false;
            if ((si.expired ? 'over' : 'continue') !== filters.subStatus) return false;
        }
        if (filters.subFrom || filters.subTo) {
            if (!c.startDate || !c.endDate) return false;
            if (filters.subFrom && c.endDate < filters.subFrom) return false;
            if (filters.subTo && c.startDate > filters.subTo) return false;
        }
        return true;
    });
    const totalPages = Math.ceil(filteredClients.length / itemsPerPage) || 1;
    const safePage = Math.min(currentPage, totalPages);
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentClients = filteredClients.slice(indexOfFirstItem, indexOfLastItem);
    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const fetchClients = async () => {
        try {
            const res = await axiosSecure.get(`/client?light=1&t=${Date.now()}`);
            setClients(res.data);
            setLoading(false);
        } catch (error) {
            console.error('Error fetching clients:', error);
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchClients();
        const handleFocus = () => fetchClients();
        window.addEventListener('focus', handleFocus);
        window.addEventListener('clientUserUpdated', fetchClients);
        const interval = setInterval(() => {
            if (document.visibilityState === 'visible') fetchClients();
        }, 30000);
        return () => {
            window.removeEventListener('focus', handleFocus);
            window.removeEventListener('clientUserUpdated', fetchClients);
            clearInterval(interval);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshTrigger]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!event.target.closest('.action-dropdown-container')) setOpenDropdownId(null);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (openDropdownId === null) return;
        const handleScroll = () => setOpenDropdownId(null);
        window.addEventListener('scroll', handleScroll, true);
        return () => window.removeEventListener('scroll', handleScroll, true);
    }, [openDropdownId]);

    const handleForceLogout = async (client) => {
        const result = await Swal.fire({
            title: 'Are you sure?',
            text: `Do you want to log out ${client.name || client.email}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#94a3b8',
            confirmButtonText: 'Yes, log out!',
        });
        if (!result.isConfirmed) return;
        try {
            await axiosSecure.patch(`/client/login-status/${client._id}`, { login: 'no' });
            toast.success('Client has been logged out successfully.');
            fetchClients();
        } catch (error) {
            console.error('Error logging out client:', error);
            toast.error('Something went wrong.');
        }
    };

    const handleDelete = (id) => {
        setOpenDropdownId(null);
        Swal.fire({
            title: 'Are you sure?',
            text: 'Enter admin password to delete this client!',
            icon: 'warning',
            input: 'password',
            inputPlaceholder: 'Admin password',
            inputAttributes: { autocomplete: 'off' },
            showCancelButton: true,
            showLoaderOnConfirm: true,
            allowOutsideClick: () => !Swal.isLoading(),
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#94a3b8',
            confirmButtonText: 'Yes, delete it!',
            preConfirm: async (password) => {
                if (!password) {
                    Swal.showValidationMessage('Please enter the password');
                    return false;
                }
                try {
                    const r = await axiosSecure.post('/users/verify-admin-password', { password });
                    return r.data.actionToken;
                } catch (err) {
                    Swal.showValidationMessage(err?.response?.data?.message || 'Incorrect password');
                    return false;
                }
            },
        }).then(async (result) => {
            if (result.isConfirmed && result.value) {
                try {
                    await axiosSecure.delete(`/client/${id}`, { headers: { 'x-action-token': result.value } });
                    toast.success('Client deleted successfully!');
                    fetchClients();
                } catch (error) {
                    console.error('Error deleting client:', error);
                    toast.error(error?.response?.data?.message || 'Could not delete client.');
                }
            }
        });
    };

    const menuItems = (c) => [
        { label: 'View Details', icon: <FaEye size={12} />, tone: 'emerald', onClick: () => navigate(`/client-details/${c._id}`) },
        { label: 'Edit', icon: <FaEdit size={12} />, onClick: () => onEdit(c) },
        { label: 'Delete', icon: <FaTrash size={12} />, tone: 'rose', onClick: () => handleDelete(c._id) },
    ];

    const LoginBadge = ({ client }) =>
        client.login === 'yes' ? (
            <button
                type="button"
                onClick={() => handleForceLogout(client)}
                title="Click to force logout"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold border-0 cursor-pointer transition"
            >
                <span className="w-1.5 h-1.5 rounded-full bg-current" /> Logged In
            </button>
        ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-current" /> Logged Out
            </span>
        );

    if (loading) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 animate-pulse">
                <div className="h-6 w-48 rounded bg-slate-200" />
                {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 rounded-xl bg-slate-100" />)}
            </div>
        );
    }

    return (
        <div className="bg-white rounded-2xl border border-slate-200 mb-6">
            {addressModal && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/30 p-4"
                    onClick={() => setAddressModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 sm:p-6 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 shrink-0 bg-brand-600 text-white rounded-xl flex items-center justify-center">
                                    <FaMapMarkerAlt size={16} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg font-bold text-slate-800">Address</h3>
                                    <p className="text-xs text-slate-500 truncate">{addressModal.name}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={() => setAddressModal(null)}
                                className="shrink-0 w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed break-words max-h-[50vh] overflow-y-auto">
                            {addressModal.address}
                        </div>
                        <button
                            type="button"
                            onClick={() => setAddressModal(null)}
                            className="w-full px-5 min-h-[44px] bg-brand-600 text-white text-sm font-semibold rounded-full cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
            {avatarModal && (
                <div
                    onClick={closeAvatar}
                    className={`fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4 transition-opacity duration-200 ease-out ${avatarShow ? 'opacity-100' : 'opacity-0'}`}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`flex flex-col items-center gap-4 transition-all duration-200 ease-out ${avatarShow ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-75 translate-y-3'}`}
                    >
                        <div className="w-[min(82vw,360px)] aspect-square rounded-3xl overflow-hidden bg-white shadow-2xl ring-4 ring-white/30 flex items-center justify-center">
                            {avatarModal.src ? (
                                <img src={avatarModal.src} alt={avatarModal.name} className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-7xl font-extrabold text-brand-600 bg-brand-50 w-full h-full flex items-center justify-center">
                                    {avatarModal.initials}
                                </span>
                            )}
                        </div>
                        <p className="text-white text-base sm:text-lg font-bold drop-shadow text-center">{avatarModal.name}</p>
                    </div>
                </div>
            )}
            {/* Header */}
            <div className="px-3 sm:px-5 py-3 flex items-center justify-between gap-3 border-b border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                        <FaUsers />
                    </span>
                    <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-bold text-slate-800">Client Directory</h2>
                        <p className="text-xs text-slate-500">Total clients: {clients.length}</p>
                    </div>
                </div>
            </div>

            {/* Summary */}
            <div className="px-3 sm:px-5 py-3 border-b border-slate-100 flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="bg-brand-50 text-brand-700 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Total Client: {summary.total} <span className="text-brand-500">(Staff: {summary.staff})</span>
                </span>
                <span className="bg-sky-50 text-sky-700 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Smart Start: {summary.plans.smart}
                </span>
                <span className="bg-lime-50 text-lime-700 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Growth Pro: {summary.plans.growth}
                </span>
                <span className="bg-violet-50 text-violet-700 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Visionary: {summary.plans.visionary}
                </span>
                <span className="bg-emerald-50 text-emerald-700 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Continue: {summary.continueCnt}
                </span>
                <span className="bg-rose-50 text-rose-700 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Over: {summary.overCnt}
                </span>
                <span className="bg-teal-50 text-teal-700 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Active: {summary.active}
                </span>
                <span className="bg-slate-100 text-slate-600 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Inactive: {summary.inactive}
                </span>
                <span className="bg-orange-50 text-orange-700 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Logged In: {summary.loggedIn}
                </span>
                <span className="bg-zinc-100 text-zinc-600 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    Logged Out: {summary.loggedOut}
                </span>
            </div>

            {/* Filters */}
            <div className="p-3 sm:p-4 border-b border-slate-100">
                <div className="flex items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => setFilterOpen((v) => !v)}
                        aria-expanded={filterOpen}
                        className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                    >
                        <FaFilter className="text-brand-600" size={13} />
                        Filter & Search
                        {activeCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                        )}
                        <span className="text-xs font-medium text-brand-600">{filterOpen ? 'Hide' : 'Show'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleClearFilters}
                        className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                        <FaRedo size={11} /> Clear
                    </button>
                </div>

                <div className={`${filterOpen ? 'grid' : 'hidden'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3 mt-4 pt-4 border-t border-slate-100`}>
                    <div>
                        <span className={labelCls}>Name</span>
                        <ComboBox
                            value={filters.name}
                            placeholder="Search or select name..."
                            options={matchOpts(nameOptions, filters.name)}
                            emptyText="No client found"
                            onType={(v) => setF({ name: v, phone: '' })}
                            onPick={(o) => setF({ name: o.raw.name, phone: o.raw.phone || '' })}
                            onClear={() => setF({ name: '', phone: '' })}
                        />
                    </div>
                    <div>
                        <span className={labelCls}>Phone</span>
                        <ComboBox
                            value={filters.phone}
                            placeholder="Search or select phone..."
                            options={matchOpts(phoneOptions, filters.phone)}
                            emptyText="No phone found"
                            onType={(v) => setF({ phone: v })}
                            onPick={(o) => setF({ name: o.raw.name, phone: o.raw.phone })}
                            onClear={() => setF({ phone: '' })}
                        />
                    </div>
                    <div>
                        <span className={labelCls}>Email</span>
                        <ComboBox
                            value={filters.email}
                            placeholder="Search or select email..."
                            options={matchOpts(emailOptions, filters.email)}
                            emptyText="No email found"
                            onType={(v) => setF({ email: v })}
                            onPick={(o) => setF({ email: o.raw })}
                            onClear={() => setF({ email: '' })}
                        />
                    </div>
                    <div>
                        <span className={labelCls}>Address</span>
                        <ComboBox
                            value={filters.address}
                            placeholder="Search or select address..."
                            options={matchOpts(addressOptions, filters.address)}
                            emptyText="No address found"
                            onType={(v) => setF({ address: v })}
                            onPick={(o) => setF({ address: o.raw })}
                            onClear={() => setF({ address: '' })}
                        />
                    </div>
                    <div>
                        <span className={labelCls}>Status</span>
                        <SelectBox value={filters.status} options={STATUS_OPTIONS} onChange={(v) => setF({ status: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Login</span>
                        <SelectBox value={filters.login} options={LOGIN_OPTIONS} onChange={(v) => setF({ login: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Package</span>
                        <SelectBox value={filters.plan} options={PLAN_OPTIONS} onChange={(v) => setF({ plan: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Subscription</span>
                        <SelectBox value={filters.subStatus} options={SUB_STATUS_OPTIONS} onChange={(v) => setF({ subStatus: v })} placeholder="All" />
                    </div>
                    <div>
                        <span className={labelCls}>Package Start Date</span>
                        <DateInput name="subFrom" value={filters.subFrom} onChange={(e) => setF({ subFrom: e.target.value })} placeholder="Start date" />
                    </div>
                    <div>
                        <span className={labelCls}>Package End Date</span>
                        <DateInput name="subTo" value={filters.subTo} onChange={(e) => setF({ subTo: e.target.value })} placeholder="End date" />
                    </div>
                </div>
            </div>

            {clients.length === 0 ? (
                <div className="text-center py-14 text-sm text-slate-400">No clients found in the database.</div>
            ) : currentClients.length === 0 ? (
                <div className="text-center py-14 text-sm text-slate-400">No clients match the filters!</div>
            ) : (
                <>
                    {/* Mobile: cards */}
                    <div className="hidden space-y-1.5">
                        {currentClients.map((client, index) => (
                            <div
                                key={client._id || index}
                                className="relative rounded-xl border border-slate-200 bg-white pl-3 pr-2 py-2 shadow-sm"
                            >
                                <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${client.isActive ? 'bg-brand-500' : 'bg-rose-400'}`} />
                                <div className="flex items-stretch gap-2">
                                    {/* Left: info */}
                                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                                        <p className="font-bold text-[13px] text-brand-700 truncate leading-tight">
                                            {client.name} <span className="text-slate-500 font-semibold">({(client.staffCount || 0) + 1})</span>
                                        </p>
                                        {client.businessName && (
                                            <p className="flex items-center gap-1 w-fit max-w-full px-2 py-px rounded-full bg-gradient-to-r from-brand-50 to-violet-50 border border-brand-100 text-[10.5px] font-bold text-brand-700 truncate">
                                                <FaStore size={9} className="shrink-0" />
                                                <span className="truncate">{client.businessName}</span>
                                            </p>
                                        )}
                                        <p className="text-[10.5px] text-slate-600 font-semibold leading-snug truncate">
                                            📞 {client.phone ? <a href={`tel:${client.phone}`} className="hover:text-brand-700">{client.phone}</a> : 'N/A'}
                                        </p>
                                        <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                            ✉️ {client.email || 'N/A'}
                                        </p>
                                        <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                            <span className="uppercase text-slate-400 font-bold">📍 </span>
                                            <AddressCell name={client.name} address={client.address} limit={20} onView={setAddressModal} />
                                        </p>
                                        <p className="text-[10px] text-slate-400 leading-snug truncate">
                                            <span className="uppercase font-bold">Created: </span>
                                            {formatDate(client) || 'N/A'}
                                        </p>
                                    </div>

                                    {/* Right: serial + actions, status, login */}
                                    <div className="shrink-0 w-[104px] flex flex-col items-end justify-between gap-1.5">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-[10px] font-bold text-slate-400">#{indexOfFirstItem + index + 1}</span>
                                            <RowMenu compact items={menuItems(client)} />
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                            <StatusBadge active={client.isActive} />
                                            <LoginBadge client={client} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* md+: table */}
                    <div className="block overflow-x-auto m-1.5 sm:m-3 rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs [&_td]:!align-middle [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                                    <th className="px-4 py-3 hidden md:table-cell">#</th>
                                    <th className="px-4 py-3">Profile</th>
                                    <th className="px-4 py-3">Name</th>
                                    <th className="px-4 py-3">Info</th>
                                    <th className="px-4 py-3 text-center">Subscription</th>
                                    <th className="px-4 py-3 text-center">Login</th>
                                    <th className="px-4 py-3 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {currentClients.map((client, index) => (
                                    <tr key={client._id || index} className={`transition-colors ${getSubInfo(client).expired ? 'bg-rose-50 hover:bg-rose-100/70' : 'hover:bg-slate-50/70'}`}>
                                        <td className="px-4 py-3 font-semibold text-slate-400 hidden md:table-cell">{indexOfFirstItem + index + 1}</td>
                                        <td className="px-4 py-3">
                                            <div className="relative inline-block">
                                                <button
                                                    type="button"
                                                    onClick={() => openAvatar(client)}
                                                    title="View photo"
                                                    className="w-14 h-14 rounded-full overflow-hidden bg-brand-50 text-brand-700 border-2 border-white ring-1 ring-slate-200 shadow-sm flex items-center justify-center text-base font-extrabold cursor-pointer p-0 transition-transform duration-200 hover:scale-105 hover:ring-brand-300"
                                                >
                                                    {avatars[client._id] ? (
                                                        <img src={avatars[client._id]} alt={client.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        String(client.name || 'C').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
                                                    )}
                                                </button>
                                                <span
                                                    title={client.isActive ? 'Active' : 'Non-Active'}
                                                    className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${client.isActive ? 'bg-emerald-500' : 'bg-orange-500'}`}
                                                />
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap font-bold text-slate-800">
                                            {client.name} <span className="text-brand-600 font-semibold">({(client.staffCount || 0) + 1})</span>
                                            {client.businessName && (
                                                <span className="mt-1 flex items-center gap-1.5 w-fit max-w-[220px] px-2.5 py-0.5 rounded-full bg-gradient-to-r from-brand-50 to-violet-50 border border-brand-100 text-[11px] font-bold text-brand-700">
                                                    <FaStore size={10} className="shrink-0" />
                                                    <span className="truncate">{client.businessName}</span>
                                                </span>
                                            )}
                                            {client.clientCode && (
                                                <button
                                                    type="button"
                                                    title="Click to copy ID"
                                                    onClick={async () => {
                                                        const ok = await copyText(client.clientCode);
                                                        if (ok) toast.success('Client ID copied!');
                                                        else toast.error('Copy failed!');
                                                    }}
                                                    className="mt-1 flex items-center gap-1 w-fit max-w-[220px] px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-brand-50 text-[11px] font-bold text-slate-600 hover:text-brand-700 border-0 cursor-pointer transition"
                                                >
                                                    <span className="text-slate-400">ID:</span>
                                                    <span className="truncate">{client.clientCode}</span>
                                                </button>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-600 max-w-[260px]">
                                            <div className="space-y-1 text-[13px]">
                                                {client.phone ? (
                                                    <a href={`tel:${client.phone}`} className="flex items-center gap-1.5 font-semibold text-slate-700 hover:text-brand-700 whitespace-nowrap">
                                                        <FaPhoneAlt size={10} className="text-slate-400" /> {client.phone}
                                                    </a>
                                                ) : (
                                                    <p className="flex items-center gap-1.5"><FaPhoneAlt size={10} className="text-slate-400" /> N/A</p>
                                                )}
                                                <p className="flex items-center gap-1.5 break-all text-xs text-slate-500">
                                                    <FaEnvelope size={10} className="text-slate-400 shrink-0" /> {client.email || 'N/A'}
                                                </p>
                                                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                                    <FaMapMarkerAlt size={10} className="text-slate-400 shrink-0" />
                                                    <AddressCell name={client.name} address={client.address} limit={24} onView={setAddressModal} />
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-center whitespace-nowrap">
                                            <SubCell c={client} />
                                        </td>
                                        <td className="px-4 py-3 text-center whitespace-nowrap">
                                            <LoginBadge client={client} />
                                            <p className="text-[11px] text-slate-400 mt-1">{formatDate(client)}</p>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <div className="relative inline-block action-dropdown-container">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        const z = window.matchMedia('(min-width: 768px)').matches ? 1 : 0.88;
                                                        setDropdownPos({ top: (rect.top - 8) / z, left: rect.right / z });
                                                        setOpenDropdownId(openDropdownId === client._id ? null : client._id);
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-semibold cursor-pointer transition"
                                                >
                                                    Select
                                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
                                                        className={`w-3.5 h-3.5 transition-transform duration-200 ${openDropdownId === client._id ? 'rotate-180' : ''}`}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                                                    </svg>
                                                </button>

                                                {openDropdownId === client._id && (
                                                    <div
                                                        style={{ top: dropdownPos.top, left: dropdownPos.left, transform: 'translate(-100%, -100%)' }}
                                                        className="fixed w-40 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-[9999] text-left"
                                                    >
                                                        <button type="button"
                                                            onClick={() => { setOpenDropdownId(null); navigate(`/client-details/${client._id}`); }}
                                                            className="w-full px-4 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer">
                                                            <FaEye size={12} /> View Details
                                                        </button>
                                                        <button type="button"
                                                            onClick={() => { setOpenDropdownId(null); onEdit(client); }}
                                                            className="w-full px-4 py-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer">
                                                            <FaEdit size={12} /> Edit
                                                        </button>
                                                        <button type="button"
                                                            onClick={() => handleDelete(client._id)}
                                                            className="w-full px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 bg-transparent border-0 cursor-pointer">
                                                            <FaTrash size={12} /> Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {clients.length > 0 && filteredClients.length > 0 && (
                <div className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row justify-between items-center gap-3 border-t border-slate-100">
                    <span className="text-xs text-slate-500 font-medium">
                        Page <span className="font-bold text-slate-700">{safePage}</span> of <span className="font-bold text-slate-700">{totalPages}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => handlePageChange(safePage - 1)} disabled={safePage === 1}
                            className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-full border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
                            <FaChevronLeft size={10} /> Prev
                        </button>
                        <div className="hidden sm:flex items-center gap-1">
                            {[...Array(totalPages)].map((_, i) => {
                                const n = i + 1;
                                if (n === 1 || n === totalPages || (n >= safePage - 1 && n <= safePage + 1)) {
                                    return (
                                        <button key={n} type="button" onClick={() => handlePageChange(n)}
                                            className={`w-9 h-9 rounded-full text-xs font-bold cursor-pointer border ${safePage === n
                                                ? 'bg-brand-600 text-white border-transparent'
                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>
                                            {n}
                                        </button>
                                    );
                                } else if (n === safePage - 2 || n === safePage + 2) {
                                    return <span key={n} className="text-slate-400 px-1">...</span>;
                                }
                                return null;
                            })}
                        </div>
                        <button type="button" onClick={() => handlePageChange(safePage + 1)} disabled={safePage === totalPages}
                            className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-full border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
                            Next <FaChevronRight size={10} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ClientList;