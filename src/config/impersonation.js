// Support mode (admin login-as): token + user শুধু এই tab এ (sessionStorage) থাকে
const IMP_KEYS = ['clientToken', 'clientUser', 'draftAutoSaveEnabled'];
const isImpKey = (k) => IMP_KEYS.includes(k) || String(k).startsWith('draftData:');

if (typeof window !== 'undefined' && window.sessionStorage.getItem('impTab') === '1') {
    const ls = window.localStorage;
    const proto = Storage.prototype;
    const g = proto.getItem;
    const s = proto.setItem;
    const r = proto.removeItem;
    const pick = (self, k) => (self === ls && isImpKey(k) ? window.sessionStorage : self);
    proto.getItem = function (k) { return g.call(pick(this, k), k); };
    proto.setItem = function (k, v) { return s.call(pick(this, k), k, v); };
    proto.removeItem = function (k) { return r.call(pick(this, k), k); };

    const mount = () => {
        const b = document.createElement('button');
        b.type = 'button';
        b.title = 'Exit support mode';
        b.setAttribute('aria-label', 'Exit support mode');
        b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>';
        b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483647;width:34px;height:34px;padding:0;border:0;border-radius:50%;background:#b91c1c;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.3);cursor:pointer';
        b.onclick = () => {
            window.sessionStorage.clear();
            window.close();
            setTimeout(() => { window.location.href = '/login-client'; }, 300);
        };
        document.body.appendChild(b);
    };
    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount);
}