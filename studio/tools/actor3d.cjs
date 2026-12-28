// Genera el actor 3D de prueba en assets/actor (120 PNG). Antes, en studio/:
//   npm i --no-save three esbuild && npx esbuild tools/actor3d.js --bundle --outfile=tools/actor3d.b.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const out=path.join(__dirname,'../assets/actor'),N=120;fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage();
 await p.setContent('<body></body>');await p.addScriptTag({path:path.join(__dirname,'actor3d.b.js')});await p.waitForFunction('window.ok');
 for(let i=0;i<N;i++){const d=await p.evaluate(u=>shot(u),i/N);fs.writeFileSync(`${out}/a${String(i).padStart(3,'0')}.png`,Buffer.from(d.split(',')[1],'base64'))}
 await b.close()})();
