/*
 * 贈品判斷。規則照官網 GreenBox.Service/Implementation/Gift/CartGiftService.cs 的 EvaluateGifts，
 * 欄位名稱沿用 GiftRuleDto。planGifts 是這次新增：把「該送的」跟「單內已有的」比對，算出要加、要補、送完的項目。
 */
(function (root) {
    'use strict';

    // 會員等級：任一條件符合即可；99＝首購，11／12／13＝VIP／VVIP／SVIP，精確比對
    function isMembershipEligible(limits, member) {
        if (!limits || limits.length === 0) { return true; }
        return limits.some(function (lim) {
            return lim === 99 ? member.isFirstOrder === true : member.vipLevel === lim;
        });
    }

    function evaluateGifts(cartItems, member, rules, declinedIds) {
        var goods = cartItems.filter(function (it) { return !it.isGift; });
        var triggered = [];
        if (goods.length === 0) { return triggered; }

        rules.forEach(function (rule) {
            if (rule.State !== 1 || !isMembershipEligible(rule.MembershipLimits, member)) { return; }
            var sameLine = goods.filter(function (it) {
                return it.type === rule.ProductionLine && it.temperatureType === rule.TemperatureLayer;
            });
            var reached, threshold;
            if (rule.RuleType === 0) {
                // 滿額贈：同產線、同溫層的商品金額
                reached = sameLine.reduce(function (s, it) { return s + it.price * it.quantity; }, 0);
                threshold = rule.ThresholdAmount;
            } else {
                // 買就送：整類看同產線、同溫層；指定商品只看名單
                var counted = rule.ApplyToCategory ? sameLine : goods.filter(function (it) {
                    return rule.TargetProductIds.indexOf(it.productId) >= 0;
                });
                reached = counted.reduce(function (s, it) { return s + it.quantity; }, 0);
                threshold = rule.ThresholdQuantity;
            }
            if (reached < threshold) { return; }
            var multiplier = rule.Repeatable ? Math.floor(reached / threshold) : 1;
            triggered.push({ rule: rule, quantity: rule.GiftQuantity * multiplier, isDeclined: declinedIds.indexOf(rule.Id) >= 0 });
        });
        return triggered;
    }

    /*
     * 回傳每一項贈品要怎麼處理。status：
     *   add 加入 / topup 補足 / enough 數量一致 / reduce 調回應送數量 / remove 已不符合 / soldout 庫存不夠 / declined 客人不要
     * gifts 是贈品資料（庫存），以 productDetailId 為鍵。
     */
    function planGifts(cartItems, member, rules, declinedIds, gifts) {
        var lines = [], need = {}, order = [];

        evaluateGifts(cartItems, member, rules, declinedIds).forEach(function (t) {
            var id = t.rule.ProductDetailId;
            if (t.isDeclined) {
                lines.push({ status: 'declined', productDetailId: id, quantity: t.quantity, rules: [t.rule] });
                return;
            }
            var before = need[id] ? need[id].quantity : 0;
            // 跟官網一樣：庫存不夠應送數量時，那一項整個不送
            if (before + t.quantity > gifts[id].stock) {
                lines.push({ status: 'soldout', productDetailId: id, quantity: t.quantity, stock: gifts[id].stock - before, rules: [t.rule] });
                return;
            }
            if (!need[id]) { need[id] = { quantity: 0, rules: [] }; order.push(id); }
            need[id].quantity += t.quantity;
            need[id].rules.push(t.rule);
        });

        order.forEach(function (id) {
            var n = need[id];
            var row = cartItems.filter(function (it) { return it.isGift && it.productDetailId === id; })[0];
            var has = row ? row.quantity : 0;
            var status = has === 0 ? 'add'
                : has < n.quantity ? 'topup'
                : has > n.quantity ? 'reduce'
                : 'enough';
            lines.push({ status: status, productDetailId: id, quantity: n.quantity, has: has, rules: n.rules });
        });

        // 之前帶入、現在已經不符合的拿掉。客服自己搜尋加入的贈品沒有 giftRules，不動
        cartItems.forEach(function (it) {
            if (it.isGift && it.giftRules && !need[it.productDetailId]) {
                lines.push({ status: 'remove', productDetailId: it.productDetailId, quantity: 0, has: it.quantity, rules: [] });
            }
        });
        return lines;
    }

    // 送單前要提醒的項目：該送、單內沒有或不夠。客服帶入後自己刪掉或改少的不再提醒
    function pendingGifts(lines, dismissed) {
        return lines.filter(function (l) {
            return (l.status === 'add' || l.status === 'topup') && l.quantity > (dismissed[l.productDetailId] || 0);
        });
    }

    // 按鈕狀態：todo 有不一致 / done 跟規則一致 / none 沒有贈品
    function giftState(lines) {
        var has = function (list) { return lines.some(function (l) { return list.indexOf(l.status) >= 0; }); };
        return has(['add', 'topup', 'reduce', 'remove']) ? 'todo' : has(['enough']) ? 'done' : 'none';
    }

    var api = { evaluateGifts: evaluateGifts, planGifts: planGifts, pendingGifts: pendingGifts, giftState: giftState };
    if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.GiftRules = api; }
})(this);
