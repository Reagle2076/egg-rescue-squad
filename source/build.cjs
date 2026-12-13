'use strict';
const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r','');
const pic=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
if(process.argv.includes('--rig')){
 const ms=process.env.LAB_MODULES||[path.join(__dirname,'node_modules'),path.resolve(__dirname,'../../../Skymeadow/node_modules')].find(p=>fs.existsSync(path.join(p,'three'))&&fs.existsSync(path.join(p,'esbuild')));
 if(!ms)throw Error('Rebuilding the dragon model needs three and esbuild. Set LAB_MODULES to a node_modules folder that has both.');
 const out=require(path.join(ms,'esbuild')).buildSync({entryPoints:['paper/rig.js'],nodePaths:[ms],format:'iife',globalName:'PaperWyrm',bundle:true,platform:'browser',minify:true,write:false,legalComments:'none'});
 fs.writeFileSync('paper/dragon.bundle.js','/* '+read(path.join(ms,'three/LICENSE'))+' */\n'+out.outputFiles[0].text)
}
const dev=process.argv.includes('--dev'),media={};
media.sleepPoses='data:image/webp;base64,'+fs.readFileSync('paper/sleep-poses.webp').toString('base64');
for(const n of ['floor','egg','coral','mint','orange','yellow','blue']){
 media[n]=pic('paper/'+n+'.png');
 if(!['floor','egg'].includes(n))media['face_'+n]=pic('assets/'+n+'.png')
}
for(const n of ['part_arm','part_bell','part_pad','part_shield','sleep'])media[n]=pic('assets/'+n+'.png');
const styles=['style.css','menus.css','hud.css','language.css'].map(read).join('\n')
 .replaceAll("url('paper/floor.png')","var(--paper-cave)")
 .replaceAll("url(assets/dragon_awake.png)","var(--paper-dragon)");
const init='const media='+JSON.stringify(media)+';\n'+`
const paperURL=URL.createObjectURL(new Blob([Uint8Array.from(atob(media.floor.split(',')[1]),b=>b.charCodeAt(0))],{type:'image/png'}));
document.documentElement.style.setProperty('--paper-cave','url("'+paperURL+'")');
media.floor=paperURL;
document.documentElement.style.setProperty('--paper-dragon','url("'+media.sleep+'")');
document.querySelector('#hud-squad img').src=media.face_coral;
document.getElementById('carry-img').src=media.egg;`;
const loop=read('js/loop.js').replace('// TEST_ENTRY',()=>dev?read('js/qa.js'):'requestAnimationFrame(frame);');
const script=[init,read('paper/dragon.bundle.js'),...['text','english','menu-text','language','audio','levels','game','art','render','ui'].map(k=>read('js/'+k+'.js')),read('menu-decor.js'),loop].join('\n;\n');
const code="(function(){'use strict';\n"+script+"\n})();";new Function(code);
const doc=read('shell.html').replace('<!--STYLES-->',()=>'<style>'+styles+'</style>')
 .replace('<!--SCRIPTS-->',()=>'<script>'+code.replaceAll('</script','<\\/script')+'</script>');
const output=dev?'preview.html':(process.argv.slice(2).find(a=>!a.startsWith('--'))||'../index.html');
fs.writeFileSync(output,doc);
console.log(output,fs.statSync(output).size)
