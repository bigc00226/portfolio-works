// 商品の元データ（架空）：シリーズ × 種類（色・サイズ）。with は一緒に買われやすいシリーズ
export const CATEGORIES = {
  coffee: 'コーヒー', tea: 'お茶・紅茶', kitchen: 'キッチン', bath: 'バス・タオル',
  stationery: '文具', outdoor: 'アウトドア', daily: '日用品', interior: 'インテリア',
};

// pop：シリーズの人気、impulse：ついで買いされやすい、consumable：消耗品、launch：発売日（新商品）
export const SERIES = [
  { key: 'dripper', cat: 'coffee', name: 'ハンドドリップ用ドリッパー', v: [['陶器・1〜2杯', 1800], ['陶器・2〜4杯', 2200], ['樹脂・1〜2杯', 800], ['樹脂・2〜4杯', 900]], desc: '円すい形で、お湯の落ちる速さが安定するドリッパー。', with: ['filter', 'beans', 'kettle', 'server'], pop: 1.4 },
  { key: 'dripperGlass', cat: 'coffee', name: 'ハンドドリップ用ドリッパー', v: [['耐熱ガラス・1〜2杯', 2600]], desc: '中が見える耐熱ガラスのドリッパー。円すい形で、ペーパーフィルターを使う。', with: ['filter', 'beans', 'server'], pop: 1.4, launch: '2026-11-05' },
  { key: 'filter', cat: 'coffee', name: 'ペーパーフィルター（円すい形）', v: [['1〜2杯用・100枚', 350], ['2〜4杯用・100枚', 380]], desc: '円すい形のドリッパー用の紙のフィルター。', with: ['beans'], pop: 1.0, consumable: true },
  { key: 'beans', cat: 'coffee', name: 'コーヒー豆', v: [['深煎り・200g', 1200], ['深煎り・500g', 2600], ['中煎り・200g', 1200], ['中煎り・500g', 2600], ['浅煎り・200g', 1300], ['デカフェ・200g', 1400]], desc: '焙煎して 1 週間以内に届ける豆。ハンドドリップに合う中細挽きもできる。', with: ['mill', 'canister', 'filter'], pop: 1.6, consumable: true },
  { key: 'mill', cat: 'coffee', name: '手挽きコーヒーミル', v: [['セラミック刃', 4800], ['ステンレス刃', 6200]], desc: '豆を挽く道具。挽き目を細かく調整できる。', with: ['beans', 'canister'], pop: 0.7 },
  { key: 'kettle', cat: 'coffee', name: '細口ケトル', v: [['0.6L', 3900], ['1.0L', 4500]], desc: '注ぎ口が細く、ドリップのお湯を少しずつ注げるやかん。', with: ['dripper', 'beans'], pop: 0.8 },
  { key: 'server', cat: 'coffee', name: 'コーヒーサーバー（耐熱ガラス）', v: [['300ml', 1600], ['600ml', 2000]], desc: 'ドリッパーをのせて、いれたコーヒーを受ける耐熱ガラスのポット。', with: ['dripper', 'mug'], pop: 0.7 },
  { key: 'stand', cat: 'coffee', name: 'ドリップスタンド', v: [['木製', 3200], ['スチール', 2800]], desc: 'ドリッパーとサーバーを置く台。', with: ['dripper', 'server'], pop: 0.4 },
  { key: 'mug', cat: 'coffee', name: 'マグカップ', v: [['白', 1400], ['黒', 1400], ['藍', 1500], ['灰', 1400], ['緑', 1500], ['黄', 1500]], desc: '手になじむ厚手の陶器のマグカップ。容量 300ml。', with: ['beans'], pop: 1.3 },
  { key: 'canister', cat: 'coffee', name: 'キャニスター（豆の保存）', v: [['200g用', 1500], ['500g用', 1900]], desc: 'ふたの密閉がよい、コーヒー豆や茶葉の保存容器。', with: ['beans'], pop: 0.5 },
  { key: 'blend', cat: 'coffee', name: 'コーヒー豆', v: [['冬のブレンド・200g', 1500]], desc: '冬だけの深めのブレンド。チョコレートのような甘い香り。11/10 発売（予約受付中）。', with: ['mill', 'filter'], pop: 1.2, launch: '2026-11-10', consumable: true },
  { key: 'bowl', cat: 'coffee', name: 'カフェオレボウル', v: [['白', 1600], ['藍', 1700]], desc: '両手で持つ大きめの器。カフェオレやスープに。', with: ['beans', 'mug'], pop: 1.4, launch: '2026-11-03' },

  { key: 'teapot', cat: 'tea', name: 'ティーポット（耐熱ガラス）', v: [['500ml', 2400], ['800ml', 2900]], desc: '茶こしの付いた、紅茶用の耐熱ガラスのポット。', with: ['tealeaf', 'strainer', 'teacup'], pop: 1.0 },
  { key: 'tealeaf', cat: 'tea', name: '紅茶の茶葉', v: [['ダージリン・100g', 1300], ['アッサム・100g', 1100], ['アールグレイ・100g', 1200], ['セイロン・100g', 1100]], desc: 'リーフティー。ポットで 3 分ほど蒸らす。', with: ['teapot', 'strainer'], pop: 1.3, consumable: true },
  { key: 'strainer', cat: 'tea', name: '茶こし（ステンレス）', v: [['細目', 600], ['大きめ', 700]], desc: 'カップにのせて使う茶こし。', with: ['tealeaf'], pop: 0.5 },
  { key: 'teacup', cat: 'tea', name: 'ティーカップ＆ソーサー', v: [['白', 1800], ['花柄', 2000]], desc: '薄手の磁器のティーカップと受け皿。', with: ['teapot', 'tealeaf'], pop: 0.6 },
  { key: 'kyusu', cat: 'tea', name: '急須（陶器）', v: [['360ml', 2800], ['500ml', 3200]], desc: '日本茶用の急須。茶こしが内側に付いている。', with: ['greentea', 'yunomi'], pop: 0.8 },
  { key: 'greentea', cat: 'tea', name: '日本茶', v: [['煎茶・100g', 900], ['ほうじ茶・100g', 800], ['玄米茶・200g', 700], ['抹茶入り玄米茶・200g', 900]], desc: '急須でいれる日本茶の茶葉。', with: ['kyusu', 'yunomi'], pop: 1.2, consumable: true },
  { key: 'yunomi', cat: 'tea', name: '湯のみ', v: [['2個組・白', 1600], ['2個組・藍', 1700]], desc: '手に持ちやすい、日本茶用の湯のみ。', with: ['greentea', 'kyusu'], pop: 0.6 },
  { key: 'latte', cat: 'tea', name: 'ほうじ茶ラテの素', v: [['10本入り', 980]], desc: 'お湯や牛乳に溶かして作る、ほうじ茶ラテの粉。', with: ['mug', 'greentea'], pop: 1.6, launch: '2026-11-01', consumable: true },

  { key: 'board', cat: 'kitchen', name: 'まな板（木製）', v: [['小', 1800], ['大', 2800]], desc: '包丁の刃あたりがやわらかい木のまな板。', with: ['knife'], pop: 0.8 },
  { key: 'knife', cat: 'kitchen', name: '三徳包丁（ステンレス）', v: [['刃渡り16cm', 3800], ['刃渡り18cm', 4200]], desc: '肉・魚・野菜に使える万能包丁。', with: ['board', 'sharpener'], pop: 0.8 },
  { key: 'sharpener', cat: 'kitchen', name: '包丁シャープナー', v: [['', 1200]], desc: '包丁を手早く研ぐ道具。', with: ['knife'], pop: 0.4 },
  { key: 'pan', cat: 'kitchen', name: 'フライパン（鉄）', v: [['20cm', 3200], ['24cm', 3700], ['26cm', 4200]], desc: '油なじみのよい鉄のフライパン。IH にも使える。', with: ['lid', 'turner'], pop: 1.0 },
  { key: 'lid', cat: 'kitchen', name: 'フライパン用のふた', v: [['20cm用', 1300], ['24cm用', 1400], ['26cm用', 1500]], desc: 'ガラス窓の付いたふた。', with: ['pan'], pop: 0.5 },
  { key: 'turner', cat: 'kitchen', name: 'ターナー（シリコン）', v: [['', 900]], desc: 'フライパンを傷つけにくいフライ返し。', with: ['pan'], pop: 0.5 },
  { key: 'pot', cat: 'kitchen', name: '片手鍋（ステンレス）', v: [['16cm', 3400], ['18cm', 3800]], desc: '注ぎ口の付いた片手鍋。', with: ['ladle'], pop: 0.7 },
  { key: 'ladle', cat: 'kitchen', name: 'お玉（ステンレス）', v: [['', 800]], desc: '一体成形で洗いやすいお玉。', with: ['pot'], pop: 0.4 },
  { key: 'container', cat: 'kitchen', name: '保存容器（ガラス）', v: [['S', 500], ['M', 700], ['L', 900], ['3個セット', 1900]], desc: '電子レンジとオーブンに使える、ふた付きのガラス容器。', with: [], pop: 1.0 },
  { key: 'scale', cat: 'kitchen', name: 'キッチンスケール（1g 単位）', v: [['', 2600]], desc: '2kg まで量れるデジタルスケール。', with: ['cup'], pop: 0.6 },
  { key: 'cup', cat: 'kitchen', name: '計量カップ（耐熱）', v: [['500ml', 700], ['1L', 900]], desc: '目盛りの見やすい耐熱の計量カップ。', with: ['scale'], pop: 0.5 },
  { key: 'timer', cat: 'kitchen', name: 'キッチンタイマー', v: [['', 1100]], desc: 'マグネットで冷蔵庫に付くタイマー。', with: [], pop: 0.4 },
  { key: 'cloth', cat: 'kitchen', name: 'ふきん（5枚組）', v: [['白', 800], ['生成り', 800]], desc: '吸水がよく乾きやすい、綿のふきん。', with: [], pop: 0.6 },

  { key: 'bathtowel', cat: 'bath', name: 'バスタオル（綿 100%）', v: [['白', 2400], ['生成り', 2400], ['灰', 2400], ['紺', 2400]], desc: 'ふんわり厚手のバスタオル。', with: ['facetowel'], pop: 1.0 },
  { key: 'facetowel', cat: 'bath', name: 'フェイスタオル（綿 100%）', v: [['白', 900], ['生成り', 900], ['灰', 900], ['紺', 900]], desc: 'バスタオルと同じ生地のフェイスタオル。', with: ['bathtowel'], pop: 1.0 },
  { key: 'bathmat', cat: 'bath', name: 'バスマット（珪藻土）', v: [['小', 2400], ['大', 2900]], desc: '水をすばやく吸う珪藻土のバスマット。', with: [], pop: 0.7 },
  { key: 'soap', cat: 'bath', name: 'ソープディスペンサー', v: [['白', 1600], ['黒', 1600]], desc: '詰め替えて使う、ポンプ式のボトル。', with: ['toothstand'], pop: 0.5 },
  { key: 'toothstand', cat: 'bath', name: 'ハブラシスタンド', v: [['', 700]], desc: '水がたまりにくい陶器のハブラシ立て。', with: ['soap'], pop: 0.4 },

  { key: 'notebook', cat: 'stationery', name: 'ノート', v: [['A5・方眼', 400], ['A5・罫線', 400], ['A5・無地', 400], ['B5・方眼', 450], ['B5・罫線', 450], ['A4・方眼', 520], ['B6・方眼', 380]], desc: '裏うつりしにくい紙のノート。', with: ['pen', 'sticky', 'pencase'], pop: 1.3 },
  { key: 'pen', cat: 'stationery', name: 'ゲルインクボールペン（0.5mm）', v: [['黒', 150], ['青', 150], ['赤', 150], ['緑', 150]], desc: 'なめらかに書けるゲルインクのボールペン。', with: ['notebook', 'refill'], pop: 1.0 },
  { key: 'refill', cat: 'stationery', name: 'ボールペンの替え芯（0.5mm）', v: [['黒', 100], ['青', 100], ['赤', 100]], desc: 'ゲルインクボールペン（0.5mm）の替え芯。', with: ['pen'], pop: 0.5, consumable: true },
  { key: 'fountain', cat: 'stationery', name: '万年筆（細字）', v: [['黒', 3500], ['紺', 3500]], desc: 'はじめての 1 本に向く、細字の万年筆。', with: ['ink', 'notebook'], pop: 0.6 },
  { key: 'ink', cat: 'stationery', name: 'ボトルインク（30ml）', v: [['黒', 1200], ['青', 1200], ['青墨', 1300]], desc: '万年筆用の染料インク。', with: ['fountain'], pop: 0.5, consumable: true },
  { key: 'pencase', cat: 'stationery', name: '布のペンケース', v: [['生成り', 1300], ['紺', 1300]], desc: 'ペンが 10 本ほど入る、帆布のペンケース。', with: ['pen'], pop: 0.6 },
  { key: 'sticky', cat: 'stationery', name: '付箋（75mm 角）', v: [['黄', 300], ['水色', 300]], desc: 'はがしやすい付箋。', with: ['notebook'], pop: 0.6, consumable: true },

  { key: 'bottle', cat: 'outdoor', name: '保温ボトル', v: [['350ml・白', 2200], ['350ml・黒', 2200], ['500ml・白', 2600], ['500ml・黒', 2600]], desc: '6 時間保温・保冷できるステンレスのボトル。', with: ['bottlecover', 'lunchbox'], pop: 1.1 },
  { key: 'bottlecover', cat: 'outdoor', name: 'ボトルカバー', v: [['350ml用', 900], ['500ml用', 1000]], desc: '保温ボトルを入れて持ち歩くカバー。', with: ['bottle'], pop: 0.5 },
  { key: 'lunchbox', cat: 'outdoor', name: 'ランチボックス（2段）', v: [['白', 1800], ['紺', 1800]], desc: '電子レンジに使える 2 段の弁当箱。', with: ['chopsticks', 'bottle'], pop: 0.8 },
  { key: 'chopsticks', cat: 'outdoor', name: 'お箸とケース', v: [['', 900]], desc: '持ち歩き用のお箸とケースのセット。', with: ['lunchbox'], pop: 0.4 },
  { key: 'chair', cat: 'outdoor', name: '折りたたみチェア', v: [['', 4800], ['ロータイプ', 4200]], desc: 'キャンプやベランダで使う、軽い折りたたみの椅子。', with: ['table'], pop: 0.6 },
  { key: 'table', cat: 'outdoor', name: '折りたたみテーブル', v: [['小', 4500], ['大', 6800]], desc: 'アルミ製の折りたたみテーブル。', with: ['chair'], pop: 0.5 },
  { key: 'lantern', cat: 'outdoor', name: 'LEDランタン', v: [['', 3200], ['小型', 2200]], desc: '単3電池で点く LED のランタン。', with: ['battery'], pop: 0.6 },
  { key: 'coolerbag', cat: 'outdoor', name: '保冷バッグ', v: [['10L', 2200], ['20L', 3200]], desc: '保冷剤といっしょに使う、折りたためる保冷バッグ。', with: ['icepack'], pop: 0.6 },
  { key: 'icepack', cat: 'outdoor', name: '保冷剤', v: [['2個組', 600]], desc: 'くり返し使える保冷剤。', with: ['coolerbag'], pop: 0.4 },

  { key: 'ecobag', cat: 'daily', name: 'エコバッグ（折りたたみ）', v: [['灰', 990], ['紺', 990]], desc: '小さくたためる買い物袋。', with: [], pop: 0.6, impulse: 3 },
  { key: 'wipes', cat: 'daily', name: '除菌ウェットシート（3個組）', v: [['', 480]], desc: 'テーブルや手をふく除菌シート。', with: [], pop: 0.5, impulse: 4, consumable: true },
  { key: 'battery', cat: 'daily', name: '単3電池（8本）', v: [['', 700]], desc: 'アルカリ乾電池。', with: [], pop: 0.4, impulse: 1, consumable: true },
  { key: 'tape', cat: 'stationery', name: 'マスキングテープ（3巻）', v: [['無地', 450], ['柄', 480]], desc: '手でちぎれる紙のテープ。', with: [], pop: 0.5, impulse: 1.5, consumable: true },
  { key: 'net', cat: 'daily', name: '洗濯ネット（3枚組）', v: [['', 600]], desc: '大・中・小の洗濯ネット。', with: [], pop: 0.4 },
  { key: 'hanger', cat: 'daily', name: 'すべらないハンガー（10本）', v: [['', 1200]], desc: '服がずり落ちにくいハンガー。', with: [], pop: 0.5 },

  { key: 'cushion', cat: 'interior', name: 'クッションカバー（45cm）', v: [['生成り', 1800], ['からし', 1800], ['藍', 1800], ['灰', 1800]], desc: '綿麻のクッションカバー。', with: ['inner'], pop: 0.9 },
  { key: 'inner', cat: 'interior', name: 'クッション中材（45cm）', v: [['', 1200]], desc: '45cm 角のカバーに合う中材。', with: ['cushion'], pop: 0.5 },
  { key: 'diffuser', cat: 'interior', name: 'ルームフレグランス（ディフューザー）', v: [['柑橘', 2600], ['森林', 2600]], desc: 'スティックで香らせる部屋の香り。', with: [], pop: 0.7 },
  { key: 'clock', cat: 'interior', name: '壁掛け時計（木枠）', v: [['', 3800]], desc: '秒針の音がしない、木の枠の時計。', with: [], pop: 0.5 },
  { key: 'blanket', cat: 'interior', name: 'ひざ掛けブランケット', v: [['灰', 2900], ['チェック', 3200]], desc: 'やわらかいフリースのひざ掛け。', with: ['yutanpo', 'slippers'], pop: 1.8, launch: '2026-10-15' },
  { key: 'yutanpo', cat: 'interior', name: '湯たんぽ（カバー付き）', v: [['1.8L', 2400]], desc: 'お湯を入れて使う、カバー付きの湯たんぽ。', with: ['blanket'], pop: 1.6, launch: '2026-10-20' },
  { key: 'slippers', cat: 'interior', name: 'ルームシューズ', v: [['M', 1900], ['L', 1900]], desc: 'かかとまで包む、冬用の室内ばき。', with: ['blanket'], pop: 1.4, launch: '2026-10-22' },
];

// 在庫切れ（在庫 0）の商品
export const SOLD_OUT = ['filter-2', 'teacup-2', 'bottle-4'];
