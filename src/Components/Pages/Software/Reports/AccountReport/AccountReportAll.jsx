import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaBook, FaMoneyBillWave, FaMobileAlt, FaUniversity, FaHandHoldingUsd, FaFileInvoiceDollar, FaRoute, FaExchangeAlt, FaTrophy, FaChartLine, FaCoins, FaBalanceScale, FaClipboardList, FaFileAlt } from 'react-icons/fa';
import AcDayBookRepo from './AcDayBookRepo';
import AcCashBookRepo from './AcCashBookRepo';
import AcMobileBankingRepo from './AcMobileBankingRepo';
import AcBankRepo from './AcBankRepo';
import AccountIncomeRepo from './AccountIncomeRepo';
import AccountExpenseRepo from './AccountExpenseRepo';
import AcRouteExpenseRepo from './AcRouteExpenseRepo';
import AcTransferRepo from './AcTransferRepo';
import AcTopBuyPayCustomers from './AcTopBuyPayCustomers';
import AcTopSellProductRepo from './AcTopSellProductRepo';
import AcSalesWiseProfitRepo from './AcSalesWiseProfitRepo';
import AcOverUnderRateRepo from './AcOverUnderRateRepo';
import AcDailyStatementRepo from './AcDailyStatementRepo';
import AcIncomeStatementRepo from './AcIncomeStatementRepo';
import { useClientAuth } from '../../../../../hooks/ClientAuthContext';
import { hasAction } from '../../../../../hooks/permissionConfig';

const ALL_TABS = [
    { key: 'daybook', label: 'Day Book', icon: FaBook },
    { key: 'cashbook', label: 'Cash Book', icon: FaMoneyBillWave },
    { key: 'mobilebanking', label: 'Mobile Banking', icon: FaMobileAlt },
    { key: 'bank', label: 'Bank', icon: FaUniversity },
    { key: 'income', label: 'Income', icon: FaHandHoldingUsd },
    { key: 'expense', label: 'Expense', icon: FaFileInvoiceDollar },
    { key: 'routeexpense', label: 'Route Expense', icon: FaRoute },
    { key: 'transfer', label: 'Transfer', icon: FaExchangeAlt },
    { key: 'topbuypay', label: 'Top Buy/Pay Customers', icon: FaTrophy },
    { key: 'topsellproduct', label: 'Top Sell Products', icon: FaChartLine },
    { key: 'saleswiseprofit', label: 'Sales Wise Profit', icon: FaCoins },
    { key: 'overunderrate', label: 'Over Rate & Under Rate', icon: FaBalanceScale },
    { key: 'dailystatement', label: 'Daily Statement', icon: FaClipboardList },
    { key: 'incomestatement', label: 'Income Statement', icon: FaFileAlt },
];

const TAB_MODULE = {
    daybook: 'account_report_daybook',
    cashbook: 'account_report_cashbook',
    mobilebanking: 'account_report_mobile',
    bank: 'account_report_bank',
    income: 'account_report_income',
    expense: 'account_report_expense',
    routeexpense: 'account_report_route_expense',
    transfer: 'account_report_transfer',
    topbuypay: 'account_report_top_buy',
    topsellproduct: 'account_report_top_sell',
    saleswiseprofit: 'account_report_sales_profit',
    overunderrate: 'account_report_over_under',
    dailystatement: 'account_report_daily_statement',
    incomestatement: 'account_report_income_statement',
};

const MODULE_TAB = Object.fromEntries(Object.entries(TAB_MODULE).map(([t, m]) => [m, t]));

const AccountReportAll = () => {
    const { clientUser } = useClientAuth();
    const [params, setParams] = useSearchParams();
    const TABS = ALL_TABS.filter(
        (t) => !clientUser?.isStaff || hasAction(clientUser.permissions, TAB_MODULE[t.key], 'get')
    );
    const [activeTab, setActiveTab] = useState(() => {
        try {
            const saved = sessionStorage.getItem('accountReportTab');
            return TABS.some((t) => t.key === saved) ? saved : (TABS[0]?.key || 'daybook');
        } catch (e) {
            return 'daybook';
        }
    });

    useEffect(() => {
        try {
            sessionStorage.setItem('accountReportTab', activeTab);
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

            {activeTab === 'daybook' && <AcDayBookRepo />}
            {activeTab === 'cashbook' && <AcCashBookRepo />}
            {activeTab === 'mobilebanking' && <AcMobileBankingRepo />}
            {activeTab === 'bank' && <AcBankRepo />}
            {activeTab === 'income' && <AccountIncomeRepo />}
            {activeTab === 'expense' && <AccountExpenseRepo />}
            {activeTab === 'routeexpense' && <AcRouteExpenseRepo />}
            {activeTab === 'transfer' && <AcTransferRepo />}
            {activeTab === 'topbuypay' && <AcTopBuyPayCustomers />}
            {activeTab === 'topsellproduct' && <AcTopSellProductRepo />}
            {activeTab === 'saleswiseprofit' && <AcSalesWiseProfitRepo />}
            {activeTab === 'overunderrate' && <AcOverUnderRateRepo />}
            {activeTab === 'dailystatement' && <AcDailyStatementRepo />}
            {activeTab === 'incomestatement' && <AcIncomeStatementRepo />}
        </div>
    );
};

export default AccountReportAll;