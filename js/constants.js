(function (root) {
  'use strict';

  const STORAGE_KEY = 'iron_cycle_pwa_v1';
  const BACKUP_VERSION = 1;

  const VENUES = ['啞鈴', '健身房', '徒手'];

  const METRIC_UNITS = [
    { id: 'reps', label: '次數（下）', shortUnit: '下' },
    { id: 'seconds', label: '秒數（秒）', shortUnit: '秒' }
  ];

  const RPE_OPTIONS = [
    { id: 'easy', label: '輕鬆', cssClass: 'is-easy' },
    { id: 'just_right', label: '剛好', cssClass: 'is-just' },
    { id: 'failure', label: '力竭', cssClass: 'is-fail' }
  ];

  // 6-slot "做 2 休 1" cycle
  const CYCLE_SLOTS = [
    { index: 0, type: 'workout', dayId: 'day1', shortCode: 'D1', title: 'Day 1 推日', subtitle: '胸肌與三頭肌' },
    { index: 1, type: 'workout', dayId: 'day2', shortCode: 'D2', title: 'Day 2 拉日', subtitle: '背部、二頭與核心' },
    { index: 2, type: 'rest', dayId: 'rest1', shortCode: '休', title: '休息日', subtitle: '做 2 休 1 恢復日' },
    { index: 3, type: 'workout', dayId: 'day3', shortCode: 'D3', title: 'Day 3 下肢日', subtitle: '股四頭、腿後與小腿' },
    { index: 4, type: 'workout', dayId: 'day4', shortCode: 'D4', title: 'Day 4 肩臂日', subtitle: '三角肌與手臂雕塑' },
    { index: 5, type: 'rest', dayId: 'rest2', shortCode: '休', title: '休息日', subtitle: '做 2 休 1 恢復日' }
  ];

  const WORKOUT_DAYS = [
    { id: 'day1', title: 'Day 1 推日', subtitle: '胸肌與三頭肌' },
    { id: 'day2', title: 'Day 2 拉日', subtitle: '背部、二頭與核心' },
    { id: 'day3', title: 'Day 3 下肢日', subtitle: '股四頭、腿後與小腿' },
    { id: 'day4', title: 'Day 4 肩臂日', subtitle: '三角肌與手臂雕塑' }
  ];

  // Modular dumbbell inventory: 2kg bar x2, plates 0.5kg x4, 1kg x8, 2kg x12, 5kg x4
  const DUMBBELL_INVENTORY = {
    barWeight: 2,
    barsCount: 2,
    totalPlates: { 5: 4, 2: 12, 1: 8, 0.5: 4 },
    perSideLimit: { 5: 1, 2: 3, 1: 2, 0.5: 1 },
    minWeight: 2,
    maxWeight: 29
  };

  const DEFAULT_SETTINGS = {
    defaultRestSeconds: 60,
    soundEnabled: true,
    soundVolume: 0.9,
    countdownBeepEnabled: true,
    notificationsEnabled: true,
    vibrateEnabled: true,
    autoWakeLockDuringWorkout: true
  };

  // Helper to build each exercise with 3 venue-specific movements targeting the same muscle group
  function exDef(cfg) {
    const active = cfg.variants[cfg.venue];
    return {
      id: cfg.id,
      code: cfg.code,
      dayId: cfg.dayId,
      targetMuscle: cfg.targetMuscle,
      venue: cfg.venue,
      name: active.name,
      equipmentLabel: active.equipmentLabel,
      defaultWeight: active.defaultWeight,
      defaultSets: active.defaultSets || 4,
      defaultReps: active.defaultReps || 10,
      restSeconds: Number.isFinite(Number(cfg.restSeconds)) && Number(cfg.restSeconds) > 0
        ? Math.min(600, Math.max(5, Math.round(Number(cfg.restSeconds))))
        : 60,
      metricUnit: cfg.metricUnit === 'seconds' ? 'seconds' : 'reps',
      diagramType: active.diagramType,
      cues: active.cues,
      progression: active.progression,
      variants: cfg.variants,
      imageUrl: '',
      youtubeUrl: '',
      isCustom: false
    };
  }

  const INITIAL_EXERCISES = [
    // ================= Day 1 推日 =================
    exDef({
      id: 'ex-1-1',
      code: '1-1',
      dayId: 'day1',
      targetMuscle: '胸大肌中束水平推',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '平胸啞鈴臥推',
          equipmentLabel: '啞鈴',
          defaultWeight: 14,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'bench_press',
          cues: '肩胛骨後收下壓貼穩凳面，手肘與軀幹呈約 45 度角下放至胸線外側後推起。',
          progression: { name: '單臂交替啞鈴臥推', reason: '增加核心抗旋轉張力，突破雙手慣性代償', cues: '雙手舉起啞鈴，輪流單手下放與推起，另一側保持穩定鎖定。' }
        },
        健身房: {
          name: '槓鈴平胸臥推',
          equipmentLabel: '槓鈴 / 史密斯',
          defaultWeight: 40,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'bench_press',
          cues: '雙手略寬於肩握槓，槓鈴下放輕觸下胸線後垂直推起，雙腳踩實地面發力。',
          progression: { name: '1.5 下節奏槓鈴臥推', reason: '延長底部張力時間，突破胸肌推力平台期', cues: '下放至胸口後先推起一半、再下放到底，最後完整推起算 1 下。' }
        },
        徒手: {
          name: '標準伏地挺身',
          equipmentLabel: '徒手',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'push_up',
          cues: '雙手略寬於肩，從頭到腳跟呈一直線，核心與臀部收緊，胸口輕觸地面前推起。',
          progression: { name: '射手伏地挺身', reason: '將更多體重集中於單側胸肌，大幅提高強度', cues: '雙手寬距撐地，下放時重心移向單側手肘，另一側手臂打直輔助。' }
        }
      }
    }),
    exDef({
      id: 'ex-1-2',
      code: '1-2',
      dayId: 'day1',
      targetMuscle: '上胸鎖骨肌群',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '上胸啞鈴臥推',
          equipmentLabel: '啞鈴',
          defaultWeight: 14,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'incline_press',
          cues: '椅背調至約 30–45 度，核心收緊不拱過頭，感受上胸鎖骨下方收縮。',
          progression: { name: '1.5 下上胸啞鈴臥推', reason: '強化上胸底部啟動力量與充血感', cues: '下放至胸上緣，推起半程再下放，最後推至頂點。' }
        },
        健身房: {
          name: '上斜胸推機',
          equipmentLabel: '固定式器械',
          defaultWeight: 30,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'incline_press',
          cues: '調整座椅高度使握把對準上胸，肩胛貼緊靠墊穩定推出，慢放 2 秒不鎖死手肘。',
          progression: { name: '上斜史密斯臥推', reason: '更高自由度與漸進超負荷空間', cues: '30 度上斜凳置於史密斯架正下方，控制下放至鎖骨下方 2 公分。' }
        },
        徒手: {
          name: '下斜伏地挺身（腳墊高）',
          equipmentLabel: '徒手＋椅凳',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'push_up',
          cues: '雙腳踩於穩固椅凳上，身體呈斜線下放，將負荷集中於上胸與前三角肌。',
          progression: { name: '離心 3 秒下斜伏地挺身', reason: '無須額外器材即可大幅提升上胸刺激', cues: '用 3 秒慢速下放至最低點停留 1 秒後爆發推起。' }
        }
      }
    }),
    exDef({
      id: 'ex-1-3',
      code: '1-3',
      dayId: 'day1',
      targetMuscle: '肱三頭肌',
      venue: '徒手',
      variants: {
        啞鈴: {
          name: '仰臥啞鈴臂屈伸',
          equipmentLabel: '啞鈴',
          defaultWeight: 6,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'tricep_ext',
          cues: '雙手各持啞鈴（或雙手合捧一顆），固定上臂垂直地面，僅屈伸手肘至耳側。',
          progression: { name: '頸後單臂啞鈴臂屈伸', reason: '單側獨立負荷，修正左右三頭肌肌力不均', cues: '單手舉起啞鈴至頭頂後方，另一手可輕扶上臂穩定。' }
        },
        健身房: {
          name: '滑輪繩索下壓',
          equipmentLabel: '滑輪纜繩',
          defaultWeight: 15,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'tricep_ext',
          cues: '上臂夾緊身側不動，吐氣將繩索向下壓直並於底端向兩側微拉開，停留 1 秒。',
          progression: { name: '過頭繩索臂屈伸', reason: '充分拉長三頭肌長頭，提升整體臂圍', cues: '背對滑輪弓箭步站姿，手肘朝前上方伸直。' }
        },
        徒手: {
          name: '仰臥臂屈伸',
          equipmentLabel: '彈力帶',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'tricep_ext',
          cues: '彈力帶固定於身後或踩於腳下，固定上臂位置，僅由肘關節發力伸直。',
          progression: { name: '鑽石伏地挺身', reason: '高張力徒手三頭肌王牌動作', cues: '雙手食指與拇指相碰成三角形置於胸前，手肘貼近身體下放推起。' }
        }
      }
    }),
    exDef({
      id: 'ex-1-4',
      code: '1-4',
      dayId: 'day1',
      targetMuscle: '胸肌內收 / 上胸孤立',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '上胸飛鳥',
          equipmentLabel: '啞鈴',
          defaultWeight: 6,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'fly',
          cues: '手肘保持微彎鎖定，像環抱大樹般弧線開合，下放至胸肌有拉伸感即可。',
          progression: { name: '上斜飛鳥接窄距推舉', reason: '飛鳥力竭後接推舉做機械遞減組', cues: '飛鳥接近力竭時轉為掌心相對的窄距啞鈴臥推再做 4–6 下。' }
        },
        健身房: {
          name: '蝴蝶機夾胸',
          equipmentLabel: '蝴蝶機 / 滑輪',
          defaultWeight: 20,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'fly',
          cues: '挺胸沉肩，由手肘帶動雙臂向胸前夾攏，頂峰擠壓胸肌內側 1 秒後慢放。',
          progression: { name: '低位滑輪上胸夾胸', reason: '全程恆定張力且更精準刺激上胸纖維', cues: '滑輪調至最低點，由下往上斜向夾攏至鎖骨高度。' }
        },
        徒手: {
          name: '寬距慢速伏地挺身',
          equipmentLabel: '徒手',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'push_up',
          cues: '手掌距離略寬於標準伏地挺身，用 3 秒下放充分拉伸胸大肌外側。',
          progression: { name: '單手輔助滑行伏地挺身', reason: '增加單側水平內收幅度', cues: '一手掌下墊毛巾，下放時將該手向外滑開伸展胸肌。' }
        }
      }
    }),

    // ================= Day 2 拉日 =================
    exDef({
      id: 'ex-2-1',
      code: '2-1',
      dayId: 'day2',
      targetMuscle: '中背菱形肌與背闊肌',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '雙臂俯身啞鈴划船',
          equipmentLabel: '啞鈴',
          defaultWeight: 14,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'row',
          cues: '髖關節後推、背部打直約 45 度俯身，手肘貼近身體往髖部方向拉起夾背。',
          progression: { name: '頂峰停頓 2 秒俯身划船', reason: '消除慣性反彈，強化中背收縮控制', cues: '拉至最高點時夾緊肩胛停留 2 秒再慢放。' }
        },
        健身房: {
          name: '坐姿滑輪划船',
          equipmentLabel: '滑輪划船機',
          defaultWeight: 35,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'row',
          cues: '挺胸維持脊椎中立，肩胛先後收再以手肘向後拉至肚臍前，避免身體前後晃動。',
          progression: { name: 'T字槓胸托划船', reason: '胸墊支撐消除下背疲勞，專注大重量背肌', cues: '胸部貼緊靠墊，專心將肘關節拉過身體後方。' }
        },
        徒手: {
          name: '反向划船（桌下 / 單槓）',
          equipmentLabel: '徒手',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'row',
          cues: '身體仰臥於穩固單槓或桌緣下方，核心繃緊呈直線，將胸口拉向橫槓。',
          progression: { name: '腳墊高反向划船', reason: '接近水平懸吊角度，顯著提升背部負重', cues: '雙腳架於椅凳上，保持全身打直進行拉起。' }
        }
      }
    }),
    exDef({
      id: 'ex-2-2',
      code: '2-2',
      dayId: 'day2',
      targetMuscle: '背闊肌單側 / 垂直拉',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '單臂划船',
          equipmentLabel: '啞鈴',
          defaultWeight: 14,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'single_row',
          cues: '單手扶穩支撐，保持骨盆中立不旋轉，將啞鈴沿大腿側後方弧線拉向腰際。',
          progression: { name: '站姿無支撐單臂划船', reason: '強化深層核心與抗旋轉肌群協同', cues: '弓箭步站姿，僅靠單手扶大腿或完全懸空進行划船。' }
        },
        健身房: {
          name: '寬握滑輪下拉',
          equipmentLabel: '滑輪下拉機',
          defaultWeight: 35,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'lat_pulldown',
          cues: '手掌寬於肩握槓，先沉肩再將手肘垂直向下拉向鎖骨上緣，控制回放。',
          progression: { name: '正手引體向上（輔助/負重）', reason: '進階垂直拉王牌動作，全面發展背闊肌寬度', cues: '胸部朝向橫槓拉起至下巴過槓，底部完全伸展。' }
        },
        徒手: {
          name: '彈力帶高位下拉 / 門框引體',
          equipmentLabel: '彈力帶 / 單槓',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'lat_pulldown',
          cues: '高處固定彈力帶或使用門上單槓，專注下壓肩胛骨將手肘夾向肋骨兩側。',
          progression: { name: '離心 5 秒慢放引體向上', reason: '快速建立真正引體向上的背闊肌力量', cues: '借跳躍至頂端過槓後，花 5 秒對抗重力緩慢下放。' }
        }
      }
    }),
    exDef({
      id: 'ex-2-3',
      code: '2-3',
      dayId: 'day2',
      targetMuscle: '肱肌與前臂',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '錘式彎舉',
          equipmentLabel: '啞鈴',
          defaultWeight: 6,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'curl',
          cues: '掌心相對握持啞鈴，上臂夾緊身側不借力擺盪，穩定彎舉至頂端後慢放。',
          progression: { name: '斜靠凳錘式彎舉', reason: '椅背限制身體擺動，更孤立刺激肱肌', cues: '坐在 60 度斜凳上雙臂自然垂下進行彎舉。' }
        },
        健身房: {
          name: '滑輪繩索錘式彎舉',
          equipmentLabel: '滑輪繩索',
          defaultWeight: 15,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'curl',
          cues: '使用雙頭繩索保持掌心相對，利用滑輪恆定張力全程控制上舉與下放。',
          progression: { name: 'W 槓反握彎舉', reason: '同步強化肱橈肌與前臂厚度', cues: '雙手掌心朝下握 W 槓，保持手腕平直彎舉。' }
        },
        徒手: {
          name: '彈力帶錘式彎舉 / 毛巾對抗',
          equipmentLabel: '彈力帶 / 毛巾',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'curl',
          cues: '雙腳踩住彈力帶，掌心相對垂直上拉；或雙手抓毛巾兩端互拉做等長張力彎舉。',
          progression: { name: '反手窄距離心引體', reason: '以全身體重提供高強度二頭與肱肌負荷', cues: '反手與肩同寬握槓，上拉後慢速控制 4 秒下放。' }
        }
      }
    }),
    exDef({
      id: 'ex-2-4',
      code: '2-4',
      dayId: 'day2',
      targetMuscle: '腹直肌與深層核心',
      venue: '徒手',
      variants: {
        啞鈴: {
          name: '負重啞鈴捲腹',
          equipmentLabel: '啞鈴',
          defaultWeight: 5,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'abs',
          cues: '雙手抱啞鈴貼於胸前，吐氣時捲曲上背離地，下背保持貼地不硬扯脖子。',
          progression: { name: '啞鈴俄羅斯轉體', reason: '加入腹內外斜肌旋轉抗力', cues: '雙腳微抬離地，雙手捧啞鈴穩定左右轉動軀幹。' }
        },
        健身房: {
          name: '滑輪跪姿捲腹',
          equipmentLabel: '滑輪繩索',
          defaultWeight: 20,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'abs',
          cues: '雙手握繩索置於耳側，固定髖部不動，純靠腹肌收縮將肋骨向骨盆方向捲曲。',
          progression: { name: '懸吊直腿抬腿', reason: '高階下腹與核心穩定訓練', cues: '雙手懸吊單槓，控制雙腿伸直抬高至與地面平行以上。' }
        },
        徒手: {
          name: '腹部訓練（捲腹 / 死蟲式）',
          equipmentLabel: '徒手',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'abs',
          cues: '下背貼緊地面，吐氣時捲腹帶動上背離地或對側手腳延伸控制離心，避免頸部代償。',
          progression: { name: '空心體支撐（Hollow Hold）', reason: '全身核心整合張力大幅提升', cues: '下背緊貼地面，肩胛與雙腿離地伸直維持 30–45 秒。' }
        }
      }
    }),

    // ================= Day 3 下肢日 =================
    exDef({
      id: 'ex-3-1',
      code: '3-1',
      dayId: 'day3',
      targetMuscle: '股四頭肌與臀部',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '酒杯深蹲',
          equipmentLabel: '啞鈴',
          defaultWeight: 14,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'squat',
          cues: '雙手捧啞鈴上端貼近胸前，膝蓋朝腳尖方向外推下蹲至大腿平行地面。',
          progression: { name: '雙啞鈴前蹲舉', reason: '突破單顆啞鈴重量上限，雙手負重可持續加重', cues: '雙手各持一顆啞鈴靠於肩前，維持軀幹挺直深蹲。' }
        },
        健身房: {
          name: '腿推機 / 槓鈴深蹲',
          equipmentLabel: '腿推機 / 槓鈴',
          defaultWeight: 50,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'squat',
          cues: '雙腳與肩同寬踩穩踏板，控制下放至膝蓋約 90 度（腰臀不離墊）後推起。',
          progression: { name: '底部停頓 2 秒槓鈴深蹲', reason: '消除底部反彈，強化股四頭與核心剛性', cues: '蹲至大腿平行地面後停頓 2 秒再發力站起。' }
        },
        徒手: {
          name: '徒手深蹲（節奏控制）',
          equipmentLabel: '自身體重',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'squat',
          cues: '雙腳略寬於肩，下蹲 3 秒到底部後穩定站起，全程保持膝蓋與腳尖同向。',
          progression: { name: '單腿手槍深蹲（箱上輔助）', reason: '單側極限下肢力量與平衡進階', cues: '單腳踩地、另一腿前伸，控制下蹲至臀部輕觸椅面後站起。' }
        }
      }
    }),
    exDef({
      id: 'ex-3-2',
      code: '3-2',
      dayId: 'day3',
      targetMuscle: '臀大肌與腿後肌群',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '羅馬尼亞硬舉',
          equipmentLabel: '啞鈴',
          defaultWeight: 14,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'rdl',
          cues: '膝蓋微彎固定，臀部向後推摺疊髖部，啞鈴貼腿下放至腿後側緊繃後夾臀站起。',
          progression: { name: 'B-Stance 單側主導硬舉', reason: '將約 80% 負荷集中於單側臀腿後鏈', cues: '一腳腳尖點地置於後方輔助平衡，主要靠前腳臀腿發力。' }
        },
        健身房: {
          name: '腿後勾機 / 槓鈴 RDL',
          equipmentLabel: '腿後勾機 / 槓鈴',
          defaultWeight: 25,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'rdl',
          cues: '髖部貼緊椅墊（或握槓貼大腿下放），專注腿後肌群向心收縮與 2 秒離心控制。',
          progression: { name: '槓鈴羅馬尼亞硬舉', reason: '更高重量上限與全身後側鏈整合', cues: '正握槓鈴緊貼大腿下放至膝蓋下方，夾臀起身。' }
        },
        徒手: {
          name: '徒手單腳羅馬尼亞硬舉',
          equipmentLabel: '自身體重',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'rdl',
          cues: '單腳微彎站立，軀幹前傾同時後腳向後延伸呈 T 字形，感受支撐腿腿後拉伸後站起。',
          progression: { name: '滑行單腳臀橋 / 北歐腿後勾', reason: '徒手最強腿後離心刺激', cues: '仰臥腳跟踩毛巾，抬臀後緩慢將雙腿伸直控制離心。' }
        }
      }
    }),
    exDef({
      id: 'ex-3-3',
      code: '3-3',
      dayId: 'day3',
      targetMuscle: '單腿股四頭與臀中肌',
      venue: '徒手',
      variants: {
        啞鈴: {
          name: '負重保加利亞分腿蹲',
          equipmentLabel: '啞鈴',
          defaultWeight: 10,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'lunge',
          cues: '雙手自然垂握啞鈴，後腳背置於椅凳，重心落於前腳足中垂直下蹲推起。',
          progression: { name: '前腳墊高負重分腿蹲', reason: '增加屈髖與屈膝行程，深度刺激臀大肌', cues: '前腳踩於 5–10 公分踏板或槓片上進行完整幅度下蹲。' }
        },
        健身房: {
          name: '史密斯分腿蹲 / 腿伸展機',
          equipmentLabel: '史密斯機',
          defaultWeight: 25,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'lunge',
          cues: '史密斯架免除左右平衡干擾，專注單腿股四頭與臀部垂直上下發力。',
          progression: { name: '史密斯深度保加利亞蹲', reason: '穩定負重下達成最大關節活動度', cues: '後腳置於平凳上，利用史密斯槓穩定安全衝刺力竭。' }
        },
        徒手: {
          name: '保加利亞分腿蹲',
          equipmentLabel: '自身體重',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'lunge',
          cues: '後腳背置於椅凳，重心落於前腳足中，垂直下蹲至後膝接近地面後推起。',
          progression: { name: '跳躍分腿蹲 / 負重分腿蹲', reason: '提升下肢爆發力或切至啞鈴負重進階', cues: '下蹲到底後爆發推起讓前腳離地換氣，或切換啞鈴場地負重。' }
        }
      }
    }),
    exDef({
      id: 'ex-3-4',
      code: '3-4',
      dayId: 'day3',
      targetMuscle: '腓腸肌與比目魚肌',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '站姿提踵',
          equipmentLabel: '啞鈴',
          defaultWeight: 14,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'calf_raise',
          cues: '前腳掌踩穩踏階或地面，踮腳尖至最高點停留 1 秒，緩慢下放伸展小腿。',
          progression: { name: '單腳負重墊高提踵', reason: '單側小腿承受雙倍負荷，突破雙腳上限', cues: '一手扶牆維持平衡、一手持啞鈴，單腳踩階梯邊緣提踵。' }
        },
        健身房: {
          name: '坐姿 / 站姿提踵機',
          equipmentLabel: '提踵機',
          defaultWeight: 30,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'calf_raise',
          cues: '底部伸展停留 2 秒消除阿基里斯腱反彈，頂端擠壓小腿 1 秒。',
          progression: { name: '腿推機直膝提踵', reason: '大重量安全刺激腓腸肌', cues: '僅用前腳掌踩腿推機踏板下緣，保持膝微解鎖推進。' }
        },
        徒手: {
          name: '單腳墊高提踵',
          equipmentLabel: '徒手＋階梯',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'calf_raise',
          cues: '單手輕扶牆面或欄杆，單腳前掌踩於階梯邊緣，完整下放至腳跟低於踏階再踮高。',
          progression: { name: '離心 3 秒單腳提踵', reason: '延長小腿伸展張力時間', cues: '雙腳踮起、單腳花 3 秒慢速下放到底。' }
        }
      }
    }),

    // ================= Day 4 肩臂日 =================
    exDef({
      id: 'ex-4-1',
      code: '4-1',
      dayId: 'day4',
      targetMuscle: '三角肌前束與中束',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '坐姿肩推',
          equipmentLabel: '啞鈴',
          defaultWeight: 6,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'shoulder_press',
          cues: '手肘略微內收於肩胛平面，核心收緊避免腰椎過度反弓，垂直向上推舉。',
          progression: { name: '阿諾肩推（Arnold Press）', reason: '加入旋轉軌跡同時刺激前束與中束', cues: '起始掌心朝自己，推起過程旋轉至掌心朝前。' }
        },
        健身房: {
          name: '坐姿肩推機',
          equipmentLabel: '肩推機',
          defaultWeight: 20,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'shoulder_press',
          cues: '調整座椅使握把起始位於耳朵高度，肩胛貼穩椅背向上推舉，不聳肩。',
          progression: { name: '史密斯站姿／坐姿槓鈴推舉', reason: '支援更高重量線性遞增', cues: '核心收緊，槓鈴沿臉部前方垂直線推過頭頂。' }
        },
        徒手: {
          name: '折刀伏地挺身（Pike Push-Up）',
          equipmentLabel: '徒手',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 10,
          diagramType: 'pike_push_up',
          cues: '身體呈倒 V 字折刀狀，頭頂斜前方下放至接近雙手連線前方後推起。',
          progression: { name: '墊高腳折刀推 / 靠牆倒立撐', reason: '極高垂直推舉負荷，媲美大重量肩推', cues: '雙腳踩於椅凳上折刀下放，或進階靠牆離心倒立撐。' }
        }
      }
    }),
    exDef({
      id: 'ex-4-2',
      code: '4-2',
      dayId: 'day4',
      targetMuscle: '三角肌中束（肩寬）',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '側平舉',
          equipmentLabel: '啞鈴',
          defaultWeight: 5,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'lateral_raise',
          cues: '微傾身約 10 度，由手肘引導向兩側斜前方抬起至與肩同高，避免聳肩斜方肌代償。',
          progression: { name: '斜靠凳單臂側平舉', reason: '伸展位張力最大化，中束刺激倍增', cues: '側身靠於上斜凳或扶柱傾身，單手控制舉起。' }
        },
        健身房: {
          name: '滑輪單臂側平舉',
          equipmentLabel: '滑輪纜繩',
          defaultWeight: 7.5,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'lateral_raise',
          cues: '滑輪調至最低點，纜繩從身前或身後拉出，讓三角肌中束在底部也有張力。',
          progression: { name: '纜繩側平舉遞減組', reason: '快速突破中束耐力與充血瓶頸', cues: '力竭後立刻降一格插銷再連續做 8–10 下。' }
        },
        徒手: {
          name: '彈力帶側平舉 / 側撐外展',
          equipmentLabel: '彈力帶 / 徒手',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 15,
          diagramType: 'lateral_raise',
          cues: '單腳踩住彈力帶固定，沉肩由手肘引導向斜前方抬至肩高並停留 1 秒。',
          progression: { name: '1.5 下頂峰停留側平舉', reason: '增加高張力區間停留時間', cues: '舉至水平後微放一半再舉至水平算 1 下。' }
        }
      }
    }),
    exDef({
      id: 'ex-4-3',
      code: '4-3',
      dayId: 'day4',
      targetMuscle: '三角肌後束',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '俯身飛鳥',
          equipmentLabel: '啞鈴',
          defaultWeight: 5,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'rear_fly',
          cues: '俯身保持脊椎中立，手肘微彎向外側展平舉起，專注後三角肌收縮。',
          progression: { name: '俯臥上斜凳飛鳥', reason: '完全排除腰部擺盪借力，精準孤立後束', cues: '胸腹趴於 30 度上斜凳上進行反向飛鳥。' }
        },
        健身房: {
          name: '蝴蝶機反向飛鳥',
          equipmentLabel: '蝴蝶機 / 臉拉',
          defaultWeight: 15,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'rear_fly',
          cues: '胸口貼緊靠墊，雙手向後橫向展開而非過度夾緊中背，感受肩膀後側發熱。',
          progression: { name: '滑輪高拉臉拉（Face Pull）', reason: '同時強化後三角與肩袖外旋肌群', cues: '繩索調至眉眼高度，往額頭方向拉開並外旋雙手。' }
        },
        徒手: {
          name: '俯臥 YTW 伸展',
          equipmentLabel: '徒手',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'rear_fly',
          cues: '俯身或趴於瑜珈墊，拇指朝上將雙臂依序抬成 T 字與 W 字，停留 2 秒夾緊後肩。',
          progression: { name: '彈力帶面拉（Band Pull-Apart）', reason: '增加漸進水平外展阻力', cues: '雙手平舉拉開彈力帶至胸前，控制 2 秒回放。' }
        }
      }
    }),
    exDef({
      id: 'ex-4-4',
      code: '4-4',
      dayId: 'day4',
      targetMuscle: '肱二頭肌長頭與短頭',
      venue: '啞鈴',
      variants: {
        啞鈴: {
          name: '旋轉二頭彎舉',
          equipmentLabel: '啞鈴',
          defaultWeight: 5,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'curl',
          cues: '最低點掌心相對，上舉同時旋前臂至掌心朝上並擠壓二頭肌，慢速回放。',
          progression: { name: '45 度上斜椅二頭彎舉', reason: '肩膀後伸充分拉長二頭肌長頭', cues: '背靠 45 度斜椅雙臂後垂，固定手肘位置彎舉。' }
        },
        健身房: {
          name: '牧師椅彎舉機',
          equipmentLabel: '牧師椅 / 纜繩',
          defaultWeight: 15,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'curl',
          cues: '上臂後側貼穩斜墊鎖定肩膀，專注肘關節屈伸，底部不鎖死關節。',
          progression: { name: '面朝外滑輪 Bayesian Curl', reason: '在二頭肌最大伸展位提供最高張力', cues: '背對低位滑輪前跨一步，讓手臂位於軀幹後方彎舉。' }
        },
        徒手: {
          name: '彈力帶 / 毛巾對抗彎舉',
          equipmentLabel: '彈力帶 / 毛巾',
          defaultWeight: 0,
          defaultSets: 4,
          defaultReps: 12,
          diagramType: 'curl',
          cues: '踩穩彈力帶掌心朝上彎舉；或單腿勾住毛巾，用手臂對抗腿部下壓力做慢速彎舉。',
          progression: { name: '離心 4 秒單腿阻力毛巾彎舉', reason: '自行調整腿部下壓力達到力竭', cues: '上舉與下放全程用腿部給予最大可控張力。' }
        }
      }
    })
  ];

  const Constants = {
    STORAGE_KEY,
    BACKUP_VERSION,
    VENUES,
    METRIC_UNITS,
    RPE_OPTIONS,
    CYCLE_SLOTS,
    WORKOUT_DAYS,
    DUMBBELL_INVENTORY,
    DEFAULT_SETTINGS,
    INITIAL_EXERCISES
  };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.Constants = Constants;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Constants;
  }
})(typeof window !== 'undefined' ? window : globalThis);
