/* content.js — hides / shows / re-orders search results according to the enabled filters. */
(() => {
  'use strict';

  const api = globalThis.chrome;
  const SUB = globalThis.SUB;
  const I = globalThis.SUB_I18N;
  if (!api || !api.storage || !SUB || !I) return;

  let settings = null;
  let compiled = null; // enabled filters, parsed: { black, white, pri, text }
  let engineKey = null;
  let kind = 'web'; // 'web' | 'images' (image-search pages: same filters apply to image tiles)
  let domainPairs = []; // [oldHost, newHost]: sites that moved domains are shown/filtered as the new one
  let version = 0;
  let scheduled = false;
  let lastTotal = 0;
  let lastUnresolved = 0;
  let movedOnce = false; // we have re-ordered results at least once
  let seqCounter = 0;

  const done = new WeakMap(); // result element -> "version|url" it was last evaluated for
  const urlMap = new WeakMap(); // result element -> its main URL
  const phMap = new WeakMap(); // result element -> placeholder bar
  const reasonMap = new WeakMap(); // result element -> 'black' | 'white' | null
  const priIndex = new WeakMap(); // result element -> priority rank (-1: none)
  const seq = new WeakMap(); // result element -> original order of appearance
  const blocked = new Set();

  const active = () => !!settings && settings.enabled && settings.engines[engineKey] !== false;

  async function load() {
    const s = await api.storage.local.get(SUB.DEFAULTS);
    I.setLang(s.lang);
    settings = SUB.normalizeSettings(s, I.t);
    compiled = SUB.compileFilters(settings.filters);
    domainPairs = SUB.parseDomainMap(settings.domainMap);
  }

  // Rewrites a result URL through the domain mapping. Returns the URL that filtering rules
  // and on-screen texts should see (the original when no mapping applies).
  function mapped(href) {
    if (!domainPairs.length) return href;
    const r = SUB.mapDomainURL(href, domainPairs);
    return r.changed ? r.href : href;
  }

  // Rewrites a domain text (breadcrumb / cite / source span) through the same mapping.
  function mappedHostText(text) {
    if (!domainPairs.length) return null;
    const host = String(text || '').trim().toLowerCase().replace(/^www\./, '');
    if (!host) return null;
    const r = SUB.mapDomainURL('https://' + host + '/', domainPairs);
    return r.changed ? r.host : null;
  }

  // Rewrites the domain shown inside a result block (Google/Brave breadcrumbs, Bing cites,
  // image-tile source labels). Only the host part is touched, path separators are kept.
  function rewriteShownDomain(el) {
    if (!domainPairs.length) return;
    const e = kind === 'images' ? null : SUB.ENGINES[engineKey];
    const i = kind === 'images' ? SUB.IMAGE_ENGINES[engineKey] : null;
    const citeSel = i && i.cite ? i.cite : e && e.cite ? e.cite : null;
    if (!citeSel) return;
    let c = null;
    try {
      c = el.querySelector(citeSel);
    } catch (err) {
      return;
    }
    if (!c) return;
    const text = c.textContent;
    const m = text.match(/^(\s*)([a-z0-9.-]+\.[a-z]{2,})(\s*[›/›]\s*|\s*\/\s*|$)/i);
    if (!m) return;
    const newHost = mappedHostText(m[2]);
    if (!newHost || newHost === m[2].toLowerCase().replace(/^www\./, '')) return;
    c.textContent = newHost + text.slice(m[2].length + m[1].length);
  }

  function domReady() {
    return new Promise((resolve) => {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', resolve, { once: true });
      } else {
        resolve();
      }
    });
  }

  /* ---------- finding results and their links ---------- */

  function outermost(list) {
    return list.filter((el) => !list.some((o) => o !== el && o.contains(el)));
  }

  function isOwnHost(host) {
    const e = SUB.ENGINES[engineKey];
    return host === location.hostname.toLowerCase().replace(/^www\./, '') || !!(e.hostRe && e.hostRe.test(host));
  }

  function externalTarget(a) {
    const raw = a.getAttribute('href');
    if (!raw) return null;
    const target = SUB.resolveTarget(raw, location.href);
    if (!target || !/^https?:/i.test(target)) return null;
    const host = SUB.hostOf(target);
    return host && !isOwnHost(host) ? target : null;
  }

  // Last resort when none of the result selectors match (class names changed again): build result
  // blocks from their title links — the largest ancestor that contains exactly one of them.
  function collectByAnchors(e) {
    let root = null;
    try {
      root = document.querySelector(e.anchorRoot);
    } catch (err) {
      /* ignore */
    }
    if (!root) return [];
    let anchors;
    try {
      anchors = Array.from(root.querySelectorAll(e.anchors)).filter((a) => externalTarget(a));
    } catch (err) {
      return [];
    }
    if (!anchors.length) return [];
    const count = (el) => anchors.reduce((n, a) => n + (el.contains(a) ? 1 : 0), 0);
    const blocks = anchors.map((a) => {
      let el = a;
      for (let i = 0; i < 10; i++) {
        const p = el.parentElement;
        if (!p || p === root || p === document.body || p === document.documentElement) break;
        if (count(p) !== 1) break;
        el = p;
      }
      return el;
    });
    return outermost(Array.from(new Set(blocks)));
  }

  function collect() {
    if (kind === 'images') return collectImages();
    const e = SUB.ENGINES[engineKey];
    let list = [];
    for (const sel of Array.isArray(e.results) ? e.results : [e.results]) {
      try {
        list = outermost(Array.from(document.querySelectorAll(sel)));
      } catch (err) {
        list = []; // selector not supported by this browser
      }
      if (list.length) break;
    }
    if (!list.length && e.anchors) list = collectByAnchors(e);
    if (e.inner) {
      const out = [];
      for (const el of list) {
        let inn = [];
        try {
          inn = el.matches(e.inner) ? [] : Array.from(el.querySelectorAll(e.inner));
        } catch (err) {
          /* ignore */
        }
        if (inn.length) out.push(...outermost(inn));
        else out.push(el);
      }
      list = out;
    }
    return list;
  }

  function findLink(el) {
    if (kind === 'images') return findImageLink(el);
    const e = SUB.ENGINES[engineKey];
    for (const sel of e.links) {
      let cands;
      try {
        cands = el.querySelectorAll(sel);
      } catch (err) {
        continue; // selector not supported by this browser
      }
      for (const a of cands) {
        const target = externalTarget(a);
        if (target) return target;
      }
    }
    // the engine hides the real link (Brave /go/ and Google /goto?url=… redirects): the domain
    // (and, when the breadcrumb has path parts, the path) is read from this text
    if (e.cite) {
      let c = null;
      try {
        c = el.querySelector(e.cite);
      } catch (err) {
        /* ignore */
      }
      if (c) return SUB.breadcrumbToURL(c.textContent) || SUB.domainToURL(c.textContent);
    }
    return null;
  }

  /* ---------- image-search pages ---------- */

  // One image tile. Uses the per-engine selectors in IMAGE_ENGINES; falls back to
  // "the anchor that carries a data-id / JSON m attribute" when the first selector misses.
  function collectImages() {
    const cfg = SUB.IMAGE_ENGINES[engineKey] || null;
    if (!cfg) return [];
    let tiles = [];
    for (const sel of cfg.tiles || []) {
      try {
        tiles = outermost(Array.from(document.querySelectorAll(sel)));
      } catch (err) {
        tiles = []; // selector not supported by this browser
      }
      if (tiles.length) break;
    }
    return tiles;
  }

  // The URL a tile is filtered by: the *source page* of the image when the engine
  // exposes it, otherwise the domain text shown with the tile, and only as the last
  // resort the image-file URL — so "pixabay.com" matches the site the way users expect.
  function findImageLink(el) {
    const cfg = SUB.IMAGE_ENGINES[engineKey] || null;
    if (!cfg) return null;
    const u = SUB.imageTileURLs(el, cfg);
    if (u.url) return u.url;
    // the engine only shows the domain as text (Brave-style): read it from the tile
    if (cfg.cite) {
      let c = null;
      try {
        c = el.querySelector(cfg.cite);
      } catch (err) {
        /* ignore */
      }
      if (c) {
        const fromText = SUB.breadcrumbToURL(c.textContent) || SUB.domainToURL(c.textContent);
        if (fromText) return fromText;
      }
    }
    if (u.file) return u.file;
    return null;
  }

  // The image-file URL of a tile (secondary URL: rules are also matched against it).
  function imageFileOf(el) {
    if (kind !== 'images') return null;
    const cfg = SUB.IMAGE_ENGINES[engineKey] || null;
    if (!cfg) return null;
    const u = SUB.imageTileURLs(el, cfg);
    return u.file;
  }

  /* ---------- text corpus for "text" (substring) filters ---------- */

  // "domain site-name text-snippet", lower-cased. Google/Brave hide the real link behind an
  // opaque redirect, so the breadcrumb <cite> text (the domain the page shows) is the only
  // domain source there; the snippet is the "cache" of page text the engine displays.
  // On image pages the tile text (title + site name + domain) is the corpus instead.
  function corpusOf(el, href) {
    const e = kind === 'images' ? null : SUB.ENGINES[engineKey];
    const i = kind === 'images' ? SUB.IMAGE_ENGINES[engineKey] : null;
    const bits = [SUB.hostOf(href)];
    const newHost = mappedHostText(SUB.hostOf(href));
    if (newHost) bits.push(newHost); // text filters can match the migrated domain too
    try {
      const citeSel = i && i.cite ? i.cite : e && e.cite ? e.cite : null;
      if (citeSel) {
        const c = el.querySelector(citeSel);
        if (c) bits.push(c.textContent.replace(/\s+/g, ' ').trim());
      }
    } catch (err) {
      /* ignore */
    }
    let text = '';
    try {
      text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    } catch (err) {
      text = '';
    }
    if (text.length > 4000) text = text.slice(0, 4000); // keep the corpus bounded
    bits.push(text);
    return bits.join(' ').toLowerCase();
  }

  /* ---------- blocking / unblocking ---------- */

  function makePlaceholder(el) {
    const ph = document.createElement(el.tagName === 'LI' ? 'li' : 'div');
    ph.className = 'sub-ph';
    const text = document.createElement('span');
    text.className = 'sub-ph-t';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sub-ph-b';
    btn.textContent = I.t('show');
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (el.getAttribute('data-sub-blocked') === 'shown') {
        el.setAttribute('data-sub-blocked', 'ph');
        btn.textContent = I.t('show');
      } else {
        el.setAttribute('data-sub-blocked', 'shown');
        btn.textContent = I.t('hide');
      }
    });
    ph.append(text, btn);
    return ph;
  }

  function removePlaceholder(el) {
    const ph = phMap.get(el);
    if (ph) ph.remove();
    phMap.delete(el);
  }

  function block(el, href, reason) {
    if (settings.mode === 'placeholder') {
      if (el.getAttribute('data-sub-blocked') !== 'shown') el.setAttribute('data-sub-blocked', 'ph');
      let ph = phMap.get(el);
      if (!ph || !ph.isConnected) {
        ph = makePlaceholder(el);
        phMap.set(el, ph);
        el.before(ph);
      }
      ph.querySelector('.sub-ph-t').textContent = I.t(reason === 'white' ? 'phWhite' : reason === 'text' ? 'phText' : 'ph', {
        host: SUB.hostOf(href)
      });
    } else {
      el.setAttribute('data-sub-blocked', 'hide');
      removePlaceholder(el);
    }
    blocked.add(el);
  }

  function unblock(el) {
    el.removeAttribute('data-sub-blocked');
    removePlaceholder(el);
    blocked.delete(el);
  }

  // Moves prioritised results to the top (lower rank = higher), keeping everything else in its
  // original order. Only slots already occupied by results are re-assigned, so ads, "people also
  // ask" boxes etc. stay where they are. Does nothing unless a priority rule exists (or we moved
  // things before).
  //
  // Google-specific fix: on Google a movable unit can hold several results (one block with two
  // organic entries below each other) and the common parent can sit above #rso, which made the
  // old "single result per unit or Infinity" ranking leave such units in place. Now a unit's
  // rank is the smallest rank of the results inside it, so a unit holding the rank-0 result
  // still goes to the top, and the common parent is clamped to #rso/#search/#main when the
  // page provides one, so only result blocks are ever re-ordered.
  function applyPriority(res) {
    const hasPri = compiled.pri.some((p) => p.parsed.include.length > 0);
    if (!hasPri && !movedOnce) return;
    if (res.length < 2) return;
    let p = res[0].parentElement;
    while (p && !res.every((r) => p.contains(r))) p = p.parentElement;
    if (!p) return;
    // clamp: when the common parent sits ABOVE the engine's results container, replace it with
    // that container (tighter = one unit per result instead of everything in one unit).
    // (image pages use the per-engine tile grid root instead of the web-results container)
    let clampId = kind === 'images'
      ? ((SUB.IMAGE_ENGINES[engineKey] || {}).roots || [])
      : ({ google: ['#rso', '#search'], bing: ['#b_results'], duckduckgo: ['#links, #web'],
          brave: ['#results'], startpage: ['#results-layout, .w-gl'] }[engineKey] || []);
    clampId = (Array.isArray(clampId) ? clampId : [clampId]).flatMap((s) => String(s).split(',')).map((s) => s.trim()).filter(Boolean);
    for (const sel of clampId) {
      let clamp = null;
      try {
        clamp = document.querySelector(sel);
      } catch (err) {
        /* ignore */
      }
      if (!clamp || clamp === p) continue;
      // come down to the engine's own container when the common parent is above it. With results
      // spread over several row containers (Bing's image grid: one <ul> per row) the first row
      // becomes the common parent; results in later rows then keep themselves as their unit
      // (unitOf's fallback), which still moves each prioritised tile to the top.
      if (clamp.contains(p) || p.contains(clamp)) { p = clamp; break; }
    }
    // the smallest ancestor that contains only this result (no sibling result inside) is the
    // movable unit. Works for flat grids (Google: each tile is a unit), nested row containers
    // (Bing: one <li> per tile over several row <ul>s) and web SERPs (Google's MjjYud wrappers).
    const unitOf = (r) => {
      let u = r;
      while (u.parentElement && u.parentElement !== p) {
        const shares = res.some((o) => o !== r && u.parentElement.contains(o));
        if (shares) break; // a sibling result lives here: this level is the unit boundary
        u = u.parentElement;
      }
      return u;
    };
    const groups = new Map(); // movable unit -> results inside it
    for (const r of res) {
      const u = unitOf(r);
      if (!groups.has(u)) groups.set(u, []);
      groups.get(u).push(r);
    }
    const U = Array.from(groups.keys()); // document order
    const rank = (u) => {
      if (!hasPri) return Infinity;
      let best = Infinity; // smallest priority rank among the results of this unit
      for (const r of groups.get(u)) {
        const ix = priIndex.get(r);
        if (ix !== undefined && ix >= 0 && ix < best) best = ix;
      }
      return best;
    };
    const order = (u) => {
      let first = Infinity;
      for (const r of groups.get(u)) {
        const s = seq.get(r);
        if (s !== undefined && s < first) first = s;
      }
      return first === Infinity ? 0 : first;
    };
    const D = U.slice().sort((a, b) => rank(a) - rank(b) || order(a) - order(b));
    movedOnce = hasPri;
    if (D.every((u, i) => u === U[i])) return;
    const marks = U.map((u) => {
      const m = document.createComment('');
      u.before(m);
      return m;
    });
    D.forEach((u, i) => marks[i].before(u));
    marks.forEach((m) => m.remove());
  }

  function scan() {
    scheduled = false;
    if (!active()) return;
    kind = SUB.pageKind(engineKey, location) || 'web'; // SPA tab switches change the URL
    const list = collect();
    lastTotal = list.length;
    const seen = [];
    lastUnresolved = 0;
    for (const el of list) {
      let href = findLink(el);
      if (!href) { lastUnresolved++; continue; } // not rendered yet; try again on the next mutation
      href = mapped(href); // a result whose site moved domains is filtered as the new domain
      seen.push(el);
      if (!seq.has(el)) seq.set(el, seqCounter++);
      const stamp = version + '|' + href + (kind === 'images' ? '|' + (imageFileOf(el) || '') : '');
      // pages that re-render their own markup can drop our attribute / placeholder: re-apply when that happened
      const intact = blocked.has(el)
        ? el.hasAttribute('data-sub-blocked') && (settings.mode !== 'placeholder' || (phMap.get(el) && phMap.get(el).isConnected))
        : !el.hasAttribute('data-sub-blocked');
      if (done.get(el) === stamp && intact) continue;
      done.set(el, stamp);
      urlMap.set(el, href);
      let v = SUB.evaluate(compiled, href, compiled.text.length ? corpusOf(el, href) : null);
      // image pages: a tile is hidden when EITHER the source page OR the image-file URL matches,
      // so blocking the CDN host (cdn.pixabay.com) works as well as blocking the site (pixabay.com)
      if (kind === 'images' && !v.hide) {
        let file = imageFileOf(el);
        if (file && file !== href) {
          const mappedFile = mapped(file);
          if (mappedFile !== file) v = SUB.evaluate(compiled, mappedFile, null);
          else v = SUB.evaluate(compiled, file, null);
        }
      }
      reasonMap.set(el, v.reason);
      if (v.hide) block(el, href, v.reason);
      else unblock(el);
      rewriteShownDomain(el); // show the new domain in the breadcrumb / source label
      // hidden results are never promoted
      priIndex.set(el, v.hide ? -1 : v.pri);
      if (!v.hide && v.pri >= 0 && settings.priorityHighlight) el.setAttribute('data-sub-pri', '1');
      else el.removeAttribute('data-sub-pri');
    }
    applyPriority(seen);
    for (const el of Array.from(blocked)) {
      if (!el.isConnected) {
        removePlaceholder(el);
        blocked.delete(el);
      }
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(scan, 30);
  }

  async function reload() {
    try {
      await load();
    } catch (err) {
      return;
    }
    version++;
    for (const el of Array.from(blocked)) unblock(el);
    blocked.clear();
    hideBtns();
    scan();
  }

  /* ---------- hover buttons: block (×) / allow (✓) / prioritise (★) ---------- */

  let btn = null;
  let star = null;
  let curEl = null;
  let hideTimer = 0;

  function toast(message, undo) {
    const old = document.querySelector('.sub-toast');
    if (old) old.remove();
    const box = document.createElement('div');
    box.className = 'sub-toast';
    const span = document.createElement('span');
    span.textContent = message;
    box.append(span);
    if (undo) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = I.t('undo');
      b.addEventListener('click', () => {
        undo();
        box.remove();
      });
      box.append(b);
    }
    (document.body || document.documentElement).append(box);
    setTimeout(() => box.remove(), 5000);
  }

  const TYPE_NAME = { blacklist: 'typeBlack', whitelist: 'typeWhite', priority: 'typePri' };
  const TYPE_TOAST = { blacklist: 'toastBlocked', whitelist: 'toastAllowed', priority: 'toastPriority' };

  // Adds the domain to the first enabled filter of that type (a new one is created when there is none).
  async function addToFilter(type, rule) {
    const st = SUB.normalizeSettings(await api.storage.local.get(SUB.DEFAULTS), I.t);
    const res = SUB.addRuleToType(st.filters, type, rule, I.t(TYPE_NAME[type]));
    await api.storage.local.set({ filters: st.filters });
    const msg = I.t(TYPE_TOAST[type], { host: rule, name: res.filter.name });
    if (!res.added) return toast(msg);
    toast(msg, async () => {
      const again = SUB.normalizeSettings(await api.storage.local.get(SUB.DEFAULTS), I.t);
      SUB.removeRuleFromFilter(again.filters, res.filter.id, rule, res.created);
      await api.storage.local.set({ filters: again.filters });
    });
  }

  function makeBtn(cls, text, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    b.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    b.addEventListener('mouseleave', scheduleHide);
    b.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const href = curEl && urlMap.get(curEl);
      const act = b.dataset.act;
      hideBtns();
      if (href) onClick(SUB.hostOf(href), act);
    });
    (document.body || document.documentElement).append(b);
    return b;
  }

  function getBtn() {
    if (!btn) btn = makeBtn('sub-btn', '×', (host, act) => addToFilter(act === 'allow' ? 'whitelist' : 'blacklist', host));
    return btn;
  }

  function getStar() {
    if (!star) star = makeBtn('sub-btn sub-star', '★', (host) => addToFilter('priority', host));
    return star;
  }

  function hideBtns() {
    if (btn) btn.style.display = 'none';
    if (star) star.style.display = 'none';
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideBtns, 250);
  }

  function showBtn(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 50 || r.height < 20 || r.bottom < 0 || r.top > innerHeight) return;
    clearTimeout(hideTimer);
    curEl = el;
    const state = el.getAttribute('data-sub-blocked'); // null | hide | ph | shown
    // × on a visible result; ✓ on a result that is only hidden because of a whitelist and was revealed
    let act = null;
    if (state === null) act = 'block';
    else if (state === 'shown' && reasonMap.get(el) === 'white') act = 'allow';
    // ★ only on visible results that are not prioritised yet
    const pri = priIndex.get(el);
    const showStar = state === null && (pri === undefined || pri < 0);
    const top = Math.max(4, Math.min(r.top + 4, innerHeight - 28)) + 'px';
    let x = Math.max(4, Math.min(r.right - 28, innerWidth - 28));
    if (act) {
      const b = getBtn();
      b.dataset.act = act;
      b.className = 'sub-btn' + (act === 'allow' ? ' sub-allow' : '');
      b.textContent = act === 'allow' ? '✓' : '×';
      b.title = I.t(act === 'allow' ? 'allowTip' : 'blockTip');
      b.style.display = 'block';
      b.style.top = top;
      b.style.left = x + 'px';
      x -= 26;
    } else if (btn) {
      btn.style.display = 'none';
    }
    if (showStar) {
      const st = getStar();
      st.dataset.act = 'priority';
      st.title = I.t('starTip');
      st.style.display = 'block';
      st.style.top = top;
      st.style.left = Math.max(4, x) + 'px';
    } else if (star) {
      star.style.display = 'none';
    }
  }

  function onMouseOver(e) {
    if (!active() || !settings.showButton) return;
    for (let n = e.target; n && n.nodeType === 1; n = n.parentElement) {
      if (urlMap.has(n)) {
        showBtn(n);
        return;
      }
    }
    if (e.target !== btn && e.target !== star) scheduleHide();
  }

  /* ---------- start ---------- */

  function startObserver() {
    const mo = new MutationObserver(schedule);
    const go = () =>
      mo.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-sub-blocked', 'href', 'class'] // re-render / link rewrite by the page
      });
    if (document.documentElement) {
      go();
      return;
    }
    // very early start: wait until the <html> element exists
    const waiter = new MutationObserver(() => {
      if (document.documentElement) {
        waiter.disconnect();
        go();
        schedule();
      }
    });
    waiter.observe(document, { childList: true });
  }

  async function main() {
    try {
      await load();
    } catch (err) {
      return;
    }
    engineKey = SUB.detectEngine(location.hostname, settings.searxngHosts);
    if (!engineKey) {
      await domReady();
      if (SUB.looksLikeSearxng(document)) engineKey = 'searxng';
    }
    if (!engineKey) return;
    kind = SUB.pageKind(engineKey, location) || 'web'; // image-search pages use tile logic below

    api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.type === 'sub:stats') {
        sendResponse({
          name: SUB.ENGINES[engineKey].name,
          active: active(),
          blocked: blocked.size,
          total: lastTotal,
          unresolved: lastUnresolved
        });
      }
    });

    api.storage.onChanged.addListener((_changes, area) => {
      if (area === 'local') reload();
    });

    document.addEventListener('mouseover', onMouseOver, { passive: true });
    document.addEventListener('scroll', hideBtns, { passive: true, capture: true });

    startObserver();
    scan();
    domReady().then(scan);
    window.addEventListener('load', scan, { once: true });
    window.addEventListener('pageshow', scan);
    // safety net for pages that finish rendering late (hydration, streamed chunks, instant navigation)
    for (const ms of [300, 1000, 2500, 5000, 10000]) setTimeout(schedule, ms);
  }

  main();
})();
