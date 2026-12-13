import React, { useState, useRef, useEffect } from 'react';
import toast from 'react-hot-toast';
import { FaEye, FaEyeSlash, FaUserPlus, FaTimes, FaChevronDown } from 'react-icons/fa';
import ClientList from './ClientList';
import { DateInput, inputCls, labelCls } from '../Product/ProductUi';
import useAxiosSecure from '../../../../hooks/useAxiosSecure';
import { readLogoFile, readAvatarFile } from '../../../../hooks/logoImage';

const okCls = 'disabled:bg-slate-100 disabled:text-slate-500';
const errCls = '!border-rose-400 !bg-rose-50 focus:!border-rose-500 focus:!ring-rose-100';

const PLAN_FORM_OPTIONS = [
    { value: '', label: 'Select package' },
    { value: 'smart', label: 'Smart Start (1 month)' },
    { value: 'growth', label: 'Growth Pro (3 months)' },
    { value: 'visionary', label: 'Visionary (6 months)' },
];

const SelectBox = ({ value, options, onChange, placeholder = 'Select' }) => {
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
                className={`${inputCls} ${okCls} flex items-center justify-between text-left cursor-pointer`}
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

const emptyForm = {
    businessName: '',
    clientCode: '',
    logo: '',
    avatar: '',
    planId: '',
    startDate: '',
    endDate: '',
    graceDays: 7,
    whatsapp: '',
    userLimit: 10,
    name: '',
    slug: '',
    phone: '',
    email: '',
    password: '',
    address: '',
    isActive: false,
};

const calcExpire = (endDate, graceDays) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate || '')) return null;
    const g = Number(graceDays);
    const days = Number.isInteger(g) && g >= 0 ? g : 0;
    const [y, m, d] = endDate.split('-').map(Number);
    const last = new Date(Date.UTC(y, m - 1, d + days));
    const iso = `${last.getUTCFullYear()}-${String(last.getUTCMonth() + 1).padStart(2, '0')}-${String(last.getUTCDate()).padStart(2, '0')}`;
    return {
        expired: new Date(`${iso}T23:59:59+06:00`) < new Date(),
        label: last.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }),
    };
};

const Client = () => {
    const axiosSecure = useAxiosSecure();
    const [formData, setFormData] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [slugLocked, setSlugLocked] = useState(false);
    const [refreshTrigger, setRefreshTrigger] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({ phone: '', email: '', slug: '' });
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [logoChanged, setLogoChanged] = useState(false);
    const [avatarChanged, setAvatarChanged] = useState(false);

    const handleAvatarPick = async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try {
            const data = await readAvatarFile(f);
            setFormData((prev) => ({ ...prev, avatar: data }));
            setAvatarChanged(true);
        } catch (err) {
            toast.error(err.message || 'Photo upload failed');
        }
    };

    const handleLogoPick = async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try {
            const data = await readLogoFile(f);
            setFormData((prev) => ({ ...prev, logo: data }));
            setLogoChanged(true);
        } catch (err) {
            toast.error(err.message || 'Logo upload failed');
        }
    };
    const formRef = useRef(null);
    const exp = calcExpire(formData.endDate, formData.graceDays);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const handlePhoneChange = (e) => {
        const numericValue = e.target.value.replace(/\D/g, '');
        setFormData((prev) => ({ ...prev, phone: numericValue }));
        setFieldErrors((prev) => ({ ...prev, phone: '' }));
    };

    const handleEditClick = (client) => {
        setEditingId(client._id);
        setSlugLocked(!!client.slug);
        setFormData({
            name: client.name || '',
            slug: client.slug || '',
            phone: client.phone || '',
            email: client.email || '',
            password: '',
            address: client.address || '',
            isActive: client.isActive || false,
            whatsapp: client.whatsapp || '',
            userLimit: client.userLimit ?? 10,
            planId: client.planId || '',
            startDate: client.startDate || '',
            endDate: client.endDate || '',
            graceDays: Number.isInteger(client.graceDays) ? client.graceDays : 7,
            businessName: client.businessName || '',
            clientCode: client.clientCode || '',
            logo: '',
            avatar: client.avatar || '',
        });
        setLogoChanged(false);
        setAvatarChanged(false);
        axiosSecure
            .get(`/client/${client._id}`)
            .then((r) => setFormData((prev) => ({ ...prev, logo: r.data?.logo || '', avatar: r.data?.avatar || '' })))
            .catch(() => { });
        setIsFormOpen(true);
        setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };

    const resetForm = () => {
        setFormData(emptyForm);
        setEditingId(null);
        setSlugLocked(false);
        setFieldErrors({ phone: '', email: '', slug: '' });
        setShowPassword(false);
        setLogoChanged(false);
        setAvatarChanged(false);
        setIsFormOpen(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (saving) return;
        setFieldErrors({ phone: '', email: '', slug: '' });
        setSaving(true);
        try {
            if (editingId) {
                await axiosSecure.put(`/client/${editingId}`, { ...formData, ...(logoChanged ? {} : { logo: undefined }), ...(avatarChanged ? {} : { avatar: undefined }), isActive: exp && exp.expired ? false : formData.isActive });
            } else {
                await axiosSecure.post('/client', { ...formData, ...(logoChanged ? {} : { logo: undefined }), ...(avatarChanged ? {} : { avatar: undefined }), isActive: exp && exp.expired ? false : formData.isActive });
            }
            toast.success(editingId ? 'Client updated successfully!' : 'Client added successfully!');
            resetForm();
            setRefreshTrigger((prev) => !prev);
        } catch (error) {
            const data = error.response?.data;
            if (data?.error && data.field) {
                setFieldErrors((prev) => ({ ...prev, [data.field]: data.message }));
            }
            toast.error(data?.message || 'Something went wrong!');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-base sm:text-xl font-bold text-slate-800">Client Management</h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Dealers, user limit and live login control.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            if (isFormOpen) resetForm();
                            else setIsFormOpen(true);
                        }}
                        className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-5 whitespace-nowrap shadow-sm cursor-pointer"
                    >
                        {isFormOpen ? (<><FaTimes /> Close Form</>) : (<><FaUserPlus /> Add New Client</>)}
                    </button>
                </div>

                {/* Form */}
                {isFormOpen && (
                    <div ref={formRef} className="scroll-mt-20 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
                        <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                            <h2 className="text-lg sm:text-xl font-bold text-slate-800 flex items-center gap-2">
                                <FaUserPlus className="text-brand-600" />
                                {editingId ? 'Update Client Details' : 'Register New Client'}
                            </h2>
                            {editingId && (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">Editing</span>
                            )}
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div>
                                    <label htmlFor="c-name" className={labelCls}>Full Name</label>
                                    <input id="c-name" type="text" name="name" value={formData.name} onChange={handleChange} required
                                        className={`${inputCls} ${okCls}`} placeholder="Enter client name" />
                                </div>

                                <div>
                                    <label htmlFor="c-biz" className={labelCls}>Business Name</label>
                                    <input id="c-biz" type="text" name="businessName" value={formData.businessName} onChange={handleChange} maxLength={100}
                                        className={`${inputCls} ${okCls}`} placeholder="Enter business name" />
                                </div>

                                <div>
                                    <label htmlFor="c-code" className={labelCls}>Client ID</label>
                                    <input id="c-code" type="text" name="clientCode" value={formData.clientCode}
                                        onChange={(e) => {
                                            const v = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
                                            setFormData((prev) => ({ ...prev, clientCode: v }));
                                            setFieldErrors((prev) => ({ ...prev, clientCode: '' }));
                                        }}
                                        required maxLength={30}
                                        className={`${inputCls} ${fieldErrors.clientCode ? errCls : okCls} uppercase`} placeholder="Enter client ID" />
                                    {fieldErrors.clientCode && <p className="mt-1 text-xs text-rose-600 font-semibold">{fieldErrors.clientCode}</p>}
                                </div>

                                {/* Logo ও Active toggle সবার শেষে */}

                                <div>
                                    <label htmlFor="c-slug" className={labelCls}>Subdomain</label>
                                    <div className="flex">
                                        <input
                                            id="c-slug"
                                            type="text"
                                            name="slug"
                                            value={formData.slug}
                                            onChange={(e) => {
                                                const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                                                setFormData((prev) => ({ ...prev, slug: v }));
                                                setFieldErrors((prev) => ({ ...prev, slug: '' }));
                                            }}
                                            required
                                            disabled={slugLocked}
                                            maxLength={30}
                                            className={`${inputCls} ${fieldErrors.slug ? errCls : okCls} rounded-r-none min-w-0`}
                                            placeholder="client1"
                                        />
                                        <span className="px-3 flex items-center bg-slate-100 border border-l-0 border-slate-300 rounded-r-xl text-xs text-slate-500 whitespace-nowrap">.bashaybazar.com</span>
                                    </div>
                                    {fieldErrors.slug && <p className="mt-1 text-xs text-rose-600 font-semibold">{fieldErrors.slug}</p>}
                                    {slugLocked && <p className="mt-1 text-xs text-slate-500">Subdomain cannot be changed.</p>}
                                </div>

                                <div>
                                    <label htmlFor="c-phone" className={labelCls}>Phone Number</label>
                                    <input id="c-phone" type="text" inputMode="numeric" name="phone" value={formData.phone} onChange={handlePhoneChange} required
                                        className={`${inputCls} ${fieldErrors.phone ? errCls : okCls}`} placeholder="Enter phone number" />
                                    {fieldErrors.phone && <p className="mt-1 text-xs text-rose-600 font-semibold">{fieldErrors.phone}</p>}
                                </div>

                                <div>
                                    <label htmlFor="c-email" className={labelCls}>Email Address</label>
                                    <input id="c-email" type="email" name="email" value={formData.email}
                                        onChange={(e) => { handleChange(e); setFieldErrors((prev) => ({ ...prev, email: '' })); }}
                                        required className={`${inputCls} ${fieldErrors.email ? errCls : okCls}`} placeholder="Enter email address" />
                                    {fieldErrors.email && <p className="mt-1 text-xs text-rose-600 font-semibold">{fieldErrors.email}</p>}
                                </div>

                                <div>
                                    <label htmlFor="c-pass" className={labelCls}>Password</label>
                                    <div className="relative">
                                        <input
                                            id="c-pass"
                                            type={showPassword ? 'text' : 'password'}
                                            name="password"
                                            value={formData.password}
                                            onChange={handleChange}
                                            required={!editingId}
                                            maxLength={128}
                                            pattern="(?=.*[A-Za-z])(?=.*\d).{8,128}"
                                            title="8-128 characters, must include letters and numbers"
                                            autoComplete="new-password"
                                            className={`${inputCls} ${okCls} pr-11`}
                                            placeholder={editingId ? 'Leave blank to keep current' : 'Min 8 chars, letters & numbers'}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                            className="absolute right-0 top-0 w-11 h-full flex items-center justify-center bg-transparent border-0 p-0 text-slate-400 hover:text-brand-600"
                                        >
                                            {showPassword ? <FaEyeSlash size={17} /> : <FaEye size={17} />}
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="c-addr" className={labelCls}>Address</label>
                                    <input id="c-addr" type="text" name="address" value={formData.address} onChange={handleChange} required
                                        className={`${inputCls} ${okCls}`} placeholder="Enter address" />
                                </div>

                                <div>
                                    <label htmlFor="c-wa" className={labelCls}>WhatsApp Number <span className="text-slate-400 font-normal">(optional)</span></label>
                                    <input id="c-wa" type="text" inputMode="numeric" name="whatsapp" value={formData.whatsapp}
                                        onChange={(e) => {
                                            setFormData((prev) => ({ ...prev, whatsapp: e.target.value.replace(/\D/g, '') }));
                                            setFieldErrors((prev) => ({ ...prev, whatsapp: '' }));
                                        }}
                                        className={`${inputCls} ${fieldErrors.whatsapp ? errCls : okCls}`} placeholder="Enter WhatsApp number" />
                                    {fieldErrors.whatsapp && <p className="mt-1 text-xs text-rose-600 font-semibold">{fieldErrors.whatsapp}</p>}
                                </div>

                                <div>
                                    <label htmlFor="c-limit" className={labelCls}>User Limit <span className="text-slate-400 font-normal">(including dealer)</span></label>
                                    <input id="c-limit" type="text" inputMode="numeric" name="userLimit" value={formData.userLimit}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, userLimit: e.target.value.replace(/\D/g, '') }))}
                                        required className={`${inputCls} ${okCls}`} placeholder="10" />
                                </div>

                                <div>
                                    <span className={labelCls}>Package</span>
                                    <SelectBox
                                        value={formData.planId}
                                        options={PLAN_FORM_OPTIONS}
                                        onChange={(v) => setFormData((prev) => ({ ...prev, planId: v }))}
                                        placeholder="Select package"
                                    />
                                </div>

                                <div>
                                    <span className={labelCls}>Start Date</span>
                                    <DateInput name="startDate" value={formData.startDate}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, startDate: e.target.value }))}
                                        placeholder="Start date" />
                                </div>

                                <div>
                                    <span className={labelCls}>End Date</span>
                                    <DateInput name="endDate" value={formData.endDate}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, endDate: e.target.value }))}
                                        placeholder="End date" />
                                </div>

                                <div>
                                    <label htmlFor="c-grace" className={labelCls}>Grace days</label>
                                    <input id="c-grace" type="text" inputMode="numeric" value={formData.graceDays}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, graceDays: e.target.value.replace(/\D/g, '').slice(0, 2) }))}
                                        className={`${inputCls} ${okCls}`} placeholder="7" />
                                    {exp && (
                                        <p className={`mt-1 text-xs font-semibold ${exp.expired ? 'text-rose-600' : 'text-slate-500'}`}>
                                            Expire date: {exp.label}{exp.expired ? ' (expired)' : ''}
                                        </p>
                                    )}
                                </div>

                                <div className="col-span-full flex flex-col sm:flex-row items-stretch gap-2 sm:gap-3">
                                    {/* Profile photo */}
                                    <div className="sm:flex-1 min-w-0 flex items-center gap-3 sm:gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden">
                                            {formData.avatar ? (
                                                <img src={formData.avatar} alt="Profile" className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-lg font-extrabold text-brand-600">
                                                    {(formData.name || 'C').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                                                </span>
                                            )}
                                        </div>
                                        <div className="min-w-0 space-y-1">
                                            <p className="text-xs font-semibold text-slate-700">
                                                Profile Photo <span className="text-slate-400 font-normal">(optional)</span>
                                            </p>
                                            <p className="text-[10px] text-slate-400 leading-snug">PNG / JPG / WebP, max 5MB</p>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <label className="inline-flex items-center px-3 min-h-[30px] rounded-full bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-semibold cursor-pointer">
                                                    {formData.avatar ? 'Change' : 'Upload'}
                                                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarPick} className="hidden" />
                                                </label>
                                                {formData.avatar && (
                                                    <button type="button"
                                                        onClick={() => { setFormData((prev) => ({ ...prev, avatar: '' })); setAvatarChanged(true); }}
                                                        className="inline-flex items-center px-3 min-h-[30px] rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-semibold cursor-pointer">
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Logo */}
                                    <div className="sm:flex-1 min-w-0 flex items-center gap-3 sm:gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden">
                                            {formData.logo ? (
                                                <img src={formData.logo} alt="Logo" className="w-full h-full object-contain p-1" />
                                            ) : (
                                                <span className="text-[10px] text-slate-400">No logo</span>
                                            )}
                                        </div>
                                        <div className="min-w-0 space-y-1">
                                            <p className="text-xs font-semibold text-slate-700">
                                                Business Logo <span className="text-slate-400 font-normal">(optional)</span>
                                            </p>
                                            <p className="text-[10px] text-slate-400 leading-snug">PNG / JPG / WebP, max 5MB (512×512)</p>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <label className="inline-flex items-center px-3 min-h-[30px] rounded-full bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-semibold cursor-pointer">
                                                    {formData.logo ? 'Change' : 'Upload'}
                                                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoPick} className="hidden" />
                                                </label>
                                                {formData.logo && (
                                                    <button type="button"
                                                        onClick={() => { setFormData((prev) => ({ ...prev, logo: '' })); setLogoChanged(true); }}
                                                        className="inline-flex items-center px-3 min-h-[30px] rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-semibold cursor-pointer">
                                                        Remove
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Active toggle */}
                                    <label className="w-full sm:w-48 shrink-0 min-h-[48px] flex flex-row-reverse sm:flex-row items-center justify-between sm:justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 cursor-pointer select-none">
                                        <input type="checkbox" name="isActive" checked={formData.isActive && !(exp && exp.expired)} disabled={!!(exp && exp.expired)} onChange={handleChange} className="sr-only peer" />
                                        <span className="relative w-11 h-6 shrink-0 rounded-full bg-slate-300 peer-checked:bg-emerald-600 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-300 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"></span>
                                        <span className="text-xs sm:text-sm font-semibold text-slate-700">
                                            {formData.isActive && !(exp && exp.expired) ? 'Active' : 'Non-Active'}
                                            {exp && exp.expired && <span className="block text-[10px] font-medium text-rose-600">Expired, extend end date</span>}
                                        </span>
                                    </label>
                                </div>
                            </div>

                            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3">
                                <button type="button" onClick={resetForm}
                                    className="px-6 py-2.5 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving}
                                    className="px-8 py-2.5 rounded-full bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer">
                                    {saving ? 'Saving...' : editingId ? 'Update Client' : 'Submit Client'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                <ClientList onEdit={handleEditClick} refreshTrigger={refreshTrigger} />
            </div>
        </div>
    );
};

export default Client;