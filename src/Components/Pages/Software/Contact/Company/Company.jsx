import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { FaEdit, FaTrash, FaEye, FaPlus, FaMinus, FaFilter, FaRedo, FaBuilding, FaMapMarkerAlt, FaTimes } from 'react-icons/fa';
import CompanyForm from './CompanyForm';
import { useNavigate } from 'react-router-dom';
import useDraftState from '../../../../../hooks/useDraftState';
import useCan from '../../../../../hooks/useCan';
import useUndoDelete from '../../../../../hooks/useUndoDelete';
import { inputCls, labelCls, PopStyle, Skeleton, Pager, ComboBox, RowMenu, DateInput } from '../../Product/ProductUi';

const EMPTY_FILTERS = {
    startDate: '',
    endDate: '',
    businessName: '',
    contactNumber: '',
    email: '',
    contactName: '',
    businessNumber: '',
    address: '',
};

const NA = () => <span className="text-slate-400 italic">N/A</span>;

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

const BalanceCell = ({ item }) => (
    <span className="font-semibold text-emerald-600 whitespace-nowrap">
        ৳ {item.openingBalance ? Number(item.openingBalance).toLocaleString() : '0'}
        {item.openingBalanceType && (
            <span
                className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${item.openingBalanceType === 'Get' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                    }`}
            >
                {item.openingBalanceType}
            </span>
        )}
    </span>
);

const Company = () => {
    const navigate = useNavigate();
    const [companies, setCompanies] = useState([]);
    const { canAdd, canEdit, canDelete } = useCan('company');
    const { isHidden, deleteWithUndo } = useUndoDelete();
    const visibleCompanies = companies.filter((c) => !isHidden(c._id));
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useDraftState('companyEditingId', null);
    const editingCompany = companies.find((c) => c._id === editingId) || null;
    const setEditingCompany = (c) => setEditingId(c ? c._id : null);

    const [isFormOpen, setIsFormOpen] = useDraftState('companyFormOpen', false);
    const [showFilters, setShowFilters] = useState(false);
    const [addressModal, setAddressModal] = useState(null);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    const [filters, setFilters] = useState(EMPTY_FILTERS);

    const tableSectionRef = useRef(null);
    const formSectionRef = useRef(null);

    const showToast = (message, type = 'success') =>
        type === 'error' ? toast.error(message) : toast.success(message);

    const fetchCompanies = async () => {
        try {
            const res = await fetch('http://localhost:5000/company');
            const data = await res.json();
            setCompanies(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching companies:', error);
            showToast('Failed to load companies!', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCompanies();
    }, []);

    const handleFilterChange = (e) => {
        setFilters({ ...filters, [e.target.name]: e.target.value });
        setCurrentPage(1);
    };

    const handleClearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setCurrentPage(1);
    };

    const activeFilterCount = Object.values(filters).filter(Boolean).length;

    const handleDelete = (id) => {
        if (!canDelete) return showToast('আপনার Delete করার অনুমতি নেই!', 'error');
        Swal.fire({
            title: 'Are you sure?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, delete it!',
        }).then((result) => {
            if (!result.isConfirmed) return;
            if (editingId === id) {
                setEditingId(null);
                setIsFormOpen(false);
            }
            deleteWithUndo({
                id,
                name: companies.find((c) => c._id === id)?.businessName || 'Company',
                request: async () => {
                    const response = await fetch(`http://localhost:5000/company/${id}`, { method: 'DELETE' });
                    if (!response.ok) {
                        const data = await response.json().catch(() => ({}));
                        throw { response: { data } };
                    }
                },
                errorMessage: 'Failed to delete company!',
            });
        });
    };

    const handleEdit = (company) => {
        if (!canEdit) return showToast('আপনার Edit করার অনুমতি নেই!', 'error');
        setEditingCompany(company);
        setIsFormOpen(true);
        setTimeout(() => {
            formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    };

    const filteredCompanies = [...visibleCompanies].reverse().filter((company) => {
        if (filters.startDate || filters.endDate) {
            if (!company.createdAt) return false;
            const datePart = company.createdAt.split(',')[0].trim();
            const [cDay, cMonth, cYear] = datePart.split('/');
            const companyDate = new Date(`${cYear}-${cMonth}-${cDay}`);
            if (filters.startDate) {
                const s = new Date(filters.startDate);
                if (!isNaN(s) && companyDate < s) return false;
            }
            if (filters.endDate) {
                const e = new Date(filters.endDate);
                if (!isNaN(e) && companyDate > e) return false;
            }
        }
        const has = (field, val) => !val || company[field]?.toLowerCase().includes(val.toLowerCase());
        return (
            has('businessName', filters.businessName) &&
            has('contactNumber', filters.contactNumber) &&
            has('email', filters.email) &&
            has('contactName', filters.contactName) &&
            has('businessNumber', filters.businessNumber) &&
            has('address', filters.address)
        );
    });

    const totalPages = Math.ceil(filteredCompanies.length / itemsPerPage) || 1;
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentCompanies = filteredCompanies.slice(indexOfFirstItem, indexOfLastItem);

    useEffect(() => {
        if (currentPage > totalPages) setCurrentPage(totalPages);
    }, [currentPage, totalPages]);

    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const businessOptions = visibleCompanies
        .filter((c) => {
            const s = filters.businessName.toLowerCase();
            return c.businessName?.toLowerCase().includes(s) || c.contactNumber?.toLowerCase().includes(s);
        })
        .slice(0, 50)
        .map((c) => ({ key: c._id, title: c.businessName, sub: `📞 ${c.contactNumber || ''}`, value: c }));

    const menuItems = (c) => [
        { label: 'View Details', icon: <FaEye size={12} />, tone: 'emerald', onClick: () => navigate(`/company-details/${c._id}`) },
        { label: 'Edit', icon: <FaEdit size={12} />, onClick: () => handleEdit(c) },
        { label: 'Delete', icon: <FaTrash size={12} />, tone: 'rose', onClick: () => handleDelete(c._id) },
    ];

    const uniqueOptions = (field) => {
        const s = String(filters[field] || '').toLowerCase();
        const exact = !!s && visibleCompanies.some((c) => String(c[field] || '').toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const c of visibleCompanies) {
            const v = c[field];
            if (!v || seen.has(v)) continue;
            if (s && !exact && !String(v).toLowerCase().includes(s)) continue;
            seen.add(v);
            out.push({
                key: `${field}-${v}`,
                title: String(v).length > 60 ? `${String(v).slice(0, 60)}...` : v,
                sub: c.businessName || '',
                value: c,
            });
        }
        return out.slice(0, 50);
    };

    const textField = (name, label, placeholder) => (
        <div>
            <span className={labelCls}>{label}</span>
            <ComboBox
                value={filters[name]}
                placeholder={placeholder}
                options={uniqueOptions(name)}
                emptyText={`No ${label.toLowerCase()} found`}
                onType={(v) => {
                    setFilters({ ...filters, [name]: v });
                    setCurrentPage(1);
                }}
                onPick={(o) => {
                    setFilters({ ...filters, [name]: o.value[name] || '' });
                    setCurrentPage(1);
                }}
                onClear={() => {
                    setFilters({ ...filters, [name]: '' });
                    setCurrentPage(1);
                }}
            />
        </div>
    );

    return (
        <div className="min-h-screen p-2 sm:p-3 md:p-4">
            <PopStyle />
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
            <div className="max-w-[1600px] mx-auto space-y-4">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                            <FaBuilding size={15} />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-slate-800 leading-tight">Company Management</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">
                                Manage your company contacts, balances, and details efficiently.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            if (!isFormOpen && !canAdd) return showToast('আপনার Add করার অনুমতি নেই!', 'error');
                            setEditingCompany(null);
                            setIsFormOpen(!isFormOpen);
                        }}
                        className={`inline-flex items-center justify-center gap-2 px-5 min-h-[44px] w-full sm:w-auto whitespace-nowrap text-sm font-semibold rounded-xl cursor-pointer text-white ${isFormOpen ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-600 hover:bg-brand-700'
                            }`}
                    >
                        {isFormOpen ? <><FaMinus size={12} /> Close Form</> : <><FaPlus size={12} /> Add New Company</>}
                    </button>
                </div>

                {/* Form */}
                {isFormOpen && !loading && (
                    <div ref={formSectionRef}>
                        <CompanyForm
                            key={editingCompany?._id || 'new'}
                            companies={visibleCompanies}
                            fetchCompanies={fetchCompanies}
                            setShowForm={setIsFormOpen}
                            editingCompany={editingCompany}
                            setEditingCompany={setEditingCompany}
                            showToast={showToast}
                            scrollToTable={() => {
                                setTimeout(() => {
                                    tableSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                                }, 100);
                            }}
                        />
                    </div>
                )}

                {/* Filters */}
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            aria-expanded={showFilters}
                            className="h-10 flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer"
                        >
                            <FaFilter className="text-brand-600" size={13} /> Filter & Search
                            {activeFilterCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 text-[11px] font-bold">
                                    {activeFilterCount}
                                </span>
                            )}
                            <span className="text-xs font-medium text-brand-600">
                                {showFilters ? 'Hide' : 'Show'}
                            </span>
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
                                <span className={labelCls}>Company Name</span>
                                <ComboBox
                                    value={filters.businessName}
                                    placeholder="Search or select company..."
                                    options={businessOptions}
                                    emptyText="No company found"
                                    onType={(v) => {
                                        setFilters({ ...filters, businessName: v });
                                        setCurrentPage(1);
                                    }}
                                    onPick={(o) => {
                                        setFilters({ ...filters, businessName: o.value.businessName, contactNumber: o.value.contactNumber || '' });
                                        setCurrentPage(1);
                                    }}
                                    onClear={() => {
                                        setFilters({ ...filters, businessName: '', contactNumber: '' });
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                            {textField('contactNumber', 'Contact Number', 'Search or select number...')}
                            {textField('email', 'Email', 'Search or select email...')}
                            {textField('contactName', 'Contact Name', 'Search or select contact...')}
                            {textField('businessNumber', 'Business Number', 'Search or select reg / ID...')}
                            {textField('address', 'Address', 'Search or select address...')}
                        </div>
                    </div>
                </div>

                {/* List */}
                <div ref={tableSectionRef} className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-3 space-y-2 sm:space-y-3">
                    <div className="flex flex-wrap gap-2 justify-between items-center px-1.5 pt-1.5 sm:p-0">
                        <h2 className="text-base font-semibold text-slate-800">Company Directory</h2>
                        <span className="bg-brand-50 text-brand-700 px-2 sm:px-3 py-0.5 rounded-full text-xs font-semibold">
                            Showing {filteredCompanies.length > 0 ? `${indexOfFirstItem + 1}-${Math.min(indexOfLastItem, filteredCompanies.length)}` : 0} of {filteredCompanies.length} ({visibleCompanies.length} total)
                        </span>
                    </div>

                    {loading ? (
                        <div className="p-4">
                            <Skeleton rows={6} />
                        </div>
                    ) : currentCompanies.length === 0 ? (
                        <div className="text-center py-14 text-slate-400 flex flex-col items-center">
                            <FaBuilding size={32} className="mb-2 opacity-40" />
                            No matching companies found!
                        </div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="hidden space-y-1.5">
                                {currentCompanies.map((company) => (
                                    <div
                                        key={company._id}
                                        className="relative rounded-xl border border-slate-200 bg-white pl-3 pr-2 py-2 shadow-sm"
                                    >
                                        <span className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-brand-500" />
                                        <div className="flex items-stretch gap-2">
                                            {/* Left: info */}
                                            <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(`/company-details/${company._id}`)}
                                                        className="font-bold text-[13px] text-brand-700 text-left truncate cursor-pointer leading-tight min-w-0"
                                                    >
                                                        {company.businessName}
                                                    </button>
                                                    <span className="shrink-0 text-[10px] font-semibold text-slate-600 bg-slate-100 rounded-full px-1.5 py-px leading-tight">
                                                        📞 {company.contactNumber || 'N/A'}
                                                    </span>
                                                </div>
                                                <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                    <span className="uppercase text-slate-400 font-bold">Contact: </span>
                                                    {company.contactName || 'N/A'}
                                                </p>
                                                <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                    <span className="uppercase text-slate-400 font-bold">Biz No: </span>
                                                    {company.businessNumber || 'N/A'}
                                                </p>
                                                <p className="text-[10.5px] text-slate-500 leading-snug truncate">
                                                    <span className="uppercase text-slate-400 font-bold">📍 </span>
                                                    <AddressCell name={company.businessName} address={company.address} limit={20} onView={setAddressModal} />
                                                </p>
                                            </div>

                                            {/* Right: actions + balance */}
                                            <div className="shrink-0 w-[116px] flex flex-col items-end justify-between gap-1.5">
                                                <RowMenu compact items={menuItems(company)} />
                                                <div
                                                    className={`w-full rounded-lg px-2 py-1.5 text-right ${company.openingBalanceType === 'Pay' ? 'bg-rose-50' : 'bg-emerald-50'}`}
                                                >
                                                    <p className="text-[9px] uppercase font-bold leading-none text-slate-400">Opening Balance</p>
                                                    <p
                                                        className={`text-[12.5px] font-extrabold leading-tight mt-1 whitespace-nowrap ${company.openingBalanceType === 'Pay' ? 'text-rose-600' : 'text-emerald-600'}`}
                                                    >
                                                        ৳ {company.openingBalance ? Number(company.openingBalance).toLocaleString() : '0'}
                                                        {company.openingBalanceType && (
                                                            <span className="ml-1 text-[9px] font-bold">{company.openingBalanceType}</span>
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop table */}
                            <div className="block overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs [&_td]:!align-middle [zoom:0.88] md:[zoom:1] [&_th]:!px-1.5 [&_td]:!px-1.5 [&_th]:!py-2.5 [&_td]:!py-3.5 md:[&_th]:!px-2 md:[&_td]:!px-2 md:[&_th]:!py-2 md:[&_td]:!py-2">
                                    <thead className="bg-slate-50">
                                        <tr>
                                            {['Company Name', 'Contact Number', 'Contact Name', 'Business Number', 'Opening Balance', 'Address'].map((h) => (
                                                <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{h}</th>
                                            ))}
                                            <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {currentCompanies.map((company) => (
                                            <tr key={company._id} className="border-t border-slate-100 hover:bg-brand-50/40 transition-colors">
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(`/company-details/${company._id}`)}
                                                        className="text-brand-700 hover:underline font-bold text-left cursor-pointer"
                                                    >
                                                        {company.businessName}
                                                    </button>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-medium text-slate-700">{company.contactNumber}</span>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{company.contactName || <NA />}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{company.businessNumber || <NA />}</td>
                                                <td className="px-4 py-3 whitespace-nowrap"><BalanceCell item={company} /></td>
                                                <td className="px-4 py-3 text-slate-600 max-w-[240px]">
                                                    {company.address ? (
                                                        <AddressCell name={company.businessName} address={company.address} limit={24} onView={setAddressModal} />
                                                    ) : (
                                                        <NA />
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-center">
                                                    <RowMenu items={menuItems(company)} />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {filteredCompanies.length > 0 && (
                        <div className="px-1 py-1">
                            <Pager page={currentPage} total={totalPages} onChange={handlePageChange} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Company;