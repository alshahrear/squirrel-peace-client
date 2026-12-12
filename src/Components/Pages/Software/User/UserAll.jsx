import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaUsers, FaUserShield, FaShieldAlt } from 'react-icons/fa';
import { useClientAuth } from '../../../../hooks/ClientAuthContext';
import { hasAction } from '../../../../hooks/permissionConfig';

const TABS = [
    { key: 'user', path: '/user', label: 'User', icon: FaUsers, module: 'user_list' },
    { key: 'assign', path: '/user-assign', label: 'User Assign', icon: FaUserShield, module: 'user_assign' },
    { key: 'role', path: '/user-role', label: 'User Role', icon: FaShieldAlt, module: 'user_role' },
];

const UserAll = ({ children }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { clientUser } = useClientAuth();

    // staff হলে শুধু View permission আছে এমন tab দেখাবে, dealer সব দেখবে
    const visibleTabs = clientUser?.isStaff
        ? TABS.filter((t) => hasAction(clientUser.permissions, t.module, 'get'))
        : TABS;

    return (
        <div className="min-h-screen">
            <div className="px-2 sm:px-3 md:px-4 pt-2 sm:pt-3 md:pt-4">
                <div className="max-w-[1600px] mx-auto">
                    <div className="bg-white rounded-2xl border border-slate-200 p-1 sm:p-1.5">
                        <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <div role="tablist" aria-label="User tabs" className="flex flex-nowrap gap-1 w-max md:flex-wrap md:w-auto md:gap-1.5">
                                {visibleTabs.map((tab) => {
                                    const Icon = tab.icon;
                                    const isActive = location.pathname === tab.path;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={isActive}
                                            onClick={() => navigate(tab.path)}
                                            className={`h-8 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${isActive
                                                ? 'bg-brand-600 border-brand-600 text-white shadow-sm'
                                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-brand-700'
                                                }`}
                                        >
                                            <Icon size={12} className={isActive ? 'text-white' : 'text-slate-400'} />
                                            {tab.label}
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

export default UserAll;