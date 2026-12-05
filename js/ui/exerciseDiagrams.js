(function (root) {
  'use strict';

  const { escapeHtml } = root.IronCycle.UI.Icons;

  const PHOTO_KEYS = new Set([
    'bench_press',
    'incline_press',
    'push_up',
    'tricep_ext',
    'fly',
    'row',
    'single_row',
    'lat_pulldown',
    'curl',
    'squat',
    'rdl',
    'shoulder_press',
    'lateral_raise',
    'rear_fly'
  ]);

  function wrap3PanelSvg(title, p1, p2, p3) {
    return `
      <svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270" class="demo-photo-svg" role="img" aria-label="${escapeHtml(title)} 3階段示範">
        <defs>
          <linearGradient id="studioBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1a2335"/>
            <stop offset="100%" stop-color="#0b101b"/>
          </linearGradient>
        </defs>
        <rect width="480" height="270" fill="url(#studioBg)"/>
        <line x1="160" y1="18" x2="160" y2="252" stroke="#263248" stroke-width="1.5" stroke-dasharray="4 4"/>
        <line x1="320" y1="18" x2="320" y2="252" stroke="#263248" stroke-width="1.5" stroke-dasharray="4 4"/>
        <g transform="translate(0,0)">${p1}</g>
        <g transform="translate(160,0)">${p2}</g>
        <g transform="translate(320,0)">${p3}</g>
      </svg>
    `;
  }

  const FALLBACK_3PHASE_SVGS = {
    abs: wrap3PanelSvg(
      '腹部訓練',
      `<line x1="16" y1="220" x2="144" y2="220" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
       <circle cx="42" cy="196" r="12" fill="#94a3b8"/>
       <path d="M52 204 L96 208 L116 172 L134 214" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M58 202 L72 184" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>`,
      `<line x1="16" y1="220" x2="144" y2="220" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
       <circle cx="52" cy="176" r="12" fill="#94a3b8"/>
       <path d="M60 186 Q80 208 98 208 L116 172 L134 214" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M64 184 L82 172" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>
       <path d="M46 156 Q62 144 76 152" stroke="#ff6b2b" stroke-width="3" stroke-linecap="round" fill="none"/>`,
      `<line x1="16" y1="220" x2="144" y2="220" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
       <circle cx="64" cy="154" r="12" fill="#b6ff2e"/>
       <path d="M68 166 Q82 206 98 208 L116 172 L134 214" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M72 164 L96 164" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>`
    ),
    lunge: wrap3PanelSvg(
      '保加利亞分腿蹲',
      `<rect x="108" y="168" width="38" height="52" rx="4" fill="#263248"/>
       <line x1="14" y1="220" x2="148" y2="220" stroke="#334155" stroke-width="4"/>
       <circle cx="66" cy="64" r="12" fill="#94a3b8"/>
       <path d="M66 78 L66 136 L52 176 L52 216 M66 136 L98 166 L120 168" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M66 90 L66 136" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>`,
      `<rect x="108" y="168" width="38" height="52" rx="4" fill="#263248"/>
       <line x1="14" y1="220" x2="148" y2="220" stroke="#334155" stroke-width="4"/>
       <circle cx="64" cy="96" r="12" fill="#94a3b8"/>
       <path d="M64 110 L66 160 L44 176 L46 216 M66 160 L96 190 L120 168" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M64 122 L64 166" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>
       <path d="M30 120 L30 156 M24 148 L30 158 L36 148" stroke="#ff6b2b" stroke-width="3" stroke-linecap="round" fill="none"/>`,
      `<rect x="108" y="168" width="38" height="52" rx="4" fill="#263248"/>
       <line x1="14" y1="220" x2="148" y2="220" stroke="#334155" stroke-width="4"/>
       <circle cx="66" cy="64" r="12" fill="#b6ff2e"/>
       <path d="M66 78 L66 136 L52 176 L52 216 M66 136 L98 166 L120 168" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M30 132 L30 96 M24 104 L30 94 L36 104" stroke="#b6ff2e" stroke-width="3" stroke-linecap="round" fill="none"/>`
    ),
    calf_raise: wrap3PanelSvg(
      '站姿提踵',
      `<rect x="46" y="200" width="68" height="18" rx="4" fill="#263248"/>
       <circle cx="80" cy="64" r="12" fill="#94a3b8"/>
       <path d="M80 78 L80 144 L76 198 L62 212" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M74 92 L74 144" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>
       <rect x="64" y="142" width="22" height="11" rx="3" fill="#b6ff2e"/>`,
      `<rect x="46" y="200" width="68" height="18" rx="4" fill="#263248"/>
       <circle cx="80" cy="56" r="12" fill="#94a3b8"/>
       <path d="M80 70 L80 138 L78 198 L92 198" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M74 84 L74 136" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>
       <rect x="64" y="134" width="22" height="11" rx="3" fill="#b6ff2e"/>`,
      `<rect x="46" y="200" width="68" height="18" rx="4" fill="#263248"/>
       <circle cx="80" cy="44" r="12" fill="#b6ff2e"/>
       <path d="M80 58 L80 126 L80 176 L92 198" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <path d="M74 72 L74 124" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>
       <rect x="64" y="122" width="22" height="11" rx="3" fill="#b6ff2e"/>
       <path d="M112 186 L112 152 M106 160 L112 150 L118 160" stroke="#ff6b2b" stroke-width="3" stroke-linecap="round" fill="none"/>`
    ),
    pike_push_up: wrap3PanelSvg(
      '折刀伏地挺身',
      `<line x1="14" y1="220" x2="146" y2="220" stroke="#334155" stroke-width="4"/>
       <path d="M36 216 L78 96 L124 216" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <circle cx="48" cy="176" r="11" fill="#94a3b8"/>
       <path d="M58 148 L36 216" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>`,
      `<line x1="14" y1="220" x2="146" y2="220" stroke="#334155" stroke-width="4"/>
       <path d="M40 216 L82 114 L126 216" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <circle cx="32" cy="194" r="11" fill="#94a3b8"/>
       <path d="M56 160 L40 216" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>
       <path d="M22 156 L22 184 M16 178 L22 186 L28 178" stroke="#ff6b2b" stroke-width="3" stroke-linecap="round" fill="none"/>`,
      `<line x1="14" y1="220" x2="146" y2="220" stroke="#334155" stroke-width="4"/>
       <path d="M36 216 L78 96 L124 216" stroke="#f8fafc" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
       <circle cx="48" cy="176" r="11" fill="#b6ff2e"/>
       <path d="M58 148 L36 216" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/>
       <path d="M22 178 L22 148 M16 156 L22 146 L28 156" stroke="#b6ff2e" stroke-width="3" stroke-linecap="round" fill="none"/>`
    )
  };

  const MOVEMENT_GUIDES = {
    bench_press: {
      phases: ['① 頂點預備', '② 45° 下放', '③ 推回頂峰'],
      steps: ['肩胛後收貼穩凳面，雙臂伸直持重於胸正上方。', '吸氣慢放 2 秒，手肘約呈 45° 至胸線外側。', '腳跟踩實、吐氣發力推回上方，不鎖死手肘。'],
      keyPoints: ['肩胛全程後收下壓，挺胸讓胸肌主導發力', '小臂保持垂直地面，避免手腕過度後折', '下放至胸肌充分拉伸後穩定推起'],
      commonMistakes: ['手肘外開成 90° 容易夾擠肩關節', '推起時含胸聳肩，導致前三角過度代償', '臀部離凳過度拱腰借力'],
      tip: '下放吸氣、推起吐氣；每一組最後 2 下維持軌道穩定比衝重量更重要。'
    },
    incline_press: {
      phases: ['① 上斜預備', '② 鎖骨下放', '③ 垂直推起'],
      steps: ['椅背調至 30–45°，手肘微內收準備下放。', '吸氣將重量慢放至鎖骨下方約兩指寬高度。', '集中上胸擠壓向上推起，頂端不互撞。'],
      keyPoints: ['椅背維持 30–45° 最能命中上胸鎖骨束', '胸口持續朝向天花板，不隨下放塌陷', '離心下放控制 2 秒增加上胸張力'],
      commonMistakes: ['椅背調太直變成練肩膀前束', '下放位置太低跑到下胸線', '腰椎過度反弓離開椅背'],
      tip: '想像用上胸把大臂往中間夾攏，而不只是用手推開重量。'
    },
    push_up: {
      phases: ['① 高棒預備', '② 貼地控制', '③ 推起鎖定'],
      steps: ['雙手略寬於肩撐地，頭至腳跟呈緊繃直線。', '手肘呈 45° 向後微夾，吸氣下放至胸口近地面。', '吐氣推離地面回到高棒式，肩胛自然展開。'],
      keyPoints: ['核心與臀部收緊，避免腰部下塌', '手肘朝斜後方 45° 彎曲而非正外側', '全程維持穩定節奏，底部不停頓借反彈'],
      commonMistakes: ['塌腰或屁股翹太高破壞核心張力', '手肘外翻成 T 字增加肩膀壓力', '只做半程沒有完整下放與推起'],
      tip: '如果標準版能輕鬆做超過 15 下，可改為慢速離心 3 秒或切換進階動作。'
    },
    tricep_ext: {
      phases: ['① 垂直起始', '② 屈肘下放', '③ 伸肘收縮'],
      steps: ['大臂垂直地面固定不動，雙手穩定握持器材。', '僅由肘關節彎曲，吸氣慢放至耳側或額頭上方。', '吐氣伸直前臂，感受肱三頭肌頂峰收縮 1 秒。'],
      keyPoints: ['上臂角度全程鎖定，不要前後擺動借力', '雙手手肘維持與肩同寬不外八', '伸直時專注三頭肌擠壓感'],
      commonMistakes: ['肩膀跟著晃動變成直臂下壓', '手肘過度外開分散三頭肌負荷', '重量過重導致下放失控敲到頭'],
      tip: '大臂微微往頭頂斜後方傾斜 10 度，能讓三頭肌在底部保持持續張力。'
    },
    fly: {
      phases: ['① 頂部合攏', '② 弧線展胸', '③ 環抱夾胸'],
      steps: ['手肘微彎約 15° 鎖定，重量置於胸前上方。', '吸氣沿弧線向外展開至胸肌有明顯拉伸感。', '想像環抱大樹，由胸肌內收夾回起點。'],
      keyPoints: ['手肘角度固定不變成推舉動作', '下放幅度以肩關節舒適且胸肌有拉伸為主', '夾回頂端時維持胸肌張力不完全放鬆'],
      commonMistakes: ['手肘彎曲太多變成啞鈴臥推', '下放過深導致肩關節前側拉扯刺痛', '頂端雙手互撞卸掉張力'],
      tip: '飛鳥屬於孤立雕塑動作，選擇能精準控制弧線的輕中重量效果最好。'
    },
    row: {
      phases: ['① 俯身鉸鏈', '② 屈肘後拉', '③ 夾背頂峰'],
      steps: ['髖部後推俯身約 45°，背部打直核心緊繃。', '以手肘帶動將重量貼近大腿拉向髖部。', '頂峰夾緊肩胛停留 1 秒後慢速回放。'],
      keyPoints: ['脊椎中立不圓背，視線看向前下方地面', '拉起方向朝腰際而非胸口（避免練成斜方）', '手腕自然中立不刻意勾腕'],
      commonMistakes: ['聳肩用上斜方肌代償拉起重量', '上半身上下大力晃動甩起啞鈴', '圓背拉重導致下背酸痛'],
      tip: '想像手掌只是掛鉤，專心把兩個手肘往身後口袋方向收攏。'
    },
    single_row: {
      phases: ['① 三點支撐', '② 弧線拉起', '③ 背闊收縮'],
      steps: ['單手與同側膝蓋撐穩長凳，骨盆與地面平行。', '吸氣讓肩胛自然前伸拉開背闊肌。', '吐氣將啞鈴沿弧線拉向髖骨旁，停頓 1 秒。'],
      keyPoints: ['肩膀遠離耳朵，支撐手撐穩不塌肩', '軀幹抗旋轉保持水平，不刻意扭腰借力', '弧線軌跡（掃向髖部）最能刺激下背闊肌'],
      commonMistakes: ['拉起時整個身體跟著向右或左翻轉', '直上直下硬拉只用二頭肌出力', '低頭看啞鈴導致頸椎擠壓'],
      tip: '先做較弱的那一側並以弱側次數為準，能有效平衡左右背肌發展。'
    },
    lat_pulldown: {
      phases: ['① 過頭伸展', '② 沉肩啟動', '③ 下拉鎖骨'],
      steps: ['略寬於肩握槓，坐穩讓雙臂向上充分伸展。', '先做「沉肩」啟動，再以手肘向下拉動橫槓。', '拉至鎖骨上緣停留 1 秒，再控制回放。'],
      keyPoints: ['先沉肩再屈肘，讓背闊肌率先接手負荷', '胸口微微上挺迎向橫槓，保持自然微傾', '離心回放時雙手控制不直接放掉'],
      commonMistakes: ['身體大幅度後仰變成划船借力', '拉太低導致手肘過度後翻壓迫肩膀', '聳肩用斜方與手臂硬拉'],
      tip: '想像要把橫槓「折彎」並用兩側腋下夾緊橘子，背闊肌感受度會立刻提升。'
    },
    curl: {
      phases: ['① 自然下垂', '② 固定半程', '③ 頂峰擠壓'],
      steps: ['挺胸站穩，大臂夾緊身側不前後晃動。', '吐氣固定手肘位置彎舉向上（依動作旋轉或錘式）。', '頂端擠壓二頭肌 1 秒，吸氣慢放 2 秒。'],
      keyPoints: ['大臂像釘在肋骨旁一樣保持固定', '手腕維持穩定不過度往內折彎', '下放幾乎伸直時保留一點微張力再接下一下'],
      commonMistakes: ['借用腰部後仰動能把重量「盪」起來', '手肘往前或往後大幅移動搶走負荷', '下放速度太快自由落體'],
      tip: '離心下放階段（2–3 秒）對二頭肌撕裂刺激非常關鍵，千萬別放太快。'
    },
    abs: {
      phases: ['① 貼地預備', '② 吐氣捲曲', '③ 頂峰停頓'],
      steps: ['屈膝仰躺，下背輕貼墊面，下巴微收留一拳距離。', '吐氣發力捲曲胸椎，讓肋骨靠近骨盆。', '上背離地即可停留 1 秒，吸氣緩慢躺回。'],
      keyPoints: ['動作重點在「捲曲脊椎」而非把整個身體坐起來', '下背始終貼近地面保護腰椎', '吐氣排空有助深層腹橫肌收縮'],
      commonMistakes: ['雙手抱頭猛拉脖子造成頸椎不適', '利用甩手臂或髖屈肌硬起身', '憋氣做完整組動作'],
      tip: '想像要把肋骨下緣往肚臍方向折疊，行程不需要大但張力要集中。'
    },
    squat: {
      phases: ['① 雙腳站穩', '② 屈髖下蹲', '③ 踩實起身'],
      steps: ['雙腳與肩同寬或略寬，腳尖微朝外約 20°。', '吸氣臀部向後下方坐，膝蓋順著腳尖方向外推。', '蹲至大腿平行地面後，腳掌中足踩實站起。'],
      keyPoints: ['膝蓋與腳尖維持同一直線，避免內夾', '雙腳腳掌三點（大拇指球、小指球、腳跟）穩貼地面', '軀幹保持自然挺直，下背不圓背眨眼'],
      commonMistakes: ['膝蓋內扣（X 型腿）增加內側韌帶壓力', '腳跟離地重心過度前傾到腳尖', '起身時屁股先飛起來變成早安式'],
      tip: '起身時想像「用雙腳把地板往兩側推開並向下踩穿」，臀腿會一起發力。'
    },
    rdl: {
      phases: ['① 起始鎖定', '② 髖部後推', '③ 夾臀站起'],
      steps: ['雙手握重貼腿前，膝蓋微彎約 15° 固定角度。', '吸氣將臀部水平往後推，器材全程貼腿下放至膝下。', '感受腿後側緊繃後，吐氣夾緊臀部向前推直起身。'],
      keyPoints: ['「髖鉸鏈」是往後推屁股，而不是彎腰或下蹲', '啞鈴／槓鈴必須緊貼大腿與小腿前側移動', '下放至個人柔韌度極限（不圓背）即可回正'],
      commonMistakes: ['彎腰駝背讓下背承受過大剪力', '膝蓋蹲太多變成硬舉深蹲混合版', '起身頂端過度挺腰後仰'],
      tip: '想像身後有一扇門，你要用屁股把它頂開；抬頭過度看鏡子會折到脖子，視線隨軀幹移動即可。'
    },
    lunge: {
      phases: ['① 分腿站穩', '② 垂直下蹲', '③ 前腳推起'],
      steps: ['後腳背輕放椅凳，前腳跨出約兩步距離踩實。', '身體微前傾 10°，垂直下蹲至前大腿平行地面。', '重心透過前腳掌中足與腳跟用力推回起始高度。'],
      keyPoints: ['80% 以上重心放在前腳，後腳僅負責輕觸平衡', '前腳膝蓋朝腳尖方向穩定不左右晃動', '下蹲到底部保持控制不撞擊後膝'],
      commonMistakes: ['雙腳站成一直線（走鋼索）導致重心不穩', '後腳用力蹬凳搶走前腳訓練刺激', '前腳距離太近導致膝蓋過度前衝腳跟離地'],
      tip: '軀幹略微前傾能讓臀大肌參與更多；若想更強調股四頭，軀幹可保持較直立。'
    },
    calf_raise: {
      phases: ['① 底部伸展', '② 平穩過渡', '③ 踮尖頂峰'],
      steps: ['前腳掌踩穩踏階邊緣，讓腳跟低於踏階充分伸展。', '控制節奏平穩發力向上推起。', '踮至最高點停留 1–2 秒擠壓小腿，再花 2 秒慢放。'],
      keyPoints: ['底部停留 1–2 秒消除阿基里斯腱反彈借力', '重心均勻落在第一、二腳趾球上方', '頂峰充分踮高並刻意擠壓腓腸肌'],
      commonMistakes: ['像彈簧一樣快速上下彈跳，效果大幅打折', '膝蓋微彎晃動借用大腿力量', '腳踝向外翻（用小腳趾受力）'],
      tip: '小腿肌群耐力極高且跟腱彈性強，「底部停頓 + 頂峰停頓」比快速做 30 下更有效。'
    },
    shoulder_press: {
      phases: ['① 耳側預備', '② 垂直上推', '③ 頂點鎖穩'],
      steps: ['啞鈴置於耳朵兩側，手肘微朝斜前約 30°。', '核心與肋骨收緊，吐氣將重量垂直推過頭頂。', '頂端雙臂接近耳旁伸直，吸氣慢放回耳側。'],
      keyPoints: ['大臂位於「肩胛平面」（略微朝前）保護肩峰', '收緊腹部避免肋骨外翻與腰椎過度反弓', '推至頂端時雙手不互撞，保持肩部持續張力'],
      commonMistakes: ['手肘完全張開到側面 180° 推舉容易肩夾擠', '推大重量時猛挺腰把坐姿變成上胸推', '只下放到頭頂一半行程縮水'],
      tip: '坐姿時把腳跟往後收踩穩地面、臀部與肩胛貼緊椅背，核心會穩非常多。'
    },
    pike_push_up: {
      phases: ['① 倒 V 預備', '② 前傾下放', '③ 推回倒 V'],
      steps: ['手腳撐地屁股抬高呈倒 V 字型，踮高腳尖將重心前移。', '手肘微向內收，頭部往「雙手前方」斜下移動接近地面。', '用力推地板將頭部推回雙臂之間回到倒 V。'],
      keyPoints: ['頭與雙手落點形成三角形（頭在手前方），不是往手中間直下', '手肘保持微內夾，不向外完全張開', '臀部維持高點，讓肩部承受更多垂直重量'],
      commonMistakes: ['頭部往雙手之間直落，軌跡變成普通伏地挺身', '身體角度太平失去對三角肌的垂直壓力', '聳肩縮脖沒有穩定肩胛'],
      tip: '這動作是徒手練出飽滿前/中三角肌的王牌；若還太吃力可先微彎膝蓋縮短力臂。'
    },
    lateral_raise: {
      phases: ['① 體側預備', '② 肘導外展', '③ 肩高停頓'],
      steps: ['軀幹微前傾 10°，雙手垂於大腿外側前緣，手肘微彎。', '沉肩並以手肘引導，向斜前方（約 30°）舉起重量。', '舉至與肩同高停留 0.5 秒，吸氣控制慢放。'],
      keyPoints: ['全程「沉肩」，避免斜方肌搶先聳起', '手肘高度略高於或等於手腕，像倒水杯般自然微旋', '向「遠方」延伸而非單純往上抬'],
      commonMistakes: ['重量太重導致全身前後甩動借力', '聳肩把動作做成斜方肌訓練', '舉高超過肩膀太多，反而減少中束張力'],
      tip: '側平舉吃重控制而非絕對重量，減輕 1–2 kg 讓離心慢放 2 秒往往更有感。'
    },
    rear_fly: {
      phases: ['① 俯身預備', '② 橫向展開', '③ 後束收縮'],
      steps: ['髖絞鏈俯身約 45–60°，雙臂自然垂於胸下，手肘微彎。', '吐氣以手臂向斜後方橫向展開，畫出大圓弧。', '舉至與肩背平行時感受肩膀後側發熱，慢速回放。'],
      keyPoints: ['專注「手臂遠離身體向外打開」，而非拼命夾緊中背', '保持頸椎與脊椎同軸不抬頭過高', '掌心朝向身體或微朝後能讓後三角更直接受力'],
      commonMistakes: ['動作變成肩胛用力夾背的划船，後三角沒吃到力', '借力起身甩動啞鈴', '聳肩導致上斜方緊繃'],
      tip: '把啞鈴想像成要推向房間左右兩側的牆壁，就能大幅減少中背代償。'
    }
  };

  function renderExerciseDiagram(diagramType, title, targetMuscle) {
    const key = MOVEMENT_GUIDES[diagramType] ? diagramType : 'bench_press';
    const guide = MOVEMENT_GUIDES[key];
    const visualHtml = PHOTO_KEYS.has(key)
      ? `<img class="demo-photo" src="./images/exercises/${escapeHtml(key)}.jpg" alt="${escapeHtml(title || '動作三階段示範圖')}" loading="lazy" />`
      : FALLBACK_3PHASE_SVGS[key] || FALLBACK_3PHASE_SVGS.abs;

    return `
      <section class="infographic-card" aria-label="動作教學圖卡">
        <div class="row-between small">
          <span class="badge badge-cyan">三階段動作教學圖卡</span>
          ${targetMuscle ? `<span class="muted">目標肌群：${escapeHtml(targetMuscle)}</span>` : ''}
        </div>

        <div class="demo-photo-wrap">
          ${visualHtml}
        </div>

        <div class="phase-strip">
          ${guide.phases
            .map(
              (p, i) => `
            <div class="phase-item">
              <div class="phase-title">${escapeHtml(p)}</div>
              <div class="phase-desc">${escapeHtml(guide.steps[i] || '')}</div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="guide-grid">
          <div class="guide-box guide-box-good">
            <div class="guide-heading">✓ 動作重點</div>
            <ul class="guide-list">
              ${guide.keyPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
          </div>
          <div class="guide-box guide-box-warn">
            <div class="guide-heading">✕ 常見錯誤</div>
            <ul class="guide-list">
              ${guide.commonMistakes.map((err) => `<li>${escapeHtml(err)}</li>`).join('')}
            </ul>
          </div>
        </div>

        <div class="coach-tip-box">
          <strong>教練提醒：</strong>${escapeHtml(guide.tip)}
        </div>
      </section>
    `;
  }

  root.IronCycle.UI.ExerciseDiagrams = {
    renderExerciseDiagram,
    PHOTO_KEYS,
    MOVEMENT_GUIDES
  };
})(typeof window !== 'undefined' ? window : globalThis);
