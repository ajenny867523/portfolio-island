import { IslandWork, OwnerProfile } from '../types/island';

/**
 * ============================================================
 * 🏝️ 島主設定檔（之後換成你的真實資訊與作品，只要編輯這個檔案！）
 * ============================================================
 */
export const OWNER_PROFILE: OwnerProfile = {
  islandBrand: 'Jenny的創作群島',
  islandSubtitle: '一作品一島・3D 互動作品集',
  ownerName: 'Jenny',
  ownerTitle: '互動遊戲 × 數位教學 × 創意工具創作者',
  bio: '歡迎登島！這座海上群島收藏了我結合 Kodu Game Lab、WebAR、Google Apps Script、Google Sites 與互動網頁打造的各式作品。你可以點擊任意小島讓角色過橋拜訪，或用鍵盤 WASD / 方向鍵在島嶼間自由散步，點進每座島的地標就能體驗作品！',
  skills: ['互動遊戲設計', 'Kodu 3D 遊戲開發', 'WebAR 教學互動', 'Google Apps Script', '數位課程與網站策展'],
  motto: '把每一個靈感，都建成一座可以登陸的小島。',
  contactHint: '點選下方任意作品島，即可直接傳送或散步前往參觀！',
};

/**
 * ============================================================
 * 🗺️ 群島清單（第 1 筆固定為中央主島，其餘會自動排成環狀外島並以木橋相連）
 *    👉 新增作品：直接在陣列尾端加上一個物件，3D 地圖與木橋會自動重新排布！
 * ============================================================
 */
export const ISLAND_WORKS: IslandWork[] = [
  {
    id: 'hub-plaza',
    code: '00',
    title: '島主廣場',
    subtitle: '歡迎登陸・關於我與全島總覽',
    type: 'hub',
    landmark: 'hub',
    accentColor: '#e08b3e',
    grassTint: '#e2ecd1',
    treeStyle: 'mixed',
    year: '2026',
    tags: ['島主介紹', '全作品導覽', '互動入口'],
    description:
      '群島的中心起點！這裡陳列了所有創作領域的總覽與旅程記錄。跨過前後兩座弧形木橋，就能環遊每一座專屬作品島。',
    highlights: [
      '整合 Gemini 遊戲、Kodu 遊戲、GAS 網頁工具與 Google Sites 四大類型作品',
      '支援「點擊島嶼自動過橋」與「WASD / 方向鍵自由散步」雙重探索模式',
      '支援即時日夜光影切換，夜晚降臨時全島路燈與霓虹地標都會亮起',
    ],
    npcQuote: '歡迎來到創作群島！往木橋走過去，每一座小島都藏著一件作品喔～',
  },
  {
    id: 'christmas-puzzle',
    code: '01',
    title: '聖誕節解謎',
    subtitle: '搶救聖誕夜・北極雪橇極光防盜鎖與互動闖關',
    type: 'gemini-game',
    landmark: 'christmas',
    accentColor: '#dc2626',
    grassTint: '#dcefe9',
    treeStyle: 'pine',
    year: '2026',
    tags: ['互動解謎', '聖誕闖關', '倒數警報', '抽獎系統', '教學簡報'],
    description:
      '專為班級互動打造的聖誕主題解謎企劃！包含適合手機與電腦遊玩的「四關互動解謎遊戲」、講台用「北極雪橇極光防盜鎖與抽獎網頁」（內建階段式倒數警報、暴風雪與爆炸動畫、老師控制面板），以及 17 頁完整教學簡報 PDF。',
    highlights: [
      '三合一完整整合：可直接體驗四關互動解謎遊戲、北極雪橇密碼鎖抽獎網頁，並線上翻閱教學簡報',
      '階段式情境氛圍變化：依剩餘時間自動切換正常極光、5 分鐘琥珀警戒、3 分鐘深紅暴風雪警報與 00:00 引爆特效，並內建離線合成配樂',
    ],
    npcQuote: '叮叮噹！北極雪橇被極光防盜鎖鎖住了，快進來挑戰四關解謎找出密碼吧！',
    externalUrl: 'https://ajenny867523.github.io/christmas/',
    externalLabel: '開啟線上正式版',
    embedTabs: [
      {
        label: '四關互動解謎',
        url: 'https://ajenny867523.github.io/christmas/game.html',
        toolbarTitle: '搶救聖誕夜｜四關互動解謎遊戲（GitHub Pages 即時同步）',
        externalUrl: 'https://ajenny867523.github.io/christmas/game.html',
        externalText: '新分頁遊玩',
      },
      {
        label: '雪橇密碼鎖與抽獎',
        url: 'https://ajenny867523.github.io/christmas/',
        toolbarTitle: '北極雪橇極光防盜鎖與抽獎網頁（GitHub Pages 即時同步）',
        externalUrl: 'https://ajenny867523.github.io/christmas/',
        externalText: '新分頁開啟',
      },
      {
        label: '教學簡報',
        url: './islands/01-christmas/搶救聖誕夜_北極雪橇密碼大作戰.pdf',
        toolbarTitle: '搶救聖誕夜_北極雪橇密碼大作戰（17 頁教學簡報）',
        kind: 'document-preview',
        previewImage: './islands/01-christmas/slides-cover.jpg',
        previewCaption: '共 17 頁｜包含圓形圖與圓心角、週期規律、因數倍數、體積與質數四大闖關複習簡報',
        downloadFileName: '搶救聖誕夜_北極雪橇密碼大作戰.pdf',
        externalUrl: './islands/01-christmas/搶救聖誕夜_北極雪橇密碼大作戰.pdf',
        externalText: '另開完整 PDF',
      },
      {
        label: '紙本學習單',
        url: './islands/01-christmas/紙本學習單_搶救聖誕夜_北極雪橇密碼大作戰.pdf',
        toolbarTitle: '紙本學習單｜搶救聖誕夜_北極雪橇密碼大作戰',
        kind: 'document-preview',
        previewImage: './islands/01-christmas/worksheet-cover.jpg',
        previewCaption: '可列印課堂實作學習單｜搭配線下分組討論解謎與線上密碼鎖抽獎使用',
        downloadFileName: '紙本學習單_搶救聖誕夜_北極雪橇密碼大作戰.pdf',
        externalUrl: './islands/01-christmas/紙本學習單_搶救聖誕夜_北極雪橇密碼大作戰.pdf',
        externalText: '另開學習單 PDF',
      },
    ],
    controlsHint: ['四關解謎找密碼', '密碼鎖抽獎網頁', '附教學簡報與紙本學習單'],
  },
  {
    id: 'kodu-jenny-world',
    code: '02',
    title: 'Jenny world 救援大作戰',
    subtitle: 'Kodu Game Lab 3D 動作冒險 × 網頁雙版本試玩',
    type: 'kodu-game',
    landmark: 'kodu',
    accentColor: '#059669',
    grassTint: '#d8e9cc',
    treeStyle: 'round',
    year: '2026',
    tags: ['Kodu Game Lab', '3D 救援冒險', '計分與血量', '角色對話', '達陣判定'],
    description:
      '在 1 分鐘內操控主角【紅色 Kodu】閃避加農砲火網與紅色爆炸地面，吃紅蘋果（+1 分）累積積分、金蘋果（+20 HP）恢復生命值，找到【藍色 Kodu】觸發對話並抓起他，安全帶回終點【藍色城堡】即可完成救援！',
    highlights: [
      '內建精華宣傳片、9 張精選實機劇照，並提供網頁 3D / 2D 試玩版讓訪客即時體驗玩法',
      '三大勝利條件缺一不可：1 分鐘內蒐集至少 3 分 ＋ 救回藍色 Kodu 至藍色城堡 ＋ 生命值不為 0',
    ],
    npcQuote: '謝謝你，帶我回城堡吧！點進來可以看宣傳片、逛劇照，還能直接試玩 3D 與 2D 網頁版喔！',
    videoUrl: './islands/02-jenny-world/jenny-world-trailer.mp4',
    playable3dId: 'jenny-world-3d',
    playable2dUrl: './islands/02-jenny-world/jenny-world-2d.html',
    externalUrl: 'https://youtu.be/k75rCFWm-8w',
    externalLabel: '開啟完整實機影片',
    gallery: [
      { url: './islands/02-jenny-world/images/01-world-overview.jpg', caption: '全景浮島世界｜手工雕塑多層地形與蜿蜒山道' },
      { url: './islands/02-jenny-world/images/02-countdown.jpg', caption: '3-2-1 倒數起跑｜60 秒極限救援正式展開' },
      { url: './islands/02-jenny-world/images/03-cannon-fire.jpg', caption: '穿越加農砲火網｜砲台即時瞄準發射火球' },
      { url: './islands/02-jenny-world/images/04-missile-dodge.jpg', caption: '驚險閃避飛彈｜被擊中扣 5 HP，隨時留意血條' },
      { url: './islands/02-jenny-world/images/05-red-tiles-apples.jpg', caption: '危險紅色地面｜誤踩直接爆炸，順路蒐集紅蘋果' },
      { url: './islands/02-jenny-world/images/06-rescue-dialogue.jpg', caption: '觸發角色對話｜找到藍色 Kodu：「謝謝你，帶我回城堡吧！」' },
      { url: './islands/02-jenny-world/images/07-uphill-castle.jpg', caption: '山頂衝刺護送｜帶著藍色 Kodu 奔向終點藍色城堡' },
      { url: './islands/02-jenny-world/images/08-winner.jpg', caption: '完美通關 WINNER｜三大勝利條件全達成！' },
      { url: './islands/02-jenny-world/images/09-gameover.jpg', caption: '刺激挑戰 GAME OVER｜生命歸零、誤踩紅格或超時即重來' },
    ],
    controlsHint: ['上下左右鍵（↑↓←→）移動', '空白鍵跳躍躲爆炸格', '蒐集 ≥3 分＋救回藍色 Kodu'],
    downloadUrl: './islands/02-jenny-world/Jenny_world_M11555026_by_ChiaChenLU.Kodu2',
    downloadLabel: '下載 Jenny_world_M11555026.Kodu2',
    koduRules: [
      {
        badge: '計分補血',
        when: '當 [碰撞] → [紅蘋果 / 金蘋果]',
        doAction: '執行 [吃掉] ＋ [紅蘋果 +1 分 / 金蘋果 +20 HP]',
      },
      {
        badge: '砲火危險',
        when: '當 [被飛彈擊中] 或 [踩到紅色地面]',
        doAction: '執行 [加農砲扣 5 HP] ／ [紅色地面直接爆炸 GAME OVER]',
      },
      {
        badge: '角色對話',
        when: '當 [紅色 Kodu] 靠近 [藍色 Kodu]',
        doAction: '執行 [對話：謝謝你，帶我回城堡吧！] ＋ [抓起藍色 Kodu]',
      },
      {
        badge: '達陣判定',
        when: '當 [1 分鐘內] 帶著藍色 Kodu 抵達 [藍色城堡] 且 [分數 ≥ 3、HP > 0]',
        doAction: '執行 [放下藍色 Kodu] → [宣告 WINNER 獲勝！]',
      },
    ],
  },
  {
    id: 'english-games-park',
    code: '03',
    title: '英語遊戲樂園',
    subtitle: '國小英語互動遊戲專區（單字・發音・文法・聽力）',
    type: 'gemini-game',
    landmark: 'english',
    accentColor: '#2563eb',
    grassTint: '#e3ebd0',
    treeStyle: 'mixed',
    year: '2026',
    tags: ['英語遊戲', '單字與文法', '自然發音 Phonics', '聽力辨音', '課堂分組競賽'],
    description:
      '專為國小英語課堂打造的互動遊戲島！收錄多款可直接在平板、電腦或教室大螢幕遊玩的英語競賽遊戲，將單字拼寫、自然發音（Phonics）、文法句型與聽力辨音融入大富翁與集卡競賽之中，之後也會持續擴充更多英語主題遊戲。',
    highlights: [
      '英語大冒險（通用版）：涵蓋五年級文法句型（Where / What / can / Do you like...）、飲食與職業單字，以及長母音自然發音 Phonics（ea/ee, i_e, oa, ui, ow, ai）',
      '水果沙拉大挑戰（100 題大題庫）：涵蓋水果單複數、飲品單字、數字 1～20 與趣味算數、英語語音聽力辨字、單字拼寫及實用生活句型（How many / There are / Does he/she need...）',
    ],
    npcQuote: 'Welcome! 這裡收錄了超好玩的英語課堂競賽遊戲，切換上方分頁就能輪流挑戰喔！',
    externalUrl: 'https://sites.google.com/view/english-game-lu/%E8%8B%B1%E6%96%87%E9%81%8A%E6%88%B2',
    externalLabel: '開啟原 Google Sites',
    embedTabs: [
      {
        label: '英語大冒險',
        url: './islands/03-english-games/english-adventure.html',
        toolbarTitle: '英語大冒險｜三人擲骰子英語大富翁',
        scopeBadge: '英文範圍：五年級文法句型 × 飲食與職業單字 × 長母音自然發音 Phonics',
        externalUrl: 'https://sites.google.com/view/english-game-lu/%E8%8B%B1%E6%96%87%E9%81%8A%E6%88%B2',
        externalText: '原網站開啟',
      },
      {
        label: '水果沙拉大挑戰',
        url: './islands/03-english-games/fruit-salad.html',
        toolbarTitle: '水果沙拉大挑戰｜100 題分組競賽＋語音聽力',
        scopeBadge: '英文範圍：水果單複數・飲品・數字 1–20・聽力辨音・拼寫與句型對話',
        externalUrl: 'https://sites.google.com/view/loaa/%E6%B0%B4%E6%9E%9C%E6%B2%99%E6%8B%89',
        externalText: '原網站開啟',
      },
    ],
    controlsHint: ['單字與複數拼寫', '長母音自然發音', '語音聽力與句型對話'],
  },
  {
    id: 'suno-ai-music-lab',
    code: '04',
    title: 'Suno AI 音樂實驗室',
    subtitle: 'AI 音樂創作三單元數位學習課程網站',
    type: 'google-sites',
    landmark: 'music',
    accentColor: '#9333ea',
    grassTint: '#e7e2f0',
    treeStyle: 'sakura',
    year: '2026',
    tags: ['Suno AI', 'Google Sites', 'AI 音樂創作', '數位學習課程', 'Prompt 產生器'],
    description:
      '結合生成式 AI 音樂工具 Suno AI 打造的完整三單元數位學習課程站！從音樂生成原理、哼唱錄音配唱（Voice / Spoken words）、Playlist 歌單管理到一鍵公開發布，站內更內建「靈感 Prompt 產生器」與學員創作展示牆。',
    highlights: [
      '系統化三單元課程藍圖與操作示範影音，手把手引導學習者完成從零到一的 AI 音樂創作與發布',
      '內建互動式【靈感產生器】與一鍵複製 Prompt 模板，可以直接在島內體驗完整互動課程站或前往 Google Sites 瀏覽',
    ],
    npcQuote: '聽見旋律了嗎？進來試試 Suno AI 靈感產生器，打造屬於你的第一首 AI 單曲吧！',
    externalUrl: 'https://sites.google.com/view/sunoai3/%E8%AA%B2%E7%A8%8B%E6%95%99%E5%AD%B8%E7%B6%B2%E7%AB%99',
    externalLabel: '開啟 Google Sites',
    embedTabs: [
      {
        label: '互動課程網站',
        url: './islands/04-suno-ai/index.html',
        toolbarTitle: 'Suno AI 音樂實驗室｜三單元數位學習課程站',
        externalUrl: 'https://sites.google.com/view/sunoai3/%E8%AA%B2%E7%A8%8B%E6%95%99%E5%AD%B8%E7%B6%B2%E7%AB%99',
        externalText: '新分頁開啟網站',
      },
    ],
    controlsHint: ['三單元教學藍圖', '互動 Prompt 產生器', '學員創作展示牆'],
  },
  {
    id: 'earth-recycle-agent',
    code: '05',
    title: '地球保衛隊：回收特務',
    subtitle: 'GAS 雲端互動課程 × MindAR WebAR 擴增實境',
    type: 'gas-app',
    landmark: 'recycle',
    accentColor: '#0d9488',
    grassTint: '#d5eadb',
    treeStyle: 'round',
    year: '2026',
    tags: ['Google Apps Script', 'WebAR', 'MindAR + A-Frame', '環境教育', 'Google Sheets'],
    description:
      '結合 Google Apps Script（GAS）＋ Google Sheets 學習資料庫與 WebAR 擴增實境的國小環境教育互動課程！學生登入班級座號即可自動雲端存檔，並進入內嵌的 WebAR 任務完成手搖飲杯與便當盒「① 拆解 → ② 清洗 → ③ 分類」三步驟，集滿雙徽章解鎖評量與結業證書。',
    highlights: [
      '以 GAS 為主軸整合完整課堂歷程：雲端即時存檔、內嵌雙目標 WebAR 互動任務、3 題觀念評量與回收特務結業認證',
      '雙目標 WebAR 3D 模型互動：掃描召喚飲料杯與便當盒 3D 模型，實際拖曳撕封膜、拔吸管、倒廚餘、搖晃沖洗並分類回收',
    ],
    npcQuote: '回收特務報到！記住口訣：先拆解、再清洗、最後正確分類，一起守護地球吧！',
    externalUrl:
      'https://script.google.com/macros/s/AKfycbzFdN05GRHTa9qTRbppQSr9a7aTsKvv6sg9SqKGLe_NpIFb2FVU3jWL4xRAPJ3qGZ77Hw/exec',
    externalLabel: '開啟 GAS 課程網頁',
    embedTabs: [
      {
        label: 'GAS 完整課程活動頁',
        url: 'https://script.google.com/macros/s/AKfycbzFdN05GRHTa9qTRbppQSr9a7aTsKvv6sg9SqKGLe_NpIFb2FVU3jWL4xRAPJ3qGZ77Hw/exec',
        toolbarTitle: '地球保衛隊｜GAS 完整課程與雲端學習歷程（含內嵌 WebAR）',
        kind: 'external-card',
        externalUrl:
          'https://script.google.com/macros/s/AKfycbzFdN05GRHTa9qTRbppQSr9a7aTsKvv6sg9SqKGLe_NpIFb2FVU3jWL4xRAPJ3qGZ77Hw/exec',
        externalText: '開啟 GAS 課程網頁',
        cardHeadline: 'Google Apps Script 互動課程 × 雲端學習資料庫',
        cardSummary:
          '本課程已將 WebAR 擴增實境完整嵌入於 GAS 課程流程中；因 Google Apps Script 預設禁止第三方框架內嵌，請點擊下方按鈕開啟完整課程體驗！',
        flowSteps: [
          { emoji: '🪪', title: '學生登入存檔', subtitle: '輸入班級・座號・姓名' },
          { emoji: '📱', title: '內嵌 WebAR 任務', subtitle: '飲料杯＋便當盒集徽章' },
          { emoji: '📝', title: '觀念評量＋證書', subtitle: '3 題測驗＋寫入試算表' },
        ],
      },
      {
        label: 'WebAR 擴增實境',
        url: 'https://ajenny867523.github.io/recycleai/',
        toolbarTitle: '地球保衛隊｜MindAR WebAR 擴增實境（GitHub Pages 即時同步）',
        externalUrl: 'https://ajenny867523.github.io/recycleai/',
        externalText: '手機／HTTPS 開啟',
      },
    ],
    controlsHint: ['拆解 → 清洗 → 分類', 'GAS 整合 WebAR 課程', '集滿雙徽章解鎖證書'],
  },
];
