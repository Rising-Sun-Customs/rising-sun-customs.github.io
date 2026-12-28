/* RSC page preloader. No authentication, requests, or third-party dependencies. */
(() => {
  "use strict";
  const html = document.documentElement;
  if (window.RSCPreloader) return;
  const MINIMUM = 300, MAXIMUM = 10000, FADE = 260;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let active = false, closing = false, started = 0, overlay, timer, release, observer;
  let guideRoute = location.pathname;
  let domReady = document.readyState !== "loading";

  const byId = id => document.getElementById(id);
  const plainLoading = el => /^(loading|checking your secure session|connecting|refreshing)(?:\b|…)/i.test(el?.textContent?.trim() || "");
  function contentReady(root) {
    return Boolean(root?.children.length) &&
      !(root.children.length === 1 && plainLoading(root.firstElementChild));
  }
  function ready() {
    if (!domReady || !document.body) return false;
    // A rendered Discord sign-in/error screen is a completed page, not a hang.
    if (document.body.classList.contains("rsc-locked")) return Boolean(byId("rsc-lock")?.children.length);
    const admin = byId("admin-shell");
    if (admin) {
      if (admin.hidden) return Boolean(byId("login-actions")?.children.length);
      const root = byId("admin-content");
      if (!contentReady(root)) return false;
      const cells = root.querySelectorAll("td.empty-state");
      return !Array.from(cells).some(plainLoading);
    }
    const community = byId("community-content");
    if (community) {
      if (!contentReady(community)) return false;
      // A heading alone is rendered before the initial Supabase query finishes.
      return !(community.children.length === 1 && community.firstElementChild.classList.contains("portal-intro"));
    }
    const portal = byId("page-content");
    if (portal) {
      if (!contentReady(portal)) return false;
      const sheetStatus = portal.querySelector(".sheet-status strong");
      return !plainLoading(sheetStatus);
    }
    const guides = byId("guide-page");
    if (guides) return contentReady(guides);
    const invoice = byId("service-groups");
    if (invoice) return contentReady(invoice);
    return true;
  }
  function mount() {
    if (overlay || !document.body || !active) return;
    overlay = document.createElement("div");
    overlay.id = "rsc-preloader";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    overlay.innerHTML = '<div class="rsc-preloader-inner"><img class="rsc-preloader-logo" src="/rsc-logo.png" alt="" width="144" height="144"><p class="rsc-preloader-brand">RISING SUN <span>CUSTOMS</span></p><div class="rsc-preloader-track" aria-hidden="true"></div><p class="rsc-preloader-status">Loading…</p></div>';
    document.body.prepend(overlay);
  }
  function cleanup() {
    clearTimeout(timer);
    clearTimeout(release);
    html.classList.remove("rsc-preloading");
    overlay?.remove();
    overlay = undefined;
    active = false;
    closing = false;
    // Guide navigation uses history instead of full page reloads.
    if (!byId("guide-page")) {
      observer?.disconnect();
      observer = undefined;
    }
  }
  function finish(force = false) {
    if (!active || closing) return;
    const remaining = reducedMotion.matches ? 0 : Math.max(0, MINIMUM - (performance.now() - started));
    if (!force && remaining) {
      clearTimeout(release);
      release = setTimeout(() => { if (ready()) finish(); }, remaining);
      return;
    }
    closing = true;
    clearTimeout(timer);
    clearTimeout(release);
    if (!overlay || reducedMotion.matches) return cleanup();
    overlay.classList.add("rsc-preloader-exit");
    release = setTimeout(cleanup, FADE);
  }
  function check() {
    if (!active) {
      const guide = byId("guide-page");
      if (guide && location.pathname !== guideRoute) {
        guideRoute = location.pathname;
        if (!ready()) start();
      }
      return;
    }
    mount();
    if (ready()) finish();
  }
  function start() {
    if (active) return;
    active = true;
    closing = false;
    started = performance.now();
    html.classList.add("rsc-preloading");
    if (!observer) {
      observer = new MutationObserver(check);
      observer.observe(html, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"], characterData: true });
    }
    mount();
    // Always allow users to access the page even if a network request hangs.
    timer = setTimeout(() => finish(true), MAXIMUM);
    check();
  }
  // Public hook for future pages with more complicated initialisation.
  window.RSCPreloader = Object.freeze({ start, finish: () => finish(true) });
  document.addEventListener("DOMContentLoaded", () => { domReady = true; check(); }, { once: true });
  window.addEventListener("load", check, { once: true });
  window.addEventListener("pageshow", event => { if (event.persisted) cleanup(); });
  window.addEventListener("popstate", () => { if (byId("guide-page")) check(); });
  start();
})();
