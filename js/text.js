'use strict';
// =============================================================
// 救蛋小分队 · 所有界面文字
// 以后做英文版：照着 zh 加一份 en，再把 LANG 改成 'en'（或做个切换按钮）
// 写法：T('msg.gateNeed', { need: 9, power: 6 }) —— {need} 会被换成 9
// =============================================================
let LANG = 'zh';

const TEXT = {
  zh: {
    game: {
      name: '救蛋小分队', en: 'Egg Rescue Squad', title: '救蛋小分队 · Egg Rescue Squad',
      kicker: 'EGG RESCUE SQUAD · v6',
      sub: '龙把我们的蛋偷走了！趁它睡着，把蛋一颗颗救回家。<br>每颗蛋都会孵出一个有名字、有性格的新伙伴，最后凑成十八口的大家庭。',
      meta: '5 个龙穴 · 用鼠标玩',
    },
    rarity: { normal: '普通', rare: '稀有', legendary: '传奇' },
    parts: {
      arm:    { name: '助力臂', short: '力气 +1', desc: '这个机器人力气 +1' },
      pad:    { name: '消音垫', short: '脚步 -8%', desc: '全队脚步声 -8%（最多减到一半）' },
      shield: { name: '护盾',   short: '护盾 +1', desc: '每关给全队 1 层护盾，挡一次龙火或龙爪；回窝补满' },
      bell:   { name: '安眠铃', short: '自动安眠', desc: '每 20 秒自动响一次（附近有龙开始警觉时才响）：睡着的龙警觉 -25，追你的龙犯困变慢 4 秒。装多个轮流响' },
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
          ['龙母', '龙母抱着的龙纹蛋要 8 点力气。一搬起来她就会醒，一路追你'],
          ['红圈', '她会拍离她最近的机器人——看到地上的红圈就点远处冲刺躲开'],
          ['护盾', '护盾能挡住龙母的一拍'],
          ['传奇', '这颗蛋会孵出一个戴皇冠的传奇机器人'],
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
      allDizzy: '大家都晕倒了！等一会儿，它们会自己醒过来……',
      tired: '冲刺的体力（脚下的橙色条）用完了，大家改成正常走。歇一会儿就恢复。',
      staminaBar: '脚下带闪电的橙色条是冲刺体力：冲刺会用掉，变红就快没了；正常走或停下，一会儿就回满。',
      hide: '躲进蘑菇丛：这里噪音很小，醒着的龙也看不见你们。',
      gravel: '脚下是金币地毯，叮当响，噪音翻倍！踮着脚走，或者绕开。',
      bridge: '木桥嘎吱嘎吱……过桥时最好踮脚。',
      shieldRefill: '护盾补满 ×{n}',
      rescued: '{name}醒了！',
      selfWake: '{name}醒了，赶紧追上去！',
      sneak: '龙听到动静了！点在离机器人们很近的地方，它们就会踮着脚走，几乎没声音。',
      light: '注意！这条龙的 Z 变成了黄色小字——它在浅睡，最容易被吵醒。等它变回蓝色大 Z 再动。',
      parMissed: '超过目标用时了，「快」这颗星没了。还是要在天亮前救完！',
      dawn30: '天快亮了！还剩 30 秒',
      dropWeak: '力气不够了，{egg}掉了！',
      noMorePower: '再抬{egg}力气不够了（要 {w}，只剩 {spare}）。先送一趟回窝吧！',
      needPower: '{egg}要 {w} 点力气才抬得动（你们现在 {power}）。',
      carry: '大家把{egg}顶起来了！走回窝里就会自动放下。蛋越重越吵，力气比蛋重越多走得越快。',
      multi: '一趟抬了 {n} 颗蛋！蛋越多越重、越吵。力气不够时，最后捡的那颗会先掉。',
      multiFloat: '一趟 {n} 颗！',
      motherDrop: '蛋掉了！龙母过去守着它了……等她睡熟再溜回来。',
      delivered: '{egg}救回来了！ {d}/{n}',
      hatchLegend: '传奇机器人「{name}」戴着皇冠出生了！性格{pers}，能装 {slots} 个零件。',
      hatchNew: '新伙伴「{name}」破壳！{rarity} · 性格{pers} · 能装 {slots} 个零件。',
      gateNeed: '这扇石门要 {need} 点力气（你们现在 {power}）。晕倒的伙伴不算力气哦。',
      gateHint: '石门！大家的力气加起来到 {need} 就能推开——走过去顶住它。推门会有点吵。',
      gateOpen: '大家一起推开了石门！',
      woke: '龙醒了（第 {n} 次）',
      wakeFirst: '龙醒了！快逃回窝里——龙不敢进窝。躲进蘑菇丛它也看不见你们。',
      wake: '龙醒了！',
      mother: '龙母醒了！！把蛋救回窝！她会拍离她最近的机器人——看到红圈就点远处冲刺躲开！',
      dizzy: '有伙伴被打晕了！让大家走过去碰一下就能马上救回来，不管它的话 8 秒后自己醒，再跑回队伍。晕倒的不算力气。',
      shieldBlock: '护盾挡住了！还剩 {n}',
      shieldLast: '护盾挡住了！护盾用完了',
      shieldHint: '护盾挡住了这一击！回窝会把护盾补满。',
      yawn: '龙打了个哈欠，慢吞吞地回去睡了……',
      bat: '蝙蝠尖叫了！附近的龙被吵得快醒了。别让任何一个机器人碰到蝙蝠脚下的光圈——踮脚时光圈会变小。',
      bellHint: '安眠铃自动响了：附近的龙平静了一些，追你们的龙会犯困变慢。冷却好了它会再响。',
      chaseHint: '有伙伴被挡住了，它会自己绕路跑回来。',
      startFirst: '点一下地面，机器人们就会走过去。点得近是踮脚，点得远是冲刺。',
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
      helpBots: '每颗蛋孵出一个机器人，跟着你一直到最后：小银蛋孵<b>普通</b>（1 个零件格），金纹蛋孵<b>稀有</b>（2 格），龙纹蛋孵<b>传奇</b>（3 格）。每个机器人力气 1，性格只决定它在队伍里站哪。',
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
      statTime: '用时', statTarget: '目标 {t}', statWakes: '龙醒了', statTimes: '次',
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
      selectTitle: '选一关重玩', selectSub: '伙伴和零件都保留。新拿到的星星还有金币奖励。', backBtn: '返回',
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
      pauseTip: '暂停 (P)', muteTip: '静音 (M)',
    },
  },
};

function T(key, vars) {
  let s = key.split('.').reduce((o, k) => (o == null ? o : o[k]), TEXT[LANG]);
  if (s == null) { console.warn('缺少文字：' + key); return key; }
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return s;
}

// 把 HTML 里写了 data-t 的地方换成对应文字
function applyStaticText(root) {
  (root || document).querySelectorAll('[data-t]').forEach(el => { el.textContent = T(el.dataset.t); });
  (root || document).querySelectorAll('[data-t-title]').forEach(el => { el.title = T(el.dataset.tTitle); });
  document.title = T('game.title');
}
