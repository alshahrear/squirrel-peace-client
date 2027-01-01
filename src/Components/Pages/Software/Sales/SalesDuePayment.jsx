import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { FaStickyNote, FaTimes, FaPlus, FaMinus, FaChevronDown, FaFilter, FaRedo, FaClock, FaTrash } from 'react-icons/fa';
import SalesDuePaymentForm from './SalesDuePaymentForm';
import { calcCustomerBalance } from '../../Software/Contact/Customer/CustomerAccountAc';
import { fetchAccountBalance } from '../../Software/Account/AccountBalance';
import useCan from '../../../../hooks/useCan';
import useUndoDelete from '../../../../hooks/useUndoDelete';
import useDraftState, { clearDraft } from '../../../../hooks/useDraftState';
import { highlightField } from '../../../../hooks/fieldHighlight';
import { DateInput, ComboBox, PopStyle, RowMenu } from '../Product/ProductUi';
import { inputCls, labelCls, Pill, Pager, ListSkeleton, Empty } from '../Purchase/PurchaseUi';

const getTodayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const emptyForm = () => ({
    customer: '',
    customerId: '',
    customerContact: '',
    date: getTodayISO(),
    paymentMethod: '',
    accountKey: '',
    amount: '',
    note: '',
    type: 'Get',
    collectedRole: '',
    collectedById: '',
    collectedBy: '',
});

const displayFormattedDate = (dateString) => {
    if (!dateString) return '';
    const [year, month, day] = dateString.split('-');
    if (!year || !month || !day) return dateString;
    const dateObj = new Date(year, month - 1, day);
    return dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const generateInvoiceNo = () => {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${yy}${mm}${dd}${hh}${min}${ss}`;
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

const getAccountKey = (inv) => {
    if (inv.accountType === 'Bank') return `${inv.bankName}-${inv.accountNumber}-${inv.accountBranch}`;
    if (inv.accountType === 'Mobile Banking') return `${inv.accountName}-${inv.accountNumber}`;
    return 'cash';
};

const getAccountLabel = (method, acc = {}) => {
    if (method === 'Bank') return `${acc.bankName || ''} - ${acc.accountNumber || ''}`;
    if (method === 'Mobile Banking') return `${acc.accountName || ''} - ${acc.accountNumber || ''}`;
    return 'Cash';
};

// Get = customer theke nilam, Pay = customer ke dilam
const getDueType = (p) =>
    p?.type === 'Pay' || p?.status === 'Pay' || p?.paymentAccount?.dueType === 'Pay' ? 'Pay' : 'Get';

const money = (n) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const roleKey = (v) => String(v || '').toLowerCase().replace(/[\s_-]+/g, '');

// SR থাকলে SR, না থাকলে Delivery Man, দুটোই না থাকলে Super Admin
const collectorOf = (p) => {
    if (p.collectedByRole) {
        return { role: p.collectedByRole, name: p.collectedBy || (roleKey(p.collectedByRole) === 'superadmin' ? 'Super Admin' : ''), id: p.collectedById || '' };
    }
    if (p.srId || p.sr) return { role: 'SR', name: p.sr || '', id: p.srId || '' };
    if (p.deliveredById || p.deliveredBy) return { role: 'Delivery Man', name: p.deliveredBy || '', id: p.deliveredById || '' };
    return { role: 'Super Admin', name: 'Super Admin', id: '' };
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

const SalesDuePayment = () => {
    const can = useCan('sales_due_payment');
    const [allPayments, setPayments] = useState([]);
    const { isHidden, deleteWithUndo } = useUndoDelete();
    const payments = allPayments.filter((p) => !isHidden(p._id));
    const [customers, setCustomers] = useState([]);
    const [investments, setInvestments] = useState([]);
    const [sales, setSales] = useState([]);
    const [users, setUsers] = useState([]);
    const [bulkReturns, setBulkReturns] = useState([]);
    const [damageReturns, setDamageReturns] = useState([]);
    const [formData, setFormData] = useDraftState('salesDuePaymentForm:new', emptyForm);
    const [formKey, setFormKey] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isFormOpen, setIsFormOpen] = useDraftState('salesDuePaymentForm:open', false);
    const [loading, setLoading] = useState(true);
    const submitLock = useRef(false);
    const [dataReady, setDataReady] = useState(false);

    const [selectedNote, setSelectedNote] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const EMPTY_FILTERS = {
        startDate: '',
        endDate: '',
        customer: '',
        customerContact: '',
        invoiceNo: '',
        status: '',
        collectedRole: '',
        collectedUser: '',
        collectedUserId: '',
    };
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [roles, setRoles] = useState([]);

    const showToast = (message, type = 'success') => (type === 'error' ? toast.error(message) : toast.success(message));

    const fetchPayments = async () => {
        try {
            const res = await fetch('http://localhost:5000/sales-due-payment');
            const data = await res.json();
            setPayments(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching due payments:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPayments();
        const load = async (url, setter) => {
            const res = await fetch(url);
            const data = await res.json();
            if (!res.ok || !Array.isArray(data)) throw new Error('load failed');
            setter(data);
        };

        Promise.all([
            load('http://localhost:5000/sales-due-payment', setPayments),
            load('http://localhost:5000/customer', setCustomers),
            load('http://localhost:5000/sales', setSales),
            load('http://localhost:5000/sales-bulk-return', setBulkReturns),
            load('http://localhost:5000/sales-damage', setDamageReturns),
            load('http://localhost:5000/investment', setInvestments),
            load('http://localhost:5000/user', setUsers),
            load('http://localhost:5000/userRole', setRoles),
        ])
            .then(() => setDataReady(true))
            .catch((error) => {
                console.error('Error loading data:', error);
                toast.error('ডাটা পুরো load হয়নি, page reload করুন!');
            });
    }, []);

    // ---------------- SR / Delivery Man list ----------------
    const roleOf = (u) => String(u.role || u.userRole || u.designation || '').toLowerCase();
    const srFiltered = users.filter((u) => roleOf(u).includes('sr'));
    const deliveryFiltered = users.filter((u) => roleOf(u).includes('deliver'));
    const srList = srFiltered.length > 0 ? srFiltered : users;
    const deliveryList = deliveryFiltered.length > 0 ? deliveryFiltered : users;
    const userPh = (id) => {
        const ph = users.find((u) => String(u._id) === String(id))?.phone;
        return ph ? ` (${ph})` : '';
    };
    const getUserPhone = (id) => users.find((u) => String(u._id) === String(id))?.phone || '';
    const collectorLabel = (p) => {
        const c = collectorOf(p);
        return c.role === 'Super Admin' ? 'Super Admin' : `${c.name || 'N/A'} (${c.role})`;
    };
    const collectorPhone = (p) => {
        const c = collectorOf(p);
        return c.role === 'Super Admin' ? '' : getUserPhone(c.id);
    };

    // ---------------- Payment accounts ----------------
    const accountTypes = [...new Set(investments.map((inv) => inv.accountType).filter(Boolean))];

    const uniqueAccountsMap = new Map();
    investments
        .filter((inv) => inv.accountType === formData.paymentMethod)
        .forEach((inv) => {
            const key = getAccountKey(inv);
            if (!uniqueAccountsMap.has(key)) uniqueAccountsMap.set(key, inv);
        });
    const uniqueAccounts = Array.from(uniqueAccountsMap.values());

    // ---------------- Balance ----------------
    const balance = (() => {
        const ph = String(formData.customerContact || '').trim();
        const nm = String(formData.customer || '').trim().toLowerCase();
        const keep = (n, p) =>
            !ph || String(n || '').trim().toLowerCase() !== nm || !String(p || '').trim() || String(p).trim() === ph;
        const b = calcCustomerBalance(
            {
                sales: sales.filter((s) => keep(s.customer, s.phone)),
                bulkReturns: bulkReturns.filter((x) => keep(x.customer, x.phone)),
                damageReturns: damageReturns.filter((x) => keep(x.customer, x.phone)),
                duePayments: payments.filter((x) => keep(x.customer, x.customerContact)),
                customers: ph ? customers.filter((c) => keep(c.businessName, c.contactNumber)) : customers,
            },
            formData.customer
        );
        return { pay: b.net > 0 ? b.net : 0, get: b.net < 0 ? -b.net : 0 };
    })();

    // ---------------- Submit ----------------
    const mark = (id, selector = 'input') => highlightField(document.getElementById(id)?.querySelector(selector));
    const jump = (id, message, selector) => {
        showToast(message, 'error');
        mark(id, selector);
    };
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!can.canAdd) {
            showToast('আপনার Add করার অনুমতি নেই!', 'error');
            return;
        }
        if (submitLock.current) return;
        if (!dataReady) return showToast('ডাটা এখনো পুরো load হয়নি!', 'error');

        if (!formData.collectedRole) return jump('sdp-role', 'Collected By is required!', 'button');
        if (roleKey(formData.collectedRole) !== 'superadmin' && !formData.collectedById) {
            return jump('sdp-person', `${formData.collectedRole} Name is required!`);
        }
        if (!formData.customer) return jump('sdp-customer', 'Customer is required!');
        if (!formData.date) return jump('sdp-date', 'Date is required!', 'input, button');
        if (!formData.paymentMethod) return jump('sdp-method', 'Please select a payment method!', 'button');

        const selectedAccountInfo = uniqueAccounts.find((inv) => getAccountKey(inv) === formData.accountKey);
        if (!selectedAccountInfo) return jump('sdp-account', 'Please select an account!', 'button');
        if (!(Number(formData.amount) > 0)) {
            return jump('sdp-amount', 'Amount is required!', 'input:not([type="checkbox"])');
        }

        let paymentAccount = {};
        if (formData.paymentMethod === 'Bank') {
            paymentAccount = {
                bankName: selectedAccountInfo.bankName || '',
                accountNumber: selectedAccountInfo.accountNumber || '',
                accountBranch: selectedAccountInfo.accountBranch || '',
            };
        } else if (formData.paymentMethod === 'Mobile Banking') {
            paymentAccount = {
                accountName: selectedAccountInfo.accountName || '',
                accountNumber: selectedAccountInfo.accountNumber || '',
            };
        } else {
            paymentAccount = { accountName: 'Cash' };
        }

        const dueType = formData.type === 'Pay' ? 'Pay' : 'Get';

        submitLock.current = true;
        setIsSubmitting(true);
        const releaseLock = () => {
            setIsSubmitting(false);
            submitLock.current = false;
        };

        // Pay hole oi account e porjapto balance ache kina
        if (dueType === 'Pay') {
            const payAmt = Math.round((Number(formData.amount) || 0) * 100) / 100;
            let available = 0;
            try {
                available = Number(await fetchAccountBalance(paymentAccount)) || 0;
            } catch (err) {
                console.error('Balance check failed:', err);
                showToast('Account balance check korte problem hoyeche, abar try korun!', 'error');
                releaseLock();
                return;
            }
            available = Math.round(available * 100) / 100;
            if (available <= 0 || payAmt > available) {
                jump('sdp-amount', `Ei account e etoh balance nai! Available: ৳${money(Math.max(available, 0))}`, 'input:not([type="checkbox"])');
                releaseLock();
                return;
            }
        }

        // Credit limit check (Pay dile)
        if (dueType === 'Pay') {
            const custInfo =
                customers.find((c) => String(c._id) === String(formData.customerId)) ||
                customers.find(
                    (c) =>
                        String(c.businessName || '').trim().toLowerCase() ===
                        String(formData.customer || '').trim().toLowerCase() &&
                        (!formData.customerContact ||
                            String(c.contactNumber || '').trim() === String(formData.customerContact).trim())
                );
            const limitRaw = custInfo?.creditLimit;
            const hasLimit =
                limitRaw !== undefined && limitRaw !== null && String(limitRaw).trim() !== '' && !isNaN(Number(limitRaw));
            if (hasLimit) {
                const limit = Number(limitRaw);
                const payAmt = Math.round((Number(formData.amount) || 0) * 100) / 100;
                const netAfter = Math.round((balance.pay - balance.get - payAmt) * 100) / 100;
                const getAfter = netAfter < 0 ? -netAfter : 0;
                if (getAfter > limit) {
                    jump(
                        'sdp-amount',
                        `Credit limit cross hoye jabe! Limit: ৳${limit}, Total Get hobe: ৳${getAfter}. Pay amount kom din.`,
                        'input:not([type="checkbox"])'
                    );
                    releaseLock();
                    return;
                }
            }
        }

        const payload = {
            customer: formData.customer,
            customerId: formData.customerId,
            customerContact: formData.customerContact,
            collectedByRole: formData.collectedRole,
            collectedById: roleKey(formData.collectedRole) === 'superadmin' ? '' : formData.collectedById,
            collectedBy: roleKey(formData.collectedRole) === 'superadmin' ? 'Super Admin' : formData.collectedBy,
            srId: roleKey(formData.collectedRole) === 'sr' ? formData.collectedById : '',
            sr: roleKey(formData.collectedRole) === 'sr' ? formData.collectedBy : '',
            deliveredById: roleKey(formData.collectedRole) === 'deliveryman' ? formData.collectedById : '',
            deliveredBy: roleKey(formData.collectedRole) === 'deliveryman' ? formData.collectedBy : '',
            date: formData.date,
            paymentMethod: formData.paymentMethod,
            paymentAccount: { ...paymentAccount, dueType },
            amount: Math.round((Number(formData.amount) || 0) * 100) / 100,
            note: formData.note.trim(),
            type: dueType,
            status: dueType,
            invoiceNo: generateInvoiceNo(),
        };

        try {
            const res = await fetch('http://localhost:5000/sales-due-payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (res.ok && data.insertedId) {
                showToast('Payment added successfully!', 'success');
                clearDraft('salesDuePaymentForm:new');
                setFormData(emptyForm());
                setFormKey((prev) => prev + 1);
                setIsFormOpen(false);
                setCurrentPage(1);
                fetchPayments();
            } else {
                showToast(data?.message || 'Failed to add payment!', 'error');
            }
        } catch (error) {
            console.error('Error saving due payment:', error);
            showToast('Failed to add payment!', 'error');
        } finally {
            setIsSubmitting(false);
            setTimeout(() => {
                submitLock.current = false;
            }, 1000);
        }
    };

    // ---------------- Delete ----------------
    const handleDelete = (id) => {
        if (!can.canDelete) return showToast('আপনার Delete করার অনুমতি নেই!', 'error');
        Swal.fire({
            title: 'Are you sure?',
            text: 'This payment will be deleted!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, delete it!',
        }).then((result) => {
            if (!result.isConfirmed) return;
            const target = allPayments.find((p) => p._id === id);
            const invoice = target ? getInvoiceNo(target) : '';
            deleteWithUndo({
                id,
                name: invoice ? `#${invoice}` : 'Payment',
                request: async () => {
                    const res = await fetch(`http://localhost:5000/sales-due-payment/${id}`, { method: 'DELETE' });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok || !(data.deletedCount > 0)) {
                        throw { response: { data } };
                    }
                },
                onSuccess: () => setPayments((prev) => prev.filter((p) => p._id !== id)),
                errorMessage: 'Failed to delete payment!',
            });
        });
    };

    const handleOpenModal = (noteText) => {
        setSelectedNote(noteText || 'No note available for this payment.');
        setIsModalOpen(true);
    };

    // ---------------- Filters ----------------
    const handleFilterChange = (e) => {
        setFilters({ ...filters, [e.target.name]: e.target.value });
        setCurrentPage(1);
    };
    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setCurrentPage(1);
    };
    const setF = (patch) => {
        setFilters((f) => ({ ...f, ...patch }));
        setCurrentPage(1);
    };

    const getPhoneByName = (name) =>
        customers.find((c) => (c.businessName || '').trim().toLowerCase() === (name || '').trim().toLowerCase())?.contactNumber || '';
    const getPaymentPhone = (p) => p.customerContact || getPhoneByName(p.customer);

    const customerFilterOptions = (() => {
        const s = (filters.customer || '').toLowerCase();
        const exact = !!s && customers.some((c) => String(c.businessName || '').toLowerCase() === s);
        return customers
            .filter((c) => exact || !s || String(c.businessName || '').toLowerCase().includes(s) || String(c.contactNumber || '').toLowerCase().includes(s))
            .slice(0, 200)
            .map((c) => ({ key: c._id, title: c.businessName, sub: c.contactNumber ? `📞 ${c.contactNumber}` : '', raw: c, value: c }));
    })();

    const invoiceFilterOptions = (() => {
        const s = (filters.invoiceNo || '').toLowerCase();
        const exact = !!s && payments.some((p) => getInvoiceNo(p).toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const p of payments) {
            const v = getInvoiceNo(p);
            if (!v || seen.has(v)) continue;
            if (s && !exact && !v.toLowerCase().includes(s)) continue;
            seen.add(v);
            out.push({ key: `inv-${v}`, title: v, sub: p.customer || '', raw: v, value: v });
        }
        return out.slice(0, 100);
    })();

    const statusOptions = [
        { value: '', label: 'All' },
        { value: 'Get', label: 'Get' },
        { value: 'Pay', label: 'Pay' },
    ];

    const collectedRoleOptions = (() => {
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

    const showCollectedUser = !!filters.collectedRole && roleKey(filters.collectedRole) !== 'superadmin';

    const collectedUserOptions = (() => {
        if (!showCollectedUser) return [];
        const s = (filters.collectedUser || '').toLowerCase();
        const list = users.filter((u) => roleKey(u.role) === roleKey(filters.collectedRole));
        const exact = !!s && list.some((u) => String(u.name || '').toLowerCase() === s);
        return list
            .filter((u) => exact || !s || String(u.name || '').toLowerCase().includes(s) || String(u.phone || '').toLowerCase().includes(s))
            .map((u) => ({ key: u._id, title: u.name, sub: u.phone ? `📞 ${u.phone}` : '', raw: u, value: u }));
    })();

    const filteredPayments = payments.filter((p) => {
        if (filters.startDate && (!p.date || p.date < filters.startDate)) return false;
        if (filters.endDate && (!p.date || p.date > filters.endDate)) return false;
        if (filters.customer && !p.customer?.toLowerCase().includes(filters.customer.toLowerCase())) return false;
        if (filters.customerContact) {
            const phone = getPaymentPhone(p);
            if (phone && phone !== filters.customerContact) return false;
        }
        if (filters.invoiceNo && !getInvoiceNo(p).toLowerCase().includes(filters.invoiceNo.toLowerCase())) return false;
        if (filters.status && getDueType(p) !== filters.status) return false;
        if (filters.collectedRole) {
            const c = collectorOf(p);
            if (roleKey(c.role) !== roleKey(filters.collectedRole)) return false;
            if (roleKey(filters.collectedRole) !== 'superadmin') {
                if (filters.collectedUserId) {
                    if (String(c.id) !== String(filters.collectedUserId)) return false;
                } else if (filters.collectedUser && !String(c.name || '').toLowerCase().includes(filters.collectedUser.toLowerCase())) {
                    return false;
                }
            }
        }
        return true;
    });

    const totalFilteredAmount = filteredPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    // ---------------- Pagination ----------------
    const totalPages = Math.ceil(filteredPayments.length / itemsPerPage) || 1;
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentPayments = filteredPayments.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const activeCount = ['startDate', 'endDate', 'customer', 'invoiceNo', 'status', 'collectedRole', 'collectedUser'].filter((k) => filters[k]).length;

    const typePill = (p) => (getDueType(p) === 'Get' ? <Pill tone="green">Get</Pill> : <Pill tone="rose">Pay</Pill>);
    const menuItems = (p) => [{ label: 'Delete', icon: <FaTrash size={12} />, tone: 'rose', onClick: () => handleDelete(p._id) }];

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <PopStyle />
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Sales Due Payment</h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">Receive customer dues and keep track of every payment.</p>
                    </div>
                    {isFormOpen ? (
                        <button
                            type="button"
                            onClick={() => setIsFormOpen(false)}
                            className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 w-full sm:w-auto cursor-pointer"
                        >
                            <FaMinus size={12} /> Close Form
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => (can.canAdd ? setIsFormOpen(true) : showToast('আপনার Add করার অনুমতি নেই!', 'error'))}
                            className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 w-full sm:w-auto cursor-pointer"
                        >
                            <FaPlus size={12} /> Add Due Payment
                        </button>
                    )}
                </div>

                {isFormOpen && (
                    <SalesDuePaymentForm
                        key={formKey}
                        formData={formData}
                        setFormData={setFormData}
                        handleSubmit={handleSubmit}
                        customers={customers}
                        accountTypes={accountTypes}
                        uniqueAccounts={uniqueAccounts}
                        getAccountKey={getAccountKey}
                        dueAmount={!dataReady ? 0 : formData.type === 'Pay' ? balance.pay : balance.get}
                        roles={roles}
                        users={users}
                        isSubmitting={isSubmitting}
                    />
                )}

                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setFiltersOpen((v) => !v)}
                            aria-expanded={filtersOpen}
                            className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" /> Filter & Search
                            {activeCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-bold">
                                    {activeCount}
                                </span>
                            )}
                            <span className="text-xs font-medium text-brand-600">
                                {filtersOpen ? 'Hide' : 'Show'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="inline-flex items-center gap-1.5 min-h-[36px] text-xs bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 px-3 rounded-full font-semibold cursor-pointer"
                        >
                            <FaRedo size={10} /> Clear All
                        </button>
                    </div>

                    <div className={`${filtersOpen ? 'block' : 'hidden'} mt-4 pt-4 border-t border-slate-100`}>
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
                                <span className={labelCls}>Customer</span>
                                <ComboBox
                                    value={filters.customer}
                                    placeholder="Search or select customer..."
                                    options={customerFilterOptions}
                                    emptyText="No customer found"
                                    onType={(v) => setF({ customer: v, customerContact: '' })}
                                    onPick={(o) => setF({ customer: o.raw.businessName, customerContact: o.raw.contactNumber || '' })}
                                    onClear={() => setF({ customer: '', customerContact: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Invoice Number</span>
                                <ComboBox
                                    value={filters.invoiceNo}
                                    placeholder="Search or select invoice..."
                                    options={invoiceFilterOptions}
                                    emptyText="No invoice found"
                                    onType={(v) => setF({ invoiceNo: v })}
                                    onPick={(o) => setF({ invoiceNo: o.raw })}
                                    onClear={() => setF({ invoiceNo: '' })}
                                />
                            </div>
                            <div>
                                <span className={labelCls}>Status</span>
                                <SelectBox value={filters.status} options={statusOptions} onChange={(v) => setF({ status: v })} placeholder="All" />
                            </div>
                            <div>
                                <span className={labelCls}>Collected By</span>
                                <SelectBox
                                    value={filters.collectedRole}
                                    options={collectedRoleOptions}
                                    onChange={(v) => setF({ collectedRole: v, collectedUser: '', collectedUserId: '' })}
                                    placeholder="All"
                                />
                            </div>
                            {showCollectedUser && (
                                <div>
                                    <span className={labelCls}>{filters.collectedRole} Name</span>
                                    <ComboBox
                                        value={filters.collectedUser}
                                        placeholder={`Search or select ${filters.collectedRole}...`}
                                        options={collectedUserOptions}
                                        emptyText={`No ${filters.collectedRole} found`}
                                        onType={(v) => setF({ collectedUser: v, collectedUserId: '' })}
                                        onPick={(o) => setF({ collectedUser: o.raw.name, collectedUserId: o.raw._id })}
                                        onClear={() => setF({ collectedUser: '', collectedUserId: '' })}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* History */}
                <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-slate-800">Due Payment History</h2>
                        <div className="flex flex-wrap items-center gap-2">
                            <Pill tone="brand">Total: ৳ {money(totalFilteredAmount)}</Pill>
                            <Pill tone="slate">{filteredPayments.length} of {payments.length}</Pill>
                        </div>
                    </div>

                    {loading ? (
                        <ListSkeleton />
                    ) : filteredPayments.length === 0 ? (
                        <Empty text="No matching payments found!" />
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentPayments.map((p) => {
                                    const isGetRow = getDueType(p) === 'Get';
                                    const phone = getPaymentPhone(p);
                                    return (
                                        <div key={p._id} className="relative rounded-xl border border-slate-200 bg-white pl-3 pr-2 py-2 shadow-sm">
                                            <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${isGetRow ? 'bg-emerald-500' : 'bg-rose-400'}`} />
                                            <div className="flex items-stretch gap-2">
                                                <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="font-bold text-[13px] text-brand-700 truncate leading-tight min-w-0">{p.customer}</p>
                                                        {phone && (
                                                            <span className="shrink-0 text-[10px] font-semibold text-slate-600 bg-slate-100 rounded-full px-1.5 py-px leading-tight">
                                                                📞 {phone}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <span className="shrink-0 px-1.5 py-px rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold leading-tight">
                                                            #{getInvoiceNo(p) || 'N/A'}
                                                        </span>
                                                        <span className="text-[10px] text-slate-500 leading-tight truncate min-w-0">{displayFormattedDate(p.date)}</span>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                        <span className="uppercase text-slate-400 font-bold">{p.paymentMethod || 'Method'}: </span>
                                                        {getAccountLabel(p.paymentMethod, p.paymentAccount)}
                                                    </p>
                                                    <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                        <span className="uppercase text-slate-400 font-bold">Collected By: </span>
                                                        {collectorLabel(p)}
                                                    </p>
                                                    {collectorPhone(p) && <p className="text-[10.5px] text-slate-500 leading-snug truncate">📞 {collectorPhone(p)}</p>}
                                                </div>

                                                <div className="shrink-0 w-[104px] flex flex-col items-end justify-between gap-1.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            aria-label="Note"
                                                            onClick={() => handleOpenModal(p.note)}
                                                            className="inline-flex items-center gap-1 h-6 px-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-[10px] font-semibold cursor-pointer"
                                                        >
                                                            <FaStickyNote size={9} /> Note
                                                        </button>
                                                        <RowMenu compact items={menuItems(p)} />
                                                    </div>
                                                    <div className={`w-full rounded-lg px-2 py-1.5 text-right ${isGetRow ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                                                        <div className="flex items-center justify-between gap-1">
                                                            <span className={`px-1.5 py-px rounded-full text-[9px] font-bold leading-tight ${isGetRow ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                                                {isGetRow ? 'Get' : 'Pay'}
                                                            </span>
                                                            <span className="text-[9px] uppercase font-bold leading-none text-slate-400">Amount</span>
                                                        </div>
                                                        <p className={`text-[12.5px] font-extrabold leading-tight mt-1 whitespace-nowrap ${isGetRow ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                            ৳ {money(p.amount)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="block w-full min-w-0 overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-xs [&_th]:!text-center [&_td]:!text-center [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                                    <thead className="bg-slate-50 text-slate-600 uppercase tracking-wide">
                                        <tr>
                                            <th className="px-3 py-3">Date</th>
                                            <th className="px-3 py-3">Customer</th>
                                            <th className="px-3 py-3">Invoice</th>
                                            <th className="px-3 py-3">Collected By</th>
                                            <th className="px-3 py-3">Method</th>
                                            <th className="px-3 py-3">Account</th>
                                            <th className="px-3 py-3">Amt</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-3 py-3">Note</th>
                                            <th className="px-3 py-3 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-700">
                                        {currentPayments.map((p) => {
                                            const phone = getPaymentPhone(p);
                                            const col = collectorOf(p);
                                            const colPhone = collectorPhone(p);
                                            const isGetRow = getDueType(p) === 'Get';
                                            return (
                                                <tr key={p._id} className="align-middle hover:bg-slate-50">
                                                    <td className="px-3 py-3">
                                                        <div className="flex items-center justify-center gap-1 text-[11px] text-orange-600 font-semibold">
                                                            <FaClock className="text-orange-500" size={10} />
                                                            {displayFormattedDate(p.date) || 'N/A'}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 font-bold text-slate-800">
                                                        {p.customer}
                                                        {phone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {phone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <span className="inline-block bg-brand-50 text-brand-700 px-2 py-1 rounded-lg text-xs font-semibold">{getInvoiceNo(p) || 'N/A'}</span>
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <div className="font-semibold text-slate-700">
                                                            {col.role === 'Super Admin' ? 'Super Admin' : col.name || 'N/A'}
                                                            {col.role !== 'Super Admin' && <span className="ml-1 text-[10px] font-semibold text-violet-600">({col.role})</span>}
                                                        </div>
                                                        {colPhone && <div className="text-[11px] font-medium text-slate-400 mt-0.5">📞 {colPhone}</div>}
                                                    </td>
                                                    <td className="px-3 py-3"><Pill tone="slate">{p.paymentMethod}</Pill></td>
                                                    <td className="px-3 py-3">
                                                        {p.paymentMethod === 'Bank' || p.paymentMethod === 'Mobile Banking' ? (
                                                            <>
                                                                <div className="text-[11px] font-bold text-slate-700">
                                                                    {(p.paymentMethod === 'Bank' ? p.paymentAccount?.bankName : p.paymentAccount?.accountName) || 'N/A'}
                                                                </div>
                                                                <div className="text-[11px] font-medium text-slate-400 mt-0.5">{p.paymentAccount?.accountNumber || ''}</div>
                                                            </>
                                                        ) : (
                                                            <div className="text-[11px] font-bold text-slate-700">Cash</div>
                                                        )}
                                                    </td>
                                                    <td className={`px-3 py-3 font-bold ${isGetRow ? 'text-emerald-600' : 'text-rose-600'}`}>৳{money(p.amount)}</td>
                                                    <td className="px-3 py-3">{typePill(p)}</td>
                                                    <td className="px-3 py-3">
                                                        <button type="button" onClick={() => handleOpenModal(p.note)} className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-semibold rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer">
                                                            <FaStickyNote size={10} /> View
                                                        </button>
                                                    </td>
                                                    <td className="px-3 py-3 text-center"><RowMenu items={menuItems(p)} /></td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <Pager
                                page={currentPage}
                                totalPages={totalPages}
                                onChange={handlePageChange}
                                from={indexOfFirstItem + 1}
                                to={Math.min(indexOfLastItem, filteredPayments.length)}
                                total={filteredPayments.length}
                            />
                        </>
                    )}
                </div>
            </div>

            {/* Note Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/50" onClick={() => setIsModalOpen(false)} />
                    <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-5">
                        <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
                            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                                <FaStickyNote className="text-brand-600" /> Payment Note
                            </h3>
                            <button type="button" aria-label="Close" onClick={() => setIsModalOpen(false)} className="w-10 h-10 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer">
                                <FaTimes size={16} />
                            </button>
                        </div>
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-slate-700 text-sm min-h-[80px] whitespace-pre-wrap break-words">
                            {selectedNote}
                        </div>
                        <div className="mt-4 flex justify-end">
                            <button type="button" onClick={() => setIsModalOpen(false)} className="bg-brand-600 text-white text-sm font-semibold px-5 py-2 cursor-pointer">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SalesDuePayment;