import toast from 'react-hot-toast';

const ATTR = 'data-field-error';

const style = document.createElement('style');
style.textContent = `
[${ATTR}] {
    border-color: #f43f5e !important;
    background-color: #fff1f2 !important;
    outline: 3px solid rgba(244, 63, 94, 0.35) !important;
    animation: fieldShake 0.4s ease;
}
@keyframes fieldShake {
    0%, 100% { transform: translateX(0); }
    25% { transform: translateX(-6px); }
    75% { transform: translateX(6px); }
}`;
document.head.appendChild(style);

const goTo = (el) => {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
};

// JS দিয়ে check করা error এর জন্য
export const highlightField = (el) => {
    if (!el) return;
    el.setAttribute(ATTR, '');
    goTo(el);
};

// required / type="email" ইত্যাদি সব form এ auto কাজ করবে
let handled = false;
document.addEventListener(
    'invalid',
    (e) => {
        e.preventDefault();
        const el = e.target;
        el.setAttribute(ATTR, '');
        if (handled) return;
        handled = true;
        goTo(el);
        toast.error(
            el.validity.valueMissing ? 'লাল চিহ্নিত ঘরটি পূরণ করুন' : 'লাল চিহ্নিত ঘরটি সঠিকভাবে লিখুন',
            { id: 'field-error' }
        );
        setTimeout(() => (handled = false), 0);
    },
    true
);

const clear = (e) => e.target.removeAttribute?.(ATTR);
document.addEventListener(
    'click',
    (e) => document.querySelectorAll(`[${ATTR}]`).forEach((el) => el !== e.target && el.removeAttribute(ATTR)),
    true
);
document.addEventListener('input', clear, true);
document.addEventListener('change', clear, true);