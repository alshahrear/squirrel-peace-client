import { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiEdit3, FiTrash2, FiArrowLeft, FiAlertCircle } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import useAxiosClient from "../../../../hooks/useAxiosClient";
import useCan from "../../../../hooks/useCan";
import useUndoDelete from "../../../../hooks/useUndoDelete";
import { Pager, RowMenu, Skeleton, Switch, StatusBadge, PopStyle, ComboBox, inputCls, labelCls } from "./ProductUi";

// "23/10/2026 08:03:51 pm" -> "23 Oct 2026"
const formatCreatedDate = (value) => {
    if (!value) return '';
    const datePart = value.split(' ')[0];
    const [day, month, year] = datePart.split('/');
    if (!day || !month || !year) return value;
    const dateObj = new Date(year, month - 1, day);
    if (isNaN(dateObj)) return value;
    return dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const Units = () => {
    const [units, setUnits] = useState([]);
    const [formData, setFormData] = useState({ name: "", isActive: true });
    const [editingId, setEditingId] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;
    const formRef = useRef(null);

    const navigate = useNavigate();
    const axiosClient = useAxiosClient();
    const { canAdd, canEdit, canDelete } = useCan("units");
    const { isHidden, deleteWithUndo } = useUndoDelete();
    const visibleUnits = units.filter((u) => !isHidden(u._id));

    // Toast: Main.jsx এর Toaster
    const showToast = (message, type = 'success') => {
        if (type === 'error') toast.error(message);
        else toast.success(message);
    };

    const fetchUnits = async () => {
        try {
            const res = await axiosClient.get('/unit');
            setUnits(res.data);
        } catch (error) {
            console.error("Error fetching units", error);
        } finally {
            setFetching(false);
        }
    };

    useEffect(() => {
        fetchUnits();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        try {
            if (editingId && !canEdit) return showToast('আপনার Edit করার অনুমতি নেই!', 'error');
            if (!editingId && !canAdd) return showToast('আপনার Add করার অনুমতি নেই!', 'error');
            if (!formData.name.trim()) return showToast('Please enter unit name', 'error');

            const nameInput = formData.name.trim().toLowerCase();
            const isDuplicate = visibleUnits.some(
                (u) => u.name.trim().toLowerCase() === nameInput && u._id !== editingId
            );
            if (isDuplicate) return showToast('This unit already exists!', 'error');

            setLoading(true);
            const finalData = { name: formData.name.trim(), isActive: formData.isActive };

            // নাম বদলালে আগে নিশ্চিত করা
            if (editingId) {
                const oldUnit = units.find((u) => u._id === editingId);
                const oldName = oldUnit?.name?.trim() || '';
                if (oldName && oldName !== finalData.name) {
                    const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
                    const c = await Swal.fire({
                        icon: 'warning',
                        title: 'Unit এর নাম বদলাবেন?',
                        html: `<div style="text-align:left;font-size:14px;line-height:1.7">
                            <div style="background:#f1f5f9;border-radius:12px;padding:10px 12px;margin-bottom:10px">
                                <div style="color:#64748b;font-size:12px">পুরনো নাম</div>
                                <div style="font-weight:700;color:#e11d48;text-decoration:line-through">${esc(oldName)}</div>
                                <div style="color:#64748b;font-size:12px;margin-top:6px">নতুন নাম</div>
                                <div style="font-weight:700;color:#059669">${esc(finalData.name)}</div>
                            </div>
                            <div style="color:#475569">এই unit এর পুরনো সব জায়গায় (product, purchase, sales, stock, return, damage) নতুন নাম বসে যাবে।<br/>শুধু নাম বদলায়, "এক unit এ কত pcs" এর সংখ্যা বদলায় না।</div>
                        </div>`,
                        showCancelButton: true,
                        reverseButtons: true,
                        focusCancel: true,
                        width: 420,
                        confirmButtonColor: '#4a58e6',
                        cancelButtonColor: '#64748b',
                        confirmButtonText: 'হ্যাঁ, বদলান',
                        cancelButtonText: 'বাতিল',
                    });
                    if (!c.isConfirmed) return;
                }
            }

            if (editingId) {
                await axiosClient.put(`/unit/${editingId}`, finalData);
                showToast('Unit updated successfully!', 'success');
            } else {
                await axiosClient.post('/unit', finalData);
                showToast('Unit added successfully!', 'success');
            }

            await fetchUnits();
            setFormData({ name: "", isActive: true });
            setEditingId(null);
        } catch (error) {
            showToast(
                error?.response?.status === 403
                    ? (editingId ? 'আপনার Edit করার অনুমতি নেই!' : 'আপনার Add করার অনুমতি নেই!')
                    : error?.response?.data?.message || (editingId ? 'Failed to update unit!' : 'Something went wrong, please try again.'),
                'error'
            );
        } finally {
            setLoading(false);
        }
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setFormData({ name: "", isActive: true });
    };

    const handleDelete = (id) => {
        if (!canDelete) return showToast('আপনার Delete করার অনুমতি নেই!', 'error');
        Swal.fire({
            title: 'Are you sure?',
            text: "This unit will be deleted!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Yes, delete it!'
        }).then((result) => {
            if (!result.isConfirmed) return;
            if (editingId === id) handleCancelEdit();
            deleteWithUndo({
                id,
                name: units.find((u) => u._id === id)?.name || 'Unit',
                request: () => axiosClient.delete(`/unit/${id}`),
                errorMessage: 'Failed to delete unit!',
            });
        });
    };

    const handleEditClick = (item) => {
        if (!canEdit) return showToast('আপনার Edit করার অনুমতি নেই!', 'error');
        setEditingId(item._id);
        setFormData({ name: item.name, isActive: item.isActive });
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    const filteredList = visibleUnits.filter((item) =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
    const totalPages = Math.ceil(filteredList.length / itemsPerPage) || 1;
    const startIndex = (currentPage - 1) * itemsPerPage;
    const currentUnits = filteredList.slice(startIndex, startIndex + itemsPerPage);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    useEffect(() => {
        if (currentPage > totalPages) setCurrentPage(totalPages);
    }, [currentPage, totalPages]);

    const handlePageChange = (n) => {
        if (n >= 1 && n <= totalPages) setCurrentPage(n);
    };

    const unitOptions = (() => {
        const s = searchTerm.toLowerCase();
        const exact = !!s && visibleUnits.some((u) => (u.name || "").toLowerCase() === s);
        const seen = new Set();
        const out = [];
        for (const u of visibleUnits) {
            const n = u.name;
            if (!n || seen.has(n)) continue;
            if (s && !exact && !n.toLowerCase().includes(s)) continue;
            seen.add(n);
            out.push({ key: u._id, title: n, value: n });
        }
        return out.slice(0, 50);
    })();

    return (
        <div className="min-h-screen p-3 sm:p-5 md:p-8">
            <PopStyle />
            <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6">
                {/* Header */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            aria-label="Go back"
                            className="w-10 h-10 shrink-0 flex items-center justify-center bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-xl transition cursor-pointer"
                        >
                            <FiArrowLeft size={18} />
                        </button>
                        <div className="min-w-0">
                            <h2 className="text-xl sm:text-2xl font-bold text-slate-800">Units Config</h2>
                            <p className="text-slate-500 text-xs sm:text-sm mt-0.5">Manage all product units</p>
                        </div>
                    </div>
                    <span className="px-3 py-1 bg-brand-50 text-brand-700 font-semibold text-xs rounded-full whitespace-nowrap w-fit">
                        Total: {visibleUnits.length} units
                    </span>
                </div>

                {/* Form */}
                <form ref={formRef} onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 scroll-mt-20">
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-3 items-end">
                        <div>
                            <label className={labelCls}>Unit Name</label>
                            <input
                                className={inputCls}
                                placeholder="Enter unit name (e.g. Kg, Pcs)..."
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Status</label>
                            <div className="flex items-center justify-between gap-3 h-[42px] px-3 bg-slate-50 border border-slate-300 rounded-xl">
                                <span className="text-xs font-bold text-slate-600">{formData.isActive ? "Active" : "Inactive"}</span>
                                <Switch checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} label="Unit status" />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={loading}
                                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 min-h-[44px] text-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${editingId ? 'bg-amber-500 hover:bg-amber-600 text-white rounded-full' : 'bg-brand-600 text-white'
                                    }`}
                            >
                                {loading
                                    ? (editingId ? 'Updating...' : 'Adding...')
                                    : editingId ? <><FiEdit3 size={16} /> Update</> : <><FiPlus size={16} /> Add Unit</>}
                            </button>
                            {editingId && (
                                <button
                                    type="button"
                                    onClick={handleCancelEdit}
                                    className="px-5 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-full cursor-pointer whitespace-nowrap"
                                >
                                    Cancel
                                </button>
                            )}
                        </div>
                    </div>
                </form>

                {/* Directory */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <h3 className="text-lg font-bold text-slate-800">Units Directory</h3>
                        <div className="w-full md:w-80">
                            <ComboBox
                                value={searchTerm}
                                placeholder="Search or select unit..."
                                options={unitOptions}
                                emptyText="No unit found"
                                onType={(v) => setSearchTerm(v)}
                                onPick={(o) => setSearchTerm(o.value)}
                                onClear={() => setSearchTerm("")}
                            />
                        </div>
                    </div>

                    {fetching ? (
                        <Skeleton rows={5} h="h-16" />
                    ) : currentUnits.length === 0 ? (
                        <div className="text-center py-14 text-slate-400">
                            <FiAlertCircle size={34} className="mx-auto mb-2 text-slate-300" />
                            <p className="text-sm font-medium">No units found</p>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {currentUnits.map((item) => (
                                <div
                                    key={item._id}
                                    className="flex items-center justify-between gap-3 p-3.5 bg-white rounded-2xl border border-slate-200 hover:border-brand-300 transition-colors"
                                >
                                    <div className="min-w-0 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                                        <span className="font-bold text-slate-800 break-words">{item.name}</span>
                                        <div className="flex items-center gap-2">
                                            <StatusBadge active={item.isActive} />
                                            {item.createdAt && <span className="text-xs text-slate-400">{formatCreatedDate(item.createdAt)}</span>}
                                        </div>
                                    </div>
                                    <RowMenu
                                        items={[
                                            { label: 'Edit', icon: <FiEdit3 size={13} />, onClick: () => handleEditClick(item) },
                                            { label: 'Delete', icon: <FiTrash2 size={13} />, tone: 'rose', onClick: () => handleDelete(item._id) },
                                        ]}
                                    />
                                </div>
                            ))}
                        </div>
                    )}

                    {!fetching && filteredList.length > 0 && <Pager page={currentPage} total={totalPages} onChange={handlePageChange} />}
                </div>
            </div>
        </div>
    );
};

export default Units;