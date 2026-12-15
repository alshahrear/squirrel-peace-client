// StockReportAll.jsx
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaBoxes, FaExclamationTriangle, FaBell } from 'react-icons/fa';
import StockCurrentRepo from './StockCurrentRepo';
import StockDamageDailyRepo from './StockDamageDailyRepo';
import StockDamageSummeryRepo from './StockDamageSummeryRepo';
import StockDamReturnRepo from './StockDamReturnRepo';
import StockDamReturnSummeryRepo from './StockDamReturnSummeryRepo';
import StockAlertRepo from './StockAlertRepo';
import { useClientAuth } from '../../../../../hooks/ClientAuthContext';
import { hasAction } from '../../../../../hooks/permissionConfig';

const ALL_TABS = [
    { key: 'currentstock', label: 'Current Stock', icon: FaBoxes, Comp: StockCurrentRepo },
    { key: 'damagedaily', label: 'Daily Damage Report', icon: FaExclamationTriangle, Comp: StockDamageDailyRepo },
    { key: 'damagesummery', label: 'Damage Summery', icon: FaExclamationTriangle, Comp: StockDamageSummeryRepo },
    { key: 'damreturn', label: 'Damage Return Repo', icon: FaExclamationTriangle, Comp: StockDamReturnRepo },
    { key: 'damreturnsummery', label: 'Damage Return Summery', icon: FaExclamationTriangle, Comp: StockDamReturnSummeryRepo },
    { key: 'stockalert', label: 'Stock Alert', icon: FaBell, Comp: StockAlertRepo },
];

const TAB_MODULE = {
    currentstock: 'stock_report_current',
    damagedaily: 'stock_report_damage_daily',
    damagesummery: 'stock_report_damage_summery',
    damreturn: 'stock_report_dam_return',
    damreturnsummery: 'stock_report_dam_return_summery',
    stockalert: 'stock_report_alert',
};

const MODULE_TAB = Object.fromEntries(Object.entries(TAB_MODULE).map(([t, m]) => [m, t]));

const StockReportAll = () => {
    const { clientUser } = useClientAuth();
    const [params, setParams] = useSearchParams();
    const TABS = ALL_TABS.filter(
        (t) => !clientUser?.isStaff || hasAction(clientUser.permissions, TAB_MODULE[t.key], 'get')
    );

    const [activeTab, setActiveTab] = useState(() => {
        try {
            const saved = sessionStorage.getItem('stockReportTab');
            return TABS.some((t) => t.key === saved) ? saved : TABS[0]?.key || 'currentstock';
        } catch (e) {
            return TABS[0]?.key || 'currentstock';
        }
    });

    useEffect(() => {
        try {
            sessionStorage.setItem('stockReportTab', activeTab);
        } catch (e) {
            // ignore
        }
    }, [activeTab]);

    useEffect(() => {
        const q = MODULE_TAB[params.get('tab')];
        if (q) {
            if (TABS.some((t) => t.key === q)) setActiveTab(q);
            setParams({}, { replace: true });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params]);

    const ActiveComp = (TABS.find((t) => t.key === activeTab) || TABS[0])?.Comp;

    return (
        <div className="min-w-0">
            <div className="px-2 sm:px-3 md:px-4 pt-2 sm:pt-3 md:pt-4">
                <div className="max-w-[1600px] mx-auto">
                    <div className="bg-white rounded-2xl border border-slate-200 p-1 sm:p-1.5">
                        <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <div
                                role="tablist"
                                className="grid grid-rows-2 grid-flow-col auto-cols-max gap-1 w-max md:flex md:flex-wrap md:w-auto md:gap-1.5"
                            >
                                {TABS.map((t) => {
                                    const Icon = t.icon;
                                    const active = activeTab === t.key;
                                    return (
                                        <button
                                            key={t.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => setActiveTab(t.key)}
                                            className={`h-8 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${active
                                                ? 'bg-brand-600 border-brand-600 text-white shadow-sm'
                                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-brand-700'
                                                }`}
                                        >
                                            <Icon size={12} className={active ? 'text-white' : 'text-slate-400'} />
                                            {t.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            {ActiveComp ? (
                <ActiveComp />
            ) : (
                <div className="p-8 text-center text-sm text-slate-400">No report access!</div>
            )}
        </div>
    );
};

export default StockReportAll;