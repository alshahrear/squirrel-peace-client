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
const vsLinesText = (lines, r, remaining = false) => {
    const nonZero = lines.filter((l) => l.tuple[3] > 0);
    if (remaining && !nonZero.length) return 'No';
    const shown = nonZero.length ? nonZero : lines.slice(0, 1);
    const hideLabel = shown.length === 1 && shown[0].label === 'Main';
    return shown
        .map((l) => {
            const q = qtyText(l.tuple, r);
            const text = `${q === '-' ? '0 Pcs' : q} (${fmt(l.tuple[3])})`;
            return hideLabel ? text : `${l.label}: ${text}`;
        })
        .join('\n');
};
const vsReceived = (r) => ['Received', 'Yes'].includes(r.purchase.receiveStatus);

// "22 Bundle" ar "1 Pcs (111)" majhkhane venge jabe na
const keepQty = (text) => text.replace(/(\d) /g, '$1\u00a0').replace(/ \(/g, '\u00a0(');

/* ================= Kon page e ki print hobe ================= */
const PRINT_PAGES = {
    purchaseProductReport: {
        title: 'Product Wise Purchase Report',
        orientation: 'portrait', // 'landscape' o deya jabe
        repeatTableHead: false, // true dile 2nd page eo column er name asbe
        columns: [
            {
                label: 'Date',
                nowrap: true,
                value: (r) => {
                    const { purchaseDate, receiveDate } = r.purchase;
                    const lines = [`O. ${dateOnly(purchaseDate)}`];
                    if (receiveDate) lines.push(`R. ${dateOnly(receiveDate)}`);
                    return lines.join('\n');
                },
            },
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
            { label: 'Price', align: 'right', nowrap: true, padLeft: 1, padRight: 1, value: (r) => money(r.buy) },
            {
                label: 'Discount',
                align: 'right',
                nowrap: true,
                show: (rows) => rows.some((r) => n(r.disc) > 0),
                value: (r) => money(r.disc),
            },
            { label: 'Total', align: 'right', nowrap: true, padLeft: 2, padRight: 1, value: (r) => money(r.amount) },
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
                label: 'Date',
                nowrap: true,
                value: (r) => {
                    const { purchaseDate, receiveDate } = r.purchase;
                    const lines = [`O. ${dateOnly(purchaseDate)}`];
                    if (receiveDate) lines.push(`R. ${dateOnly(receiveDate)}`);
                    return lines.join('\n');
                },
            },
            { label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { label: 'Company', grow: true, value: (r) => r.purchase.company || '-' },
            { label: 'Ordered', align: 'center', value: (r) => vsLinesText(r.ordered, r) },
            {
                label: 'Received',
                align: 'center',
                value: (r) => (vsReceived(r) ? vsLinesText(r.receivedLines, r) : 'Not Rec'),
            },
            {
                label: 'Remaining',
                align: 'center',
                value: (r) => (vsReceived(r) ? vsLinesText(r.remaining, r, true) : 'Not Rec'),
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
            { label: 'Product', grow: true, value: (r) => r.productName || '-' },
            { label: 'Company', grow: true, value: (r) => r.company || '-' },
            { label: 'Ordered', align: 'center', value: (r) => vsLinesText(r.ordered, r) },
            { label: 'Received', align: 'center', value: (r) => vsLinesText(r.receivedLines, r) },
            { label: 'Remaining', align: 'center', value: (r) => vsLinesText(r.remaining, r, true) },
        ],
        summary: [
            { label: 'Row', value: (rows) => rows.length },
            { label: 'Total Ordered', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.ordTotal), 0)) },
            { label: 'Total Received', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.recTotal), 0)) },
            { label: 'Total Remaining', value: (rows) => fmt(rows.reduce((s, r) => s + n(r.remTotal), 0)) },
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
const buildHtml = (config, rows, profile, printDate) => {
    const cols = config.columns.filter((c) => !c.show || c.show(rows));
    const cls = (c) => `${c.align || 'left'}${c.nowrap ? ' nowrap' : ''}`;
    const cell = (c, text) => {
        const value = c.align === 'center' ? keepQty(String(text ?? '')) : text;
        const html = esc(value).replace(/\n/g, '<br>');
        if (c.nowrap) return html;
        const max = c.max || (c.align === 'center' ? '34mm' : '31mm');
        const left = (c.align || 'left') === 'left' ? ';margin:0' : '';
        return `<div class="cap" style="max-width:${max}${left}">${html}</div>`;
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
        if (c.padLeft) css.push(`padding-left:calc(4px + ${c.padLeft}ch)`);
        if (c.padRight) css.push(`padding-right:calc(4px + ${c.padRight}ch)`);
        return css.length ? ` style="${css.join(';')}"` : '';
    };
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
  .data th, .data td { border: 1px solid #000; padding: 2px 3px; color: #000; font-weight: 600; }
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
  .data .cap { margin: 0 auto; overflow-wrap: break-word; }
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
          ${printDate ? `<div>Date: ${esc(printDate)}</div>` : ''}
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
    // boro data hole layout er jonno ektu beshi somoy
    const rowCount = doc.querySelectorAll('.data tbody tr').length;
    await new Promise((resolve) => setTimeout(resolve, Math.min(500 + rowCount * 3, 3000)));

    // print er por frame remove kora hocche na, karon mobile e data kete jete pare
    // porer print er shomoy purono frame remove hoye jabe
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
            const [profile, printDate] = await Promise.all([getProfile(), getPrintDate()]);
            await printHtml(buildHtml(config, rows, profile, printDate));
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
const makePdfFile = async (config, html) => {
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
        }

        const name = `${(config.title || 'Report').replace(/[\\/:*?"<>|]+/g, '-')}.pdf`;
        return new File([pdf.output('blob')], name, { type: 'application/pdf' });
    } finally {
        frame.remove();
    }
};

export const WhatsAppButton = ({ page, rows = [], disabled = false, className = '' }) => {
    const [busy, setBusy] = useState(false);
    const [ready, setReady] = useState(false);
    const cache = useRef(null);

    const handleShare = async () => {
        const config = PRINT_PAGES[page];
        if (!config || !rows.length || busy) return;
        setBusy(true);
        try {
            const [profile, printDate] = await Promise.all([getProfile(), getPrintDate()]);
            const html = buildHtml(config, rows, profile, printDate);
            if (cache.current?.html !== html) {
                cache.current = { html, file: await makePdfFile(config, html) };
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