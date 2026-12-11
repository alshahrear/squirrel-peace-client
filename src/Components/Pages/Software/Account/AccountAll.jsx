import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaWallet, FaPiggyBank, FaTruck, FaStore } from 'react-icons/fa';
import { useClientAuth } from '../../../../hooks/ClientAuthContext';
import { canAccessPath } from '../../../../hooks/permissionConfig';

const TABS = [
    { key: 'balance', path: '/account-balance', label: 'Account Balance', icon: FaWallet, match: ['/account-balance'] },
    { key: 'investment', path: '/opening-investment', label: 'Investment', icon: FaPiggyBank, match: ['/opening-investment', '/income', '/expense', '/route-expense', '/transfer'] },
    { key: 'purchase', path: '/account-purchase', label: 'Purchase Account', icon: FaTruck, match: ['/account-purchase'] },
    { key: 'sales', path: '/account-sales', label: 'Sales Account', icon: FaStore, match: ['/account-sales'] },
];

const INSIDE = ['/opening-investment', '/income', '/expense', '/route-expense', '/transfer'];

const AccountAll = ({ children }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { clientUser } = useClientAuth();

    // staff হলে শুধু যে tab এর View permission আছে সেগুলো দেখাবে
    const tabs = TABS.map((t) => {
        if (t.key !== 'investment' || !clientUser?.isStaff) return t;
        const first = INSIDE.find((p) => canAccessPath(clientUser.permissions, p));
        return { ...t, path: first || t.path };
    })
        .filter((t) => !clientUser?.isStaff || canAccessPath(clientUser.permissions, t.path))
        .map((t) => ({
            key: t.key,
            label: t.label,
            icon: t.icon,
            active: t.match.includes(location.pathname),
            onClick: () => navigate(t.path),
        }));

    return (
        <div>
            <div className="px-2 sm:px-3 md:px-4 pt-2 sm:pt-3 md:pt-4">
                <div className="max-w-[1600px] mx-auto">
                    <div className="bg-white rounded-2xl border border-slate-200 p-1 sm:p-1.5">
                        <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <div
                                role="tablist"
                                className="flex flex-nowrap gap-1 w-max md:flex-wrap md:w-auto md:gap-1.5"
                            >
                                {tabs.map((t) => {
                                    const Icon = t.icon;
                                    return (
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
                                            <Icon size={12} className={t.active ? 'text-white' : 'text-slate-400'} />
                                            {t.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            {children}
        </div>
    );
};

export default AccountAll;