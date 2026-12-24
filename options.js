(async () => {
  'use strict';
  const api = globalThis.chrome;
  const SUB = globalThis.SUB;
  const I = globalThis.SUB_I18N;
  const $ = (id) => document.getElementById(id);

  const stored = await api.storage.local.get(SUB.DEFAULTS);
  I.setLang(stored.lang);
  const s = SUB.normalizeSettings(stored, I.t);

  // first run after the update: persist the filters migrated from the old single lists
  if (!Array.isArray(stored.filters)) await api.storage.local.set({ filters: s.filters });

  let flashTimer = 0;
  function flash(text) {
    $('status').textContent = text || I.t('saved');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => ($('status').textContent = ''), 1800);
  }

  async function put(patch) {
    Object.assign(s, patch);
    await api.storage.local.set(patch);
    flash();
  }

  const timers = {};
  function putDebounced(key, fn) {
    clearTimeout(timers[key]);
    timers[key] = setTimeout(fn, 500);
  }

  const saveFilters = () => put({ filters: s.filters });
  const TYPE_LABEL = { blacklist: 'typeBlack', whitelist: 'typeWhite', priority: 'typePri', text: 'typeText' };
  const TYPE_HINT = { blacklist: 'hintBlack', whitelist: 'hintWhite', priority: 'hintPri', text: 'hintText' };

  /* ---------- filter cards ---------- */

  function ruleInfo(card, f) {
    const parsed = f.type === 'text' ? SUB.parseTextRules(f.rules) : SUB.parseRules(f.rules);
    card.querySelector('.count').textContent = I.t('ruleCount', { n: parsed.include.length + parsed.exclude.length });
    card.querySelector('.errs').textContent = parsed.errors.length
      ? I.t('invalidLines', { lines: parsed.errors.map((e) => e.line).join(', ') })
      : '';
  }

  function download(name, text, mime) {
    const blob = new Blob([text], { type: mime + ';charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    e.append(...kids);
    return e;
  }

  function buildCard(f, index) {
    const card = el('div', { className: 'fcard ' + f.type + (f.enabled ? '' : ' off') });
    card.dataset.id = f.id;

    const en = el('input', { type: 'checkbox', className: 'switch fen', checked: f.enabled });
    const name = el('input', { type: 'text', className: 'fname', value: f.name, placeholder: I.t('filterNamePh') });
    const type = el('select', { className: 'ftype' });
    for (const t of SUB.TYPES) type.append(el('option', { value: t, textContent: I.t(TYPE_LABEL[t]), selected: t === f.type }));
    const up = el('button', { className: 'icon', textContent: '↑', title: I.t('moveUp'), disabled: index === 0 });
    const down = el('button', { className: 'icon', textContent: '↓', title: I.t('moveDown'), disabled: index === s.filters.length - 1 });
    const del = el('button', { className: 'icon danger', textContent: '🗑', title: I.t('deleteFilter') });
    const head = el('div', { className: 'fhead' }, en, name, type, up, down, del);

    const hint = el('div', { className: 'muted fhint', textContent: I.t(TYPE_HINT[f.type]) });
    const txt = el('textarea', { className: 'txt', rows: 7, spellcheck: false, value: f.rules, placeholder: I.t('rulesPh') });
    txt.setAttribute('wrap', 'off');
    const imp = el('button', { textContent: I.t('importBtn') });
    const exp = el('button', { textContent: I.t('exportBtn') });
    const file = el('input', { type: 'file', accept: '.txt,text/plain', hidden: true });
    const tools = el('div', { className: 'toolbar' }, imp, exp, el('span', { className: 'grow' }), el('span', { className: 'muted count' }));
    const errs = el('div', { className: 'error errs' });
    const src = el('input', { type: 'text', className: 'fsrc', value: f.sourceUrl || '', placeholder: I.t('srcPh'), spellcheck: false });
    const fetchBtn = el('button', { className: 'fetchbtn', textContent: I.t('srcFetch') });
    const synced = el('span', { className: 'muted synced', textContent: f.lastSync ? I.t('srcSynced', { time: new Date(f.lastSync).toLocaleString() }) : '' });
    const srcRow = el('div', { className: 'srcrow' }, el('span', { className: 'muted', textContent: I.t('srcLabel') }), src, fetchBtn);
    const diffBox = el('div', { className: 'diffbox', hidden: true });
    card.append(head, hint, srcRow, synced, diffBox, txt, tools, errs, file);
    ruleInfo(card, f);

    const cur = () => s.filters.find((x) => x.id === f.id);

    en.addEventListener('change', () => {
      cur().enabled = en.checked;
      card.classList.toggle('off', !en.checked);
      saveFilters();
    });
    name.addEventListener('input', () => {
      cur().name = name.value;
      putDebounced('n' + f.id, saveFilters);
    });
    type.addEventListener('change', () => {
      cur().type = type.value;
      card.className = 'fcard ' + type.value + (cur().enabled ? '' : ' off');
      hint.textContent = I.t(TYPE_HINT[type.value]);
      saveFilters();
    });
    txt.addEventListener('input', () => {
      cur().rules = txt.value;
      ruleInfo(card, cur());
      putDebounced('t' + f.id, saveFilters);
    });
    src.addEventListener('input', () => {
      cur().sourceUrl = src.value.trim();
      putDebounced('s' + f.id, saveFilters);
    });
    const closeDiff = () => { diffBox.hidden = true; diffBox.textContent = ''; };
    fetchBtn.addEventListener('click', async () => {
      const url = src.value.trim();
      if (!url) { src.focus(); return; }
      cur().sourceUrl = url;
      fetchBtn.disabled = true;
      fetchBtn.textContent = I.t('srcFetching');
      diffBox.hidden = false;
      diffBox.textContent = '';
      try {
        const remote = await fetchText(url);
        const d = SUB.diffRules(cur().rules, remote);
        cur().lastSync = Date.now();
        synced.textContent = I.t('srcSynced', { time: new Date(cur().lastSync).toLocaleString() });
        await saveFilters();
        const sum = el('div', { className: 'dsum', textContent: d.added.length ? I.t('srcSummary', { added: d.added.length, same: d.same, local: d.localOnly.length }) : I.t('srcNone', { same: d.same }) });
        diffBox.append(sum);
        if (d.added.length) {
          const pre = el('pre', { className: 'dlist', textContent: d.added.slice(0, 200).map((x) => '+ ' + x).join('\n') + (d.added.length > 200 ? '\n…' : '') });
          const add = el('button', { className: 'primary', textContent: I.t('srcAdd') });
          add.addEventListener('click', async () => {
            cur().rules = SUB.applyAdded(cur().rules, d.added);
            txt.value = cur().rules;
            ruleInfo(card, cur());
            await saveFilters();
            closeDiff();
            flash(I.t('srcAdded', { n: d.added.length }));
          });
          diffBox.append(pre, add);
        }
        if (d.added.length || d.localOnly.length) {
          const rep = el('button', { textContent: I.t('srcReplace') });
          rep.addEventListener('click', async () => {
            cur().rules = remote.replace(/\s+$/, '') + '\n';
            txt.value = cur().rules;
            ruleInfo(card, cur());
            await saveFilters();
            closeDiff();
            flash(I.t('srcReplaced'));
          });
          diffBox.append(rep);
        }
        const close = el('button', { textContent: I.t('srcClose') });
        close.addEventListener('click', closeDiff);
        diffBox.append(close);
      } catch (e) {
        diffBox.append(el('div', { className: 'error', textContent: I.t('srcError', { err: e.message || String(e) }) }));
      } finally {
        fetchBtn.disabled = false;
        fetchBtn.textContent = I.t('srcFetch');
      }
    });
    const move = async (d) => {
      const i = s.filters.findIndex((x) => x.id === f.id);
      const j = i + d;
      if (j < 0 || j >= s.filters.length) return;
      [s.filters[i], s.filters[j]] = [s.filters[j], s.filters[i]];
      await saveFilters();
      renderFilters();
    };
    up.addEventListener('click', () => move(-1));
    down.addEventListener('click', () => move(1));
    del.addEventListener('click', async () => {
      if (!confirm(I.t('confirmDelete', { name: cur().name || I.t(TYPE_LABEL[cur().type]) }))) return;
      s.filters = s.filters.filter((x) => x.id !== f.id);
      await saveFilters();
      renderFilters();
    });
    imp.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const fh = file.files[0];
      if (!fh) return;
      const have = new Set(cur().rules.split(/\r?\n/).map((x) => x.trim()));
      const fresh = (await fh.text())
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter((x) => x && !have.has(x));
      if (fresh.length) {
        const base = cur().rules.replace(/\s+$/, '');
        cur().rules = (base ? base + '\n' : '') + fresh.join('\n') + '\n';
        txt.value = cur().rules;
        ruleInfo(card, cur());
        await saveFilters();
      }
      flash(I.t('imported', { n: fresh.length }));
      file.value = '';
    });
    exp.addEventListener('click', () => download('serp-filter-' + (cur().name || cur().type).replace(/[^\p{L}\p{N}_-]+/gu, '_') + '.txt', cur().rules, 'text/plain'));
    return card;
  }

  // Fetches a txt file (through the CORS proxy when one is set). Rejects HTML pages and files over 1 MB.
  async function fetchText(url) {
    const full = SUB.buildProxyUrl(s.proxyBase, url);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch(full, { signal: ctl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      if (text.length > 1024 * 1024) throw new Error('file too large (> 1 MB)');
      if (/^\s*<(!doctype|html)/i.test(text)) throw new Error('HTML page, not a txt file');
      return text;
    } catch (e) {
      throw e.name === 'AbortError' ? new Error('timeout') : e;
    } finally {
      clearTimeout(timer);
    }
  }

  $('fromUrl').addEventListener('click', () => {
    $('urlForm').hidden = !$('urlForm').hidden;
    if (!$('urlForm').hidden) $('uUrl').focus();
  });
  $('uGo').addEventListener('click', async () => {
    const url = $('uUrl').value.trim();
    if (!url) return;
    $('uGo').disabled = true;
    try {
      const remote = await fetchText(url);
      const type = $('uType').value;
      const name = $('uName').value.trim() || url.replace(/^https?:\/\//, '').replace(/[?#].*$/, '').split('/').filter(Boolean).slice(-1)[0] || I.t(TYPE_LABEL[type]);
      s.filters.push({ id: SUB.newId(), name, type, enabled: true, rules: remote.replace(/\s+$/, '') + '\n', sourceUrl: url, lastSync: Date.now() });
      await saveFilters();
      renderFilters();
      $('uUrl').value = '';
      $('uName').value = '';
      $('urlForm').hidden = true;
      flash(I.t('srcAdded', { n: SUB.ruleLines(remote).length }));
    } catch (e) {
      flash(I.t('srcError', { err: e.message || String(e) }));
    } finally {
      $('uGo').disabled = false;
    }
  });
  $('syncAll').addEventListener('click', async () => {
    let n = 0;
    let checked = 0;
    for (const f of s.filters) {
      if (!f.sourceUrl) continue;
      checked++;
      try {
        const d = SUB.diffRules(f.rules, await fetchText(f.sourceUrl));
        f.rules = SUB.applyAdded(f.rules, d.added);
        f.lastSync = Date.now();
        n += d.added.length;
      } catch (e) {
        flash(I.t('srcError', { err: f.name + ': ' + (e.message || e) }));
      }
    }
    await saveFilters();
    renderFilters();
    if (checked) flash(I.t('srcAllDone', { filters: checked, n }));
  });

  function renderFilters() {
    const box = $('filters');
    box.textContent = '';
    if (!s.filters.length) {
      box.append(el('p', { className: 'muted', textContent: I.t('noFilters') }));
      return;
    }
    s.filters.forEach((f, i) => box.append(buildCard(f, i)));
  }

  function addFilter(type) {
    const same = s.filters.filter((f) => f.type === type).length;
    const base = I.t(TYPE_LABEL[type]);
    s.filters.push({ id: SUB.newId(), name: same ? base + ' ' + (same + 1) : base, type, enabled: true, rules: '' });
    saveFilters();
    renderFilters();
    const cards = document.querySelectorAll('.fcard');
    const last = cards[cards.length - 1];
    if (last) {
      last.scrollIntoView({ block: 'center' });
      last.querySelector('.txt').focus();
    }
  }

  $('addBlack').addEventListener('click', () => addFilter('blacklist'));
  $('addWhite').addEventListener('click', () => addFilter('whitelist'));
  $('addPri').addEventListener('click', () => addFilter('priority'));
  $('addText').addEventListener('click', () => addFilter('text'));

  $('exportAll').addEventListener('click', () =>
    download('serp-url-blocker-filters.json', JSON.stringify({ version: 1, filters: s.filters }, null, 2), 'application/json')
  );
  $('importAll').addEventListener('click', () => $('importAllFile').click());
  $('importAllFile').addEventListener('change', async () => {
    const fh = $('importAllFile').files[0];
    $('importAllFile').value = '';
    if (!fh) return;
    try {
      const data = JSON.parse(await fh.text());
      const list = Array.isArray(data) ? data : data.filters;
      if (!Array.isArray(list)) throw new Error('bad format');
      const fresh = list
        .map(SUB.sanitizeFilter)
        .filter(Boolean)
        .map((f) => ({ ...f, id: SUB.newId() }));
      s.filters.push(...fresh);
      await saveFilters();
      renderFilters();
      flash(I.t('importedFilters', { n: fresh.length }));
    } catch (e) {
      flash(I.t('importError'));
    }
  });

  /* ---------- general settings ---------- */

  const engineBoxes = {};
  for (const [key, e] of Object.entries(SUB.ENGINES)) {
    const label = document.createElement('label');
    label.className = 'check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.addEventListener('change', () => put({ engines: { ...s.engines, [key]: cb.checked } }));
    engineBoxes[key] = cb;
    const span = document.createElement('span');
    span.textContent = e.name;
    label.append(cb, span);
    $('engines').append(label);
  }
  function loadControls() {
    $('enabled').checked = s.enabled !== false;
    $('showButton').checked = s.showButton !== false;
    $('priorityHighlight').checked = s.priorityHighlight !== false;
    $('mode').value = s.mode;
    $('lang').value = s.lang;
    $('searxngHosts').value = s.searxngHosts;
    $('domainMap').value = s.domainMap || '';
    $('proxyBase').value = s.proxyBase || '';
    for (const [k, cb] of Object.entries(engineBoxes)) cb.checked = s.engines[k] !== false;
  }
  loadControls();

  $('enabled').addEventListener('change', () => put({ enabled: $('enabled').checked }));
  $('showButton').addEventListener('change', () => put({ showButton: $('showButton').checked }));
  $('priorityHighlight').addEventListener('change', () => put({ priorityHighlight: $('priorityHighlight').checked }));
  $('mode').addEventListener('change', () => put({ mode: $('mode').value }));
  $('lang').addEventListener('change', async () => {
    await put({ lang: $('lang').value });
    render();
  });
  $('searxngHosts').addEventListener('input', () =>
    putDebounced('hosts', () => put({ searxngHosts: $('searxngHosts').value }))
  );
  $('domainMap').addEventListener('input', () =>
    putDebounced('domainMap', () => put({ domainMap: $('domainMap').value }))
  );

  /* ---------- backup & standard settings ---------- */

  function refreshBundled() {
    const n = Array.isArray(SUB.BUNDLED.filters) ? SUB.BUNDLED.filters.length : 0;
    $('bundled').textContent = Object.keys(SUB.BUNDLED).length ? I.t('bundledYes', { n }) : I.t('bundledNo');
  }
  const current = () => SUB.exportSettings(s);

  $('proxyBase').value = s.proxyBase || '';
  $('proxyBase').addEventListener('input', () =>
    putDebounced('proxy', () => put({ proxyBase: $('proxyBase').value.trim() }))
  );
  $('exportSettings').addEventListener('click', () =>
    download('serp-url-blocker-settings.json', JSON.stringify({ version: 2, settings: current() }, null, 2), 'application/json')
  );
  $('importSettings').addEventListener('click', () => $('importSettingsFile').click());
  $('importSettingsFile').addEventListener('change', async () => {
    const fh = $('importSettingsFile').files[0];
    $('importSettingsFile').value = '';
    if (!fh) return;
    try {
      const data = JSON.parse(await fh.text());
      const src = data.settings || data;
      if (!src || typeof src !== 'object' || Array.isArray(src)) throw new Error('bad format');
      const next = SUB.exportSettings({ ...s, ...src });
      await api.storage.local.set(next);
      Object.assign(s, next);
      flash(I.t('settingsImported'));
      loadControls();
      render();
    } catch (e) {
      flash(I.t('importError'));
    }
  });
  $('exportDefaults').addEventListener('click', () => download('defaults.js', SUB.bundledJs(s), 'text/javascript'));
  $('exportPackage').addEventListener('click', async () => {
    try {
      const enc = new TextEncoder();
      const files = [];
      for (const name of SUB.PACKAGE_FILES) {
        const data =
          name === 'defaults.js'
            ? enc.encode(SUB.bundledJs(s))
            : new Uint8Array(await (await fetch(api.runtime.getURL(name))).arrayBuffer());
        files.push({ name: 'serp-url-blocker/' + name, data });
      }
      const zip = globalThis.SUB_ZIP.makeZip(files);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      a.download = 'serp-url-blocker-custom.zip';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      flash(I.t('packageBuilt', { n: files.length }));
    } catch (e) {
      flash(I.t('srcError', { err: e.message || String(e) }));
    }
  });
  $('resetDefaults').addEventListener('click', async () => {
    if (!confirm(I.t('confirmReset'))) return;
    await api.storage.local.remove(Object.keys(SUB.DEFAULTS));
    Object.assign(s, SUB.normalizeSettings({}, I.t));
    await api.storage.local.set({ filters: s.filters }); // persist so every page agrees on ids
    loadControls();
    render();
    flash(I.t('resetDone'));
  });

  // filters can change from the popup or the hover buttons while this tab is open
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.filters && Array.isArray(changes.filters.newValue)) {
      const next = changes.filters.newValue;
      if (JSON.stringify(next) === JSON.stringify(s.filters)) return;
      const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('.fcard');
      s.filters = next.map(SUB.sanitizeFilter).filter(Boolean);
      if (!typing) renderFilters();
      else {
        // keep the card being edited; just refresh the on/off state of the others
        document.querySelectorAll('.fcard').forEach((c) => {
          const f = s.filters.find((x) => x.id === c.dataset.id);
          if (f && !c.contains(document.activeElement)) {
            c.querySelector('.fen').checked = f.enabled;
            c.classList.toggle('off', !f.enabled);
          }
        });
      }
    }
  });

  function render() {
    I.setLang(s.lang);
    I.applyDom();
    refreshBundled();
    renderFilters();
  }

  render();
})();
