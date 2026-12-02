import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaFileInvoice, FaBoxes, FaChartBar, FaListOl, FaBookOpen, FaUndoAlt, FaUserTag, FaTruck, FaMoneyBillWave, FaUserTie, FaCalendarDay } from 'react-icons/fa';
import WholesalesRepo from './WholesalesRepo';
import SaleProductWiseRepo from './SaleProductWiseRepo';
import SaleDateWiseTopChart from './SaleDeliveryWiseChart';
import SaleNetDeliveryRepo from './SaleNetDeliveryRepo';
import SalesTopSheet from './SalesTopSheet';
import SaleCustomerLedgerRepo from './SaleCustomerLedgerRepo';
import SaleCustomerDueRepo from './SaleCustomerDueRepo';
import SaleSrDsrDueRepo from './SaleSrDsrDueRepo';
import SaleCustomerReturnRepo from './SaleCustomerReturnRepo';
import SaleCustomerWiseInvoiceRepo from './SaleCustomerWiseInvoiceRepo';
import SaleTodaysOrder from './SaleTodaysOrder';
import { useClientAuth } from '../../../../../hooks/ClientAuthContext';
import { hasAction } from '../../../../../hooks/permissionConfig';

const ALL_TABS = [
    { key: 'wholesales', label: 'Wholesales Report', icon: FaFileInvoice },
    { key: 'todaysale', label: 'Todays Sale', icon: FaCalendarDay },
    { key: 'customerinvoice', label: 'Customer Invoice Summary', icon: FaUserTag },
    { key: 'productwise', label: 'Product Wise Sales', icon: FaBoxes },
    { key: 'datewisetop', label: 'Delivery Wise Chart', icon: FaChartBar },
    { key: 'netdelivery', label: 'Net Delivery', icon: FaTruck },
    { key: 'salestopsheet', label: 'Sales Top Sheet', icon: FaListOl },
    { key: 'customerledger', label: 'Customer Ledger', icon: FaBookOpen },
    { key: 'customerdue', label: 'Customer Due Report', icon: FaMoneyBillWave },
    { key: 'srdsrdue', label: 'SR & DSR Due Report', icon: FaUserTie },
    { key: 'salesreturn', label: 'Sales Return Report', icon: FaUndoAlt },
];

const TAB_MODULE = {
    wholesales: 'sales_report_wholesales',
    todaysale: 'sales_report_todays',
    customerinvoice: 'sales_report_customer_invoice',
    productwise: 'sales_report_product_wise',
    datewisetop: 'sales_report_date_top',
    netdelivery: 'sales_report_net_delivery',
    salestopsheet: 'sales_report_top_sheet',
    customerledger: 'sales_report_customer_ledger',
    customerdue: 'sales_report_customer_due',
    srdsrdue: 'sales_report_sr_dsr_due',
    salesreturn: 'sales_report_return',
};

const MODULE_TAB = Object.fromEntries(Object.entries(TAB_MODULE).map(([t, m]) => [m, t]));

const SalesReportAll = () => {
    const { clientUser } = useClientAuth();
    const [params, setParams] = useSearchParams();
    const TABS = ALL_TABS.filter(
        (t) => !clientUser?.isStaff || hasAction(clientUser.permissions, TAB_MODULE[t.key], 'get')
    );
    const [activeTab, setActiveTab] = useState(() => {
        try {
            const saved = sessionStorage.getItem('salesReportTab');
            return TABS.some((t) => t.key === saved) ? saved : (TABS[0]?.key || 'wholesales');
        } catch (e) {
            return 'wholesales';
        }
    });

    useEffect(() => {
        try {
            sessionStorage.setItem('salesReportTab', activeTab);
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

            {activeTab === 'wholesales' && <WholesalesRepo />}
            {activeTab === 'todaysale' && <SaleTodaysOrder />}
            {activeTab === 'customerinvoice' && <SaleCustomerWiseInvoiceRepo />}
            {activeTab === 'productwise' && <SaleProductWiseRepo />}
            {activeTab === 'datewisetop' && <SaleDateWiseTopChart />}
            {activeTab === 'netdelivery' && <SaleNetDeliveryRepo />}
            {activeTab === 'salestopsheet' && <SalesTopSheet />}
            {activeTab === 'customerledger' && <SaleCustomerLedgerRepo />}
            {activeTab === 'customerdue' && <SaleCustomerDueRepo />}
            {activeTab === 'srdsrdue' && <SaleSrDsrDueRepo />}
            {activeTab === 'salesreturn' && <SaleCustomerReturnRepo />}
        </div>
    );
};

export default SalesReportAll;