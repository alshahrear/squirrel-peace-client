// PrintButton.jsx
/*
================================================================================
  CENTRAL PRINT COMPONENT - READ THIS BEFORE CHANGING ANYTHING
  (For any AI or developer working on this file)
================================================================================

WHAT THIS FILE IS
  This is the single print file for the whole software (40+ pages).
  Every page prints through this component. Only the content changes per page;
  the print design stays the same.

PAPER SIZE - IMPORTANT
  The user prints on A5 paper. The CSS intentionally says "size: A4": the A4
  layout is scaled down to A5 when printing, and every font size, padding,
  margin, logo size and header size here has been tested on a real A5 print
  and approved as PERFECT.
  - Do NOT change "size: A4" to "size: A5".
  - Do NOT resize or "optimize" fonts, spacing or margins unless the user asks.
  - A design made for another paper size may NOT look right on A5.
    Always judge the result as an A5 printout.

WHAT MAY CHANGE PER PAGE (inside PRINT_PAGES only)
  - title
  - columns (names, count, order, values)
  - summary items
  - orientation, repeatTableHead
  - page-specific value helpers

WHAT MUST STAY THE SAME FOR ALL PAGES
  - Header: logo, business name, address, title, phone, email
  - Summary style
  - Table style: borders, cell padding, font size, font weight, alignment rules
  - Page margins, top/bottom spacing
  - Footer text and position
  These live in buildHtml(). Do NOT create a separate design, CSS or print
  function for a new page. Do NOT edit shared CSS to fix a single page, because
  it changes every other page too.

MORE OR FEWER COLUMNS
  A page may have 4 columns or 12. The table must stay inside the printable
  width, with nothing cut off, and keep the same look. Use the column options:
  - grow: true     -> long text (product, company, name, address); takes free space
  - nowrap: true   -> short values that must stay on one line (date, price, total)
  - no grow/nowrap -> compact column, content capped by max (default '28mm')
  - max: '20mm'    -> custom cap for a compact column
  - align          -> 'left' | 'center' | 'right'
  - padLeft: 2     -> extra left space in characters
  - padRight: 1    -> extra right space in characters
  - show: (rows)   -> hide the column when it has no data
  With many columns: keep nowrap to a minimum, use smaller max values, hide
  empty columns with show, and if it still does not fit, set
  orientation: 'landscape' for that page only.

HOW TO ADD A NEW PAGE
  1. Add a new entry in PRINT_PAGES (copy purchaseProductReport as a reference).
  2. Check the real field names of that page's rows. Do not assume they match
     purchaseProductReport; its columns are only for the product wise report.
  3. In that page: <PrintButton page="entryName" rows={...} />
  4. Do not break or change the output of existing entries.
================================================================================
*/
import React, { useState, useRef } from 'react';
import { FaPrint, FaSpinner, FaShareAlt } from 'react-icons/fa';

const API = 'http://localhost:5000';
const FOOTER_TEXT = 'Developed By Squirrel Peace (01612002913)';

// Standard column size: same type = same minimum width in every page.
// Need beyond min -> column grows. Spare space goes to 'text' columns.
// Tune min values here only (affects all pages).
const COL_TYPES = {
    date: { min: '30mm', align: 'left', nowrap: true },
    text: { min: '30mm', align: 'left', grow: true },
    qty: { min: '28mm', align: 'center' },
    count: { min: '18mm', align: 'center' },
    price: { min: '20mm', align: 'right', nowrap: true },
};
// type na dile column er label/align/nowrap dekhe type dhore nibe
const inferType = (c) =>
    c.type ||
    (c.grow
        ? 'text'
        : /pcs qty|free qty/i.test(c.label)
            ? 'count'
            : c.align === 'right'
                ? 'price'
                : c.align === 'center'
                    ? 'qty'
                    : c.nowrap
                        ? 'date'
                        : null);

/* ================= Common helpers ================= */
const n = (v) => Number(v) || 0;
const fmt = (v) => n(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const money = (v) => fmt(v);
const dateOnly = (v) => (v ? String(v).split(',')[0].trim() : '-');
const esc = (v) =>
    String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );

// [unit, sub, pcs, totalPcs] -> "2 Bundle 1 Pcs"
const qtyText = (q, r) => {
    const [u, s, p] = q;
    const parts = [];
    if (u > 0) parts.push(`${u} ${r.unit || 'Unit'}`);
    if (r.parentMode && s > 0) parts.push(`${s} ${r.subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '-';
};

// Pur vs Rec page e cell e ja dekhay, print eo tai
const vsLinesText = (lines, r, remaining = false, withTotal = true) => {
    const nonZero = lines.filter((l) => l.tuple[3] > 0);
    if (remaining && !nonZero.length) return 'No';
    const shown = nonZero.length ? nonZero : lines.slice(0, 1);
    const hideLabel = shown.length === 1 && shown[0].label === 'Main';
    return shown
        .map((l) => {
            const q = qtyText(l.tuple, r);
            const text = withTotal ? `${q === '-' ? '0 Pcs' : q} (${fmt(l.tuple[3])})` : q === '-' ? '0 Pcs' : q;
            return hideLabel ? text : `${l.label}: ${text}`;
        })
        .join('\n');
};
const vsReceived = (r) => ['Received', 'Yes'].includes(r.purchase.receiveStatus);

// Top Chart page: Qty cell e shudhu Unit/Sub/Pcs dekhabe, () er moddhe pcs thakbe na
const topQtyText = (lines, r, withTotal = false) => {
    const shown = lines.filter((l) => l.tuple[3] > 0);
    if (!shown.length) return '-';
    const hideLabel = shown.length === 1 && shown[0].label === 'Main';
    return shown
        .map((l) => {
            const q = qtyText(l.tuple, r);
            const base = withTotal ? `${q === '-' ? '0 Pcs' : q} (${fmt(l.tuple[3])})` : q;
            return hideLabel ? base : `${l.label}: ${base}`;
        })
        .join('\n');
};

// Delivery chart: "1 Bundle 1 Pcs" -> "1 Bundle" niche "1 Pcs"
const splitQtyLines = (lines, r, withTotal = false) => topQtyText(lines, r, withTotal).replace(/([A-Za-z]) (?=\d)/g, '$1\n');

// "22 Bundle" ar "1 Pcs (111)" majhkhane venge jabe na
const keepQty = (text) => text.replace(/(\d) /g, '$1\u00a0').replace(/ \(/g, '\u00a0(');

// 0 hole '-' dekhabe (ledger page er jonno)
const zeroDash = (v) => (n(v) !== 0 ? money(v) : '-');

// Return page: Main / Free / Others Free line gulo text e
const returnQtyText = (lines, withTotal = true) => {
    if (!lines || !lines.length) return '-';
    const hideLabel = lines.every((l) => l.label === 'Main');
    return lines
        .map((l) => {
            const q = qtyText([l.u, l.s, l.p], { unit: l.unit, subUnit: l.subUnit, parentMode: l.parentMode });
            const base = q === '-' ? '0 Pcs' : q;
            const text = withTotal ? `${base} (${fmt(l.t)})` : base;
            return hideLabel ? text : `${l.label}: ${text}`;
        })
        .join('\n');
};

// Stock Current page: total pcs ke Unit/Sub/Pcs e bhenge "2 Box 5 Pcs (45)"
const stockQtyText = (total, info, withTotal = true) => {
    const t = n(total);
    const per = n(info?.per);
    const perSub = n(info?.perSub);
    let u = 0;
    let s = 0;
    let p = t;
    if (per > 0) {
        u = Math.floor(t / per);
        let rest = t - u * per;
        if (perSub > 0) {
            s = Math.floor(rest / perSub);
            rest = rest - s * perSub;
        }
        p = Math.round(rest * 100) / 100;
    }
    const parts = [];
    if (u > 0) parts.push(`${u} ${info?.unit || 'Unit'}`);
    if (s > 0) parts.push(`${s} ${info?.subUnit || 'Sub'}`);
    if (p > 0) parts.push(`${p} Pcs`);
    const text = parts.length ? parts.join(' ') : '0 Pcs';
    return withTotal ? `${text} (${fmt(t)})` : text;
};

const stockMainFreeText = (r, withTotal = true) => {
    const lines = [];
    const showMain = r.main > 0 || r.free === 0;
    const showLabel = r.free > 0;
    if (showMain) lines.push(`${showLabel ? 'Main: ' : ''}${stockQtyText(r.main, r.info, withTotal)}`);
    if (r.free > 0) lines.push(`Free: ${stockQtyText(r.free, r.info, withTotal)}`);
    return lines.join('\n');
};

// Daily Damage page: Main / Free line gulo text e "2 Box 5 Pcs (45)"
const damageQtyText = (r, withTotal = true) => {
    const lines = [];
    const showMain = r.main[3] > 0 || r.free[3] === 0;
    const showLabel = r.free[3] > 0;
    const one = (q) => {
        const t = qtyText(q, r);
        const base = t === '-' ? '0 Pcs' : t;
        return withTotal ? `${base} (${fmt(q[3])})` : base;
    };
    if (showMain) lines.push(`${showLabel ? 'Main: ' : ''}${one(r.main)}`);
    if (r.free[3] > 0) lines.push(`Free: ${one(r.free)}`);
    return lines.join('\n');
};

/* ================= Kon page e ki print hobe ================= */
const PRINT_PAGES = {
    purchaseProductReport: {
        title: 'Product Wise Purchase Report',
        orientation: 'portrait', // 'landscape' o deya jabe
        repeatTableHead: false, // true dile 2nd page eo column er name asbe
        columns: [
            {
                key: 'date',
                label: 'Date',
                nowrap: true,
                value: (r, i, o = {}) => {
                    const { purchaseDate, receiveDate } = r.purchase;
                    const lines = [];
                    if (o.ord !== false) lines.push(`O. ${dateOnly(purchaseDate)}`);
                    if (o.rec !== false && receiveDate) lines.push(`R. ${dateOnly(receiveDate)}`);
                    return lines.length ? lines.join('\n') : '-';
                },
            },
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.purchase.company || '-' },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => damageQtyText(r, o.pcs === false) },
            {
                key: 'totalQty',
                label: 'Total Qty',
                align: 'center',
                value: (r) => {
                    const t = qtyText(r.total, r);
                    return t === '-' ? '0 Pcs' : t;
                },
            },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.totalQty) > 0 ? fmt(r.totalQty) : '-') },
            { key: 'cost', label: 'Cost\n(Pcs)', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.buy) },
            {
                key: 'discount',
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.disc) > 0),
                value: (r) => money(r.disc),
            },
            { key: 'total', label: 'Total', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
            {
                key: 'status',
                label: 'Status',
                align: 'center',
                value: (r) => (['Received', 'Yes'].includes(r.purchase.receiveStatus) ? 'Rec' : 'New Ord'),
            },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            {
                label: 'Total Qty',
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.totalQty), 0)),
            },
            {
                label: 'Total Discount',
                show: (rows) => rows.some((r) => n(r.disc) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.disc), 0)),
            },
            {
                label: 'Total Price',
                value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)),
            },
        ],
    },

    purVsRecDateReport: {
        title: 'Purchase & Receive Date Wise Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            {
                key: 'date',
                label: 'Date',
                nowrap: true,
                value: (r, i, o = {}) => {
                    const { purchaseDate, receiveDate } = r.purchase;
                    const lines = [];
                    if (o.ord !== false) lines.push(`O. ${dateOnly(purchaseDate)}`);
                    if (o.rec !== false && receiveDate) lines.push(`R. ${dateOnly(receiveDate)}`);
                    return lines.length ? lines.join('\n') : '-';
                },
            },
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.purchase.company || '-' },
            {
                key: 'status',
                label: 'Status',
                align: 'center',
                value: (r) => (vsReceived(r) ? 'Rec' : 'New Ord'),
            },
            {
                key: 'ordered',
                label: 'Ordered',
                align: 'center',
                value: (r, i, o = {}) => vsLinesText(r.ordered, r, false, !o.pcsOrd),
            },
            {
                key: 'ordPcs',
                label: 'Ord Pcs',
                type: 'count',
                align: 'center',
                value: (r) => (n(r.ordTotal) > 0 ? fmt(r.ordTotal) : '-'),
            },
            {
                key: 'received',
                label: 'Received',
                align: 'center',
                value: (r, i, o = {}) => (vsReceived(r) ? vsLinesText(r.receivedLines, r, false, !o.pcsRec) : 'Not Rec'),
            },
            {
                key: 'recPcs',
                label: 'Rec Pcs',
                type: 'count',
                align: 'center',
                value: (r) => (vsReceived(r) && n(r.recTotal) > 0 ? fmt(r.recTotal) : '-'),
            },
            {
                key: 'remaining',
                label: 'Remaining',
                align: 'center',
                value: (r, i, o = {}) => (vsReceived(r) ? vsLinesText(r.remaining, r, true, !o.pcsRem) : 'Not Rec'),
            },
            {
                key: 'remPcs',
                label: 'Rem Pcs',
                type: 'count',
                align: 'center',
                value: (r) => (vsReceived(r) && n(r.remTotal) > 0 ? fmt(r.remTotal) : '-'),
            },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Ordered', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.ordTotal), 0)) },
            { label: 'Total Received', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.recTotal), 0)) },
            { label: 'Total Remaining', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.remTotal), 0)) },
        ],
    },

    purVsRecSumReport: {
        title: 'Purchase vs Receive Summary',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'ordered', label: 'Ordered', align: 'center', value: (r) => vsLinesText(r.ordered, r, false, false) },
            {
                key: 'ordPcs',
                label: 'Ord Pcs',
                type: 'count',
                align: 'center',
                value: (r) => (n(r.ordTotal) > 0 ? fmt(r.ordTotal) : '-'),
            },
            { key: 'received', label: 'Received', align: 'center', value: (r) => vsLinesText(r.receivedLines, r, false, false) },
            {
                key: 'recPcs',
                label: 'Rec Pcs',
                type: 'count',
                align: 'center',
                value: (r) => (n(r.recTotal) > 0 ? fmt(r.recTotal) : '-'),
            },
            { key: 'remaining', label: 'Remaining', align: 'center', value: (r) => vsLinesText(r.remaining, r, true, false) },
            {
                key: 'remPcs',
                label: 'Rem Pcs',
                type: 'count',
                align: 'center',
                value: (r) => (n(r.remTotal) > 0 ? fmt(r.remTotal) : '-'),
            },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Ordered', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.ordTotal), 0)) },
            { label: 'Total Received', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.recTotal), 0)) },
            { label: 'Total Remaining', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.remTotal), 0)) },
        ],
    },

    purTopChartReport: {
        title: 'Purchase Top Chart',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => topQtyText(r.lines, r, o.pcs === false) },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (r.totalQty > 0 ? fmt(r.totalQty) : '-') },
            { key: 'cost', label: 'Cost Price', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.buyPrice) },
            { key: 'subtotal', label: 'Subtotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.subtotal) },
            {
                key: 'discount',
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.discount) > 0),
                value: (r) => money(r.discount),
            },
            { key: 'grand', label: 'Grand\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.grandTotal) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.totalQty), 0)) },
            { label: 'Subtotal', value: (rows) => money(rows.reduce((s, r) => s + n(r.subtotal), 0)) },
            {
                label: 'Total Discount',
                show: (rows) => rows.some((r) => n(r.discount) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.discount), 0)),
            },
            { label: 'Grand Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.grandTotal), 0)) },
        ],
    },

    purCompanyDueReport: {
        title: 'Purchase Company Due Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'phone', label: 'Phone', nowrap: true, value: (r) => r.phone || '-' },
            { key: 'address', label: 'Address', grow: true, value: (r) => r.address || '-' },
            { key: 'debit', label: 'Debit', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.debit) },
            { key: 'credit', label: 'Credit', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.credit) },
            { key: 'pay', label: 'Pay', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.pay) },
            { key: 'get', label: 'Get', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.get) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Debit', value: (rows) => money(rows.reduce((s, r) => s + n(r.debit), 0)) },
            { label: 'Total Credit', value: (rows) => money(rows.reduce((s, r) => s + n(r.credit), 0)) },
            { label: 'Pay', value: (rows) => money(rows.reduce((s, r) => s + n(r.pay), 0)) },
            { label: 'Get', value: (rows) => money(rows.reduce((s, r) => s + n(r.get), 0)) },
        ],
    },

    purCompanyReturnReport: {
        title: 'Purchase Return Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => dateOnly(r.date) },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoiceNo || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'type', label: 'Return Type', value: (r) => r.typeLabel || '-' },
            {
                key: 'qty',
                label: 'Return Qty',
                align: 'center',
                value: (r, i, o = {}) => returnQtyText(r.lines, o.pcs === false),
            },
            {
                key: 'retPcs',
                label: 'Ret Pcs',
                type: 'count',
                align: 'center',
                value: (r) => {
                    const t = (r.lines || []).reduce((s, l) => s + n(l.t), 0);
                    return t > 0 ? fmt(t) : '-';
                },
            },
            { key: 'amount', label: 'Return\nAmount', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Purchase Return', value: (rows) => rows.filter((r) => r.kind === 'purchase').length },
            { label: 'Bulk Return', value: (rows) => rows.filter((r) => r.kind === 'bulk').length },
            { label: 'Damage Return', value: (rows) => rows.filter((r) => r.kind === 'damage').length },
            { label: 'Total Return Amount', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    purCompanyLedgerReport: {
        title: 'Purchase Company Ledger',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoiceNo || '-' },
            { key: 'type', label: 'Type', value: (r) => r.type || '-' },
            {
                key: 'account',
                label: 'Account',
                grow: true,
                value: (r) =>
                    r.method === 'Purchase Adjustment'
                        ? r.account
                        : [r.method, r.account].filter((x) => x && x !== '—').join('\n') || '-',
            },
            { key: 'debit', label: 'Debit', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => zeroDash(r.debit) },
            { key: 'credit', label: 'Credit', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => zeroDash(r.credit) },
            { key: 'pay', label: 'Pay', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => zeroDash(r.pay) },
            { key: 'get', label: 'Get', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => zeroDash(r.get) },
        ],
        summary: [
            { label: 'Company', value: (rows) => rows[0]?.company || '-' },
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Debit', value: (rows) => money(rows.reduce((s, r) => s + n(r.debit), 0)) },
            { label: 'Total Credit', value: (rows) => money(rows.reduce((s, r) => s + n(r.credit), 0)) },
            { label: 'Pay', value: (rows) => money(rows.reduce((s, r) => s + n(r.pay), 0)) },
            { label: 'Get', value: (rows) => money(rows.reduce((s, r) => s + n(r.get), 0)) },
        ],
    },

    stockCurrentReport: {
        title: 'Current Stock Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => stockMainFreeText(r, o.pcs === false) },
            { key: 'totalQty', label: 'Total Qty', align: 'center', value: (r) => stockQtyText(r.total, r.info, false) },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.total) > 0 ? fmt(r.total) : '-') },
            { key: 'value', label: 'Stock Value', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.value) },
            { key: 'status', label: 'Status', align: 'center', value: (r) => (n(r.total) > 0 ? 'In Stock' : 'Out of Stock') },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Main Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.main), 0)) },
            {
                label: 'Free Qty',
                show: (rows) => rows.some((r) => n(r.free) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.free), 0)),
            },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.total), 0)) },
            { label: 'Total Stock Value', value: (rows) => money(rows.reduce((s, r) => s + n(r.value), 0)) },
        ],
    },

    stockDamageDailyReport: {
        title: 'Daily Damage Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => dateOnly(r.date) },
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            {
                key: 'info',
                label: 'Info',
                grow: true,
                max: '38mm',
                value: (r, i, o = {}) => {
                    const lines = [];
                    if (o.company !== false) lines.push(`Com - ${r.company || '-'} |`);
                    if (o.customer !== false) lines.push(`Cus - ${r.customer || '-'} |`);
                    if (o.route !== false && r.route) lines.push(`Rou - ${r.route} |`);
                    return lines.length ? lines.join('\n') : '-';
                },
            },
            { key: 'sell', label: 'Sell\n(Pcs)', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.sellPrice) },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => damageQtyText(r, o.pcs === false) },
            {
                key: 'totalQty',
                label: 'Total Qty',
                align: 'center',
                value: (r) => {
                    const t = qtyText(r.total, r);
                    return t === '-' ? '0 Pcs' : t;
                },
            },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.totalQty) > 0 ? fmt(r.totalQty) : '-') },
            { key: 'amount', label: 'Sell\nTotal', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Main Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.main[3]), 0)) },
            {
                label: 'Free Qty',
                show: (rows) => rows.some((r) => n(r.free[3]) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.free[3]), 0)),
            },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.totalQty), 0)) },
            { label: 'Total Amount', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    stockDamageSummaryReport: {
        title: 'Damage Summary Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => stockMainFreeText(r, o.pcs === false) },
            { key: 'totalQty', label: 'Total Qty', align: 'center', value: (r) => stockQtyText(r.total, r.info, false) },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.total) > 0 ? fmt(r.total) : '-') },
            { key: 'amount', label: 'Sell\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Main Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.main), 0)) },
            {
                label: 'Free Qty',
                show: (rows) => rows.some((r) => n(r.free) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.free), 0)),
            },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.total), 0)) },
            { label: 'Total Sell', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    stockDamReturnReport: {
        title: 'Damage Return Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => dateOnly(r.date) },
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'cost', label: 'Cost\n(Pcs)', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.costPrice) },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => damageQtyText(r, o.pcs === false) },
            {
                key: 'totalQty',
                label: 'Total Qty',
                align: 'center',
                value: (r) => {
                    const t = qtyText(r.total, r);
                    return t === '-' ? '0 Pcs' : t;
                },
            },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.totalQty) > 0 ? fmt(r.totalQty) : '-') },
            { key: 'amount', label: 'Cost\nTotal', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Main Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.main[3]), 0)) },
            {
                label: 'Free Qty',
                show: (rows) => rows.some((r) => n(r.free[3]) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.free[3]), 0)),
            },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.totalQty), 0)) },
            { label: 'Cost Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    stockDamReturnSummaryReport: {
        title: 'Damage Return Summary Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => stockMainFreeText(r, o.pcs === false) },
            { key: 'totalQty', label: 'Total Qty', align: 'center', value: (r) => stockQtyText(r.total, r.info, false) },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.total) > 0 ? fmt(r.total) : '-') },
            { key: 'amount', label: 'Cost\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Main Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.main), 0)) },
            {
                label: 'Free Qty',
                show: (rows) => rows.some((r) => n(r.free) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.free), 0)),
            },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.total), 0)) },
            { label: 'Cost Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    stockAlertReport: {
        title: 'Stock Alert Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => stockMainFreeText(r, o.pcs === false) },
            { key: 'totalQty', label: 'Total Qty', align: 'center', value: (r) => stockQtyText(r.total, r.info, false) },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.total) > 0 ? fmt(r.total) : '0') },
            { key: 'alertQty', label: 'Alert\nQty', type: 'count', align: 'center', value: (r) => fmt(r.alertQty) },
            {
                key: 'status',
                label: 'Status',
                align: 'center',
                fontSize: '12px',
                value: (r) => ({ out: 'Out of Stock', low: 'Low Stock', level: 'At Alert Level' })[r.status] || '-',
            },
            { key: 'value', label: 'Stock\nValue', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.value) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            {
                label: 'Out of Stock',
                show: (rows) => rows.some((r) => r.status === 'out'),
                value: (rows) => rows.filter((r) => r.status === 'out').length,
            },
            { label: 'Main Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.main), 0)) },
            {
                label: 'Free Qty',
                show: (rows) => rows.some((r) => n(r.free) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.free), 0)),
            },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.total), 0)) },
            { label: 'Stock Value', value: (rows) => money(rows.reduce((s, r) => s + n(r.value), 0)) },
        ],
    },

    acDayBookReport: {
        title: 'Day Book Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoice || '-' },
            { key: 'source', label: 'Source', value: (r) => r.source || '-' },
            {
                key: 'account',
                label: 'Account',
                grow: true,
                value: (r) => [r.accType, r.accName, r.accNumber].filter(Boolean).join('\n') || '-',
            },
            { key: 'description', label: 'Description', grow: true, value: (r) => r.descText || '-' },
            { key: 'amount', label: 'Debit', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => (r.isIn ? money(r.amount) : '-') },
            { key: 'amount', label: 'Credit', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => (r.isIn ? '-' : money(r.amount)) },
            { key: 'balance', label: 'Balance', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.balance) },
        ],
        summary: [
            { label: 'Opening', value: (rows) => money(rows[0]?.openingBal) },
            { label: 'Closing', value: (rows) => money(rows[0]?.closingBal) },
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total In', value: (rows) => money(rows.filter((r) => r.isIn).reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Total Out', value: (rows) => money(rows.filter((r) => !r.isIn).reduce((s, r) => s + n(r.amount), 0)) },
            {
                label: 'Net',
                value: (rows) =>
                    money(rows.reduce((s, r) => s + (r.isIn ? n(r.amount) : -n(r.amount)), 0)),
            },
        ],
    },

    acCashBookReport: {
        title: 'Cash Book Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoice || '-' },
            { key: 'source', label: 'Source', value: (r) => r.source || '-' },
            { key: 'account', label: 'Account', grow: true, value: (r) => r.accName || 'Cash' },
            { key: 'description', label: 'Description', grow: true, value: (r) => r.descText || '-' },
            { key: 'amount', label: 'Debit', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => (r.isIn ? money(r.amount) : '-') },
            { key: 'amount', label: 'Credit', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => (r.isIn ? '-' : money(r.amount)) },
            { key: 'balance', label: 'Balance', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.balance) },
        ],
        summary: [
            { label: 'Opening', value: (rows) => money(rows[0]?.openingBal) },
            { label: 'Closing', value: (rows) => money(rows[0]?.closingBal) },
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total In', value: (rows) => money(rows.filter((r) => r.isIn).reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Total Out', value: (rows) => money(rows.filter((r) => !r.isIn).reduce((s, r) => s + n(r.amount), 0)) },
            {
                label: 'Net',
                value: (rows) =>
                    money(rows.reduce((s, r) => s + (r.isIn ? n(r.amount) : -n(r.amount)), 0)),
            },
        ],
    },

    acMobileBankingReport: {
        title: 'Mobile Banking Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoice || '-' },
            { key: 'source', label: 'Source', value: (r) => r.source || '-' },
            {
                key: 'account',
                label: 'Account',
                grow: true,
                value: (r) => [r.accName, r.accNumber].filter(Boolean).join('\n') || '-',
            },
            { key: 'description', label: 'Description', grow: true, value: (r) => r.descText || '-' },
            { key: 'amount', label: 'Debit', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => (r.isIn ? money(r.amount) : '-') },
            { key: 'amount', label: 'Credit', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => (r.isIn ? '-' : money(r.amount)) },
            { key: 'balance', label: 'Balance', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.balance) },
        ],
        summary: [
            { label: 'Opening', value: (rows) => money(rows[0]?.openingBal) },
            { label: 'Closing', value: (rows) => money(rows[0]?.closingBal) },
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total In', value: (rows) => money(rows.filter((r) => r.isIn).reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Total Out', value: (rows) => money(rows.filter((r) => !r.isIn).reduce((s, r) => s + n(r.amount), 0)) },
            {
                label: 'Net',
                value: (rows) =>
                    money(rows.reduce((s, r) => s + (r.isIn ? n(r.amount) : -n(r.amount)), 0)),
            },
        ],
    },

    acBankReport: {
        title: 'Bank Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoice || '-' },
            { key: 'source', label: 'Source', value: (r) => r.source || '-' },
            {
                key: 'account',
                label: 'Account',
                grow: true,
                value: (r) => [r.accName, r.accNumber, r.accBranch].filter(Boolean).join('\n') || '-',
            },
            { key: 'description', label: 'Description', grow: true, value: (r) => r.descText || '-' },
            { key: 'amount', label: 'Debit', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => (r.isIn ? money(r.amount) : '-') },
            { key: 'amount', label: 'Credit', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => (r.isIn ? '-' : money(r.amount)) },
            { key: 'balance', label: 'Balance', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.balance) },
        ],
        summary: [
            { label: 'Opening', value: (rows) => money(rows[0]?.openingBal) },
            { label: 'Closing', value: (rows) => money(rows[0]?.closingBal) },
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total In', value: (rows) => money(rows.filter((r) => r.isIn).reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Total Out', value: (rows) => money(rows.filter((r) => !r.isIn).reduce((s, r) => s + n(r.amount), 0)) },
            {
                label: 'Net',
                value: (rows) =>
                    money(rows.reduce((s, r) => s + (r.isIn ? n(r.amount) : -n(r.amount)), 0)),
            },
        ],
    },

    acIncomeReport: {
        title: 'Income Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoiceNumber || '-' },
            { key: 'type', label: 'Type', value: (r) => r.incomeType || 'Inside' },
            { key: 'category', label: 'Category', grow: true, value: (r) => r.incomeCategory || '-' },
            {
                key: 'account',
                label: 'Account',
                grow: true,
                value: (r) => {
                    if (r.accountType === 'Cash') return 'Cash';
                    const name = r.accountType === 'Bank' ? r.bankName : r.accountName;
                    return [r.accountType, name, r.accountNumber, r.accountBranch].filter(Boolean).join('\n') || '-';
                },
            },
            { key: 'amount', label: 'Amount', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Cash', value: (rows) => money(rows.filter((r) => r.accountType === 'Cash').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Mobile Banking', value: (rows) => money(rows.filter((r) => r.accountType === 'Mobile Banking').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Bank', value: (rows) => money(rows.filter((r) => r.accountType === 'Bank').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Total Income', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    acExpenseReport: {
        title: 'Expense Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoiceNumber || '-' },
            { key: 'type', label: 'Type', value: (r) => r.expenseType || 'Inside' },
            { key: 'category', label: 'Category', grow: true, value: (r) => r.expenseCategory || '-' },
            {
                key: 'account',
                label: 'Account',
                grow: true,
                value: (r) => {
                    if (r.accountType === 'Cash') return 'Cash';
                    const name = r.accountType === 'Bank' ? r.bankName : r.accountName;
                    return [r.accountType, name, r.accountNumber, r.accountBranch].filter(Boolean).join('\n') || '-';
                },
            },
            { key: 'amount', label: 'Amount', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Cash', value: (rows) => money(rows.filter((r) => r.accountType === 'Cash').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Mobile Banking', value: (rows) => money(rows.filter((r) => r.accountType === 'Mobile Banking').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Bank', value: (rows) => money(rows.filter((r) => r.accountType === 'Bank').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Total Expense', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    acTransferReport: {
        title: 'Transfer Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            {
                key: 'from',
                label: 'From Account',
                grow: true,
                value: (r) => [r.transferFrom, r.fromAccount && r.fromAccount !== r.transferFrom ? r.fromAccount : ''].filter(Boolean).join('\n') || '-',
            },
            {
                key: 'to',
                label: 'To Account',
                grow: true,
                value: (r) => [r.transferTo, r.toAccount && r.toAccount !== r.transferTo ? r.toAccount : ''].filter(Boolean).join('\n') || '-',
            },
            { key: 'amount', label: 'Amount', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'From Cash', value: (rows) => money(rows.filter((r) => r.transferFrom === 'Cash').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'From Mobile Banking', value: (rows) => money(rows.filter((r) => r.transferFrom === 'Mobile Banking').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'From Bank', value: (rows) => money(rows.filter((r) => r.transferFrom === 'Bank').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Total Transferred', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    acRouteExpenseReport: {
        title: 'Route Expense Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoiceNumber || '-' },
            { key: 'type', label: 'Type', value: (r) => r.routeExpenseType || 'Inside' },
            { key: 'statement', label: 'Statement', align: 'center', value: (r) => r.dailyStatementCollection || '-' },
            {
                key: 'delivered',
                label: 'Delivered By',
                grow: true,
                value: (r) => r.deliveredBy || '-',
            },
            { key: 'route', label: 'Route', grow: true, value: (r) => r.routeName || '-' },
            { key: 'category', label: 'Category', grow: true, value: (r) => r.routeExpenseCategory || '-' },
            {
                key: 'account',
                label: 'Account',
                grow: true,
                value: (r) => {
                    if (r.accountType === 'Cash') return 'Cash';
                    const name = r.accountType === 'Bank' ? r.bankName : r.accountName;
                    return [r.accountType, name, r.accountNumber, r.accountBranch].filter(Boolean).join('\n') || '-';
                },
            },
            { key: 'amount', label: 'Amount', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Cash', value: (rows) => money(rows.filter((r) => r.accountType === 'Cash').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Mobile Banking', value: (rows) => money(rows.filter((r) => r.accountType === 'Mobile Banking').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Bank', value: (rows) => money(rows.filter((r) => r.accountType === 'Bank').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Total Route Expense', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    acTopBuyCustomersReport: {
        title: 'Top Buy Customers',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'rank', label: 'Rank', type: 'count', align: 'center', value: (r) => r.rank || '-' },
            { key: 'customer', label: 'Customer', grow: true, value: (r) => r.businessName || '-' },
            { key: 'contact', label: 'Contact', grow: true, value: (r) => r.contactName || '-' },
            { key: 'numbers', label: 'Numbers', nowrap: true, value: (r) => r.contactNumber || '-' },
            { key: 'address', label: 'Address', grow: true, value: (r) => r.address || '-' },
            { key: 'route', label: 'Route', value: (r) => r.route || '-' },
            { key: 'buy', label: 'Total Buy', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.buy) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Buy', value: (rows) => money(rows.reduce((s, r) => s + n(r.buy), 0)) },
        ],
    },

    acTopSellProductReport: {
        title: 'Top Sell Products',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'rank', label: 'Rank', type: 'count', align: 'center', value: (r) => r.rank || '-' },
            { key: 'product', label: 'Product Name', grow: true, value: (r) => r.productName || '-' },
            { key: 'sku', label: 'SKU', nowrap: true, value: (r) => r.sku || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'category', label: 'Category', value: (r) => r.category || '-' },
            { key: 'total', label: 'Total Sales', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.total) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Sales', value: (rows) => money(rows.reduce((s, r) => s + n(r.total), 0)) },
        ],
    },

    acSalesWiseProfitReport: {
        title: 'Sales Wise Profit',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => dateOnly(r.date) },
            { key: 'product', label: 'Product', grow: true, value: (r) => r.product || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            {
                key: 'qty',
                label: 'Qty',
                align: 'center',
                value: (r, i, o = {}) => {
                    const withTotal = o.pcs === false;
                    const showMain = r.mainQty > 0 || r.freeQty === 0;
                    const showLabel = r.freeQty > 0;
                    const lines = [];
                    if (showMain) lines.push(`${showLabel ? 'Main: ' : ''}${fmt(r.mainQty)} Pcs${withTotal ? ` (${fmt(r.mainQty)})` : ''}`);
                    if (r.freeQty > 0) lines.push(`Free: ${fmt(r.freeQty)} Pcs${withTotal ? ` (${fmt(r.freeQty)})` : ''}`);
                    return lines.join('\n');
                },
            },
            { key: 'totalQty', label: 'Total Qty', align: 'center', value: (r) => `${fmt(r.qty)} Pcs` },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.qty) > 0 ? fmt(r.qty) : '-') },
            { key: 'sale', label: 'Sale\nPrice', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.revenue) },
            {
                key: 'profit',
                label: 'Profit',
                align: 'right',
                nowrap: true,
                padLeft: 2,
                padRight: 1,
                value: (r) => `${r.profit >= 0 ? '+' : '-'} ${money(Math.abs(r.profit))}`,
            },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Main Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.mainQty), 0)) },
            {
                label: 'Free Qty',
                show: (rows) => rows.some((r) => n(r.freeQty) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.freeQty), 0)),
            },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.qty), 0)) },
            { label: 'Sale Amount', value: (rows) => money(rows.reduce((s, r) => s + n(r.revenue), 0)) },
            {
                label: 'Total Profit',
                value: (rows) => {
                    const t = rows.reduce((s, r) => s + n(r.profit), 0);
                    return `${t < 0 ? '-' : ''}${money(Math.abs(t))}`;
                },
            },
        ],
    },

    acOverUnderRateReport: {
        title: 'Over Rate & Under Rate',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            {
                key: 'date',
                label: 'Date',
                nowrap: true,
                value: (r, i, o = {}) => {
                    const lines = [];
                    if (o.ord !== false) lines.push(`O. ${dateOnly(r.orderDate)}`);
                    if (o.del !== false && r.deliveryDate) lines.push(`D. ${dateOnly(r.deliveryDate)}`);
                    return lines.length ? lines.join('\n') : '-';
                },
            },
            {
                key: 'product',
                label: 'Product',
                grow: true,
                value: (r) =>
                    [r.product || '-', r.customer && r.customer !== 'N/A' ? r.customer : '']
                        .filter(Boolean)
                        .join('\n'),
            },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            {
                key: 'created',
                label: 'Created',
                grow: true,
                value: (r) => {
                    const name = r.createdBy || r.sr || 'Super Admin';
                    const role = r.createdByRole || (r.createdBy || r.sr ? '' : 'Super Admin');
                    return [name, role && role !== name ? `(${role})` : ''].filter(Boolean).join('\n');
                },
            },
            { key: 'status', label: 'Status', align: 'center', value: (r) => (r.status === 'Delivered' ? 'Del' : 'New Ord') },
            {
                key: 'qty',
                label: 'Qty',
                align: 'center',
                value: (r, i, o = {}) => {
                    const withTotal = o.pcs === false;
                    const showMain = r.mainQty > 0 || r.freeQty === 0;
                    const showLabel = r.freeQty > 0;
                    const lines = [];
                    if (showMain) lines.push(`${showLabel ? 'Main: ' : ''}${fmt(r.mainQty)} Pcs${withTotal ? ` (${fmt(r.mainQty)})` : ''}`);
                    if (r.freeQty > 0) lines.push(`Free: ${fmt(r.freeQty)} Pcs${withTotal ? ` (${fmt(r.freeQty)})` : ''}`);
                    return lines.join('\n');
                },
            },
            { key: 'totalQty', label: 'Total Qty', align: 'center', value: (r) => `${fmt(r.qty)} Pcs` },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.qty) > 0 ? fmt(r.qty) : '-') },
            { key: 'over', label: 'Over\nRate', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.over) },
            { key: 'under', label: 'Under\nRate', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.under) },
            {
                key: 'profit',
                label: 'Profit',
                align: 'right',
                nowrap: true,
                padLeft: 1,
                padRight: 1,
                value: (r) => (r.profit === null ? '-' : `${r.profit < 0 ? '-' : ''}${money(Math.abs(r.profit))}`),
            },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.qty), 0)) },
            { label: 'Total Over Rate', value: (rows) => money(rows.reduce((s, r) => s + n(r.over), 0)) },
            { label: 'Total Under Rate', value: (rows) => money(rows.reduce((s, r) => s + n(r.under), 0)) },
            {
                label: 'Total Profit',
                value: (rows) => {
                    const t = rows.reduce((s, r) => s + n(r.profit), 0);
                    return `${t < 0 ? '-' : ''}${money(Math.abs(t))}`;
                },
            },
        ],
    },

    saleProductReport: {
        title: 'Product Wise Sales Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            {
                key: 'date',
                label: 'Date',
                nowrap: true,
                value: (r, i, o = {}) => {
                    const { orderDate, deliveryDate } = r.order;
                    const lines = [];
                    if (o.ord !== false) lines.push(`O. ${dateOnly(orderDate)}`);
                    if (o.del !== false && deliveryDate) lines.push(`D. ${dateOnly(deliveryDate)}`);
                    return lines.length ? lines.join('\n') : '-';
                },
            },
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'customer', label: 'Customer', grow: true, value: (r) => r.order.customer || '-' },
            { key: 'qty', label: 'Qty', align: 'center', value: (r, i, o = {}) => damageQtyText(r, o.pcs === false) },
            {
                key: 'totalQty',
                label: 'Total Qty',
                align: 'center',
                value: (r) => {
                    const t = qtyText(r.total, r);
                    return t === '-' ? '0 Pcs' : t;
                },
            },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (n(r.totalQty) > 0 ? fmt(r.totalQty) : '-') },
            { key: 'sell', label: 'Sell\n(Pcs)', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.sellPrice) },
            {
                key: 'discount',
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.disc) > 0),
                value: (r) => money(r.disc),
            },
            { key: 'total', label: 'Total', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
            {
                key: 'status',
                label: 'Status',
                align: 'center',
                value: (r) => (r.order.status === 'Delivered' ? 'Del' : 'New Ord'),
            },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Main Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.main[3]), 0)) },
            {
                label: 'Free Qty',
                show: (rows) => rows.some((r) => n(r.free[3]) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.free[3]), 0)),
            },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.totalQty), 0)) },
            {
                label: 'Total Discount',
                show: (rows) => rows.some((r) => n(r.disc) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.disc), 0)),
            },
            { label: 'Total Amount', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    salesTopSheetReport: {
        title: 'Sales Top Sheet',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'qty', label: 'Total Qty', align: 'center', value: (r, i, o = {}) => topQtyText(r.lines, r, o.pcs === false) },
            { key: 'totalPcs', label: 'Total Pcs', type: 'count', align: 'center', value: (r) => (r.totalQty > 0 ? fmt(r.totalQty) : '-') },
            { key: 'sell', label: 'Sell Price', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.sellPrice) },
            { key: 'subtotal', label: 'Subtotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.subtotal) },
            {
                key: 'discount',
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.discount) > 0),
                value: (r) => money(r.discount),
            },
            { key: 'grand', label: 'Grand\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.grandTotal) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.totalQty), 0)) },
            { label: 'Subtotal', value: (rows) => money(rows.reduce((s, r) => s + n(r.subtotal), 0)) },
            {
                label: 'Total Discount',
                show: (rows) => rows.some((r) => n(r.discount) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.discount), 0)),
            },
            { label: 'Grand Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.grandTotal), 0)) },
        ],
    },

    saleCustomerDueReport: {
        title: 'Sales Customer Due Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'customer', label: 'Customer', grow: true, value: (r) => r.customer || '-' },
            { key: 'phone', label: 'Phone', nowrap: true, value: (r) => r.phone || '-' },
            { key: 'address', label: 'Address', grow: true, value: (r) => r.address || '-' },
            { key: 'debit', label: 'Debit', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.debit) },
            { key: 'credit', label: 'Credit', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.credit) },
            { key: 'pay', label: 'Pay', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.pay) },
            { key: 'get', label: 'Get', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.get) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Debit', value: (rows) => money(rows.reduce((s, r) => s + n(r.debit), 0)) },
            { label: 'Total Credit', value: (rows) => money(rows.reduce((s, r) => s + n(r.credit), 0)) },
            { label: 'Pay', value: (rows) => money(rows.reduce((s, r) => s + n(r.pay), 0)) },
            { label: 'Get', value: (rows) => money(rows.reduce((s, r) => s + n(r.get), 0)) },
        ],
    },

    saleCustomerReturnReport: {
        title: 'Sales Return Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => dateOnly(r.date) },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoiceNo || '-' },
            { key: 'customer', label: 'Customer', grow: true, value: (r) => r.customer || '-' },
            { key: 'type', label: 'Return Type', value: (r) => r.typeLabel || '-' },
            {
                key: 'qty',
                label: 'Return Qty',
                align: 'center',
                value: (r, i, o = {}) => returnQtyText(r.lines, o.pcs === false),
            },
            {
                key: 'retPcs',
                label: 'Ret Pcs',
                type: 'count',
                align: 'center',
                value: (r) => {
                    const t = (r.lines || []).reduce((s, l) => s + n(l.t), 0);
                    return t > 0 ? fmt(t) : '-';
                },
            },
            { key: 'amount', label: 'Return\nAmount', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Sales Return', value: (rows) => rows.filter((r) => r.kind === 'sales').length },
            { label: 'Bulk Return', value: (rows) => rows.filter((r) => r.kind === 'bulk').length },
            { label: 'Damage Return', value: (rows) => rows.filter((r) => r.kind === 'damage').length },
            { label: 'Total Return Amount', value: (rows) => money(rows.reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    saleCustomerLedgerReport: {
        title: 'Sales Customer Ledger',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoiceNo || '-' },
            { key: 'type', label: 'Type', value: (r) => r.type || '-' },
            {
                key: 'account',
                label: 'Account',
                grow: true,
                value: (r) =>
                    r.method === 'Sales Adjustment'
                        ? r.account
                        : [r.method, r.account].filter((x) => x && x !== '—').join('\n') || '-',
            },
            { key: 'debit', label: 'Debit', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => zeroDash(r.debit) },
            { key: 'credit', label: 'Credit', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => zeroDash(r.credit) },
            { key: 'pay', label: 'Pay', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => zeroDash(r.pay) },
            { key: 'get', label: 'Get', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => zeroDash(r.get) },
        ],
        summary: [
            { label: 'Customer', value: (rows) => rows[0]?.customer || '-' },
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Debit', value: (rows) => money(rows.reduce((s, r) => s + n(r.debit), 0)) },
            { label: 'Total Credit', value: (rows) => money(rows.reduce((s, r) => s + n(r.credit), 0)) },
            { label: 'Pay', value: (rows) => money(rows.reduce((s, r) => s + n(r.pay), 0)) },
            { label: 'Get', value: (rows) => money(rows.reduce((s, r) => s + n(r.get), 0)) },
        ],
    },

    saleDeliveryWiseReport: {
        title: 'Delivery Wise Chart',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            {
                key: 'date',
                label: 'Date',
                nowrap: true,
                value: (r, i, o = {}) => {
                    const lines = [];
                    if (o.ord !== false) lines.push(`O. ${dateOnly(r.orderDate)}`);
                    if (o.del !== false && !r.isMix && r.deliveryDate) lines.push(`D. ${dateOnly(r.deliveryDate)}`);
                    return lines.length ? lines.join('\n') : '-';
                },
            },
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'qty', label: 'Total Qty', align: 'center', value: (r, i, o = {}) => splitQtyLines(r.lines, r, o.pcs === false) },
            { key: 'totalPcs', label: 'Total\nPcs', type: 'count', align: 'center', value: (r) => (n(r.totalQty) > 0 ? fmt(r.totalQty) : '-') },
            { key: 'sell', label: 'Sell\nPrice', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.sellPrice) },
            { key: 'subtotal', label: 'Subtotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.subtotal) },
            {
                key: 'discount',
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.discount) > 0),
                value: (r) => money(r.discount),
            },
            { key: 'grand', label: 'Grand\nTotal', align: 'right', nowrap: true, padLeft: 3, padRight: 1, value: (r) => money(r.grandTotal) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.totalQty), 0)) },
            { label: 'Subtotal', value: (rows) => money(rows.reduce((s, r) => s + n(r.subtotal), 0)) },
            {
                label: 'Total Discount',
                show: (rows) => rows.some((r) => n(r.discount) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.discount), 0)),
            },
            { label: 'Grand Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.grandTotal), 0)) },
        ],
    },

    saleTodaysOrderReport: {
        title: 'Todays Sale',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => dateOnly(r.orderDate) },
            { key: 'customer', label: 'Customer', grow: true, value: (r) => r.customer || '-' },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.printInvoice || '-' },
            {
                key: 'address',
                label: 'Delivery Address',
                grow: true,
                value: (r) => [r.printAddr || '-', r.route ? `(${r.route})` : ''].filter(Boolean).join('\n'),
            },
            {
                key: 'created',
                label: 'Created',
                grow: true,
                value: (r) =>
                    [r.createdBy || r.sr || '-', r.createdBy && r.createdByRole ? `(${r.createdByRole})` : '']
                        .filter(Boolean)
                        .join('\n'),
            },
            { key: 'delivered', label: 'Delivered', grow: true, value: (r) => r.deliveredBy || '-' },
            {
                key: 'total',
                label: 'Total\nAmount',
                align: 'right',
                nowrap: true,
                padLeft: 2,
                padRight: 1,
                value: (r) => money(Math.abs(r.printTotal)),
            },
            { key: 'status', label: 'Status', align: 'center', value: () => 'New Ord' },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Amount', value: (rows) => money(rows.reduce((s, r) => s + n(r.printTotal), 0)) },
        ],
    },

    saleSrDsrDueReport: {
        title: 'SR & DSR Due Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'customer', label: 'Customer', grow: true, value: (r) => r.customer || '-' },
            { key: 'address', label: 'Address', grow: true, value: (r) => r.address || '-' },
            {
                key: 'collected',
                label: 'Collected',
                grow: true,
                value: (r) => (r.role === 'Admin' ? 'Super Admin' : `${r.collectorName || '-'}\n(${r.role})`),
            },
            {
                key: 'payment',
                label: 'Payment',
                grow: true,
                value: (r) => [r.method, r.account].filter(Boolean).join('\n') || '-',
            },
            { key: 'status', label: 'Status', align: 'center', value: (r) => r.status || '-' },
            { key: 'amount', label: 'Amount', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Get', value: (rows) => money(rows.filter((r) => r.status === 'Get').reduce((s, r) => s + n(r.amount), 0)) },
            { label: 'Pay', value: (rows) => money(rows.filter((r) => r.status === 'Pay').reduce((s, r) => s + n(r.amount), 0)) },
        ],
    },

    saleNetDeliveryReport: {
        title: 'Net Delivery Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => dateOnly(r.deliveryDate) },
            { key: 'product', label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            {
                key: 'delivered',
                label: 'Delivered',
                grow: true,
                value: (r) => [r.deliveredBy || '-', r.route ? `(${r.route})` : ''].filter(Boolean).join('\n'),
            },
            { key: 'ordQty', label: 'Ord Qty', align: 'center', value: (r) => splitQtyLines(r.lines, r) },
            {
                key: 'ordPcs',
                label: 'Ord\nPcs',
                type: 'count',
                align: 'center',
                value: (r) => (n(r.totalQty) > 0 ? fmt(r.totalQty) : '-'),
            },
            { key: 'total', label: 'Total', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.grandTotal) },
            {
                key: 'notRec',
                label: 'Not Rec',
                align: 'center',
                show: (rows) => rows.some((r) => n(r.returnQty) > 0),
                value: (r) => (n(r.returnQty) > 0 ? splitQtyLines(r.retLines, r) : '-'),
            },
            {
                key: 'notRecPcs',
                label: 'Not Rec\nPcs',
                type: 'count',
                align: 'center',
                show: (rows) => rows.some((r) => n(r.returnQty) > 0),
                value: (r) => (n(r.returnQty) > 0 ? fmt(r.returnQty) : '-'),
            },
            {
                key: 'notRecAmt',
                label: 'Not Rec\nAmt',
                align: 'right',
                nowrap: true,
                padLeft: 2,
                padRight: 1,
                show: (rows) => rows.some((r) => n(r.returnAmount) > 0),
                value: (r) => (n(r.returnAmount) > 0 ? money(r.returnAmount) : '-'),
            },
            { key: 'netQty', label: 'Net Qty', align: 'center', value: (r) => splitQtyLines(r.netLines, r) },
            {
                key: 'netPcs',
                label: 'Net\nPcs',
                type: 'count',
                align: 'center',
                value: (r) => (n(r.netQty) > 0 ? fmt(r.netQty) : '-'),
            },
            { key: 'netAmt', label: 'Net\nAmt', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.netAmount) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Order Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.totalQty), 0)) },
            { label: 'Grand Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.grandTotal), 0)) },
            {
                label: 'Return Qty',
                show: (rows) => rows.some((r) => n(r.returnQty) > 0),
                value: (rows) => fmt(rows.reduce((s, r) => s + n(r.returnQty), 0)),
            },
            {
                label: 'Return Amount',
                show: (rows) => rows.some((r) => n(r.returnAmount) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.returnAmount), 0)),
            },
            { label: 'Net Qty', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.netQty), 0)) },
            { label: 'Net Amount', value: (rows) => money(rows.reduce((s, r) => s + n(r.netAmount), 0)) },
        ],
    },

    purInvoiceWiseReport: {
        title: 'All Purchase Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            {
                key: 'date',
                label: 'Date',
                nowrap: true,
                value: (r, i, o = {}) => {
                    const lines = [];
                    if (o.ord !== false) lines.push(`O. ${dateOnly(r.purchaseDate)}`);
                    if (o.rec !== false && r.receiveDate) lines.push(`R. ${dateOnly(r.receiveDate)}`);
                    return lines.length ? lines.join('\n') : '-';
                },
            },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.invoiceNo || '-' },
            { key: 'company', label: 'Company', grow: true, value: (r) => r.company || '-' },
            { key: 'subtotal', label: 'Subtotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.printSubTotal) },
            {
                key: 'discount',
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.printDiscount) > 0),
                value: (r) => money(r.printDiscount),
            },
            {
                key: 'extra',
                label: 'Extra',
                grow: true,
                show: (rows) => rows.some((r) => (r.printExtras || []).length > 0),
                value: (r) => ((r.printExtras || []).length ? r.printExtras.join(',\n') : '-'),
            },
            { key: 'total', label: 'Grand\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.printTotal) },
            {
                key: 'status',
                label: 'Status',
                align: 'center',
                value: (r) => (['Received', 'Yes'].includes(r.receiveStatus) ? 'Rec' : 'New Ord'),
            },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Subtotal', value: (rows) => money(rows.reduce((s, r) => s + n(r.printSubTotal), 0)) },
            {
                label: 'Total Discount',
                show: (rows) => rows.some((r) => n(r.printDiscount) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.printDiscount), 0)),
            },
            { label: 'Grand Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.printTotal), 0)) },
        ],
    },

    saleCustomerWiseInvoiceReport: {
        title: 'Customer Wise Invoice Summary',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { key: 'date', label: 'Date', nowrap: true, value: (r) => r.printDate || '-' },
            { key: 'customer', label: 'Customer', grow: true, value: (r) => r.customer || '-' },
            {
                key: 'route',
                label: 'Route',
                grow: true,
                show: (rows) => rows.some((r) => r.printRoute),
                value: (r) => r.printRoute || '-',
            },
            { key: 'subtotal', label: 'Subtotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.subTotal) },
            {
                key: 'discount',
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.discount) > 0),
                value: (r) => money(r.discount),
            },
            {
                key: 'adjustment',
                label: 'Adjust\nment',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => Math.abs(n(r.adjustment)) >= 0.005),
                value: (r) =>
                    Math.abs(n(r.adjustment)) < 0.005 ? '-' : `${r.adjustment > 0 ? '+' : '-'} ${money(Math.abs(r.adjustment))}`,
            },
            {
                key: 'return',
                label: 'Return',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.returnAmt) > 0),
                value: (r) => (n(r.returnAmt) > 0 ? `- ${money(r.returnAmt)}` : '-'),
            },
            {
                key: 'damage',
                label: 'Damage',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.damageAmt) > 0),
                value: (r) => (n(r.damageAmt) > 0 ? `- ${money(r.damageAmt)}` : '-'),
            },
            { key: 'total', label: 'Grand\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.grand) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Invoices', value: (rows) => rows.reduce((s, r) => s + n(r.invoiceCount), 0) },
            { label: 'Subtotal', value: (rows) => money(rows.reduce((s, r) => s + n(r.subTotal), 0)) },
            {
                label: 'Discount',
                show: (rows) => rows.some((r) => n(r.discount) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.discount), 0)),
            },
            {
                label: 'Return',
                show: (rows) => rows.some((r) => n(r.returnAmt) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.returnAmt), 0)),
            },
            {
                label: 'Damage',
                show: (rows) => rows.some((r) => n(r.damageAmt) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.damageAmt), 0)),
            },
            { label: 'Grand Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.grand), 0)) },
        ],
    },

    wholesalesReport: {
        title: 'Wholesales Report',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            {
                key: 'date',
                label: 'Date',
                nowrap: true,
                value: (r, i, o = {}) => {
                    const lines = [];
                    if (o.ord !== false) lines.push(`O. ${dateOnly(r.orderDate)}`);
                    if (o.del !== false && r.deliveryDate) lines.push(`D. ${dateOnly(r.deliveryDate)}`);
                    return lines.length ? lines.join('\n') : '-';
                },
            },
            { key: 'invoice', label: 'Invoice', nowrap: true, value: (r) => r.printInvoice || '-' },
            { key: 'customer', label: 'Customer', grow: true, value: (r) => r.customer || '-' },
            {
                key: 'created',
                label: 'Created',
                grow: true,
                value: (r) =>
                    [r.createdBy || r.sr || '-', r.createdBy && r.createdByRole ? `(${r.createdByRole})` : '']
                        .filter(Boolean)
                        .join('\n'),
            },
            {
                key: 'delivered',
                label: 'Delivered',
                grow: true,
                value: (r) =>
                    r.directSales === true
                        ? 'Direct Sales'
                        : [r.deliveredBy || '-', r.route ? `(${r.route})` : ''].filter(Boolean).join('\n'),
            },
            { key: 'subtotal', label: 'Subtotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.printSubTotal) },
            {
                key: 'discount',
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.printDiscount) > 0),
                value: (r) => money(r.printDiscount),
            },
            {
                key: 'extra',
                label: 'Extra',
                grow: true,
                show: (rows) => rows.some((r) => (r.printExtras || []).length > 0),
                value: (r) => ((r.printExtras || []).length ? r.printExtras.join(',\n') : '-'),
            },
            { key: 'total', label: 'Grand\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.printGrand) },
            {
                key: 'status',
                label: 'Status',
                align: 'center',
                value: (r) => (r.status === 'Delivered' ? 'Del' : 'New Ord'),
            },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Subtotal', value: (rows) => money(rows.reduce((s, r) => s + n(r.printSubTotal), 0)) },
            {
                label: 'Total Discount',
                show: (rows) => rows.some((r) => n(r.printDiscount) > 0),
                value: (rows) => money(rows.reduce((s, r) => s + n(r.printDiscount), 0)),
            },
            { label: 'Grand Total', value: (rows) => money(rows.reduce((s, r) => s + n(r.printGrand), 0)) },
        ],
    },

    acIncomeStatementReport: {
        title: 'Income Statement',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { label: 'Particulars', grow: true, value: (r) => r.label },
            { label: 'Details', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => r.inner || '' },
            { label: 'Amount', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => r.outer || '' },
        ],
        summary: [
            { label: 'Sales Order', value: (rows) => rows.find((r) => r.key === 'net')?.orders ?? 0 },
            { label: 'Total Sell', value: (rows) => rows.find((r) => r.key === 'sell')?.outer || '0' },
            { label: 'Total Cost', value: (rows) => rows.find((r) => r.key === 'cost')?.outer || '0' },
            {
                label: 'Net',
                value: (rows) => rows.find((r) => r.key === 'net')?.outer || '0',
            },
        ],
    },

    acDailyStatementReport: {
        title: 'Daily Statement',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            {
                label: 'Collected By',
                grow: true,
                value: (r) => [r.who, r.route && r.route !== 'N/A' ? `(${r.route})` : ''].filter(Boolean).join('\n'),
            },
            { label: 'Net\nSales', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => zeroDash(r.sales) },
            {
                label: 'Invoice\nGet/Pay',
                align: 'right',
                nowrap: true,
                padLeft: 1,
                padRight: 1,
                value: (r) => (n(r.invoiceDue) === 0 ? '-' : `${r.invoiceDue < 0 ? 'P ' : 'G '}${money(Math.abs(r.invoiceDue))}`),
            },
            {
                label: 'Collection\n(Inv G / Inv P)',
                align: 'right',
                nowrap: true,
                padLeft: 1,
                padRight: 1,
                value: (r) => `${zeroDash(r.invoiceColl)} / ${zeroDash(r.invoicePayColl)}`,
            },
            {
                label: 'Sales\nGet / Pay',
                align: 'right',
                nowrap: true,
                padLeft: 1,
                padRight: 1,
                value: (r) => `${zeroDash(r.salesGetColl)} / ${zeroDash(r.salesPayColl)}`,
            },
            { label: 'Net\nColl.', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => zeroDash(r.collTotal) },
            {
                label: 'Return\nInv / Bulk / Dmg',
                align: 'right',
                nowrap: true,
                padLeft: 1,
                padRight: 1,
                value: (r) => `${zeroDash(r.invoiceReturn)} / ${zeroDash(r.bulkReturn)} / ${zeroDash(r.damageReturn)}`,
            },
            { label: 'Total\nReturn', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => zeroDash(r.totalReturn) },
            { label: 'Route\nExp.', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => zeroDash(r.routeExpense) },
            {
                label: 'Final\nColl.',
                align: 'right',
                nowrap: true,
                padLeft: 1,
                padRight: 1,
                value: (r) => `${n(r.netCollection) < 0 ? '-' : ''}${money(Math.abs(r.netCollection))}`,
            },
        ],
        summary: [
            { label: 'Date', value: (rows) => rows[0]?.dateLabel || '-' },
            { label: 'Row', value: (rows) => rows.filter((r) => !r.isTotal).length },
            { label: 'Net Sales', value: (rows) => money(rows.find((r) => r.isTotal)?.sales || 0) },
            { label: 'Net Collection', value: (rows) => money(rows.find((r) => r.isTotal)?.collTotal || 0) },
            { label: 'Total Return', value: (rows) => money(rows.find((r) => r.isTotal)?.totalReturn || 0) },
            { label: 'Route Expense', value: (rows) => money(rows.find((r) => r.isTotal)?.routeExpense || 0) },
            {
                label: 'Final Collection',
                value: (rows) => {
                    const v = n(rows.find((r) => r.isTotal)?.netCollection);
                    return `${v < 0 ? '-' : ''}${money(Math.abs(v))}`;
                },
            },
        ],
    },

    purchaseInvoice: {
        title: '',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { label: 'SL', type: 'sl', align: 'center', value: (r, i) => i + 1 },
            { label: 'Product', grow: true, value: (r) => r.product },
            { label: 'Company', grow: true, value: (r) => r.company },
            { label: 'Qty', align: 'center', value: (r) => r.qty },
            { label: 'Total\nPcs', type: 'count', align: 'center', value: (r) => fmt(r.totalPcs) },
            { label: 'Cost\nPrice', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => r.cost },
            {
                label: 'Discount',
                align: 'right',
                nowrap: true,
                padLeft: 2,
                padRight: 1,
                show: (rows) => rows.some((r) => n(r.discAmt) > 0),
                value: (r) => r.discount,
            },
            { label: 'Item\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => r.total },
        ],
        summary: [],
        top: ({ info }) => {
            const line = (label, value) => `<div>${label}: ${esc(value)}</div>`;
            return `
            <div style="border-top:1px solid #bbb;padding-top:2mm;margin-bottom:3mm;font-size:16px;font-weight:400;line-height:1.4;color:#000">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8mm">
                    <div style="flex:1;min-width:0;overflow-wrap:anywhere">
                        <div style="font-size:14px;font-weight:700;margin-bottom:1.5mm">BILL FROM</div>
                        <div style="font-size:19px;font-weight:700">${esc(info.company)}</div>
                        ${info.phone ? `<div>${esc(info.phone)}</div>` : ''}
                        ${info.biz ? line('BIZ', info.biz) : ''}
                    </div>
                    <div style="flex:1;min-width:0;text-align:right;overflow-wrap:anywhere">
                        ${line('Purchase', info.purchaseDate)}
                        ${line('Received', info.receiveDate)}
                        ${line('Bill', info.invoiceNo)}
                        ${line('Shipping', info.shipping)}
                    </div>
                </div>
            </div>`;
        },
        bottom: ({ totals }) => `
            <div style="width:85mm;margin:3mm 0 0 auto;font-size:16px;font-weight:600;color:#000;break-inside:avoid;page-break-inside:avoid">
                ${totals
                .map(
                    ([label, value]) =>
                        `<div style="display:flex;justify-content:space-between;gap:4mm;padding:1mm 0${['Total Bill:', 'Total Get:', 'Due Amount:', 'Get Amount:'].includes(label) ? ';border-top:1px solid #555' : ''}"><span>${esc(label)}</span><b style="white-space:nowrap">${esc(value)}</b></div>`
                )
                .join('')}
            </div>`,
    },

    salesInvoice: {
        title: '',
        orientation: 'portrait',
        repeatTableHead: false,
        columns: [
            { label: 'SL', type: 'sl', align: 'center', value: (r, i) => i + 1 },
            { label: 'Product', grow: true, value: (r) => r.product },
            { label: 'Company', grow: true, value: (r) => r.company },
            { label: 'Qty', align: 'center', value: (r) => r.qty },
            { label: 'Total\nPcs', type: 'count', align: 'center', value: (r) => fmt(r.totalPcs) },
            { label: 'Price', align: 'right', nowrap: true, smallUnit: true, padLeft: 2, padRight: 1, value: (r) => r.price },
            {
                label: 'Discount',
                align: 'right',
                nowrap: true,
                padLeft: 2,
                padRight: 1,
                show: (rows) => rows.some((r) => n(r.discAmt) > 0),
                value: (r) => r.discount,
            },
            { label: 'Item\nTotal', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => r.total },
        ],
        summary: [],
        top: ({ info }) => {
            const line = (label, value) => `<div>${label}: ${esc(value)}</div>`;
            return `
            <div style="border-top:1px solid #bbb;padding-top:2mm;margin-bottom:3mm;font-size:16px;font-weight:400;line-height:1.4;color:#000">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8mm">
                    <div style="flex:1;min-width:0;overflow-wrap:anywhere">
                        <div style="font-size:14px;font-weight:700;margin-bottom:1.5mm">BILL TO</div>
                        <div style="font-size:19px;font-weight:700">${esc(info.customer)}</div>
                        ${info.phone ? `<div>${esc(info.phone)}</div>` : ''}
                        ${info.address ? `<div>${esc(info.address)}</div>` : ''}
                    </div>
                    <div style="flex:1;min-width:0;text-align:right;overflow-wrap:anywhere">
                        ${line('Order', info.orderDate)}
                        ${info.invoiceNo ? line('Bill', info.invoiceNo) : ''}
                        ${info.orderBy ? line('Order By', info.orderBy) : ''}
                        ${info.route ? line('Route', info.route) : ''}
                    </div>
                </div>
            </div>`;
        },
        bottom: ({ totals }) => `
            <div style="width:85mm;margin:3mm 0 0 auto;font-size:16px;font-weight:600;color:#000;break-inside:avoid;page-break-inside:avoid">
                ${totals
                .map(
                    ([label, value]) =>
                        `<div style="display:flex;justify-content:space-between;gap:4mm;padding:1mm 0${['Total Bill:', 'Total Pay:', 'Due Amount:', 'Pay Amount:'].includes(label) ? ';border-top:1px solid #555' : ''}"><span>${esc(label)}</span><b style="white-space:nowrap">${esc(value)}</b></div>`
                )
                .join('')}
            </div>`,
    },

    // porer page gula ekhane add hobe...
};

/* ================= Client profile ================= */
const getProfile = async () => {
    try {
        const token = localStorage.getItem('clientToken');
        const res = await fetch(`${API}/client/me`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return {};
        const d = (await res.json()) || {};
        // header সবসময় dealer এর (staff print করলেও)
        return {
            ...d,
            businessName: d.businessName || (d.isStaff ? d.dealerName : d.name) || '',
            address: (d.isStaff ? d.dealerAddress : d.address) || '',
            phone: (d.isStaff ? d.dealerPhone : d.phone) || '',
            email: (d.isStaff ? d.dealerEmail : d.email) || '',
        };
    } catch {
        return {};
    }
};

/* ================= Print date (server time, Dhaka) ================= */
const getPrintDate = async () => {
    try {
        const token = localStorage.getItem('clientToken');
        const res = await fetch(`${API}/server-time`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
        });
        if (!res.ok) return '';
        const { now } = await res.json();
        if (!now) return '';
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Dhaka',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        }).formatToParts(new Date(now));
        const get = (type) => parts.find((p) => p.type === type)?.value;
        return `${get('day')} ${get('month')} ${get('year')}`;
    } catch {
        return '';
    }
};

/* ================= Print design ================= */
const buildHtml = (config, rows, profile, printDate, columns, opts = {}) => {
    const cols = config.columns
        .filter((c) => !columns || !c.key || columns.includes(c.key))
        .filter((c) => !c.show || c.show(rows))
        .map((c) => {
            const t = COL_TYPES[inferType(c)];
            return t ? { ...t, ...c } : c;
        });
    const cls = (c) => `${c.align || 'left'}${c.nowrap ? ' nowrap' : ''}`;
    const cell = (c, text) => {
        const value = c.align === 'center' ? keepQty(String(text ?? '')) : text;
        let html = esc(value).replace(/\n/g, '<br>');
        if (c.smallUnit) html = html.replace(/\(([^()]*)\)/g, '<span style="font-size:10px">($1)</span>');
        if (c.nowrap) return html;
        const max = c.max || (c.align === 'center' ? '34mm' : '31mm');
        const left = (c.align || 'left') === 'left' ? ';margin:0' : '';
        const fs = c.fontSize ? `;font-size:${c.fontSize}` : '';
        return `<div class="cap" style="max-width:${max}${left}${fs}">${html}</div>`;
    };
    const words = String(profile.businessName || profile.dealerName || '').trim().split(/\s+/).filter(Boolean);
    const firstLine = Math.ceil(words.length / 2);
    const nameHtml = [words.slice(0, firstLine).join(' '), words.slice(firstLine).join(' ')]
        .filter(Boolean)
        .map(esc)
        .join('<br>');
    const addressHtml = profile.address ? `<div class="addr">${esc(profile.address)}</div>` : '';
    const summaryHtml = (config.summary || [])
        .filter((s) => !s.show || s.show(rows))
        .map((s) => `<span class="sum-item">${esc(s.label)}: <b>${esc(s.value(rows))}</b></span>`)
        .join('');

    const sty = (c) => {
        const css = [];
        if (c.min) css.push(`--mw:${c.min}`);
        if (c.padLeft) css.push(`--pl:${c.padLeft}`);
        if (c.padRight) css.push(`--pr:${c.padRight}`);
        return css.length ? ` style="${css.join(';')}"` : '';
    };
    const head = cols
        .map((c) => `<th class="${cls(c)}"${sty(c)}>${esc(c.label).replace(/\n/g, '<br>')}</th>`)
        .join('');
    const body = rows
        .map(
            (r, i) =>
                `${r.printSection ? `<tr><td colspan="${cols.length}" style="height:7mm;padding:0;border-left:none;border-right:none"></td></tr><tr style="break-after:avoid;page-break-after:avoid"><td colspan="${cols.length}" class="left" style="font-weight:800">${esc(r.printSection)}</td></tr>` : ''}<tr>${cols.map((c) => `<td class="${cls(c)}"${sty(c)}>${cell(c, c.value(r, i, opts))}</td>`).join('')}</tr>`
        )
        .join('');

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { size: A4 ${config.orientation || 'portrait'}; margin: 0 0 6mm 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000;
    font-family: Arial, "Noto Sans Bengali", "Nirmala UI", sans-serif; }

  .layout { width: 100%; table-layout: fixed; border-collapse: collapse; }
  .layout > thead { display: table-header-group; break-inside: avoid; page-break-inside: avoid; }
  .layout > tfoot { display: table-footer-group; break-inside: avoid; page-break-inside: avoid; }
  .layout > thead > tr > td { height: 7mm; padding: 0; }
  .layout > tfoot > tr > td { height: 14mm; padding: 0; }
  .layout > tbody > tr > td { padding: 0 10mm; vertical-align: top; }

  .header { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 52mm) minmax(0, 1fr);
    align-items: center; gap: 3mm;
    padding-bottom: 2mm; margin-bottom: 2.5mm; border-bottom: 1px solid #000; }
  .brand { display: flex; align-items: center; gap: 2.5mm; min-width: 0; }
  .brand img { height: 12mm; max-width: 28mm; object-fit: contain; }
  .brand span { font-size: 16px; font-weight: 700; color: #000; min-width: 0; overflow-wrap: anywhere; text-align: center; line-height: 1.1; }
  .title { text-align: center; font-size: 13px; font-weight: 700; line-height: 1.25; color: #000; overflow-wrap: anywhere; }
  .contact { text-align: right; font-size: 10.5px; line-height: 1.35; max-width: 75mm; color: #000; font-weight: 600; }
  .contact b { display: block; font-size: 11.5px; }
  .left-box { min-width: 0; }
  .summary { display: flex; flex-wrap: wrap; gap: 1mm 4mm; margin-bottom: 2.5mm; font-size: 14px; font-weight: 600; color: #000; }
  .sum-item b { font-weight: 800; }
  .addr { margin-top: 3.5mm; font-size: 14px; line-height: 1.3; font-weight: 600; color: #000; overflow-wrap: anywhere; }
  .mail { margin-top: 1mm; font-size: 15px; font-weight: 700; overflow-wrap: anywhere; }

  .data { width: 100%; border-collapse: collapse; font-size: 10px; line-height: 1.25; }
  .data thead { display: ${config.repeatTableHead ? 'table-header-group' : 'table-row-group'}; }
  .data th, .data td { border: 1px solid #444; padding: 2px 3px; color: #000; font-weight: 600; }
  .data th { background: #fff; font-weight: 700; text-align: center; }
  .data tr, .data th, .data td, .data .cap { break-inside: avoid; page-break-inside: avoid; }
  .left { text-align: left; } .center { text-align: center; } .right { text-align: right; }
  .nowrap { white-space: nowrap; }
  .data .nowrap { width: 1%; }

  .footer { position: fixed; left: 0; right: 0; bottom: 5mm;
    text-align: center; font-size: 9px; color: #000; font-weight: 600; }
  .header { border-bottom: none; padding-bottom: 0; margin-bottom: 3mm; }
  .brand img { height: 17mm; max-width: 34mm; }
  .brand span { font-size: 23px; }
  .title { font-size: 18px; }
  .contact { font-size: 15px; max-width: 75mm; margin-left: auto; padding-top: 2mm; }
  .contact b { font-size: 15px; margin-top: 1mm; }
  .header { align-items: start; }
  .title { align-self: center; }
  .data { font-size: 15px; line-height: 1.35; }
  .data th, .data td { padding: 6px 4px; vertical-align: middle; line-height: 1.2; }
  .footer { font-size: 12.5px; }
  .footer-date { position: absolute; right: 10mm; top: 0; }
  .data .cap { margin: 0 auto; overflow-wrap: break-word; }
  .data th, .data td {
    min-width: calc(var(--mw, 0mm) * var(--mk, 1));
    padding-left: calc(var(--cp, 4px) + var(--pl, 0) * var(--pk, 1ch));
    padding-right: calc(var(--cp, 4px) + var(--pr, 0) * var(--pk, 1ch));
  }
  .data.fit1 { --pk: 0.5ch; --mk: 0.8; }
  .data.fit2 { --pk: 0ch; --cp: 2px; --mk: 0.6; }
  .data.fit3 { --pk: 0ch; --cp: 2px; --mk: 0; }
  .data.fit3 .nowrap:not(.right) { white-space: normal; width: auto; }
</style>
</head>
<body>
  <table class="layout">
    <thead><tr><td></td></tr></thead>
    <tfoot><tr><td></td></tr></tfoot>
    <tbody><tr><td>
      <div class="header">
        <div class="left-box">
          <div class="brand">
            ${profile.logo ? `<img src="${esc(profile.logo)}" alt="">` : ''}
            <span>${nameHtml}</span>
          </div>
          ${addressHtml}
        </div>
        <div class="title">${esc(config.title || '')}</div>
        <div class="contact">
          ${profile.phone ? `<b>${esc(profile.phone)}</b>` : ''}
          ${profile.email ? `<div class="mail">${esc(profile.email)}</div>` : ''}
        </div>
      </div>
      ${summaryHtml ? `<div class="summary">${summaryHtml}</div>` : ''}
      ${config.top ? config.top(opts) : ''}
      <table class="data">
        <thead><tr>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
      ${config.bottom ? config.bottom(opts) : ''}
    </td></tr></tbody>
  </table>
  <div class="footer">${esc(FOOTER_TEXT)}${printDate ? `<span class="footer-date">${esc(printDate)}</span>` : ''}</div>
</body>
</html>`;
};

// Table printable width er bhitore na dhukle dhape dhape chhoto kore (margin fix thake)
const fitTable = (doc) => {
    let tables = Array.from(doc.querySelectorAll('.data')).map((table) => {
        const box = table.parentElement;
        const cs = doc.defaultView.getComputedStyle(box);
        const avail = box.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return { table, avail };
    });
    // shob table ekshathe check hoy, tai onk invoice eo druto
    for (const level of ['', 'fit1', 'fit2', 'fit3']) {
        tables.forEach(({ table }) => {
            table.className = `data ${level}`.trim();
        });
        tables = tables.filter(({ table, avail }) => table.getBoundingClientRect().width > avail + 0.5);
        if (!tables.length) break;
    }
};

const printHtml = async (html, wait) => {
    document.getElementById('app-print-frame')?.remove();

    const frame = document.createElement('iframe');
    frame.id = 'app-print-frame';
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;';
    document.body.appendChild(frame);

    const win = frame.contentWindow;
    const doc = win.document;
    doc.open();
    doc.write(html);
    doc.close();

    // logo, font ar sob data ready hoar por print hobe
    await Promise.all(Array.from(doc.images).map((img) => img.decode().catch(() => { })));
    await doc.fonts?.ready;
    fitTable(doc);
    // boro data hole layout er jonno ektu beshi somoy
    const rowCount = doc.querySelectorAll('.data tbody tr').length;
    await new Promise((resolve) => setTimeout(resolve, wait ?? Math.min(500 + rowCount * 3, 3000)));

    // print er por frame remove kora hocche na, karon mobile e data kete jete pare
    // porer print er shomoy purono frame remove hoye jabe
    win.focus();
    win.print();
};

/* ================= Ekshathe onk invoice print ================= */
export const printInvoices = async (page, list) => {
    const config = PRINT_PAGES[page];
    if (!config || !list.length) return;
    const [profile, printDate] = await Promise.all([getProfile(), getPrintDate()]);
    const parser = new DOMParser();
    const [first, ...rest] = list.map((d) =>
        parser.parseFromString(buildHtml(config, d.rows, profile, printDate, undefined, d.options), 'text/html')
    );
    rest.forEach((doc) => {
        const layout = doc.querySelector('.layout');
        layout.style.breakBefore = 'page';
        layout.style.pageBreakBefore = 'always';
        first.body.appendChild(first.importNode(layout, true));
    });
    await printHtml(`<!DOCTYPE html>${first.documentElement.outerHTML}`, 500);
};

/* ================= Button ================= */
const PrintButton = ({ page, rows = [], disabled = false, className = '', columns, options }) => {
    const [busy, setBusy] = useState(false);

    const handlePrint = async () => {
        const config = PRINT_PAGES[page];
        if (!config) {
            console.error(`PrintButton: "${page}" name e PRINT_PAGES e kono config nai`);
            return;
        }
        if (!rows.length || busy) return;
        setBusy(true);
        try {
            const [profile, printDate] = await Promise.all([getProfile(), getPrintDate()]);
            await printHtml(buildHtml(config, rows, profile, printDate, columns, options));
        } catch (error) {
            console.error('Print error:', error);
        } finally {
            setBusy(false);
        }
    };

    return (
        <button
            type="button"
            onClick={handlePrint}
            disabled={disabled || busy || !rows.length}
            title="Print"
            aria-label="Print"
            className={`h-10 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-brand-600 rounded-lg hover:bg-brand-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        >
            {busy ? <FaSpinner size={12} className="animate-spin" /> : <FaPrint size={12} />}
            <span className="hidden sm:inline">Print</span>
        </button>
    );
};

/* ================= WhatsApp share (same print design -> PDF) ================= */
const makePdfFile = async (config, html, printDate) => {
    const [{ domToCanvas }, { jsPDF }] = await Promise.all([
        import('modern-screenshot'),
        import('jspdf'),
    ]);

    const landscape = config.orientation === 'landscape';
    const pageW = landscape ? 297 : 210;
    const pageH = landscape ? 210 : 297;
    const px = 96 / 25.4;
    const width = Math.round(pageW * px);

    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${Math.round(pageH * px)}px;border:0;`;
    document.body.appendChild(frame);

    try {
        const doc = frame.contentDocument;
        doc.open();
        doc.write(html);
        doc.close();
        await Promise.all(Array.from(doc.images).map((img) => img.decode().catch(() => { })));
        await doc.fonts?.ready;
        fitTable(doc);
        frame.style.height = `${doc.documentElement.scrollHeight}px`;
        doc.querySelector('.footer').style.display = 'none';

        const table = doc.querySelector('.data');
        const headRect = table.querySelector('thead').getBoundingClientRect();
        const bottoms = Array.from(table.querySelectorAll('tr')).map((tr) => tr.getBoundingClientRect().bottom + 1);
        const end = table.getBoundingClientRect().bottom + 1;
        const top = 7 * px;
        const full = (pageH - 27) * px;
        const headH = config.repeatTableHead ? headRect.height + 1 : 0;

        const slices = [];
        let start = top;
        while (start < end - 1) {
            const limit = start + full - (slices.length ? headH : 0);
            let cut = end;
            if (end > limit) {
                const fits = bottoms.filter((b) => b > start + 2 && b <= limit);
                cut = fits.length ? fits[fits.length - 1] : limit;
            }
            slices.push([start, cut]);
            start = cut;
        }

        const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: landscape ? 'l' : 'p', compress: true });
        const draw = async (from, to, atMm) => {
            const height = Math.ceil(to - from);
            const canvas = await domToCanvas(doc.body, {
                scale: 3,
                width,
                height,
                backgroundColor: '#fff',
                style: { transform: `translateY(-${from}px)`, transformOrigin: 'top left' },
            });
            pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, atMm, pageW, height / px);
        };

        for (let i = 0; i < slices.length; i++) {
            if (i > 0) pdf.addPage();
            let at = 7;
            if (i > 0 && headH) {
                await draw(headRect.top, headRect.top + headH, at);
                at += headH / px;
            }
            await draw(slices[i][0], slices[i][1], at);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(9.4);
            pdf.text(FOOTER_TEXT, pageW / 2, pageH - 11.5, { align: 'center' });
            if (printDate) pdf.text(printDate, pageW - 10, pageH - 11.5, { align: 'right' });
        }

        const name = `${(config.title || 'Report').replace(/[\\/:*?"<>|]+/g, '-')}.pdf`;
        return new File([pdf.output('blob')], name, { type: 'application/pdf' });
    } finally {
        frame.remove();
    }
};

export const WhatsAppButton = ({ page, rows = [], disabled = false, className = '', columns, options }) => {
    const [busy, setBusy] = useState(false);
    const [ready, setReady] = useState(false);
    const cache = useRef(null);

    const handleShare = async () => {
        const config = PRINT_PAGES[page];
        if (!config || !rows.length || busy) return;
        setBusy(true);
        try {
            const [profile, printDate] = await Promise.all([getProfile(), getPrintDate()]);
            const html = buildHtml(config, rows, profile, printDate, columns, options);
            if (cache.current?.html !== html) {
                cache.current = { html, file: await makePdfFile(config, html, printDate) };
            }
            const { file } = cache.current;

            if (navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file], title: config.title });
            } else {
                const url = URL.createObjectURL(file);
                const a = document.createElement('a');
                a.href = url;
                a.download = file.name;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                alert('Ei browser theke direct PDF share hocche na. PDF ta Downloads folder e ache, sekhan theke WhatsApp, Messenger ba Mail e attach kore pathan.');
            }
            setReady(false);
        } catch (error) {
            if (error.name === 'NotAllowedError') {
                setReady(true); // PDF ready, browser arekta click chay
            } else if (error.name !== 'AbortError') {
                console.error('Share error:', error);
                alert('PDF share kora jay nai: ' + error.message);
            }
        } finally {
            setBusy(false);
        }
    };

    return (
        <button
            type="button"
            onClick={handleShare}
            disabled={disabled || busy || !rows.length}
            title={ready ? 'PDF ready, abar click korun' : 'Share'}
            aria-label="Share"
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 bg-brand-50 rounded-lg hover:bg-brand-100 hover:text-brand-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${ready ? 'ring-2 ring-brand-200' : ''} ${className}`}
        >
            {busy ? <FaSpinner size={13} className="animate-spin" /> : <FaShareAlt size={13} />}
            {ready && <span>Send</span>}
        </button>
    );
};

export default PrintButton;