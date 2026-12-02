// StockReportAll.jsx
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaBoxes, FaExclamationTriangle } from 'react-icons/fa';
import StockCurrentRepo from './StockCurrentRepo';
import StockDamageDailyRepo from './StockDamageDailyRepo';
import StockDamageSummeryRepo from './StockDamageSummeryRepo';
import StockDamReturnRepo from './StockDamReturnRepo';
import StockDamReturnSummeryRepo from './StockDamReturnSummeryRepo';
import { useClientAuth } from '../../../../../hooks/ClientAuthContext';
import { hasAction } from '../../../../../hooks/permissionConfig';
import TabBar from '../../../../../hooks/TabBar';

const ALL_TABS = [
    { key: 'currentstock', label: 'Current Stock', icon: FaBoxes, Comp: StockCurrentRepo },
    { key: 'damagedaily', label: 'Daily Damage Report', icon: FaExclamationTriangle, Comp: StockDamageDailyRepo },
    { key: 'damagesummery', label: 'Damage Summery', icon: FaExclamationTriangle, Comp: StockDamageSummeryRepo },
    { key: 'damreturn', label: 'Damage Return Repo', icon: FaExclamationTriangle, Comp: StockDamReturnRepo },
    { key: 'damreturnsummery', label: 'Damage Return Summery', icon: FaExclamationTriangle, Comp: StockDamReturnSummeryRepo },
];

const TAB_MODULE = {
    currentstock: 'stock_report_current',
    damagedaily: 'stock_report_damage_daily',
    damagesummery: 'stock_report_damage_summery',
    damreturn: 'stock_report_dam_return',
    damreturnsummery: 'stock_report_dam_return_summery',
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

    const tabs = TABS.map((t) => ({
        key: t.key,
        label: t.label,
        icon: t.icon,
        active: activeTab === t.key,
        onClick: () => setActiveTab(t.key),
    }));

    const ActiveComp = (TABS.find((t) => t.key === activeTab) || TABS[0])?.Comp;

    return (
        <div className="min-w-0">
            <TabBar tabs={tabs} wrap />
            {ActiveComp ? (
                <ActiveComp />
            ) : (
                <div className="p-8 text-center text-sm text-slate-400">No report access!</div>
            )}
        </div>
    );
};

export default StockReportAll;