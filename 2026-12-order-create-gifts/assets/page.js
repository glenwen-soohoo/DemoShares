/*
 * 建單頁的操作。既有行為照 Scripts/Admin/Web/Orders/order-create-payment.js，後端查詢改用 demo-data.js。
 * 標「新增」的是這次需求。
 */
(function ($) {
    'use strict';
    var DATA = window.DemoData;
    var LINES = [7, 9, 2];
    var LINE_NAME = { 2: '快速到貨', 7: '冷凍專區', 9: '粥寶寶專區' };
    var SEARCH_LINE_NAME = { 2: '快速到貨', 7: '冷凍專區', 9: '無毒農小廚房' };
    var TEMP_NAME = { 1: '常溫', 2: '冷藏', 3: '冷凍' };
    var FREE_SHIPPING = 1500, FREIGHT = 150, COD_FEE = 30;
    var MODE_MEMBER = 0, MODE_GUEST = 1, MODE_CREATE = 2;

    var products = {}, cart = [], member = null, nextId = 1, selected = null;
    var dismissed = {};      // 新增：客服帶入後刪掉或改少的贈品，送單前不再提醒

    function esc(s) { return $('<i>').text(s == null ? '' : s).html().replace(/"/g, '&quot;'); }
    function money(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
    function notify(text) { alertify.alert(esc(text)); }

    // ───────── 購物車 ─────────
    function findRow(pdid) { return cart.filter(function (c) { return c.productDetailId === pdid; })[0]; }

    function addItem(pdid, quantity) {
        var row = findRow(pdid);
        if (row) { row.quantity = Math.min(row.quantity + quantity, row.stock); return row; }
        row = $.extend({ id: nextId++ }, products[pdid]);
        row.quantity = Math.min(quantity, row.stock);
        cart.push(row);
        return row;
    }

    function lineFreight(rows) {
        var amount = rows.reduce(function (s, c) { return s + c.price * c.quantity; }, 0);
        return { amount: amount, freight: amount > 0 && amount < FREE_SHIPPING ? FREIGHT : 0, gap: FREE_SHIPPING - amount };
    }

    function qtyCell(c) {
        var max = Math.min(c.stock, 100), html = '';
        for (var k = 1; k <= max; k++) { html += '<option value="' + k + '"' + (k === c.quantity ? ' selected' : '') + '>' + k + '</option>'; }
        return '<select class="cart-qty select-product-amount" data-id="' + c.id + '" aria-label="數量">' + html + '</select>'
            + (c.stock >= 12 ? '<span class="cart-stock">剩餘 ' + c.stock + ' 組</span>' : '<span class="cart-stock is-low">最後 ' + c.stock + ' 組</span>');
    }

    // 新增：贈品列前面標「買就送／滿額贈」，客服自己搜尋加入的標「贈品」
    function giftTag(c) {
        if (!c.isGift) { return ''; }
        var names = (c.giftRules || []).map(function (r) { return ruleTypeName(r); });
        return '<span class="cart-gift-tag">' + (names.length ? names.join('、') : '贈品') + '</span>';
    }

    function renderCart() {
        var html = '<table class="oc-tb cart-tb"><thead><tr>'
            + '<th class="mid" style="width:76px;">溫層</th><th class="mid" style="width:100px;">圖片</th><th>品名</th><th style="width:104px;">出貨時間</th>'
            + '<th class="num" style="width:72px;">單價</th><th class="num" style="width:104px;">數量</th><th class="num" style="width:88px;">小計</th><th class="num" style="width:72px;">刪除</th>'
            + '</tr></thead><tbody>';
        if (!cart.length) { html += '<tr><td colspan="8" class="cart-empty">購物車是空的。</td></tr>'; }
        LINES.forEach(function (line) {
            var rows = cart.filter(function (c) { return c.type === line; });
            if (!rows.length) { return; }
            var f = lineFreight(rows);
            html += '<tr class="ln-head"><td colspan="8"><div class="grp-row"><span>' + LINE_NAME[line] + '</span>'
                + '<span class="ln-why' + (f.freight ? ' is-warn' : '') + '">' + (f.freight ? '還差 ' + f.gap + ' 免運' : '已達免運門檻') + '</span></div></td></tr>';
            [3, 2, 1].forEach(function (temp) {
                var group = rows.filter(function (c) { return c.temperatureType === temp; });
                group.forEach(function (c, i) {
                    html += '<tr class="cartitem' + (c.isGift ? ' is-gift' : '') + '" data-pdid="' + c.productDetailId + '">'
                        + (i === 0 ? '<td class="tp-cell" rowspan="' + group.length + '"><div class="tp-name">' + TEMP_NAME[temp] + '</div></td>' : '')
                        + '<td class="pic-cell"><img class="cart-pic" src="' + c.pic + '" alt="' + esc(c.name) + '" /></td>'
                        + '<td>' + giftTag(c) + esc(c.name) + '<div class="spec">(規格:' + esc(c.spec) + ')</div>'
                        + '</td><td class="ship-cell">01/04 ~ 01/08</td><td class="num">' + money(c.price) + '</td><td class="num">' + qtyCell(c) + '</td>'
                        + '<td class="num">' + money(c.price * c.quantity) + '</td>'
                        + '<td class="num"><button type="button" class="oc-btn del-product" data-id="' + c.id + '">刪除</button></td></tr>';
                });
            });
            html += '<tr class="ln-sum"><td colspan="5"></td><td class="num lbl">總計</td><td class="num v">' + money(f.amount) + '</td><td></td></tr>'
                + '<tr class="ln-sum"><td colspan="5"></td><td class="num lbl">運費</td><td class="num v">' + f.freight + '</td><td></td></tr>'
                + '<tr class="ln-sum is-total"><td colspan="5"></td><td class="num lbl">合計</td><td class="num v">' + money(f.amount + f.freight) + '</td><td></td></tr>';
        });
        $('#cart-items').html(html + '</tbody></table>');
        updateGiftButton();
        updatePaymentTotal();
    }

    function updatePaymentTotal() {
        var amount = 0, freight = 0;
        LINES.forEach(function (line) {
            var f = lineFreight(cart.filter(function (c) { return c.type === line; }));
            amount += f.amount; freight += f.freight;
        });
        var cod = $('input[name=PaymentType]:checked').val() === '貨到付款';
        var bonus = parseInt($('#Bonus').val(), 10) || 0;
        var total = Math.max(0, amount + freight - bonus + (cod ? COD_FEE : 0));
        $('#total').text(amount);
        $('#fee').toggle(cod);
        $('#row-bonus').toggle(bonus > 0); $('#amt-bonus').text('-' + bonus);
        $('#shipping').toggle(freight > 0); $('#amt-freight').text('+' + freight);
        $('#amount_cart-total').text(total);
        var custom = parseInt($('#CustomTotal').val(), 10);
        $('#amount_cart-total').toggleClass('is-overridden', !isNaN(custom)).closest('.v').toggleClass('is-overridden', !isNaN(custom));
        $('#amt-custom-note').toggle(!isNaN(custom)).text(isNaN(custom) ? '' : '已手動修改：送出時訂單總計會是 ' + custom + ' 元（自動計算為 ' + total + ' 元）');
        refreshInstalmentPreview(isNaN(custom) ? total : custom);
    }

    function refreshInstalmentPreview(total) {
        var show = $('input[name=PaymentType]:checked').val() === '信用卡' && $('input[name=isPay]:checked').val() === '1' && total > 0;
        $('#instalment-preview').toggle(show);
        $('#instalment-preview-total, #instalment-preview-onetime').text('$' + money(total));
        $('#instalment-preview-row-3, #instalment-preview-row-6, #instalment-preview-below, #instalment-preview-bank').hide();
        $('#instalment-preview-not-open').show();
    }

    // ───────── 會員 ─────────
    function memberMode() { return parseInt($('input[name=MemberMode]:checked').val(), 10) || MODE_MEMBER; }

    function setMember(m) {
        member = m;
        $('#VolunteersId').val(m ? m.id : '');
        $('#noresult, #vol-multi, #vol-create-hint').hide();
        $('#Bonus').val('');
        $('#bonusBlock').toggle(!!m && m.bonus > 0); $('#BonusMax').text(m ? m.bonus : '');
        $('#rcv').text(m ? '不指定' : '無');
        $('#VolRemark').text((m && m.remarks) || '無');
        $('#orderremarks').text((m && m.orderRemarks) || '無');
        $('#internalremarks').text('無');
        $('#vedit').toggle(!!m);
        var n = m ? 1 + (m.remarks ? 1 : 0) + (m.orderRemarks ? 1 : 0) : 0;
        $('#carry-cnt').text(m ? n + ' 項' : '查詢後帶出');
        $('.oc-carry').prop('open', n > 0);
        $('#coupon-lead').toggle(!m);
        $('.couponArea').toggle(!!m).html('<div class="editor-field"><div><input type="radio" name="RadCoupon" class="rad-coupon" value="0" checked /> 不使用優惠券</div>'
            + '<div style="color:#999;">這位會員目前沒有可用的優惠券。</div></div>');
        $('#presentVoucherArea').html('<span class="gvu-empty">' + (m ? '這位會員目前沒有可用的禮物券。（已兌換、已過期的不會列出）'
            : memberMode() === MODE_GUEST ? '非會員不能使用禮物券。券是發給特定會員的，沒有會員身分就查不到、也不能兌換。' : '先查詢會員，才會列出他的禮物券。') + '</span>');
        if (m) { $('#Buyer_Name').val(m.name); $('#Buyer_Mobile').val(m.mobile); clearError($('#Buyer_Name, #Buyer_Mobile')); }
        updateGiftButton();
        updatePaymentTotal();
    }

    function lookupMember() {
        var mobile = $.trim($('#VolMobile').val());
        if (!mobile) { alertify.error('請先填寫會員手機。'); $('#VolMobile').focus(); return; }
        var m = DATA.MEMBERS.filter(function (x) { return x.mobile === mobile; })[0];
        setMember(m || null);
        if (!m) { $('#Buyer_Name, #Buyer_Mobile').val(''); $('#noresult').show(); }
    }

    function createMember() {
        var mobile = $.trim($('#VolMobile').val());
        if (!/^[0-9]+$/.test(mobile)) { notify('請先填寫正確的會員手機。'); return; }
        var exist = DATA.MEMBERS.filter(function (x) { return x.mobile === mobile; })[0];
        if (exist) {
            $('#vol-create-hint').show().html('<span style="color:#b36b00;">這支手機已經是會員 #' + exist.id + '（' + esc(exist.name) + '），不會重複建立。</span>');
            return;
        }
        setMember({ id: 900100, mobile: mobile, name: $('#Buyer_Name').val(), vipLevel: 0, isFirstOrder: true, bonus: 0, remarks: '', orderRemarks: '', declined: [] });
        $('#vol-create-hint').show().html('<span style="color:#2F6B1F;">已建立會員 #900100，將以此訂單資訊帶入會員資料。</span>');
    }

    function syncMemberMode() {
        var mode = memberMode();
        $('#VolMobile').prop('disabled', mode === MODE_GUEST).val('');
        $('#vol-action-btn').prop('disabled', mode === MODE_GUEST).text(mode === MODE_CREATE ? '建立會員' : '查詢');
        setMember(null);
    }

    // ───────── 新增：贈品 ─────────
    function ruleTypeName(rule) { return rule.RuleType === 0 ? '滿額贈' : '買就送'; }

    function currentPlan() {
        var who = member || { vipLevel: 0, isFirstOrder: false, declined: [] };
        return window.GiftRules.planGifts(cart, who, DATA.RULES, who.declined, products);
    }

    var GIFT_BTN = { todo: '自動帶入贈品', done: '贈品已帶入', none: '無贈品' };

    // 商品、會員、贈品數量一有變動就重算，按鈕文字跟著換
    function updateGiftButton() {
        var state = window.GiftRules.giftState(currentPlan());
        $('#import-gifts-btn').text(GIFT_BTN[state]).prop('disabled', state !== 'todo').toggleClass('oc-btn-primary', state === 'todo');
    }

    function importGifts() {
        var soldout = [];
        dismissed = {};
        currentPlan().forEach(function (l) {
            var row = findRow(l.productDetailId);
            if (l.status === 'declined') { return; }
            if (l.status === 'soldout') { soldout.push(products[l.productDetailId].name); return; }
            if (l.status === 'remove') { cart.splice(cart.indexOf(row), 1); return; }
            if (!row) { row = addItem(l.productDetailId, l.quantity); }
            row.quantity = l.quantity;
            row.giftRules = l.rules;
        });
        renderCart();
        if (soldout.length) { alertify.error(esc(soldout.join('、')) + '已送完，沒有帶入'); }
    }

    // 贈品被客服刪掉或改少：記下來，送單前不再提醒這一項
    function giftTouched(pdid) {
        currentPlan().forEach(function (l) {
            if (l.productDetailId === pdid && (l.status === 'add' || l.status === 'topup')) { dismissed[pdid] = l.quantity; }
        });
    }

    // 送單前提醒：帶入後留在頁面，讓客服看過再送；叉叉只關視窗、不送單
    function remindGifts(pending) {
        var partly = pending.some(function (l) { return l.has > 0; });
        $('#gift-remind-meta').text(partly ? '這張單還有 ' + pending.length + ' 項贈品沒帶齊' : '這張單符合 ' + pending.length + ' 項贈品，還沒帶入');
        $('#gift-remind-body').html(pending.map(function (l) {
            var g = products[l.productDetailId];
            return '<tr><td>' + esc(g.name) + '</td><td>' + esc(g.spec) + '</td><td class="num">' + (l.quantity - l.has) + '</td></tr>';
        }).join(''));
        $('#gift-remind-modal').stop(true, true).fadeIn(200);
    }

    // ───────── 送單 ─────────
    function clearError($el) { $el.each(function () { $('[data-valmsg-for="' + this.name + '"]').attr('class', 'field-validation-valid').empty(); }); }

    function validateForm() {
        var ok = true, fields = ['Buyer.Name', 'Buyer.Mobile', 'Receiver.Name', 'Receiver.Mobile', 'Address'];
        fields.forEach(function (name) {
            var $el = $('[name="' + name + '"]'), blank = !$.trim($el.val());
            $('[data-valmsg-for="' + name + '"]').attr('class', blank ? 'field-validation-error' : 'field-validation-valid').text(blank ? '必填欄位' : '');
            if (blank) { ok = false; }
        });
        return ok && !!$('input[name=PaymentType]:checked').val() && !!$('input[name=ReceiveTime]:checked').val();
    }

    function check() {
        if (memberMode() === MODE_MEMBER && !member) { notify('請先查詢會員資料！'); return; }
        if (memberMode() === MODE_CREATE && !member) { notify('請先按「建立會員」，會員建好之後折抵與券才帶得進來。'); return; }
        if (parseInt($('#Bonus').val(), 10) > parseInt($('#BonusMax').text(), 10)) { $('#BonusValid').show(); notify('購物金超過可使用上限！'); return; }
        $('#BonusValid').hide();
        if (!cart.length) { notify('購物車是空的，請先加入商品。'); return; }
        var ok = validateForm();
        $('#invalid').toggle(!ok);
        if (!ok) { notify('資料不齊全，請檢查必填欄位！'); return; }

        // 新增：欄位都檢查過，最後才提醒贈品
        var pending = window.GiftRules.pendingGifts(currentPlan(), dismissed);
        if (pending.length) { remindGifts(pending); return; }
        submitOrder();
    }

    function submitOrder() {
        var $btn = $('#create_order_btn').prop('disabled', true).val('處理中...');
        setTimeout(function () {
            $btn.prop('disabled', false).val('新增訂單');
            alertify.alert('訂單新增成功！！搜尋編號：1286034');
            $('#dev-sent').html('<b>剛才送出的訂單內容</b><br>' + cart.map(function (c) {
                return (c.isGift ? '［贈品］' : '') + esc(c.name) + ' × ' + c.quantity;
            }).join('<br>'));
        }, 600);
    }

    // ───────── 複製訂單／匯入文字檔 ─────────
    function resetProductInput() { selected = null; $('#ProductName_0').val('').focus(); $('#Amount_0').val(1); }

        function findCopyOrder() {
        var no = $.trim($('#copy-order-no').val());
        if (!no) { notify('請輸入訂單編號。'); return; }
        $('#copy-order-err').hide(); $('#copy-order-meta').text('訂單 ' + no + '　2026/12/02　3 項商品').show();
        var items = [[190101, 6], [190202, 2], [190301, 1]];
        $('#copy-order-body').html(items.map(function (it) {
            var g = products[it[0]];
            return '<tr><td><input type="checkbox" class="copy-order-check" data-pdid="' + it[0] + '" checked /></td><td>' + esc(g.name) + '</td><td>' + esc(g.spec)
                + '</td><td class="num"><input type="number" class="copy-order-qty" min="1" value="' + it[1] + '" /></td><td></td></tr>';
        }).join(''));
        $('#copy-order-result').show(); syncCopyBtn();
    }
    function syncCopyBtn() {
        var n = $('.copy-order-check:checked').length;
        $('#copy-order-add').prop('disabled', !n).text(n ? '批次加入購物車（' + n + ' 項）' : '批次加入購物車');
    }
    function parseImport() {
        var rows = $.trim($('#import-text-input').val()).split(/\n+/).filter($.trim);
        if (!rows.length) { notify('請輸入或貼上商品文字'); return; }
        $('#import-result-body').html(rows.map(function (line) {
            var m = $.trim(line).match(/^(.+?)[\s xX*×]+(\d+)$/), name = m ? $.trim(m[1]) : $.trim(line), qty = m ? +m[2] : 1;
            var hit = DATA.PRODUCTS.filter(function (g) { return !g.isGift && g.name.indexOf(name) >= 0; })[0];
            return '<tr class="' + (hit ? '' : 'is-off') + '"><td><input type="checkbox" class="import-item-check"' + (hit ? ' checked data-pdid="' + hit.productDetailId + '"' : ' disabled') + ' /></td><td class="co-name">' + esc(name)
                + '</td><td class="num"><input type="number" class="import-qty" min="1" value="' + qty + '" /></td><td>' + (hit ? esc(hit.name + '（' + hit.spec + '）') : '找不到商品') + '</td><td class="num">' + (hit ? '<button type="button" class="oc-btn import-one">加入</button>' : '') + '</td></tr>';
        }).join(''));
        $('#import-result-area').show();
    }
    function addRows($checks, qtySel) {
        $checks.each(function () { addItem(+$(this).data('pdid'), Math.max(1, parseInt($(this).closest('tr').find(qtySel).val(), 10) || 1)); });
        if ($checks.length) { renderCart(); }
        return $checks.length;
    }

    // ───────── 情境 ─────────
    function loadScenario(s) {
        $('.jconfirm').remove();
        $('#Ordersform').get(0).reset();
        $('.mk-mask').stop(true, true).hide(); $('.field-validation-error').attr('class', 'field-validation-valid').empty();
        $('#invalid, #zone-tag, #BonusValid, #invoice-company-block').hide(); $('#dev-sent').empty();
        products = {}; cart = []; dismissed = {}; selected = null;
        DATA.PRODUCTS.forEach(function (g) {
            products[g.productDetailId] = $.extend({}, g, s.giftStock && g.productDetailId in s.giftStock ? { stock: s.giftStock[g.productDetailId] } : {});
        });
        syncMemberMode();
        s.cart.forEach(function (c) { addItem(c[0], c[1]); });
        if (s.member !== null) {
            var m = DATA.MEMBERS[s.member];
            $('#VolMobile').val(m.mobile); setMember(m);
            $('#copy').prop('checked', true).trigger('change');
            $('input[name=ReceiveTime][value=4]').prop('checked', true);
            $('input[name=PaymentType][value="ATM轉帳"]').prop('checked', true);
        }
        renderCart();
        $('#ProductName_0').autocomplete('option', 'source', searchLabels());
        $('#dev-list button').removeClass('is-on').filter('[data-key=' + s.key + ']').addClass('is-on');
        $('#dev-look').html(esc(s.look) + (s.member === null ? '<br>會員手機：' + DATA.MEMBERS.map(function (x) { return '<br>' + x.mobile + '（' + x.levelName + '）'; }).join('') : ''));
        history.replaceState(null, '', '#' + s.key);
        if (s.member === null) { $('html, body').scrollTop(0); } else { $('html, body').scrollTop($('#moreitem').offset().top - 140); }
        if (s.submit) { check(); }
    }

    // 搜尋框的文字格式照 CreatePaymentViewModel.CollectProductStr；庫存 0 的不列
    function searchLabels() {
        return $.map(products, function (g) { return g; }).filter(function (g) { return g.stock > 0; }).map(function (g) {
            var unit = g.spec.replace(/^[0-9]+/, '');
            return g.productId + '-' + g.productDetailId + '-' + g.name + ' ( 價格:' + g.price + '元、規格-' + g.spec + ' 剩餘:' + g.stock + ' ' + unit + ') (' + SEARCH_LINE_NAME[g.type] + ')';
        });
    }

    $(function () {
        document.documentElement.style.setProperty('--oc-header-h', ($('header.header').outerHeight() || 48) + 'px');
        $('#Ordersform').on('submit', function (e) { e.preventDefault(); });
        $('#create_order_btn').on('click', function (e) { e.preventDefault(); check(); });
        $('#dataState').text('');
        $('#ProductName_0').autocomplete({ source: [], select: function (e, ui) { selected = +ui.item.label.split('-')[1]; } }).on('input', function () { selected = null; });
        $('#CustomOrderTime').datepicker({ dateFormat: 'yy/mm/dd' });

        $('#cart-btn').on('click', function () {
            if (!selected) { return; }
            addItem(selected, Math.max(1, parseInt($('#Amount_0').val(), 10) || 1));
            resetProductInput(); renderCart();
        });
        $('#cart-items').on('change', '.cart-qty', function () {
            var id = +$(this).data('id'), row = cart.filter(function (c) { return c.id === id; })[0];
            row.quantity = +this.value;
            if (row.isGift) { giftTouched(row.productDetailId); renderCart(); } else { renderCart(); }
        }).on('click', '.del-product', function () {
            var id = +$(this).data('id'), row = cart.filter(function (c) { return c.id === id; })[0];
            cart.splice(cart.indexOf(row), 1);
            if (row.isGift) { giftTouched(row.productDetailId); renderCart(); } else { renderCart(); }
        });
        $('#clear-cart-btn').on('click', function () {
            $.confirm({
                title: '<div class="oc-cf-title">清空購物車</div>', content: '<div class="oc-cf-body">確定要清空購物車內所有商品嗎？</div>',
                confirmButton: '清空', cancelButton: '取消', confirmButtonClass: 'btn-danger',
                confirm: function () { cart = []; dismissed = {}; renderCart(); alertify.success('已清空購物車'); }
            });
        });
        $('#import-gifts-btn').on('click', importGifts); // 新增
        $('#gift-remind-import').on('click', function () {
            $('#gift-remind-modal').fadeOut(200);
            importGifts();
            $('html, body').scrollTop($('#import-gifts-btn').offset().top - 200);
        });
        $('#gift-remind-skip').on('click', function () { $('#gift-remind-modal').fadeOut(200); submitOrder(); });

        $('input[name=MemberMode]').on('change', syncMemberMode);
        $('#vol-action-btn').on('click', function () { if (memberMode() === MODE_CREATE) { createMember(); } else { lookupMember(); } });
        $('#VolMobile').on('change', function () { if (memberMode() === MODE_MEMBER) { lookupMember(); } else { setMember(null); } });
        $('#copy').on('change', function () {
            if (!this.checked) { return; }
            $('#Receiver_Name').val($('#Buyer_Name').val()); $('#Receiver_Mobile').val($('#Buyer_Mobile').val());
            if (member && member.address) { $('#Address').val(member.address).trigger('change'); $('#Remarks').val(member.orderRemarks); }
            clearError($('#Receiver_Name, #Receiver_Mobile, #Address'));
        });
        $('#Address').on('change', function () {
            $('#zone-tag').toggle(!!$.trim(this.value)).text('宅配').css({ backgroundColor: '#f0f0f0', color: '#555555' });
        });
        $('input[name=PaymentType]').on('change', function () {
            var hide = this.value === '其他' || this.value === '無';
            $('#Bonus').val(''); $('#bonusBlock').toggle(!hide && !!member && member.bonus > 0); updatePaymentTotal();
        });
        $('input[name=isPay]').on('change', updatePaymentTotal);
        $('#Bonus, #CustomTotal').on('input change', updatePaymentTotal);
        $('#check-code-btn').on('click', function () { if ($.trim($('#PromoteCode').val())) { alertify.error('無此折扣碼'); $('#PromoteCode').val(''); } });
        $('[name="InvoiceInfo.InvoiceType"]').on('change', function () { $('#invoice-company-block').toggle(this.value === '三聯式'); });
        $('input[name=DeliveryType]').on('click', function (e) {
            if (this.value !== '4') { $('#StoreName').val(''); return; }
            e.preventDefault();
            $.confirm({
                title: '<div class="oc-cf-title">選擇全家物流</div>',
                content: '<div class="oc-cf-body">選擇全家物流將進入店鋪選擇頁<br>★點擊後不可新增修改訂購商品<br>★出貨日期無法指定<br>確認繼續進行?</div>',
                confirmButton: '確定', cancelButton: '取消',
                confirm: function () { $('input[name=DeliveryType][value=4]').prop('checked', true); $('#StoreName').val('全家示範店'); }
            });
        });

        $('#copy-order-btn').on('click', function () { $('#copy-order-modal').fadeIn(200); $('#copy-order-no').focus(); });
        $('#import-products-btn').on('click', function () { $('#import-modal').fadeIn(200); });
        $('.mk-close').on('click', function () { $(this).closest('.mk-mask').fadeOut(200); });
        $('.mk-mask').on('click', function (e) { if (e.target === this) { $(this).fadeOut(200); } });
        $('#copy-order-find').on('click', findCopyOrder);
        $('#copy-order-no').on('keydown', function (e) { if (e.which === 13) { e.preventDefault(); findCopyOrder(); } });
        $('#copy-order-all').on('change', function () { $('.copy-order-check').prop('checked', this.checked); syncCopyBtn(); });
        $('#copy-order-body').on('change', '.copy-order-check', syncCopyBtn);
        $('#copy-order-add').on('click', function () { if (addRows($('.copy-order-check:checked'), '.copy-order-qty')) { $('#copy-order-modal').fadeOut(200); } });
        $('#import-parse-btn').on('click', parseImport);
        $('#import-check-all').on('change', function () { $('.import-item-check:not(:disabled)').prop('checked', this.checked); });
        $('#import-result-body').on('click', '.import-one', function () { addRows($(this).closest('tr').find('.import-item-check'), '.import-qty'); });
        $('#import-add-cart-btn').on('click', function () { if (addRows($('.import-item-check:checked'), '.import-qty')) { $('#import-modal').fadeOut(200); } else { notify('沒有可加入的商品'); } });
        $('#import-file-input').on('change', function () {
            var f = this.files[0]; if (!f) { return; }
            $('#im-file-name').text(f.name).addClass('is-set');
            var r = new FileReader(); r.onload = function (e) { $('#import-text-input').val(e.target.result); }; r.readAsText(f, 'UTF-8');
        });

        $('#sidebar').on('click', '.dcjq-parent', function () { $(this).next('.sub').slideToggle(200); });
        $('#dev-list').html(DATA.SCENARIOS.map(function (s) { return '<button type="button" data-key="' + s.key + '">' + s.name + '</button>'; }).join(''))
            .on('click', 'button', function () { var key = $(this).data('key'); loadScenario(DATA.SCENARIOS.filter(function (s) { return s.key === key; })[0]); });
        $('#dev-toggle').on('click', function () { var c = $('#devpanel').toggleClass('is-collapsed').hasClass('is-collapsed'); $(this).text(c ? '展開' : '收合'); });
        loadScenario(DATA.SCENARIOS.filter(function (s) { return '#' + s.key === location.hash; })[0] || DATA.SCENARIOS[0]);
    });
})(jQuery);
