/* common.js — shared settings, engine definitions, URL rule matcher and the named-filter model. */
(function (root) {
  'use strict';

  const TYPES = ['blacklist', 'whitelist', 'priority', 'text'];

  const BASE_DEFAULTS = {
    enabled: true,
    filters: null, // [{ id, name, type, enabled, rules }]  (null = not created yet -> migrated from legacy keys)
    mode: 'hide', // 'hide' | 'placeholder'
    showButton: true,
    priorityHighlight: true,
    lang: 'auto', // 'auto' | 'en' | 'ja' | 'zh_CN'
    engines: {
      google: true,
      duckduckgo: true,
      brave: true,
      bing: true,
      searxng: true,
      startpage: true
    },
    searxngHosts: '',
    domainMap: '', // "old.example.com new.example.com" per line: results whose URL/host belongs to
    // an old domain are treated (and displayed) as the new domain — for sites that moved domains.
    proxyBase: 'https://cors.l-ituki8000.workers.dev/?raw=', // CORS proxy used to fetch filter txt files from a URL
    // legacy (v1.0 – v1.2): read only, used to build the first set of filters
    rules: '',
    whitelist: '',
    priority: '',
    listMode: 'blacklist'
  };

  // defaults.js (loaded before this file) may define SUB_BUNDLED: the author's own "standard settings".
  // They replace the built-in defaults, so a fresh install (or "reset to defaults") starts from them.
  const BUNDLED = root.SUB_BUNDLED && typeof root.SUB_BUNDLED === 'object' ? root.SUB_BUNDLED : {};
  const DEFAULTS = { ...BASE_DEFAULTS };
  for (const k of Object.keys(BASE_DEFAULTS)) {
    if (!(k in BUNDLED) || BUNDLED[k] === undefined) continue;
    if (k === 'engines' && BUNDLED.engines && typeof BUNDLED.engines === 'object')
      DEFAULTS.engines = { ...BASE_DEFAULTS.engines, ...BUNDLED.engines };
    else if (k !== 'engines') DEFAULTS[k] = BUNDLED[k];
  }
  // keys that make up the exportable / bundle-able settings
  const EXPORT_KEYS = ['enabled', 'filters', 'mode', 'showButton', 'priorityHighlight', 'lang', 'engines', 'searxngHosts', 'domainMap', 'proxyBase'];
  // Engine markup changes from time to time. Fix selectors here.
  //   results : selector (or list of selectors; the first one that matches something wins) for one result block
  //   inner   : if a block contains several of these, treat each one as a result
  //   links   : selectors tried in order to find the result's main link
  //   cite    : fallback when the engine hides the real link (e.g. Brave /go/ or Google /goto/
  //             opaque redirects): the domain is read from this text (breadcrumbToURL)
  //   anchors / anchorRoot : last resort when no result selector matches — find result blocks from their title links
  const ENGINES = {
    google: {
      name: 'Google',
      hostRe: /^(www\.)?google\.[a-z.]{2,}$/,
      results: ['.vt6azd:not(.g-blk), .Ww4FFb', '#rso .MjjYud, #rso div.g, #search div.g'],
      inner: '.vt6azd:not(.g-blk), div.g',
      links: [
        '.yuRUbf a[href^="http"]',
        '.xe8e1b a[href^="http"]',
        'a:has(> h3)',
        'a:has(h3)',
        'a[href^="http"]',
        'a[href^="/url"]'
      ],
      cite: 'cite',
      anchors: 'a:has(> h3), a:has(h3)',
      anchorRoot: '#rso, #search, #main'
    },
    duckduckgo: {
      name: 'DuckDuckGo',
      hostRe: /^(www\.|html\.)?duckduckgo\.com$/,
      results: [
        'article[data-testid="result"], li[data-layout="organic"], .result.results_links:not(.result--ad), .web-result',
        '[data-testid="web-vertical"] li:has(> article:not([data-testid="ad"]))',
        '.result:not(.result--ad)'
      ],
      links: [
        'a[data-testid="result-title-a"]',
        'h2 > a[href]',
        'a.result__a',
        'a[href^="http"]',
        'a[href*="uddg="]'
      ]
    },
    brave: {
      name: 'Brave Search',
      hostRe: /^(safe\.)?search\.brave\.com$/,
      results: ['.snippet[data-type="web"]', '#results div.snippet[data-type], #results div.snippet[data-pos]'],
      links: ['a[href^="http"]'],
      // Brave replaces the link with an opaque /go/ redirect, so the breadcrumb is the only source of the domain
      cite: 'cite.snippet-url'
    },
    bing: {
      name: 'Bing',
      hostRe: /^(www\.|cn\.)?bing\.com$/,
      results: ['#b_results > li.b_algo', 'li.b_algo'],
      links: ['h2 > a[href]', 'a.tilk[href]', 'a[href^="http"]'],
      cite: 'cite'
    },
    searxng: {
      name: 'SearXNG',
      hostRe: null, // any instance: detected from the page (or the custom host list)
      results: ['article.result'],
      links: ['a.url_header', 'h3 a[href]', 'a[href^="http"]']
    },
    startpage: {
      name: 'Startpage',
      hostRe: /^(www\.)?startpage\.com$/,
      results: [':is(.w-gl, .w-bg) > .result', '.result, .w-gl__result'],
      links: ['.result-link', 'a.result-title', 'a.w-gl__result-title', 'a[href^="http"]'],
      cite: '.wgl-display-url' // sponsored results link to /clev tracking redirects
    }
  };

  // Image-search pages (Google "Images" tab, Bing /images, DDG iax=images, SearXNG category
  // images, Brave /images). Same filters apply, but the URL of a tile is the *source page* of
  // the image (what a domain rule should match), the image-file URL is the secondary URL.
  //   tiles   : selector for one image tile
  //   page    : selectors tried in order to find the source-page URL of the tile
  //   pageAttr: attributes read from the TILE (data-* holding the source URL)
  //   file    : selectors holding the image-file URL / JSON attribute with it
  //   attrJSON: anchor attribute containing JSON {murl, purl} (Bing)
  //   cite    : text shown with the tile (domain) — last-resort URL source
  //   roots   : container the priority move re-orders inside
  const IMAGE_ENGINES = {
    google: {
      tiles: ['[data-lpage]:not(.g-blk)', '.isv-r', 'div.islrf'],
      page: ['a.VFACy', 'a.iusc'],
      pageAttr: ['data-lpage'],
      file: ['a.iusc'],
      fileAttr: ['data-lurl'],
      cite: '.fxgdke',
      roots: ['#islrg, #rg_s, #search']
    },
    bing: {
      tiles: ['div.iuscp'],
      page: [],
      pageAttr: [],
      file: ['a.iusc'],
      fileAttr: [],
      attrJSON: 'm', // a.iusc m='{"murl":"<image file>","purl":"<source page>","t":"title"}'
      cite: null,
      roots: ['.dgControl_list, .img-control']
    },
    duckduckgo: {
      tiles: ['li.tile--img', '.zci__images .tile'],
      page: ['a.tile--img__sub', 'a.result__a'],
      pageAttr: ['data-id'],
      file: ['a.tile--img'],
      fileAttr: [],
      cite: '.tile--img__source',
      roots: ['#tiles, .zci__images']
    },
    brave: {
      tiles: ['a[href^="/images?"]'],
      page: [],
      pageAttr: [],
      file: ['img'],
      fileAttr: ['src'],
      cite: '.source, .snippet-url',
      roots: ['#results, .image-results']
    },
    searxng: {
      tiles: ['article.result-images'],
      page: ['a.result-images-source', '.result-images-labels p.result-url a'],
      pageAttr: [],
      file: ['a[href^="http"]'],
      fileAttr: [],
      cite: 'span.source',
      roots: ['#urls, #results']
    },
    startpage: {
      tiles: ['.image-container', '.w-gl__image-result'],
      page: ['a[href^="http"]'],
      pageAttr: ['data-url'],
      file: ['img'],
      fileAttr: ['src'],
      cite: '.image-source',
      roots: ['#results-layout, .image-results']
    }
  };

  // Which kind of results page is this? (web results vs image results)
  function pageKind(key, location) {
    const s = location ? location.search || '' : '';
    const p = location ? location.pathname || '' : '';
    const h = location ? location.hash || '' : '';
    switch (key) {
      case 'google': return /(udm=2|tbm=isch)/.test(s) ? 'images' : 'web';
      case 'bing': return /\/images\/search/.test(p) ? 'images' : 'web';
      case 'duckduckgo': return /(iax=images|iar=images)/.test(s) || /images/.test(h) ? 'images' : 'web';
      case 'brave': return /\/images/.test(p) ? 'images' : 'web';
      case 'searxng': return /(categories=images|category_images|category=images)/.test(s) ? 'images' : 'web';
      case 'startpage': return /cat=images/.test(s) ? 'images' : 'web';
      default: return 'web';
    }
  }

  // Extract the URLs of one image tile. Returns { url: sourcePage|null, file: imageFile|null }.
  // `url` is what domain/path rules match; `file` is the image file (CDN host).
  function imageTileURLs(tile, cfg) {
    const out = { url: null, file: null };
    if (!tile || !cfg) return out;
    const pick = (sel, attrs) => {
      for (const s of sel || []) {
        let els;
        try {
          els = Array.from(tile.querySelectorAll(s));
        } catch (err) {
          continue;
        }
        for (const el of els) {
          for (const a of attrs || []) {
            const v = el.getAttribute && el.getAttribute(a);
            if (v && /^https?:\/\//i.test(v)) return v;
          }
        }
      }
      return null;
    };
    out.url = pick(cfg.page, cfg.pageAttr);
    if (!out.url && cfg.attrJSON) {
      // Bing-style: a.iusc m='{"purl": source page, "murl": image file}'
      let anchors;
      try {
        anchors = Array.from(tile.querySelectorAll(cfg.file.join(',')));
      } catch (err) {
        anchors = [];
      }
      for (const a of anchors) {
        const raw = a.getAttribute(cfg.attrJSON);
        if (!raw) continue;
        try {
          const data = JSON.parse(raw);
          if (data.purl && /^https?:\/\//i.test(data.purl)) {
            out.url = data.purl;
            if (data.murl && /^https?:\/\//i.test(data.murl)) out.file = data.murl;
            return out;
          }
          if (data.murl && /^https?:\/\//i.test(data.murl)) out.file = data.murl;
        } catch (err) {
          /* ignore */
        }
      }
    }
    if (!out.url && cfg.pageAttr && cfg.pageAttr.length) {
      for (const a of cfg.pageAttr) {
        const v = tile.getAttribute && tile.getAttribute(a);
        if (v && /^https?:\/\//i.test(v)) { out.url = v; break; }
      }
    }
    if (!out.file) out.file = pick(cfg.file, cfg.fileAttr);
    return out;
  }

  /* ---------- rule matching ---------- */

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Returns a function (info) => boolean, or throws if the rule is invalid.
  function compileRule(line) {
    const m = line.match(/^\/(.+)\/([a-z]*)$/i);
    if (m) {
      const flags = m[2].replace(/[gy]/g, '') + (/i/.test(m[2]) ? '' : 'i');
      const re = new RegExp(m[1], flags);
      return (info) => re.test(info.full);
    }

    let r = line
      .replace(/^(\*|[a-z][a-z0-9+.-]*):\/\//i, '')
      .replace(/#.*$/, '')
      .trim()
      .toLowerCase();
    r = r.replace(/^www\./, '').replace(/\/+$/, '');
    if (!r || /\s/.test(r)) throw new Error('invalid rule');

    const cut = r.search(/[\/?]/);
    let hostPart = cut === -1 ? r : r.slice(0, cut);
    const rest = cut === -1 ? '' : r.slice(cut);
    if (/[^\x00-\x7f]/.test(hostPart) && !hostPart.includes('*')) {
      hostPart = new URL('http://' + hostPart).hostname; // IDN -> punycode
    }
    r = hostPart + rest;

    const src = r.split('*').map(escapeRe).join('.*');
    const prefix = r.startsWith('*') ? '' : '(?:[^/?#]*\\.)?';
    const tail = r.endsWith('*') ? '' : '(?:[/?#]|$)';
    const re = new RegExp('^' + prefix + src + tail, 'i');
    return (info) => re.test(info.key);
  }

  function parseRules(text) {
    const include = [];
    const exclude = [];
    const errors = [];
    String(text || '')
      .split(/\r?\n/)
      .forEach((raw, i) => {
        let line = raw.trim();
        if (!line || line.startsWith('#') || line.startsWith('!')) return;
        let target = include;
        if (line.startsWith('@@')) {
          target = exclude;
          line = line.slice(2).trim();
          if (!line) return;
        }
        try {
          target.push({ raw: line, test: compileRule(line) });
        } catch (e) {
          errors.push({ line: i + 1, text: raw });
        }
      });
    return { include, exclude, errors };
  }

  function hostOf(href) {
    try {
      return new URL(href).hostname.toLowerCase().replace(/^www\./, '');
    } catch (e) {
      return '';
    }
  }

  function urlInfo(href) {
    let u;
    try {
      u = new URL(href);
    } catch (e) {
      return null;
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    return { full: u.href, key: (host + u.pathname + u.search).toLowerCase() };
  }

  // Returns the matching rule text if the URL matches, otherwise null. Exceptions (@@) cancel a match.
  function matchUrl(parsed, href) {
    const info = urlInfo(href);
    if (!info) return null;
    for (const ex of parsed.exclude) if (ex.test(info)) return null;
    for (const inc of parsed.include) if (inc.test(info)) return inc.raw;
    return null;
  }

  // Index (line order) of the first include rule that matches, or -1.
  function matchIndex(parsed, href) {
    const info = urlInfo(href);
    if (!info) return -1;
    for (const ex of parsed.exclude) if (ex.test(info)) return -1;
    for (let i = 0; i < parsed.include.length; i++) if (parsed.include[i].test(info)) return i;
    return -1;
  }

  // Unwraps search-engine redirect links (/url?q=…, /l/?uddg=…, /clck/jsredir?url=…, /goto?url=…).
  function resolveTarget(href, base) {
    let u;
    try {
      u = new URL(href, base);
    } catch (e) {
      return null;
    }
    // Bing: /ck/a?...&u=a1<base64url of the real URL>
    if (u.pathname === '/ck/a') {
      const v = u.searchParams.get('u');
      if (v && /^a1/.test(v)) {
        try {
          const b64 = v.slice(2).replace(/-/g, '+').replace(/_/g, '/');
          const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
          const url = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
          if (/^https?:\/\//i.test(url)) return url;
        } catch (e) {}
      }
    }
    if (/^\/(url|l\/?|clck\/jsredir|goto)$/.test(u.pathname)) {
      for (const k of ['url', 'q', 'uddg', 'u']) {
        const v = u.searchParams.get(k);
        if (v && /^https?:\/\//i.test(v)) return v;
        if (v && k === 'url' && /^\/(?!\/)/.test(v)) return v; // "/goto?url=/path" relative target
      }
    }
    return u.href;
  }

  // "example.com › path" -> "https://example.com/"  (used when an engine hides the real link)
  function domainToURL(text) {
    const m = /(?:[\p{L}\p{N}][\p{L}\p{N}_-]*\.)+\p{L}{2,}/u.exec(String(text || ''));
    if (!m) return null;
    try {
      return new URL('https://' + m[0] + '/').href;
    } catch (e) {
      return null;
    }
  }

  /* ---------- text (substring) rules — the "text" filter type (beta) ---------- */

  // One line of a text filter. The whole line is one literal string (case-insensitive,
  // surrounding quotes are stripped, `#`/`!` comments and `@@` exceptions work as usual).
  // Lines between slashes ("/foo/") are one regex tested against the corpus.
  function parseTextRules(text) {
    const include = [];
    const exclude = [];
    const errors = [];
    String(text || '')
      .split(/\r?\n/)
      .forEach((raw, i) => {
        let line = raw.trim();
        if (!line || line.startsWith('#') || line.startsWith('!')) return;
        let target = include;
        if (line.startsWith('@@')) {
          target = exclude;
          line = line.slice(2).trim();
          if (!line) return;
        }
        const m = line.match(/^\/(.+)\/([a-z]*)$/i);
        if (m) {
          try {
            const flags = m[2].replace(/[gy]/g, '') + (/i/.test(m[2]) ? '' : 'i');
            const re = new RegExp(m[1], flags);
            target.push({ raw: line, test: (corpus) => re.test(corpus) });
          } catch (e) {
            errors.push({ line: i + 1, text: raw });
          }
          return;
        }
        line = line.replace(/^["'“”]+|["'“”]+$/g, '');
        if (line) target.push({ raw: line, test: (corpus) => corpus.includes(line.toLowerCase()) });
        else errors.push({ line: i + 1, text: raw });
      });
    return { include, exclude, errors };
  }

  // "example.com › blog › post" -> "https://example.com/blog/post" (Google/Brave breadcrumb).
  function breadcrumbToURL(text) {
    const parts = String(text || '')
      .replace(/\u203a/g, '›') // single right-pointing angle quote (other variants below)
      .split('›')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return null;
    let host = parts[0].replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (!/\./.test(host) || /\s/.test(host)) return null; // not "example.com": not a host
    try {
      host = new URL('http://' + host).hostname; // IDN -> punycode, validates the host
    } catch (e) {
      return null;
    }
    const rest = parts.slice(1)
      .map((p) => p.replace(/\s*\.{2,}\s*$/, '').trim()) // Google truncates paths with "i..."
      .filter(Boolean)
      .map((p) => p.replace(/\s+/g, '-'))
      .join('/');
    try {
      return new URL('https://' + host + (rest ? '/' + rest : '') + '/').href;
    } catch (e) {
      return null;
    }
  }

  // -> { hide, reason: 'black' | 'white' | 'text' | null, hit: filter name | null, pri: rank (>= 0) or -1 }
  //   blacklist filters (union): hide what matches.
  //   whitelist filters (union, only while at least one is on): hide what matches none of them.
  //   priority filters: rank by filter order, then by rule line. They override all of the above.
  //   text filters (beta, union): hide a result when a string appears in its domain, site name
  //   or text snippet. They run AFTER the whitelist, so a whitelist match still shows the result.
  //   corpus (optional): lower-cased "domain site-name text" the text rules are tested against.
  function evaluate(c, href, corpus) {
    // priority filters win over everything: a result that matches one is always shown
    let offset = 0;
    for (const p of c.pri) {
      const ix = matchIndex(p.parsed, href);
      if (ix >= 0) return { hide: false, reason: null, hit: p.f.name, pri: offset + ix };
      offset += p.parsed.include.length;
    }
    for (const b of c.black) {
      if (matchUrl(b.parsed, href)) return { hide: true, reason: 'black', hit: b.f.name, pri: -1 };
    }
    if (c.white.length) {
      // a whitelist match keeps the result visible: text filters are weaker than whitelists
      if (c.white.some((w) => matchUrl(w.parsed, href))) return { hide: false, reason: null, hit: null, pri: -1 };
      return { hide: true, reason: 'white', hit: null, pri: -1 };
    }
    if (corpus != null) {
      // exception (@@) lines cancel every text match of the same filter
      for (const t of c.text) {
        if (t.parsed.exclude.some((ex) => ex.test(corpus))) continue;
        if (t.parsed.include.some((inc) => inc.test(corpus))) return { hide: true, reason: 'text', hit: t.f.name, pri: -1 };
      }
    }
    return { hide: false, reason: null, hit: null, pri: -1 };
  }

  function detectEngine(hostname, customHosts) {
    const h = String(hostname).toLowerCase();
    for (const k of Object.keys(ENGINES)) {
      const e = ENGINES[k];
      if (e.hostRe && e.hostRe.test(h)) return k;
    }
    const list = String(customHosts || '')
      .split(/[\s,]+/)
      .map((x) => x.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[\/:].*$/, ''))
      .filter(Boolean);
    return list.includes(h) ? 'searxng' : null;
  }

  function looksLikeSearxng(doc) {
    const g = doc.querySelector('meta[name="generator"]');
    if (g && /searx/i.test(g.getAttribute('content') || '')) return true;
    return !!doc.querySelector('#results article.result, #main_results article.result, #urls article.result');
  }

  /* ---------- domain migration mapping ---------- */

  // "old.example.com new.example.com" per line (whitespace or "=" separates the two). "#" and
  // "!" start comments. The old host is suffix-matched against the URL host (sub-domains map
  // too: blog.old.com -> blog.new.com), and only the matching suffix is replaced.
  function parseDomainMap(text) {
    const pairs = [];
    for (const raw of String(text || '').split(/\r?\n/)) {
      let line = raw.trim();
      if (!line || line.startsWith('#') || line.startsWith('!')) continue;
      const m = line.match(/^([a-z0-9*.-]+)\s*(?:=|->|→|,|\s)\s*([a-z0-9*.-]+)$/i);
      if (!m) continue;
      const oldH = m[1].toLowerCase().replace(/^www\./, '');
      const newH = m[2].toLowerCase().replace(/^www\./, '');
      if (!oldH || !newH || oldH === newH) continue;
      pairs.push([oldH, newH]);
    }
    return pairs;
  }

  // longest-suffix host replacement: maps the host (and thus the URL) of a result whose site
  // moved to a new domain. Returns { href, host, changed } — the rewritten URL (or the
  // original when nothing matches) plus the host to display and whether it changed.
  function mapDomainURL(href, pairs) {
    const fall = () => ({ href, host: hostOf(href), changed: false });
    if (!pairs || !pairs.length || !href) return href ? fall() : { href: '', host: '', changed: false };
    let u;
    try {
      u = new URL(href);
    } catch (err) {
      return fall();
    }
    const host = u.hostname.toLowerCase();
    let best = null; // [oldH, newH, index-of-matched-suffix]
    for (const pair of pairs) {
      const oldH = pair[0];
      if (host === oldH || host.endsWith('.' + oldH)) {
        const ix = host.length - oldH.length; // start of the matched suffix
        if (!best || ix < best[2]) best = [oldH, pair[1], ix];
      }
    }
    if (!best) return fall();
    u.hostname = host.slice(0, best[2]) + best[1]; // keep sub-domain prefixes, replace the suffix
    return { href: u.href, host: u.hostname.toLowerCase(), changed: true };
  }

  /* ---------- named filters ---------- */

  function newId() {
    return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function sanitizeFilter(f) {
    if (!f || typeof f !== 'object') return null;
    return {
      id: typeof f.id === 'string' && f.id ? f.id : newId(),
      name: typeof f.name === 'string' ? f.name : '',
      type: TYPES.includes(f.type) ? f.type : 'blacklist',
      enabled: f.enabled !== false,
      rules: typeof f.rules === 'string' ? f.rules : '',
      sourceUrl: typeof f.sourceUrl === 'string' ? f.sourceUrl.trim() : '',
      lastSync: Number.isFinite(f.lastSync) ? f.lastSync : 0
    };
  }

  // Builds the first set of filters from the single lists used by v1.0 – v1.2 (stable ids, so every
  // context that migrates in memory agrees until one of them persists the result).
  function migrateFilters(s, t) {
    const name = (k) => (typeof t === 'function' ? t(k) : k);
    const out = [];
    if (s.rules && String(s.rules).trim())
      out.push({ id: 'legacy-black', name: name('typeBlack'), type: 'blacklist', enabled: s.listMode !== 'whitelist', rules: s.rules });
    if (s.whitelist && String(s.whitelist).trim())
      out.push({ id: 'legacy-white', name: name('typeWhite'), type: 'whitelist', enabled: s.listMode === 'whitelist', rules: s.whitelist });
    if (s.priority && String(s.priority).trim())
      out.push({ id: 'legacy-priority', name: name('typePri'), type: 'priority', enabled: true, rules: s.priority });
    return out;
  }

  // stored settings (possibly old) -> settings with a valid `filters` array
  function normalizeSettings(s, t) {
    s = s || {};
    const out = { ...DEFAULTS, ...s, engines: { ...DEFAULTS.engines, ...(s.engines || {}) } };
    const legacy = migrateFilters(s, t);
    if (Array.isArray(s.filters)) out.filters = s.filters.map(sanitizeFilter).filter(Boolean);
    else if (legacy.length) out.filters = legacy;
    else if (Array.isArray(DEFAULTS.filters)) out.filters = DEFAULTS.filters.map(sanitizeFilter).filter(Boolean);
    else out.filters = [];
    return out;
  }

  function compileFilters(filters) {
    const c = { black: [], white: [], pri: [], text: [] };
    for (const f of filters || []) {
      if (!f.enabled) continue;
      if (f.type === 'text') {
        const parsed = parseTextRules(f.rules);
        if (parsed.include.length) c.text.push({ f, parsed });
        continue; // text rules are substrings, not URL rules
      }
      const parsed = parseRules(f.rules);
      if (f.type === 'blacklist') c.black.push({ f, parsed });
      else if (f.type === 'whitelist') {
        if (parsed.include.length) c.white.push({ f, parsed }); // an empty whitelist must not hide everything
      } else if (f.type === 'priority') c.pri.push({ f, parsed });
    }
    return c;
  }

  // Adds `rule` to the first enabled filter of `type` (creating one if needed). Mutates `filters`.
  function addRuleToType(filters, type, rule, newName) {
    let f = filters.find((x) => x.type === type && x.enabled);
    let created = false;
    if (!f) {
      f = { id: newId(), name: newName, type, enabled: true, rules: '' };
      filters.push(f);
      created = true;
    }
    return { ...addRuleToFilter(f, rule), filter: f, created };
  }

  function addRuleToFilter(f, rule) {
    const lines = f.rules.split(/\r?\n/).map((x) => x.trim());
    if (lines.includes(rule)) return { added: false };
    const base = f.rules.replace(/\s+$/, '');
    f.rules = (base ? base + '\n' : '') + rule + '\n';
    return { added: true };
  }

  // Undo of addRuleToType / addRuleToFilter. A filter we created and that is empty again is removed.
  function removeRuleFromFilter(filters, id, rule, dropIfEmpty) {
    const i = filters.findIndex((x) => x.id === id);
    if (i < 0) return filters;
    const f = filters[i];
    f.rules = f.rules
      .split(/\r?\n/)
      .filter((x) => x.trim() !== rule)
      .join('\n');
    if (dropIfEmpty && !f.rules.trim()) filters.splice(i, 1);
    return filters;
  }

  /* ---------- fetching rules from a URL (diff) ---------- */

  // Lines that carry a rule (trimmed, no blanks, no comments).
  function ruleLines(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter((x) => x && !x.startsWith('#') && !x.startsWith('!'));
  }

  // Compares a filter's current rules with the fetched text.
  //   added     : lines only in the remote text (in remote order)
  //   localOnly : lines only here
  //   same      : number of lines in both
  function diffRules(local, remote) {
    const l = ruleLines(local);
    const r = ruleLines(remote);
    const ls = new Set(l);
    const rs = new Set(r);
    const added = [];
    const seen = new Set();
    for (const x of r) if (!ls.has(x) && !seen.has(x)) { seen.add(x); added.push(x); }
    const localOnly = [...new Set(l)].filter((x) => !rs.has(x));
    const same = [...new Set(l)].filter((x) => rs.has(x)).length;
    return { added, localOnly, same };
  }

  // Appends the diff's new lines to the rules text.
  function applyAdded(rules, added) {
    if (!added.length) return rules;
    const base = String(rules || '').replace(/\s+$/, '');
    return (base ? base + '\n' : '') + added.join('\n') + '\n';
  }

  // https://proxy/?raw= + https://example.pages.dev/list.txt
  function buildProxyUrl(proxyBase, url) {
    url = String(url || '').trim();
    if (!/^https?:\/\//i.test(url)) throw new Error('invalid url');
    const base = String(proxyBase || '').trim();
    if (!base) return url; // no proxy: fetch directly
    if (url.startsWith(base)) return url; // already wrapped
    return base + (/[?&#]/.test(url) ? encodeURIComponent(url) : url);
  }

  /* ---------- export of the author's settings ---------- */

  // Only the settings that make sense as "standard settings" (no sync timestamps).
  function exportSettings(s) {
    const n = normalizeSettings(s);
    const out = {};
    for (const k of EXPORT_KEYS) out[k] = n[k];
    out.filters = n.filters.map((f) => {
      const o = { id: f.id, name: f.name, type: f.type, enabled: f.enabled, rules: f.rules };
      if (f.sourceUrl) o.sourceUrl = f.sourceUrl;
      return o;
    });
    return out;
  }

  // The text of defaults.js that embeds these settings into the extension.
  function bundledJs(s) {
    return (
      '/* defaults.js — standard settings built into the extension (generated by the options page). */\n' +
      'globalThis.SUB_BUNDLED = ' + JSON.stringify(exportSettings(s), null, 2) + ';\n'
    );
  }

  // Everything the extension consists of (used by the "build package" export).
  const PACKAGE_FILES = [
    'manifest.json', 'defaults.js', 'common.js', 'i18n.js', 'content.js', 'content.css', 'zip.js',
    'popup.html', 'popup.js', 'options.html', 'options.js', 'ui.css', 'README.md',
    'icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png',
    '_locales/en/messages.json', '_locales/ja/messages.json', '_locales/zh_CN/messages.json'
  ];

  const api = {
    BUNDLED,
    EXPORT_KEYS,
    PACKAGE_FILES,
    ruleLines,
    diffRules,
    applyAdded,
    buildProxyUrl,
    exportSettings,
    bundledJs,
    TYPES,
    DEFAULTS,
    ENGINES,
    IMAGE_ENGINES,
    pageKind,
    imageTileURLs,
    parseRules,
    parseTextRules,
    matchUrl,
    matchIndex,
    resolveTarget,
    domainToURL,
    breadcrumbToURL,
    hostOf,
    detectEngine,
    looksLikeSearxng,
    parseDomainMap,
    mapDomainURL,
    newId,
    sanitizeFilter,
    normalizeSettings,
    compileFilters,
    evaluate,
    addRuleToType,
    addRuleToFilter,
    removeRuleFromFilter
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SUB = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
