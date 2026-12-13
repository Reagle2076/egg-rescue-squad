// 首页沿用游戏内的龙与队员，在它们下面铺一层纸片、碎金与苔叶。
(() => {
  const panel = document.getElementById('screen');
  if (!panel) return;
  const bed = () => {
    const stone = (x,y,w,r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${w/100})">
      <path d="M-50 24 -43-9 -5-24 34-13 49 15 37 31 -21 44Z" fill="#341d1a"/>
      <path d="M-50 13 -43-19 -5-37 34-25 49 4 37 21 -21 33Z" fill="url(#caveSlate)" stroke="#b48b6e" stroke-width="1.5"/>
      <path d="M-29 1 -18-27 4-36 29-19 31 7 11 19 -19 17Z" fill="#392424"/>
      <path d="M-29-7 -18-35 4-44 29-27 31-1 11 11 -19 9Z" fill="url(#caveShale)" stroke="#c19978" stroke-width="1.5"/>
    </g>`;
    const frond = (x,y,s,r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">
      <path d="M0 0 Q-3-60 0-98" stroke="#847f43" stroke-width="3" fill="none"/>
      ${Array.from({length:7},(_,i)=>[-1,1].map(side=>`<g transform="translate(-1 ${-7-i*12}) scale(${side*(1-i*.084)} ${1-i*.084})"><path d="M0 0 Q0-16 30-23 Q28-6 0 0" fill="url(#caveLeaf)"/><path d="M0 0 Q18-15 30-23 Q28-6 0 0" fill="#251e1870"/></g>`).join('')).join('')}
    </g>`;
    const coin = (x,y,s,r)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">
      <ellipse rx="12" ry="9" cy="4" fill="#8d4220"/>
      <ellipse rx="12" ry="9" stroke="#efb95b" fill="url(#caveCoin)"/>
      <path d="M0-5 5 0 0 5-5 0Z" fill="#fff3bd"/>
    </g>`;
    return `<svg aria-hidden="true" class="cave-bed" viewBox="0 0 700 650" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="caveLeaf" x2="0.6" y2="1"><stop stop-color="#d5c46b"/><stop offset="1" stop-color="#505429"/></linearGradient>
        <linearGradient id="caveSlate" x2=".6" y2="1"><stop stop-color="#a88a78"/><stop offset=".46" stop-color="#796055"/><stop offset="1" stop-color="#513838"/></linearGradient>
        <linearGradient id="caveShale" x2=".7" y2="1"><stop stop-color="#c1a28a"/><stop offset=".51" stop-color="#846e62"/><stop offset="1" stop-color="#5a4038"/></linearGradient>
        <linearGradient id="caveCoin" x2=".35" y2="1"><stop stop-color="#fff5c3"/><stop offset=".5" stop-color="#edac48"/><stop offset="1" stop-color="#a35521"/></linearGradient>
        <radialGradient id="caveGlow"><stop stop-color="#ffbf64" stop-opacity=".54"/><stop offset=".73" stop-color="#f6a14a" stop-opacity=".18"/><stop offset="1" stop-color="#f8a650" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse fill="url(#caveGlow)" cx="356" cy="294" rx="340" ry="277"/>
      <g class="cave-cut">
      ${[[238,161,.83,-38],[177,248,.58,-80],[179,251,.8,-57],[181,299,.66,-101],[496,169,.78,27],[539,202,.84,46],[532,202,.55,66],[572,307,.73,82],[583,323,.5,119],[551,422,.72,108],[525,430,.73,136],[167,379,.56,-127]].map(a=>frond(...a)).join('')}
      ${[[172,220,75,-19],[202,166,88,-3],[246,142,60,8],[195,215,61,-4],[138,268,46,16],[157,306,95,-34],[150,353,44,12],[198,410,73,-12],[240,444,76,15],[547,182,65,21],[533,211,89,-6],[563,270,77,32],[575,358,67,-5],[586,400,58,18],[538,418,80,11],[518,452,38,10],[510,427,51,-8]].map(a=>stone(...a)).join('')}
      ${[[104,294,.9,-21],[86,314,.74,15],[172,407,.97,0],[183,436,.7,18],[252,159,.8,-4],[273,151,.9,12],[620,349,1.05,18],[611,361,.86,-8],[638,379,.64,10],[571,446,1.12,-6],[550,459,.77,15],[304,439,.85,-2],[330,442,.85,-13],[322,449,1,8],[363,457,.65,21],[417,429,.65,-10],[434,428,.93,6]].map(a=>coin(...a)).join('')}
      </g>
      <g fill="#ffe59e" class="cave-dust">
        <defs><path id="caveSpark" d="M0-13Q1-2 9 0Q1 2 0 13Q-1 2-9 0Q-1-2 0-13Z" transform="translate(0 0)"/></defs>
        <use href="#caveSpark" x="202" y="98"/><use href="#caveSpark" x="602" y="155"/>
        <use href="#caveSpark" x="634" y="338"/><use href="#caveSpark" x="115" y="408"/>
        <use href="#caveSpark" x="303" y="459"/><use href="#caveSpark" x="629" y="486"/>
        <circle cx="92" cy="222" r="2"/><circle cx="614" cy="173" r="2"/><circle cx="603" cy="275" r="3"/>
        <circle cx="204" cy="62" r="2"/><circle cx="180" cy="107" r="3"/><circle cx="504" cy="476" r="2"/>
      </g>
    </svg>`;
  };
  function decorate() {
    const wrap = panel.querySelector('.title-wrap');
    if (!wrap || wrap.querySelector('.cave-stage')) return;
    const logo = wrap.querySelector('h1'), heading = logo.textContent;
    logo.setAttribute('aria-label',heading);
    const english=LANG==='en';
    const pieces=english?heading.split(/\s+/):Array.from(heading);
    logo.replaceChildren(...pieces.flatMap((piece,i) => {
      const span=document.createElement('span');
      const tilt=english?[-3,1,-2]:[-6,3,-4,4,-3];
      span.textContent=piece;span.style.setProperty('--tilt',tilt[i%tilt.length]+'deg');
      return english&&i?[' ',span]:[span];
    }));
    const stage = document.createElement('div');
    stage.className='cave-stage';stage.setAttribute('aria-hidden','true');
    stage.innerHTML=bed();
    stage.append(wrap.querySelector('.t-dragon'),wrap.querySelector('.t-z'),wrap.querySelector('.t-squad'));
    wrap.append(stage);
  }
  new MutationObserver(decorate).observe(panel,{childList:true});
  decorate();
})();
