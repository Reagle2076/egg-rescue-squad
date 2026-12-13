// 固定步长推进游戏，绘制时不再重复改动视角和动作。
let previous=performance.now(),lag=0,scene=null,phase='';
const DT=1/60;
function tick(){
 if(G.phase!=='play'||!G.S)return;
 const S=G.S;
 if(!S.over&&!S.rescueEnd)G.run.playTime+=DT;
 update(DT);S.ticks=(S.ticks||0)+1;
 Art.advance(S,DT);Render.track(S,DT);
 if(bannerT>0){
   bannerT-=DT;
   if(bannerT<=0)bannerEl.className=''
 }
}
function paint(){
 Render.draw();
 if(G.phase==='play')UI.hud();
}
function frame(now){
 const dt=clamp((now-previous)/1000,0,.2);previous=now;
 const changed=phase!==G.phase||scene!==G.S;
 scene=G.S;phase=G.phase;
 // Start on a half-tick boundary. At 60 Hz the browser normally alternates
 // between 16.6 and 16.7 ms. Rounding to the nearest tick avoids 0/2 pairs.
 if(changed)lag=DT*.5;
 if(phase==='play'&&!document.hidden){
   if(!changed)lag+=dt;
   const refresh=lag>=DT||changed;
   while(lag>=DT){tick();lag-=DT}
   if(refresh)paint()
 }else{
   if(changed)paint();
   if(bannerT>0&&G.phase!=='paused'){bannerT-=dt;if(bannerT<=0)bannerEl.className=''}
 }
 requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange',()=>{lag=0;previous=performance.now()});
async function boot(){
 applyStaticText();
 const bar=$('load-fill');
 await loadImages(p=>bar.style.width=(p*100).toFixed(0)+'%');
 // Prepare the shared lighting and shadows once, before the first chase.
 PaperWyrm.warm();
 $('loading').remove();UI.title();Render.refreshLanguage();
 // TEST_ENTRY
}
boot().catch(err=>{
 console.error(err);
 if($('loading'))$('loading').textContent=T('game.loadError')
})
