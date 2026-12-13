// data/world.js - 霧城地理、天氣、偶遇、門縫信件與東區走私行

// 八大地標：統一消耗 1 格時間，距離長短改為車資（白色實心圓點）
const LOCATIONS_POOL = [
  {
    id: "loc_tavern",
    name: "河岸酒館",
    tier: "近",
    fare: 0,
    actionType: "tavern",
    desc: "酸麥芽酒與濕羊毛氣味混雜，苦力與水手在此交換街頭傳聞。"
  },
  {
    id: "loc_blackmarket",
    name: "東區黑市",
    tier: "中",
    fare: 1,
    actionType: "market",
    desc: "潮濕地下室與油布地攤，流通來路不明的贓物與舊貨。"
  },
  {
    id: "loc_station",
    name: "中央車站",
    tier: "中",
    fare: 1,
    actionType: "market",
    desc: "高壓蒸氣嘶鳴，失物招領處常堆著無人認領的行李。"
  },
  {
    id: "loc_detective",
    name: "偵探事務所外巷",
    tier: "中",
    fare: 1,
    actionType: "market",
    desc: "舊羊皮卷宗與冷咖啡味，偶爾能撿漏私家委託流出的證物。"
  },
  {
    id: "loc_cityhall",
    name: "市政廳石階",
    tier: "中",
    fare: 1,
    actionType: "market",
    desc: "封存檔案灰塵與火漆味，內務特別處常在此貼出封鎖公報。"
  },
  {
    id: "loc_port",
    name: "三號碼頭港口",
    tier: "遠",
    fare: 2,
    actionType: "market",
    desc: "腐爛海藻與焦油味，遠洋貨輪常在濃霧中卸下違禁箱籠。"
  },
  {
    id: "loc_academy",
    name: "皇家學院後門",
    tier: "遠",
    fare: 2,
    actionType: "market",
    desc: "福馬林與臭氧味，被除名學者的實驗殘件偶爾會流出市面。"
  },
  {
    id: "loc_theatre",
    name: "西區歌劇院後巷",
    tier: "遠",
    fare: 2,
    actionType: "market",
    desc: "舞台松香與苦杏仁脂粉氣息，貴族醜聞與密室怪談的溫床。"
  }
];

// 每日窗外氣象（mistAlpha: 霧濃度, rainCount: 雨絲數, nextWeights: 明日合理天氣轉移權重）
const WEATHER_POOL = [
  {
    id: "w_overcast",
    name: "陰雲微風",
    desc: "鉛灰色的雲層低壓在哥德尖頂上方，空氣冷冽乾燥。",
    mistAlpha: 0.05,
    rainCount: 0,
    nextWeights: { w_mist: 45, w_overcast: 30, w_rain: 25 }
  },
  {
    id: "w_mist",
    name: "薄霧微涼",
    desc: "河面飄著一層灰白薄霧，石橋輪廓在微光中顯得安靜。",
    mistAlpha: 0.24,
    rainCount: 0,
    nextWeights: { w_mist: 35, w_heavy: 30, w_rain: 25, w_overcast: 10 }
  },
  {
    id: "w_heavy",
    name: "濃霧鎖河",
    desc: "灰白濃霧幾乎吞沒了對岸街燈，能見度不到五步。",
    mistAlpha: 0.50,
    rainCount: 0,
    nextWeights: { w_mist: 40, w_rain: 35, w_heavy: 25 }
  },
  {
    id: "w_rain",
    name: "細雨敲窗",
    desc: "冷雨斜打在四格木窗上，水氣混著薄霧籠罩街巷。",
    mistAlpha: 0.18,
    rainCount: 35,
    nextWeights: { w_rain: 35, w_mist: 30, w_storm: 25, w_overcast: 10 }
  },
  {
    id: "w_storm",
    name: "滂沱大雨",
    desc: "密集雨幕沖刷著石板屋頂，狂風把低空濃霧全數吹散。",
    mistAlpha: 0.06,
    rainCount: 85,
    nextWeights: { w_rain: 45, w_overcast: 40, w_storm: 15 }
  }
];

// 出門途中的街坊偶遇（無飢餓機制，純事件與微資源）
const ENCOUNTERS_POOL = [
  {
    id: "enc_01",
    speaker: "房東太太",
    text: "「這場雨怕是要下到半夜，晚回來記得把門栓扣好。」她順手替你拂去肩頭的煤灰。",
    effect: "none"
  },
  {
    id: "enc_02",
    speaker: "街角報童",
    text: "「先生，別往警戒線那邊湊，穿黑大衣的內務處剛把整條巷子封了！」",
    effect: "none"
  },
  {
    id: "enc_03",
    speaker: "匆忙的陌生人",
    text: "一個壓低帽簷的男人與你擦肩而過，石板縫裡留下一枚沾著煤灰的先令。",
    effect: "find_coin"
  },
  {
    id: "enc_04",
    speaker: "老馬車夫",
    text: "「這鬼天氣，連拉車的老馬都不肯靠近港口那幾座貨棧。」",
    effect: "none"
  }
];

// 門縫信件庫
const LETTERS_POOL = [
  {
    id: "let_01",
    sender: "《霧都日報》副刊編輯",
    subject: "關於本月專欄的預支補貼",
    body: "你的文字雖然冷硬，但讀者意外地買帳。隨信附上 2 枚先令作為潤筆補貼，若有好題材儘管送來。",
    effect: "extra_money",
    amount: 2
  },
  {
    id: "let_02",
    sender: "房東的催繳便條",
    subject: "房租與煤油費提醒",
    body: "先生，月底快到了，別忘了抽屜裡得留夠房租，我可不收抵債的破銅爛鐵。",
    effect: "none",
    amount: 0
  },
  {
    id: "let_03",
    sender: "匿名收藏家",
    subject: "致那位眼神不錯的撰稿人",
    body: "聽說你在東區收了些不尋常的小玩意。好好收在書架上，它們在夜裡會替你記住真相。",
    effect: "none",
    amount: 0
  },
  {
    id: "let_04",
    sender: "遠方的嬸嬸",
    subject: "鄉下的問候",
    body: "霧城潮濕，出門記得披好風衣。若真到了山窮水盡那天，再寫信向我開口吧。",
    effect: "none",
    amount: 0
  }
];

// 東區走私行清單（純氛圍擺設）
const SMUGGLER_SHOP_POOL = [
  {
    id: "dec_inkcap",
    name: "磨損的黃銅墨水瓶蓋",
    cost: 6,
    desc: "黃銅鑄就的防揮發瓶蓋，讓書桌上的墨水在潮濕雨夜依然潤澤。"
  },
  {
    id: "dec_lamp",
    name: "防霧琥珀油燈罩",
    cost: 8,
    desc: "替換掉舊燈罩後，書桌角落多了一層溫厚不刺眼的琥珀光暈。"
  },
  {
    id: "dec_phonograph",
    name: "雨夜留聲機蠟筒",
    cost: 10,
    desc: "低沉大提琴旋律，適合深夜對著空白稿紙梳理線索。"
  }
];