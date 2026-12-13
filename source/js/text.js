'use strict';
// =============================================================
// 救蛋小分队 · 所有界面文字
// 原版存档里的名字固定用中文标识。实际显示的语言在加载两个词表后选定。
// 写法：T('msg.gateNeed', { need: 9, power: 6 }) —— {need} 会被换成 9
// =============================================================
let LANG = 'zh';

const TEXT = {
  zh: {
    game: {
      name: '救蛋小分队', en: 'Egg Rescue Squad', title: '救蛋小分队 · Egg Rescue Squad',
      kicker: 'EGG RESCUE SQUAD · v6',
      sub: '龙把我们的蛋偷走了！趁它睡着，把蛋一颗颗救回家。<br>每救回一颗蛋，小队就多一个新伙伴。',
      meta: '5 个龙穴 · 用鼠标玩',
      loadError: '场景载入失败，请用桌面浏览器打开完整游戏文件。',
    },
    rarity: { normal: '普通', rare: '稀有', legendary: '传奇' },
    parts: {
      arm:    { name: '助力臂', short: '力气 +1', desc: '这个机器人力气 +1' },
      pad:    { name: '消音垫', short: '脚步 -8%', desc: '全队脚步声 -8%（最多减到一半）' },
      shield: { name: '护盾',   short: '护盾 +1', desc: '每关给全队 1 层护盾，挡一次龙火或龙爪；回窝补满' },
      bell:   { name: '安眠铃', short: '自动安眠', desc: '附近的龙警觉时自动响。睡龙警觉 −25，醒龙减速 4 秒。多只铃分摊 20 秒冷却。' },
    },
    partChar: { arm: '臂', pad: '垫', shield: '盾', bell: '铃' },
    pers: {
      timid:   { name: '胆小',   desc: '总挤在中间' },
      curious: { name: '好奇',   desc: '爱往边上溜达，东张西望' },
      eager:   { name: '急性子', desc: '冲在最前面' },
      sleepy:  { name: '慢吞吞', desc: '落在后面' },
    },
    eggs: { small: '小银蛋', big: '金纹蛋', dragon: '龙纹蛋', mother: '龙母抱着的龙纹蛋' },
    names: ['豆豆', '团子', '布丁', '年糕', '汤圆', '麻薯', '螺丝', '齿轮', '小钉', '发条', '弹簧', '铆钉',
      '啾啾', '嘟嘟', '咕咕', '叮当', '小灯', '灯泡', '电池', '插头', '芝麻', '花生', '栗子', '核桃', '饭团', '包子',
      '馒头', '小满', '阿福', '来福', '小七', '十一', '波波', '皮皮', '米米', '球球', '圆圆', '方方', '点点', '毛毛'],
    nameFallback: '小{n}',

    levels: {
      1: { name: '苔藓小窝', en: 'Moss Hollow',
        flavor: '龙把两颗小银蛋叼回了苔藓洞，正趴在旁边打呼噜。你只有两个小机器人——先把蛋救回来，孵出新伙伴。',
        tips: [
          ['走路', '点一下地面，机器人们就走过去；按住拖动，就一直跟着鼠标'],
          ['快慢', '点得离它们近是踮脚（几乎没声音），点得远是冲刺（很吵）'],
          ['救蛋', '走到蛋旁边自动抬起来，回到窝自动放下孵化'],
          ['过关', '天亮前把所有蛋救回窝。不吵醒龙、用时短，星星更多'],
        ] },
      2: { name: '金币回廊', en: 'Coin Gallery',
        flavor: '这条龙睡在一地金币上。它还把一颗金纹蛋锁进了右上角的石门宝库。',
        tips: [
          ['石门', '石门上写着要多少力气。大家一起顶上去就能推开（会有点吵）'],
          ['金纹蛋', '金纹蛋孵出稀有机器人，能装 2 个零件'],
          ['一趟多颗', '力气够的话，抬着蛋再去碰另一颗，就能一趟一起搬回去'],
          ['金币地毯', '金黄色的地面踩上去噪音翻倍；绿色苔藓噪音减半'],
        ] },
      3: { name: '蝙蝠钟乳洞', en: 'Bat Grotto',
        flavor: '这里的龙睡得时深时浅，蝙蝠举着小灯巡逻。右下角的石门后面，关着一颗龙纹蛋。',
        tips: [
          ['深睡/浅睡', 'Z 又大又蓝 = 深睡，放心走；Z 变小变黄 = 浅睡，最好停下'],
          ['蝙蝠', '队伍里任何一个碰到蝙蝠的光圈都会被发现'],
          ['蘑菇丛', '躲进发光蘑菇丛：噪音大减，醒着的龙也看不见你'],
          ['龙纹蛋', '龙纹蛋孵出传奇机器人，能装 3 个零件'],
        ] },
      4: { name: '熔岩双桥', en: 'Twin Lava Bridges',
        flavor: '熔岩河把洞穴切成三块，只有吱嘎作响的木桥能过去。左下角的宝库，要全队一起才推得开。',
        tips: [
          ['熔岩', '熔岩河过不去，只能走木桥；木桥嘎吱响，过桥记得踮脚'],
          ['浅眠龙', '头顶标着「浅眠」的龙耳朵特别灵'],
          ['宝库', '左下角石门要 9 点力气——全队都清醒才推得开'],
          ['零件', '护盾和安眠铃在这关很有用，别忘了在工坊装上'],
        ] },
      5: { name: '龙母之巢', en: "Mother's Nest",
        flavor: '最深处，龙母抱着抢来的龙纹蛋睡觉。一搬起来她就会醒——带着全队冲回窝！',
        tips: [
          ['龙母', '龙纹蛋要 8 点力气。搬起来龙母必醒，这次不扣星'],
          ['红圈', '她会拍离她最近的机器人——看到地上的红圈就点远处冲刺躲开'],
          ['护盾', '护盾能挡住龙母的一拍'],
          ['传奇', '龙纹蛋第一次救回时，会孵出一名传奇伙伴'],
        ] },
    },
    dragonLabel: { light: '浅眠龙', mother: '龙母' },

    // 画面里的字
    world: {
      home: '家', sneak: '踮脚', walk: '走', dash: '冲刺', dashTired: '冲刺（没体力）',
      need: '需 {w} 力', hatch: '孵出{r}', gatePower: '力气', batShriek: '吱吱!!',
      lightSleep: '浅睡', deepSleep: '深睡', roar: '吼!!', drowsy: 'Zzz…犯困', mother: '龙母', yawn: '哈欠~',
      waitForMe: '等等我！', heave: '嘿咻！', bell: '叮～', boom: '轰隆！',
    },

    // 游戏里的提示
    msg: {
      helpCarry: '{name}也来帮忙了！',
      allDizzy: '大家都晕倒了！等一会儿，它们会自己醒过来……',
      tired: '体力用完了，先走一会儿再冲刺。',
      staminaBar: '脚下的橙条是体力。走一走或停下，就能恢复。',
      hide: '躲进蘑菇丛：这里噪音很小，醒着的龙也看不见你们。',
      gravel: '脚下是金币地毯，叮当响，噪音翻倍！踮着脚走，或者绕开。',
      bridge: '木桥嘎吱嘎吱……过桥时最好踮脚。',
      shieldRefill: '护盾补满 ×{n}',
      rescued: '{name}醒了！',
      selfWake: '{name}醒了，赶紧追上去！',
      sneak: '龙听见了！点队员脚边，踮脚轻轻走。',
      light: '黄色小 Z 是浅睡，等蓝色大 Z 再走。',
      parMissed: '超过目标用时了，「快」这颗星没了。还是要在天亮前救完！',
      dawn30: '天快亮了！还剩 30 秒',
      dropWeak: '力气不够了，{egg}掉了！',
      noMorePower: '再抬{egg}力气不够了（要 {w}，只剩 {spare}）。先送一趟回窝吧！',
      needPower: '{egg}要 {w} 点力气才抬得动（你们现在 {power}）。',
      carry: '抬起{egg}了！送回窝里就能孵出新伙伴。',
      multi: '一起抬了 {n} 颗！越重脚步声越大。',
      multiFloat: '一趟 {n} 颗！',
      motherDrop: '蛋掉了！龙母过去守着它了……等她睡熟再溜回来。',
      delivered: '{egg}救回来了！ {d}/{n}',
      hatchLegend: '金光一闪，传奇伙伴「{name}」来啦！{pers} · {slots} 个零件格',
      reunion: '又见面啦，{name}！老伙伴归队。',
      hatchNew: '新伙伴「{name}」破壳！{rarity} · 性格{pers} · 能装 {slots} 个零件。',
      gateNeed: '这扇石门要 {need} 点力气（你们现在 {power}）。晕倒的伙伴不算力气哦。',
      gateHint: '石门！大家的力气加起来到 {need} 就能推开——走过去顶住它。推门会有点吵。',
      gateOpen: '大家一起推开了石门！',
      woke: '龙醒了（第 {n} 次）',
      wakeFirst: '龙醒了！快回窝，或躲进发光的蘑菇丛。',
      wakeNest: '龙醒了！快逃回窝里，龙不敢进窝。',
      wake: '龙醒了！',
      mother: '龙母醒了！冲出红圈，带蛋回窝！',
      dizzy: '有伙伴晕了！碰一下救起，或等 8 秒。',
      shieldBlock: '护盾挡住了！还剩 {n}',
      shieldLast: '护盾挡住了！护盾用完了',
      shieldHint: '护盾挡住了这一击！回窝会把护盾补满。',
      yawn: '龙打了个哈欠，慢吞吞地回去睡了……',
      bat: '蝙蝠发现了你们！踮脚绕开灯圈。',
      bellHint: '安眠铃响了！附近的龙会平静或减速。',
      chaseHint: '有伙伴被挡住了，它会自己绕路跑回来。',
      startFirst: '点龙蛋出发。点近处踮脚，点远处冲刺。',
      start: '{level}：天亮前把 {n} 颗蛋都救回窝！',
      muted: '已静音', unmuted: '声音已打开',
      poor: '金币不够买{part}（要 {price}）',
    },

    // 界面
    ui: {
      cont: '继续 · 第 {n} 关', restart: '重新开始', start: '开始游戏', help: '玩法说明',
      confirmRestart: '重新开始会清空当前进度（机器人、零件、金币、星星），确定吗？',
      back: '知道了', go: '出发！', toTitle: '回到标题', resume: '继续', restartLevel: '重开本关', pause: '暂停',
      helpTitle: '怎么玩',
      helpGoalH: '目标',
      helpGoal: '龙把机器人的蛋偷进了洞里。天亮前把每一关所有的蛋救回<b>窝</b>里。走到蛋旁边大家会自动抬起来，回到窝自动放下。力气够的话，一趟能搬好几颗。',
      helpStars: '每关三颗星：<b>过关</b>、<b>一次没吵醒龙</b>、<b>在目标用时内</b>。',
      helpBotsH: '伙伴',
      helpBots: '每颗蛋首次救回时孵出一个机器人，跟着你一直到最后：小银蛋孵<b>普通</b>（1 个零件格），金纹蛋孵<b>稀有</b>（2 格），龙纹蛋孵<b>传奇</b>（3 格）。每个机器人力气 1，性格影响站位和动作。重玩同一颗蛋不会重复增加伙伴。',
      helpCtrlH: '操作（只用鼠标）',
      helpPartsH: '零件（关卡之间在工坊装）',
      keys: {
        click: '点击地面', clickD: '整群机器人走过去',
        drag: '按住拖动', dragD: '一直跟着鼠标走',
        near: '点得近', nearD: '踮脚：慢，几乎没声音',
        mid: '点得中等', midD: '正常走',
        far: '点得远', farD: '冲刺：快，很吵，耗体力（脚下的橙色条）',
        pause: '暂停', mute: '静音',
      },
      levelNum: '第 {n} 关 / {total}',
      goalAll: '救回 {n} 颗蛋', goalAllSub: '过关',
      goalQuiet: '不吵醒龙', goalQuietSub: '一次都别吵醒',
      goalFast: '{t} 内', goalFastSub: '目标用时',
      goalDawn: '天亮就失败',
      squad: '出发的伙伴', power: '力气',
      enoughAll: '力气够一趟全搬完', weightAll: '这关的蛋一共重 {w}',
      eggsHere: '这里的蛋', howTo: '怎么玩', thisLevel: '这一关',
      eggRow: '要 {w} 点力气 · 孵出{rarity}机器人（{slots} 个零件格）',
      resPerfect: '完美！三颗星！', resOk: '蛋都救回来了！',
      starClear: '过关', starQuiet: '没吵醒龙', starFast: '{t} 内',
      statTime: '用时', statTarget: '目标 {t}', statWakes: '吵醒龙', statTimes: '次',
      statCoins: '捡到金币', statBonus: '新星奖励 +{b}', statPrev: '之前最好 {s}', statWallet: '钱包',
      newFriends: '新伙伴', familyNow: '大家庭现在有 {n} 个机器人',
      retry: '重玩本关', toShop: '去工坊 →', toEnding: '看结局',
      failTitle: '天亮了……',
      failText: '龙伸了个懒腰，大家只好先溜回家。<br>救回了 <b>{d}</b> / {n} 颗蛋。重来时，伙伴和零件都恢复成这一关开始时的样子。',
      tryAgain: '再试一次',
      tipWakes: '小提示：龙醒了就先躲回窝或蘑菇丛，等它回去睡觉再出来。安眠铃能让它们平静得更快。',
      tipKnocked: '小提示：晕倒的伙伴不算力气，让大家走过去碰一下就能救回来。',
      tipGeneral: '小提示：深睡（蓝色大 Z）时可以正常走，只在靠近龙或浅睡时踮脚；力气够的话一趟多搬几颗。',
      shopTitle: '机器人工坊',
      shopNext: '下一站：<b>第 {n} 关 · {name}</b>（{eggs} 颗蛋）',
      shopSum: '伙伴 <b>{count}</b> · 力气 <b>{power}</b> · 消音垫 {pad} · 护盾 {shield} · 安眠铃 {bell}',
      shopStep1: '① 选一个零件',
      shopStep2: '② 再点机器人身上的「＋」装上。仓库里有就先用仓库的，没有就花金币买。<br>点已经装上的零件，会拆下来放回仓库（不退金币）。',
      shopDepot: '仓库 ×{n}',
      slotRemove: '点一下拆回仓库', slotAdd: '装上选中的零件',
      botMeta: '{pers} · 力气 {power}',
      depart: '出发 →',
      endTitle: '全家团圆！',
      endSub: '被偷走的蛋都救回来了，小分队从两个机器人变成了 {n} 口的大家庭。',
      endStars: '总星数', endTime: '总用时', endTimeSub: '各关最好成绩', endWakes: '吵醒龙',
      endMsg3: '传说级救援队！每一关都是三颗星。', endMsg2: '干得漂亮！要不要回去把剩下的星星也拿了？', endMsg1: '大家平安回家，一个都没少。',
      replayOne: '重玩某一关',
      selectTitle: '选一关重玩', selectSub: '保留伙伴和零件。重玩可以补星、攒金币，同一颗蛋只加入一名伙伴。', backBtn: '返回',
    },

    // HUD
    hud: {
      alert: '龙的警觉', steps: '脚步声：{s}',
      stepNames: ['静悄悄', '很轻', '轻', '有点响', '很吵', '超吵!'],
      tagSleep: '熟睡', tagUneasy: '睡得不稳', tagStir: '翻身了', tagNear: '要醒了!', tagAwake: '醒了!!',
      level: '第{n}关 · {name}', eggs: '蛋', wakes: '龙醒',
      parLeft: '目标还剩 {t}', parMissed: '已超过目标用时',
      starClear: '★过关', starQuiet: '★不吵醒龙', starFast: '★目标用时',
      squad: '伙伴', power: '力气',
      rarNormal: '普通 {n}', rarRare: '稀有 {n}', rarLegend: '传奇 {n}',
      dizzy: '{n} 个晕倒（不算力气）',
      carrying: '搬运中 · {n} 颗蛋', carryFast: '力气富余，走得快', carryHome: '回窝就会放下', carryNum: '重 {w} / 力气 {p}',
      nearest: '最近的蛋 · {egg}', canLift: '抬得动，孵出{rarity}', short: '还差 {n} 点力气', needNum: '要 {w} / 力气 {p}',
      allDone: '蛋都救回来了', waitHatch: '等它们孵化～',
      mode: { idle: '停着', sneak: '踮脚', walk: '走', dash: '冲刺' },
      modeLine: '{mode} · 体力 {p}%',
      shield: '护盾 {n}/{max}', bellCd: '安眠铃 {s} 秒', bellReady: '安眠铃 就绪', hidden: '🍄 隐蔽中',
      pauseTip: '暂停 (P)', muteTip: '切换声音 (M)', mapTip: '点击小地图移动',
    },
  },
};

function T(key, vars) {
  let s = key.split('.').reduce((o, k) => (o == null ? o : o[k]), TEXT[LANG]);
  if (s == null) { console.warn('缺少文字：' + key); return key; }
  // {n} {n|egg|eggs} 按 n 的值选择单复数，也适用于 slots 等其他计数。
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)(?:\|([^|{}]*)\|([^|{}]*))?\}/g,
    (m, k, one, many) => vars[k] == null ? m : one === undefined ? vars[k] : Number(vars[k]) === 1 ? one : many);
  return s;
}

// 把 HTML 里写了 data-t 的地方换成对应文字
function applyStaticText(root) {
  (root || document).querySelectorAll('[data-t]').forEach(el => { el.textContent = T(el.dataset.t); });
  (root || document).querySelectorAll('[data-t-title]').forEach(el => {
    el.title = T(el.dataset.tTitle);
    el.setAttribute('aria-label', el.title);
  });
  document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-CN';
  document.title = T('game.title');
}
