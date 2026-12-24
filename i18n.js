/* i18n.js — UI strings for English / 日本語 / 简体中文 with a manual language override. */
(function (root) {
  'use strict';

  const DICT = {
    en: {
      appName: 'SERP URL Blocker',
      enabled: 'Enable',
      popupBlocked: 'Hidden on this page: {n}',
      popupEngine: 'Detected: {name}',
      popupUnsupported: 'This page is not a supported search results page.',
      popupDisabled: 'Turned off for this search engine.',
      popupFilters: 'Filters',
      popupNoFilters: 'No filters yet. Add a domain below to create one.',
      quickPlaceholder: 'example.com or example.com/path',
      quickAddBtn: 'Add',
      quickAdded: 'Added to “{name}”: {rule}',
      quickExists: 'Already in that filter',
      newBlackOpt: '＋ New blacklist',
      newWhiteOpt: '＋ New whitelist',
      newPriOpt: '＋ New priority list',
      newTextOpt: '＋ New text exclude list (beta)',
      openOptions: 'Open settings',
      secGeneral: 'General',
      modeLabel: 'Hidden results',
      modeHide: 'Hide completely',
      modePh: 'Show a collapsed bar (click to reveal)',
      showBtn: 'Show buttons when hovering over a result (× block / ✓ allow / ★ prioritize)',
      priHighlight: 'Highlight prioritized results',
      langLabel: 'Language',
      langAuto: 'Auto (browser language)',
      secEngines: 'Search engines',
      secSearxng: 'SearXNG instances',
      searxngHelp:
        'SearXNG instances are normally detected automatically. If one is not, add its hostname here (one per line, e.g. searx.example.org).',
      secFilters: 'Filters',
      filtersHelp:
        'Create as many named filters as you like and switch each one on or off. <b>Blacklist</b> filters hide matching results. <b>Whitelist</b> filters (while at least one is on) show only results that match one of them. <b>Priority</b> filters move matching results to the top and highlight them (higher filters and earlier lines rank first). <b>Text</b> filters (beta) hide a result when a string appears in its domain, site name or text snippet; they run after the whitelist, so a whitelist match still shows the result. Filters of different types can be combined.',
      rulesHelpTitle: 'Rule syntax',
      rulesHelp:
        '<ul>' +
        '<li><code>example.com</code> — the site and all of its subdomains</li>' +
        '<li><code>example.com/blog</code> — only that path and everything below it</li>' +
        '<li><code>*.example.com</code> — subdomains only</li>' +
        '<li><code>example.com/*/tag/*</code> — <code>*</code> is a wildcard</li>' +
        '<li><code>*://*.example.com/*</code> — match-pattern style is accepted too</li>' +
        '<li><code>/regex/</code> — regular expression tested against the full URL (case-insensitive)</li>' +
        '<li><code>@@example.com/docs</code> — exception: cancels a match inside the same filter</li>' +
        '<li><code># comment</code> — lines starting with # are ignored</li>' +
        '</ul>' +
        '<p class="muted">In a <b>text</b> filter each line is one string tested against the result’s domain, site name and snippet (case-insensitive; quotes around a line are stripped; <code>/regex/</code> lines are tested against that same text).</p>' +
        '<p class="muted">Brave does not expose the real link of a result, so there only the domain part of a rule can match.</p>',
      addBlack: '＋ Blacklist',
      addWhite: '＋ Whitelist',
      addPri: '＋ Priority list',
      addText: '＋ Text exclude (beta)',
      typeBlack: 'Blacklist',
      typeWhite: 'Whitelist',
      typePri: 'Priority list',
      typeText: 'Text exclude (beta)',
      hintBlack: 'Matching results are hidden.',
      hintWhite: 'While on, only matching results are shown (a result may match any of the enabled whitelists).',
      hintPri: 'Matching results are moved to the top and highlighted. Overrides blacklists and whitelists.',
      hintText: 'Hides a result when a line’s string appears in its domain, site name or text snippet. Weaker than the whitelist: a whitelist match still shows the result. (beta)',
      filterNamePh: 'Filter name',
      moveUp: 'Move up',
      moveDown: 'Move down',
      deleteFilter: 'Delete this filter',
      confirmDelete: 'Delete the filter “{name}”?',
      filtersExport: 'Export all filters (JSON)',
      filtersImport: 'Import filters (JSON)…',
      importBtn: 'Import…',
      exportBtn: 'Export',
      imported: 'Imported {n} new rules',
      importedFilters: 'Imported {n} filters',
      importError: 'Could not read that file',
      popupDetected: 'Results detected: {n} (link not found: {u})',
      srcLabel: 'Source URL (txt)',
      srcPh: 'https://example.pages.dev/list.txt',
      srcFetch: 'Fetch diff',
      srcFetching: 'Fetching…',
      srcSummary: '{added} new / {same} unchanged / {local} only here',
      srcNone: 'Already up to date ({same} lines)',
      srcAdd: 'Add new lines only',
      srcReplace: 'Replace with remote',
      srcClose: 'Close',
      srcSynced: 'Last fetched: {time}',
      srcError: 'Could not fetch: {err}',
      srcAdded: 'Added {n} new rules',
      srcReplaced: 'Replaced with the remote list',
      srcAll: 'Add new lines from all URL filters',
      srcAllDone: '{filters} filters checked, {n} new rules added',
      fromUrl: '+ Create from URL…',
      fromUrlName: 'Filter name (optional)',
      fromUrlCreate: 'Fetch & create',
      fromUrlHelp: 'Fetches a txt file (one rule per line) and creates a new filter from it.',
      proxyLabel: 'CORS proxy prefix (the URL is appended; empty = fetch directly)',
      secBackup: 'Backup & standard settings',
      backupHelp: 'Export the settings you configured. “Export defaults.js” / “Export extension ZIP” embed them in the extension as the standard settings: a fresh install, or “Reset to standard settings”, starts from them. To embed manually, replace defaults.js in the extension folder.',
      exportSettings: 'Export settings (JSON)',
      importSettings: 'Import settings (JSON)…',
      exportDefaults: 'Export defaults.js',
      exportPackage: 'Export extension ZIP (settings built in)',
      resetDefaults: 'Reset to standard settings',
      confirmReset: 'Discard the current settings and return to the standard settings?',
      resetDone: 'Reset done',
      bundledYes: 'Standard settings are built into this extension ({n} filters).',
      bundledNo: 'No standard settings are built in yet (defaults.js is empty).',
      settingsImported: 'Settings imported',
      packageBuilt: 'ZIP created ({n} files)',
      ruleCount: '{n} rules',
      invalidLines: 'Invalid rules (ignored) on line: {lines}',
      saved: 'Saved',
      noFilters: 'No filters yet. Create one with the buttons above.',
      rulesPh: 'example.com\n*.content-farm.net\nexample.org/spam\n/^https?:\\/\\/[^/]*\\.pinterest\\./\n\n# in a text filter, each line is one string:\nofficial site\n"まとめ"',
      ph: 'Blocked: {host}',
      phWhite: 'Hidden (not in a whitelist): {host}',
      phText: 'Hidden (text filter): {host}',
      show: 'Show',
      hide: 'Hide',
      toastBlocked: 'Blocked {host} (“{name}”)',
      toastAllowed: 'Allowed {host} (“{name}”)',
      toastPriority: 'Prioritized {host} (“{name}”)',
      undo: 'Undo',
      blockTip: 'Block this site',
      allowTip: 'Allow this site (add to a whitelist)',
      starTip: 'Show this site first (add to a priority list)'
    },
    ja: {
      appName: '検索結果URLブロッカー',
      enabled: '有効にする',
      popupBlocked: 'このページで非表示: {n} 件',
      popupEngine: '検出: {name}',
      popupUnsupported: 'このページは対応している検索結果ページではありません。',
      popupDisabled: 'この検索エンジンでは無効です。',
      popupFilters: 'フィルター',
      popupNoFilters: 'フィルターがありません。下でドメインを追加すると作成されます。',
      quickPlaceholder: 'example.com または example.com/path',
      quickAddBtn: '追加',
      quickAdded: '「{name}」に追加しました: {rule}',
      quickExists: 'すでにそのフィルターにあります',
      newBlackOpt: '＋ 新しいブラックリスト',
      newWhiteOpt: '＋ 新しいホワイトリスト',
      newPriOpt: '＋ 新しい優先表示リスト',
      newTextOpt: '＋ 新しい文字列除外リスト(ベータ)',
      openOptions: '設定を開く',
      secGeneral: '全般',
      modeLabel: '非表示にした結果の扱い',
      modeHide: '完全に非表示にする',
      modePh: '折りたたみバーを表示する(クリックで展開)',
      showBtn: '検索結果にカーソルを乗せるとボタンを表示(× ブロック / ✓ 許可 / ★ 優先表示)',
      priHighlight: '優先表示した結果を強調表示する',
      langLabel: '言語',
      langAuto: '自動(ブラウザの言語)',
      secEngines: '対応検索エンジン',
      secSearxng: 'SearXNG インスタンス',
      searxngHelp:
        'SearXNG は通常自動で検出されます。検出されない場合は、ホスト名をここに追加してください(1行に1つ、例: searx.example.org)。',
      secFilters: 'フィルター',
      filtersHelp:
        '名前をつけたフィルターをいくつでも作り、個別に ON/OFF できます。<b>ブラックリスト</b>は一致した結果を非表示にします。<b>ホワイトリスト</b>は(1つ以上ONの間)いずれかに一致した結果だけを表示します。<b>優先表示</b>は一致した結果を最上部に移動して強調します(上にあるフィルター・上の行ほど上位)。<b>文字列除外</b>(ベータ)は、ドメイン・サイト名・スニペット(検索エンジンが表示するキャッシュ)に指定文字列が含まれる結果を非表示にします。ホワイトリストより優先度が低く、ホワイトリストに一致する結果は表示されます。種類の違うフィルターは組み合わせて使えます。',
      rulesHelpTitle: 'ルールの書き方',
      rulesHelp:
        '<ul>' +
        '<li><code>example.com</code> — そのサイトと全サブドメイン</li>' +
        '<li><code>example.com/blog</code> — そのパス以下のみ</li>' +
        '<li><code>*.example.com</code> — サブドメインのみ</li>' +
        '<li><code>example.com/*/tag/*</code> — <code>*</code> はワイルドカード</li>' +
        '<li><code>*://*.example.com/*</code> — マッチパターン形式も使えます</li>' +
        '<li><code>/regex/</code> — URL全体に対する正規表現(大文字小文字を区別しません)</li>' +
        '<li><code>@@example.com/docs</code> — 例外(同じフィルター内の一致を打ち消す)</li>' +
        '<li><code># コメント</code> — # で始まる行は無視されます</li>' +
        '</ul>' +
        '<p class="muted"><b>文字列除外</b>フィルターでは、1行が1つの文字列で、ドメイン・サイト名・スニペットに対して含まれるか判定します(大文字小文字を区別しません。行を引用符で囲んでも外されます。<code>/regex/</code> 行は同じテキストに対する正規表現です)。</p>' +
        '<p class="muted">Brave は結果の本当のリンクを公開していないため、Brave ではルールのうちドメイン部分だけが一致対象になります。</p>',
      addBlack: '＋ ブラックリスト',
      addWhite: '＋ ホワイトリスト',
      addPri: '＋ 優先表示リスト',
      addText: '＋ 文字列除外(ベータ)',
      typeBlack: 'ブラックリスト',
      typeWhite: 'ホワイトリスト',
      typePri: '優先表示リスト',
      typeText: '文字列除外(ベータ)',
      hintBlack: '一致した結果を非表示にします。',
      hintWhite: 'ONの間、一致した結果だけを表示します(ONのホワイトリストのどれかに一致すれば表示)。',
      hintPri: '一致した結果を最上部に移動して強調表示します。ブラックリスト・ホワイトリストより優先されます。',
      hintText: 'ドメイン・サイト名・スニペットに指定した文字列が含まれる結果を非表示にします。ホワイトリストより優先度が低く、ホワイトリストに一致する結果は表示されます。(ベータ)',
      filterNamePh: 'フィルター名',
      moveUp: '上へ',
      moveDown: '下へ',
      deleteFilter: 'このフィルターを削除',
      confirmDelete: 'フィルター「{name}」を削除しますか?',
      filtersExport: '全フィルターをエクスポート(JSON)',
      filtersImport: 'フィルターをインポート(JSON)…',
      importBtn: 'インポート…',
      exportBtn: 'エクスポート',
      imported: '新しいルールを {n} 件追加しました',
      importedFilters: 'フィルターを {n} 件追加しました',
      importError: 'ファイルを読み込めませんでした',
      popupDetected: '検出した検索結果: {n} 件(リンク不明: {u} 件)',
      srcLabel: '取得元URL(txt)',
      srcPh: 'https://example.pages.dev/list.txt',
      srcFetch: '差分を取得',
      srcFetching: '取得中…',
      srcSummary: '新規 {added} 件 / 共通 {same} 件 / ローカルのみ {local} 件',
      srcNone: '最新です(共通 {same} 行)',
      srcAdd: '新規行だけ追加',
      srcReplace: 'リモートに合わせて置き換え',
      srcClose: '閉じる',
      srcSynced: '最終取得: {time}',
      srcError: '取得できませんでした: {err}',
      srcAdded: '{n} 件のルールを追加しました',
      srcReplaced: 'リモートの内容に置き換えました',
      srcAll: 'URL付き全フィルターの新規行を追加',
      srcAllDone: '{filters} 個のフィルターを確認し、{n} 件追加しました',
      fromUrl: '＋URLから作成…',
      fromUrlName: 'フィルター名(省略可)',
      fromUrlCreate: '取得して作成',
      fromUrlHelp: 'txtファイル(1行1ルール)を取得して、新しいフィルターを作成します。',
      proxyLabel: 'CORSプロキシのプレフィックス(この後ろにURLを付けます。空欄なら直接取得)',
      secBackup: 'バックアップ・標準設定',
      backupHelp: '設定したデータをエクスポートできます。「defaults.jsを出力」「拡張機能ZIPを出力」は、その設定を標準設定として拡張機能に内蔵します(新規インストール時や「標準設定に戻す」でこの設定になります)。手動で内蔵する場合は、拡張機能フォルダの defaults.js を置き換えてください。',
      exportSettings: '設定をエクスポート(JSON)',
      importSettings: '設定をインポート(JSON)…',
      exportDefaults: 'defaults.jsを出力',
      exportPackage: '拡張機能ZIPを出力(設定内蔵)',
      resetDefaults: '標準設定に戻す',
      confirmReset: '現在の設定を破棄して標準設定に戻しますか？',
      resetDone: '標準設定に戻しました',
      bundledYes: 'この拡張機能には標準設定が内蔵されています(フィルター {n} 個)。',
      bundledNo: '標準設定はまだ内蔵されていません(defaults.js は空です)。',
      settingsImported: '設定をインポートしました',
      packageBuilt: 'ZIPを作成しました({n} ファイル)',
      ruleCount: '{n} 件のルール',
      invalidLines: '無効なルール(無視されます)の行: {lines}',
      saved: '保存しました',
      noFilters: 'フィルターがありません。上のボタンで作成してください。',
      rulesPh: 'example.com\n*.content-farm.net\nexample.org/spam\n/^https?:\\/\\/[^/]*\\.pinterest\\./\n\n# in a text filter, each line is one string:\nofficial site\n"まとめ"',
      ph: 'ブロック済み: {host}',
      phWhite: '非表示(ホワイトリスト外): {host}',
      phText: '非表示(文字列除外): {host}',
      show: '表示',
      hide: '隠す',
      toastBlocked: '{host} をブロックしました(「{name}」)',
      toastAllowed: '{host} を許可しました(「{name}」)',
      toastPriority: '{host} を優先表示にしました(「{name}」)',
      undo: '元に戻す',
      blockTip: 'このサイトをブロック',
      allowTip: 'このサイトを許可(ホワイトリストに追加)',
      starTip: 'このサイトを優先表示(優先表示リストに追加)'
    },
    zh_CN: {
      appName: '搜索结果网址屏蔽器',
      enabled: '启用',
      popupBlocked: '本页已隐藏:{n} 条',
      popupEngine: '已识别:{name}',
      popupUnsupported: '当前页面不是受支持的搜索结果页。',
      popupDisabled: '已对该搜索引擎关闭。',
      popupFilters: '过滤器',
      popupNoFilters: '还没有过滤器。在下方添加域名即可自动创建。',
      quickPlaceholder: 'example.com 或 example.com/path',
      quickAddBtn: '添加',
      quickAdded: '已添加到“{name}”:{rule}',
      quickExists: '该过滤器中已有',
      newBlackOpt: '＋ 新建黑名单',
      newWhiteOpt: '＋ 新建白名单',
      newPriOpt: '＋ 新建优先显示列表',
      newTextOpt: '＋ 新建字符串排除列表(测试版)',
      openOptions: '打开设置',
      secGeneral: '常规',
      modeLabel: '被隐藏的结果',
      modeHide: '完全隐藏',
      modePh: '显示折叠条(点击展开)',
      showBtn: '鼠标悬停在搜索结果上时显示按钮(× 屏蔽 / ✓ 允许 / ★ 优先显示)',
      priHighlight: '高亮显示优先结果',
      langLabel: '语言',
      langAuto: '自动(浏览器语言)',
      secEngines: '支持的搜索引擎',
      secSearxng: 'SearXNG 实例',
      searxngHelp: 'SearXNG 实例通常会被自动识别。若未识别,请在此添加其主机名(每行一个,例如 searx.example.org)。',
      secFilters: '过滤器',
      filtersHelp:
        '可以创建任意数量的命名过滤器,并分别开启或关闭。<b>黑名单</b>过滤器隐藏匹配的结果;<b>白名单</b>过滤器(至少开启一个时)仅显示匹配其中之一的结果;<b>优先显示</b>过滤器把匹配的结果移到最前并高亮(位置越靠上的过滤器、越靠上的行排名越靠前);<b>字符串排除</b>(测试版)在结果的域名、站点名或摘要文字(搜索引擎展示的缓存)包含指定字符串时将其隐藏。它低于白名单:与白名单匹配的结果仍会显示。不同类型的过滤器可以组合使用。',
      rulesHelpTitle: '规则写法',
      rulesHelp:
        '<ul>' +
        '<li><code>example.com</code> — 该网站及其所有子域名</li>' +
        '<li><code>example.com/blog</code> — 仅该路径及其下级</li>' +
        '<li><code>*.example.com</code> — 仅子域名</li>' +
        '<li><code>example.com/*/tag/*</code> — <code>*</code> 为通配符</li>' +
        '<li><code>*://*.example.com/*</code> — 也支持匹配模式写法</li>' +
        '<li><code>/regex/</code> — 针对完整网址的正则表达式(不区分大小写)</li>' +
        '<li><code>@@example.com/docs</code> — 例外(取消同一过滤器内的匹配)</li>' +
        '<li><code># 注释</code> — 以 # 开头的行会被忽略</li>' +
        '</ul>' +
        '<p class="muted"><b>字符串排除</b>过滤器中,每行是一个字符串,判断是否包含于结果的域名、站点名或摘要(不区分大小写;行两侧的引号会被去掉;<code>/regex/</code> 行是针对同样文本的正则表达式)。</p>' +
        '<p class="muted">Brave 不公开结果的真实链接,因此在 Brave 上规则只有域名部分能够匹配。</p>',
      addBlack: '＋ 黑名单',
      addWhite: '＋ 白名单',
      addPri: '＋ 优先显示列表',
      addText: '＋ 字符串排除(测试版)',
      typeBlack: '黑名单',
      typeWhite: '白名单',
      typePri: '优先显示列表',
      typeText: '字符串排除(测试版)',
      hintBlack: '隐藏匹配的结果。',
      hintWhite: '开启期间仅显示匹配的结果(匹配任一已开启的白名单即可显示)。',
      hintPri: '把匹配的结果移到最前并高亮显示。优先于黑名单和白名单。',
      hintText: '当某行的字符串出现在结果的域名、站点名或摘要中时隐藏该结果。低于白名单:与白名单匹配的结果仍会显示。(测试版)',
      filterNamePh: '过滤器名称',
      moveUp: '上移',
      moveDown: '下移',
      deleteFilter: '删除此过滤器',
      confirmDelete: '要删除过滤器“{name}”吗?',
      filtersExport: '导出全部过滤器(JSON)',
      filtersImport: '导入过滤器(JSON)…',
      importBtn: '导入…',
      exportBtn: '导出',
      imported: '已导入 {n} 条新规则',
      importedFilters: '已导入 {n} 个过滤器',
      importError: '无法读取该文件',
      popupDetected: '检测到的结果: {n} 条(未找到链接: {u} 条)',
      srcLabel: '来源网址(txt)',
      srcPh: 'https://example.pages.dev/list.txt',
      srcFetch: '获取差异',
      srcFetching: '获取中…',
      srcSummary: '新增 {added} 条 / 相同 {same} 条 / 仅本地 {local} 条',
      srcNone: '已是最新({same} 行)',
      srcAdd: '仅添加新增行',
      srcReplace: '替换为远程内容',
      srcClose: '关闭',
      srcSynced: '上次获取: {time}',
      srcError: '获取失败: {err}',
      srcAdded: '已添加 {n} 条规则',
      srcReplaced: '已替换为远程内容',
      srcAll: '为所有带网址的过滤器添加新增行',
      srcAllDone: '已检查 {filters} 个过滤器,添加了 {n} 条规则',
      fromUrl: '+ 从网址创建…',
      fromUrlName: '过滤器名称(可选)',
      fromUrlCreate: '获取并创建',
      fromUrlHelp: '获取 txt 文件(每行一条规则)并据此创建新过滤器。',
      proxyLabel: 'CORS 代理前缀(网址会附加在其后;留空则直接获取)',
      secBackup: '备份与标准设置',
      backupHelp: '可导出你配置的设置。“导出 defaults.js”“导出扩展 ZIP”会把它们作为标准设置内置到扩展中(全新安装或“恢复标准设置”时使用)。手动内置时,请替换扩展文件夹中的 defaults.js。',
      exportSettings: '导出设置(JSON)',
      importSettings: '导入设置(JSON)…',
      exportDefaults: '导出 defaults.js',
      exportPackage: '导出扩展 ZIP(内置设置)',
      resetDefaults: '恢复标准设置',
      confirmReset: '放弃当前设置并恢复标准设置?',
      resetDone: '已恢复',
      bundledYes: '此扩展已内置标准设置(过滤器 {n} 个)。',
      bundledNo: '尚未内置标准设置(defaults.js 为空)。',
      settingsImported: '已导入设置',
      packageBuilt: '已创建 ZIP({n} 个文件)',
      ruleCount: '{n} 条规则',
      invalidLines: '以下行的规则无效(已忽略):{lines}',
      saved: '已保存',
      noFilters: '还没有过滤器。请用上方按钮创建。',
      rulesPh: 'example.com\n*.content-farm.net\nexample.org/spam\n/^https?:\\/\\/[^/]*\\.pinterest\\./\n\n# in a text filter, each line is one string:\nofficial site\n"まとめ"',
      ph: '已屏蔽:{host}',
      phWhite: '已隐藏(不在白名单中):{host}',
      phText: '已隐藏(字符串排除):{host}',
      show: '显示',
      hide: '隐藏',
      toastBlocked: '已屏蔽 {host}(“{name}”)',
      toastAllowed: '已允许 {host}(“{name}”)',
      toastPriority: '已优先显示 {host}(“{name}”)',
      undo: '撤销',
      blockTip: '屏蔽此网站',
      allowTip: '允许此网站(加入白名单)',
      starTip: '优先显示此网站(加入优先显示列表)'
    }
  };

  let lang = 'en';

  function resolve(pref) {
    if (pref && pref !== 'auto' && DICT[pref]) return pref;
    const n = String((typeof navigator !== 'undefined' && navigator.language) || 'en').toLowerCase();
    if (n.startsWith('ja')) return 'ja';
    if (n.startsWith('zh')) return 'zh_CN';
    return 'en';
  }

  function setLang(pref) {
    lang = resolve(pref);
  }

  function t(key, vars) {
    let s = (DICT[lang] && DICT[lang][key]) || DICT.en[key] || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
    return s;
  }

  // Fills elements marked with data-i18n / data-i18n-html / data-i18n-placeholder / data-i18n-title.
  function applyDom(scope) {
    const rootEl = scope || document;
    rootEl.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
    rootEl.querySelectorAll('[data-i18n-html]').forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
    rootEl
      .querySelectorAll('[data-i18n-placeholder]')
      .forEach((el) => el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder)));
    rootEl
      .querySelectorAll('[data-i18n-title]')
      .forEach((el) => el.setAttribute('title', t(el.dataset.i18nTitle)));
    document.documentElement.lang = lang === 'zh_CN' ? 'zh-CN' : lang;
    document.title = t('appName');
  }

  root.SUB_I18N = { t, setLang, applyDom, resolve, DICT };
})(typeof globalThis !== 'undefined' ? globalThis : this);
