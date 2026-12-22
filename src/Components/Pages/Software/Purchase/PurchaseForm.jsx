import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useDraftState from '../../../../hooks/useDraftState';
import { DateInput } from '../Product/ProductUi';
import { labelCls, inputCls, ComboField } from './PurchaseUi';
import { labelToISO } from './purchaseDate';

// Label + ডানদিকে "+ Add ..." লিংক, একই সারিতে
const FieldLabel = ({ text, action }) => (
    <span className="flex items-center justify-between gap-2">
        <span>{text}</span>
        {action}
    </span>
);

const PurchaseForm = ({ onAddProduct, addedProductIds = [], onFormDataChange, initialData = null, onCompanyClear, draftKey = 'purchaseNew' }) => {
    const navigate = useNavigate();

    // আজকের ডেট ফরম্যাট করার ফাংশন (যেমন: "06 Sep 2026")
    const getFormattedToday = () => {
        const today = new Date();
        return today.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    const [formData, setFormData] = useDraftState(`${draftKey}:form`, {
        company: '',
        companyContact: '',
        companyAddress: '',
        date: getFormattedToday(),
        shippingAddress: '',
        category: '',
        product: '',
    });

    const [companies, setCompanies] = useState([]);
    const [companySearch, setCompanySearch] = useDraftState(`${draftKey}:companySearch`, '');

    // Category states
    const [categories, setCategories] = useState([]);
    const [categorySearch, setCategorySearch] = useDraftState(`${draftKey}:categorySearch`, '');

    // Product states
    const [products, setProducts] = useState([]);
    const [productSearch, setProductSearch] = useState('');

    // Edit mode হলে (initialData আছে) Company field disable থাকবে
    const isCompanyLocked = !!initialData;

    // Fetch Companies
    useEffect(() => {
        fetch('http://localhost:5000/company')
            .then((res) => res.json())
            .then((data) => {
                setCompanies(Array.isArray(data) ? data : []);
            })
            .catch((error) => console.error('Error fetching companies:', error));
    }, []);

    // Fetch Categories
    useEffect(() => {
        fetch('http://localhost:5000/category')
            .then((res) => res.json())
            .then((data) => {
                const activeCategories = Array.isArray(data)
                    ? data.filter((cat) => cat.isActive === true)
                    : [];
                setCategories(activeCategories);
            })
            .catch((error) => console.error('Error fetching categories:', error));
    }, []);

    // Fetch Products
    useEffect(() => {
        fetch('http://localhost:5000/product')
            .then((res) => res.json())
            .then((data) => {
                setProducts(Array.isArray(data) ? data : []);
            })
            .catch((error) => console.error('Error fetching products:', error));
    }, []);

    // নতুন Purchase এ Shipping Address এ default ভাবে client এর address বসবে
    useEffect(() => {
        if (initialData || formData.shippingFilled) return;
        let cancelled = false;
        fetch('http://localhost:5000/client/me')
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (cancelled || !data) return;
                const address = (data.isStaff ? data.dealerAddress : data.address) || '';
                if (!address) return;
                setFormData((prev) =>
                    prev.shippingFilled || prev.shippingAddress
                        ? prev
                        : { ...prev, shippingAddress: address, shippingFilled: true }
                );
            })
            .catch((error) => console.error('Error fetching client address:', error));
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData.shippingFilled]);

    // Edit mode-এ আসলে initialData দিয়ে ফর্ম প্রি-ফিল হবে
    useEffect(() => {
        if (initialData && !formData.company) {
            setFormData((prev) => ({
                ...prev,
                company: initialData.company || '',
                companyContact: initialData.companyContact || '',
                companyAddress: initialData.companyAddress || '',
                date: initialData.date || prev.date,
                shippingAddress: initialData.shippingAddress || '',
                category: initialData.category || '',
            }));
            setCompanySearch(initialData.company || '');
            setCategorySearch(initialData.category || '');
        }
    }, [initialData]);

    // formData update hole parent (PurchaseAdd) কে জানিয়ে দেবে
    useEffect(() => {
        if (onFormDataChange) {
            onFormDataChange(formData);
        }
    }, [formData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
            ...(name === 'shippingAddress' ? { shippingFilled: true } : {}),
        }));
    };

    // ক্যালেন্ডার থেকে ডেট সিলেক্ট করলে সেটি ফরম্যাট হয়ে যাবে
    const handleDateChange = (e) => {
        const rawDate = e.target.value; // yyyy-mm-dd
        if (rawDate) {
            const [year, month, day] = rawDate.split('-');
            const dateObj = new Date(year, month - 1, day);
            const formatted = dateObj.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
            setFormData((prev) => ({
                ...prev,
                date: formatted,
            }));
        }
    };

    // Filter companies based on search typing
    const filteredCompanies = companies.filter((comp) => {
        const searchLower = companySearch.toLowerCase();
        return (
            comp.businessName?.toLowerCase().includes(searchLower) ||
            comp.contactNumber?.toLowerCase().includes(searchLower) ||
            comp.address?.toLowerCase().includes(searchLower)
        );
    });

    const handleSelectCompany = (comp) => {
        setFormData({
            ...formData,
            company: comp.businessName,
            companyContact: comp.contactNumber || '',
            companyAddress: comp.address || '',
            product: '',
        });
        setProductSearch('');
        setCompanySearch(comp.businessName);
    };

    const handleClearCompany = () => {
        setCompanySearch('');
        setFormData({ ...formData, company: '', companyContact: '', companyAddress: '', product: '' });
        setProductSearch('');
        if (onCompanyClear) {
            onCompanyClear();
        }
    };

    // Filter categories based on search typing
    const filteredCategories = categories.filter((cat) => {
        const searchLower = categorySearch.toLowerCase();
        return cat.name?.toLowerCase().includes(searchLower);
    });

    const handleSelectCategory = (cat) => {
        setFormData({ ...formData, category: cat.name, product: '' });
        setProductSearch('');
        setCategorySearch(cat.name);
    };

    const handleClearCategory = () => {
        setCategorySearch('');
        setFormData({ ...formData, category: '', product: '' });
        setProductSearch('');
    };

    // Filter products based on company, category, isActive, sku presence, typing search, and exclude already added products
    const filteredProducts = products.filter((prod) => {
        if (!formData.company) return false;
        if (!prod.productName || !prod.company) return false;
        if (prod.isActive === false) return false;
        if (prod.company !== formData.company) return false;
        if (formData.companyContact && prod.companyContact && String(prod.companyContact).trim() !== String(formData.companyContact).trim()) return false;
        if (formData.category && prod.category !== formData.category) return false;

        // টেবিলে অলরেডি অ্যাড করা থাকলে ড্রপডাউন থেকে বাদ দেবে
        const isAlreadyAdded = addedProductIds.some(
            (idOrName) => idOrName === prod._id || idOrName === prod.productName
        );
        if (isAlreadyAdded) return false;

        const searchLower = productSearch.toLowerCase();
        return (
            prod.productName?.toLowerCase().includes(searchLower) ||
            prod.sku?.toLowerCase().includes(searchLower)
        );
    });

    // প্রোডাক্ট সিলেক্ট করার পর প্যারেন্ট ফাংশন কল হবে এবং ফিল্ড রিসেট হবে
    const handleSelectProduct = (prod) => {
        if (onAddProduct) {
            onAddProduct(prod);
        }
        setFormData({ ...formData, product: '' });
        setProductSearch('');
    };

    const handleClearProduct = () => {
        setProductSearch('');
        setFormData({ ...formData, product: '' });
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

    const companyInfo = [formData.companyContact, formData.companyAddress].filter(Boolean).join(' | ');

    return (
        <div className="relative z-20 [&_input]:!py-1.5 [&_input]:!text-xs sm:[&_input]:!text-[13px] [&_input]:!rounded-lg max-sm:[&_label]:!text-xs max-sm:[&_span.block]:!text-xs [&_.max-h-56>div]:!py-1.5 [&_.max-h-56_p:first-child]:!text-[13px]">
            <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3">
                <div className="mb-2 pb-2 border-b border-slate-100">
                    <h3 className="text-sm sm:text-[15px] font-bold text-slate-800">Purchase Information</h3>
                    <p className="text-[11px] text-slate-500">Select company, category and products for this purchase</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
                    {/* Company */}
                    <div id="pur-company" className="min-w-0">
                        {isCompanyLocked ? (
                            <div>
                                <span className={labelCls}>Company *</span>
                                <input readOnly disabled value={`${companySearch}${formData.companyContact ? ` (${formData.companyContact})` : ''}`} className={inputCls} />
                                <p className="text-[11px] text-slate-400 mt-1">Company can't be changed while editing</p>
                            </div>
                        ) : (
                            <ComboField
                                label={<FieldLabel text="Company *" action={quickAdd('Company', '/company')} />}
                                value={companySearch}
                                placeholder="Search company..."
                                options={filteredCompanies.map((c) => ({
                                    key: c._id,
                                    title: c.businessName,
                                    sub: [c.contactNumber, c.address].filter(Boolean).join(' | '),
                                    raw: c,
                                }))}
                                onType={(val) => setCompanySearch(val)}
                                onClear={handleClearCompany}
                                onPick={(o) => handleSelectCompany(o.raw)}
                            />
                        )}
                        {formData.company && companyInfo && !isCompanyLocked && (
                            <p className="text-[11px] text-slate-500 mt-1 truncate" title={companyInfo}>{companyInfo}</p>
                        )}
                    </div>

                    {/* Shipping */}
                    <div className="min-w-0">
                        <label className={labelCls}>Shipping Address</label>
                        <input
                            type="text"
                            name="shippingAddress"
                            value={formData.shippingAddress}
                            onChange={handleChange}
                            placeholder="Shipping address"
                            className={inputCls}
                        />
                    </div>

                    {/* Category */}
                    <div className="min-w-0">
                        <ComboField
                            label={<FieldLabel text="Category" action={quickAdd('Category', '/category')} />}
                            value={categorySearch}
                            placeholder="Search category..."
                            options={filteredCategories.map((c) => ({ key: c._id, title: c.name, raw: c }))}
                            onType={(val) => {
                                setCategorySearch(val);
                                setFormData({ ...formData, category: val });
                            }}
                            onClear={handleClearCategory}
                            onPick={(o) => handleSelectCategory(o.raw)}
                        />
                    </div>

                    {/* Date */}
                    <div id="pur-date" className="min-w-0">
                        <span className={labelCls}>Purchase Date *</span>
                        <DateInput name="date" value={labelToISO(formData.date)} onChange={handleDateChange} placeholder="Select date" />
                    </div>
                </div>

                {/* Product */}
                <div id="pur-product" className="mt-2.5 rounded-xl border border-brand-100 bg-brand-50/40 p-2 sm:p-2.5">
                    {formData.company ? (
                        <>
                            <ComboField
                                label={<FieldLabel text="Select Product *" action={quickAdd('Product', '/product')} />}
                                value={productSearch}
                                placeholder="Search name or SKU..."
                                options={filteredProducts.map((p) => ({
                                    key: p._id,
                                    title: p.productName,
                                    sub: `Company: ${p.company}${p.companyContact ? ` (${p.companyContact})` : ''}${p.category ? ` | Category: ${p.category}` : ''}${p.sku ? ` | SKU: ${p.sku}` : ''}`,
                                    raw: p,
                                }))}
                                onType={(val) => {
                                    setProductSearch(val);
                                    setFormData({ ...formData, product: val });
                                }}
                                onClear={handleClearProduct}
                                onPick={(o) => handleSelectProduct(o.raw)}
                            />
                            <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1">
                                Only active products of {formData.company}{formData.companyContact ? ` (${formData.companyContact})` : ''} are listed. Products already added are hidden.
                            </p>
                        </>
                    ) : (
                        <div>
                            <span className={labelCls}>
                                <FieldLabel text="Select Product *" action={quickAdd('Product', '/product')} />
                            </span>
                            <input disabled placeholder="Select a company first..." className={inputCls} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PurchaseForm;