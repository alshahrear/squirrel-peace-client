import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    FaClock, FaEdit, FaBalanceScale, FaBuilding, FaArrowUp, FaArrowDown,
    FaFileInvoice, FaUndoAlt, FaBoxOpen, FaExclamationTriangle, FaMoneyBillWave,
    FaFilter, FaRedo, FaChevronDown,
} from 'react-icons/fa';
import { inputCls, labelCls, ComboBox, DateInput } from '../../Product/ProductUi';
import CompanyDuePayAc from './CompanyDuePayAc';
import {
    LedgerShell, EntitySelector, LedgerTabs, EmptyEntity,
    ListCard, LedgerTable, PopStyle, Tag, NotUsed, MethodPill, InvoiceLink, fmt,
} from '../LedgerUi';

// ---------- Static helpers ----------
const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const sumItems = (items) =>
    (items || []).reduce((s, it) => s + (Number(it.itemTotal ?? it.subtotal) || 0), 0);
const sameCompany = (a, b) =>
    String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

const formatDateOnly = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (isNaN(date)) return String(value);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const parseToLocalDate = (dateStr) => {
    if (!dateStr) return null;
    const str = String(dateStr);
    if (str.includes('T')) {
        const t = new Date(str);
        return isNaN(t) ? null : new Date(t.getFullYear(), t.getMonth(), t.getDate());
    }
    const datePart = str.split(',')[0].trim();
    if (datePart.includes('/')) {
        const [d, m, y] = datePart.split('/');
        if (!d || !m || !y) return null;
        return new Date(Number(y), Number(m) - 1, Number(d));
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(datePart)) {
        const [y, m, d] = datePart.split('-');
        return new Date(Number(y), Number(m) - 1, Number(d.slice(0, 2)));
    }
    const parsed = new Date(datePart);
    return isNaN(parsed) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

const idTimeOf = (id) => {
    const t = parseInt(String(id || '').slice(0, 8), 16) * 1000;
    return isNaN(t) ? 0 : t;
};

const getInvoiceNo = (p) => {
    if (p.invoiceNo) return p.invoiceNo;
    const pad = (n) => String(n).padStart(2, '0');
    let d = null;
    const m = String(p.createdAt || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),\s*(\d{1,2}):(\d{2}):(\d{2})\s*(am|pm)/i);
    if (m) {
        let h = Number(m[4]) % 12;
        if (m[7].toLowerCase() === 'pm') h += 12;
        d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), h, Number(m[5]), Number(m[6]));
    } else if (p._id) {
        const t = parseInt(String(p._id).slice(0, 8), 16) * 1000;
        if (!isNaN(t)) d = new Date(t);
    }
    if (!d || isNaN(d)) return '';
    return `${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

// Bank hole JSX (branch niche), onno hole text
const accountLabel = (method, acc = {}) => {
    if (method === 'Purchase Adjustment') return 'Adjusted in Purchase Bill';
    if (method === 'Bank') {
        return (
            <>
                {[acc.bankName, acc.accountNumber].filter(Boolean).join(' - ')}
                {acc.accountBranch && <span className="block text-[11px] text-slate-400 mt-0.5">{acc.accountBranch}</span>}
            </>
        );
    }
    if (method === 'Mobile Banking') return [acc.accountName, acc.accountNumber].filter(Boolean).join(' - ');
    return acc.accountName || 'Cash';
};

// ---------- Shared company balance (PurchaseAdd o eta use kore) ----------
export const calcCompanyBalance = (
    { purchases = [], bulkReturns = [], damageReturns = [], duePayments = [], companies = [] },
    company,
    excludePurchaseId = null,
    phone = ''
) => {
    if (!String(company || '').trim()) return { pay: 0, get: 0, net: 0, amount: 0, type: '' };
    if (phone) {
        const keep = (n, ph) =>
            !sameCompany(n, company) || !String(ph || '').trim() || String(ph).trim() === String(phone).trim();
        purchases = purchases.filter((p) => keep(p.company, p.phone));
        bulkReturns = bulkReturns.filter((b) => keep(b.company, b.phone));
        damageReturns = damageReturns.filter((d) => keep(d.company, d.phone));
        duePayments = duePayments.filter((d) => keep(d.company, d.companyContact));
        companies = companies.filter((c) => keep(c.businessName, c.contactNumber));
    }
    const same = (a) => sameCompany(a, company);
    const isRecv = (p) => p.receiveStatus === 'Received' || p.receiveStatus === 'Yes';
    const skip = (p) => excludePurchaseId && String(p._id) === String(excludePurchaseId);
    let pay = 0;
    let get = 0;

    // Opening balance
    const info = companies.find((c) => same(c.businessName));
    const openAmt = r2(num(info?.openingBalance));
    const openType = String(info?.openingBalanceType || '').trim().toLowerCase();
    if (openAmt > 0 && openType === 'pay') pay += openAmt;
    if (openAmt > 0 && openType === 'get') get += openAmt;

    // Purchase payments
    purchases.forEach((p) => {
        if (skip(p)) return;
        if (!same(p.company)) return;
        if (p.paidAmount === undefined || p.paidAmount === null || p.paidAmount === '' || !p.paymentMethod) return;
        const prev = num(p.previousBalanceAmount);
        let payable = num(p.payableAmount);
        if (p.previousBalanceType === 'Due') payable -= prev;
        else if (p.previousBalanceType === 'Get') payable += prev;
        const paid = num(p.paidAmount);
        const recvd = isRecv(p);
        if (num(p.payableAmount) < 0) {
            pay += (recvd ? Math.max(payable, 0) : 0) + paid;
            get += Math.max(-payable, 0);
        } else {
            pay += recvd ? Math.max(payable - paid, 0) : 0;
            get += recvd ? Math.max(paid - payable, 0) : paid;
        }
    });

    // Purchase return
    purchases.forEach((order) => {
        if (!same(order.company)) return;
        (order.returnHistory || []).forEach((ret) => {
            if ((ret.status || 'Approved') === 'Pending') return;
            const amt = num(ret.totalReturnAmount);
            const rec = ret.payment ? num(ret.payment.amount) : 0;
            pay += Math.max(rec - amt, 0);
            get += Math.max(amt - rec, 0);
        });
    });

    // Bulk return
    bulkReturns.forEach((b) => {
        if (!same(b.company)) return;
        if (excludePurchaseId && b.fromPurchase === true && String(b.purchaseId) === String(excludePurchaseId)) return;
        if (b.fromPurchase !== true && (b.status || 'Approved') === 'Pending') return;
        const adj =
            b.fromPurchase === true
                ? num(purchases.find((p) => String(p._id) === String(b.purchaseId))?.returnAdjustmentAmount)
                : 0;
        const rec = adj > 0 ? adj : b.payment ? num(b.payment.amount) : 0;
        const amt = num(b.returnAmount);
        pay += Math.max(rec - amt, 0);
        get += Math.max(amt - rec, 0);
    });

    // Damage return (standalone)
    damageReturns.forEach((d) => {
        if (!same(d.company)) return;
        if (d.status !== 'Approved') return;
        const amt = num(d.damageAmount) || num(d.returnAmount) || sumItems(d.items);
        const rec = d.payment ? num(d.payment.amount) : 0;
        pay += Math.max(rec - amt, 0);
        get += Math.max(amt - rec, 0);
    });

    // Damage return (from purchase)
    purchases.forEach((p) => {
        if (skip(p)) return;
        if (!same(p.company)) return;
        if (!isRecv(p)) return;
        if (!(p.damageItems || []).length) return;
        if (!(num(p.damageAdjustmentAmount) > 0 || p.damageStatus === 'Approved')) return;
        const amt = sumItems(p.damageItems);
        const rec = num(p.damageAdjustmentAmount);
        pay += Math.max(rec - amt, 0);
        get += Math.max(amt - rec, 0);
    });

    // Company due payment
    duePayments.forEach((d) => {
        if (!same(d.company)) return;
        const amt = r2(num(d.amount));
        const isGet = d.type === 'Get' || d.status === 'Get' || d.paymentAccount?.dueType === 'Get';
        if (isGet) pay += amt;
        else get += amt;
    });

    const net = r2(pay - get);
    return {
        pay: r2(pay),
        get: r2(get),
        net,
        amount: Math.abs(net),
        type: net > 0 ? 'Due' : net < 0 ? 'Get' : '',
    };
};

// Debit = company আমার কাছে মোট যত পাবে, Credit = আমি এ পর্যন্ত যত দিয়েছি / adjust হয়েছে
// (Debit − Credit = Pay − Get, calcCompanyBalance এর সাথে একই নিয়মে)
export const calcCompanyDebitCredit = (
    { purchases = [], bulkReturns = [], damageReturns = [], duePayments = [], companies = [] },
    company,
    excludePurchaseId = null,
    phone = ''
) => {
    if (!String(company || '').trim()) return { debit: 0, credit: 0 };
    if (phone) {
        const keep = (n, ph) =>
            !sameCompany(n, company) || !String(ph || '').trim() || String(ph).trim() === String(phone).trim();
        purchases = purchases.filter((p) => keep(p.company, p.phone));
        bulkReturns = bulkReturns.filter((b) => keep(b.company, b.phone));
        damageReturns = damageReturns.filter((d) => keep(d.company, d.phone));
        duePayments = duePayments.filter((d) => keep(d.company, d.companyContact));
        companies = companies.filter((c) => keep(c.businessName, c.contactNumber));
    }
    const same = (a) => sameCompany(a, company);
    const isRecv = (p) => p.receiveStatus === 'Received' || p.receiveStatus === 'Yes';
    const skip = (p) => excludePurchaseId && String(p._id) === String(excludePurchaseId);
    let debit = 0;
    let credit = 0;

    // Opening balance
    const info = companies.find((c) => same(c.businessName));
    const openAmt = r2(num(info?.openingBalance));
    const openType = String(info?.openingBalanceType || '').trim().toLowerCase();
    if (openAmt > 0 && openType === 'pay') debit += openAmt;
    if (openAmt > 0 && openType === 'get') credit += openAmt;

    // Purchase
    purchases.forEach((p) => {
        if (skip(p)) return;
        if (!same(p.company)) return;
        if (p.paidAmount === undefined || p.paidAmount === null || p.paidAmount === '' || !p.paymentMethod) return;
        const prev = num(p.previousBalanceAmount);
        let payable = num(p.payableAmount);
        if (p.previousBalanceType === 'Due') payable -= prev;
        else if (p.previousBalanceType === 'Get') payable += prev;
        const paid = num(p.paidAmount);
        const recvd = isRecv(p);
        if (num(p.payableAmount) < 0) {
            debit += (recvd ? Math.max(payable, 0) : 0) + paid;
            credit += Math.max(-payable, 0);
        } else {
            if (recvd) {
                if (payable >= 0) debit += payable;
                else credit += -payable;
            }
            credit += paid;
        }
    });

    // Purchase return
    purchases.forEach((order) => {
        if (!same(order.company)) return;
        (order.returnHistory || []).forEach((ret) => {
            if ((ret.status || 'Approved') === 'Pending') return;
            debit -= num(ret.totalReturnAmount);
            credit -= ret.payment ? num(ret.payment.amount) : 0;
        });
    });

    // Bulk return
    bulkReturns.forEach((b) => {
        if (!same(b.company)) return;
        if (excludePurchaseId && b.fromPurchase === true && String(b.purchaseId) === String(excludePurchaseId)) return;
        if (b.fromPurchase !== true && (b.status || 'Approved') === 'Pending') return;
        const adj =
            b.fromPurchase === true
                ? num(purchases.find((p) => String(p._id) === String(b.purchaseId))?.returnAdjustmentAmount)
                : 0;
        if (adj > 0) {
            // purchase bill এ আগেই adjust হয়েছে, তাই বাকিটুকুই Debit থেকে কমবে
            debit -= Math.max(num(b.returnAmount) - adj, 0);
        } else {
            debit -= num(b.returnAmount);
            credit -= b.payment ? num(b.payment.amount) : 0;
        }
    });

    // Damage return (standalone)
    damageReturns.forEach((d) => {
        if (!same(d.company)) return;
        if (d.status !== 'Approved') return;
        debit -= num(d.damageAmount) || num(d.returnAmount) || sumItems(d.items);
        credit -= d.payment ? num(d.payment.amount) : 0;
    });

    // Damage return (from purchase)
    purchases.forEach((p) => {
        if (skip(p)) return;
        if (!same(p.company)) return;
        if (!isRecv(p)) return;
        if (!(p.damageItems || []).length) return;
        if (!(num(p.damageAdjustmentAmount) > 0 || p.damageStatus === 'Approved')) return;
        // damage adjustment purchase bill এ আগেই কাটা, তাই বাকিটুকুই Debit থেকে কমবে
        debit -= Math.max(sumItems(p.damageItems) - num(p.damageAdjustmentAmount), 0);
    });

    // Company due payment
    duePayments.forEach((d) => {
        if (!same(d.company)) return;
        const amt = r2(num(d.amount));
        const isGet = d.type === 'Get' || d.status === 'Get' || d.paymentAccount?.dueType === 'Get';
        if (isGet) debit += amt;
        else credit += amt;
    });

    return { debit: r2(debit), credit: r2(credit) };
};

const safeList = (url) =>
    fetch(url).then((r) => r.json()).then((d) => (Array.isArray(d) ? d : [])).catch(() => []);

const strictList = async (url) => {
    const r = await fetch(url);
    const d = await r.json();
    if (!r.ok || !Array.isArray(d)) throw new Error('load failed');
    return d;
};

// Fresh data fetch kore balance dey (refresh lagbe na)
export const fetchCompanyBalance = async (company, excludePurchaseId = null, phone = '') => {
    const [purchases, bulkReturns, damageReturns, companies, duePayments] = await Promise.all([
        strictList('http://localhost:5000/purchase'),
        strictList('http://localhost:5000/purchase-bulk-return'),
        strictList('http://localhost:5000/damage-return'),
        strictList('http://localhost:5000/company'),
        strictList('http://localhost:5000/purchase-due-payment'),
    ]);
    return calcCompanyBalance(
        { purchases, bulkReturns, damageReturns, companies, duePayments },
        company,
        excludePurchaseId,
        phone
    );
};

const TABS = [
    { key: 'purchase', label: 'Purchase', icon: FaFileInvoice, tone: 'brand' },
    { key: 'purReturn', label: 'Pur Ret', icon: FaUndoAlt, tone: 'amber' },
    { key: 'bulk', label: 'Bulk Ret', icon: FaBoxOpen, tone: 'violet' },
    { key: 'damage', label: 'Dmg Ret', icon: FaExclamationTriangle, tone: 'rose' },
    { key: 'duePay', label: 'Due Pay', icon: FaMoneyBillWave, tone: 'emerald' },
];

const Dash = <span className="text-slate-300">—</span>;
const EditedTag = ({ value }) => (
    <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">
        <FaEdit size={10} /> Edit: {formatDateOnly(value)}
    </span>
);

const EMPTY_FILTERS = { startDate: '', endDate: '', invoiceNo: '', paymentMethod: '', status: '' };

const TONE_ICON = {
    brand: 'bg-brand-50 text-brand-600',
    amber: 'bg-amber-50 text-amber-600',
    violet: 'bg-violet-50 text-violet-600',
    rose: 'bg-rose-50 text-rose-600',
    emerald: 'bg-emerald-50 text-emerald-600',
};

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

// ---------- Main ----------
const CompanyAccountAc = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [allPurchases, setPurchases] = useState([]);
    const [allBulkReturns, setBulkReturns] = useState([]);
    const [allDamageReturns, setDamageReturns] = useState([]);
    const [allDuePayments, setDuePayments] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    // company selector
    const [query, setQuery] = useState('');
    const [selectedCompany, setSelectedCompany] = useState('');
    const [selectedPhone, setSelectedPhone] = useState('');

    // একই নামের একাধিক company থাকলে শুধু selected company (নাম + ফোন) এর record রাখবে
    // record এ ফোন না থাকলে (পুরনো data) বাদ দেওয়া হয় না
    const rowKeep = (n, ph) =>
        !selectedCompany ||
        !sameCompany(n, selectedCompany) ||
        !selectedPhone ||
        !String(ph || '').trim() ||
        String(ph).trim() === selectedPhone;
    const purchases = allPurchases.filter((p) => rowKeep(p.company, p.phone));
    const bulkReturns = allBulkReturns.filter((b) => rowKeep(b.company, b.phone));
    const damageReturns = allDamageReturns.filter((d) => rowKeep(d.company, d.phone));
    const duePayments = allDuePayments.filter((d) => rowKeep(d.company, d.companyContact));

    // tabs / filters / pagination
    const [activeTab, setActiveTab] = useState('purchase');
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [showFilters, setShowFilters] = useState(false);
    const [apiMethods, setApiMethods] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    useEffect(() => {
        safeList('http://localhost:5000/investment').then((list) => {
            setApiMethods([...new Set(list.map((i) => i.accountType).filter(Boolean))]);
        });
    }, []);

    // ---------- Fetch ----------
    useEffect(() => {
        const loadData = async () => {
            try {
                const [dpRes, pRes, bRes, dRes, cRes] = await Promise.all([
                    fetch('http://localhost:5000/purchase-due-payment'),
                    fetch('http://localhost:5000/purchase'),
                    fetch('http://localhost:5000/purchase-bulk-return'),
                    fetch('http://localhost:5000/damage-return'),
                    fetch('http://localhost:5000/company'),
                ]);
                if ([dpRes, pRes, bRes, dRes, cRes].some((r) => !r.ok)) throw new Error('load failed');
                const dpData = await dpRes.json();
                const pData = await pRes.json();
                const bData = await bRes.json();
                const dData = await dRes.json();
                const cData = await cRes.json();
                setPurchases(Array.isArray(pData) ? pData : []);
                setBulkReturns(Array.isArray(bData) ? bData : []);
                setDamageReturns(Array.isArray(dData) ? dData : []);
                setCompanies(Array.isArray(cData) ? cData : []);
                setDuePayments(Array.isArray(dpData) ? dpData : []);
                setLoadError(false);
            } catch (error) {
                console.error('Error fetching company account:', error);
                setLoadError(true);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [location.pathname]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedCompany, activeTab, filters]);

    useEffect(() => {
        setFilters(EMPTY_FILTERS);
    }, [selectedCompany, activeTab]);

    // ---------- Company options ----------
    const companyNames = (() => {
        const list = [];
        const seen = new Set();
        const known = new Set();
        const put = (n, ph = '') => {
            const name = String(n || '').trim();
            const phone = String(ph || '').trim();
            const k = `${name.toLowerCase()}|${phone}`;
            if (name && !seen.has(k)) {
                seen.add(k);
                list.push({ name, phone });
            }
        };
        // company file er sob company (same name hole-o phone alada hole alada alada)
        companies.forEach((c) => {
            put(c.businessName, c.contactNumber);
            known.add(String(c.businessName || '').trim().toLowerCase());
        });
        // onno jaygar name, jegulo company file e nai
        const putExtra = (n) => {
            const name = String(n || '').trim();
            if (name && !known.has(name.toLowerCase())) {
                known.add(name.toLowerCase());
                put(name, '');
            }
        };
        duePayments.forEach((d) => putExtra(d.company));
        purchases.forEach((p) => putExtra(p.company));
        bulkReturns.forEach((b) => putExtra(b.company));
        damageReturns.forEach((d) => putExtra(d.company));
        return list;
    })();

    const companyOptions = companyNames.filter((c) => {
        const s = query.trim().toLowerCase();
        return c.name.toLowerCase().includes(s) || (c.phone || '').toLowerCase().includes(s);
    });
    const companyInfo = companies.find(
        (c) =>
            sameCompany(c.businessName, selectedCompany) &&
            (!selectedPhone || String(c.contactNumber || '').trim() === selectedPhone)
    );

    // Opening balance (faka thakle 0)
    const openingAmount = r2(num(companyInfo?.openingBalance));
    const openingTypeRaw = String(companyInfo?.openingBalanceType || '').trim().toLowerCase();
    const openingType =
        openingAmount > 0 && openingTypeRaw === 'pay' ? 'Pay' : openingAmount > 0 && openingTypeRaw === 'get' ? 'Get' : '';
    const openingPay = openingType === 'Pay' ? openingAmount : 0;
    const openingGet = openingType === 'Get' ? openingAmount : 0;

    const handleSelectCompany = (pick) => {
        const name = typeof pick === 'object' && pick ? pick.name : pick;
        const phone = typeof pick === 'object' && pick ? String(pick.phone || '').trim() : '';
        setSelectedCompany(name);
        setSelectedPhone(phone);
        setQuery(name);
    };

    const handleClearCompany = () => {
        setSelectedCompany('');
        setSelectedPhone('');
        setQuery('');
        setActiveTab('purchase');
    };

    const handleQuery = (v) => {
        setQuery(v);
        if (selectedCompany) {
            setSelectedCompany('');
            setSelectedPhone('');
            setActiveTab('purchase');
        }
    };

    // ---------- Build rows (all companies) ----------
    // 1) Purchase payments
    const purchaseAll = purchases
        .filter((p) => p.paidAmount !== undefined && p.paidAmount !== null && p.paidAmount !== '' && !!p.paymentMethod)
        .map((p) => {
            const prevBal = num(p.previousBalanceAmount);
            const payable =
                num(p.payableAmount) -
                (p.previousBalanceType === 'Due' ? prevBal : 0) +
                (p.previousBalanceType === 'Get' ? prevBal : 0);
            const fullPayable = num(p.payableAmount);
            const paid = num(p.paidAmount);
            // Table e dekhabe: Payable (Previous Due/Get shoho) - Paid
            const isRecv = p.receiveStatus === 'Received' || p.receiveStatus === 'Yes';
            const due = fullPayable < 0
                ? Math.max(r2(paid + fullPayable), 0)
                : !isRecv ? 0 : Math.max(r2(fullPayable - paid), 0);
            const extra = fullPayable < 0
                ? Math.max(r2(-fullPayable - paid), 0)
                : !isRecv ? paid : Math.max(r2(paid - fullPayable), 0);
            // Balance (Pay/Get card) er jonno: Previous Due/Get bade
            const balDue = fullPayable < 0
                ? (isRecv ? Math.max(r2(payable), 0) : 0) + paid
                : !isRecv ? 0 : Math.max(r2(payable - paid), 0);
            const balExtra = fullPayable < 0
                ? Math.max(r2(-payable), 0)
                : !isRecv ? paid : Math.max(r2(paid - payable), 0);
            return {
                key: p._id,
                id: p._id,
                company: p.company,
                invoiceNo: p.invoiceNo,
                purchaseDate: p.purchaseDate,
                receiveDate: p.receiveDate,
                paymentDate: p.paymentDate || p.receiveDate || p.purchaseDate,
                paymentEditedAt: p.paymentEditedAt,
                method: p.paymentMethod,
                methodKey: p.paymentMethod,
                account: accountLabel(p.paymentMethod, p.paymentAccount || {}),
                total: fullPayable < 0 ? 0 : fullPayable,
                receivable: fullPayable < 0 ? -fullPayable : 0,
                isReceivable: fullPayable < 0,
                paid: fullPayable < 0 ? 0 : paid,
                received: fullPayable < 0 ? paid : 0,
                due,
                extra,
                pay: balDue,
                get: balExtra,
                damageAdj: num(p.damageAdjustmentAmount),
                bulkAdj: num(p.returnAdjustmentAmount),
                prevAdjAmount: prevBal,
                prevAdjType: p.previousBalanceType,
                dateRaw: p.paymentDate || p.receiveDate || p.purchaseDate || '',
                time: p.paymentDate && !isNaN(new Date(p.paymentDate).getTime())
                    ? new Date(p.paymentDate).getTime()
                    : idTimeOf(p._id),
            };
        });

    // helper for return type rows
    const makeReturnRow = (base, amt, payment) => {
        const received = payment ? num(payment.amount) : 0;
        const due = Math.max(received - amt, 0); // company ke beshi dite hobe (Pay)
        const extra = Math.max(amt - received, 0); // company theke ami pabo (Get)
        return {
            ...base,
            payment,
            method: payment?.method || '',
            methodKey: payment?.method || 'NotUsed',
            account: payment ? accountLabel(payment.method, payment.account || {}) : '',
            total: amt,
            paid: received,
            due,
            extra,
            pay: due,
            get: extra,
        };
    };

    // 2) Purchase return
    const purReturnAll = [];
    purchases.forEach((order) => {
        (order.returnHistory || []).forEach((ret) => {
            if ((ret.status || 'Approved') === 'Pending') return;
            const createdMs = ret.createdAt ? new Date(ret.createdAt).getTime() : NaN;
            const idMatch = String(ret.returnId || '').match(/\d{13}/);
            const d = parseToLocalDate(ret.returnDate);
            const time = !isNaN(createdMs) ? createdMs : idMatch ? Number(idMatch[0]) : d ? d.getTime() : 0;
            purReturnAll.push(
                makeReturnRow(
                    {
                        key: `${order._id}-${ret.returnId}`,
                        company: order.company,
                        invoiceNo: order.invoiceNo,
                        returnDate: ret.returnDate,
                        dateRaw: ret.returnDate,
                        editedAt: ret.editedAt,
                        fromPurchase: false,
                        nav: { path: `/purchase-return-view/${order._id}?returnId=${ret.returnId}` },
                        time,
                    },
                    num(ret.totalReturnAmount),
                    ret.payment || null
                )
            );
        });
    });

    // 3) Bulk return
    const rowTimeOf = (createdAt, id, returnDate) => {
        if (createdAt) {
            const c = new Date(createdAt).getTime();
            if (!isNaN(c)) return c;
        }
        const it = idTimeOf(id);
        if (it > 0) return it;
        const d = parseToLocalDate(returnDate);
        return d ? d.getTime() : 0;
    };

    const bulkAll = bulkReturns
        .filter((b) => b.fromPurchase === true || (b.status || 'Approved') !== 'Pending')
        .map((b) => {
            const adj =
                b.fromPurchase === true
                    ? num(purchases.find((p) => String(p._id) === String(b.purchaseId))?.returnAdjustmentAmount)
                    : 0;
            const payment = adj > 0 ? { amount: adj, method: 'Purchase Adjustment', account: {} } : b.payment || null;
            const fromPurchase = b.fromPurchase === true;
            return makeReturnRow(
                {
                    key: b._id,
                    company: b.company,
                    invoiceNo: b.invoiceNo,
                    returnDate: b.returnDate,
                    dateRaw: b.returnDate,
                    editedAt: b.editedAt,
                    fromPurchase,
                    nav: fromPurchase && b.purchaseId
                        ? { path: `/purchase-details/${b.purchaseId}`, state: { scrollToReturn: true } }
                        : { path: `/purchase-bulk-return-view/${b._id}` },
                    time: rowTimeOf(b.createdAt, b._id, b.returnDate),
                },
                num(b.returnAmount),
                payment
            );
        });

    // 4) Damage return (shudhu Approved / Auto Approved)
    const damageAll = [
        ...damageReturns.filter((d) => d.status === 'Approved').map((d) =>
            makeReturnRow(
                {
                    key: `dr-${d._id}`,
                    company: d.company,
                    invoiceNo: d.invoiceNo,
                    returnDate: d.returnDate,
                    dateRaw: d.returnDate,
                    editedAt: d.editedAt,
                    fromPurchase: false,
                    nav: { path: `/damage-return-details/${d._id}` },
                    time: rowTimeOf(d.createdAt, d._id, d.returnDate),
                },
                num(d.damageAmount) || num(d.returnAmount) || sumItems(d.items),
                d.payment || null
            )
        ),
        ...purchases
            .filter(
                (p) =>
                    (p.receiveStatus === 'Received' || p.receiveStatus === 'Yes') &&
                    (p.damageItems || []).length > 0 &&
                    (num(p.damageAdjustmentAmount) > 0 || p.damageStatus === 'Approved')
            )
            .map((p) => {
                const adj = num(p.damageAdjustmentAmount);
                return makeReturnRow(
                    {
                        key: `pu-${p._id}`,
                        company: p.company,
                        invoiceNo: p.invoiceNo,
                        returnDate: p.receiveDate || p.purchaseDate,
                        dateRaw: p.receiveDate || p.purchaseDate,
                        editedAt: null,
                        fromPurchase: true,
                        nav: { path: `/purchase-details/${p._id}`, state: { scrollTo: 'damage-products-section' } },
                        time: rowTimeOf(p.damageAt || p.createdAt, p._id, p.receiveDate || p.purchaseDate),
                    },
                    sumItems(p.damageItems),
                    adj > 0 ? { amount: adj, method: 'Purchase Adjustment', account: {} } : null
                );
            }),
    ];

    // 5) Company due payment (ami company ke je taka pay korechi)
    const duePayAll = duePayments.map((p) => {
        const amt = r2(num(p.amount));
        const isGet = p.type === 'Get' || p.status === 'Get' || p.paymentAccount?.dueType === 'Get';
        return {
            key: `dp-${p._id}`,
            company: p.company,
            invoiceNo: getInvoiceNo(p),
            date: p.date,
            dateRaw: p.date,
            method: p.paymentMethod,
            methodKey: p.paymentMethod,
            account: accountLabel(p.paymentMethod, p.paymentAccount || {}),
            total: amt,
            paid: amt,
            due: 0,
            extra: 0,
            // ami pay korechi -> Pay balance theke kome jabe (ulta korte chaile pay: amt, get: 0 koro)
            pay: isGet ? amt : 0,
            get: isGet ? 0 : amt,
            status: isGet ? 'Get' : 'Pay',
            time: idTimeOf(p._id) || (parseToLocalDate(p.date)?.getTime() || 0),
        };
    });

    // ---------- Selected company data ----------
    const hasCompany = !!selectedCompany;
    const forCompany = (list) =>
        hasCompany
            ? list.filter((r) => sameCompany(r.company, selectedCompany)).sort((a, b) => b.time - a.time)
            : [];

    const data = {
        purchase: forCompany(purchaseAll),
        purReturn: forCompany(purReturnAll),
        bulk: forCompany(bulkAll),
        damage: forCompany(damageAll),
        duePay: forCompany(duePayAll),
    };

    const sourceBalance = (rows) => ({
        pay: r2(rows.reduce((s, r) => s + r.pay, 0)),
        get: r2(rows.reduce((s, r) => s + r.get, 0)),
    });
    const balances = {
        purchase: sourceBalance(data.purchase),
        purReturn: sourceBalance(data.purReturn),
        bulk: sourceBalance(data.bulk),
        damage: sourceBalance(data.damage),
        duePay: sourceBalance(data.duePay),
    };

    // Final: opening balance + sob mile katakati, ekta 0 hobe
    const finalBalance = calcCompanyBalance(
        { purchases, bulkReturns, damageReturns, duePayments, companies: companyInfo ? [companyInfo] : companies },
        selectedCompany
    );
    const finalDC = calcCompanyDebitCredit(
        { purchases, bulkReturns, damageReturns, duePayments, companies: companyInfo ? [companyInfo] : companies },
        selectedCompany
    );
    const finalDebit = finalDC.debit;
    const finalCredit = finalDC.credit;
    const finalPay = finalBalance.net > 0 ? finalBalance.net : 0;
    const finalGet = finalBalance.net < 0 ? -finalBalance.net : 0;

    // ---------- Current tab rows ----------
    const currentAll = data[activeTab] || [];

    const filteredRows = currentAll.filter((r) => {
        if (filters.startDate || filters.endDate) {
            const d = parseToLocalDate(r.dateRaw);
            if (!d) return false;
            if (filters.startDate && d < parseToLocalDate(filters.startDate)) return false;
            if (filters.endDate && d > parseToLocalDate(filters.endDate)) return false;
        }
        if (filters.invoiceNo && !String(r.invoiceNo || '').toLowerCase().includes(filters.invoiceNo.toLowerCase()))
            return false;
        if (filters.paymentMethod && r.methodKey !== filters.paymentMethod) return false;
        if (filters.status) {
            if (activeTab === 'duePay') {
                if (filters.status === 'None' || r.status !== filters.status) return false;
            } else {
                const hasPay = num(r.due) > 0;
                const hasGet = num(r.extra) > 0;
                if (filters.status === 'Pay' && !hasPay) return false;
                if (filters.status === 'Get' && !hasGet) return false;
                if (filters.status === 'None' && (hasPay || hasGet)) return false;
            }
        }
        return true;
    });

    const methodOptions = [
        { value: '', label: 'All Methods' },
        ...apiMethods.map((m) => ({ value: m, label: m })),
        ...(activeTab !== 'purchase' && activeTab !== 'duePay' ? [{ value: 'NotUsed', label: 'Not Used' }] : []),
    ];
    const statusOptions = [
        { value: '', label: 'All' },
        { value: 'Get', label: 'Get' },
        { value: 'Pay', label: 'Pay' },
        { value: 'None', label: 'No Get Pay' },
    ];
    const invoiceOptions = (() => {
        const s = String(filters.invoiceNo || '').toLowerCase();
        const exact = !!s && currentAll.some((r) => String(r.invoiceNo || '').toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const r of currentAll) {
            const v = String(r.invoiceNo || '');
            if (!v || seen.has(v)) continue;
            if (s && !exact && !v.toLowerCase().includes(s)) continue;
            seen.add(v);
            out.push({ key: v, title: v, value: v });
        }
        return out.slice(0, 50);
    })();

    const totalPages = Math.ceil(filteredRows.length / itemsPerPage) || 1;
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentRows = filteredRows.slice(indexOfFirstItem, indexOfLastItem);

    const sTotal = filteredRows.reduce((s, r) => s + r.total, 0);
    const sPaid = filteredRows.reduce((s, r) => s + r.paid, 0);
    const sDue = filteredRows.reduce((s, r) => s + r.due, 0);
    const sExtra = filteredRows.reduce((s, r) => s + r.extra, 0);
    const sReceivable = filteredRows.reduce((s, r) => s + (r.receivable || 0), 0);
    const sReceived = filteredRows.reduce((s, r) => s + (r.received || 0), 0);

    const isPurchaseTab = activeTab === 'purchase';
    const showReceive = isPurchaseTab && currentAll.some((r) => r.isReceivable);
    const isDuePayTab = activeTab === 'duePay';
    const tabMeta = TABS.find((t) => t.key === activeTab) || TABS[0];
    const pillLabels = isPurchaseTab
        ? ['Payable', 'Paid', 'Pay', 'Get']
        : ['Ret', 'Recv', 'Pay', 'Get'];

    const handleFilterChange = (e) => setFilters({ ...filters, [e.target.name]: e.target.value });

    if (loadError) {
        return (
            <LedgerShell title="Company Account" subtitle="ডাটা পুরো load হয়নি, তাই balance দেখানো হচ্ছে না।">
                <button type="button" onClick={() => window.location.reload()} className="h-10 px-4 rounded-xl bg-brand-600 text-white text-sm font-semibold cursor-pointer">
                    আবার চেষ্টা করুন
                </button>
            </LedgerShell>
        );
    }
    const handleClearFilters = () => setFilters(EMPTY_FILTERS);

    // ---------- Columns ----------
    const purchaseCols = [
        {
            key: 'date',
            label: 'Date',
            cell: (r) => (
                <div className="text-[11px] text-slate-600 space-y-0.5">
                    <div className="font-medium">Pur: {r.purchaseDate || 'N/A'}</div>
                    <div>
                        {r.receiveDate ? (
                            <span>Rec: {r.receiveDate}</span>
                        ) : (
                            <Tag tone="amber">Not Rec</Tag>
                        )}
                    </div>
                    <div className="flex items-center gap-1 text-emerald-700 font-semibold">
                        <FaClock className="text-emerald-500" size={10} />
                        Paid: {formatDateOnly(r.paymentDate) || 'N/A'}
                    </div>
                    {r.paymentEditedAt && (
                        <div>
                            <EditedTag value={r.paymentEditedAt} />
                        </div>
                    )}
                </div>
            ),
        },
        {
            key: 'inv',
            label: 'Invoice',
            cell: (r) => (
                <div className="flex flex-col items-start md:items-start gap-1">
                    <InvoiceLink onClick={() => navigate(`/purchase-details/${r.id}`)}>{r.invoiceNo}</InvoiceLink>
                    {r.damageAdj > 0 && <Tag tone="rose">Dmg Adj: ৳{fmt(r.damageAdj)}</Tag>}
                    {r.bulkAdj > 0 && <Tag tone="violet">Bulk Adj: ৳{fmt(r.bulkAdj)}</Tag>}
                    {r.prevAdjAmount > 0 && r.prevAdjType === 'Due' && (
                        <Tag tone="rose">Due Adj: ৳{fmt(r.prevAdjAmount)}</Tag>
                    )}
                    {r.prevAdjAmount > 0 && r.prevAdjType === 'Get' && (
                        <Tag tone="sky">Get Adj: ৳{fmt(r.prevAdjAmount)}</Tag>
                    )}
                </div>
            ),
        },
        { key: 'method', label: 'Pay Method', cell: (r) => <MethodPill>{r.method}</MethodPill> },
        {
            key: 'account',
            label: 'Pay Ac',
            cell: (r) => r.account || <span className="text-slate-400 italic">N/A</span>,
        },
        {
            key: 'payable',
            label: 'Payable Amt',
            cls: 'font-semibold text-brand-600',
            cell: (r) => (r.isReceivable ? Dash : `৳ ${fmt(r.total)}`),
        },
        ...(showReceive
            ? [{
                key: 'receivable',
                label: 'Rcvbl Amt',
                cls: 'font-semibold text-sky-600',
                cell: (r) => (r.isReceivable ? `৳ ${fmt(r.receivable)}` : Dash),
            }]
            : []),
        {
            key: 'paid',
            label: 'Paid Amt',
            cls: 'font-semibold text-emerald-600',
            cell: (r) => (r.isReceivable ? Dash : `৳ ${fmt(r.paid)}`),
        },
        ...(showReceive
            ? [{
                key: 'received',
                label: 'Recv Amt',
                cls: 'font-semibold text-sky-600',
                cell: (r) => (r.isReceivable ? `৳ ${fmt(r.received)}` : Dash),
            }]
            : []),
        { key: 'pay', label: 'Pay Amt', cls: 'font-semibold text-rose-600', cell: (r) => `৳ ${fmt(r.due)}` },
        { key: 'get', label: 'Get Amt', cls: 'font-semibold text-sky-600', cell: (r) => `৳ ${fmt(r.extra)}` },
    ];

    const returnCols = [
        {
            key: 'date',
            label: 'Date',
            cell: (r) => (
                <div className="text-[11px] space-y-0.5">
                    <div className="flex items-center gap-1 text-orange-600 font-semibold">
                        <FaClock className="text-orange-500" size={10} />
                        Ret: {r.returnDate || 'N/A'}
                    </div>
                    {r.editedAt && (
                        <div>
                            <EditedTag value={r.editedAt} />
                        </div>
                    )}
                </div>
            ),
        },
        {
            key: 'inv',
            label: 'Invoice',
            cell: (r) => (
                <div className="flex flex-col items-end md:items-start gap-1">
                    <InvoiceLink onClick={() => navigate(r.nav.path, r.nav.state ? { state: r.nav.state } : undefined)}>
                        {r.invoiceNo}
                    </InvoiceLink>
                    {r.fromPurchase && <Tag tone="violet">From Purchase</Tag>}
                </div>
            ),
        },
        {
            key: 'method',
            label: 'Pay Method',
            cell: (r) => (r.payment ? <MethodPill>{r.method}</MethodPill> : <NotUsed />),
        },
        {
            key: 'account',
            label: 'Pay Ac',
            cell: (r) =>
                r.payment ? r.account || <span className="text-slate-400 italic">N/A</span> : <NotUsed />,
        },
        { key: 'ret', label: 'Ret Amt', cls: 'font-semibold text-orange-600', cell: (r) => `৳ ${fmt(r.total)}` },
        {
            key: 'recv',
            label: 'Ret Recv Amt',
            cls: 'font-semibold text-emerald-600',
            cell: (r) => (r.payment ? `৳ ${fmt(r.paid)}` : <NotUsed />),
        },
        {
            key: 'pay',
            label: 'Ret Pay Amt',
            cls: `font-semibold ${'text-rose-600'}`,
            cell: (r) => `৳ ${fmt(r.due)}`,
        },
        { key: 'get', label: 'Ret Get Amt', cls: 'font-semibold text-sky-600', cell: (r) => `৳ ${fmt(r.extra)}` },
    ];

    const chips = [
        { label: isDuePayTab ? 'Total' : pillLabels[0], value: sTotal },
        ...(showReceive ? [{ label: 'Rcvbl', value: sReceivable }, { label: 'Recv', value: sReceived }] : []),
        ...(!isDuePayTab
            ? [
                { label: pillLabels[1], value: sPaid },
                { label: pillLabels[2], value: sDue },
                { label: pillLabels[3], value: sExtra },
            ]
            : []),
    ];

    return (
        <LedgerShell
            title="Company Account"
            subtitle="Select a company to see opening balance, purchase, returns, damage and the final Pay / Get balance."
        >
            <PopStyle />

            <EntitySelector
                label="Select Company"
                icon={FaBuilding}
                placeholder="Search company by name or phone..."
                query={query}
                onQuery={handleQuery}
                onClear={handleClearCompany}
                options={companyOptions}
                selected={selectedCompany}
                selectedPhone={selectedPhone}
                onPick={handleSelectCompany}
                loading={loading}
                chips={[
                    companyInfo?.contactNumber ? `📞 ${companyInfo.contactNumber}` : '',
                    companyInfo?.address ? `📍 ${companyInfo.address}` : '',
                ]}
            />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                <div className="rounded-xl p-3 sm:p-4 bg-gradient-to-br from-amber-500 to-yellow-500 text-white shadow-md">
                    <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-bold">Debit</span>
                        <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                            <FaBalanceScale size={10} />
                        </span>
                    </div>
                    <div className="text-base sm:text-xl font-extrabold mt-1.5 whitespace-nowrap">৳ {fmt(finalDebit)}</div>
                    <div className="text-[10px] sm:text-xs opacity-90 mt-0.5 truncate">
                        {hasCompany ? 'Company total claim' : 'Select a company'}
                    </div>
                </div>
                <div className="rounded-xl p-3 sm:p-4 bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md">
                    <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-bold">Credit</span>
                        <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                            <FaMoneyBillWave size={10} />
                        </span>
                    </div>
                    <div className="text-base sm:text-xl font-extrabold mt-1.5 whitespace-nowrap">৳ {fmt(finalCredit)}</div>
                    <div className="text-[10px] sm:text-xs opacity-90 mt-0.5 truncate">
                        {hasCompany ? 'Paid / adjusted so far' : 'Select a company'}
                    </div>
                </div>
                <div className="rounded-xl p-3 sm:p-4 bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-md">
                    <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-bold">Pay Amount</span>
                        <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                            <FaArrowUp size={10} />
                        </span>
                    </div>
                    <div className="text-base sm:text-xl font-extrabold mt-1.5 whitespace-nowrap">৳ {fmt(finalPay)}</div>
                    <div className="text-[10px] sm:text-xs opacity-90 mt-0.5 truncate">
                        {hasCompany ? 'You have to pay' : 'Select a company'}
                    </div>
                </div>
                <div className="rounded-xl p-3 sm:p-4 bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md">
                    <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-bold">Get Amount</span>
                        <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                            <FaArrowDown size={10} />
                        </span>
                    </div>
                    <div className="text-base sm:text-xl font-extrabold mt-1.5 whitespace-nowrap">৳ {fmt(finalGet)}</div>
                    <div className="text-[10px] sm:text-xs opacity-90 mt-0.5 truncate">
                        {hasCompany ? 'You will receive' : 'Select a company'}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-3 xl:grid-cols-6 gap-1.5 sm:gap-2">
                {[
                    { key: 'open', label: 'Opening', icon: FaBalanceScale, tone: 'brand', pay: openingPay, get: openingGet },
                    ...TABS.map((t) => ({
                        key: t.key,
                        label: t.label,
                        icon: t.icon,
                        tone: t.tone,
                        pay: balances[t.key].pay,
                        get: balances[t.key].get,
                    })),
                ].map((it) => {
                    const Icon = it.icon;
                    const net = r2(it.pay - it.get);
                    return (
                        <div
                            key={it.key}
                            className="min-w-0 bg-white rounded-xl border border-slate-200 p-2 flex flex-col items-center text-center gap-1 lg:flex-row lg:text-left lg:gap-2 lg:p-2.5"
                        >
                            <span className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center ${TONE_ICON[it.tone] || TONE_ICON.brand}`}>
                                <Icon size={12} />
                            </span>
                            <div className="min-w-0 w-full">
                                <p className="text-[9.5px] sm:text-[10.5px] font-bold text-slate-500 leading-tight line-clamp-2 lg:truncate">
                                    {it.label}
                                </p>
                                <p
                                    className={`text-[11px] sm:text-xs font-extrabold mt-0.5 whitespace-nowrap ${net > 0 ? 'text-rose-600' : net < 0 ? 'text-sky-600' : 'text-slate-300'}`}
                                >
                                    {net > 0 ? `Pay ৳${fmt(net)}` : net < 0 ? `Get ৳${fmt(-net)}` : '৳ 0'}
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {!hasCompany ? (
                <EmptyEntity word="company" />
            ) : (
                <>
                    <LedgerTabs
                        tabs={TABS.map((t) => ({
                            key: t.key,
                            label: `${t.label} (${data[t.key].length})`,
                            icon: t.icon,
                            active: activeTab === t.key,
                            onClick: () => setActiveTab(t.key),
                        }))}
                    />

                    <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                        <div className="flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => setShowFilters((v) => !v)}
                                aria-expanded={showFilters}
                                className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                            >
                                <FaFilter className="text-brand-600" size={13} /> Filter & Search
                                {Object.values(filters).filter(Boolean).length > 0 && (
                                    <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">
                                        {Object.values(filters).filter(Boolean).length}
                                    </span>
                                )}
                                <span className="text-xs font-medium text-brand-600">{showFilters ? 'Hide' : 'Show'}</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                                <FaRedo size={11} /> Clear
                            </button>
                        </div>

                        <div className={`${showFilters ? 'block' : 'hidden'} mt-4 pt-4 border-t border-slate-100`}>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-3 sm:gap-3">
                                <div>
                                    <span className={labelCls}>Start Date</span>
                                    <DateInput name="startDate" value={filters.startDate} onChange={handleFilterChange} placeholder="Start date" />
                                </div>
                                <div>
                                    <span className={labelCls}>End Date</span>
                                    <DateInput name="endDate" value={filters.endDate} onChange={handleFilterChange} placeholder="End date" />
                                </div>
                                <div>
                                    <span className={labelCls}>Invoice Number</span>
                                    <ComboBox
                                        value={filters.invoiceNo}
                                        placeholder="Search or select invoice..."
                                        options={invoiceOptions}
                                        emptyText="No invoice found"
                                        onType={(v) => setFilters({ ...filters, invoiceNo: v })}
                                        onPick={(o) => setFilters({ ...filters, invoiceNo: o.value })}
                                        onClear={() => setFilters({ ...filters, invoiceNo: '' })}
                                    />
                                </div>
                                <div>
                                    <span className={labelCls}>Payment Method</span>
                                    <SelectBox
                                        value={filters.paymentMethod}
                                        options={methodOptions}
                                        onChange={(v) => setFilters({ ...filters, paymentMethod: v })}
                                        placeholder="All Methods"
                                    />
                                </div>
                                <div>
                                    <span className={labelCls}>Status</span>
                                    <SelectBox
                                        value={filters.status}
                                        options={statusOptions}
                                        onChange={(v) => setFilters({ ...filters, status: v })}
                                        placeholder="All"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <ListCard
                        title={
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-1.5 w-full min-w-0">
                                <span className="truncate">{`${selectedCompany} — ${tabMeta.label}`}</span>
                                <div className="flex flex-nowrap items-center gap-1 md:gap-2 overflow-x-auto">
                                    {chips.map((c) => (
                                        <span
                                            key={c.label}
                                            className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px] md:text-xs font-semibold"
                                        >
                                            {c.label}: ৳{fmt(c.value)}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        }
                        chips={[]}
                        note={`Showing ${filteredRows.length > 0 ? `${indexOfFirstItem + 1}-${Math.min(indexOfLastItem, filteredRows.length)}` : 0} of ${filteredRows.length} (${currentAll.length} total)`}
                        pager={filteredRows.length > 0 ? { page: currentPage, total: totalPages, onChange: setCurrentPage } : null}
                    >
                        {isDuePayTab ? (
                            <CompanyDuePayAc rows={currentRows} loading={loading} />
                        ) : (
                            <>
                                {/* Mobile compact cards */}
                                <div className="hidden p-1.5 space-y-1.5">
                                    {loading ? (
                                        <div className="py-8 text-center text-xs text-slate-400">Loading...</div>
                                    ) : currentRows.length === 0 ? (
                                        <div className="py-8 text-center text-xs text-slate-400">No records found for this company!</div>
                                    ) : (
                                        currentRows.map((r) => {
                                            const amts = isPurchaseTab
                                                ? [
                                                    [r.isReceivable ? 'Rcvbl' : 'Payable', r.isReceivable ? r.receivable : r.total, 'text-brand-600'],
                                                    [r.isReceivable ? 'Recv' : 'Paid', r.isReceivable ? r.received : r.paid, 'text-emerald-600'],
                                                    ['Pay', r.due, 'text-rose-600'],
                                                    ['Get', r.extra, 'text-sky-600'],
                                                ]
                                                : [
                                                    ['Return', r.total, 'text-orange-600'],
                                                    ['Recv', r.paid, 'text-emerald-600'],
                                                    ['Pay', r.due, 'text-rose-600'],
                                                    ['Get', r.extra, 'text-sky-600'],
                                                ];
                                            const method = isPurchaseTab || r.payment ? r.method : '';
                                            const goInvoice = () =>
                                                isPurchaseTab
                                                    ? navigate(`/purchase-details/${r.id}`)
                                                    : navigate(r.nav.path, r.nav.state ? { state: r.nav.state } : undefined);
                                            return (
                                                <div
                                                    key={r.key}
                                                    className="relative rounded-xl border border-slate-200 bg-white pl-3 pr-2 py-1.5 shadow-sm"
                                                >
                                                    <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${isPurchaseTab ? 'bg-brand-500' : 'bg-orange-400'}`} />
                                                    <div className="flex items-stretch gap-2">
                                                        <div className="min-w-0 flex-1 flex flex-col justify-between gap-0.5">
                                                            <div className="flex items-center gap-1.5 min-w-0">
                                                                <button
                                                                    type="button"
                                                                    onClick={goInvoice}
                                                                    className="shrink-0 bg-brand-50 text-brand-700 px-1.5 py-px rounded-full text-[11px] font-bold leading-tight cursor-pointer"
                                                                >
                                                                    #{r.invoiceNo}
                                                                </button>
                                                                {method && (
                                                                    <span className="shrink-0 bg-slate-100 text-slate-700 px-1.5 py-px rounded-full text-[9px] font-bold leading-tight">
                                                                        {method}
                                                                    </span>
                                                                )}
                                                                {!isPurchaseTab && !r.payment && <NotUsed />}
                                                                {!isPurchaseTab && r.fromPurchase && (
                                                                    <span className="shrink-0 bg-violet-50 text-violet-700 px-1.5 py-px rounded-full text-[9px] font-bold leading-tight">
                                                                        From Purchase
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                                <span className="uppercase text-slate-400 font-bold">{isPurchaseTab ? 'Purchase: ' : 'Return: '}</span>
                                                                {(isPurchaseTab ? r.purchaseDate : r.returnDate) || 'N/A'}
                                                            </p>
                                                            {isPurchaseTab && (
                                                                <p className="text-[10.5px] text-slate-500 leading-snug">
                                                                    <span className="uppercase text-slate-400 font-bold">Received: </span>
                                                                    {r.receiveDate || (
                                                                        <span className="px-1.5 py-px bg-amber-100 text-amber-700 rounded-full text-[9px] font-bold">Not Received</span>
                                                                    )}
                                                                </p>
                                                            )}
                                                            {isPurchaseTab && (
                                                                <p className="text-[10.5px] text-emerald-700 font-semibold leading-snug">
                                                                    <span className="uppercase text-slate-400 font-bold">Paid: </span>
                                                                    {formatDateOnly(r.paymentDate) || 'N/A'}
                                                                </p>
                                                            )}
                                                            {isPurchaseTab && r.paymentEditedAt && (
                                                                <div>
                                                                    <EditedTag value={r.paymentEditedAt} />
                                                                </div>
                                                            )}
                                                            {!isPurchaseTab && r.editedAt && (
                                                                <div>
                                                                    <EditedTag value={r.editedAt} />
                                                                </div>
                                                            )}
                                                            {(isPurchaseTab || r.payment) && r.account && (
                                                                <p className="text-[10.5px] text-slate-500 leading-snug break-words">
                                                                    <span className="uppercase text-slate-400 font-bold">AC: </span>
                                                                    {r.account}
                                                                </p>
                                                            )}
                                                            {!isPurchaseTab && !r.payment && (
                                                                <p className="text-[10.5px] text-slate-500 leading-snug">
                                                                    <span className="uppercase text-slate-400 font-bold">AC: </span>
                                                                    <NotUsed />
                                                                </p>
                                                            )}
                                                            {isPurchaseTab && (r.damageAdj > 0 || r.bulkAdj > 0 || r.prevAdjAmount > 0) && (
                                                                <div className="flex flex-wrap gap-x-1 gap-y-0.5">
                                                                    {r.damageAdj > 0 && (
                                                                        <span className="px-1.5 py-px rounded-full bg-red-50 text-red-600 text-[9px] font-semibold">Damage: ৳{fmt(r.damageAdj)}</span>
                                                                    )}
                                                                    {r.bulkAdj > 0 && (
                                                                        <span className="px-1.5 py-px rounded-full bg-violet-50 text-violet-600 text-[9px] font-semibold">Bulk: ৳{fmt(r.bulkAdj)}</span>
                                                                    )}
                                                                    {r.prevAdjAmount > 0 && r.prevAdjType === 'Due' && (
                                                                        <span className="px-1.5 py-px rounded-full bg-rose-50 text-rose-600 text-[9px] font-semibold">Due Adj: ৳{fmt(r.prevAdjAmount)}</span>
                                                                    )}
                                                                    {r.prevAdjAmount > 0 && r.prevAdjType === 'Get' && (
                                                                        <span className="px-1.5 py-px rounded-full bg-sky-50 text-sky-600 text-[9px] font-semibold">Get Adj: ৳{fmt(r.prevAdjAmount)}</span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="shrink-0 w-[108px] flex flex-col justify-center gap-px">
                                                            {amts.map(([l, v, c]) => (
                                                                <div key={l} className="flex items-center justify-between rounded-md bg-slate-50 px-1.5 py-px">
                                                                    <span className="text-[9px] font-bold text-slate-400 uppercase">{l}</span>
                                                                    <span className={`text-[10.5px] font-bold whitespace-nowrap ${c}`}>৳{fmt(v)}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>

                                {/* Desktop table */}
                                <div className="block w-full min-w-0">
                                    <LedgerTable
                                        columns={isPurchaseTab ? purchaseCols : returnCols}
                                        rows={currentRows}
                                        loading={loading}
                                        emptyText="No records found for this company!"
                                    />
                                </div>
                            </>
                        )}
                    </ListCard>
                </>
            )}
        </LedgerShell>
    );
};

export default CompanyAccountAc;