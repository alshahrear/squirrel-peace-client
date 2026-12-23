export const ACTIONS = [
  { key: "get", label: "View" },
  { key: "post", label: "Add" },
  { key: "put", label: "Edit" },
  { key: "delete", label: "Delete" },
];

// প্রতিটা module এর key অবশ্যই backend এর PERMISSION_MODULES এর key এর সাথে মিলতে হবে
export const PERMISSION_GROUPS = [
  {
    key: "dashboard", label: "Dashboard",
    modules: [{ key: "dashboard", label: "Dashboard", routes: ["/dashboard"] }],
  },
  {
    key: "sale", label: "Sale",
    modules: [
      { key: "wholesale", label: "Wholesale", routes: ["/wholesale", "/sales-details"] },
      { key: "create_order", label: "Create Order", routes: ["/create-order"] },
      { key: "sales_delivery", label: "Sales Delivery", routes: ["/create-order"] },
      { key: "sales_return", label: "Sales Return", routes: ["/sales-return", "/sales-return-details", "/sales-return-view"] },
      { key: "sales_bulk_return", label: "Sales Bulk Return", routes: ["/sales-bulk-return", "/sales-bulk-return-form", "/sales-bulk-return-view"] },
      { key: "sales_due_payment", label: "Sales Due Payment", routes: ["/sales-due-payment"] },
      { key: "sales_sr_target", label: "Sales SR Target", routes: ["/sales-sr-target"] },
    ],
  },
  {
    key: "purchase", label: "Purchase",
    modules: [
      { key: "purchase_all", label: "Purchase", routes: ["/purchase", "/purchase-details"] },
      { key: "purchase_add", label: "Add Purchase", routes: ["/add-purchase"] },
      { key: "purchase_receive", label: "Purchase Receive", routes: ["/add-purchase"] },
      { key: "purchase_return", label: "Purchase Return", routes: ["/purchase-return", "/purchase-return-details", "/purchase-return-view"] },
      { key: "purchase_bulk_return", label: "Purchase Bulk Return", routes: ["/purchase-bulk-return", "/purchase-bulk-return-form", "/purchase-bulk-return-view"] },
      { key: "purchase_due_payment", label: "Purchase Due Payment", routes: ["/purchase-due-payment"] },
    ],
  },
  {
    key: "products", label: "Products",
    modules: [
      { key: "product", label: "Products", routes: ["/product", "/product-details"] },
      { key: "category", label: "Category", routes: ["/category"] },
      { key: "units", label: "Units", routes: ["/units"] },
    ],
  },
  {
    key: "contact", label: "Contact",
    modules: [
      { key: "customers", label: "Customers", routes: ["/customers", "/customer-details"] },
      { key: "company", label: "Company", routes: ["/company", "/company-details"] },
      { key: "company_account", label: "Company Account", routes: ["/company-account"] },
      { key: "customer_account", label: "Customer Account", routes: ["/customer-account"] },
      { key: "routes", label: "Route", routes: ["/routes"] },
    ],
  },
  {
    key: "inventory", label: "Inventory", subGroups: [
      { key: "stock", label: "Stock", from: 0, to: 4 },
      { key: "damage", label: "Damage", from: 4, to: 9 },
    ],
    modules: [
      { key: "stock_purchase", label: "Stock Batch", routes: ["/stock-batch"] },
      { key: "stock_products", label: "Stock Products", routes: ["/stock-products"] },
      { key: "stock_adjustment", label: "Stock Adjustment", routes: ["/stock-adjustment", "/stock-adjustment-form", "/stock-adjustment-view"] },
      { key: "stock_alert", label: "Stock Alert", routes: ["/stock-alert"] },
      { key: "damage_stock_invoice", label: "Damage Stock Invoice", routes: ["/damage-stock-invoice", "/damage-add", "/damage-details"] },
      { key: "damage_single_invoice", label: "Damage Single Invoice", routes: ["/damage-stock-single-invoice"] },
      { key: "damage_stock_products", label: "Damage Stock Products", routes: ["/damage-stock-products"] },
      { key: "damage_return_invoice", label: "Damage Return Invoice", routes: ["/damage-return-invoice", "/damage-return-add", "/damage-return-details"] },
      { key: "damage_return_products", label: "Damage Return Products", routes: ["/damage-return-products"] },
    ],
  },
  {
    key: "account", label: "Account", subGroups: [
      { key: "balance", label: "Account Balance", from: 0, to: 1 },
      { key: "investment", label: "Investment", from: 1, to: 6 },
      { key: "purchase", label: "Purchase Account", from: 6, to: 11 },
      { key: "sales", label: "Sales Account", from: 11, to: 16 },
    ],
    modules: [
      { key: "account_balance", label: "Account Balance", routes: ["/account-balance"] },
      { key: "account_investment", label: "Account Investment", routes: ["/opening-investment"] },
      { key: "account_income", label: "Account Income", routes: ["/income"] },
      { key: "account_expense", label: "Account Expense", routes: ["/expense"] },
      { key: "account_route_expense", label: "Account Route Expense", routes: ["/route-expense"] },
      { key: "account_transfer", label: "Account Transfer", routes: ["/transfer"] },
      { key: "account_purchase", label: "Purchase", routes: ["/account-purchase"] },
      { key: "account_purchase_return", label: "Purchase Return", routes: ["/account-purchase"] },
      { key: "account_purchase_bulk_return", label: "Purchase Bulk Return", routes: ["/account-purchase"] },
      { key: "account_purchase_damage_return", label: "Purchase Damage Return", routes: ["/account-purchase"] },
      { key: "account_purchase_due", label: "Purchase Due Payment", routes: ["/account-purchase"] },
      { key: "account_sales", label: "Wholesale", routes: ["/account-sales"] },
      { key: "account_sales_return", label: "Sales Return", routes: ["/account-sales"] },
      { key: "account_sales_bulk_return", label: "Sales Bulk Return", routes: ["/account-sales"] },
      { key: "account_sales_damage_return", label: "Sales Damage Return", routes: ["/account-sales"] },
      { key: "account_sales_due", label: "Sales Due Payment", routes: ["/account-sales"] },
    ],
  },
  {
    key: "profit", label: "Profit",
    modules: [
      { key: "profit_sales_wise", label: "Sales Wise Profit", routes: ["/profit-all"] },
      { key: "profit_income", label: "Income Net", routes: ["/profit-all"] },
      { key: "profit_expense", label: "Expense Net", routes: ["/profit-all"] },
      { key: "profit_route_expense", label: "Route Expense Net", routes: ["/profit-all"] },
      { key: "profit_bulk_return", label: "Bulk Return Net", routes: ["/profit-all"] },
      { key: "profit_damage_return", label: "Damage Return Net", routes: ["/profit-all"] },
      { key: "profit_others", label: "Others Profit", routes: ["/profit-all"] },
    ],
  },
  {
    key: "report", label: "Report", subGroups: [
      { key: "sales", label: "Sales Report", from: 0, to: 11 },
      { key: "purchase", label: "Purchase Report", from: 11, to: 19 },
      { key: "stock", label: "Stock Report", from: 19, to: 25 },
      { key: "account", label: "Account Report", from: 25, to: 39 },
    ],
    modules: [
      { key: "sales_report_wholesales", label: "Wholesales Report", routes: ["/sales-report"] },
      { key: "sales_report_todays", label: "Todays Sale", routes: ["/sales-report"] },
      { key: "sales_report_customer_invoice", label: "Customer Invoice Summary", routes: ["/sales-report", "/sale-customer-sum-details"] },
      { key: "sales_report_product_wise", label: "Product Wise Sales", routes: ["/sales-report"] },
      { key: "sales_report_date_top", label: "Delivery Wise Chart", routes: ["/sales-report"] },
      { key: "sales_report_net_delivery", label: "Net Delivery", routes: ["/sales-report"] },
      { key: "sales_report_top_sheet", label: "Sales Top Sheet", routes: ["/sales-report"] },
      { key: "sales_report_customer_ledger", label: "Customer Ledger", routes: ["/sales-report"] },
      { key: "sales_report_customer_due", label: "Customer Due Report", routes: ["/sales-report"] },
      { key: "sales_report_sr_dsr_due", label: "SR & DSR Due Report", routes: ["/sales-report"] },
      { key: "sales_report_return", label: "Sales Return Report", routes: ["/sales-report"] },
      { key: "purchase_report_invoice", label: "Invoice Wise Purchase", routes: ["/purchase-report"] },
      { key: "purchase_report_product", label: "Product Wise Purchase", routes: ["/purchase-report"] },
      { key: "purchase_report_vs_rec_date", label: "Purchase & Receive Date Wise", routes: ["/purchase-report"] },
      { key: "purchase_report_vs_rec_sum", label: "Purchase vs Receive Summary", routes: ["/purchase-report"] },
      { key: "purchase_report_top_chart", label: "Purchase Top Chart", routes: ["/purchase-report"] },
      { key: "purchase_report_ledger", label: "Company Ledger", routes: ["/purchase-report"] },
      { key: "purchase_report_due", label: "Purchase Due Report", routes: ["/purchase-report"] },
      { key: "purchase_report_return", label: "Purchase Return Report", routes: ["/purchase-report"] },
      { key: "stock_report_current", label: "Current Stock", routes: ["/stock-report"] },
      { key: "stock_report_damage_daily", label: "Daily Damage Report", routes: ["/stock-report"] },
      { key: "stock_report_damage_summery", label: "Damage Summery", routes: ["/stock-report"] },
      { key: "stock_report_dam_return", label: "Damage Return Repo", routes: ["/stock-report"] },
      { key: "stock_report_dam_return_summery", label: "Damage Return Summery", routes: ["/stock-report"] },
      { key: "stock_report_alert", label: "Stock Alert", routes: ["/stock-report"] },
      { key: "account_report_daybook", label: "Day Book", routes: ["/account-report"] },
      { key: "account_report_cashbook", label: "Cash Book", routes: ["/account-report"] },
      { key: "account_report_mobile", label: "Mobile Banking", routes: ["/account-report"] },
      { key: "account_report_bank", label: "Bank", routes: ["/account-report"] },
      { key: "account_report_income", label: "Income", routes: ["/account-report"] },
      { key: "account_report_expense", label: "Expense", routes: ["/account-report"] },
      { key: "account_report_route_expense", label: "Route Expense", routes: ["/account-report"] },
      { key: "account_report_transfer", label: "Transfer", routes: ["/account-report"] },
      { key: "account_report_top_buy", label: "Top Buy/Pay Customers", routes: ["/account-report"] },
      { key: "account_report_top_sell", label: "Top Sell Products", routes: ["/account-report"] },
      { key: "account_report_sales_profit", label: "Sales Wise Profit", routes: ["/account-report"] },
      { key: "account_report_over_under", label: "Over Rate & Under Rate", routes: ["/account-report"] },
      { key: "account_report_daily_statement", label: "Daily Statement", routes: ["/account-report"] },
      { key: "account_report_income_statement", label: "Income Statement", routes: ["/account-report"] },
    ],
  },
  {
    key: "users", label: "Users",
    modules: [
      { key: "user_list", label: "User", routes: ["/user"] },
      { key: "user_assign", label: "User Assign", routes: ["/user-assign"] },
      { key: "user_role", label: "User Role", routes: ["/user-role"] },
    ],
  },
  {
    key: "settings", label: "Settings",
    modules: [
      { key: "subscription", label: "Subscription", routes: ["/subscription"] },
      { key: "support", label: "Support", routes: ["/support"] },
      { key: "features", label: "Features", routes: ["/features"] },
    ],
  },
];

export const ALL_MODULES = PERMISSION_GROUPS.flatMap((g) => g.modules);

// সব staff এর জন্য খোলা পেজ
const ALWAYS_ALLOWED = ["/client-profile"];

const inPath = (path, base) => path === base || path.startsWith(base + "/");

// Report group এর সব module key (detail পেজ খোলার জন্য)
const REPORT_KEYS = PERMISSION_GROUPS.find((g) => g.key === "report").modules.map((m) => m.key);

// Detail / View পেজ: নিচের যেকোনো module এর View থাকলেই খুলবে (এগুলোতে শুধু দেখা যায়)
const DETAIL_VIEW = [
  { paths: ["/sales-details"], modules: ["dashboard"] },
  {
    paths: ["/sales-details", "/sales-return-view", "/sales-bulk-return-view", "/damage-details"],
    modules: [
      "wholesale", "sales_return", "sales_bulk_return", "customer_account",
      "damage_stock_invoice", "damage_single_invoice", "stock_purchase", "stock_products",
      "account_sales", "account_sales_return", "account_sales_bulk_return",
      "account_sales_damage_return", "account_sales_due",
      ...REPORT_KEYS, "profit_sales_wise", "profit_bulk_return", "profit_damage_return",
    ],
  },
  {
    paths: ["/purchase-details", "/purchase-return-view", "/purchase-bulk-return-view", "/damage-return-details"],
    modules: [
      "purchase_all", "purchase_return", "purchase_bulk_return", "company_account",
      "damage_return_invoice", "stock_purchase", "stock_products",
      "account_purchase", "account_purchase_return", "account_purchase_bulk_return",
      "account_purchase_damage_return", "account_purchase_due",
      ...REPORT_KEYS, "profit_others",
    ],
  },
  {
    paths: ["/stock-adjustment-view"],
    modules: ["stock_adjustment", "stock_purchase", "stock_products"],
  },
];

export const findModuleByPath = (pathname) =>
  ALL_MODULES.find((m) => m.routes.some((r) => inPath(pathname, r)));

export const hasAction = (permissions, key, action) =>
  Array.isArray(permissions?.[key]) && permissions[key].includes(action);

// তালিকায় না থাকা পেজ (যেমন /user, /user-role, /user-assign) staff এর জন্য বন্ধ
export const canAccessPath = (permissions, pathname) => {
  if (ALWAYS_ALLOWED.some((p) => inPath(pathname, p))) return true;
  const mods = ALL_MODULES.filter((x) => x.routes.some((r) => inPath(pathname, r)));
  const extra = DETAIL_VIEW.filter((d) => d.paths.some((p) => inPath(pathname, p)));
  if (extra.some((d) => d.modules.some((k) => hasAction(permissions, k, "get")))) return true;
  if (mods.length === 0) return false;
  return mods.some((x) => hasAction(permissions, x.key, "get"));
};

export const firstAllowedPath = (permissions) => {
  const m = ALL_MODULES.find((x) => hasAction(permissions, x.key, "get"));
  return m ? m.routes[0] : "/client-profile";
};