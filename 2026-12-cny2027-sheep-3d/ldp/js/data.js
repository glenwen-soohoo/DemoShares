/* 羊年行大運（暫定）活動資料。改文案、機率、icon 都改這支，畫面程式不用動。 */
window.CNY_DATA = {
  PERIOD: { start: '2027-01-02', end: '2027-02-01' },

  /* 拉霸：沿用週年慶搖樹的機率（實際機率由後端 CampaignConfig 決定，這裡只給預覽模式用） */
  SLOT: { perDay: 1, dailyTotal: 40, resetHour: 12 },

  /* 轉輪圖案。img 留空就先用 emoji 頂著；設計給圖後填路徑（請直接給 .webp，JS 載入的圖系統不會幫忙轉檔） */
  SYMBOLS: {
    goat:       { label: '羊',   emoji: '🐑', img: '' },
    orange:     { label: '橘子', emoji: '🍊', img: '' },
    apple:      { label: '蘋果', emoji: '🍎', img: '' },
    strawberry: { label: '草莓', emoji: '🍓', img: '' },
    pineapple:  { label: '鳳梨', emoji: '🍍', img: '' },
    /* 配角：只在轉動時出現，不會停在中獎線上 */
    lantern:    { label: '燈籠', emoji: '🏮', img: '', filler: true },
    redpacket:  { label: '紅包', emoji: '🧧', img: '', filler: true }
  },

  /* 獎項 → 停輪組合。id 要跟後端 /spin 回傳的 prizeId 一致（後端建好後再對） */
  SLOT_PRIZES: [
    { id: 'slot166', amt: 166, sym: 'goat',       title: '三羊開泰', w: 10 },
    { id: 'slot100', amt: 100, sym: 'orange',     title: '大橘大利', w: 25 },
    { id: 'slot66',  amt: 66,  sym: 'apple',      title: '平安如意', w: 25 },
    { id: 'slot26',  amt: 26,  sym: 'strawberry', title: '莓開眼笑', w: 25 },
    { id: 'slot16',  amt: 16,  sym: 'pineapple',  title: '鳳梨旺來', w: 15 }
  ],

  /* 每日登入紅利（使用者公告的固定規則，暫定） */
  CHECKIN: { daily: 1, bonusEvery: 7, bonus: 5 },

  /* 今日運勢：參考日本御神籤，只放吉籤。籤的等級不影響點數。w = 機率（%） */
  FORTUNES: [
    { key: 'daikichi', name: '大吉', w: 10, texts: ['你種下的努力，最近就要結果了。記得準備一個大一點的籃子。', '今天的好運像剝開的橘子，一瓣接著一瓣。', '今天適合把好消息帶回家，也適合多帶一份好吃的。', '最近的生活會像熟透的草莓，甜得剛剛好。', '想做的事就去試試，今天的你很有豐收的運氣。'] },
    { key: 'chukichi', name: '中吉', w: 20, texts: ['有些好事還在樹上，再等一下，就會更甜。', '今天把好吃的分給別人，快樂也會多一份。', '有空打通電話回家吧，說不定有人正好想你。', '今天適合好好吃一頓飯，其他事情晚一點再想。', '心裡一直期待的事情，正在往好方向發展。'] },
    { key: 'shokichi', name: '小吉', w: 25, texts: ['今天的小幸運，可能就藏在冰箱最裡面。', '日子不用每天都大豐收，有一顆甜橘子也很好。', '給自己準備一碗熱湯，今天值得被好好照顧。', '留意身邊的小事，今天可能有人偷偷替你著想。', '忙完手上的事，記得留一點甜給自己。'] },
    { key: 'kichi',    name: '吉',   w: 30, texts: ['能和喜歡的人一起吃飯，就是今天的好運。', '今天適合把步調放慢，連吃水果都可以慢慢品嘗。', '試試一道沒吃過的料理，生活也需要換換口味。', '今天適合問候一位很久沒見的朋友。', '有飯吃、有好眠，平平常常也是一種福氣。'] },
    { key: 'suekichi', name: '末吉', w: 15, texts: ['還沒成熟的果子不用急著摘，好事也一樣。', '田地需要休耕，你也需要休息。今天早點睡吧。', '偶爾下點雨，才能讓下一季長得更好。', '今天先把飯吃好，明天再來解決煩惱。', '籃子裝得太滿，就放不下新的好東西了。'] }
  ],

  /* 下訂加碼抽 */
  DRAW: { winners: 10, points: 2027, announce: '2027/2/16（二）', expire: '2027/3/31' }
};
