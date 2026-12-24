(async () => {
  'use strict';
  const api = globalThis.chrome;
  const SUB = globalThis.SUB;
  const I = globalThis.SUB_I18N;
  const $ = (id) => document.getElementById(id);

  const stored = await api.storage.local.get(SUB.DEFAULTS);
  I.setLang(stored.lang);
  I.applyDom();
  const s = SUB.normalizeSettings(stored, I.t);
  if (!Array.isArray(stored.filters) && s.filters.length) await api.storage.local.set({ filters: s.filters });

  const TYPE_LABEL = { blacklist: 'typeBlack', whitelist: 'typeWhite', priority: 'typePri', text: 'typeText' };
  const TYPE_ICON = { blacklist: '🚫', whitelist: '✅', priority: '★', text: '🔤' };

  $('enabled').checked = s.enabled !== false;
  $('enabled').addEventListener('change', () => {
    api.storage.local.set({ enabled: $('enabled').checked });
    setTimeout(refreshStatus, 200);
  });

  // always edit the freshest copy so the popup does not overwrite changes made elsewhere
  async function freshFilters() {
    return SUB.normalizeSettings(await api.storage.local.get(SUB.DEFAULTS), I.t).filters;
  }

  function renderFilters() {
    const box = $('filters');
    box.textContent = '';
    if (!s.filters.length) {
      const p = document.createElement('div');
      p.className = 'muted';
      p.textContent = I.t('popupNoFilters');
      box.append(p);
      return;
    }
    for (const f of s.filters) {
      const row = document.createElement('label');
      row.className = 'prow' + (f.enabled ? '' : ' off');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'switch';
      cb.checked = f.enabled;
      const icon = document.createElement('span');
      icon.className = 'ticon';
      icon.textContent = TYPE_ICON[f.type];
      icon.title = I.t(TYPE_LABEL[f.type]);
      const name = document.createElement('span');
      name.className = 'pname';
      name.textContent = f.name || I.t(TYPE_LABEL[f.type]);
      row.append(cb, icon, name);
      cb.addEventListener('change', async () => {
        const list = await freshFilters();
        const t = list.find((x) => x.id === f.id);
        if (t) t.enabled = cb.checked;
        f.enabled = cb.checked;
        row.classList.toggle('off', !cb.checked);
        await api.storage.local.set({ filters: list });
        setTimeout(refreshStatus, 250);
      });
      box.append(row);
    }
  }

  function renderTargets(selected) {
    const sel = $('target');
    sel.textContent = '';
    for (const f of s.filters) {
      const o = document.createElement('option');
      o.value = f.id;
      o.textContent = TYPE_ICON[f.type] + ' ' + (f.name || I.t(TYPE_LABEL[f.type]));
      sel.append(o);
    }
    for (const [v, k] of [
      ['new:blacklist', 'newBlackOpt'],
      ['new:whitelist', 'newWhiteOpt'],
      ['new:priority', 'newPriOpt'],
      ['new:text', 'newTextOpt']
    ]) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = I.t(k);
      sel.append(o);
    }
    const firstBlack = s.filters.find((f) => f.type === 'blacklist' && f.enabled) || s.filters[0];
    sel.value = selected || (firstBlack ? firstBlack.id : 'new:blacklist');
  }

  async function refreshStatus() {
    const box = $('status');
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      const res = await api.tabs.sendMessage(tab.id, { type: 'sub:stats' });
      if (!res) throw new Error('no response');
      const lines = [I.t('popupEngine', { name: res.name })];
      lines.push(res.active ? I.t('popupBlocked', { n: res.blocked }) : I.t('popupDisabled'));
      if (res.active) lines.push(I.t('popupDetected', { n: res.total || 0, u: res.unresolved || 0 }));
      box.textContent = lines.join('\n');
      box.style.whiteSpace = 'pre-line';
    } catch (e) {
      box.textContent = I.t('popupUnsupported');
    }
  }

  async function add() {
    const rule = $('rule').value.trim();
    if (!rule) return;
    const list = await freshFilters();
    const target = $('target').value;
    let f;
    if (target.startsWith('new:')) {
      const type = target.slice(4);
      f = { id: SUB.newId(), name: I.t(TYPE_LABEL[type]), type, enabled: true, rules: '' };
      list.push(f);
    } else {
      f = list.find((x) => x.id === target);
      if (!f) return;
    }
    if (!SUB.addRuleToFilter(f, rule).added) {
      $('msg').textContent = I.t('quickExists');
      return;
    }
    await api.storage.local.set({ filters: list });
    s.filters = list;
    $('msg').textContent = I.t('quickAdded', { name: f.name, rule });
    $('rule').value = '';
    renderFilters();
    renderTargets(f.id);
    setTimeout(refreshStatus, 300);
  }

  $('addBtn').addEventListener('click', add);
  $('rule').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') add();
  });
  $('opts').addEventListener('click', (e) => {
    e.preventDefault();
    api.runtime.openOptionsPage();
    window.close();
  });

  renderFilters();
  renderTargets();
  refreshStatus();
})();
