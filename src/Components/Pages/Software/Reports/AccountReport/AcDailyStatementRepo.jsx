import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FaFilter, FaRedo, FaSyncAlt, FaClipboardList, FaChevronDown } from 'react-icons/fa';
import PrintButton, { WhatsAppButton } from '../Print/PrintButton';
import { FiUser, FiNavigation } from 'react-icons/fi';
import { inputCls, labelCls, DateInput, ComboBox } from '../../../Software/Product/ProductUi';

const API = 'http://localhost:5000';

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round(num(v) * 100) / 100;
const fmt = (v) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const has = (val, q) => String(val || '').toLowerCase().includes(String(q).toLowerCase());
const uniq = (arr) => [...new Set(arr.filter(Boolean))];

const getTodayInput = () => {
    const t = new Date();
    const p = (x) => String(x).padStart(2, '0');
    return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
};

// "06 Sep 2026" / "06/09/2026" / "2026-09-06" -> { y, m, d }
const parseYMD = (str) => {
    if (!str) return null;
    const part = String(str).split(',')[0].trim().replace('Sept', 'Sep');
    if (part.includes('/')) {
        const [d, m, y] = part.split('/').map(Number);
        return d && m && y ? { y, m, d } : null;
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(part)) {
        const [y, m, d] = part.slice(0, 10).split('-').map(Number);
        return { y, m, d };
    }
    const p = new Date(part);
    return isNaN(p) ? null : { y: p.getFullYear(), m: p.getMonth() + 1, d: p.getDate() };
};

const sameDay = (a, b) => !!a && !!b && a.y === b.y && a.m === b.m && a.d === b.d;

const TONES = {
    indigo: 'bg-indigo-50 text-indigo-700',
    rose: 'bg-rose-50 text-rose-600',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    gray: 'bg-slate-50 text-slate-400',
};

const chip = 'px-2 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap';

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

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

// নাম exact মিললে (select করার পর) সব option দেখাবে, না মিললে টাইপ অনুযায়ী filter
const matchOpts = (list, q) => {
    const s = String(q || '').toLowerCase();
    const exact = !!s && list.some((o) => o.value.toLowerCase() === s);
    return list.filter(
        (o) =>
            exact ||
            !s ||
            o.title.toLowerCase().includes(s) ||
            o.value.toLowerCase().includes(s) ||
            String(o.sub || '').toLowerCase().includes(s)
    );
};

// Desktop amount box
const AmtBox = ({ value, tone = 'gray', strong = false }) => (
    <div
        className={`block w-full px-1 py-1 rounded-md text-right tabular-nums text-[10px] lg:text-[11px] ${strong ? 'font-extrabold' : 'font-semibold'} ${num(value) === 0 ? TONES.gray : TONES[tone]}`}
    >
        {fmt(value)}
    </div>
);

// Mobile stat box
const Stat = ({ label, value, tone = 'gray', strong = false }) => (
    <div className={`rounded-md px-1.5 py-1 min-w-0 ${num(value) === 0 ? TONES.gray : TONES[tone]}`}>
        <p className="text-[8.5px] font-bold text-slate-500 uppercase leading-tight truncate">{label}</p>
        <p className={`text-[11.5px] leading-tight mt-0.5 tabular-nums whitespace-nowrap ${strong ? 'font-extrabold' : 'font-bold'}`}>৳{fmt(value)}</p>
    </div>
);

const RolePill = ({ role }) =>
    role ? (
        <span
            className={`inline-flex items-center px-1.5 py-px rounded-full text-[9.5px] font-bold whitespace-nowrap ${role === 'SR' ? 'bg-pink-50 text-pink-600' : 'bg-indigo-50 text-indigo-600'
                }`}
        >
            {role}
        </span>
    ) : null;

const AcDailyStatementRepo = () => {
    const EMPTY_FILTERS = {
        date: getTodayInput(),
        collectedByRole: '',
        collectedByUser: '',
        collectedByUserId: '',
        route: '',
    };
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [users, setUsers] = useState([]);
    const [sales, setSales] = useState([]);
    const [duePayments, setDuePayments] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damages, setDamages] = useState([]);
    const [routeExpenses, setRouteExpenses] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [roles, setRoles] = useState([]);

    const load = useCallback(async (manual = false) => {
        try {
            if (manual) setRefreshing(true);
            const [uRes, sRes, dRes, bRes, dmRes, reRes, rtRes] = await Promise.all([
                fetch(`${API}/user`),
                fetch(`${API}/sales`),
                fetch(`${API}/sales-due-payment`),
                fetch(`${API}/sales-bulk-return`),
                fetch(`${API}/sales-damage`),
                fetch(`${API}/routeExpense`),
                fetch(`${API}/route`),
            ]);
            const uData = await uRes.json().catch(() => []);
            const sData = await sRes.json().catch(() => []);
            const dData = await dRes.json().catch(() => []);
            const bData = await bRes.json().catch(() => []);
            const dmData = await dmRes.json().catch(() => []);
            const reData = await reRes.json().catch(() => []);
            const rtData = await rtRes.json().catch(() => []);
            setRoutes(Array.isArray(rtData) ? rtData : []);
            fetch(`${API}/userRole`)
                .then((r) => r.json())
                .then((d) => setRoles(Array.isArray(d) ? d : []))
                .catch(() => { });
            setUsers(Array.isArray(uData) ? uData : []);
            setSales(Array.isArray(sData) ? sData : []);
            setDuePayments(Array.isArray(dData) ? dData : []);
            setBulkReturns(Array.isArray(bData) ? bData : []);
            setDamages(Array.isArray(dmData) ? dmData : []);
            setRouteExpenses(Array.isArray(reData) ? reData : []);
        } catch (error) {
            console.error('Error fetching daily statement filter data:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const userLabel = (u) => `${u.name}${u.phone ? ` (${u.phone})` : ''}`;
    const userById = new Map(users.map((u) => [String(u._id), u]));
    const userByLabel = new Map(users.map((u) => [userLabel(u), u]));
    // id থাকলে id দিয়ে, না থাকলে (পুরনো record) নাম একজনের হলে তার label
    const labelOf = (id, name) => {
        const u = id ? userById.get(String(id)) : null;
        if (u) return userLabel(u);
        const same = name ? users.filter((x) => x.name === name) : [];
        return same.length === 1 ? userLabel(same[0]) : name || '';
    };
    const userMatch = (flt, id, name) => {
        if (!flt) return true;
        const u = userByLabel.get(flt);
        if (u) return id ? String(id) === String(u._id) : String(name || '') === u.name;
        return has(labelOf(id, name), flt);
    };
    // ---------- Options (database থেকে: সব delivery man / SR / route) ----------
    const collectedByRoleOptions = (() => {
        const out = [
            { value: '', label: 'All' },
            { value: 'Super Admin', label: 'Super Admin' },
        ];
        const seen = new Set(['superadmin']);
        roles.forEach((r) => {
            const name = String(r.role || '').trim();
            if (!name || seen.has(roleKey(name))) return;
            seen.add(roleKey(name));
            out.push({ value: name, label: name });
        });
        return out;
    })();

    const showCollectedUser = !!filters.collectedByRole && roleKey(filters.collectedByRole) !== 'superadmin';

    const collectedUserOptions = showCollectedUser
        ? users
            .filter((u) => roleKey(u.role) === roleKey(filters.collectedByRole) && String(u.name || '').trim())
            .map((u) => ({
                key: `cu-${u._id}`,
                title: u.name,
                sub: u.phone ? `📞 ${u.phone}` : '',
                value: userLabel(u),
                id: String(u._id),
            }))
        : [];

    const collectedMatch = (id, name, explicitRole) => {
        if (!filters.collectedByRole) return true;
        const u =
            (id ? userById.get(String(id)) : null) ||
            (name && users.filter((x) => x.name === name).length === 1 ? users.find((x) => x.name === name) : null);
        const rRole = explicitRole || u?.role || '';
        if (roleKey(filters.collectedByRole) === 'superadmin') return !u || roleKey(rRole) === 'superadmin';
        if (roleKey(rRole) !== roleKey(filters.collectedByRole)) return false;
        if (filters.collectedByUserId) {
            if (id) return String(id) === String(filters.collectedByUserId);
            return String(name || '') === String(userById.get(String(filters.collectedByUserId))?.name || '');
        }
        if (filters.collectedByUser) return has(labelOf(id, name), filters.collectedByUser);
        return true;
    };
    const routeOptions = (() => {
        const seen = new Set();
        const out = [];
        routes.forEach((r) => {
            if (r.isActive === false || r.status === 'Inactive') return;
            const name = String(r.routeName || r.name || '').trim();
            if (!name || seen.has(name.toLowerCase())) return;
            seen.add(name.toLowerCase());
            out.push({ key: `rt-${r._id || name}`, title: name, sub: '', value: name });
        });
        return out;
    })();

    const setFilter = (name, value) => setFilters((prev) => ({ ...prev, [name]: value }));
    const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
    const handleClearFilters = () => setFilters(EMPTY_FILTERS);
    const activeCount = Object.entries(filters).filter(([k, v]) => v && k !== 'collectedByUserId').length;

    // Sales amount = Receivable amount (Previous Get/Pay, Damage Adj, Bulk Return Adj bad diye)
    const getSalesAmount = (o) => {
        const payable = num(o.payableAmount ?? o.grandTotal);
        const prevAmt = num(o.previousBalanceAmount);
        const prevSigned = o.previousBalanceType === 'Due' ? prevAmt : o.previousBalanceType === 'Get' ? -prevAmt : 0;
        return Math.round((payable - prevSigned) * 100) / 100;
    };

    // Invoice Collection = delivery'r somoy customer ke joto tk dise (paidAmount)
    const getInvoiceColl = (o) => {
        const payable = num(o.payableAmount ?? o.grandTotal);
        if (payable < 0) return 0;
        const paid = num(o.paidAmount);
        if (o.previousBalanceType === 'Due' && num(o.previousBalanceAmount) > 0) {
            const invoiceDue = Math.max(payable - num(o.previousBalanceAmount), 0);
            return Math.round(Math.min(paid, invoiceDue) * 100) / 100;
        }
        return Math.round(paid * 100) / 100;
    };

    // Previous Get er joto tk ashole collect hoyeche -> Sales Get Collection
    const getPrevGetColl = (o) => {
        if (o.previousBalanceType !== 'Due') return 0;
        const prevAmt = num(o.previousBalanceAmount);
        if (prevAmt <= 0) return 0;
        const payable = num(o.payableAmount ?? o.grandTotal);
        if (payable < 0) return 0;
        const extra = Math.max(num(o.paidAmount) - getInvoiceColl(o), 0);
        return Math.round(Math.min(extra, prevAmt) * 100) / 100;
    };

    // Invoice Pay Collection = payable negative hole, ami joto tk dilam
    const getInvoicePayColl = (o) => {
        const payable = num(o.payableAmount ?? o.grandTotal);
        if (payable >= 0) return 0;
        return Math.round(num(o.paidAmount) * 100) / 100;
    };

    // Previous Pay er joto tk ashole ami dilam -> Sales Pay Collection
    const getPrevPayColl = (o) => {
        if (o.previousBalanceType !== 'Get') return 0;
        const prevAmt = num(o.previousBalanceAmount);
        if (prevAmt <= 0) return 0;
        const payable = num(o.payableAmount ?? o.grandTotal);
        if (payable < 0) return 0;
        return Math.round(prevAmt * 100) / 100;
    };

    // Bulk Return adjust portion
    const getBulkAdjPortion = (o) => {
        const returnAdj = num(o.returnAdjustmentAmount);
        if (returnAdj <= 0) return 0;
        const payable = num(o.payableAmount ?? o.grandTotal);
        const prevAmt = num(o.previousBalanceAmount);
        const prevSigned = o.previousBalanceType === 'Due' ? prevAmt : o.previousBalanceType === 'Get' ? -prevAmt : 0;
        const invoiceNet = payable - prevSigned;
        const invoiceBeforeReturn = Math.max(invoiceNet + returnAdj, 0);
        return Math.round(Math.min(returnAdj, invoiceBeforeReturn) * 100) / 100;
    };

    // Damage adjust portion
    const getDamageAdjPortion = (o) => {
        const damageAdj = num(o.damageAdjustmentAmount);
        if (damageAdj <= 0) return 0;
        const returnAdj = num(o.returnAdjustmentAmount);
        const payable = num(o.payableAmount ?? o.grandTotal);
        const prevAmt = num(o.previousBalanceAmount);
        const prevSigned = o.previousBalanceType === 'Due' ? prevAmt : o.previousBalanceType === 'Get' ? -prevAmt : 0;
        const invoiceNet = payable - prevSigned;
        const invoiceBeforeDamage = Math.max(invoiceNet + damageAdj + returnAdj, 0);
        return Math.round(Math.min(damageAdj, invoiceBeforeDamage) * 100) / 100;
    };

    const f = filters.date ? parseYMD(filters.date) : null;

    const matchedSales = sales.filter((o) => {
        if (o.directSales) return false;
        if (o.status !== 'Delivered') return false;
        if (filters.date && !sameDay(f, parseYMD(o.deliveryDate))) return false;
        if (!collectedMatch(o.deliveredById, o.deliveredBy, o.deliveredByRole)) return false;
        if (filters.route && !has(o.route, filters.route)) return false;
        return true;
    });

    const groupMap = new Map();
    const getGroup = (key, by, route) => {
        if (!groupMap.has(key)) {
            groupMap.set(key, {
                collectedBy: by,
                route,
                sales: 0,
                invoiceReturn: 0,
                bulkReturn: 0,
                damageReturn: 0,
                totalReturn: 0,
                invoiceColl: 0,
                invoicePayColl: 0,
                salesGetColl: 0,
                salesPayColl: 0,
                collTotal: 0,
                routeExpense: 0,
                netCollection: 0,
            });
        }
        return groupMap.get(key);
    };

    matchedSales.forEach((o) => {
        const by = o.deliveredBy ? labelOf(o.deliveredById, o.deliveredBy) : 'N/A';
        const route = o.route || 'N/A';
        const g = getGroup(`${by}|||${route}`, by, route);
        if (o.deliveredBy) g.role = 'DSR';
        g.sales += getSalesAmount(o);
        g.invoiceColl += getInvoiceColl(o);
        g.invoicePayColl += getInvoicePayColl(o);
        g.salesGetColl += getPrevGetColl(o);
        g.salesPayColl += getPrevPayColl(o);
        // Bulk / Damage adjustment আগেই invoice এ adjust হয়ে গেছে, তাই Sales Return এ ধরা হবে না
        g.totalReturn = g.invoiceReturn + g.bulkReturn + g.damageReturn;
        g.collTotal = g.invoiceColl + g.salesGetColl - g.invoicePayColl - g.salesPayColl;
    });

    const roleTag = (role) => {
        const k = roleKey(role);
        if (!k || k === 'deliveryman') return 'DSR';
        return k === 'superadmin' ? '' : role;
    };

    // Sales Due Payment (Get / Pay)
    const getDueType = (p) =>
        p?.type === 'Pay' || p?.status === 'Pay' || p?.paymentAccount?.dueType === 'Pay' ? 'Pay' : 'Get';

    const matchedDue = duePayments.filter((p) => {
        if (filters.date && !sameDay(f, parseYMD(p.date))) return false;
        if (filters.route) return false;
        if (!collectedMatch(p.collectedById || p.deliveredById || p.srId, p.collectedBy || p.deliveredBy || p.sr, p.collectedByRole)) return false;
        return true;
    });

    matchedDue.forEach((p) => {
        const cId = p.collectedById || p.deliveredById || p.srId || '';
        const by = labelOf(cId, p.collectedBy || p.deliveredBy || p.sr || 'Super Admin');
        const role = roleTag(p.collectedByRole || (p.sr ? 'SR' : p.deliveredBy ? 'Delivery Man' : 'Super Admin'));
        const g = getGroup(`${by}|||due|||${role}|||${cId}`, by, 'N/A');
        g.role = role;
        const amt = Math.round(num(p.amount) * 100) / 100;
        if (getDueType(p) === 'Pay') g.salesPayColl += amt;
        else g.salesGetColl += amt;
        g.collTotal = g.invoiceColl + g.salesGetColl - g.invoicePayColl - g.salesPayColl;
    });

    // Invoice Return (Sales Return payment)
    sales.forEach((o) => {
        if (o.directSales) return;
        (o.returnHistory || []).forEach((ret) => {
            const payAmt = Math.round(num(ret.payment?.amount) * 100) / 100;
            if (payAmt <= 0) return;
            if (!ret.collectedBy) return;
            if (filters.date && !sameDay(f, parseYMD(ret.returnDate))) return;
            if (!collectedMatch(ret.collectedById, ret.collectedBy, ret.collectedByRole)) return;
            if (filters.route && !has(o.route, filters.route)) return;

            const by = labelOf(ret.collectedById, ret.collectedBy);
            const route = o.route || 'N/A';
            const g = getGroup(`${by}|||${route}`, by, route);
            g.role = roleTag(ret.collectedByRole);
            g.invoiceReturn += payAmt;
            g.totalReturn = g.invoiceReturn + g.bulkReturn + g.damageReturn;
        });
    });

    // Bulk Return (Sales Bulk Return payment)
    bulkReturns.forEach((b) => {
        if (b.fromSales) return;
        const payAmt = Math.round(num(b.payment?.amount) * 100) / 100;
        if (payAmt <= 0) return;
        if (!b.collectedBy) return;
        if (filters.date && !sameDay(f, parseYMD(b.returnDate))) return;
        if (!collectedMatch(b.collectedById, b.collectedBy, b.collectedByRole)) return;
        if (filters.route) return;

        const by = labelOf(b.collectedById, b.collectedBy);
        const g = getGroup(`${by}|||bulk`, by, 'N/A');
        g.role = roleTag(b.collectedByRole);
        g.bulkReturn += payAmt;
        g.totalReturn = g.invoiceReturn + g.bulkReturn + g.damageReturn;
    });

    // Damage Return (Damage Add payment)
    damages.forEach((d) => {
        if (!d.customerId) return;
        const payAmt = Math.round(num(d.payment?.amount) * 100) / 100;
        if (payAmt <= 0) return;
        if (!d.collectedBy) return;
        if (filters.date && !sameDay(f, parseYMD(d.damageDate))) return;
        if (!collectedMatch(d.collectedById, d.collectedBy, d.collectedByRole)) return;
        if (filters.route) return;

        const by = labelOf(d.collectedById, d.collectedBy);
        const g = getGroup(`${by}|||damage`, by, 'N/A');
        g.role = roleTag(d.collectedByRole);
        g.damageReturn += payAmt;
        g.totalReturn = g.invoiceReturn + g.bulkReturn + g.damageReturn;
    });

    // Route Expense (Daily Statement Collection = Yes)
    routeExpenses.forEach((re) => {
        if (String(re.dailyStatementCollection || '').trim().toLowerCase() !== 'yes') return;
        if (!re.deliveredBy) return;
        const amt = Math.round(num(re.amount) * 100) / 100;
        if (amt <= 0) return;
        if (filters.date && !sameDay(f, parseYMD(re.date))) return;
        if (!collectedMatch(re.deliveredById, re.deliveredBy, re.deliveredByRole)) return;
        if (filters.route && !has(re.routeName, filters.route)) return;

        const by = labelOf(re.deliveredById, re.deliveredBy);
        const route = re.routeName || 'N/A';
        const g = getGroup(`${by}|||${route}`, by, route);
        g.role = roleTag(re.deliveredByRole);
        g.routeExpense += amt;
    });

    const rows = [...groupMap.values()]
        .map((r) => ({
            ...r,
            invoiceDue: r2(r.sales - r.invoiceColl),
            // Final Collection = (Net Collection - Total Return) - Route Expense
            netCollection: Math.round((r.collTotal - r.totalReturn - r.routeExpense) * 100) / 100,
        }))
        .sort((a, b) => a.collectedBy.localeCompare(b.collectedBy) || a.route.localeCompare(b.route));

    const totals = rows.reduce(
        (t, r) => ({
            sales: t.sales + r.sales,
            invoiceReturn: t.invoiceReturn + r.invoiceReturn,
            bulkReturn: t.bulkReturn + r.bulkReturn,
            damageReturn: t.damageReturn + r.damageReturn,
            totalReturn: t.totalReturn + r.totalReturn,
            invoiceColl: t.invoiceColl + r.invoiceColl,
            invoicePayColl: t.invoicePayColl + r.invoicePayColl,
            salesGetColl: t.salesGetColl + r.salesGetColl,
            salesPayColl: t.salesPayColl + r.salesPayColl,
            collTotal: t.collTotal + r.collTotal,
            routeExpense: t.routeExpense + r.routeExpense,
            netCollection: t.netCollection + r.netCollection,
        }),
        {
            sales: 0,
            invoiceReturn: 0,
            bulkReturn: 0,
            damageReturn: 0,
            totalReturn: 0,
            invoiceColl: 0,
            invoicePayColl: 0,
            salesGetColl: 0,
            salesPayColl: 0,
            collTotal: 0,
            routeExpense: 0,
            netCollection: 0,
        }
    );
    const totalInvoiceDue = r2(totals.sales - totals.invoiceColl);

    const thBase = 'px-1 py-2 text-[8.5px] lg:text-[9.5px] font-bold uppercase tracking-tight text-slate-600 border-r border-slate-200 last:border-r-0 break-words leading-tight';

    // Print: proti row ekta "block" (header + 3 ta section), sobar niche Totals block
    const dateLabel = filters.date
        ? new Date(`${filters.date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        : 'All Dates';
    const toPrint = (r, isTotal = false) => ({
        key: isTotal ? 'total' : `${r.collectedBy}|${r.route}`,
        isTotal,
        who: isTotal ? 'TOTALS' : `${r.collectedBy}${r.role ? ` (${r.role})` : ''}`,
        route: isTotal ? '' : r.route,
        sales: r.sales,
        invoiceDue: isTotal ? totalInvoiceDue : r.invoiceDue,
        invoiceColl: r.invoiceColl,
        invoicePayColl: r.invoicePayColl,
        salesGetColl: r.salesGetColl,
        salesPayColl: r.salesPayColl,
        collTotal: r.collTotal,
        invoiceReturn: r.invoiceReturn,
        bulkReturn: r.bulkReturn,
        damageReturn: r.damageReturn,
        totalReturn: r.totalReturn,
        routeExpense: r.routeExpense,
        netCollection: r.netCollection,
        dateLabel,
    });
    const printRows = rows.length ? [...rows.map((r) => toPrint(r)), toPrint(totals, true)] : [];

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <FaClipboardList size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 leading-tight">Daily Statement</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Collected By ও Route অনুযায়ী দৈনিক হিসাব</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => load(true)}
                            aria-label="Refresh"
                            className="h-9 w-9 sm:h-10 sm:w-auto sm:px-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                            <FaSyncAlt size={12} className={refreshing ? 'animate-spin' : ''} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                    </div>
                </div>

                {/* Filter */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            aria-expanded={showFilters}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" size={13} />
                            <span className="hidden sm:inline">Filter & Search</span>
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">{activeCount}</span>
                            )}
                            <span className="text-xs font-medium text-brand-600">{showFilters ? 'Hide' : 'Show'}</span>
                        </button>
                        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2 ml-auto">
                            <WhatsAppButton page="acDailyStatementReport" rows={printRows} disabled={loading} />
                            <PrintButton page="acDailyStatementReport" rows={printRows} disabled={loading} />
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>
                    </div>

                    <div className={`${showFilters ? 'block' : 'hidden'} mt-4 pt-4 border-t border-slate-100`}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3">
                            <div>
                                <span className={labelCls}>Date</span>
                                <DateInput name="date" value={filters.date} onChange={handleFilterChange} placeholder="Select date" />
                            </div>
                            <div>
                                <span className={labelCls}>Collected By</span>
                                <SelectBox
                                    value={filters.collectedByRole}
                                    options={collectedByRoleOptions}
                                    onChange={(v) =>
                                        setFilters((prev) => ({ ...prev, collectedByRole: v, collectedByUser: '', collectedByUserId: '' }))
                                    }
                                    placeholder="All"
                                />
                            </div>
                            {showCollectedUser && (
                                <div>
                                    <span className={labelCls}>{filters.collectedByRole} Name</span>
                                    <ComboBox
                                        value={filters.collectedByUser}
                                        placeholder={`Search or select ${filters.collectedByRole}...`}
                                        options={matchOpts(collectedUserOptions, filters.collectedByUser)}
                                        emptyText={`No ${filters.collectedByRole} found`}
                                        onType={(v) => setFilters((prev) => ({ ...prev, collectedByUser: v, collectedByUserId: '' }))}
                                        onPick={(o) => setFilters((prev) => ({ ...prev, collectedByUser: o.value, collectedByUserId: o.id }))}
                                        onClear={() => setFilters((prev) => ({ ...prev, collectedByUser: '', collectedByUserId: '' }))}
                                    />
                                </div>
                            )}
                            <div>
                                <span className={labelCls}>Route</span>
                                <ComboBox
                                    value={filters.route}
                                    placeholder="Search or select route..."
                                    options={matchOpts(routeOptions, filters.route)}
                                    emptyText="No route found"
                                    onType={(v) => setFilter('route', v)}
                                    onPick={(o) => setFilter('route', o.value)}
                                    onClear={() => setFilter('route', '')}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-4 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center gap-2 px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800 whitespace-nowrap">
                            <span className="sm:hidden">Statement</span>
                            <span className="hidden sm:inline">Daily Statement Report</span>
                        </h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap">
                            {rows.length} rows
                        </span>
                        <div className="order-last basis-full lg:order-none lg:basis-auto flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
                            <span className={`${chip} bg-indigo-50 text-indigo-700`}>
                                <span className="sm:hidden">Sales: </span>
                                <span className="hidden sm:inline">Net Sales: </span>
                                ৳{fmt(totals.sales)}
                            </span>
                            <span className={`${chip} bg-emerald-50 text-emerald-700`}>
                                <span className="sm:hidden">Coll: </span>
                                <span className="hidden sm:inline">Net Collection: </span>
                                ৳{fmt(totals.collTotal)}
                            </span>
                            <span className={`${chip} bg-rose-50 text-rose-700`}>
                                <span className="sm:hidden">Return: </span>
                                <span className="hidden sm:inline">Total Return: </span>
                                ৳{fmt(totals.totalReturn)}
                            </span>
                            <span className={`${chip} bg-amber-50 text-amber-700`}>
                                <span className="sm:hidden">Exp: </span>
                                <span className="hidden sm:inline">Route Expense: </span>
                                ৳{fmt(totals.routeExpense)}
                            </span>
                            <span className={`${chip} ${totals.netCollection < 0 ? 'bg-rose-50 text-rose-700' : 'bg-sky-50 text-sky-700'}`}>
                                <span className="sm:hidden">Final: </span>
                                <span className="hidden sm:inline">Final Collection: </span>
                                {totals.netCollection < 0 ? '-' : ''}৳{fmt(Math.abs(totals.netCollection))}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 4 }).map((_, i) => (
                                <div key={i} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
                            ))}
                        </div>
                    ) : rows.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 text-sm">No delivered sales found!</div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="md:hidden space-y-1.5">
                                {rows.map((r, i) => (
                                    <div key={i} className="relative rounded-xl border border-slate-200 bg-white pl-3 pr-2 py-2 shadow-sm">
                                        <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-indigo-500" />

                                        <div className="flex items-center justify-between gap-2">
                                            <div className="min-w-0 flex items-center gap-1.5">
                                                <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                <p className="font-bold text-[13px] text-slate-800 truncate leading-tight">{r.collectedBy}</p>
                                                <RolePill role={r.role} />
                                            </div>
                                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 min-w-0">
                                                <FiNavigation className="w-3 h-3 text-slate-400 shrink-0" />
                                                <span className="truncate max-w-[110px]">{r.route}</span>
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-1.5 mt-2">
                                            <Stat label="Net Sales" value={r.sales} tone="indigo" strong />
                                            <Stat label="Final Collection" value={r.netCollection} tone="indigo" strong />
                                        </div>

                                        <p className="text-[9.5px] font-bold uppercase text-slate-400 mt-2 mb-1">Collection</p>
                                        <div className="grid grid-cols-3 gap-1.5">
                                            <Stat label="Inv. Get" value={r.invoiceColl} tone="emerald" />
                                            <Stat label={r.invoiceDue < 0 ? 'Inv. Pay' : 'Inv. Get'} value={Math.abs(r.invoiceDue)} tone={r.invoiceDue < 0 ? 'rose' : 'amber'} />
                                            <Stat label="Inv. Pay" value={r.invoicePayColl} tone="rose" />
                                            <Stat label="Sales Get" value={r.salesGetColl} tone="emerald" />
                                            <Stat label="Sales Pay" value={r.salesPayColl} tone="rose" />
                                            <Stat label="Net Coll." value={r.collTotal} tone="emerald" strong />
                                        </div>

                                        <p className="text-[9.5px] font-bold uppercase text-slate-400 mt-2 mb-1">Sales Return</p>
                                        <div className="grid grid-cols-4 gap-1.5">
                                            <Stat label="Invoice" value={r.invoiceReturn} tone="rose" />
                                            <Stat label="Bulk" value={r.bulkReturn} tone="rose" />
                                            <Stat label="Damage" value={r.damageReturn} tone="rose" />
                                            <Stat label="Total" value={r.totalReturn} tone="rose" strong />
                                        </div>

                                        <div className="mt-2">
                                            <Stat label="Route Expense" value={r.routeExpense} tone="amber" />
                                        </div>
                                    </div>
                                ))}

                                {/* Mobile totals */}
                                <div className="rounded-xl border-2 border-indigo-100 bg-indigo-50/50 px-3 py-2">
                                    <p className="text-[11px] font-extrabold uppercase text-indigo-700 mb-1.5">Totals</p>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        <Stat label="Net Sales" value={totals.sales} tone="indigo" strong />
                                        <Stat label="Final Collection" value={totals.netCollection} tone="indigo" strong />
                                        <Stat label="Inv. Get" value={totals.invoiceColl} tone="emerald" />
                                        <Stat label={totalInvoiceDue < 0 ? 'Inv. Pay' : 'Inv. Get'} value={Math.abs(totalInvoiceDue)} tone={totalInvoiceDue < 0 ? 'rose' : 'amber'} />
                                        <Stat label="Inv. Pay" value={totals.invoicePayColl} tone="rose" />
                                        <Stat label="Sales Get" value={totals.salesGetColl} tone="emerald" />
                                        <Stat label="Sales Pay" value={totals.salesPayColl} tone="rose" />
                                        <Stat label="Net Collection" value={totals.collTotal} tone="emerald" strong />
                                        <Stat label="Invoice Return" value={totals.invoiceReturn} tone="rose" />
                                        <Stat label="Bulk Return" value={totals.bulkReturn} tone="rose" />
                                        <Stat label="Damage Return" value={totals.damageReturn} tone="rose" />
                                        <Stat label="Total Return" value={totals.totalReturn} tone="rose" strong />
                                        <Stat label="Route Expense" value={totals.routeExpense} tone="amber" />
                                    </div>
                                </div>
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block rounded-xl border border-slate-200 overflow-hidden">
                                <table className="w-full table-fixed text-left text-[10px] lg:text-[11px]">
                                    <thead className="bg-slate-50">
                                        <tr className="border-b border-slate-200">
                                            <th rowSpan={2} className={`${thBase} align-middle`}>Collected By</th>
                                            <th rowSpan={2} className={`${thBase} align-middle`}>Route</th>
                                            <th rowSpan={2} className={`${thBase} align-middle text-center`}>Net Sales</th>
                                            <th rowSpan={2} className={`${thBase} align-middle text-center`}>{totalInvoiceDue < 0 ? 'Invoice Pay' : 'Invoice Get'}</th>
                                            <th colSpan={5} className={`${thBase} text-center bg-emerald-50/60 text-emerald-700 border-b border-slate-200`}>Collection</th>
                                            <th colSpan={4} className={`${thBase} text-center bg-rose-50/60 text-rose-700 border-b border-slate-200`}>Sales Return</th>
                                            <th rowSpan={2} className={`${thBase} align-middle text-center`}>Route Expense</th>
                                            <th rowSpan={2} className={`${thBase} align-middle text-center`}>Final Collection</th>
                                        </tr>
                                        <tr className="border-b border-slate-200">
                                            <th className={`${thBase} text-center`}>Invoice Get</th>
                                            <th className={`${thBase} text-center`}>Invoice Pay</th>
                                            <th className={`${thBase} text-center`}>Sales Get</th>
                                            <th className={`${thBase} text-center`}>Sales Pay</th>
                                            <th className={`${thBase} text-center`}>Net Collection</th>
                                            <th className={`${thBase} text-center`}>Invoice</th>
                                            <th className={`${thBase} text-center`}>Bulk</th>
                                            <th className={`${thBase} text-center`}>Damage</th>
                                            <th className={`${thBase} text-center`}>Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {rows.map((r, i) => (
                                            <tr key={i} className="hover:bg-slate-50">
                                                <td className="px-1.5 py-2 break-words">
                                                    <span className="font-bold text-slate-800">{r.collectedBy}</span>
                                                    {r.role && (
                                                        <span className="ml-1.5 align-middle">
                                                            <RolePill role={r.role} />
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-1.5 py-2 break-words text-[10px] font-medium text-slate-600">{r.route}</td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.sales} tone="indigo" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={Math.abs(r.invoiceDue)} tone={r.invoiceDue < 0 ? 'rose' : 'amber'} /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.invoiceColl} tone="emerald" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.invoicePayColl} tone="rose" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.salesGetColl} tone="emerald" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.salesPayColl} tone="rose" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.collTotal} tone="emerald" strong /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.invoiceReturn} tone="rose" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.bulkReturn} tone="rose" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.damageReturn} tone="rose" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.totalReturn} tone="rose" strong /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.routeExpense} tone="amber" /></td>
                                                <td className="px-0.5 py-2 text-right"><AmtBox value={r.netCollection} tone="indigo" strong /></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-indigo-50/60 border-t-2 border-indigo-200">
                                            <td className="px-1.5 py-2 font-extrabold text-slate-800 text-right text-[10px] uppercase" colSpan={2}>
                                                Totals
                                            </td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.sales} tone="indigo" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={Math.abs(totalInvoiceDue)} tone={totalInvoiceDue < 0 ? 'rose' : 'amber'} strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.invoiceColl} tone="emerald" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.invoicePayColl} tone="rose" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.salesGetColl} tone="emerald" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.salesPayColl} tone="rose" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.collTotal} tone="emerald" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.invoiceReturn} tone="rose" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.bulkReturn} tone="rose" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.damageReturn} tone="rose" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.totalReturn} tone="rose" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.routeExpense} tone="amber" strong /></td>
                                            <td className="px-0.5 py-2 text-right"><AmtBox value={totals.netCollection} tone="indigo" strong /></td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AcDailyStatementRepo;