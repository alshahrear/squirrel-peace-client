// PurchaseReportAll.jsx
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaFileInvoice, FaBoxes, FaCalendarAlt, FaClipboardList, FaTrophy, FaBook, FaUndoAlt, FaMoneyBillWave } from 'react-icons/fa';
import PurchaseWiseRepo from './PurInvoiceWiseRepo';
import ProductWisePurchaseRepo from './PurProductWiseRepo';
import PurVsRecDateRepo from './PurVsRecDateRepo';
import PurVsRecSumRepo from './PurVsRecSumRepo';
import PurTopChartRepo from './PurTopChartRepo';
import PurCompanyLedgerRepo from './PurCompanyLedgerRepo';
import PurCompanyDueRepo from './PurCompanyDueRepo';
import PurCompanyReturnRepo from './PurCompanyReturnRepo';
import { useClientAuth } from '../../../../../hooks/ClientAuthContext';
import { hasAction } from '../../../../../hooks/permissionConfig';

const ALL_TABS = [
    { key: 'purchase', label: 'Invoice Wise Purchase', icon: FaFileInvoice },
    { key: 'product', label: 'Product Wise Purchase', icon: FaBoxes },
    { key: 'purvsrec', label: 'Purchase & Receive Date Wise', icon: FaCalendarAlt },
    { key: 'purvsrecsum', label: 'Purchase vs Receive Summary', icon: FaClipboardList },
    { key: 'topchart', label: 'Purchase Top Chart', icon: FaTrophy },
    { key: 'ledger', label: 'Company Ledger', icon: FaBook },
    { key: 'purdue', label: 'Purchase Due Report', icon: FaMoneyBillWave },
    { key: 'purreturn', label: 'Purchase Return Report', icon: FaUndoAlt },
];

const TAB_MODULE = {
    purchase: 'purchase_report_invoice',
    product: 'purchase_report_product',
    purvsrec: 'purchase_report_vs_rec_date',
    purvsrecsum: 'purchase_report_vs_rec_sum',
    topchart: 'purchase_report_top_chart',
    ledger: 'purchase_report_ledger',
    purdue: 'purchase_report_due',
    purreturn: 'purchase_report_return',
};

const MODULE_TAB = Object.fromEntries(Object.entries(TAB_MODULE).map(([t, m]) => [m, t]));

const PurchaseReportAll = () => {
    const { clientUser } = useClientAuth();
    const [params, setParams] = useSearchParams();
    const TABS = ALL_TABS.filter(
        (t) => !clientUser?.isStaff || hasAction(clientUser.permissions, TAB_MODULE[t.key], 'get')
    );
    const [activeTab, setActiveTab] = useState(() => {
        const s = sessionStorage.getItem('purchaseReportActiveTab');
        return TABS.some((t) => t.key === s) ? s : TABS[0]?.key || 'purchase';
    });

    useEffect(() => {
        sessionStorage.setItem('purchaseReportActiveTab', activeTab);
    }, [activeTab]);

    useEffect(() => {
        const clearTab = () => sessionStorage.removeItem('purchaseReportActiveTab');
        return clearTab;
    }, []);

    useEffect(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const isReload = nav && nav.type === 'reload';
        if (!isReload && !sessionStorage.getItem('purchaseReportMounted')) {
            sessionStorage.setItem('purchaseReportActiveTab', TABS[0]?.key || 'purchase');
            setActiveTab(TABS[0]?.key || 'purchase');
        }
        sessionStorage.setItem('purchaseReportMounted', '1');
        return () => sessionStorage.removeItem('purchaseReportMounted');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const q = MODULE_TAB[params.get('tab')];
        if (q) {
            if (TABS.some((t) => t.key === q)) setActiveTab(q);
            setParams({}, { replace: true });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params]);

    return (
        <div>
            {/* Tab bar: mobile e 2 line, duita line ekshathe scroll hobe */}
            <div className="px-3 sm:px-5 md:px-8 pt-3 sm:pt-5 md:pt-8 -mb-1 sm:-mb-2 md:-mb-4">
                <div className="max-w-[1600px] mx-auto">
                    <div className="bg-white rounded-2xl border border-slate-200 p-1.5 sm:p-2">
                        <div className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <div
                                role="tablist"
                                className="grid grid-rows-2 grid-flow-col auto-cols-max gap-1.5 w-max md:flex md:flex-wrap md:w-auto md:gap-2"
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
                                            className={`h-9 sm:h-10 px-3 sm:px-4 inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border text-[11px] sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${active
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

            {activeTab === 'purchase' && <PurchaseWiseRepo />}
            {activeTab === 'product' && <ProductWisePurchaseRepo />}
            {activeTab === 'purvsrec' && <PurVsRecDateRepo />}
            {activeTab === 'purvsrecsum' && <PurVsRecSumRepo />}
            {activeTab === 'topchart' && <PurTopChartRepo />}
            {activeTab === 'ledger' && <PurCompanyLedgerRepo />}
            {activeTab === 'purdue' && <PurCompanyDueRepo />}
            {activeTab === 'purreturn' && <PurCompanyReturnRepo />}
        </div>
    );
};

export default PurchaseReportAll;