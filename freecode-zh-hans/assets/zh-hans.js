/* freecode 简体中文语言包 - 运行时界面翻译引擎 (zh-Hans)
 * 只修改渲染后的文本，不触碰应用逻辑。 */
(function () {
  'use strict';
  var W = window;
  if (W.__fcZhHansLoaded) return;
  W.__fcZhHansLoaded = true;

  var DICT = W.__FC_ZH_DICT || {};
  var hasOwn = Object.prototype.hasOwnProperty;

  // 动态文案规则: [正则, 替换]
  var RULES = [
    [/^(\d+(?:\.\d+)?)% left$/i, '$1% 剩余'],
    [/^Resets in\s+(.+)$/i, '$1 后重置'],
    [/^Resets\s+(.+)$/i, '$1 后重置'],
    [/^(\d+)\s*files?$/i, '$1 个文件'],
    [/^Edited (\d+)\s*files?$/i, '编辑了 $1 个文件'],
    [/^Edited file$/i, '已编辑文件'],
    [/^Edited files$/i, '已编辑文件'],
    [/^ran commands$/i, '运行了命令'],
    [/^Ran commands$/i, '运行了命令'],
    [/^used tools$/i, '使用了工具'],
    [/^Searched files$/i, '搜索了文件'],
    [/^searched files$/i, '搜索了文件'],
    [/^Read files$/i, '读取了文件'],
    [/^read files$/i, '读取了文件'],
    [/^Listed files$/i, '列出了文件'],
    [/^listed files$/i, '列出了文件'],
    [/^Listed subagents$/i, '列出了子代理'],
    [/^List subagents$/i, '列出子代理'],
    [/^List files$/i, '列出文件'],
    [/^Read webpage$/i, '读取网页'],
    [/^Searched the web$/i, '搜索了网页'],
    [/^searched the web$/i, '搜索了网页'],
    [/^used the workspace$/i, '使用了工作区'],
    [/^used the standard workspace$/i, '使用了标准工作区'],
    [/^used the full workspace$/i, '使用了完整工作区'],
    [/^edited (\d+) files?$/i, '编辑了 $1 个文件'],
    [/^(\d+)\s*min$/i, '$1 分钟'],
    [/^(\d+)\s*mins$/i, '$1 分钟'],
    [/^(\d+)\s*minute$/i, '$1 分钟'],
    [/^(\d+)\s*minutes$/i, '$1 分钟'],
    [/^(\d+)\s*sec$/i, '$1 秒'],
    [/^(\d+)\s*secs$/i, '$1 秒'],
    [/^(\d+)\s*seconds?$/i, '$1 秒'],
    [/^(\d+)\s*hours?$/i, '$1 小时'],
    [/^(\d+)\s*days?$/i, '$1 天'],
    [/^(\d+)\s*weeks?$/i, '$1 周'],
    [/^(\d+)\s*months?$/i, '$1 个月'],
    [/^(\d+)\s*chars?$/i, '$1 个字符'],
    [/^(\d+)\s*characters?$/i, '$1 个字符'],
    [/^(\d+)\s*tokens?$/i, '$1 个 Token'],
    [/^(\d+)\s*lines?$/i, '$1 行'],
    [/^(\d+)\s*changes?$/i, '$1 项更改'],
    [/^(\d+)\s*results?$/i, '$1 个结果'],
    [/^Update available$/i, '有可用更新'],
    [/^Update available:\s*(.+)$/i, '有可用更新：$1'],
    [/^New chat in\s+(.+)$/i, '在 $1 中新建对话'],
    [/^What should we build in\s*$/i, '你想构建什么，'],
    [/^Approval mode:\s*(.+)$/i, '审批模式：$1'],
    [/^(\d+)\s*updates? available$/i, '$1 项更新可用']
  ];

  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CODE: 1, PRE: 1, KBD: 1, SAMP: 1, TEXTAREA: 1, SVG: 1, MATH: 1, CANVAS: 1 };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'aria-placeholder', 'data-tooltip', 'data-title'];

  function lookup(core) {
    if (hasOwn.call(DICT, core)) return DICT[core];
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i];
      if (r[0].test(core)) return core.replace(r[0], r[1]);
    }
    return null;
  }

  function translateString(text) {
    if (!text) return text;
    var m1 = text.match(/^(\s*)/);
    var m2 = text.match(/(\s*)$/);
    var lead = m1 ? m1[1] : '';
    var trail = m2 ? m2[1] : '';
    var core = text.slice(lead.length, text.length - trail.length);
    if (!core) return text;
    var out = lookup(core);
    if (out === null || out === undefined) return text;
    return lead + out + trail;
  }

  function isSkipped(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS[el.tagName]) return true;
    if (el.getAttribute && (el.getAttribute('translate') === 'no' || el.getAttribute('data-no-translate') !== null)) return true;
    if (el.isContentEditable) return true;
    var cls = el.getAttribute && el.getAttribute('class');
    if (cls && /(^|\s)(cm-|monaco|token|hljs|code-|shiki)/.test(cls)) return true;
    return false;
  }

  function skippedByAncestors(node) {
    var el = node.parentNode;
    while (el && el.nodeType === 1) {
      if (isSkipped(el)) return true;
      if (el.getAttribute && el.getAttribute('role') === 'textbox') return true;
      el = el.parentNode;
    }
    return false;
  }

  function doTextNode(node) {
    var v = node.nodeValue;
    if (v === '?' && node.parentNode && /^你想构建什么，/.test(node.parentNode.textContent || '')) { node.nodeValue = '？'; return; }
    if (!v || v.length > 600) return;
    if (!/[A-Za-z]/.test(v)) return;
    var nv = translateString(v);
    if (nv !== v && nv !== null) node.nodeValue = nv;
  }

  function doAttrs(el) {
    if (!el || el.nodeType !== 1) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      var v = el.getAttribute(a);
      if (v && /[A-Za-z]/.test(v)) {
        var nv = translateString(v);
        if (nv !== v) el.setAttribute(a, nv);
      }
    }
    if (el.tagName === 'INPUT') {
      var t = (el.getAttribute('type') || '').toLowerCase();
      if (t === 'button' || t === 'submit' || t === 'reset') {
        var v2 = el.value;
        if (v2) { var nv2 = translateString(v2); if (nv2 !== v2) el.value = nv2; }
      }
    }
  }

  // 顶栏菜单按钮（data-menu=freecode/edit/view）随系统语言变化，单独固定为中文
  var MENU_LABELS = { freecode: '文件', edit: '编辑', view: '视图' };
  function doMenu(el) {
    if (!el || el.nodeType !== 1 || !el.getAttribute) return;
    var key = el.getAttribute('data-menu');
    if (!key || !hasOwn.call(MENU_LABELS, key)) return;
    var want = MENU_LABELS[key];
    if (el.textContent !== want) el.textContent = want;
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (!skippedByAncestors(root)) doTextNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (isSkipped(root)) return;
      doAttrs(root);
      doMenu(root);
    }
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (n.nodeType === 1) return isSkipped(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) doTextNode(n);
    }
    // attributes of descendants
    var elems = root.querySelectorAll ? root.querySelectorAll('[placeholder],[title],[aria-label],[alt],[aria-placeholder],[data-tooltip],[data-title]') : [];
    for (var i = 0; i < elems.length; i++) doAttrs(elems[i]);
    var menus = root.querySelectorAll ? root.querySelectorAll('[data-menu]') : [];
    for (var j = 0; j < menus.length; j++) doMenu(menus[j]);
  }

  function translateTitle() {
    if (!document.title) return;
    var t = translateString(document.title);
    if (t !== document.title) document.title = t;
  }

  // 收集变更加批处理（使用 setTimeout 而非 requestAnimationFrame：窗口被遮挡/隐藏时 rAF 会被冻结）
  var pending = null;
  var flushTimer = null;
  function schedule(nodes) {
    if (!pending) pending = [];
    for (var i = 0; i < nodes.length; i++) pending.push(nodes[i]);
    if (flushTimer === null) {
      flushTimer = W.setTimeout(function () { flushTimer = null; flush(); }, 16);
    }
  }
  function flush() {
    var list = pending;
    pending = null;
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (!n || !n.isConnected) continue;
      try {
        if (n.nodeType === 3) { if (!skippedByAncestors(n)) doTextNode(n); }
        else walk(n);
      } catch (e) { /* ignore */ }
    }
  }

  var observer = new MutationObserver(function (mutations) {
    var batch = [];
    for (var i = 0; i < mutations.length; i++) {
      var m = mutations[i];
      if (m.type === 'childList') {
        for (var j = 0; j < m.addedNodes.length; j++) {
          var an = m.addedNodes[j];
          if (an.nodeType === 3) { if (an.parentNode && an.parentNode.nodeType === 1 && !isSkipped(an.parentNode)) batch.push(an); }
          else if (an.nodeType === 1) batch.push(an);
        }
      } else if (m.type === 'characterData') {
        var tn = m.target;
        if (tn && tn.parentNode && tn.parentNode.nodeType === 1 && !isSkipped(tn.parentNode)) batch.push(tn);
      } else if (m.type === 'attributes') {
        var el = m.target;
        if (el && el.nodeType === 1) batch.push(el);
      }
    }
    if (batch.length) schedule(batch);
  });

  function start() {
    try { document.documentElement.setAttribute('lang', 'zh-CN'); } catch (e) {}
    walk(document.documentElement);
    translateTitle();
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
    // 标题变化兜底
    var t = document.querySelector('title');
    if (t) observer.observe(t, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  // 供调试: window.__fcZhHansLookup('Settings')
  W.__fcZhHansLookup = lookup;
})();
