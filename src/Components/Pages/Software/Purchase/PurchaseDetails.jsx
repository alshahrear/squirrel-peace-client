import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { FileText, PackageX, Phone, MapPin, Calendar, Building2, Hash, ArrowLeft } from 'lucide-react';
import { PrintPage, Toggle, TableBox, headCls, SectionHeading, LoadingState, NotFoundState, CardList, ItemCard, Qty, ReturnItemCards } from './PurchasePrintUi';
import PrintButton from '../Reports/Print/PrintButton';
import { fetchCompanyBalance, calcCompanyBalance } from '../Contact/Company/CompanyAccountAc';

// 0 হলে সেই অংশ দেখাবে না: "2 Bundle", "2 Bundle 5 Pcs"
const qtyText = (u, s, p, unit, subUnit, parentMode) => {
    const parts = [];
    if (Number(u) > 0) parts.push(`${u} ${unit || 'Unit'}`);
    if (parentMode && Number(s) > 0) parts.push(`${s} ${subUnit || 'Sub'}`);
    if (Number(p) > 0) parts.push(`${p} Pcs`);
    return parts.length ? parts.join(' ') : '0 Pcs';
};

const QtyLine = ({ label, cls, u, s, p, total, item }) => (
    <div className={`font-semibold ${cls}`}>
        {label && <span className="font-bold mr-1">{label}:</span>}
        {qtyText(u, s, p, item.unit, item.subUnit, item.parentMode)}
        <b className="ml-1 px-1.5 py-0.5 rounded-md text-[11px] font-extrabold bg-brand-50 text-brand-700">({total})</b>
    </div>
);

const PurchaseDetails = () => {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [rawInvoice, setSelectedInvoice] = useState(null);
    const [showOrder, setShowOrder] = useState(false);
    // Order r Receive er moddhe parthokko thakle tobei toggle dekhabe
    const hasOrderSnapshot = (() => {
        const snap = rawInvoice?.orderSnapshot;
        if (!snap) return false;
        const n = (v) => Number(v) || 0;
        const mainSig = (list) =>
            (list || [])
                .map((i) =>
                    [i.productName, n(i.totalPcs), n(i.freeTotalQty ?? i.freeQty), n(i.buyPrice), n(i.sellPrice), n(i.discount), i.discountType || 'amount'].join('|')
                )
                .join(';');
        const freeSig = (list) =>
            (list || []).map((i) => [i.productName, n(i.totalQty), n(i.sellPricePcs)].join('|')).join(';');
        const totalSig = (o) =>
            [n(o.subTotal ?? o.grandTotal), n(o.overallDiscount), o.overallDiscountType || 'amount', n(o.adjustment?.amount), o.adjustment?.type || '+', n(o.payableAmount)].join('|');
        return (
            mainSig(snap.items) !== mainSig(rawInvoice.items) ||
            freeSig(snap.freeItems) !== freeSig(rawInvoice.freeItems) ||
            totalSig(snap) !== totalSig(rawInvoice)
        );
    })();
    // Order View ON hole order dewar somoyer data dekhabe (database e kichu change hoy na)
    const [notFound, setNotFound] = useState(false);
    const [showRemainingToggle, setShowRemaining] = useState(!location.state?.fromReport); // report থেকে এলে default OFF, নাহলে ON
    const orderView = showOrder && hasOrderSnapshot;
    const selectedInvoice = orderView
        ? {
            ...rawInvoice,
            ...rawInvoice.orderSnapshot,
            subTotal: rawInvoice.orderSnapshot.subTotal ?? rawInvoice.orderSnapshot.grandTotal,
            returnItems: [],
            damageItems: [],
            returnHistory: [],
            returnAdjustmentAmount: 0,
            damageAdjustmentAmount: 0,
            paidAmount: 0,
            paymentNote: '',
        }
        : rawInvoice;

    // কোনো Return হয়েছে কিনা
    const hasReturn = (selectedInvoice?.returnHistory || []).some(
        (r) =>
            (Number(r.totalReturnPcs) || 0) > 0 ||
            (Number(r.totalReturnFreeQty) || 0) > 0 ||
            (Number(r.totalReturnFreeItemsQty) || 0) > 0
    );
    // Return না থাকলে Remaining feature কাজ করবে না
    const showRemaining = showRemainingToggle && hasReturn;

    // Discount purchase er somoy jeta silo setai thakbe (return e discount change hoy na)
    const displayItems = selectedInvoice?.items || [];
    const ovInv = selectedInvoice;
    const invSubTotal = Number(ovInv?.subTotal ?? ovInv?.grandTotal) || 0;

    // Return বাদ দিয়ে Remaining Quantity / Free Quantity / Subtotal হিসাব
    // total pcs কে Parent Unit / Sub Unit / Pcs এ ভাঙার helper
    const splitQty = (total, perUnit, perSub, parentMode) => {
        if (perUnit > 0) {
            const u = Math.floor(total / perUnit);
            let rest = total - u * perUnit;
            let s = 0;
            if (parentMode && perSub > 0) {
                s = Math.floor(rest / perSub);
                rest = rest - s * perSub;
            }
            return [u, s, Math.round(rest * 100) / 100];
        }
        return [0, 0, total];
    };

    const getRemainingInfo = (item) => {
        let retQty = 0;
        let retFree = 0;
        (selectedInvoice?.returnHistory || []).forEach((ret) => {
            const found = (ret.items || []).find((it) => it.productId === item.productId);
            if (found) {
                retQty += Number(found.returnTotalQty) || 0;
                retFree += Number(found.returnFreeTotalQty ?? found.returnFreeQty) || 0;
            }
        });

        const totalPcs = Number(item.totalPcs) || 0;
        const freeTotal = Number(item.freeTotalQty ?? item.freeQty) || 0;
        const remQty = Math.max(totalPcs - retQty, 0);
        const remFree = Math.max(freeTotal - retFree, 0);

        const parentMode = item.parentMode === true;
        const perSub = Number(item.pcsPerSub) || 0;

        const unitQty = Number(item.unitQty) || 0;
        const subQty = Number(item.subQty) || 0;
        const pcsQty = Number(item.pcsQty) || 0;
        const perUnit = Number(item.pcsPerUnit) > 0
            ? Number(item.pcsPerUnit)
            : (unitQty > 0 ? (totalPcs - pcsQty - subQty * perSub) / unitQty : 0);

        const freeUnitQty = Number(item.freeUnitQty) || 0;
        const freeSubQty = Number(item.freeSubQty) || 0;
        const freePcsQty = Number(item.freePcsQty) || 0;

        const [remUnit, remSub, remPcs] = retQty > 0
            ? splitQty(remQty, perUnit, perSub, parentMode)
            : [unitQty, subQty, pcsQty];
        const [remFreeUnit, remFreeSub, remFreePcs] = retFree > 0
            ? splitQty(remFree, perUnit, perSub, parentMode)
            : [freeUnitQty, freeSubQty, freePcsQty];

        const buyP = Number(item.buyPrice) || 0;
        const fullDiscRow = Number(
            item.discountAmount ??
            (item.discountType === 'percent'
                ? (buyP * totalPcs * Number(item.discount)) / 100
                : Number(item.discount))
        ) || 0;
        const remSubtotal = Math.max(buyP * remQty - fullDiscRow, 0);

        return { remQty, remFree, remUnit, remSub, remPcs, remFreeUnit, remFreeSub, remFreePcs, remSubtotal };
    };

    // (পুরনো ফাংশন - এটা ডিলিট করে দিতে পারেন)
    const getRemainingInfoOld = (item) => {
        let retQty = 0;
        let retFree = 0;
        (selectedInvoice?.returnHistory || []).forEach((ret) => {
            const found = (ret.items || []).find((it) => it.productId === item.productId);
            if (found) {
                retQty += Number(found.returnTotalQty) || 0;
                retFree += Number(found.returnFreeTotalQty ?? found.returnFreeQty) || 0;
            }
        });

        const totalPcs = Number(item.totalPcs) || 0;
        const freeTotal = Number(item.freeTotalQty ?? item.freeQty) || 0;
        const remQty = Math.max(totalPcs - retQty, 0);
        const remFree = Math.max(freeTotal - retFree, 0);

        const unitQty = Number(item.unitQty) || 0;
        const pcsQty = Number(item.pcsQty) || 0;
        const perUnit = unitQty > 0 ? (totalPcs - pcsQty) / unitQty : 0;

        const freeUnitQty = Number(item.freeUnitQty) || 0;
        const freePcsQty = Number(item.freePcsQty) || 0;
        const freePerUnit = freeUnitQty > 0 ? (freeTotal - freePcsQty) / freeUnitQty : 0;

        const split = (total, per) => {
            if (per > 0) {
                const u = Math.floor(total / per);
                return [u, Math.round((total - u * per) * 100) / 100];
            }
            return [0, total];
        };

        const hasMainReturn = retQty > 0;
        const hasFreeReturn = retFree > 0;

        const [remUnit, remPcs] = hasMainReturn
            ? split(remQty, perUnit)
            : [unitQty, pcsQty];
        const [remFreeUnit, remFreePcs] = hasFreeReturn
            ? split(remFree, freePerUnit)
            : [freeUnitQty, freePcsQty];


        const subtotal = Number(item.subtotal) || 0;
        const remSubtotal = totalPcs > 0 ? (subtotal * remQty) / totalPcs : subtotal;

        return { remQty, remFree, remUnit, remPcs, remFreeUnit, remFreePcs, remSubtotal };
    };

    // Others Free Product: Return বাদ দিয়ে Remaining হিসাব
    const getFreeItemRemaining = (item) => {
        let retTotal = 0;
        (selectedInvoice?.returnHistory || []).forEach((ret) => {
            const found = (ret.freeItems || []).find((it) => it.productId === item.productId);
            if (found) retTotal += Number(found.returnTotalQty) || 0;
        });

        const total = Number(item.totalQty) || 0;
        const unitQty = Number(item.unitQty) || 0;
        const subQty = Number(item.subQty) || 0;
        const pcsQty = Number(item.pcsQty) || 0;
        const parentMode = item.parentMode === true;
        const perSub = Number(item.pcsPerSub) || 0;
        const perUnit = Number(item.pcsPerUnit) > 0
            ? Number(item.pcsPerUnit)
            : (unitQty > 0 ? (total - pcsQty - subQty * perSub) / unitQty : 0);

        const remTotal = Math.max(total - retTotal, 0);
        if (retTotal <= 0) {
            return { remTotal, remUnit: unitQty, remSub: subQty, remPcs: pcsQty };
        }
        const [remUnit, remSub, remPcs] = splitQty(remTotal, perUnit, perSub, parentMode);
        return { remTotal, remUnit, remSub, remPcs };
    };

    // Main + Free + Others Free = Total Quantity
    const getCombinedQty = (item) => {
        const rem = getRemainingInfo(item);
        let others = 0;
        (selectedInvoice?.freeItems || [])
            .filter((f) => f.productId === item.productId)
            .forEach((f) => {
                others += showRemaining ? getFreeItemRemaining(f).remTotal : Number(f.totalQty) || 0;
            });
        const main = showRemaining ? rem.remQty : Number(item.totalPcs) || 0;
        const free = showRemaining ? rem.remFree : Number(item.freeTotalQty ?? item.freeQty) || 0;
        const total = main + free + others;
        const parentMode = item.parentMode === true;
        const perSub = Number(item.pcsPerSub) || 0;
        const uQ = Number(item.unitQty) || 0;
        const sQ = Number(item.subQty) || 0;
        const pQ = Number(item.pcsQty) || 0;
        const perUnit = Number(item.pcsPerUnit) > 0
            ? Number(item.pcsPerUnit)
            : (uQ > 0 ? ((Number(item.totalPcs) || 0) - pQ - sQ * perSub) / uQ : 0);
        const [u, s, p] = splitQty(total, perUnit, perSub, parentMode);
        return { u, s, p, total };
    };

    // (পুরনো ফাংশন - এটা ডিলিট করে দিতে পারেন)
    const getFreeItemRemainingOld = (item) => {
        let retTotal = 0;
        (selectedInvoice?.returnHistory || []).forEach((ret) => {
            const found = (ret.freeItems || []).find((it) => it.productId === item.productId);
            if (found) retTotal += Number(found.returnTotalQty) || 0;
        });

        const total = Number(item.totalQty) || 0;
        const unitQty = Number(item.unitQty) || 0;
        const pcsQty = Number(item.pcsQty) || 0;
        const perUnit =
            Number(item.pcsPerUnit) > 0
                ? Number(item.pcsPerUnit)
                : unitQty > 0
                    ? (total - pcsQty) / unitQty
                    : 0;

        const remTotal = Math.max(total - retTotal, 0);
        if (retTotal <= 0) {
            return { remTotal, remUnit: unitQty, remPcs: pcsQty };
        }
        if (perUnit > 0) {
            const u = Math.floor(remTotal / perUnit);
            return { remTotal, remUnit: u, remPcs: Math.round((remTotal - u * perUnit) * 100) / 100 };
        }
        return { remTotal, remUnit: 0, remPcs: remTotal };
    };

    useEffect(() => {
        setLoading(true);
        setNotFound(false);
        fetch(`http://localhost:5000/purchase/${id}`)
            .then((res) => res.json())
            .then((data) => {
                if (data && data._id) {
                    setSelectedInvoice(data);
                } else {
                    setNotFound(true);
                }
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error fetching purchase data:', err);
                setNotFound(true);
                setLoading(false);
            });
    }, [id]);

    // Company list থেকে Business Number আনা
    const [businessNumber, setBusinessNumber] = useState('');
    const [showPrev, setShowPrev] = useState(false);
    const [companyNet, setCompanyNet] = useState(null); // Company Account er current balance: + hole Pay, - hole Get
    const [toastMsg, setToastMsg] = useState('');
    useEffect(() => {
        setShowPrev(false);
        setCompanyNet(null);
    }, [id]);
    useEffect(() => {
        if (!toastMsg) return;
        const t = setTimeout(() => setToastMsg(''), 2500);
        return () => clearTimeout(t);
    }, [toastMsg]);
    const togglePrev = async () => {
        if (showPrev) {
            setShowPrev(false);
            return;
        }
        if (!rawInvoice?.company) return;
        const b = await fetchCompanyBalance(rawInvoice.company, null, rawInvoice.phone || '');
        if (!b.net) {
            setToastMsg('This company has no Pay or Get balance.');
            return;
        }
        setCompanyNet(b.net);
        setShowPrev(true);
    };
    useEffect(() => {
        setBusinessNumber('');
        if (!rawInvoice?.company) return;
        let cancelled = false;
        const norm = (v) => String(v || '').trim().toLowerCase();
        fetch('http://localhost:5000/company')
            .then((res) => res.json())
            .then((list) => {
                if (cancelled) return;
                const found = (Array.isArray(list) ? list : []).find(
                    (c) =>
                        norm(c.businessName) === norm(rawInvoice.company) &&
                        (!rawInvoice.phone || norm(c.contactNumber) === norm(rawInvoice.phone))
                );
                setBusinessNumber(String(found?.businessNumber || '').trim());
            })
            .catch((error) => console.error('Error fetching company:', error));
        return () => {
            cancelled = true;
        };
    }, [rawInvoice]);

    // Return বাদ দিয়ে Grand Total / Discount / Payable / Due হিসাব
    // Bulk Return page theke View click korle Return section e scroll korbe
    useEffect(() => {
        const scrollTarget =
            location.state?.scrollTo ||
            (location.state?.scrollToReturn ||
                new URLSearchParams(location.search).get('scrollToReturn') === '1'
                ? 'return-products-section'
                : null);
        if (loading || !scrollTarget) return;
        const t = setTimeout(() => {
            document
                .getElementById(scrollTarget)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 200);
        return () => clearTimeout(t);
    }, [loading, selectedInvoice, location.state, location.search]);
    const getTotals = () => {
        const inv = selectedInvoice;
        const paid = Number(inv.paidAmount || 0);

        if (!showRemaining) {
            const payable = Number(ovInv.payableAmount) || 0;
            return { payable, due: payable - paid };
        }

        let grand = 0;
        let pwd = 0;
        displayItems.forEach((item) => {
            const info = getRemainingInfo(item);
            const total = Number(item.totalPcs) || 0;
            const buy = Number(item.buyPrice) || 0;
            const gross = buy * total;
            const fullDisc = Number(
                item.discountAmount ??
                (item.discountType === 'percent'
                    ? (gross * Number(item.discount)) / 100
                    : Number(item.discount))
            ) || 0;
            grand += buy * info.remQty;
            pwd += fullDisc;
        });

        const afterProduct = grand - pwd;
        const overallAmt =
            ovInv.overallDiscountType === 'percent'
                ? (afterProduct * (Number(ovInv.overallDiscount) || 0)) / 100
                : Number(ovInv.overallDiscountValue ?? ovInv.overallDiscount) || 0;
        const adjAmt = Number(inv.adjustment?.amount) || 0;
        let payable = afterProduct - overallAmt;
        payable = inv.adjustment?.type === '-' ? payable - adjAmt : payable + adjAmt;
        payable -= Number(inv.returnAdjustmentAmount) || 0;
        payable -= Number(inv.damageAdjustmentAmount) || 0;
        if (Number(inv.previousBalanceAmount) > 0) {
            if (inv.previousBalanceType === 'Due') payable += Number(inv.previousBalanceAmount);
            else if (inv.previousBalanceType === 'Get') payable -= Number(inv.previousBalanceAmount);
        }
        return {
            grand,
            pwd,
            pwdPct: grand > 0 ? (pwd / grand) * 100 : 0,
            afterProduct,
            overallAmt,
            payable,
            due: payable - paid,
        };
    };

    // Payable negative hole company amader pay kore, tai Paid label "Company Paid" hobe
    // Negative payable: balance = payable + paid (positive hole company er theke aro pabo = Get, 0 hole sob mita)
    const getBalanceInfo = () => {
        const t = getTotals();
        const paid = Number(selectedInvoice?.paidAmount || 0);
        const isNegative = t.payable < 0;
        if (isNegative) {
            const net = t.payable + paid; // e.g. -50 + 30 = -20
            return {
                isNegative: true,
                paidLabel: 'Company Paid Amount:',
                balanceLabel: net < 0 ? 'Get Amount:' : 'Due Amount:',
                balance: Math.abs(net),
                balanceClass: net < 0 ? 'text-sky-600' : 'text-rose-600',
            };
        }
        if (t.due < 0) {
            return {
                isNegative: false,
                paidLabel: 'Paid Amount:',
                balanceLabel: 'Get Amount:',
                balance: Math.abs(t.due),
                balanceClass: 'text-sky-600',
            };
        }
        return {
            isNegative: false,
            paidLabel: 'Paid Amount:',
            balanceLabel: 'Due Amount:',
            balance: t.due,
            balanceClass: 'text-rose-600',
        };
    };

    if (loading) {
        return (
            <PrintPage>
                <LoadingState text="Loading invoice..." />
            </PrintPage>
        );
    }

    if (notFound || !selectedInvoice) {
        return (
            <PrintPage>
                <NotFoundState
                    title="Invoice Not Found"
                    text="This purchase record couldn't be found. It may have been deleted."
                    backLabel="Back to Purchases"
                    onBack={() => navigate('/purchase')}
                />
            </PrintPage>
        );
    }

    const totals = getTotals();
    const bal = getBalanceInfo();
    const th = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';
    // free / return / damage item এর নিজের phone আগে; না থাকলে (পুরনো data) invoice এর company হলে invoice এর phone
    const itemPhone = (it) =>
        it.companyContact || (!it.company || it.company === selectedInvoice.company ? selectedInvoice.phone || '' : '');
    const itemCompText = (it) => {
        const n = it.company || selectedInvoice.company;
        const ph = itemPhone(it);
        return ph ? `${n} (${ph})` : n;
    };
    const itemComp = (it) => {
        const n = it.company || selectedInvoice.company;
        const ph = itemPhone(it);
        return ph ? <>{n}<div className="text-[11px] text-slate-400">{ph}</div></> : n;
    };
    const td = 'py-2 px-2 whitespace-nowrap print:whitespace-normal';

    // ---------- Print data ----------
    const num = (v) => Number(v) || 0;
    const amt = (v) => num(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
    const tk = (v) => amt(v);

    const mainPrintRows = displayItems.map((item) => {
        const r = getRemainingInfo(item);
        const main = showRemaining ? r.remQty : num(item.totalPcs);
        const free = showRemaining ? r.remFree : num(item.freeTotalQty ?? item.freeQty);
        const lines = [];
        if (main > 0 || free <= 0) {
            const text = qtyText(
                showRemaining ? r.remUnit : item.unitQty,
                showRemaining ? r.remSub : item.subQty,
                showRemaining ? r.remPcs : item.pcsQty,
                item.unit, item.subUnit, item.parentMode
            );
            lines.push(free > 0 ? `Main: ${text}` : text);
        }
        if (free > 0) {
            lines.push(`Free: ${qtyText(
                showRemaining ? r.remFreeUnit : item.freeUnitQty,
                showRemaining ? r.remFreeSub : item.freeSubQty,
                showRemaining ? r.remFreePcs : item.freePcsQty,
                item.unit, item.subUnit, item.parentMode
            )}`);
        }
        const gross = num(item.buyPrice) * num(item.totalPcs);
        const disc = num(item.discountAmount ?? (item.discountType === 'percent' ? (gross * num(item.discount)) / 100 : item.discount));
        const rowGross = num(item.buyPrice) * main;
        const discPct = item.discountType === 'percent' && !showRemaining
            ? num(item.discount)
            : rowGross > 0 ? (disc / rowGross) * 100 : 0;
        return {
            product: item.productName,
            company: selectedInvoice.company,
            qty: lines.join('\n'),
            totalPcs: getCombinedQty(item).total,
            cost: `${amt(rowGross)}\n(${amt(item.buyPrice)})`,
            discount: disc > 0 ? `${amt(disc)}\n(${amt(discPct)}%)` : '-',
            discAmt: disc,
            total: amt(showRemaining ? r.remSubtotal : item.itemTotal ?? item.subtotal),
        };
    });

    const freePrintRows = (selectedInvoice.freeItems || []).map((item) => {
        const r = getFreeItemRemaining(item);
        const total = showRemaining ? r.remTotal : num(item.totalQty);
        return {
            product: `${item.productName}\n(Others Free)`,
            company: item.company || selectedInvoice.company,
            qty: qtyText(
                showRemaining ? r.remUnit : item.unitQty,
                showRemaining ? r.remSub : item.subQty,
                showRemaining ? r.remPcs : item.pcsQty,
                item.unit, item.subUnit, item.parentMode
            ),
            totalPcs: total,
            cost: '-',
            discount: '-',
            total: '-',
        };
    });

    const subShown = showRemaining ? totals.grand : invSubTotal;
    const pwdShown = showRemaining ? totals.pwd : num(ovInv.productWiseDiscount);
    const pwdPctShown = (showRemaining ? totals.pwdPct : ovInv.productWiseDiscountPercent) ??
        (subShown > 0 ? (pwdShown / subShown) * 100 : 0);
    const afterPwd = subShown - pwdShown;
    const overallShown = showRemaining
        ? num(totals.overallAmt)
        : num(ovInv.overallDiscountValue ??
            (ovInv.overallDiscountType === 'percent' ? (afterPwd * num(ovInv.overallDiscount)) / 100 : ovInv.overallDiscount));
    const adj = selectedInvoice.adjustment;

    const addPrev = showPrev && companyNet !== null;
    const isReceived = ['Received', 'Yes'].includes(selectedInvoice.receiveStatus);
    // Invoice e age theke jog kora Previous Pay (+) / Get (-)
    const prevSigned = num(rawInvoice.previousBalanceAmount) *
        (rawInvoice.previousBalanceType === 'Due' ? 1 : rawInvoice.previousBalanceType === 'Get' ? -1 : 0);
    // Company Account e shudhu ei invoice er hisab (payment, return, refund soho)
    const ownNet = calcCompanyBalance({ purchases: [rawInvoice] }, rawInvoice.company).net;
    const curBalance = Math.round((ownNet + (isReceived ? prevSigned : 0)) * 100) / 100;
    // Ei invoice bade baki Previous Pay / Get (receive na hole invoice er previous double hobe na)
    const prevBal = companyNet === null
        ? 0
        : Math.round((companyNet - curBalance - (isReceived ? 0 : prevSigned)) * 100) / 100;

    // invoice e age theke jog kora previous + toggle er previous, ekshathe
    const storedPrev = num(selectedInvoice.previousBalanceAmount) *
        (selectedInvoice.previousBalanceType === 'Due' ? 1 : selectedInvoice.previousBalanceType === 'Get' ? -1 : 0);
    const prevShown = Math.round((storedPrev + (addPrev ? prevBal : 0)) * 100) / 100;
    const paidAmt = num(selectedInvoice.paidAmount);
    const totalBill = Math.round((totals.payable + (addPrev ? prevBal : 0)) * 100) / 100;
    const netBal = Math.round((totalBill - (totals.payable < 0 ? -paidAmt : paidAmt)) * 100) / 100;

    const otherLines = [
        num(pwdShown) > 0 && ['Product Wise Discount:', `(${amt(pwdPctShown)}%) - ${tk(pwdShown)}`],
        num(ovInv.overallDiscount) > 0 && ['Overall Discount:', `- ${tk(overallShown)}`],
        num(adj?.amount) > 0 && [`${adj.text || 'Adjustment'}:`, `${adj.type === '-' ? '-' : '+'} ${tk(adj.amount)}`],
        num(selectedInvoice.damageAdjustmentAmount) > 0 && ['Damage Products Adjustment:', `- ${tk(selectedInvoice.damageAdjustmentAmount)}`],
        num(selectedInvoice.returnAdjustmentAmount) > 0 && ['Return Products Adjustment:', `- ${tk(selectedInvoice.returnAdjustmentAmount)}`],
    ].filter(Boolean);

    const printTotals = [
        ['Subtotal:', tk(subShown)],
        ...otherLines,
        prevShown === 0 && otherLines.length === 0 && ['Others:', '- 0'],
        prevShown !== 0 && [
            prevShown > 0 ? 'Previous Pay:' : 'Previous Get:',
            `${prevShown > 0 ? '+' : '-'} ${tk(Math.abs(prevShown))}`,
        ],
        [totalBill < 0 ? 'Total Get:' : 'Total Bill:', tk(Math.abs(totalBill))],
        paidAmt > 0 && [bal.paidLabel, tk(paidAmt)],
        paidAmt > 0 && [netBal < 0 ? 'Get Amount:' : 'Due Amount:', tk(Math.abs(netBal))],
    ].filter(Boolean);

    const printInfo = {
        company: selectedInvoice.company,
        phone: selectedInvoice.phone,
        biz: businessNumber,
        purchaseDate: selectedInvoice.purchaseDate || 'N/A',
        receiveDate: selectedInvoice.receiveDate || 'Not Received',
        invoiceNo: selectedInvoice.invoiceNo,
        shipping: selectedInvoice.shippingAddress || 'N/A',
    };

    return (
        <PrintPage>
            <div className="mb-3 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 print:hidden">
                <button
                    type="button"
                    onClick={() => navigate('/purchase')}
                    className="shrink-0 inline-flex items-center gap-1 sm:gap-2 h-10 px-2.5 sm:px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span>Back<span className="hidden sm:inline"> to Purchases</span></span>
                </button>
                <div className="min-w-0 flex items-center gap-1.5 sm:gap-3">
                    <button
                        type="button"
                        role="switch"
                        aria-checked={showPrev}
                        onClick={togglePrev}
                        className="min-w-0 inline-flex items-center gap-1.5 sm:gap-2 h-10 px-2 sm:px-3 rounded-xl border border-slate-200 bg-white cursor-pointer"
                    >
                        <span className="truncate text-[11px] sm:text-sm font-semibold text-slate-700">Previous Pay / Get</span>
                        <span className={`relative shrink-0 w-9 h-5 rounded-full transition-colors ${showPrev ? 'bg-brand-500' : 'bg-slate-300'}`}>
                            <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${showPrev ? 'translate-x-4' : ''}`} />
                        </span>
                    </button>
                    {toastMsg && (
                        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] w-max max-w-[90vw] text-center px-4 py-2.5 rounded-xl bg-slate-800 text-white text-xs sm:text-sm font-semibold shadow-lg">
                            {toastMsg}
                        </div>
                    )}
                    <PrintButton
                        page="purchaseInvoice"
                        disabled={showPrev && companyNet === null}
                        rows={[...mainPrintRows, ...freePrintRows]}
                        options={{ info: printInfo, totals: printTotals }}
                    />
                </div>
            </div>

            <div className="flex flex-col gap-4 print:gap-0">
                <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-5 print:border-slate-300 print:p-3 print:mb-3">
                    <span className="inline-block text-[9px] sm:text-[11px] font-bold tracking-widest text-brand-700 bg-brand-50 px-1.5 sm:px-2 py-0.5 rounded-md mb-2 uppercase">Bill From</span>
                    <div className="grid grid-cols-2 gap-3 sm:gap-6">
                        <div className="min-w-0 space-y-1 text-[10px] sm:text-xs text-slate-600">
                            <p className="flex items-start gap-1.5 text-xs sm:text-base font-bold text-slate-800">
                                <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mt-0.5 text-brand-500 shrink-0 print:hidden" />
                                <span className="break-words min-w-0">{selectedInvoice.company}</span>
                            </p>
                            {selectedInvoice.phone && (
                                <p className="flex items-center gap-1.5">
                                    <Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-brand-500 shrink-0 print:hidden" />
                                    {selectedInvoice.phone}
                                </p>
                            )}
                            {businessNumber && (
                                <p className="flex items-start gap-1.5">
                                    <Hash className="w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5 text-brand-500 shrink-0 print:hidden" />
                                    <span className="break-all min-w-0"><b className="font-bold text-slate-800">BIZ:</b> {businessNumber}</span>
                                </p>
                            )}
                        </div>

                        <div className="min-w-0 space-y-1 text-right text-[10px] sm:text-xs text-slate-600">
                            <p className="flex items-center justify-end gap-1.5">
                                <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-brand-500 shrink-0 print:hidden" />
                                <span><b className="font-bold text-slate-800">Purchase:</b> {selectedInvoice.purchaseDate || 'N/A'}</span>
                            </p>
                            <p className="flex items-center justify-end gap-1.5">
                                <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-500 shrink-0 print:hidden" />
                                <span><b className="font-bold text-slate-800">Received:</b> {selectedInvoice.receiveDate || 'Not Received'}</span>
                            </p>
                            <p>
                                <b className="font-bold text-slate-800">Bill:</b> <span className="font-semibold text-brand-700">{selectedInvoice.invoiceNo}</span>
                            </p>
                            <p className="flex items-start justify-end gap-1.5">
                                <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5 text-brand-500 shrink-0 print:hidden" />
                                <span className="break-words min-w-0"><b className="font-bold text-slate-800">Shipping:</b> {selectedInvoice.shippingAddress || 'N/A'}</span>
                            </p>
                        </div>
                    </div>
                </div>

                {/* Toggles */}
                {(hasReturn || hasOrderSnapshot) && (
                    <div className="px-3 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-x-6 rounded-2xl border border-slate-200 bg-white print:hidden">
                        {hasReturn ? (
                            <Toggle label="Remaining After Return" on={showRemaining} onClick={() => setShowRemaining((prev) => !prev)} />
                        ) : (
                            <span />
                        )}
                        {hasOrderSnapshot && (
                            <Toggle
                                label="Original Order View"
                                on={showOrder}
                                onClick={() => setShowOrder((prev) => !prev)}
                                onCls="bg-amber-500"
                                txtCls="text-amber-600"
                            />
                        )}
                    </div>
                )}

                {/* Main products */}
                <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                    <CardList>
                        {displayItems.map((item, index) => {
                            const r = getRemainingInfo(item);
                            const c = getCombinedQty(item);
                            const qtyForCost = showRemaining ? r.remQty : Number(item.totalPcs);
                            const rowGross = Number(item.buyPrice) * Number(item.totalPcs);
                            const discountAmt = Number(
                                item.discountAmount ??
                                (item.discountType === 'percent'
                                    ? (rowGross * Number(item.discount)) / 100
                                    : Number(item.discount))
                            );
                            const remGross = showRemaining ? Number(item.buyPrice) * r.remQty : rowGross;
                            const discountPct =
                                item.discountType === 'percent' && !showRemaining
                                    ? Number(item.discount) || 0
                                    : remGross > 0 ? (discountAmt / remGross) * 100 : 0;
                            return (
                                <ItemCard
                                    key={index}
                                    index={index + 1}
                                    title={item.productName}
                                    sub={`${selectedInvoice.company}${selectedInvoice.phone ? ` (${selectedInvoice.phone})` : ''}`}
                                    total={`৳${(showRemaining ? r.remSubtotal : Number(item.itemTotal ?? item.subtotal)).toFixed(2)}`}
                                    boxes={[
                                        { label: 'Main', cls: 'text-orange-600', value: <Qty u={showRemaining ? r.remUnit : item.unitQty || 0} unit={item.unit} s={showRemaining ? r.remSub : item.subQty || 0} sub={item.subUnit} parent={item.parentMode} p={showRemaining ? r.remPcs : item.pcsQty || 0} total={showRemaining ? r.remQty : item.totalPcs || 0} /> },
                                        { label: 'Free', cls: 'text-emerald-600', value: <Qty u={showRemaining ? r.remFreeUnit : item.freeUnitQty || 0} unit={item.unit} s={showRemaining ? r.remFreeSub : item.freeSubQty || 0} sub={item.subUnit} parent={item.parentMode} p={showRemaining ? r.remFreePcs : item.freePcsQty || 0} total={showRemaining ? r.remFree : item.freeTotalQty ?? item.freeQty ?? 0} /> },
                                        { label: 'Total Qty', cls: 'text-brand-700', value: <Qty u={c.u} unit={item.unit} s={c.s} sub={item.subUnit} parent={item.parentMode} p={c.p} total={c.total} /> },
                                        { label: 'Cost Price', side: 'right', value: `৳${(Number(item.buyPrice) * qtyForCost).toFixed(2)} (৳${Number(item.buyPrice).toFixed(2)})` },
                                        { label: 'Sell Price', side: 'right', value: `৳${(Number(item.sellPrice) * qtyForCost).toFixed(2)} (৳${Number(item.sellPrice).toFixed(2)})` },
                                        { label: 'Discount', side: 'right', cls: 'text-rose-600', value: `৳${discountAmt.toFixed(2)} (${discountPct.toFixed(2)}%)` },
                                    ]}
                                />
                            );
                        })}
                    </CardList>
                    <TableBox k="main">
                        <thead>
                            <tr className={headCls('brand')}>
                                <th className={`${th} rounded-l-xl`}>SL</th>
                                <th className={th}>Product</th>
                                <th className={th}>Company</th>
                                <th className={th}>Qty</th>
                                <th className={th}>Total Qty</th>
                                <th className={`${th} text-right`}>Cost Price</th>
                                <th className={`${th} text-right`}>Sell Price</th>
                                <th className={`${th} text-right`}>Discount</th>
                                <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                            {displayItems.map((item, index) => {
                                const r = getRemainingInfo(item);
                                const c = getCombinedQty(item);
                                const mU = showRemaining ? r.remUnit : item.unitQty || 0;
                                const mS = showRemaining ? r.remSub : item.subQty || 0;
                                const mP = showRemaining ? r.remPcs : item.pcsQty || 0;
                                const mT = showRemaining ? r.remQty : item.totalPcs || 0;
                                const fU = showRemaining ? r.remFreeUnit : item.freeUnitQty || 0;
                                const fS = showRemaining ? r.remFreeSub : item.freeSubQty || 0;
                                const fP = showRemaining ? r.remFreePcs : item.freePcsQty || 0;
                                const fT = showRemaining ? r.remFree : item.freeTotalQty ?? item.freeQty ?? 0;
                                const qtyForCost = showRemaining ? r.remQty : Number(item.totalPcs);
                                const rowGross = Number(item.buyPrice) * Number(item.totalPcs);
                                const discountAmt = Number(
                                    item.discountAmount ??
                                    (item.discountType === 'percent'
                                        ? (rowGross * Number(item.discount)) / 100
                                        : Number(item.discount))
                                );
                                const remGross = showRemaining ? Number(item.buyPrice) * r.remQty : rowGross;
                                const discountPct =
                                    item.discountType === 'percent' && !showRemaining
                                        ? Number(item.discount) || 0
                                        : remGross > 0
                                            ? (discountAmt / remGross) * 100
                                            : 0;
                                return (
                                    <tr key={index} className="hover:bg-slate-50/70 transition-colors">
                                        <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                        <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                        <td className={`${td} text-slate-600`}>
                                            {selectedInvoice.company}
                                            {selectedInvoice.phone && <div className="text-[11px] text-slate-400">{selectedInvoice.phone}</div>}
                                        </td>
                                        <td className={td}>
                                            <div className="space-y-0.5">
                                                {(Number(mT) > 0 || Number(fT) <= 0) && (
                                                    <QtyLine label={Number(fT) > 0 ? 'Main' : ''} cls="text-orange-600" u={mU} s={mS} p={mP} total={mT} item={item} />
                                                )}
                                                {Number(fT) > 0 && (
                                                    <QtyLine label="Free" cls="text-emerald-600" u={fU} s={fS} p={fP} total={fT} item={item} />
                                                )}
                                            </div>
                                        </td>
                                        <td className={td}>
                                            <QtyLine cls="text-brand-700" u={c.u} s={c.s} p={c.p} total={c.total} item={item} />
                                        </td>
                                        <td className={`${td} text-right font-medium text-slate-600`}>
                                            <span className="font-bold text-orange-600">৳{(Number(item.buyPrice) * qtyForCost).toFixed(2)}</span>
                                            <span className="block text-[10px] text-slate-400">(৳{Number(item.buyPrice).toFixed(2)})</span>
                                        </td>
                                        <td className={`${td} text-right font-medium text-slate-600`}>
                                            <span className="font-bold text-emerald-600">৳{(Number(item.sellPrice) * qtyForCost).toFixed(2)}</span>
                                            <span className="block text-[10px] text-slate-400">(৳{Number(item.sellPrice).toFixed(2)})</span>
                                        </td>
                                        <td className={`${td} text-right font-medium`}>
                                            <span className="block font-bold text-rose-600">
                                                ৳{discountAmt.toFixed(2)}
                                            </span>
                                            <span className={`block text-[10px] ${item.discountType === 'percent' ? 'text-rose-600 font-bold' : 'text-slate-400 font-medium'}`}>
                                                ({discountPct.toFixed(2)}%)
                                            </span>
                                        </td>
                                        <td className={`${td} text-right font-bold text-slate-900`}>
                                            ৳{(showRemaining ? r.remSubtotal : Number(item.itemTotal ?? item.subtotal)).toFixed(2)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </TableBox>
                </div>

                {/* Others Free */}
                {selectedInvoice.freeItems && selectedInvoice.freeItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0 print:pt-4">
                        <SectionHeading tone="amber">
                            <PackageX className="w-3.5 h-3.5" /> Others Free Products
                        </SectionHeading>
                        <CardList>
                            {selectedInvoice.freeItems.map((item, index) => {
                                const freeRem = getFreeItemRemaining(item);
                                const dispTotal = showRemaining ? freeRem.remTotal : Number(item.totalQty) || 0;
                                return (
                                    <ItemCard
                                        key={index}
                                        index={index + 1}
                                        title={item.productName}
                                        sub={itemCompText(item)}
                                        total={`৳${(dispTotal * (Number(item.sellPricePcs) || 0)).toFixed(2)}`}
                                        totalLabel="Sell Total"
                                        boxes={[
                                            { label: 'Quantity', cls: 'text-emerald-600', value: <Qty u={showRemaining ? freeRem.remUnit : Number(item.unitQty) || 0} unit={item.unit} s={showRemaining ? freeRem.remSub || 0 : Number(item.subQty) || 0} sub={item.subUnit} parent={item.parentMode} p={showRemaining ? freeRem.remPcs : Number(item.pcsQty) || 0} total={dispTotal} /> },
                                            { label: 'Sell Price (PCS)', value: `৳${Number(item.sellPricePcs || 0).toFixed(2)}` },
                                        ]}
                                    />
                                );
                            })}
                        </CardList>
                        <TableBox k="free">
                            <thead>
                                <tr className={headCls('amber')}>
                                    <th className={`${th} rounded-l-xl`}>SL</th>
                                    <th className={th}>Product</th>
                                    <th className={th}>Company</th>
                                    <th className={th}>Qty</th>
                                    <th className={`${th} text-right rounded-r-xl`}>Sell Price (PCS)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-amber-100 text-xs text-slate-700">
                                {selectedInvoice.freeItems.map((item, index) => {
                                    const freeRem = getFreeItemRemaining(item);
                                    const dispUnit = showRemaining ? freeRem.remUnit : Number(item.unitQty) || 0;
                                    const dispPcs = showRemaining ? freeRem.remPcs : Number(item.pcsQty) || 0;
                                    const dispTotal = showRemaining ? freeRem.remTotal : Number(item.totalQty) || 0;
                                    const dispSub = showRemaining ? freeRem.remSub || 0 : Number(item.subQty) || 0;
                                    const pcsTotal = dispTotal * (Number(item.sellPricePcs) || 0);
                                    return (
                                        <tr key={index} className="hover:bg-amber-50/40 transition-colors">
                                            <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                            <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                            <td className={`${td} text-slate-600`}>{itemComp(item)}</td>
                                            <td className={`${td} font-semibold text-emerald-600`}>
                                                <QtyLine cls="text-emerald-600" u={dispUnit} s={dispSub} p={dispPcs} total={dispTotal} item={item} />
                                            </td>
                                            <td className={`${td} text-right font-medium text-slate-600`}>
                                                ৳{pcsTotal.toFixed(2)}
                                                <span className="text-[11px] text-slate-700 ml-1">
                                                    (৳{Number(item.sellPricePcs || 0).toFixed(2)}/<span className="text-xs font-bold">pcs</span>)
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </TableBox>
                    </div>
                )}

                {/* Bulk Return Products */}
                {selectedInvoice.returnItems && selectedInvoice.returnItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                        <SectionHeading id="return-products-section" tone="violet">Bulk Return Products</SectionHeading>
                        <ReturnItemCards items={selectedInvoice.returnItems} />
                        <TableBox k="ret">
                            <thead>
                                <tr className={headCls('violet')}>
                                    <th className={`${th} rounded-l-xl`}>SL</th>
                                    <th className={th}>Product</th>
                                    <th className={th}>Company</th>
                                    <th className={th}>Qty</th>
                                    <th className={th}>Free Qty</th>
                                    <th className={`${th} text-right`}>Buy Price (PCS)</th>
                                    <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-violet-100 text-xs text-slate-700">
                                {selectedInvoice.returnItems.map((item, index) => (
                                    <tr key={index} className="hover:bg-violet-50/40 transition-colors">
                                        <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                        <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                        <td className={`${td} text-slate-600`}>{itemComp(item)}</td>
                                        <td className={`${td} font-semibold text-orange-600`}>
                                            {Number(item.totalQty) > 0 ? (
                                                <QtyLine cls="text-orange-600" u={item.unitQty} s={item.subQty} p={item.pcsQty} total={item.totalQty} item={item} />
                                            ) : '-'}
                                        </td>
                                        <td className={`${td} font-semibold text-emerald-600`}>
                                            {Number(item.freeQty) > 0 ? (
                                                <QtyLine cls="text-emerald-600" u={item.freeUnitQty} s={item.freeSubQty} p={item.freePcsQty} total={item.freeQty} item={item} />
                                            ) : '-'}
                                        </td>
                                        <td className={`${td} text-right font-medium text-slate-600`}>৳{Number(item.buyPrice || 0).toFixed(2)}</td>
                                        <td className={`${td} text-right font-bold text-slate-900`}>৳{Number(item.itemTotal ?? item.subtotal ?? 0).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </TableBox>
                    </div>
                )}

                {/* Damage Products */}
                {selectedInvoice.damageItems && selectedInvoice.damageItems.length > 0 && (
                    <div className="order-2 bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-5 print:border-none print:p-0">
                        <SectionHeading id="damage-products-section" tone="red">Damage Products</SectionHeading>
                        <ReturnItemCards items={selectedInvoice.damageItems} />
                        <TableBox k="ret">
                            <thead>
                                <tr className={headCls('red')}>
                                    <th className={`${th} rounded-l-xl`}>SL</th>
                                    <th className={th}>Product</th>
                                    <th className={th}>Company</th>
                                    <th className={th}>Qty</th>
                                    <th className={th}>Free Qty</th>
                                    <th className={`${th} text-right`}>Buy Price (PCS)</th>
                                    <th className={`${th} text-right rounded-r-xl`}>Item Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-red-100 text-xs text-slate-700">
                                {selectedInvoice.damageItems.map((item, index) => (
                                    <tr key={index} className="hover:bg-red-50/40 transition-colors">
                                        <td className={`${td} font-medium text-slate-400`}>{index + 1}</td>
                                        <td className={`${td} font-semibold text-slate-800`}>{item.productName}</td>
                                        <td className={`${td} text-slate-600`}>{itemComp(item)}</td>
                                        <td className={`${td} font-semibold text-orange-600`}>
                                            {item.unitQty || 0} {item.unit} {item.parentMode && <>{item.subQty || 0} {item.subUnit} </>}{item.pcsQty || 0} Pcs
                                            <span className="text-xs text-brand-700 ml-1 font-bold">(Total: {item.totalQty})</span>
                                        </td>
                                        <td className={`${td} font-semibold text-emerald-600`}>
                                            {item.freeUnitQty || 0} {item.unit} {item.parentMode && <>{item.freeSubQty || 0} {item.subUnit} </>}{item.freePcsQty || 0} Pcs
                                            <span className="text-xs text-emerald-700 ml-1 font-bold">(Total: {item.freeQty || 0})</span>
                                        </td>
                                        <td className={`${td} text-right font-medium text-slate-600`}>৳{Number(item.buyPrice || 0).toFixed(2)}</td>
                                        <td className={`${td} text-right font-bold text-slate-900`}>৳{Number(item.itemTotal ?? item.subtotal ?? 0).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </TableBox>
                    </div>
                )}

                {/* Totals + Note */}
                <div className="order-1 flex flex-col-reverse sm:flex-row justify-between items-start gap-4">
                    <div className="w-full sm:flex-1 min-w-0">
                        {selectedInvoice.orderNote && (
                            <div className="bg-emerald-50/60 border border-emerald-200/70 p-4 rounded-2xl shadow-sm print:shadow-none">
                                <h4 className="text-xs font-bold text-emerald-800 uppercase mb-1.5 flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-emerald-600" /> Order Note:
                                </h4>
                                <p className="text-xs sm:text-sm text-emerald-900/90 italic leading-relaxed">{selectedInvoice.orderNote}</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full sm:w-80 lg:w-96 shrink-0 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 text-xs print:shadow-none">
                        <h4 className="pb-2 mb-1 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-500">Invoice Summary</h4>
                        <div className="flex justify-between py-1 text-slate-600">
                            <span>Subtotal:</span>
                            <span className="font-semibold text-slate-800">৳{(showRemaining ? totals.grand : invSubTotal).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-1 text-slate-600">
                            <span>Product Wise Discount:</span>
                            <span className="font-semibold text-rose-600">
                                - ৳{(showRemaining ? totals.pwd : Number(ovInv.productWiseDiscount)).toFixed(2)}
                                <span className="text-[10px] text-slate-400 ml-1">
                                    ({(
                                        (showRemaining ? totals.pwdPct : ovInv.productWiseDiscountPercent) ??
                                        (invSubTotal > 0 ? (Number(ovInv.productWiseDiscount) / invSubTotal) * 100 : 0)
                                    ).toFixed(2)}%)
                                </span>
                            </span>
                        </div>
                        {Number(ovInv.overallDiscount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>Overall Discount:</span>
                                <span className="font-semibold">
                                    {(() => {
                                        const afterProductDiscount = showRemaining ? totals.afterProduct : invSubTotal - Number(ovInv.productWiseDiscount);
                                        const overallAmt = showRemaining
                                            ? totals.overallAmt
                                            : Number(
                                                ovInv.overallDiscountValue ??
                                                (ovInv.overallDiscountType === 'percent'
                                                    ? (afterProductDiscount * Number(ovInv.overallDiscount)) / 100
                                                    : Number(ovInv.overallDiscount))
                                            );
                                        const overallPct =
                                            ovInv.overallDiscountType === 'percent'
                                                ? Number(ovInv.overallDiscount) || 0
                                                : afterProductDiscount > 0
                                                    ? (overallAmt / afterProductDiscount) * 100
                                                    : 0;
                                        return (
                                            <>
                                                <span className={ovInv.overallDiscountType === 'amount' ? 'text-rose-600 font-bold' : 'text-slate-400 font-medium'}>
                                                    - ৳{overallAmt.toFixed(2)}
                                                </span>{' '}
                                                <span className={ovInv.overallDiscountType === 'percent' ? 'text-rose-600 font-bold' : 'text-slate-400 font-medium'}>
                                                    ({overallPct.toFixed(2)}%)
                                                </span>
                                            </>
                                        );
                                    })()}
                                </span>
                            </div>
                        )}
                        {selectedInvoice.adjustment && Number(selectedInvoice.adjustment.amount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span className="truncate pr-2">
                                    {selectedInvoice.adjustment.text || 'Adjustment'} ({selectedInvoice.adjustment.type}):
                                </span>
                                <span className={`font-semibold shrink-0 ${selectedInvoice.adjustment.type === '-' ? 'text-rose-600' : 'text-slate-800'}`}>
                                    {selectedInvoice.adjustment.type === '-' ? '- ' : '+ '}৳{Number(selectedInvoice.adjustment.amount).toFixed(2)}
                                    <span className="text-[10px] text-slate-400 ml-1">
                                        ({(() => {
                                            const base = showRemaining
                                                ? totals.afterProduct - totals.overallAmt
                                                : invSubTotal - Number(ovInv.productWiseDiscount) - Number(ovInv.overallDiscountValue ?? 0);
                                            return base > 0 ? ((Number(selectedInvoice.adjustment.amount) / base) * 100).toFixed(2) : '0.00';
                                        })()}%)
                                    </span>
                                </span>
                            </div>
                        )}
                        {Number(selectedInvoice.damageAdjustmentAmount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>Damage Products Adjustment:</span>
                                <span className="font-semibold text-red-600">- ৳{Number(selectedInvoice.damageAdjustmentAmount).toFixed(2)}</span>
                            </div>
                        )}
                        {Number(selectedInvoice.returnAdjustmentAmount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>Return Products Adjustment:</span>
                                <span className="font-semibold text-violet-600">- ৳{Number(selectedInvoice.returnAdjustmentAmount).toFixed(2)}</span>
                            </div>
                        )}
                        {Number(selectedInvoice.previousBalanceAmount) > 0 && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>{selectedInvoice.previousBalanceType === 'Due' ? 'Previous Pay:' : 'Previous Get:'}</span>
                                <span className={`font-semibold ${selectedInvoice.previousBalanceType === 'Due' ? 'text-rose-600' : 'text-sky-600'}`}>
                                    {selectedInvoice.previousBalanceType === 'Due' ? '+ ' : '- '}৳{Number(selectedInvoice.previousBalanceAmount).toFixed(2)}
                                </span>
                            </div>
                        )}
                        <div className="flex justify-between py-1 border-t border-slate-100 text-slate-600">
                            <span>{totals.payable < 0 ? 'Receivable Amount:' : 'Payable Amount:'}</span>
                            <span className="font-semibold text-slate-800 tabular-nums">৳{Math.abs(totals.payable).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-1 text-slate-600">
                            <span>{bal.paidLabel}</span>
                            <span className="font-semibold text-slate-800 tabular-nums">৳{Number(selectedInvoice.paidAmount || 0).toFixed(2)}</span>
                        </div>
                        {(isReceived || bal.balanceLabel !== 'Due Amount:') && (
                            <div className="flex justify-between py-1 text-slate-600">
                                <span>{bal.balanceLabel}</span>
                                <span className={`font-semibold tabular-nums ${bal.balanceClass}`}>৳{bal.balance.toFixed(2)}</span>
                            </div>
                        )}

                        {selectedInvoice.paymentNote && (
                            <div className="pt-2 mt-1 border-t border-slate-200">
                                <h4 className="text-[11px] font-bold text-slate-500 uppercase mb-1">Payment Note:</h4>
                                <p className="text-xs text-slate-600 italic leading-relaxed">{selectedInvoice.paymentNote}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </PrintPage>
    );
};

export default PurchaseDetails;