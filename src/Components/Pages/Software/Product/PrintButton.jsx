// PrintButton.jsx
// Software er sob print page er code ei ek file e.
// Notun page e print lagle: PRINT_PAGES e notun ekta entry, tarpor page e
// <PrintButton page="entryName" rows={...} />
import React, { useState } from 'react';
import { FaPrint, FaSpinner } from 'react-icons/fa';

const API = 'http://localhost:5000';
const FOOTER_TEXT = 'Developed By Squirrel Peace (01612002913)';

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

/* ================= Kon page e ki print hobe ================= */
const PRINT_PAGES = {
    purchaseProductReport: {
        title: 'Product Wise Purchase Report',
        orientation: 'portrait', // 'landscape' o deya jabe
        repeatTableHead: false, // true dile 2nd page eo column er name asbe
        columns: [
            { label: 'Date', nowrap: true, value: (r) => dateOnly(r.purchase.purchaseDate) },
            { label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { label: 'Company', grow: true, value: (r) => r.purchase.company || '-' },
            { label: 'Qty', align: 'center', value: (r) => qtyText(r.main, r) },
            {
                label: 'Free Qty',
                align: 'center',
                show: (rows) => rows.some((r) => r.free[3] > 0),
                value: (r) => (r.free[3] > 0 ? fmt(r.free[3]) : '-'),
            },
            { label: 'Pcs Qty', align: 'center', value: (r) => (r.main[3] > 0 ? fmt(r.main[3]) : '-') },
            { label: 'Price', align: 'right', nowrap: true, value: (r) => money(r.buy) },
            {
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.disc) > 0),
                value: (r) => money(r.disc),
            },
            { label: 'Total', align: 'right', nowrap: true, pad: 3, value: (r) => money(r.amount) },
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
        return (await res.json()) || {};
    } catch {
        return {};
    }
};

/* ================= Print design ================= */
const buildHtml = (config, rows, profile) => {
    const cols = config.columns.filter((c) => !c.show || c.show(rows));
    const cls = (c) => `${c.align || 'left'}${c.nowrap ? ' nowrap' : ''}${c.grow ? ' grow' : ' fit'}`;
    const cell = (c, text) =>
        c.grow || c.nowrap ? esc(text) : `<div class="cap" style="max-width:${c.max || '28mm'}">${esc(text)}</div>`;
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

    const maxLen = (c) =>
        Math.max(String(c.label).length, ...rows.map((r, i) => String(c.value(r, i) ?? '').length));
    const sty = (c) => (c.pad ? ` style="min-width:${maxLen(c) + c.pad}ch"` : '');
    const head = cols.map((c) => `<th class="${cls(c)}"${sty(c)}>${esc(c.label)}</th>`).join('');
    const body = rows
        .map(
            (r, i) =>
                `<tr>${cols.map((c) => `<td class="${cls(c)}"${sty(c)}>${cell(c, c.value(r, i))}</td>`).join('')}</tr>`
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

  .layout { width: 100%; border-collapse: collapse; }
  .layout > thead { display: table-header-group; }
  .layout > tfoot { display: table-footer-group; }
  .layout > thead > tr > td { height: 7mm; padding: 0; }
  .layout > tfoot > tr > td { height: 14mm; padding: 0; }
  .layout > tbody > tr > td { padding: 0 11mm; vertical-align: top; }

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
  .data th, .data td { border: 1px solid #000; padding: 2px 3px; color: #000; font-weight: 600; }
  .data th { background: #fff; font-weight: 700; text-align: center; }
  .data tr { break-inside: avoid; page-break-inside: avoid; }
  .left { text-align: left; } .center { text-align: center; } .right { text-align: right; }
  .nowrap { white-space: nowrap; }

  .footer { position: fixed; left: 0; right: 0; bottom: 5mm;
    text-align: center; font-size: 9px; color: #000; font-weight: 600; }
  .header { border-bottom: none; padding-bottom: 0; margin-bottom: 3mm; }
  .brand img { height: 17mm; max-width: 34mm; }
  .brand span { font-size: 23px; }
  .title { font-size: 18px; }
  .contact { font-size: 15px; max-width: 75mm; margin-left: auto; }
  .contact b { font-size: 15px; }
  .header { align-items: start; }
  .title { align-self: center; }
  .data { font-size: 15px; line-height: 1.35; }
  .data th, .data td { padding: 6px 4px; vertical-align: middle; line-height: 1.2; }
  .footer { font-size: 12.5px; }
  .data .fit { width: 1%; }
  .data .cap { width: max-content; margin: 0 auto; }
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
      <table class="data">
        <thead><tr>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </td></tr></tbody>
  </table>
  <div class="footer">${esc(FOOTER_TEXT)}</div>
</body>
</html>`;
};

const printHtml = async (html) => {
    document.getElementById('app-print-frame')?.remove();

    const frame = document.createElement('iframe');
    frame.id = 'app-print-frame';
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(frame);

    const win = frame.contentWindow;
    const doc = win.document;
    doc.open();
    doc.write(html);
    doc.close();

    // logo load hoar age jeno print na hoy
    await Promise.all(Array.from(doc.images).map((img) => img.decode().catch(() => { })));

    win.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 300));
    win.focus();
    win.print();
};

/* ================= Button ================= */
const PrintButton = ({ page, rows = [], disabled = false, className = '' }) => {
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
            const profile = await getProfile();
            await printHtml(buildHtml(config, rows, profile));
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

export default PrintButton;