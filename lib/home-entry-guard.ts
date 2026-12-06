export const HOME_ENTRY_ACTIVE_KEY = "mygenie_session_active";
export const HOME_ENTRY_UNLOADED_KEY = "mygenie_session_unloaded_at";
export const HOME_ENTRY_HIDDEN_KEY = "mygenie_session_hidden_at";

/**
 * Maximum delay (ms) between pagehide and load for an active manual refresh (F5 / Ctrl+R)
 * or synchronous same-origin full-page navigation. Any longer absence means the user
 * closed/left the site or restored a previously closed tab.
 */
export const HOME_ENTRY_RELOAD_GRACE_MS = 10_000;

/**
 * Duration (ms) a tab may remain hidden/backgrounded before returning to it
 * starts the user cleanly from the main page (/).
 */
export const HOME_ENTRY_AWAY_MS = 5 * 60 * 1000;

/**
 * Build the home redirect destination while preserving any incoming referral code (?ref=).
 */
export function buildHomeRedirectUrl(search: string): string {
    try {
        const params = new URLSearchParams(search || "");
        const ref = params.get("ref");
        if (ref && ref.trim()) {
            return `/?ref=${encodeURIComponent(ref.trim())}`;
        }
    } catch {
        // ignore URLSearchParams errors
    }
    return "/";
}

/**
 * Synchronous pre-paint inline guard injected into <head> so returning/re-opening
 * users are redirected to "/" before any inner route renders.
 */
export const HOME_ENTRY_GUARD_SCRIPT = `(function(){try{
var A=${JSON.stringify(HOME_ENTRY_ACTIVE_KEY)},U=${JSON.stringify(HOME_ENTRY_UNLOADED_KEY)},H=${JSON.stringify(HOME_ENTRY_HIDDEN_KEY)},G=${HOME_ENTRY_RELOAD_GRACE_MS};
if(window.location.pathname==="/"){sessionStorage.setItem(A,"1");sessionStorage.removeItem(U);sessionStorage.removeItem(H);return;}
var nav=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];
var navType=(nav&&nav.type)||"navigate";
var now=Date.now();
var isActive=sessionStorage.getItem(A)==="1";
var unloadedAt=Number(sessionStorage.getItem(U)||"0");
var hiddenAt=Number(sessionStorage.getItem(H)||"0");
var sameOriginRef=false;
try{sameOriginRef=Boolean(document.referrer)&&new URL(document.referrer).origin===window.location.origin;}catch(e){}
var isFreshExternalEntry=!isActive&&!sameOriginRef;
var wasHiddenLongBeforeReload=Boolean(hiddenAt)&&(now-hiddenAt)>=G;
var isActiveManualReload=isActive&&navType==="reload"&&!wasHiddenLongBeforeReload&&(!unloadedAt||(now-unloadedAt)<G);
var isInternalFullNav=sameOriginRef&&navType==="navigate"&&(!unloadedAt||(now-unloadedAt)<G);
var isReturnedAfterLeaving=Boolean(unloadedAt)&&!isActiveManualReload&&!isInternalFullNav;
if(isFreshExternalEntry||isReturnedAfterLeaving){
sessionStorage.setItem(A,"1");
sessionStorage.removeItem(U);
sessionStorage.removeItem(H);
sessionStorage.removeItem("postAuthRedirectUrl");
var p=new URLSearchParams(window.location.search||"");
var r=p.get("ref");
var target=(r&&r.trim())?"/?ref="+encodeURIComponent(r.trim()):"/";
window.location.replace(target);
return;
}
sessionStorage.setItem(A,"1");
sessionStorage.removeItem(U);
sessionStorage.removeItem(H);
}catch(e){}})();`;
