/* A/B 實驗後台 demo 共用的假資料與計算（列表、編輯、會員查詢三頁共用，改動存在這個瀏覽器的 localStorage）。
   分組算法照規格：會員編號＋實驗專屬參數做雜湊落到 0–99 的桶。抽不抽中、分 A 還是 B 是兩次獨立的雜湊。 */
window.AB = (function () {
  var KEY = 'gb-ab-experiment-demo-v2';
  var TODAY = '2026-12-09';
  var LINES = ['產地直送', '蔬果乾貨', '冷凍超市', '粥寶寶', '益菓保', '加購品'];
  var TIERS = ['一般會員', 'VIP', 'VVIP', 'SVIP'];          // GreenBox.Infrastructure/Constants/Constant.cs VipLevel
  var LOCATIONS = ['商品頁', '購物車', '結帳頁'];
  var OWNERS = ['Jimmy', 'Nina'];
  var PRODUCTS = [
    [30418, '大湖有機豐香草莓', '產地直送'], [30562, '屏東愛文芒果', '產地直送'], [29977, '雲林甜玉米', '產地直送'],
    [31204, '台東鳳梨釋迦', '產地直送'], [30871, '宜蘭三星蔥', '產地直送'], [28655, '澎湖野生白蝦', '產地直送'],
    [27403, '無加糖芒果乾', '蔬果乾貨'], [26118, '綜合堅果', '蔬果乾貨'], [25530, '冷凍鱸魚片', '冷凍超市'],
    [25871, '冷凍毛豆仁', '冷凍超市'], [24302, '寶寶蔬菜粥', '粥寶寶'], [23987, '益生菌', '益菓保']
  ];
  var STATUS = {
    draft: { text: '草稿', color: 'blue' },
    running: { text: '進行中', color: 'success' },
    paused: { text: '已暫停', color: 'warning' },
    ended: { text: '已結束', color: 'default' }
  };

  // 參加條件（只放會員屬性；在哪裡測放在測試位置）
  var FIELDS = {
    purchased: { label: '是否買過', kind: 'enum', ops: ['等於'], options: ['買過', '從未買過'] },
    tenure: { label: '入會天數', kind: 'number', ops: ['小於等於', '大於等於', '介於'] },
    firstOrder: { label: '首購後天數', kind: 'number', ops: ['小於等於', '大於等於', '介於'] },
    lineBought: { label: '近 N 天買過指定產線', kind: 'line', ops: ['買過', '沒買過'] },
    tier: { label: '會員等級', kind: 'multi', ops: ['為任一項', '排除任一項'], options: TIERS },
    history: { label: '未參與過指定實驗', kind: 'history', ops: ['排除 A、B 兩組', '只排除 A 組', '只排除 B 組'] }
  };
  var HISTORY_GROUPS = { '排除 A、B 兩組': ['A', 'B'], '只排除 A 組': ['A'], '只排除 B 組': ['B'] };

  // 分層欄位與常用範本（選了之後還能改）
  var STRATA = {
    tenure: { label: '入會天數', kind: 'number', templates: [
      { name: '三層：30 天內／31–180 天／181 天以上', layers: [{ name: '30 天內', from: 0, to: 30 }, { name: '31–180 天', from: 31, to: 180 }, { name: '181 天以上', from: 181, to: null }] }
    ] },
    firstOrder: { label: '首購後天數', kind: 'number', templates: [
      { name: '兩層：首購 30 天內／31 天以上', layers: [{ name: '首購 30 天內', from: 0, to: 30 }, { name: '首購 31 天以上', from: 31, to: null }] }
    ] },
    purchased: { label: '是否買過', kind: 'enum', options: ['買過', '從未買過'], templates: [
      { name: '新舊客兩層', layers: [{ name: '舊客', values: ['買過'] }, { name: '新客', values: ['從未買過'] }] }
    ] },
    tier: { label: '會員等級', kind: 'enum', options: TIERS, templates: [
      { name: '四層：每個等級一層', layers: TIERS.map(function (t) { return { name: t, values: [t] }; }) },
      { name: '兩層：一般會員／VIP 以上', layers: [{ name: '一般會員', values: ['一般會員'] }, { name: 'VIP 以上', values: ['VIP', 'VVIP', 'SVIP'] }] }
    ] },
    lineBought: { label: '近 N 天買過指定產線', kind: 'enum', options: ['買過', '沒買過'], templates: [
      { name: '兩層：買過／沒買過', layers: [{ name: '買過', values: ['買過'] }, { name: '沒買過', values: ['沒買過'] }] }
    ] }
  };

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function mix(h) { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; }
  function bucket(s) { return mix(hash(s)) % 100; }
  function rand(s) { return mix(hash(s)) / 4294967296; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  // 會員屬性快照：由會員編號決定，三頁看到的同一位會員屬性一致
  var MEMBER_CACHE = {};
  function member(id) {
    if (MEMBER_CACHE[id]) return MEMBER_CACHE[id];
    return (MEMBER_CACHE[id] = makeMember(id));
  }
  function makeMember(id) {
    var r = function (k) { return rand(k + ':' + id); };
    var tenure = Math.floor(Math.pow(r('t'), 1.7) * 2400);
    var purchased = r('p') < (tenure <= 30 ? 0.36 : 0.79);
    var firstOrder = purchased ? Math.floor(r('f') * (tenure + 1)) : null;
    var v = r('v');
    var tier = !purchased ? '一般會員' : v < 0.7 ? '一般會員' : v < 0.86 ? 'VIP' : v < 0.95 ? 'VVIP' : 'SVIP';
    var reach = [0.62, 0.34, 0.27, 0.11, 0.07, 0.31];
    var lines = {};
    if (purchased) LINES.forEach(function (l, i) { if (r('l' + i) < reach[i]) lines[l] = Math.floor(r('d' + i) * Math.min(firstOrder + 1, 420)); });
    return { id: id, tenure: tenure, purchased: purchased, firstOrder: firstOrder, tier: tier, lines: lines };
  }

  // 試算用的母體：近 30 天登入過的會員
  var POOL = [];
  for (var k = 0; k < 9826; k++) POOL.push(String(301000 + k * 43 + (mix(hash('id' + k)) % 40)));

  function numIn(v, from, to) { return v != null && v >= from && (to == null || v <= to); }
  function matchCondition(m, c) {
    var a = Number(c.value), b = Number(c.value2);
    switch (c.field) {
      case 'purchased': return (c.value === '買過') === m.purchased;
      case 'tenure': return c.op === '小於等於' ? m.tenure <= a : c.op === '大於等於' ? m.tenure >= a : numIn(m.tenure, a, b);
      case 'firstOrder':
        if (m.firstOrder == null) return false;
        return c.op === '小於等於' ? m.firstOrder <= a : c.op === '大於等於' ? m.firstOrder >= a : numIn(m.firstOrder, a, b);
      case 'lineBought':
        var hit = (c.lines || []).some(function (l) { return m.lines[l] != null && m.lines[l] <= Number(c.days); });
        return c.op === '沒買過' ? !hit : hit;
      case 'tier':
        var inside = (c.value || []).indexOf(m.tier) >= 0;
        return c.op === '排除任一項' ? !inside : inside;
    }
    return true;
  }

  function layerValue(strata, m) {
    switch (strata.field) {
      case 'tenure': return m.tenure;
      case 'firstOrder': return m.firstOrder;
      case 'purchased': return m.purchased ? '買過' : '從未買過';
      case 'tier': return m.tier;
      case 'lineBought':
        var hit = (strata.lines || []).some(function (l) { return m.lines[l] != null && m.lines[l] <= Number(strata.days); });
        return hit ? '買過' : '沒買過';
    }
    return null;
  }
  // 回傳層別索引；範圍沒蓋到、資料不足的落在最後的「其他」層
  function layerIndex(strata, m) {
    if (!strata || !strata.field) return 0;
    var kind = STRATA[strata.field].kind, v = layerValue(strata, m);
    for (var i = 0; i < strata.layers.length; i++) {
      var L = strata.layers[i];
      if (kind === 'number' ? (v != null && L.from != null && numIn(v, L.from, L.to)) : (L.values || []).indexOf(v) >= 0) return i;
    }
    return strata.layers.length;
  }
  function layerNames(strata) {
    if (!strata || !strata.field) return ['全部參與者'];
    return strata.layers.map(function (l) { return l.name || '（未命名）'; }).concat(['其他']);
  }
  function layerShare(exp, i, fallback) {
    var s = exp.strata;
    if (!s || !s.field) return fallback;
    var L = i < s.layers.length ? s.layers[i] : { shareA: s.otherShareA };
    return L && L.shareA != null && L.shareA !== '' ? Number(L.shareA) : fallback;
  }
  // 同一欄位裡各層範圍不可以重疊
  function strataErrors(strata) {
    var errs = [];
    if (!strata || !strata.field) return errs;
    var kind = STRATA[strata.field].kind, L = strata.layers;
    L.forEach(function (l, i) {
      if (!l.name) errs.push('第 ' + (i + 1) + ' 層沒有名稱');
      if (kind === 'number') {
        if (l.from == null || l.from === '') errs.push('「' + (l.name || '第 ' + (i + 1) + ' 層') + '」沒有填起始天數');
        else if (l.to != null && l.to !== '' && Number(l.to) < Number(l.from)) errs.push('「' + l.name + '」的結束天數小於起始天數');
      } else if (!(l.values || []).length) errs.push('「' + (l.name || '第 ' + (i + 1) + ' 層') + '」沒有選範圍');
    });
    for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) {
      var a = L[i], b = L[j], overlap;
      if (kind === 'number') {
        if (a.from == null || b.from == null || a.from === '' || b.from === '') continue;
        var aTo = a.to == null || a.to === '' ? Infinity : Number(a.to), bTo = b.to == null || b.to === '' ? Infinity : Number(b.to);
        overlap = Number(a.from) <= bTo && Number(b.from) <= aTo;
      } else overlap = (a.values || []).some(function (v) { return (b.values || []).indexOf(v) >= 0; });
      if (overlap) errs.push('「' + a.name + '」和「' + b.name + '」的範圍重疊，同一位會員會同時符合兩層');
    }
    return errs;
  }

  // 歷史實驗的分組紀錄（未參與過指定實驗、會員查詢共用）
  function ymd(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function dayList(from, to) {
    var out = [], d = new Date(from + 'T00:00:00'), end = new Date(to + 'T00:00:00');
    while (d <= end) { out.push(ymd(d)); d.setDate(d.getDate() + 1); }
    return out;
  }
  function shareAt(exp, date) {
    var h = exp.ratioHistory || [{ from: exp.startedAt, shareA: exp.shareA }], s = h[0].shareA;
    h.forEach(function (x) { if (date >= x.from) s = x.shareA; });
    return s;
  }
  function trafficAt(exp, date) {
    var h = exp.ratioHistory || [], t = h.length && h[0].traffic != null ? h[0].traffic : exp.traffic;
    h.forEach(function (x) { if (date >= x.from && x.traffic != null) t = x.traffic; });
    return t;
  }
  // 只看這個實驗本身的抽籤與分組，還沒套互斥群組
  function rawAssignment(exp, memberId) {
    if (!exp || exp.status === 'draft' || !exp.reach) return null;
    if (bucket(exp.id + ':reach:' + memberId) >= exp.reach) return null;
    var days = dayList(exp.startedAt, exp.endedAt || exp.pausedAt || TODAY);
    var date = days[Math.floor(rand(exp.id + ':day:' + memberId) * days.length)];
    var minute = Math.floor(rand(exp.id + ':min:' + memberId) * 840) + 480;
    var at = date + ' ' + String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
    var m = member(memberId), li = layerIndex(exp.strata, m), layer = exp.strata && exp.strata.field ? layerNames(exp.strata)[li] : '';
    if (bucket(exp.param + ':entry:' + memberId) >= exp.traffic) return { group: '未抽中', at: at, layer: '', share: null };
    var share = layerShare(exp, li, shareAt(exp, date));
    return { group: bucket(exp.param + ':arm:' + memberId) < share ? 'A' : 'B', at: at, layer: layer, share: share };
  }
  // 互斥群組：同群組裡更早分到 A 或 B、而且當時還沒結束的實驗佔用這位會員，這個實驗就不留紀錄
  function assignmentOf(exp, memberId, all) {
    var a = rawAssignment(exp, memberId);
    if (!a || !exp.mutex) return a;
    all = all || load();
    var taken = all.some(function (o) {
      if (o.id === exp.id || o.mutex !== exp.mutex) return false;
      if (o.endedAt && o.endedAt < a.at.slice(0, 10)) return false;
      var b = rawAssignment(o, memberId);
      if (!b || (b.group !== 'A' && b.group !== 'B') || b.at >= a.at) return false;
      return assignmentOf(o, memberId, all) !== null;
    });
    return taken ? null : a;
  }
  // 草稿試算用：同群組裡進行中、已暫停的實驗，已經把這位會員分到 A 或 B
  function occupied(exp, memberId, all) {
    if (!exp.mutex) return false;
    return all.some(function (o) {
      if (o.id === exp.id || o.mutex !== exp.mutex || (o.status !== 'running' && o.status !== 'paused')) return false;
      var a = assignmentOf(o, memberId, all);
      return a && (a.group === 'A' || a.group === 'B');
    });
  }
  function excludedBy(c, memberId, list) {
    var groups = HISTORY_GROUPS[c.op] || [];
    return (c.exps || []).some(function (id) {
      var a = assignmentOf(find(list, id), memberId, list);
      return a && groups.indexOf(a.group) >= 0;
    });
  }

  // 草稿的試算：近 30 天登入的會員套參加條件、參與比例、分層與比例
  function preview(exp, list) {
    var names = layerNames(exp.strata);
    var rows = names.map(function (n) { return { label: n, a: 0, b: 0 }; });
    var filter = exp.audience === 'filter';
    var excl = filter ? exp.conditions.filter(function (c) { return c.field === 'history'; }) : [];
    var rules = filter ? exp.conditions.filter(function (c) { return c.field !== 'history'; }) : [];
    var eligible = 0, enrolled = 0;
    POOL.forEach(function (id) {
      var m = member(id);
      if (excl.some(function (c) { return excludedBy(c, id, list); })) return;
      if (occupied(exp, id, list)) return;
      if (rules.length) {
        var ok = exp.match === 'any' ? rules.some(function (c) { return matchCondition(m, c); }) : rules.every(function (c) { return matchCondition(m, c); });
        if (!ok) return;
      }
      eligible++;
      if (bucket(exp.param + ':entry:' + id) >= Number(exp.traffic)) return;
      enrolled++;
      var i = layerIndex(exp.strata, m);
      if (bucket(exp.param + ':arm:' + id) < layerShare(exp, i, Number(exp.shareA))) rows[i].a++; else rows[i].b++;
    });
    return { pool: POOL.length, eligible: eligible, enrolled: enrolled, unselected: eligible - enrolled, rows: rows };
  }
  function actual(exp) {
    var rows = exp.actual.rows, enrolled = rows.reduce(function (s, r) { return s + r.a + r.b; }, 0);
    return { eligible: enrolled + exp.actual.unselected, enrolled: enrolled, unselected: exp.actual.unselected, rows: rows };
  }

  // 匯出會員分組：分群結果表的實際紀錄
  function exportRows(exp) {
    var out = [], k = 0, days = dayList(exp.startedAt, exp.endedAt || exp.pausedAt || TODAY);
    function row(group, layer, li) {
      var id = String(300000 + k * 41 + (mix(hash(exp.id + ':x' + k)) % 40));
      var date = days[Math.floor(rand(exp.id + ':xd' + k) * days.length)];
      var minute = Math.floor(rand(exp.id + ':xm' + k) * 840) + 480;
      var at = date + ' ' + String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
      var share = layerShare(exp, li, shareAt(exp, date)), traffic = trafficAt(exp, date);
      var ratio = '參與 ' + traffic + '%' + (group === '未抽中' ? '' : '・A／B ' + share + '／' + (100 - share));
      var version = group === 'A' ? exp.variantA : group === 'B' ? exp.variantB : '';
      out.push([id, group, version, at, group === '未抽中' ? '' : at, layer, ratio]);
      k++;
    }
    var strat = exp.strata && exp.strata.field;
    exp.actual.rows.forEach(function (r, li) {
      for (var i = 0; i < r.a; i++) row('A', strat ? r.label : '', li);
      for (var j = 0; j < r.b; j++) row('B', strat ? r.label : '', li);
    });
    for (var u = 0; u < exp.actual.unselected; u++) row('未抽中', '', 0);
    return [['會員編號', '組別', '版本名稱', '分到的時間', '首次曝光時間', '分到時的層別', '分到時的比例']].concat(out);
  }

  // 範例實驗
  var SEED = [
    { id: 'AB2611-01', status: 'ended', name: '商品頁資訊排序測試', code: 'product-info-order', param: 'q7m2', location: '商品頁',
      scope: { type: 'all', lines: [], products: [] }, audience: 'all', match: 'all', conditions: [], traffic: 50, shareA: 50,
      strata: { field: '' }, nonParticipant: 'A', endVariant: 'A', variantA: '現行排序', variantB: '規格資訊置頂',
      owner: 'Nina', endDate: '2026-11-24', mutex: '', startedAt: '2026-11-03', endedAt: '2026-11-24', reach: 34,
      notes: '主指標：首次看到後 24 小時內加入購物車率。\n結果：B 組高 0.4 個百分點，在誤差範圍內。維持現行排序，下一輪改測規格與出貨資訊並排。',
      actual: { unselected: 4958, rows: [{ label: '全部參與者', a: 2447, b: 2468 }] },
      log: [{ at: '2026-11-03 10:12', who: 'Nina', what: '開始實驗' },
        { at: '2026-11-24 23:59', who: '系統', what: '到了預計結束日，自動結束。結束後所有會員看 A 組・現行排序' }] },
    { id: 'AB2611-02', status: 'ended', name: '購物車提示文案測試', code: 'cart-hint-copy', param: 'w3x9', location: '購物車',
      scope: { type: 'all', lines: [], products: [] }, audience: 'filter', match: 'all',
      conditions: [{ field: 'tenure', op: '小於等於', value: 90 }], traffic: 100, shareA: 50,
      strata: { field: '' }, nonParticipant: 'A', endVariant: 'B', variantA: '現行提示', variantB: '新版提示',
      owner: 'Nina', endDate: '2026-11-30', mutex: '', startedAt: '2026-11-10', endedAt: '2026-11-28', reach: 12,
      notes: '主指標：進入結帳率。\n結果：B 組高 2.1 個百分點，推廣新版提示。',
      actual: { unselected: 0, rows: [{ label: '全部參與者', a: 1086, b: 1103 }] },
      log: [{ at: '2026-11-10 09:41', who: 'Nina', what: '開始實驗' },
        { at: '2026-11-28 17:20', who: 'Nina', what: '結束實驗。結束後所有會員看 B 組・新版提示' }] },
    { id: 'AB2612-01', status: 'running', name: '結帳頁免運差額提示', code: 'checkout-freeship-hint', param: 'h5k1', location: '結帳頁',
      scope: { type: 'all', lines: [], products: [] }, audience: 'all', match: 'all', conditions: [], traffic: 100, shareA: 50,
      strata: { field: 'tier', layers: clone(STRATA.tier.templates[0].layers), otherShareA: null },
      nonParticipant: 'A', variantA: '現行結帳頁', variantB: '顯示免運差額',
      owner: 'Nina', endDate: '2026-12-21', mutex: '結帳流程', startedAt: '2026-12-01', reach: 20,
      ratioHistory: [{ from: '2026-12-01', shareA: 20 }, { from: '2026-12-08', shareA: 50 }], notes: '',
      actual: { unselected: 0, rows: [{ label: '一般會員', a: 512, b: 1247 }, { label: 'VIP', a: 118, b: 263 }, { label: 'VVIP', a: 51, b: 117 }, { label: 'SVIP', a: 19, b: 44 }, { label: '其他', a: 6, b: 9 }] },
      log: [{ at: '2026-12-01 09:30', who: 'Nina', what: '開始實驗（A／B 比例 20／80）' },
        { at: '2026-12-08 10:05', who: 'Nina', what: 'A／B 比例 20／80 改為 50／50' }] },
    { id: 'AB2612-02', status: 'running', name: '結帳頁付款方式排序', code: 'checkout-payment-order', param: 'p8d4', location: '結帳頁',
      scope: { type: 'all', lines: [], products: [] }, audience: 'filter', match: 'all',
      conditions: [{ field: 'purchased', op: '等於', value: '買過' }], traffic: 20, shareA: 50,
      strata: { field: '' }, nonParticipant: 'A', variantA: '現行排序', variantB: 'LINE Pay 置頂',
      owner: 'Jimmy', endDate: null, mutex: '結帳流程', startedAt: '2026-12-04', reach: 15, notes: '',
      actual: { unselected: 1391, rows: [{ label: '全部參與者', a: 171, b: 172 }] },
      log: [{ at: '2026-12-04 11:18', who: 'Jimmy', what: '開始實驗' }] },
    { id: 'AB2612-03', status: 'paused', name: '購物車小幫手入口', code: 'cart-sprite-entry', param: 'z2r6', location: '購物車',
      scope: { type: 'all', lines: [], products: [] }, audience: 'filter', match: 'all',
      conditions: [{ field: 'tenure', op: '小於等於', value: 30 }], traffic: 100, shareA: 20,
      strata: { field: '' }, nonParticipant: 'A', visitKeep: true, variantA: '不顯示小幫手', variantB: '顯示小幫手',
      owner: 'Jimmy', endDate: '2026-12-16', mutex: '', startedAt: '2026-12-02', pausedAt: '2026-12-06', reach: 6,
      notes: '12/06 暫停：小幫手按鈕在 iPhone Safari 會蓋住前往結帳按鈕，修好再恢復。',
      actual: { unselected: 0, rows: [{ label: '全部參與者', a: 131, b: 509 }] },
      log: [{ at: '2026-12-02 14:03', who: 'Jimmy', what: '開始實驗' },
        { at: '2026-12-06 14:22', who: 'Jimmy', what: '暫停實驗。暫停期間所有會員看 A 組・不顯示小幫手' }] },
    { id: 'AB2612-04', status: 'draft', name: '產地直送商品頁改版', code: 'direct-product-page', param: 'c4n8', location: '商品頁',
      scope: { type: 'lines', lines: ['產地直送'], products: [] }, audience: 'all', match: 'all', conditions: [], traffic: 100, shareA: 50,
      strata: { field: '' }, nonParticipant: 'B', variantA: '舊版商品頁', variantB: '新版商品頁（重點區）',
      owner: 'Jimmy', endDate: null, mutex: '',
      notes: '主指標：加入購物車率（看過商品頁的人裡，有幾成加了購物車）、購買率（第一次看到後 7 天內，有幾成買了產地直送商品），都以人計。\n護欄：客訴率，結束三個月後回看。\n至少跑滿四週，涵蓋平日與假日各四輪。',
      log: [] },
    { id: 'AB2612-05', status: 'draft', name: '商品頁資訊排序 第二輪', code: 'product-info-order', param: 'n3w6', location: '商品頁',
      scope: { type: 'all', lines: [], products: [] }, audience: 'filter', match: 'all',
      conditions: [{ field: 'history', op: '排除 A、B 兩組', exps: ['AB2611-01'] }, { field: 'tenure', op: '小於等於', value: 365 },
        { field: 'tier', op: '為任一項', value: ['一般會員', 'VIP'] }],
      traffic: 20, shareA: 50, strata: { field: 'tenure', layers: clone(STRATA.tenure.templates[0].layers), otherShareA: null },
      nonParticipant: 'A', variantA: '現行排序', variantB: '規格與出貨並排', owner: 'Nina', endDate: null, mutex: '', notes: '', log: [] }
  ];

  function load() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.length) return s; } catch (e) {} return clone(SEED); }
  function store(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function list() { return load(); }
  function get(id) { return find(load(), id); }
  function save(exp) { var l = load(), i = l.findIndex(function (x) { return x.id === exp.id; }); if (i >= 0) l[i] = exp; else l.push(exp); store(l); }
  function remove(id) { store(load().filter(function (x) { return x.id !== id; })); }
  function nextId() {
    var n = load().filter(function (x) { return x.id.indexOf('AB2612-') === 0; }).map(function (x) { return Number(x.id.slice(7)); });
    return 'AB2612-' + String(Math.max.apply(null, n.concat([0])) + 1).padStart(2, '0');
  }
  function newParam() { return Math.random().toString(36).slice(2, 6); }
  function blank() {
    return { id: nextId(), status: 'draft', isNew: true, name: '', code: '', param: newParam(), location: '商品頁',
      scope: { type: 'all', lines: [], products: [] }, audience: 'all', match: 'all', conditions: [], traffic: 100, shareA: 50,
      strata: { field: '' }, nonParticipant: 'A', visitKeep: false, variantA: '', variantB: '', owner: '', endDate: null, mutex: '', notes: '', log: [] };
  }
  function copyOf(exp) {
    var c = clone(exp);
    ['startedAt', 'endedAt', 'pausedAt', 'endVariant', 'actual', 'ratioHistory', 'reach'].forEach(function (k) { delete c[k]; });
    c.id = nextId(); c.status = 'draft'; c.isNew = true; c.param = newParam(); c.name = exp.name + '（複製）'; c.log = []; c.copiedFrom = exp.id;
    return c;
  }
  function reset() { store(clone(SEED)); }
  function now() { var d = new Date(); return TODAY + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  // 一句話摘要（列表、確認視窗共用）
  function fmt(n) { return Number(n).toLocaleString('zh-TW'); }
  function conditionText(c, l) {
    var f = FIELDS[c.field];
    if (!f) return '';
    if (c.field === 'history') {
      var names = (c.exps || []).map(function (id) { var e = find(l || load(), id); return e ? e.name : id; });
      return '沒參與過「' + names.join('」「') + '」的 ' + HISTORY_GROUPS[c.op].join('、') + ' 組';
    }
    if (f.kind === 'number') return f.label + (c.op === '介於' ? ' ' + c.value + '–' + c.value2 + ' 天' : (c.op === '小於等於' ? ' ≤ ' : ' ≥ ') + c.value + ' 天');
    if (f.kind === 'enum') return c.value === '買過' ? '買過' : '從未買過';
    if (f.kind === 'line') return '近 ' + c.days + ' 天' + c.op + (c.lines || []).join('、');
    if (f.kind === 'multi') return f.label + (c.op === '排除任一項' ? '不是' : '為') + (c.value || []).join('、');
    return '';
  }
  function audienceText(exp, l) {
    if (exp.audience !== 'filter' || !exp.conditions.length) return '所有會員';
    var parts = exp.conditions.filter(function (c) { return c.field !== 'history'; }).map(function (c) { return conditionText(c, l); });
    var hist = exp.conditions.filter(function (c) { return c.field === 'history'; }).map(function (c) { return conditionText(c, l); });
    var main = parts.length ? parts.join(exp.match === 'any' ? '，或' : '，且') : '';
    return [main].concat(hist).filter(Boolean).join('；');
  }
  function scopeText(exp) {
    if (exp.location !== '商品頁' || !exp.scope || exp.scope.type === 'all') return exp.location + (exp.location === '商品頁' ? '・全部商品' : '');
    if (exp.scope.type === 'lines') return '商品頁・' + exp.scope.lines.join('、');
    var names = exp.scope.products.map(function (id) { var p = PRODUCTS.filter(function (x) { return String(x[0]) === String(id); })[0]; return p ? p[1] : id; });
    return '商品頁・' + (names.length > 2 ? names.slice(0, 2).join('、') + ' 等 ' + names.length + ' 項' : names.join('、'));
  }
  function allocationText(exp) {
    var parts = [];
    parts.push('參與 ' + exp.traffic + '%');
    parts.push('A／B ' + exp.shareA + '／' + (100 - exp.shareA));
    var out = parts.join('・');
    if (exp.strata && exp.strata.field) out += '，依' + STRATA[exp.strata.field].label + '分 ' + exp.strata.layers.length + ' 層';
    return out;
  }

  return {
    TODAY: TODAY, LINES: LINES, TIERS: TIERS, LOCATIONS: LOCATIONS, OWNERS: OWNERS, PRODUCTS: PRODUCTS, STATUS: STATUS,
    FIELDS: FIELDS, STRATA: STRATA, list: list, get: get, save: save, remove: remove, blank: blank, copyOf: copyOf, reset: reset,
    now: now, preview: preview, actual: actual, exportRows: exportRows, assignmentOf: assignmentOf, member: member,
    strataErrors: strataErrors, layerNames: layerNames, clone: clone, fmt: fmt, conditionText: conditionText,
    audienceText: audienceText, scopeText: scopeText, allocationText: allocationText, ymd: ymd
  };
})();
