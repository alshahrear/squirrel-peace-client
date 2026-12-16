import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useDraftState from '../../../../hooks/useDraftState';
import { DateInput } from '../Product/ProductUi';
import { SearchSelect, matchesSearch, labelToISO, labelCls, inputCls } from './OrderAddOne';

const API_BASE = 'http://localhost:5000';

// আজকের ডেট ফরম্যাট করার ফাংশন (যেমন: "06 Sep 2026")
const getFormattedToday = () =>
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

// Customer রিসেট করার সময় যে field গুলো খালি হবে
const EMPTY_CUSTOMER_FIELDS = {
    customerId: '',
    customer: '',
    customerContact: '',
    customerAddress: '',
    shippingAddress: '',
};

const Card = ({ title, subtitle, right, children }) => (
    <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3">
        <div className="flex flex-nowrap items-start justify-between gap-3 mb-2 pb-2 border-b border-slate-100">
            <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-[15px] font-bold text-slate-800">{title}</h3>
                {subtitle && <p className="text-[11px] text-slate-500">{subtitle}</p>}
            </div>
            {right && <div className="shrink-0 pt-0.5">{right}</div>}
        </div>
        {children}
    </div>
);

// ------------------------------------------------------------------
// Order Form
// ------------------------------------------------------------------
const OrderForm = ({
    onAddProduct,
    addedProductIds = [],
    onFormDataChange,
    initialData = null,
    directSales = false,
    onDirectSalesChange = null,
    draftKey = 'orderNew',
}) => {
    const navigate = useNavigate();
    const [formData, setFormData] = useDraftState(`${draftKey}:form`, {
        customerId: '',
        customer: '',
        customerContact: '',
        customerAddress: '',
        route: '',
        date: getFormattedToday(),
        shippingAddress: '',
        srId: '',
        sr: '',
        deliveredById: '',
        deliveredBy: '',
        company: '',
        category: '',
    });

    // প্রতিটা select এর search box এর টেক্সট
    const [search, setSearch] = useDraftState(`${draftKey}:search`, {
        route: '',
        customer: '',
        sr: '',
        deliveredBy: '',
        company: '',
        category: '',
        product: '',
    });

    // API data
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [routes, setRoutes] = useState([]);

    // সিলেক্ট করা customer কোন product কত নিয়েছে
    const [topData, setTopData] = useState({ customerId: '', map: {} });
    useEffect(() => {
        const customerId = formData.customerId;
        if (!customerId) return;
        let cancelled = false;
        fetch(`${API_BASE}/sales/top-products?customerId=${encodeURIComponent(customerId)}`)
            .then((res) => res.json())
            .then((data) => {
                if (cancelled || !Array.isArray(data)) return;
                setTopData({
                    customerId,
                    map: Object.fromEntries(data.map((x) => [x.productId, x])),
                });
            })
            .catch((error) => console.error('Error fetching top products:', error));
        return () => {
            cancelled = true;
        };
    }, [formData.customerId]);
    const topMap = topData.customerId === formData.customerId ? topData.map : {};

    // এখন যে লগইন করা আছে (Dealer = Super Admin, Staff = তার role)
    const [me, setMe] = useState(null);
    useEffect(() => {
        fetch(`${API_BASE}/client/me`)
            .then((res) => res.json())
            .then((d) => {
                if (d && d.name)
                    setMe({
                        name: d.name,
                        role: d.isStaff ? d.role || 'Staff' : 'Super Admin',
                        isSr: d.isStaff === true && String(d.role || '').trim().toLowerCase() === 'sr',
                        assignedCompanies: Array.isArray(d.assignedCompanies) ? d.assignedCompanies : [],
                    });
            })
            .catch(() => { });
    }, []);

    const createdByText = initialData
        ? initialData.createdBy
            ? `${initialData.createdBy}${initialData.createdByRole ? ` (${initialData.createdByRole})` : ''}`
            : initialData.sr || 'N/A'
        : me
            ? `${me.name} (${me.role})`
            : '';

    // Save Route / Save DSR checkbox (database এ save থাকবে)
    const [saveRoute, setSaveRoute] = useState(false);
    const [saveDsr, setSaveDsr] = useState(false);

    // Customer আগে সিলেক্ট করলে route auto বসে lock হয়ে যাবে
    const [routeLocked, setRouteLocked] = useDraftState(`${draftKey}:routeLocked`, false);
    const updateSearch = (key, value) => setSearch((prev) => ({ ...prev, [key]: value }));
    const updateForm = (fields) => setFormData((prev) => ({ ...prev, ...fields }));

    // feature API তে enabled + value save করা
    const saveFeature = (key, enabled, value) =>
        fetch(`${API_BASE}/feature/${key}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled, value }),
        }).then((res) => {
            if (!res.ok) throw new Error('Save failed');
        });

    const handleToggleSaveRoute = (checked) => {
        if (checked && !formData.route) return;
        setSaveRoute(checked);
        if (checked) setRouteLocked(false); // save lock আগের auto-lock এর জায়গা নেবে
        saveFeature('orderSaveRoute', checked, checked ? formData.route : null).catch(() => setSaveRoute(!checked));
    };

    const handleToggleSaveDsr = (checked) => {
        if (checked && !formData.deliveredById) return;
        setSaveDsr(checked);
        saveFeature(
            'orderSaveDsr',
            checked,
            checked ? { id: formData.deliveredById, name: formData.deliveredBy } : null
        ).catch(() => setSaveDsr(!checked));
    };

    // Fetch all data
    useEffect(() => {
        const loadList = (endpoint, setter) => {
            fetch(`${API_BASE}/${endpoint}`)
                .then((res) => res.json())
                .then((data) => setter(Array.isArray(data) ? data : []))
                .catch((error) => console.error(`Error fetching ${endpoint}:`, error));
        };
        loadList('customer', setCustomers);
        loadList('user', setUsers);
        loadList('company', setCompanies);
        loadList('category', setCategories);
        loadList('product', setProducts);
        loadList('route', setRoutes);
    }, []);

    // Database এ saved Route ও DSR থাকলে ফর্মে বসিয়ে lock করা (edit mode এ লাগবে না)
    useEffect(() => {
        if (initialData) return;

        fetch(`${API_BASE}/feature/orderSaveRoute`)
            .then((res) => res.json())
            .then((data) => {
                if (data.enabled && data.value) {
                    updateForm({ route: data.value });
                    updateSearch('route', data.value);
                    setSaveRoute(true);
                }
            })
            .catch((error) => console.error('Error fetching saved route:', error));

        fetch(`${API_BASE}/feature/orderSaveDsr`)
            .then((res) => res.json())
            .then((data) => {
                if (data.enabled && data.value && data.value.id) {
                    updateForm({ deliveredById: data.value.id, deliveredBy: data.value.name });
                    updateSearch('deliveredBy', data.value.name);
                    setSaveDsr(true);
                }
            })
            .catch((error) => console.error('Error fetching saved DSR:', error));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Edit mode এ initialData দিয়ে ফর্ম প্রি-ফিল
    useEffect(() => {
        if (initialData && !formData.customerId) {
            setFormData((prev) => ({
                ...prev,
                customerId: initialData.customerId || '',
                customer: initialData.customer || '',
                customerContact: initialData.customerContact || initialData.phone || '',
                customerAddress: initialData.customerAddress || initialData.address || '',
                route: initialData.route || '',
                date: initialData.orderDate || initialData.date || prev.date,
                shippingAddress: initialData.shippingAddress || initialData.address || '',
                srId: initialData.srId || '',
                sr: initialData.sr || '',
                deliveredById: initialData.deliveredById || '',
                deliveredBy: initialData.deliveredBy || '',
                company: initialData.company || '',
                category: initialData.category || '',
            }));
            setSearch((prev) => ({
                ...prev,
                customer: initialData.customer || '',
                sr: initialData.sr || '',
                deliveredBy: initialData.deliveredBy || '',
                company: initialData.company || '',
                category: initialData.category || '',
                route: initialData.route || '',
            }));
            setRouteLocked(!initialData.directSales && !!initialData.customer && !!initialData.route);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialData]);

    // formData update হলে parent (OrderAdd) কে জানিয়ে দেবে
    useEffect(() => {
        if (onFormDataChange) onFormDataChange(formData);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData]);

    // ক্যালেন্ডার থেকে ডেট সিলেক্ট করলে সেটি ফরম্যাট হয়ে যাবে
    const handleDateChange = (e) => {
        const rawDate = e.target.value; // yyyy-mm-dd
        if (rawDate) {
            const [year, month, day] = rawDate.split('-');
            updateForm({
                date: new Date(year, month - 1, day).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                }),
            });
        }
    };

    // --------------------------------------------------
    // Filtered lists
    // --------------------------------------------------
    const filteredCustomers = customers
        .filter((c) => directSales || !formData.route || c.route === formData.route)
        .filter((c) => matchesSearch(search.customer, [c.businessName, c.contactNumber, c.address, c.route]));

    // SR এর assign করা company ছাড়া অন্য company এর product দেখাবে না
    const normT = (v) => String(v || '').trim().toLowerCase();
    const srCompanies = Array.isArray(me?.assignedCompanies) ? me.assignedCompanies : [];
    const restrictBySr = me?.isSr === true;
    const isCompanyAllowed = (name, phone) =>
        !restrictBySr ||
        srCompanies.some(
            (a) =>
                normT(a.businessName) === normT(name) &&
                (!phone || !a.contactNumber || String(a.contactNumber).trim() === String(phone).trim())
        );

    const routeList = [
        ...new Set(
            routes
                .filter((r) => r.isActive !== false && r.status !== 'Inactive')
                .map((r) => String(r.name || r.routeName || '').trim())
                .filter(Boolean)
        ),
    ].filter((r) => matchesSearch(search.route, [r]));

    // Select Product enable হওয়ার জন্য যা যা লাগবে (Company ও Category optional)
    const missingFields = [];
    if (!formData.customerId) missingFields.push('Customer');
    if (!directSales && !formData.route) missingFields.push('Route');
    if (!formData.date) missingFields.push('Date');
    if (!directSales && !formData.deliveredById) missingFields.push('Delivered By');
    if (restrictBySr && srCompanies.length === 0) missingFields.push('SR এর Assign Company (Users > Assign Company)');
    const isProductEnabled = missingFields.length === 0;

    // শুধু Delivery Man role + isActive true
    const filteredDeliveryMen = users
        .filter((u) => u.role === 'Delivery Man' && u.isActive === true)
        .filter((u) => matchesSearch(search.deliveredBy, [u.name, u.email, u.phone, u.address]));

    const filteredCompanies = companies
        .filter((comp) => isCompanyAllowed(comp.businessName, comp.contactNumber))
        .filter((comp) => matchesSearch(search.company, [comp.businessName, comp.contactNumber, comp.email, comp.address]));

    const filteredCategories = categories
        .filter((cat) => cat.isActive === true)
        .filter((cat) => matchesSearch(search.category, [cat.name]));

    // Product: isActive true + (company/category সিলেক্ট থাকলে মিলতে হবে) + অলরেডি অ্যাড করা প্রোডাক্ট বাদ
    const filteredProducts = products.filter((prod) => {
        if (!prod.productName) return false;
        if (prod.isActive !== true) return false;
        if (!isCompanyAllowed(prod.company, prod.companyContact)) return false;
        if (formData.company && prod.company !== formData.company) return false;
        if (formData.companyContact && prod.companyContact && String(prod.companyContact).trim() !== String(formData.companyContact).trim()) return false;
        if (formData.category && prod.category !== formData.category) return false;

        const isAlreadyAdded = addedProductIds.some((k) => k === String(prod._id) || k === `${prod.productName}|${prod.company || ''}`);
        if (isAlreadyAdded) return false;

        return matchesSearch(search.product, [prod.productName, prod.sku]);
    }).sort((a, b) => {
        // বেশি নেওয়া product আগে, সমান হলে বেশি বার নেওয়াটা আগে
        const x = topMap[String(a._id)];
        const y = topMap[String(b._id)];
        return (y?.qty || 0) - (x?.qty || 0) || (y?.times || 0) - (x?.times || 0);
    });

    // --------------------------------------------------
    // Customer
    // --------------------------------------------------
    const handleSelectCustomer = (cust) => {
        updateForm({
            customerId: cust._id,
            customer: cust.businessName,
            customerContact: cust.contactNumber || '',
            customerAddress: cust.address || '',
            route: cust.route || '',
            shippingAddress: cust.address || '',
        });
        updateSearch('customer', cust.businessName);
        updateSearch('route', cust.route || '');
        // Route আগে সিলেক্ট করা না থাকলে (মানে customer আগে সিলেক্ট করলে) route lock হয়ে যাবে
        if (!formData.route && cust.route) setRouteLocked(true);
    };

    // Customer রিসেট — customer আগে সিলেক্ট করে route auto বসে থাকলে route ও রিসেট হবে
    const resetCustomer = (clearText = true) => {
        if (clearText) updateSearch('customer', '');
        updateForm({ ...EMPTY_CUSTOMER_FIELDS });
        if (routeLocked) {
            updateSearch('route', '');
            updateForm({ route: '' });
            setRouteLocked(false);
        }
    };

    const handleClearCustomer = () => resetCustomer(true);

    // --------------------------------------------------
    // Route
    // --------------------------------------------------
    const handleSelectRoute = (route) => {
        // অন্য route সিলেক্ট করলে আগের customer বাতিল হবে
        if (formData.customerId && formData.route !== route) {
            updateSearch('customer', '');
            updateForm({ ...EMPTY_CUSTOMER_FIELDS });
        }
        updateForm({ route });
        updateSearch('route', route);
    };

    const handleClearRoute = (clearText = true) => {
        if (clearText === true) updateSearch('route', '');
        updateForm({ route: '' });
        // Route বাতিল হলে ওই route এর customer ও বাতিল
        if (formData.customerId) {
            updateSearch('customer', '');
            updateForm({ ...EMPTY_CUSTOMER_FIELDS });
        }
    };

    // --------------------------------------------------
    // Delivered By
    // --------------------------------------------------
    const handleSelectDeliveryMan = (user) => {
        updateForm({ deliveredById: user._id, deliveredBy: user.name });
        updateSearch('deliveredBy', user.name);
    };

    const handleClearDeliveryMan = () => {
        updateSearch('deliveredBy', '');
        updateForm({ deliveredById: '', deliveredBy: '' });
    };

    // --------------------------------------------------
    // Filter by Company / Category
    // --------------------------------------------------
    const handleSelectCompany = (comp) => {
        updateForm({ company: comp.businessName, companyContact: comp.contactNumber || '' });
        updateSearch('company', comp.businessName);
        updateSearch('product', '');
    };

    const handleClearCompany = () => {
        updateSearch('company', '');
        updateSearch('product', '');
        updateForm({ company: '', companyContact: '' });
    };

    const handleSelectCategory = (cat) => {
        updateForm({ category: cat.name });
        updateSearch('category', cat.name);
        updateSearch('product', '');
    };

    const handleClearCategory = () => {
        updateSearch('category', '');
        updateSearch('product', '');
        updateForm({ category: '' });
    };

    // Product — সিলেক্ট করলে parent এর টেবিলে যাবে, ফিল্ড রিসেট হবে
    const handleSelectProduct = (prod) => {
        if (onAddProduct) onAddProduct(prod);
        updateSearch('product', '');
    };

    const quickAdd = (label, path) => (
        <button
            type="button"
            onClick={() => navigate(path)}
            className="inline-flex items-center h-6 px-1.5 -my-1 -mr-1.5 rounded-md text-[11px] font-semibold text-brand-700 hover:bg-brand-50 cursor-pointer whitespace-nowrap"
        >
            + <span className="hidden sm:inline">Add&nbsp;</span>{label}
        </button>
    );

    const directSalesToggle =
        !initialData && onDirectSalesChange ? (
            <div className="flex items-center gap-2.5">
                <span className="text-xs sm:text-sm font-semibold text-brand-700">Direct Sales</span>
                <button
                    type="button"
                    role="switch"
                    aria-checked={directSales}
                    onClick={() => onDirectSalesChange(!directSales)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${directSales ? 'bg-brand-600' : 'bg-slate-300'}`}
                >
                    <span
                        className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition-transform ${directSales ? 'translate-x-6' : 'translate-x-1'}`}
                    />
                </button>
            </div>
        ) : null;

    return (
        <div className="relative z-20 [&_input]:!py-1.5 [&_input]:!text-xs sm:[&_input]:!text-[13px] [&_input]:!rounded-lg max-sm:[&_label]:!text-xs [&_.max-h-56>div]:!py-1.5 [&_.max-h-56_p:first-child]:!text-[13px]">
            <Card
                title="Order Information"
                subtitle="Select customer, delivery man and products for this order"
                right={directSalesToggle}
            >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
                    {/* Customer */}
                    <SearchSelect
                        id="ord-customer"
                        label="Customer"
                        required
                        action={quickAdd('Customer', '/customers')}
                        placeholder="Search customer..."
                        searchValue={search.customer}
                        onSearchChange={(text) => {
                            updateSearch('customer', text);
                            // টাইপ করলে আগের সিলেক্ট করা customer বাতিল হবে
                            if (formData.customerId) resetCustomer(false);
                        }}
                        onClear={handleClearCustomer}
                        onSelect={handleSelectCustomer}
                        items={filteredCustomers}
                        getKey={(c) => c._id}
                        emptyText="No customer found"
                        renderItem={(c) => (
                            <>
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-semibold text-slate-800">{c.businessName}</p>
                                    {c.route && (
                                        <span className="text-xs bg-brand-50 text-brand-700 px-2 py-0.5 rounded-lg font-medium border border-brand-100 shrink-0">
                                            {c.route}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5 break-words">
                                    {[c.contactNumber, c.address].filter(Boolean).join(' | ')}
                                </p>
                            </>
                        )}
                    />

                    {/* Route */}
                    <SearchSelect
                        id="ord-route"
                        label="Route Name"
                        required
                        hidden={directSales}
                        placeholder="Search route..."
                        searchValue={search.route}
                        onSearchChange={(text) => {
                            updateSearch('route', text);
                            // টাইপ করলে আগের সিলেক্ট করা route (ও তার customer) বাতিল হবে
                            if (formData.route) handleClearRoute(false);
                        }}
                        onClear={handleClearRoute}
                        onSelect={handleSelectRoute}
                        items={routeList}
                        getKey={(r) => r}
                        emptyText="No route found"
                        disabled={routeLocked || saveRoute}
                        action={quickAdd('Route', '/routes')}
                        checkbox={
                            initialData
                                ? null
                                : {
                                    label: 'Save Route',
                                    checked: saveRoute,
                                    disabled: !saveRoute && !formData.route,
                                    onChange: handleToggleSaveRoute,
                                }
                        }
                        renderItem={(r) => (
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-slate-800">{r}</p>
                                <span className="text-xs bg-brand-50 text-brand-700 px-2 py-0.5 rounded-lg font-medium border border-brand-100 shrink-0">
                                    {customers.filter((c) => c.route === r).length} customers
                                </span>
                            </div>
                        )}
                    />

                    {/* Date */}
                    <div id="ord-date" className="min-w-0">
                        <span className={`${labelCls} min-h-[18px]`}>
                            Order Date <span className="text-rose-500">*</span>
                        </span>
                        <DateInput name="date" value={labelToISO(formData.date)} onChange={handleDateChange} placeholder="Select date" />
                    </div>

                    {/* Shipping */}
                    <div className={`min-w-0 ${directSales ? 'hidden' : ''}`}>
                        <label className={`${labelCls} min-h-[18px]`}>Shipping Address</label>
                        <input
                            type="text"
                            value={formData.shippingAddress}
                            disabled
                            placeholder="Auto-filled from customer"
                            title="Customer সিলেক্ট করলে address নিজে থেকে বসবে"
                            className={inputCls}
                        />
                    </div>

                    {/* Created By */}
                    <div className={`min-w-0 ${directSales ? 'hidden' : ''}`}>
                        <label className={`${labelCls} min-h-[18px]`}>
                            Created By <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={createdByText}
                            readOnly
                            disabled
                            placeholder="Loading..."
                            className={`${inputCls} font-semibold`}
                        />
                    </div>

                    {/* Delivered By */}
                    <SearchSelect
                        id="ord-delivered"
                        label="Delivered By"
                        required
                        hidden={directSales}
                        placeholder="Search delivery man..."
                        searchValue={search.deliveredBy}
                        onSearchChange={(text) => {
                            updateSearch('deliveredBy', text);
                            updateForm({ deliveredById: '', deliveredBy: '' });
                        }}
                        onClear={handleClearDeliveryMan}
                        onSelect={handleSelectDeliveryMan}
                        items={filteredDeliveryMen}
                        getKey={(u) => u._id}
                        emptyText="No active delivery man found"
                        disabled={saveDsr}
                        action={quickAdd('Delivered By', '/user')}
                        checkbox={
                            initialData
                                ? null
                                : {
                                    label: 'Save DSR',
                                    checked: saveDsr,
                                    disabled: !saveDsr && !formData.deliveredById,
                                    onChange: handleToggleSaveDsr,
                                }
                        }
                        renderItem={(u) => (
                            <>
                                <p className="text-sm font-semibold text-slate-800">{u.name}</p>
                                <p className="text-xs text-slate-500 mt-0.5 break-words">
                                    {[u.phone, u.email].filter(Boolean).join(' | ')}
                                </p>
                                {u.address && <p className="text-xs text-slate-500 mt-0.5 break-words">{u.address}</p>}
                            </>
                        )}
                    />

                    {/* Filter by Company */}
                    <SearchSelect
                        label="Filter by Company"
                        placeholder="Search company..."
                        action={quickAdd('Company', '/company')}
                        searchValue={search.company}
                        onSearchChange={(text) => {
                            updateSearch('company', text);
                            updateForm({ company: '', companyContact: '' });
                        }}
                        onClear={handleClearCompany}
                        onSelect={handleSelectCompany}
                        items={filteredCompanies}
                        getKey={(comp) => comp._id}
                        emptyText="No company found"
                        renderItem={(comp) => (
                            <>
                                <p className="text-sm font-semibold text-slate-800">{comp.businessName}</p>
                                <p className="text-xs text-slate-500 mt-0.5 break-words">
                                    {[comp.contactNumber, comp.email].filter(Boolean).join(' | ')}
                                </p>
                                {comp.address && <p className="text-xs text-slate-500 mt-0.5 break-words">{comp.address}</p>}
                            </>
                        )}
                    />

                    {/* Filter by Category */}
                    <SearchSelect
                        label="Filter by Category"
                        placeholder="Search category..."
                        action={quickAdd('Category', '/category')}
                        searchValue={search.category}
                        onSearchChange={(text) => {
                            updateSearch('category', text);
                            updateForm({ category: '' });
                        }}
                        onClear={handleClearCategory}
                        onSelect={handleSelectCategory}
                        items={filteredCategories}
                        getKey={(cat) => cat._id}
                        emptyText="No active category found"
                        renderItem={(cat) => <p className="text-sm font-semibold text-slate-800">{cat.name}</p>}
                    />
                </div>

                {/* Product */}
                <div id="ord-product" className="mt-2.5 rounded-xl border border-brand-100 bg-brand-50/40 p-2 sm:p-2.5">
                    <SearchSelect
                        label="Select Product"
                        required
                        action={quickAdd('Product', '/product')}
                        hint={
                            !isProductEnabled
                                ? `(Select first: ${missingFields.join(', ')})`
                                : formData.company || formData.category
                                    ? `(Filtered by ${[formData.company, formData.category].filter(Boolean).join(' • ')})`
                                    : ''
                        }
                        placeholder={isProductEnabled ? 'Search name or SKU...' : 'Fill required fields first...'}
                        disabled={!isProductEnabled}
                        searchValue={search.product}
                        onSearchChange={(text) => updateSearch('product', text)}
                        onClear={() => updateSearch('product', '')}
                        onSelect={handleSelectProduct}
                        items={filteredProducts}
                        getKey={(prod) => prod._id}
                        emptyText="No matching product found"
                        renderItem={(prod) => (
                            <div className="flex justify-between items-center gap-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-800">{prod.productName}</p>
                                    <p className="text-xs text-slate-500 mt-0.5 break-words">
                                        Company: {prod.company}{prod.companyContact ? ` (${prod.companyContact})` : ''}
                                        {prod.category ? ` | Category: ${prod.category}` : ''}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                                    {topMap[String(prod._id)] && (
                                        <span className="text-xs bg-brand-50 text-brand-700 px-2.5 py-1 rounded-lg font-semibold border border-brand-100">
                                            নিয়েছে: {topMap[String(prod._id)].qty} Pcs
                                        </span>
                                    )}
                                    {prod.sellingPrice && (
                                        <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg font-medium border border-emerald-100">
                                            ৳{prod.sellingPrice}
                                        </span>
                                    )}
                                    {prod.sku && (
                                        <span className="text-xs bg-amber-50 text-amber-700 px-2.5 py-1 rounded-lg font-medium border border-amber-100">
                                            SKU: {prod.sku}
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    />
                </div>
            </Card>
        </div>
    );
};

export default OrderForm;