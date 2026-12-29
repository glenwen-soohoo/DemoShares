/* 示範資料：商品、贈品、規則、會員都是假的，只有商品照片用公開圖 */
(function (root) {
    var CDN = 'https://greenboxcdn.azureedge.net/';
    // type：2 快速到貨 / 7 冷凍專區 / 9 粥寶寶專區；temperatureType：1 常溫 / 2 冷藏 / 3 冷凍
    function p(productId, productDetailId, name, spec, type, temperatureType, price, stock, pic, isGift) {
        return { productId: productId, productDetailId: productDetailId, name: name, spec: spec, type: type,
            temperatureType: temperatureType, price: price, stock: stock, pic: CDN + pic, isGift: !!isGift };
    }
    var PRODUCTS = [
        p(90101, 190101, '【粥寶寶×潤米ROOMY】寶寶迷你貝果', '1包', 9, 3, 260, 64, 'upload/Product_3033/202410180246251.png'),
        p(90102, 190102, '肉肉漢堡排', '1盒', 9, 3, 260, 35, 'upload/Product_3033/202512180718541.png'),
        p(90103, 190103, '手指食物-小雞腿', '1盒', 9, 3, 176, 42, 'upload/Product_3033/202411250619431.png'),
        p(90201, 190201, '【無毒農嚴選】澳洲和牛紐約客燒烤片', '1盒', 7, 3, 429, 36, 'upload/Product_3033/202609010348001.jpg'),
        p(90202, 190202, '【究好豬】小排', '1盒', 7, 3, 200, 50, 'upload/Product_3033/202410310615231.jpg'),
        p(90203, 190203, '【良牧牛】牛腱(切塊)', '1包', 7, 3, 240, 15, 'upload/Product_3033/202410310619201.jpg'),
        p(90301, 190301, '【台灣時令酪梨】無毒農', '3台斤', 2, 1, 385, 27, 'products/Images/20261005180657.webp'),
        p(90401, 190401, '【粥寶寶×潤米ROOMY】寶寶迷你饅頭', '1包', 9, 3, 0, 48, 'upload/Product_3033/202410171009001.png', true),
        p(90402, 190402, '有機米餅 二入', '1包', 9, 1, 0, 73, 'products/Images/20250115161945.webp', true),
        p(90403, 190403, '【究好豬】梅花薄切肉片', '1盒', 7, 3, 0, 22, 'upload/Product_3033/202410310614571.jpg', true),
        p(90404, 190404, '【無毒農嚴選】蒲燒鰻魚', '1尾', 7, 3, 0, 9, 'upload/Product_3033/202611060706171.jpg', true)
    ];

    // RuleType：0 滿額贈 / 1 買就送
    var RULES = [
        { Id: 501, State: 1, RuleType: 1, ProductionLine: 9, TemperatureLayer: 3, ApplyToCategory: true, ThresholdQuantity: 6, Repeatable: true,
          ProductDetailId: 190401, GiftQuantity: 1, text: '粥寶寶冷凍商品每滿 6 件送 1 包' },
        { Id: 502, State: 1, RuleType: 0, ProductionLine: 7, TemperatureLayer: 3, ThresholdAmount: 1500, Repeatable: false,
          ProductDetailId: 190403, GiftQuantity: 1, text: '冷凍超市滿 1,500 元送 1 盒' },
        { Id: 503, State: 1, RuleType: 1, ProductionLine: 9, TemperatureLayer: 1, ApplyToCategory: false, TargetProductIds: [90103], ThresholdQuantity: 2, Repeatable: false,
          ProductDetailId: 190402, GiftQuantity: 1, text: '買手指食物-小雞腿 2 盒送 1 包' },
        { Id: 504, State: 1, RuleType: 0, ProductionLine: 7, TemperatureLayer: 3, ThresholdAmount: 2500, Repeatable: false, MembershipLimits: [11, 12, 13],
          ProductDetailId: 190404, GiftQuantity: 1, text: 'VIP 會員冷凍超市滿 2,500 元送 1 尾' }
    ];

    var MEMBERS = [
        { id: 900001, mobile: '0900000001', name: '王小安', vipLevel: 0, levelName: '一般會員', bonus: 120, address: '台北市示範區測試路一段1號', remarks: '', orderRemarks: '管理員可代收', declined: [] },
        { id: 900002, mobile: '0900000002', name: '林小禾', vipLevel: 11, levelName: 'VIP', bonus: 0, address: '新北市示範區測試街22號', remarks: '', orderRemarks: '', declined: [] },
        { id: 900003, mobile: '0900000003', name: '陳小宇', vipLevel: 0, levelName: '在官網選過不要贈品', bonus: 0, address: '桃園市示範區測試路3號', remarks: '', orderRemarks: '', declined: [502] }
    ];

    // cart：[productDetailId, 數量]；giftStock：把某項贈品的庫存改掉；submit：載入後直接按「新增訂單」
    var SCENARIOS = [
        { key: 'buy', name: '買就送符合', member: 0, cart: [[190101, 4], [190102, 3]], look: '按「自動帶入贈品」，加入 1 包饅頭' },
        { key: 'amount', name: '滿額贈符合', member: 0, cart: [[190201, 3], [190202, 2]], look: '按「自動帶入贈品」，加入 1 盒肉片' },
        { key: 'partial', name: '部分贈品已在單內', member: 0, cart: [[190101, 8], [190103, 4], [190401, 1]], look: '按「自動帶入贈品」，饅頭 1 包補到 2 包，另加米餅' },
        { key: 'soldout', name: '贈品送完', member: 0, cart: [[190101, 6], [190201, 4]], giftStock: { 190403: 0 }, look: '按「自動帶入贈品」，饅頭加入，跳出肉片已送完' },
        { key: 'none', name: '沒有符合的贈品', member: 0, cart: [[190301, 2], [190202, 1]], look: '按鈕顯示「無贈品」' },
        { key: 'submit', name: '沒帶入就送單', member: 0, cart: [[190101, 6], [190201, 4]], submit: true, look: '切過來就是按下「新增訂單」後的提醒' },
        { key: 'declined', name: '客人選過不要贈品', member: 2, cart: [[190101, 6], [190201, 4]], look: '按「自動帶入贈品」，肉片不帶入，饅頭照常加入' },
        { key: 'blank', name: '空白新單', member: null, cart: [], look: '從查會員、加商品開始操作' }
    ];
    root.DemoData = { PRODUCTS: PRODUCTS, RULES: RULES, MEMBERS: MEMBERS, SCENARIOS: SCENARIOS };
    if (typeof module !== 'undefined' && module.exports) { module.exports = root.DemoData; }
})(typeof window !== 'undefined' ? window : {});
