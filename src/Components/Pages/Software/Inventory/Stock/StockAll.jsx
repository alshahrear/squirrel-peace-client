import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useClientAuth } from '../../../../../hooks/ClientAuthContext';
import { canAccessPath } from '../../../../../hooks/permissionConfig';

const TABS = [
    { key: 'products', path: '/stock-products', label: 'Stock Products', icon: '📦' },
    { key: 'purchase', path: '/stock-batch', label: 'Stock Batch', icon: '🧾' },
    { key: 'adjustment', path: '/stock-adjustment', label: 'Stock Adjustment', icon: '⚖️' },
    { key: 'alert', path: '/stock-alert', label: 'Stock Alert', icon: '🔔' },
];

const StockAll = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { clientUser } = useClientAuth();

    // staff হলে শুধু যে tab এর View permission আছে সেগুলো দেখাবে
    const tabs = TABS.filter(
        (t) => !clientUser?.isStaff || canAccessPath(clientUser.permissions, t.path)
    ).map((t) => ({
        key: t.key,
        label: t.label,
        icon: t.icon,
        active: location.pathname === t.path,
        onClick: () => navigate(t.path),
    }));

    return (
        <div>
            <div className="px-2 sm:px-3 md:px-4 pt-2 sm:pt-3 md:pt-4">
                <div className="max-w-[1600px] mx-auto">
                    <div className="bg-white rounded-2xl border border-slate-200 p-1 sm:p-1.5">
                        <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <div role="tablist" className="flex flex-nowrap gap-1 w-max md:flex-wrap md:w-auto md:gap-1.5">
                                {tabs.map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={t.active}
                                        onClick={t.onClick}
                                        className={`h-8 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${t.active
                                            ? 'bg-brand-600 border-brand-600 text-white shadow-sm'
                                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-brand-700'
                                            }`}
                                    >
                                        <span className="text-[12px] leading-none">{t.icon}</span>
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <Outlet />
        </div>
    );
};

export default StockAll;