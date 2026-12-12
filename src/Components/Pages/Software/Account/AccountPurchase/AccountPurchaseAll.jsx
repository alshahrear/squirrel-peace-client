import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaShoppingCart, FaUndoAlt, FaBoxes, FaHeartBroken, FaHandHoldingUsd } from 'react-icons/fa';
import PurchaseAccountMon from './PurchaseAccountMon';
import PurchaseReturnAcMon from './PurchaseReturnAcMon';
import PurchaseBulkReturnAcMon from './PurchaseBulkReturnAcMon';
import PurchaseDamageReturnAcMon from './PurchaseDamageReturnAcMon';
import PurchaseCompanyDueAcMon from './PurchaseCompanyDueAcMon';
import { useClientAuth } from '../../../../../hooks/ClientAuthContext';
import { hasAction } from '../../../../../hooks/permissionConfig';

const TABS = [
    { key: 'purchaseaccountmon', label: 'Purchase', icon: FaShoppingCart },
    { key: 'purchasereturnacmon', label: 'Purchase Return', icon: FaUndoAlt },
    { key: 'purchasebulkreturnacmon', label: 'Purchase Bulk Return', icon: FaBoxes },
    { key: 'purchasedamagereturnacmon', label: 'Purchase Damage Return', icon: FaHeartBroken },
    { key: 'purchasecompanydueacmon', label: 'Purchase Due Payment', icon: FaHandHoldingUsd },
];

const TAB_MODULE = {
    purchaseaccountmon: 'account_purchase',
    purchasereturnacmon: 'account_purchase_return',
    purchasebulkreturnacmon: 'account_purchase_bulk_return',
    purchasedamagereturnacmon: 'account_purchase_damage_return',
    purchasecompanydueacmon: 'account_purchase_due',
};

const MODULE_TAB = Object.fromEntries(Object.entries(TAB_MODULE).map(([t, m]) => [m, t]));

const AccountPurchaseAll = () => {
    const { clientUser } = useClientAuth();
    const [params, setParams] = useSearchParams();
    const visibleTabs = TABS.filter(
        (t) => !clientUser?.isStaff || hasAction(clientUser.permissions, TAB_MODULE[t.key], 'get')
    );
    const [savedTab, setActiveTab] = useState(() => {
        try {
            return sessionStorage.getItem('accountPurchaseTab') || 'purchaseaccountmon';
        } catch (e) {
            return 'purchaseaccountmon';
        }
    });

    useEffect(() => {
        const q = MODULE_TAB[params.get('tab')];
        if (q) {
            setActiveTab(q);
            setParams({}, { replace: true });
        }
        // eslint-disable-next-line
    }, [params]);

    const activeTab = visibleTabs.some((t) => t.key === savedTab) ? savedTab : visibleTabs[0]?.key;

    useEffect(() => {
        if (!activeTab) return;
        try {
            sessionStorage.setItem('accountPurchaseTab', activeTab);
        } catch (e) {
            // ignore
        }
    }, [activeTab]);

    const tabs = visibleTabs.map((t) => ({
        key: t.key,
        label: t.label,
        icon: t.icon,
        active: activeTab === t.key,
        onClick: () => setActiveTab(t.key),
    }));

    return (
        <div>
            <div className="px-2 sm:px-3 md:px-4 pt-2 sm:pt-3 md:pt-4">
                <div className="max-w-[1600px] mx-auto">
                    <div className="bg-white rounded-2xl border border-slate-200 p-1 sm:p-1.5">
                        <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <div role="tablist" className="flex flex-nowrap gap-1 w-max md:flex-wrap md:w-auto md:gap-1.5">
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

            {activeTab === 'purchaseaccountmon' && <PurchaseAccountMon />}
            {activeTab === 'purchasereturnacmon' && <PurchaseReturnAcMon />}
            {activeTab === 'purchasebulkreturnacmon' && <PurchaseBulkReturnAcMon />}
            {activeTab === 'purchasedamagereturnacmon' && <PurchaseDamageReturnAcMon />}
            {activeTab === 'purchasecompanydueacmon' && <PurchaseCompanyDueAcMon />}
        </div>
    );
};

export default AccountPurchaseAll;