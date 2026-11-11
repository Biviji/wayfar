"use client";

/**
 * The behaviour layer of design/wayfar-prototype.html, ported as-is.
 *
 * The prototype gives static screens life by classifying elements from their inline styles
 * (switches, checkboxes, chips, tabs, dialogs…) and handling clicks in one delegated listener.
 * This keeps that exact behaviour on top of the ported screens until each screen gets
 * real React state and data.
 */
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useLogout, useMe } from "@/features/auth";
import { useQueryClient } from "@tanstack/react-query";
import { savedQuery } from "@/features/saved";
import { tripsQuery } from "@/features/trips";
import { TOAST_EVENT, type ToastDetail } from "@/shared/lib/toast";

const ACCENT = "rgb(30, 99, 233)";
const CHECK_SVG =
  '<svg aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"></path></svg>';
const OK_SVG =
  '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7FD19B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"></path></svg>';
const BURGER_SVG =
  '<svg class="wf-ico-open" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg><svg class="wf-ico-close" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';

const LOADING =
  /^(Log in|Continue|Finish setup|Send reset link|Save new password|Save and continue|Create account|Save changes)$/;
const AFTER: Record<string, string> = {
  "Save flight": "Flight MH 88 added to your trip",
  "Save stay": "Stay added to your trip",
  "Save ticket": "Ticket added",
  "Add activity": "Activity added to Fri, 13 Mar",
  Save: "Trip settings saved",
  "Delete trip": "Japan Trip deleted",
  "Delete account": "Account scheduled for deletion",
  "Save new password": "Password updated. Log in with your new password.",
  "Send reset link": "Reset link sent",
  Done: "Changes saved",
  "Save and continue": "Trip created",
};
const BTN_MSG: [RegExp, string][] = [
  [/copy link/i, "Link copied"],
  [/copy itinerary/i, "Itinerary copied to your trips"],
  [/share/i, "Share link copied"],
  [/^save$/i, "Saved"],
  [/save idea/i, "Saved to your ideas"],
  [/download|export/i, "Download started"],
  [/upload/i, "In the full app this opens a file picker"],
  [/retry/i, "Still offline. We'll retry automatically."],
  [/mark as done/i, "Marked as done"],
  [/settle up/i, "Settle-up request sent to Ann"],
  [/show more|show \d more|see all/i, "Loaded more"],
  [/invite/i, "Invite sent"],
  [/change photo/i, "In the full app this opens your photos"],
  [/^change$/i, "Password form opens here"],
  [/manage/i, "Connected accounts open here"],
  [/add day/i, "Fri, 27 Mar added"],
  [/add item/i, "Item added to Packing"],
  [/add expense/i, "Expense form opens here"],
  [/new note/i, "New note created"],
  [/new list/i, "New list created"],
  [/add to trip|plan a trip/i, "Added to Japan Trip"],
  [/start/i, "Navigation started"],
  [/show ticket/i, "Ticket opened full screen"],
  [/open in google maps|embassy|visit japan web|open visit/i, "Opens the official website"],
  [/search/i, ""],
  [/continue with|sign up with/i, "Signing in with your account…"],
  [/add$/i, "Added"],
  [/update details/i, "Trip details form opens here"],
  [/clear all/i, "Filters cleared"],
  [/mark all as read/i, "All notifications marked as read"],
  [/cancel/i, ""],
  [/delete/i, ""],
];

const text = (el: Element) => (el.textContent || "").replace(/\s+/g, " ").trim();
const kids = (el: Element) => Array.from(el.children) as HTMLElement[];
const hasHeart = (el: Element) =>
  Array.from(el.getElementsByTagName("path")).some((p) =>
    (p.getAttribute("d") || "").startsWith("M20.8 4.6"),
  );
const isAccentBg = (el: HTMLElement) =>
  el.style.backgroundColor === ACCENT || el.style.background.includes("30, 99, 233");

/* ---------- classify the controls in a screen once ---------- */
function classify(el: HTMLElement) {
  const tag = el.tagName;
  const st = el.style;
  if (!["DIV", "SPAN", "A", "SECTION", "ARTICLE"].includes(tag)) return;
  const inLink = el.closest("a");
  const t = text(el);
  const parent = el.parentElement;

  if (st.width === "36px" && st.height === "20px") {
    el.setAttribute("data-ix", "switch");
    el.firstElementChild?.classList.add("wf-knob");
    el.setAttribute("role", "switch");
    el.setAttribute("aria-checked", isAccentBg(el) ? "true" : "false");
    el.tabIndex = 0;
    return;
  }
  if (
    (st.width === "16px" || st.width === "14px") &&
    st.height === st.width &&
    (st.borderRadius === "4px" || st.borderRadius === "3px")
  ) {
    el.setAttribute("data-ix", "check");
    el.setAttribute("role", "checkbox");
    el.setAttribute("aria-checked", isAccentBg(el) ? "true" : "false");
    el.tabIndex = 0;
    if (parent && parent.children.length <= 4 && !parent.closest("a"))
      parent.setAttribute("data-ix", "check-row");
    return;
  }
  const first = el.firstElementChild as HTMLElement | null;
  if (
    tag === "DIV" &&
    first &&
    first.style.width === "18px" &&
    first.style.borderRadius === "50%"
  ) {
    el.setAttribute("data-ix", "radio");
    el.setAttribute("role", "radio");
    el.tabIndex = 0;
    return;
  }
  if (st.width === "46px" && st.padding === "7px 0px") {
    el.setAttribute("data-ix", "day");
    el.tabIndex = 0;
    return;
  }
  if (st.padding === "0px 2px 10px" && tag === "DIV") {
    el.setAttribute("data-ix", "tab");
    el.setAttribute("role", "tab");
    el.tabIndex = 0;
    return;
  }
  if (
    ["6px 12px", "5px 10px", "5px 12px", "4px 10px"].includes(st.padding) &&
    st.borderRadius === "999px" &&
    t.length < 30 &&
    !inLink &&
    tag === "SPAN"
  ) {
    el.setAttribute("data-ix", "chip");
    el.tabIndex = 0;
    return;
  }
  if (
    (tag === "SPAN" || tag === "DIV") &&
    parent &&
    parent.style.display === "grid" &&
    (st.borderRadius === "6px" || st.borderRadius === "8px") &&
    /^(6px 0px|7px 0px|8px)$/.test(st.padding) &&
    t.length < 20
  ) {
    el.setAttribute("data-ix", "seg");
    el.tabIndex = 0;
    return;
  }
  if (
    !el.getAttribute("data-ix") &&
    st.borderRadius === "999px" &&
    hasHeart(el) &&
    /\d/.test(t) &&
    t.length < 8
  ) {
    el.setAttribute("data-ix", "like");
    el.tabIndex = 0;
    return;
  }
  if (
    tag === "DIV" &&
    ["40px", "36px", "46px", "48px", "44px"].includes(st.height) &&
    st.borderRadius === "6px" &&
    /246, 247, 249|255, 255, 255/.test(st.background + st.backgroundColor) &&
    el.getElementsByTagName("input").length === 0
  ) {
    el.setAttribute("data-ix", "field");
    return;
  }
  if (
    !inLink &&
    tag !== "A" &&
    st.borderRadius === "999px" &&
    st.height &&
    parseInt(st.height, 10) >= 26 &&
    t.length > 0 &&
    t.length < 40
  ) {
    el.setAttribute("data-ix", /^(Follow|Follow back|Following)$/.test(t) ? "follow" : "btn");
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    return;
  }
  if (
    !inLink &&
    tag !== "A" &&
    st.borderRadius === "6px" &&
    st.height &&
    parseInt(st.height, 10) >= 30 &&
    t.length > 0 &&
    t.length < 30 &&
    !el.getAttribute("data-ix") &&
    parent &&
    parent.style.display !== "grid"
  ) {
    el.setAttribute("data-ix", "btn");
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    return;
  }
  if (
    !inLink &&
    tag !== "A" &&
    st.width &&
    st.width === st.height &&
    parseInt(st.width, 10) >= 22 &&
    parseInt(st.width, 10) <= 40 &&
    el.getElementsByTagName("svg").length === 1 &&
    t === "" &&
    ["50%", "8px", "6px"].includes(st.borderRadius)
  ) {
    el.setAttribute("data-ix", "btn");
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    return;
  }
  if (tag === "A" && st.padding && /12px 1[46]px|14px 18px|10px 8px/.test(st.padding))
    el.setAttribute("data-ix", "row");
}

function prepare(screen: HTMLElement) {
  if (screen.dataset.prepared) return;
  screen.dataset.prepared = "1";
  const slug = screen.getAttribute("data-slug");
  // Live screens (real React forms) handle their own controls; only static prototype markup is classified.
  if (screen.dataset.live === undefined) {
    Array.from(screen.getElementsByTagName("*")).forEach((n) => classify(n as HTMLElement));
  }

  // burger button for the phone layout (hidden on wider screens by CSS)
  const side = screen.getElementsByClassName("wf-side")[0];
  if (side && !side.getElementsByClassName("wf-burger")[0]) {
    const nav = side.getElementsByTagName("nav")[0];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "wf-burger";
    b.setAttribute("aria-label", "Menu");
    b.setAttribute("aria-expanded", "false");
    if (nav) {
      nav.id = `side-nav-${slug}`;
      b.setAttribute("aria-controls", nav.id);
    }
    b.innerHTML = BURGER_SVG;
    side.insertBefore(b, nav || null);
  }
  // dialogs and overlays
  const dlg = screen.querySelector<HTMLElement>('[role="dialog"]');
  if (dlg) {
    const isDrop = dlg.style.top === "58px";
    const isDrawer = dlg.style.top === "0px" && dlg.style.right === "0px";
    dlg.classList.add(isDrawer ? "wf-drawer" : isDrop ? "wf-dropdown" : "wf-modal");
    const ov = isDrop || isDrawer ? dlg.previousElementSibling : dlg.parentElement;
    if (ov) {
      ov.classList.add("wf-overlay");
      ov.setAttribute("data-ix", "backdrop");
    }
  }
  // progress bars animate from zero
  Array.from(screen.getElementsByTagName("div")).forEach((d) => {
    const w = d.style.width;
    const ph = d.parentElement ? parseInt(d.parentElement.style.height, 10) : NaN;
    if (!(ph <= 10)) return;
    if ((w && w.endsWith("%") && w !== "100%") || (w === "100%" && d.style.height === "100%")) {
      d.setAttribute("data-w", w);
      d.classList.add("wf-bar");
    }
  });
}

function animateIn(screen: HTMLElement) {
  screen.classList.remove("wf-in");
  void screen.offsetWidth;
  screen.classList.add("wf-in");
  const main = screen.getElementsByTagName("main")[0];
  // live (React) screens own their DOM: changing styles there breaks hydration
  if (main && !screen.hasAttribute("data-live"))
    kids(main).forEach((k, i) => (k.style.animationDelay = `${Math.min(i * 55, 400)}ms`));
  const bars = Array.from(screen.getElementsByClassName("wf-bar")) as HTMLElement[];
  bars.forEach((b) => (b.style.width = "0%"));
  requestAnimationFrame(() =>
    requestAnimationFrame(() =>
      bars.forEach((b) => (b.style.width = b.getAttribute("data-w") || "")),
    ),
  );
}

export function PrototypeRuntime() {
  const router = useRouter();
  const pathname = usePathname();
  const api = useRef<{ onRoute: () => void } | null>(null);
  const logout = useLogout();
  // the account menu shows the person who is logged in, not the prototype's sample user
  const me = useMe().data;
  const meRef = useRef(me);
  useEffect(() => {
    meRef.current = me;
  }, [me]);
  // and that person's real counts (the prototype had a fixed "2" next to My trips). Read when
  // the menu opens, from the cache when fresh: fetching them up front would fill the cache
  // before the page hydrates and make its first render differ from the server's.
  const queryClient = useQueryClient();
  const countsRef = useRef(async () => {
    const [trips, saved] = await Promise.all([
      queryClient.fetchQuery({ ...tripsQuery(), staleTime: 30_000 }),
      queryClient.fetchQuery({ ...savedQuery(), staleTime: 30_000 }),
    ]);
    return {
      upcoming: trips.filter((t) => t.state === "upcoming" || t.state === "ongoing").length,
      saved: saved.length,
    };
  });
  const logoutRef = useRef(logout.mutateAsync);
  useEffect(() => {
    logoutRef.current = logout.mutateAsync;
  }, [logout.mutateAsync]);

  useEffect(() => {
    const toast = document.getElementById("pm-toast")!;
    const acctMenu = document.getElementById("acct-menu")!;
    const cookieBanner = document.getElementById("cookie-banner")!;
    const cookieModal = document.getElementById("cookie-modal")!;
    let toastTimer: ReturnType<typeof setTimeout> | undefined;
    let pendingToast: string | null = null;
    let acctAnchor: HTMLElement | null = null;
    const current = () => document.querySelector<HTMLElement>(".screen");

    function showToast(msg: string) {
      toast.innerHTML = OK_SVG + "<span></span>";
      (toast.lastChild as HTMLElement).textContent = msg;
      toast.hidden = true;
      void toast.offsetWidth;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => (toast.hidden = true), 2200);
    }

    /* ---------- controls ---------- */
    function setSwitch(el: HTMLElement, on: boolean) {
      el.setAttribute("aria-checked", on ? "true" : "false");
      el.style.background = on ? ACCENT : "rgb(213, 219, 227)";
      const knob = el.firstElementChild as HTMLElement | null;
      if (knob) {
        knob.style.left = on ? "auto" : "2px";
        knob.style.right = on ? "2px" : "auto";
      }
    }
    function updatePacked() {
      const cur = current();
      if (!cur || cur.dataset.slug !== "packing") return;
      const boxes = Array.from(cur.querySelectorAll('[data-ix="check"]'));
      const total = boxes.length;
      const done = boxes.filter((b) => b.getAttribute("aria-checked") === "true").length;
      Array.from(cur.getElementsByTagName("span")).forEach((s) => {
        if (/^Packed \d+ of \d+$/.test(text(s))) s.textContent = `Packed ${done} of ${total}`;
        const prev = s.previousElementSibling;
        if (/^\d+%$/.test(text(s)) && prev && /^Packed/.test(text(prev))) {
          const pct = Math.round((done / total) * 100);
          s.textContent = `${pct}%`;
          const bar = s.parentElement?.nextElementSibling?.firstElementChild as HTMLElement | null;
          if (bar) bar.style.width = `${pct}%`;
        }
      });
    }
    function setCheck(el: HTMLElement, on: boolean) {
      el.setAttribute("aria-checked", on ? "true" : "false");
      if (on) {
        Object.assign(el.style, {
          background: ACCENT,
          border: "0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        });
        el.innerHTML = CHECK_SVG;
        el.classList.remove("wf-check-pop");
        void el.offsetWidth;
        el.classList.add("wf-check-pop");
      } else {
        Object.assign(el.style, {
          background: "#FFFFFF",
          border: "1.5px solid #C4CBD4",
          boxSizing: "border-box",
        });
        el.innerHTML = "";
      }
      const label = el.nextElementSibling as HTMLElement | null;
      const slug = current()?.dataset.slug || "";
      if (label && label.tagName === "SPAN" && /packing|my-trips/.test(slug)) {
        label.style.textDecoration = on ? "line-through" : "none";
        label.style.color = on ? "#5B6470" : "";
      }
      updatePacked();
    }
    const selectIn = (
      el: HTMLElement,
      kind: string,
      on: (e: HTMLElement) => void,
      off: (e: HTMLElement) => void,
    ) => {
      kids(el.parentElement!).forEach((s) => s.getAttribute("data-ix") === kind && off(s));
      on(el);
    };
    const chipOn = (c: HTMLElement) => {
      Object.assign(c.style, {
        background: ACCENT,
        color: "#FFFFFF",
        border: `1px solid ${ACCENT}`,
      });
      c.setAttribute("aria-pressed", "true");
    };
    const chipOff = (c: HTMLElement) => {
      Object.assign(c.style, {
        background: "#FFFFFF",
        color: "#1B1F24",
        border: "1px solid #DDE3EB",
      });
      c.setAttribute("aria-pressed", "false");
    };
    const isGrey = (c: HTMLElement) => c.parentElement!.style.background.includes("241, 243, 246");
    const segOn = (c: HTMLElement) => {
      const grey = isGrey(c);
      c.style.background = grey ? "#FFFFFF" : ACCENT;
      c.style.color = grey ? "#1B1F24" : "#FFFFFF";
      if (!grey) c.style.border = `1px solid ${ACCENT}`;
    };
    const segOff = (c: HTMLElement) => {
      const grey = isGrey(c);
      c.style.background = "transparent";
      c.style.color = grey ? "#4A5361" : "#1B1F24";
      if (!grey) c.style.border = "1px solid #DDE3EB";
    };
    const tabOn = (t: HTMLElement) => {
      Object.assign(t.style, {
        color: ACCENT,
        fontWeight: "600",
        borderBottom: `2px solid ${ACCENT}`,
      });
      t.style.marginBottom = t.parentElement!.style.borderBottom ? "-1px" : "0";
      t.setAttribute("aria-selected", "true");
    };
    const tabOff = (t: HTMLElement) => {
      Object.assign(t.style, {
        color: "#4A5361",
        fontWeight: "400",
        borderBottom: "0",
        marginBottom: "0",
      });
      t.setAttribute("aria-selected", "false");
    };
    const dayOn = (d: HTMLElement) => {
      Object.assign(d.style, {
        background: ACCENT,
        color: "#FFFFFF",
        border: `1px solid ${ACCENT}`,
      });
      Array.from(d.getElementsByTagName("span")).forEach((s) => (s.style.color = "#FFFFFF"));
    };
    const dayOff = (d: HTMLElement) => {
      Object.assign(d.style, {
        background: "#FFFFFF",
        color: "#4A5361",
        border: "1px solid #E6E8EC",
      });
      Array.from(d.getElementsByTagName("span")).forEach(
        (s, i) => (s.style.color = i ? "#1B1F24" : "#4A5361"),
      );
    };
    const radioOn = (r: HTMLElement) => {
      Object.assign(r.style, { border: `1.5px solid ${ACCENT}`, background: "#F4F8FD" });
      (r.firstElementChild as HTMLElement).style.border = `5px solid ${ACCENT}`;
      r.setAttribute("aria-checked", "true");
    };
    const radioOff = (r: HTMLElement) => {
      Object.assign(r.style, { border: "1px solid #E1E5EA", background: "#FFFFFF" });
      (r.firstElementChild as HTMLElement).style.border = "1.5px solid #C4CBD4";
      r.setAttribute("aria-checked", "false");
    };
    function toggleLike(el: HTMLElement) {
      const liked = el.getAttribute("data-liked") === "1";
      let num: HTMLElement | null = null;
      Array.from(el.getElementsByTagName("span")).forEach((s) => {
        if (/^\d+$/.test(text(s))) num = s;
      });
      const n = num as HTMLElement | null;
      if (n) n.textContent = String(parseInt(text(n), 10) + (liked ? -1 : 1));
      el.setAttribute("data-liked", liked ? "0" : "1");
      el.style.color = liked ? "#4A5361" : "#C2415A";
      el.style.borderColor = liked ? "#DDE3EB" : "#F0C4CE";
      el.style.background = liked ? "transparent" : "#FDF2F4";
      el.getElementsByTagName("svg")[0]?.setAttribute("fill", liked ? "none" : "currentColor");
      el.classList.remove("wf-heart-pop");
      void el.offsetWidth;
      el.classList.add("wf-heart-pop");
    }
    function toggleFollow(el: HTMLElement) {
      const following = text(el) === "Following";
      const label = following ? el.getAttribute("data-was") || "Follow" : "Following";
      if (!following) el.setAttribute("data-was", text(el));
      el.textContent = label;
      if (following) Object.assign(el.style, { background: ACCENT, color: "#FFFFFF", border: "0" });
      else
        Object.assign(el.style, {
          background: "#FFFFFF",
          color: "#1B1F24",
          border: "1px solid #DDE3EB",
        });
      if (!following) showToast("You're now following them");
    }
    function editField(el: HTMLElement) {
      let target: HTMLElement | null =
        kids(el).find((k) => k.tagName !== "svg" && text(k) && k.children.length === 0) ?? null;
      if (!target && el.children.length === 0) target = el;
      if (!target) return;
      target.setAttribute("contenteditable", "true");
      el.classList.add("wf-focus");
      target.focus();
      const r = document.createRange();
      r.selectNodeContents(target);
      r.collapse(false);
      const s = window.getSelection();
      s?.removeAllRanges();
      s?.addRange(r);
      target.addEventListener("blur", () => el.classList.remove("wf-focus"), { once: true });
    }
    function loadingThen(a: HTMLElement, href: string) {
      if (a.getAttribute("data-busy")) return;
      a.setAttribute("data-busy", "1");
      const saved = a.innerHTML;
      a.style.minWidth = `${a.offsetWidth}px`;
      a.innerHTML =
        '<span class="wf-busy"><span class="wf-spinner" aria-hidden="true"></span><span>Please wait…</span></span>';
      setTimeout(() => {
        a.innerHTML = saved;
        a.removeAttribute("data-busy");
        router.push(href);
      }, 750);
    }
    const messageFor = (t: string) => {
      for (const [re, msg] of BTN_MSG) if (re.test(t)) return msg;
      return `“${t}” works in the full app`;
    };
    const goBack = () => (window.history.length > 1 ? router.back() : router.push("/"));

    function activate(el: HTMLElement, e: Event): boolean {
      const kind = el.getAttribute("data-ix");
      if (kind === "switch")
        return (setSwitch(el, el.getAttribute("aria-checked") !== "true"), true);
      if (kind === "check") return (setCheck(el, el.getAttribute("aria-checked") !== "true"), true);
      if (kind === "check-row") {
        const box = kids(el).find((k) => k.getAttribute("data-ix") === "check");
        if (box) return (setCheck(box, box.getAttribute("aria-checked") !== "true"), true);
      }
      if (kind === "radio") return (selectIn(el, "radio", radioOn, radioOff), true);
      if (kind === "day") return (selectIn(el, "day", dayOn, dayOff), true);
      if (kind === "tab") return (selectIn(el, "tab", tabOn, tabOff), true);
      if (kind === "seg") return (selectIn(el, "seg", segOn, segOff), true);
      if (kind === "chip") {
        if (el.closest('aside[aria-label="Filters"]')) {
          if (el.getAttribute("aria-pressed") === "true") chipOff(el);
          else chipOn(el);
        } else selectIn(el, "chip", chipOn, chipOff);
        return true;
      }
      if (kind === "like") return (e.preventDefault(), toggleLike(el), true);
      if (kind === "follow") return (e.preventDefault(), toggleFollow(el), true);
      if (kind === "field") return (editField(el), true);
      if (kind === "backdrop") {
        if (e.target !== el) return false;
        goBack();
        return true;
      }
      if (kind === "btn") {
        const t = text(el);
        if (/^search$/i.test(t)) return (router.push("/search"), true);
        const msg = messageFor(t);
        if (/copy link/i.test(t))
          navigator.clipboard?.writeText("https://wayfar.app/t/japan-trip-8k2q").catch(() => {});
        if (/mark as done/i.test(t)) {
          el.innerHTML = el.innerHTML.replace("Mark as done", "Done");
          el.style.color = "#2E6B45";
          el.style.borderColor = "#BFE3CB";
        }
        if (msg) showToast(msg);
        return true;
      }
      return false;
    }

    /* ---------- account menu ---------- */
    function closeAcct() {
      if (acctMenu.hidden) return;
      acctMenu.hidden = true;
      acctAnchor?.classList.remove("acct-open-chev");
      acctAnchor?.setAttribute("aria-expanded", "false");
    }
    function openAcct(a: HTMLElement) {
      const r = a.getBoundingClientRect();
      acctMenu.style.top = `${Math.round(r.bottom + 8)}px`;
      acctMenu.style.right = `${Math.max(16, Math.round(window.innerWidth - r.right))}px`;
      const user = meRef.current;
      const head = acctMenu.querySelector("a");
      if (user && head && head.children.length >= 2) {
        const [avatar, info] = Array.from(head.children);
        avatar.textContent = user.name.trim().charAt(0).toUpperCase();
        if (info.children[0]) info.children[0].textContent = user.name;
        if (info.children[1]) info.children[1].textContent = user.email;
      }
      // never show the sample count while the real one loads
      setBadge(acctMenu.querySelector('a[href="/trips"]'), null, "upcoming");
      setBadge(acctMenu.querySelector('a[href="/saved"]'), null, "saved");
      if (user)
        void countsRef
          .current()
          .then(({ upcoming, saved }) => {
            setBadge(acctMenu.querySelector('a[href="/trips"]'), upcoming, "upcoming");
            setBadge(acctMenu.querySelector('a[href="/saved"]'), saved, "saved");
          })
          .catch(() => undefined); // counts are a nicety: the menu works without them
      // "Privacy" opens the privacy part of Settings, not the top of the page
      for (const link of Array.from(acctMenu.querySelectorAll('a[href="/settings"]')))
        if (text(link) === "Privacy") link.setAttribute("href", "/settings#privacy");
      acctMenu.hidden = false;
      acctAnchor = a;
      a.classList.add("acct-open-chev");
      a.setAttribute("aria-expanded", "true");
      acctMenu.getElementsByTagName("a")[0]?.focus({ preventScroll: true });
    }
    /** A count pill after a menu link's label; hidden when there is nothing to count. */
    function setBadge(link: Element | null, count: number | null, what: string) {
      if (!link) return;
      const label = link.querySelector("span");
      let badge = link.querySelector<HTMLElement>("[data-count]");
      if (!badge) {
        // the generated markup's own badge (fixed sample number) becomes the live one
        badge =
          Array.from(link.querySelectorAll<HTMLElement>(":scope > span")).find(
            (s) => s !== label,
          ) ?? null;
        if (!badge) {
          badge = document.createElement("span");
          badge.style.cssText =
            "padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;" +
            "white-space:nowrap;background:var(--accent-soft-2);color:var(--accent-strong)";
          link.appendChild(badge);
        }
        badge.dataset.count = "";
        badge.style.fontSize = "12px";
        if (label) label.style.flexGrow = "1";
      }
      badge.hidden = !count;
      badge.textContent = count ? String(count) : "";
      badge.setAttribute("aria-label", count ? `${count} ${what}` : "");
    }
    function closeBurger() {
      Array.from(document.getElementsByClassName("wf-side-open")).forEach((sd) => {
        sd.classList.remove("wf-side-open");
        sd.getElementsByClassName("wf-burger")[0]?.setAttribute("aria-expanded", "false");
      });
    }

    /* ---------- cookie consent ---------- */
    const readConsent = () => {
      try {
        return JSON.parse(localStorage.getItem("wf_consent") || "null");
      } catch {
        return null;
      }
    };
    const setToggle = (tg: HTMLElement, on: boolean) => {
      tg.setAttribute("aria-checked", on ? "true" : "false");
      tg.style.background = on ? ACCENT : "#D5DBE3";
      const knob = tg.firstElementChild as HTMLElement | null;
      if (knob) knob.style.left = on ? "18px" : "2px";
    };
    function openCookieModal() {
      const c = readConsent() || { preferences: false, analytics: false };
      const ts = Array.from(cookieModal.getElementsByClassName("ck-toggle")) as HTMLElement[];
      ts.forEach((t) => setToggle(t, !!c[t.getAttribute("data-cookie-toggle")!]));
      cookieModal.hidden = false;
      ts[0]?.focus({ preventScroll: true });
    }
    function saveConsent(c: Record<string, unknown>, msg: string) {
      Object.assign(c, { necessary: true, date: new Date().toISOString(), version: 1 });
      try {
        localStorage.setItem("wf_consent", JSON.stringify(c));
      } catch {
        /* storage blocked */
      }
      cookieBanner.hidden = true;
      cookieModal.hidden = true;
      showToast(msg);
    }
    if (!readConsent()) cookieBanner.hidden = false;

    const ownedLink = (a: Element) =>
      a.hasAttribute("data-cookie") ||
      a.hasAttribute("data-anchor") ||
      a.getAttribute("href") === "#cookie-preferences" ||
      (a.matches('header a[href="/u/me"]') && !!a.closest(".screen")) ||
      (!!a.closest("#acct-menu") && /Log out/.test(text(a)));

    /* ---------- links: loading state + toast after navigation (capture, before next/link) ---------- */
    function onLinkCapture(e: MouseEvent) {
      const a = (e.target as Element).closest?.("a");
      if (!a || e.defaultPrevented) return;
      // links this script turns into actions (close a dialog, open a menu, scroll): handle them
      // here, before next/link sees the click and navigates to the fallback href
      if (ownedLink(a)) {
        e.preventDefault();
        e.stopPropagation();
        onClick(e);
        return;
      }
      if (a.closest("[data-live]")) return; // real pages handle their own loading and toasts
      const ix = (e.target as Element).closest("[data-ix]");
      if (ix && ix !== a && ix.contains(a) === false && ix.getAttribute("data-ix") !== "row")
        return;
      const label = text(a);
      const href = a.getAttribute("href") || "";
      if (a.getAttribute("data-noop")) {
        e.preventDefault();
        e.stopPropagation();
        showToast("This page isn't part of the prototype yet");
        return;
      }
      if (AFTER[label]) pendingToast = AFTER[label];
      if (LOADING.test(label) && href.startsWith("/")) {
        e.preventDefault();
        e.stopPropagation();
        loadingThen(a, href);
      }
    }

    /* ---------- one delegated listener ---------- */
    function onClick(e: MouseEvent) {
      const t = e.target as HTMLElement;
      if (t.closest('[contenteditable="true"]')) return;

      const burger = t.closest(".wf-burger");
      if (burger) {
        const sd = burger.closest(".wf-side")!;
        const willOpen = !sd.classList.contains("wf-side-open");
        closeBurger();
        closeAcct();
        if (willOpen) {
          sd.classList.add("wf-side-open");
          burger.setAttribute("aria-expanded", "true");
        }
        return;
      }
      if (!t.closest(".wf-side-open nav")) closeBurger();

      const ck = t.closest("[data-cookie]");
      if (ck) {
        e.preventDefault();
        const act = ck.getAttribute("data-cookie");
        if (act === "accept")
          saveConsent({ preferences: true, analytics: true }, "All cookies accepted");
        else if (act === "reject")
          saveConsent({ preferences: false, analytics: false }, "Only necessary cookies are on");
        else if (act === "customize") openCookieModal();
        else if (act === "close") cookieModal.hidden = true;
        else if (act === "save") {
          const choice: Record<string, boolean> = {};
          Array.from(cookieModal.getElementsByClassName("ck-toggle")).forEach((tg) => {
            choice[tg.getAttribute("data-cookie-toggle")!] =
              tg.getAttribute("aria-checked") === "true";
          });
          saveConsent(choice, "Cookie choices saved");
        }
        return;
      }
      const ckt = t.closest<HTMLElement>("[data-cookie-toggle]");
      if (ckt) return setToggle(ckt, ckt.getAttribute("aria-checked") !== "true");
      if (t.closest('a[href="#cookie-preferences"]')) {
        e.preventDefault();
        openCookieModal();
        return;
      }

      const avatar = t.closest<HTMLElement>('header a[href="/u/me"]');
      if (avatar && avatar.closest(".screen")) {
        e.preventDefault();
        if (acctMenu.hidden || acctAnchor !== avatar) {
          closeAcct();
          openAcct(avatar);
        } else closeAcct();
        return;
      }
      if (!acctMenu.hidden) {
        const inMenu = t.closest("#acct-menu");
        if (!inMenu) closeAcct();
        else if (t.closest("a")) {
          if (/Log out/.test(text(t.closest("a")!))) {
            // end the real session before showing the log-in screen
            e.preventDefault();
            closeAcct();
            pendingToast = "You've been logged out";
            void logoutRef
              .current()
              .catch(() => undefined)
              .finally(() => router.push("/login"));
            return;
          }
          closeAcct();
        }
      }

      let ix = t.closest<HTMLElement>("[data-ix]");
      const linkInside = t.closest("a");
      if (ix && linkInside && ix.contains(linkInside) && ix !== linkInside) ix = null;
      if (ix && ix.getAttribute("data-ix") !== "row" && activate(ix, e)) return;

      const a = t.closest("a");
      if (!a) return;
      if (a.getAttribute("data-anchor")) {
        e.preventDefault();
        current()
          ?.querySelector(`[data-anchor-id="${a.getAttribute("data-anchor")}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (e.key === "Escape") {
        if (!cookieModal.hidden) return void (cookieModal.hidden = true);
        if (!acctMenu.hidden) {
          const back = acctAnchor;
          closeAcct();
          back?.focus();
          return;
        }
        const openSide = document.getElementsByClassName("wf-side-open")[0];
        if (openSide) {
          const ob = openSide.getElementsByClassName("wf-burger")[0] as HTMLElement | undefined;
          closeBurger();
          ob?.focus();
          return;
        }
        // old prototype screens are full-page dialogs; real pages close their own dialogs
        const screen = current();
        if (screen && !screen.hasAttribute("data-live") && screen.querySelector('[role="dialog"]'))
          goBack();
        return;
      }
      if (
        (e.key === "Enter" || e.key === " ") &&
        target.getAttribute?.("data-ix") &&
        target.getAttribute("contenteditable") !== "true"
      ) {
        e.preventDefault();
        activate(target, e);
      }
      if (e.key === "Enter" && target.getAttribute?.("contenteditable") === "true") {
        e.preventDefault();
        target.blur();
      }
    }

    // React hydrates the page separately from this component; touching the DOM before the
    // screen is hydrated causes attribute mismatches. React tags hydrated nodes with __reactFiber$….
    const isHydrated = (el: Element) => Object.keys(el).some((k) => k.startsWith("__reactFiber$"));
    let waitFrame = 0;

    api.current = {
      onRoute() {
        closeAcct();
        closeBurger();
        const screen = current();
        if (!screen) return;
        cancelAnimationFrame(waitFrame);
        if (!isHydrated(screen)) {
          waitFrame = requestAnimationFrame(() => api.current?.onRoute());
          return;
        }
        prepare(screen);
        animateIn(screen);
        if (pendingToast) {
          const m = pendingToast;
          pendingToast = null;
          setTimeout(() => showToast(m), 260);
        }
      },
    };
    api.current.onRoute();

    // toasts requested by the app (shared/lib/toast)
    function onToast(e: Event) {
      const { message, afterNavigation } = (e as CustomEvent<ToastDetail>).detail;
      if (afterNavigation) pendingToast = message;
      else showToast(message);
    }

    window.addEventListener(TOAST_EVENT, onToast);
    document.addEventListener("click", onLinkCapture, true);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      document.removeEventListener("click", onLinkCapture, true);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      api.current = null;
    };
  }, [router]);

  useEffect(() => {
    api.current?.onRoute();
  }, [pathname]);

  return null;
}
