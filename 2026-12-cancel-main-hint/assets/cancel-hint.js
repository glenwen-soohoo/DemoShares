/*
  取消主單的付款提示：兩個 demo 頁共用的判斷。
  正式實作時主站寫在 OrderIndex.js／Index.cshtml，農友平台寫在 web/src 底下共用的一支，
  規則以 Obsidian「取消主單提示_業務.md」為準。

  isPay 對應訂單的付款狀態：1 未付款、2 已付款、3 未退款、4 已退款
*/
(function (global) {
  var TEXT = {
    cod: '此為貨到付款主單，若只取消主單請以其他管道向客人收款',
    paid: '此單為已付款主單，請確認是否需要將金額改掛副單及部份退款',
    unpaid: '此為未付款主單，若只取消主單請以其他管道向客人收款'
  };

  // 回傳 'cod' | 'paid' | 'unpaid' | null。只有含副單的主單才需要提示
  function hintKind(order) {
    if (!order.isSplitMain) return null;
    if (order.paymentType === '貨到付款') return 'cod';
    if (order.isPay === 2) return 'paid';
    if (order.isPay === 1) return 'unpaid';
    return null; // 未退款、已退款：已經在走退款，不提示
  }

  // 批量用：依提示種類分組，順序固定為貨到付款、未付款、已付款
  function groupByHint(orders) {
    var groups = { cod: [], unpaid: [], paid: [] };
    orders.forEach(function (o) {
      var k = hintKind(o);
      if (k) groups[k].push(o);
    });
    return [
      { kind: 'cod', label: '貨到付款主單', orders: groups.cod },
      { kind: 'unpaid', label: '未付款主單', orders: groups.unpaid },
      { kind: 'paid', label: '已付款主單', orders: groups.paid }
    ].filter(function (g) { return g.orders.length > 0; });
  }

  // 對照切換：body[data-mode="before"|"after"]，存在網址 hash 讓重新整理後維持
  function initModeToggle() {
    var mode = location.hash === '#before' ? 'before' : 'after';
    function apply(m) {
      mode = m;
      document.body.setAttribute('data-mode', m);
      document.querySelectorAll('[data-set-mode]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-set-mode') === m);
      });
      history.replaceState(null, '', '#' + m);
    }
    document.querySelectorAll('[data-set-mode]').forEach(function (b) {
      b.addEventListener('click', function () { apply(b.getAttribute('data-set-mode')); });
    });
    apply(mode);
    return function () { return mode; };
  }

  global.CancelHint = { TEXT: TEXT, hintKind: hintKind, groupByHint: groupByHint, initModeToggle: initModeToggle };
})(window);
