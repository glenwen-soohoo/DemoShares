/* 羊年行大運（暫定）活動資料。改文案、機率、icon 都改這支，畫面程式不用動。 */
window.CNY_DATA = {
  PERIOD: { start: '2027-01-02', end: '2027-02-01' },

  /* 拉霸：沿用週年慶搖樹的機率（實際機率由後端 CampaignConfig 決定，這裡只給預覽模式用） */
  SLOT: { perDay: 1, dailyTotal: 60, resetHour: 12 },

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
    { id: 'slot150', amt: 150, sym: 'goat',       title: '三羊開泰', w: 10 },
    { id: 'slot100', amt: 100, sym: 'orange',     title: '大橘大利', w: 25 },
    { id: 'slot50',  amt: 50,  sym: 'apple',      title: '平安如意', w: 25 },
    { id: 'slot20',  amt: 20,  sym: 'strawberry', title: '莓開眼笑', w: 25 },
    { id: 'slot11',  amt: 11,  sym: 'pineapple',  title: '鳳梨旺來', w: 15 }
  ],

  /* 每日登入紅利（使用者公告的固定規則，暫定） */
  CHECKIN: { daily: 1, bonusEvery: 7, bonus: 5 },

  /* 今日運勢：參考日本御神籤，只放吉籤。籤的等級不影響點數。w = 機率（%） */
  FORTUNES: [
    { key: 'daikichi', name: '大吉', w: 10, texts: ['（大吉 解籤 1，待補）', '（大吉 解籤 2，待補）', '（大吉 解籤 3，待補）', '（大吉 解籤 4，待補）', '（大吉 解籤 5，待補）'] },
    { key: 'chukichi', name: '中吉', w: 20, texts: ['（中吉 解籤 1，待補）', '（中吉 解籤 2，待補）', '（中吉 解籤 3，待補）', '（中吉 解籤 4，待補）', '（中吉 解籤 5，待補）'] },
    { key: 'shokichi', name: '小吉', w: 25, texts: ['（小吉 解籤 1，待補）', '（小吉 解籤 2，待補）', '（小吉 解籤 3，待補）', '（小吉 解籤 4，待補）', '（小吉 解籤 5，待補）'] },
    { key: 'kichi',    name: '吉',   w: 30, texts: ['（吉 解籤 1，待補）', '（吉 解籤 2，待補）', '（吉 解籤 3，待補）', '（吉 解籤 4，待補）', '（吉 解籤 5，待補）'] },
    { key: 'suekichi', name: '末吉', w: 15, texts: ['（末吉 解籤 1，待補）', '（末吉 解籤 2，待補）', '（末吉 解籤 3，待補）', '（末吉 解籤 4，待補）', '（末吉 解籤 5，待補）'] }
  ],

  /* 下訂加碼抽 */
  DRAW: { winners: 10, points: 2027, announce: '2027/2/16（二）', expire: '2027/3/31' }
};
