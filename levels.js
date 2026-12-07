/* ============================================================================
   EGG HEIST: FIVE CHAMBERS — Five Handcrafted Escalating Lairs, Roles & Relics
   ============================================================================ */
window.EggLevels = (() => {
  const WORLD = { w: 1440, h: 820 };

  const PALETTE = ['#F56A79', '#5AD69D', '#F9D95C', '#6BA8F5', '#F79454', '#C58BF2'];

  const BOT_ROLES = {
    round: {
      id: 'round',
      name: '圆形·轻步侠',
      short: '轻步',
      lift: 1,
      desc: '脚步轻盈：全队移速微增，脚步噪音降低',
      icon: '●'
    },
    square: {
      id: 'square',
      name: '方形·大力士',
      short: '大力',
      lift: 2,
      desc: '双倍臂力：1 只顶 2 只搬运力 (+2 搬运)',
      icon: '■'
    },
    droplet: {
      id: 'droplet',
      name: '水滴·摇篮手',
      short: '摇篮',
      lift: 1,
      desc: '安抚专家：加快 Q 摇篮铃充能并增强降噪',
      icon: '💧'
    },
    hexagon: {
      id: 'hexagon',
      name: '六边·盾壳仔',
      short: '护盾',
      lift: 1,
      desc: '火焰护盾：每次出洞抵挡 1 次龙炎/扑击',
      icon: '⬡'
    }
  };

  const BOT_NAMES = [
    '珊瑚球', '薄荷方', '柠黄豆', '晴蓝滴', '橘子糖', '葡萄团',
    '莓果丸', '青柠饼', '蜜桃布', '海盐泡', '焦糖栗', '香芋叮',
    '草莓米', '抹茶块', '菠萝酥', '蓝莓露', '柑橘卷', '可可豆',
    '芝士粒', '樱花冻', '苏打星', '蜂蜜糕', '芋泥球', '奶盖方'
  ];

  const RELICS = {
    plush_slippers: {
      id: 'plush_slippers',
      name: '绒毛拖鞋',
      icon: '👟',
      desc: 'Shift 潜行速度 +35%，偷偷溜走也能健步如飞'
    },
    silent_pads: {
      id: 'silent_pads',
      name: '静音软垫',
      icon: '🪶',
      desc: '踩过碎晶与金币堆的噪音降低 55%'
    },
    shadow_cloak: {
      id: 'shadow_cloak',
      name: '暗影披风',
      icon: '🧥',
      desc: '岩石阴影隐蔽范围 +45%，躲藏时噪音骤降'
    },
    magnet_cradle: {
      id: 'magnet_cradle',
      name: '磁力抱蛋',
      icon: '🧲',
      desc: '搬运重蛋的减速惩罚减半，抱蛋更稳更快'
    },
    royal_flask: {
      id: 'royal_flask',
      name: '王者耐力瓶',
      icon: '⚡',
      desc: '冲刺耐力恢复速度翻倍，最终逃亡神器'
    }
  };

  const CAMP_CHOICES = {
    after_ch2: {
      title: '篝火休整 · 第二夜之后',
      subtitle: '小队围坐在安全屋的炉火旁，只能带走一件新装备进入深层洞窟：',
      options: [
        {
          id: 'feather_chime',
          tag: '控噪潜行流',
          icon: '🔔',
          name: '轻羽摇篮铃',
          desc: 'Q 摇篮铃冷却缩短 40%，每次安抚降噪提升至 -42%，并让苏醒巨龙减速 2 秒。',
          tradeoff: '取舍：不增加搬运力，适合稳步潜行控噪。'
        },
        {
          id: 'gear_cart',
          tag: '爆发速运流',
          icon: '🛒',
          name: '齿轮小推车',
          desc: '全队永久获得 +2 搬运力，冲刺耐力上限提升 45%，搬大蛋更轻松！',
          tradeoff: '取舍：冲刺时的噪音会略微增加 15%。'
        }
      ]
    },
    after_ch4: {
      title: '决战前夜 · 古龙王座门前',
      subtitle: '前方就是古龙王的皇冠宝库！最后一次整备，你想怎么应对终极逃亡？',
      options: [
        {
          id: 'aegis_core',
          tag: '稳健护航流',
          icon: '🛡️',
          name: '圣光护盾核心',
          desc: '每次离开安全屋额外 +1 层火焰护盾，且经过晕倒同伴时瞬间救起！',
          tradeoff: '取舍：容错极高，不怕意外吃火球。'
        },
        {
          id: 'wind_emblem',
          tag: '极限逃亡流',
          icon: '💨',
          name: '风行加速徽章',
          desc: '全队基础移速 +18%，Q 摇篮铃可令追击中的古龙王强力减速 3.8 秒！',
          tradeoff: '取舍：速度拉满，但护盾数量不变。'
        }
      ]
    }
  };

  function makeEggDef(cfg) {
    const presets = {
      small: {
        rx: 20, ry: 27, radius: 24,
        fillCol: '#EAEFF4', bandCol: '#F2C15A', gemCol: '#7CE8D8',
        glow: 'rgba(124, 232, 216, 0.30)',
        rewardShapes: ['round'], label: '轻步蛋'
      },
      heavy: {
        rx: 25, ry: 33, radius: 29,
        fillCol: '#F6CC67', bandCol: '#E59143', gemCol: '#7CE8D8',
        glow: 'rgba(249, 217, 92, 0.36)',
        rewardShapes: ['square'], label: '大力蛋'
      },
      lullaby: {
        rx: 22, ry: 29, radius: 26,
        fillCol: '#B6ECFA', bandCol: '#6BA8F5', gemCol: '#F9D95C',
        glow: 'rgba(107, 168, 245, 0.34)',
        rewardShapes: ['droplet'], label: '摇篮蛋'
      },
      shield: {
        rx: 24, ry: 31, radius: 28,
        fillCol: '#B3F0D2', bandCol: '#48A87A', gemCol: '#B7F4F6',
        glow: 'rgba(90, 214, 157, 0.34)',
        rewardShapes: ['hexagon'], label: '护盾蛋'
      },
      twin: {
        rx: 27, ry: 35, radius: 31,
        fillCol: '#FCE3B2', bandCol: '#5AD69D', gemCol: '#F56A79',
        glow: 'rgba(245, 106, 121, 0.36)',
        rewardShapes: ['round', 'square'], label: '双生蛋'
      },
      relic: {
        rx: 23, ry: 30, radius: 27,
        fillCol: '#F47E8B', bandCol: '#F9D95C', gemCol: '#FFE47A',
        glow: 'rgba(255, 216, 89, 0.44)',
        rewardShapes: [], label: '秘宝蛋', optional: true
      },
      boss: {
        rx: 34, ry: 44, radius: 38,
        fillCol: '#6C4A7E', bandCol: '#F5CE6C', gemCol: '#7CE8F8',
        glow: 'rgba(130, 235, 248, 0.42)',
        rewardShapes: ['round'], label: '关底龙蛋', isBoss: true
      },
      crown: {
        rx: 37, ry: 48, radius: 42,
        fillCol: '#5D3C7C', bandCol: '#FFD859', gemCol: '#85F5FF',
        glow: 'rgba(255, 216, 89, 0.54)',
        rewardShapes: [], label: '皇冠始祖蛋', isBoss: true, isCrown: true
      }
    };
    const p = presets[cfg.kind] || presets.small;
    return {
      ...p,
      ...cfg,
      rewardShapes: cfg.rewardShapes || p.rewardShapes
    };
  }

  const HOME_OUTER_STD = [[126, 296], [262, 242], [402, 282], [420, 415], [374, 566], [176, 564], [112, 444]];
  const HOME_CENTER_STD = { x: 262, y: 414, r: 120 };
  const HOME_DOOR_STD = { x: 424, y: 415 };

  // =========================================================================
  // FIVE HANDCRAFTED CHAPTERS (Escalating mechanics, zero filler!)
  // =========================================================================
  const CHAPTERS = [
    // -----------------------------------------------------------------------
    // CHAPTER 1: THE OUTER HOLLOW (~1.5 min)
    // Teaches stealth, cover boulders, lifting strength & first dragon chase
    // -----------------------------------------------------------------------
    {
      index: 0,
      id: 'ch1',
      title: '第1夜 · 浅眠洞口',
      subtitle: '偷出紫晶龙蛋，别吵醒沉睡的紫绒巨龙！',
      hintLine: '把蛋搬回安全屋孵化同伴；凑够搬运力偷走【紫晶龙蛋】！',
      mechanicBadge: '岩石阴影可藏身降噪',
      seed: 1001,
      world: WORLD,
      baselineSquad: ['round', 'square', 'round', 'droplet'], // Lift 5
      palette: {
        outerBg: '#32293D', floor: '#433C54', slab: '#4C4560', rock: '#6B627D',
        washA: 'rgba(72, 58, 94, 0.18)', washB: 'rgba(24, 18, 34, 0.18)'
      },
      cavernFloor: [
        [118, 282], [266, 224], [430, 260], [542, 304],
        [680, 210], [860, 114], [1185, 104], [1345, 224],
        [1352, 524], [1215, 686], [925, 708], [662, 654],
        [508, 566], [374, 606], [166, 594], [96, 454]
      ],
      homeOuter: HOME_OUTER_STD,
      homeCenter: HOME_CENTER_STD,
      homeDoor: HOME_DOOR_STD,
      slabs: [
        [[462, 358], [566, 344], [580, 418], [476, 434]],
        [[654, 256], [758, 244], [770, 312], [666, 326]],
        [[782, 564], [908, 550], [920, 622], [794, 634]]
      ],
      moss: [
        { x: 585, y: 448, rx: 68, ry: 44, rot: 0.1 }
      ],
      crystals: [],
      coinPiles: [],
      vents: [],
      boulders: [
        { x: 645, y: 312, r: 34, coverR: 78, rot: 0.2, seed: 501 },
        { x: 762, y: 540, r: 36, coverR: 82, rot: -0.3, seed: 509 }
      ],
      decorRocks: [
        { x: 478, y: 516, r: 18 }, { x: 1218, y: 616, r: 24 }, { x: 740, y: 170, r: 20 }
      ],
      whelps: [],
      dragons: [
        {
          id: 'd1', name: '紫绒眠龙', x: 1062, y: 318, scale: 0.58, seed: 801,
          hasBreathCycle: false, chaseSpeed: 146, awakeDuration: 7.5,
          moundRx: 175, moundRy: 108,
          colors: {
            body: '#7E4D73', tail: '#8A557E', wing: '#9C6590', head: '#955F89',
            belly: '#E8BE82', hornA: '#E8BA5F', hornB: '#F7D272', spine: '#F2C166'
          }
        }
      ],
      eggs: [
        makeEggDef({ id: 'c1_small', kind: 'small', name: '银光轻蛋', x: 678, y: 472, weight: 3, seed: 21 }),
        makeEggDef({ id: 'c1_heavy', kind: 'heavy', name: '琥珀大力蛋', x: 836, y: 212, weight: 5, seed: 42 }),
        makeEggDef({
          id: 'c1_relic', kind: 'relic', name: '秘宝·绒毛拖鞋', relicId: 'plush_slippers',
          x: 1246, y: 238, weight: 4, seed: 55
        }),
        makeEggDef({
          id: 'c1_boss', kind: 'boss', name: '紫晶龙蛋', x: 1138, y: 552, weight: 8, seed: 63,
          rewardShapes: ['round']
        })
      ],
      introKeys: [
        [0.00, 278, 415, 1.72],
        [0.85, 278, 415, 1.68],
        [2.05, 815, 455, 1.48],
        [2.55, 815, 455, 1.46],
        [3.65, 1068, 342, 1.44],
        [4.25, 1068, 342, 1.42],
        [5.20, 720, 410, 1.00]
      ]
    },

    // -----------------------------------------------------------------------
    // CHAPTER 2: THE CRUNCHY CRYSTAL GALLERY (~2.0 min)
    // Introduces Crunchy Crystals, Silent Moss & 1 Patrolling Whelp Sentry
    // -----------------------------------------------------------------------
    {
      index: 1,
      id: 'ch2',
      title: '第2夜 · 碎晶回廊',
      subtitle: '踩碎晶需按住 Shift 潜行！小心巡逻幼龙的目光！',
      hintLine: '苔藓地毯完全静音，碎晶地踩踏极响；躲开幼龙视线偷走【翡翠龙蛋】！',
      mechanicBadge: '新增：碎晶地 + 苔藓 + 幼龙哨兵',
      seed: 2002,
      world: WORLD,
      baselineSquad: ['round', 'square', 'round', 'droplet', 'round', 'square'], // Lift 8
      campAfter: 'after_ch2',
      palette: {
        outerBg: '#252840', floor: '#373C5B', slab: '#42486C', rock: '#5B6285',
        washA: 'rgba(72, 118, 152, 0.16)', washB: 'rgba(22, 18, 42, 0.22)'
      },
      cavernFloor: [
        [118, 282], [268, 224], [432, 258], [540, 212],
        [720, 118], [1060, 100], [1338, 188],
        [1362, 540], [1232, 706], [855, 722], [580, 668],
        [478, 578], [368, 604], [166, 594], [96, 454]
      ],
      homeOuter: HOME_OUTER_STD,
      homeCenter: HOME_CENTER_STD,
      homeDoor: HOME_DOOR_STD,
      slabs: [
        [[488, 378], [588, 366], [598, 434], [496, 444]],
        [[824, 388], [932, 376], [944, 446], [832, 458]]
      ],
      moss: [
        { x: 642, y: 215, rx: 94, ry: 48, rot: -0.18 },
        { x: 598, y: 542, rx: 86, ry: 46, rot: 0.22 },
        { x: 966, y: 634, rx: 92, ry: 42, rot: -0.08 }
      ],
      crystals: [
        { x: 754, y: 382, rx: 92, ry: 58, rot: 0.15 },
        { x: 946, y: 205, rx: 88, ry: 50, rot: -0.22 },
        { x: 1126, y: 576, rx: 82, ry: 48, rot: 0.12 }
      ],
      coinPiles: [],
      vents: [],
      boulders: [
        { x: 586, y: 356, r: 34, coverR: 78, rot: 0.1, seed: 521 },
        { x: 842, y: 526, r: 35, coverR: 80, rot: -0.2, seed: 529 },
        { x: 920, y: 306, r: 32, coverR: 74, rot: 0.4, seed: 537 }
      ],
      decorRocks: [
        { x: 522, y: 626, r: 20 }, { x: 1272, y: 636, r: 22 }
      ],
      whelps: [
        {
          id: 'w2_1', seed: 701, speed: 78, visionRange: 168, visionHalfAngle: 0.44,
          waypoints: [[676, 468], [860, 445], [840, 268], [676, 302]]
        }
      ],
      dragons: [
        {
          id: 'd2', name: '晶翼蓝龙', x: 1125, y: 335, scale: 0.58, seed: 821,
          hasBreathCycle: false, chaseSpeed: 155, awakeDuration: 8.0,
          moundRx: 170, moundRy: 106,
          colors: {
            body: '#4F6596', tail: '#5A72A6', wing: '#6C87BD', head: '#627BB0',
            belly: '#DCE8B8', hornA: '#94E5DE', hornB: '#C4FAF5', spine: '#8CE8DE'
          }
        }
      ],
      eggs: [
        makeEggDef({ id: 'c2_lul', kind: 'lullaby', name: '碧波摇篮蛋', x: 742, y: 186, weight: 5, seed: 121 }),
        makeEggDef({ id: 'c2_shd', kind: 'shield', name: '翠甲护盾蛋', x: 758, y: 626, weight: 7, seed: 132 }),
        makeEggDef({ id: 'c2_hvy', kind: 'heavy', name: '琥珀大力蛋', x: 938, y: 452, weight: 8, seed: 143 }),
        makeEggDef({
          id: 'c2_rel', kind: 'relic', name: '秘宝·静音软垫', relicId: 'silent_pads',
          x: 1168, y: 176, weight: 6, seed: 154
        }),
        makeEggDef({
          id: 'c2_boss', kind: 'boss', name: '翡翠龙蛋', x: 1236, y: 540, weight: 11, seed: 165,
          fillCol: '#438976', bandCol: '#F5CE6C', gemCol: '#B7F4F6', rewardShapes: ['droplet']
        })
      ],
      introKeys: [
        [0.00, 278, 415, 1.62],
        [0.65, 278, 415, 1.58],
        [1.80, 760, 390, 1.44],
        [2.95, 1128, 355, 1.40],
        [3.95, 720, 410, 1.00]
      ]
    },

    // -----------------------------------------------------------------------
    // CHAPTER 3: EMBER SNORE CHAMBER (~2.0 min)
    // Introduces Dragon Breath Rhythm (Exhale Mask vs Silent Listen) + Ember Vents
    // -----------------------------------------------------------------------
    {
      index: 2,
      id: 'ch3',
      title: '第3夜 · 火山鼾息',
      subtitle: '趁红炎巨龙呼气打鼾时疾跑，吸气静听时立刻屏息！',
      hintLine: '绿色鼾风掩盖脚步声，黄色静听期声音翻倍；躲开地热喷口偷走【熔岩龙蛋】！',
      mechanicBadge: '新增：巨龙呼吸潮汐 + 地热喷口',
      seed: 3003,
      world: WORLD,
      baselineSquad: ['round', 'square', 'round', 'droplet', 'round', 'square', 'droplet', 'hexagon', 'square'], // Lift 12
      palette: {
        outerBg: '#36232D', floor: '#4E3642', slab: '#5B404E', rock: '#765868',
        washA: 'rgba(182, 84, 62, 0.16)', washB: 'rgba(32, 16, 26, 0.24)'
      },
      cavernFloor: [
        [118, 282], [268, 224], [432, 258], [552, 198],
        [780, 108], [1148, 104], [1348, 206],
        [1362, 560], [1218, 708], [824, 718], [556, 654],
        [462, 574], [368, 604], [166, 594], [96, 454]
      ],
      homeOuter: HOME_OUTER_STD,
      homeCenter: HOME_CENTER_STD,
      homeDoor: HOME_DOOR_STD,
      slabs: [
        [[498, 376], [608, 364], [616, 444], [506, 456]],
        [[816, 368], [932, 356], [942, 438], [828, 448]]
      ],
      moss: [
        { x: 562, y: 298, rx: 72, ry: 42, rot: -0.15 },
        { x: 752, y: 632, rx: 94, ry: 44, rot: 0.08 }
      ],
      crystals: [
        { x: 860, y: 215, rx: 86, ry: 46, rot: 0.1 }
      ],
      coinPiles: [],
      vents: [
        { id: 'v3_1', x: 676, y: 392, r: 54, period: 5.8, offset: 0.0, seed: 901 },
        { id: 'v3_2', x: 912, y: 522, r: 54, period: 5.8, offset: 2.8, seed: 909 },
        { id: 'v3_3', x: 936, y: 298, r: 50, period: 6.2, offset: 1.4, seed: 917 }
      ],
      boulders: [
        { x: 618, y: 520, r: 36, coverR: 82, rot: 0.25, seed: 541 },
        { x: 786, y: 310, r: 34, coverR: 78, rot: -0.15, seed: 547 },
        { x: 1014, y: 618, r: 33, coverR: 76, rot: 0.1, seed: 553 }
      ],
      decorRocks: [
        { x: 514, y: 604, r: 18 }, { x: 1278, y: 646, r: 22 }
      ],
      whelps: [
        {
          id: 'w3_1', seed: 711, speed: 82, visionRange: 162, visionHalfAngle: 0.42,
          waypoints: [[640, 212], [824, 174], [830, 266], [648, 276]]
        },
        {
          id: 'w3_2', seed: 719, speed: 80, visionRange: 162, visionHalfAngle: 0.42,
          waypoints: [[704, 574], [892, 622], [872, 488], [728, 496]]
        }
      ],
      dragons: [
        {
          id: 'd3', name: '红炎懒龙', x: 1138, y: 368, scale: 0.60, seed: 841,
          hasBreathCycle: true, exhaleDur: 4.0, listenDur: 3.2, snoreDir: Math.PI,
          chaseSpeed: 160, awakeDuration: 8.2,
          moundRx: 178, moundRy: 112,
          colors: {
            body: '#A14648', tail: '#B35052', wing: '#C4625A', head: '#B85452',
            belly: '#F6CA7E', hornA: '#F2B24C', hornB: '#FFE07D', spine: '#FFCB5C'
          }
        }
      ],
      eggs: [
        makeEggDef({
          id: 'c3_twin', kind: 'twin', name: '双生彩蛋', x: 764, y: 168, weight: 8, seed: 221,
          rewardShapes: ['round', 'square']
        }),
        makeEggDef({ id: 'c3_shd', kind: 'shield', name: '翠甲护盾蛋', x: 754, y: 646, weight: 7, seed: 232 }),
        makeEggDef({
          id: 'c3_rel', kind: 'relic', name: '秘宝·暗影披风', relicId: 'shadow_cloak',
          x: 1030, y: 212, weight: 9, seed: 243
        }),
        makeEggDef({
          id: 'c3_boss', kind: 'boss', name: '熔岩龙蛋', x: 1206, y: 586, weight: 14, seed: 254,
          fillCol: '#C94D46', bandCol: '#FFD859', gemCol: '#FFEFA8', rewardShapes: ['hexagon']
        })
      ],
      introKeys: [
        [0.00, 278, 415, 1.56],
        [1.55, 760, 410, 1.38],
        [2.85, 1138, 378, 1.40],
        [3.85, 720, 410, 1.00]
      ]
    },

    // -----------------------------------------------------------------------
    // CHAPTER 4: TWIN DRAGONS' VAULT (~2.5 min)
    // TWO Dragons with Async Breath Cycles + Clinking Coin Piles!
    // -----------------------------------------------------------------------
    {
      index: 3,
      id: 'ch4',
      title: '第4夜 · 双龙眠殿',
      subtitle: '北星纹龙与南金甲龙交替呼吸，莫踩响散落的金币堆！',
      hintLine: '穿过双龙夹缝偷走【双星龙蛋】；踩金币堆务必按住 Shift 潜行！',
      mechanicBadge: '新增：双龙交替呼吸 + 滚落金币堆',
      seed: 4004,
      world: WORLD,
      baselineSquad: ['round', 'square', 'round', 'droplet', 'round', 'square', 'droplet', 'hexagon', 'square', 'round', 'square', 'hexagon'], // Lift 16
      campAfter: 'after_ch4',
      palette: {
        outerBg: '#202238', floor: '#313452', slab: '#3B3F61', rock: '#5A5E82',
        washA: 'rgba(120, 92, 168, 0.16)', washB: 'rgba(18, 16, 36, 0.26)'
      },
      cavernFloor: [
        [118, 282], [268, 224], [432, 258], [568, 168],
        [820, 96], [1220, 98], [1365, 228],
        [1365, 608], [1210, 728], [805, 728], [552, 650],
        [454, 574], [368, 604], [166, 594], [96, 454]
      ],
      homeOuter: HOME_OUTER_STD,
      homeCenter: HOME_CENTER_STD,
      homeDoor: HOME_DOOR_STD,
      slabs: [
        [[556, 372], [728, 366], [734, 454], [560, 460]],
        [[876, 376], [1072, 370], [1078, 454], [882, 460]]
      ],
      moss: [
        { x: 586, y: 584, rx: 86, ry: 44, rot: 0.16 },
        { x: 846, y: 416, rx: 86, ry: 46, rot: 0 }
      ],
      crystals: [
        { x: 758, y: 256, rx: 78, ry: 44, rot: -0.15 },
        { x: 758, y: 572, rx: 78, ry: 44, rot: 0.15 }
      ],
      coinPiles: [
        { id: 'cp4_1', x: 642, y: 242, r: 44, seed: 611 },
        { id: 'cp4_2', x: 992, y: 374, r: 46, seed: 619 },
        { id: 'cp4_3', x: 1018, y: 472, r: 46, seed: 627 }
      ],
      vents: [],
      boulders: [
        { x: 566, y: 374, r: 34, coverR: 78, rot: 0.2, seed: 561 },
        { x: 742, y: 416, r: 35, coverR: 80, rot: -0.25, seed: 567 },
        { x: 1126, y: 416, r: 34, coverR: 78, rot: 0.1, seed: 573 }
      ],
      decorRocks: [
        { x: 492, y: 292, r: 16 }, { x: 498, y: 534, r: 18 }
      ],
      whelps: [
        {
          id: 'w4_1', seed: 731, speed: 84, visionRange: 164, visionHalfAngle: 0.42,
          waypoints: [[624, 422], [932, 422], [932, 344], [624, 344]]
        }
      ],
      dragons: [
        {
          id: 'd4_n', name: '北·星纹龙', x: 1054, y: 204, scale: 0.48, seed: 861,
          hasBreathCycle: true, exhaleDur: 4.0, listenDur: 3.4, phaseOff: 0, snoreDir: Math.PI * 0.85,
          chaseSpeed: 152, awakeDuration: 7.5, moundRx: 146, moundRy: 84,
          colors: {
            body: '#5D4C8A', tail: '#6B589E', wing: '#826DB8', head: '#745FA8',
            belly: '#E3D5A8', hornA: '#94E5DE', hornB: '#C7FAF5', spine: '#F5D678'
          }
        },
        {
          id: 'd4_s', name: '南·金甲龙', x: 1054, y: 616, scale: 0.48, seed: 881,
          hasBreathCycle: true, exhaleDur: 4.0, listenDur: 3.4, phaseOff: 3.7, snoreDir: -Math.PI * 0.85,
          chaseSpeed: 152, awakeDuration: 7.5, moundRx: 146, moundRy: 84,
          colors: {
            body: '#A6783C', tail: '#B88644', wing: '#C9964F', head: '#BD8A46',
            belly: '#F7E2B0', hornA: '#F5C453', hornB: '#FFE894', spine: '#FFF0B2'
          }
        }
      ],
      eggs: [
        makeEggDef({ id: 'c4_hvy', kind: 'heavy', name: '琥珀大力蛋', x: 644, y: 170, weight: 10, seed: 321 }),
        makeEggDef({ id: 'c4_lul', kind: 'lullaby', name: '碧波摇篮蛋', x: 612, y: 612, weight: 9, seed: 332 }),
        makeEggDef({
          id: 'c4_twin', kind: 'twin', name: '双生彩蛋', x: 874, y: 416, weight: 12, seed: 343,
          rewardShapes: ['round', 'hexagon']
        }),
        makeEggDef({
          id: 'c4_rel', kind: 'relic', name: '秘宝·磁力抱蛋', relicId: 'magnet_cradle',
          x: 1262, y: 616, weight: 11, seed: 354
        }),
        makeEggDef({
          id: 'c4_boss', kind: 'boss', name: '双星龙蛋', x: 1284, y: 412, weight: 18, seed: 365,
          fillCol: '#4B5799', bandCol: '#FFD859', gemCol: '#F56A79', rewardShapes: ['square']
        })
      ],
      introKeys: [
        [0.00, 278, 415, 1.50],
        [1.45, 1054, 215, 1.38],
        [2.65, 1054, 608, 1.38],
        [3.85, 720, 410, 1.00]
      ]
    },

    // -----------------------------------------------------------------------
    // CHAPTER 5: THE CROWN VAULT — GRAND FINALE! (~2.5 min)
    // Steal the Crown Egg → Elder Dragon wakes in fury → Final Escape to Home!
    // -----------------------------------------------------------------------
    {
      index: 4,
      id: 'ch5',
      title: '第5夜 · 古龙王座',
      subtitle: '终极一票！抬起【皇冠始祖蛋】的瞬间，全洞警报拉响，拼命冲回安全屋！',
      hintLine: '先凑够 21 搬运力，再抬起【皇冠始祖蛋】——触发终极逃亡冲回安全屋！',
      mechanicBadge: '终章：古龙王觉醒 · 惊魂大逃亡',
      isFinale: true,
      seed: 5005,
      world: WORLD,
      baselineSquad: [
        'round', 'square', 'round', 'droplet', 'round', 'square',
        'droplet', 'hexagon', 'square', 'round', 'square', 'hexagon',
        'square', 'droplet', 'round'
      ], // Lift 20
      palette: {
        outerBg: '#1D172B', floor: '#2E2542', slab: '#3A3052', rock: '#5A4F75',
        washA: 'rgba(176, 126, 62, 0.14)', washB: 'rgba(16, 12, 28, 0.28)'
      },
      cavernFloor: [
        [118, 282], [268, 224], [432, 258], [556, 178],
        [818, 96], [1232, 98], [1372, 232],
        [1372, 598], [1222, 728], [802, 726], [554, 646],
        [454, 574], [368, 604], [166, 594], [96, 454]
      ],
      homeOuter: HOME_OUTER_STD,
      homeCenter: HOME_CENTER_STD,
      homeDoor: HOME_DOOR_STD,
      slabs: [
        [[490, 376], [628, 368], [634, 454], [496, 462]],
        [[724, 372], [872, 366], [878, 454], [730, 460]]
      ],
      moss: [
        { x: 562, y: 416, rx: 76, ry: 44, rot: 0 },
        { x: 756, y: 632, rx: 88, ry: 42, rot: -0.06 },
        { x: 766, y: 196, rx: 84, ry: 40, rot: 0.08 }
      ],
      crystals: [
        { x: 678, y: 274, rx: 76, ry: 42, rot: 0.14 },
        { x: 684, y: 544, rx: 76, ry: 42, rot: -0.14 }
      ],
      coinPiles: [
        { id: 'cp5_1', x: 892, y: 276, r: 42, seed: 641 },
        { id: 'cp5_2', x: 892, y: 546, r: 42, seed: 649 }
      ],
      vents: [
        { id: 'v5_1', x: 778, y: 414, r: 52, period: 5.4, offset: 0.5, seed: 941 }
      ],
      boulders: [
        { x: 616, y: 318, r: 34, coverR: 78, rot: 0.1, seed: 581 },
        { x: 626, y: 516, r: 34, coverR: 78, rot: -0.2, seed: 587 },
        { x: 874, y: 414, r: 36, coverR: 82, rot: 0.25, seed: 593 }
      ],
      decorRocks: [
        { x: 492, y: 602, r: 18 }, { x: 1300, y: 656, r: 22 }
      ],
      whelps: [
        {
          id: 'w5_1', seed: 751, speed: 84, visionRange: 162, visionHalfAngle: 0.42,
          waypoints: [[676, 174], [872, 174], [860, 260], [676, 250]]
        },
        {
          id: 'w5_2', seed: 759, speed: 84, visionRange: 162, visionHalfAngle: 0.42,
          waypoints: [[676, 636], [872, 636], [860, 548], [676, 558]]
        }
      ],
      dragons: [
        {
          id: 'd5_elder', name: '皇冠古龙王', x: 1142, y: 392, scale: 0.64, seed: 891,
          isElder: true, hasBreathCycle: true, exhaleDur: 4.0, listenDur: 3.3, snoreDir: Math.PI,
          chaseSpeed: 156, finaleChaseSpeed: 142, awakeDuration: 9.0,
          moundRx: 192, moundRy: 124,
          colors: {
            body: '#5E386E', tail: '#6F4280', wing: '#87549B', head: '#7A4A8C',
            belly: '#F6D485', hornA: '#F5C44E', hornB: '#FFE78A', spine: '#FFE278'
          }
        }
      ],
      eggs: [
        makeEggDef({
          id: 'c5_twin', kind: 'twin', name: '双生彩蛋', x: 766, y: 170, weight: 12, seed: 421,
          rewardShapes: ['square', 'droplet']
        }),
        makeEggDef({ id: 'c5_shd', kind: 'shield', name: '翠甲护盾蛋', x: 758, y: 644, weight: 11, seed: 432 }),
        makeEggDef({
          id: 'c5_rel', kind: 'relic', name: '秘宝·王者耐力瓶', relicId: 'royal_flask',
          x: 1136, y: 158, weight: 14, seed: 443
        }),
        makeEggDef({
          id: 'c5_crown', kind: 'crown', name: '皇冠始祖龙蛋', x: 1228, y: 582, weight: 21, seed: 465
        })
      ],
      introKeys: [
        [0.00, 278, 415, 1.56],
        [1.55, 845, 414, 1.38],
        [2.95, 1175, 430, 1.44],
        [3.65, 1175, 430, 1.42],
        [4.55, 720, 410, 1.00]
      ]
    }
  ];

  return { WORLD, PALETTE, BOT_ROLES, BOT_NAMES, RELICS, CAMP_CHOICES, CHAPTERS };
})();
