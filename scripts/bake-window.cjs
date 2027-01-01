// Optional asset step: reproject the actual 3D basin once, so even the 2D-only
// chapters can show it offline without shipping a second WebGL renderer.
const fs = require("node:fs");
const path = require("node:path");
const base = path.resolve(__dirname, "..");
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const script = buildSync({
  stdin: {
    resolveDir: base,
    contents: `
import * as T from 'three';
import {wastes} from './src/passage/wastes.js';
import {sight} from './src/passage/sight.js';
import {lens} from './src/scene/lens.js';
window.compose=async function(url){
 const image=new Image();image.src=url;await image.decode();
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(1440,900,false);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(51,1.6,.06,90);
 cam.position.set(0,2.55,7);cam.rotation.x=.014;cam.updateMatrixWorld();
 const terrain=wastes({s:scene}),vision=sight();terrain(0,0);vision.drive(0,-1,0,2.1,true);
 lens(renderer,scene,cam,new T.Vector3(4,15,74),vision)();
 const c=document.createElement('canvas');c.width=1440;c.height=900;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(renderer.domElement,0,0);
 const rect=[640,76,536,525];const basin=g.getImageData(...rect).data;
 g.drawImage(image,0,0);const frame=g.getImageData(...rect),p=frame.data;
 const smooth=T.MathUtils.smoothstep;
 // Inside the rim retain the foreground leaves, hanging tendrils and rail.
 // Use the source image's chroma to key out fine green silhouettes.
 for(let j=0;j<rect[3];j++)for(let i=0;i<rect[2];i++){
   const x=i+rect[0],y=j+rect[1],k=4*(j*rect[2]+i);
   const r=Math.hypot(x-905,y-342);
   if(r>252 || y>=596)continue;
   const red=p[k],green=p[k+1],blue=p[k+2];
   const hanging=(x<779 && y<260)||(y<176)||(x>990&&x<1042&&y<228)||(x>1100&&y<320);
   const tendril=(x>676&&x<752&&y<412&&y>=210)||Math.abs(x-(736+.16*(y-333)))<8 && y>300&&y<502;
   const leaf=hanging||tendril?smooth(green-blue,21,42)*(1-smooth(red-green,6,19))*(1-smooth(red+green,355,440))*(tendril?smooth(green-blue,29,51):1):0;
   const foreground=(hanging||r>242||y>554)?1-smooth(red+green,156,248):0;
   const rail=y>=563 && y<=573 || y>555 && ((x>768&&x<785)||(x>915&&x<939)||(x>1067&&x<1090));
   const a=rail?0:(1-smooth(r,247.5,251.5))*(1-Math.max(leaf,foreground));
   for(let channel=0;channel<3;channel++)p[k+channel]+=a*(basin[k+channel]-p[k+channel]);
 }
 g.putImageData(frame,rect[0],rect[1]);renderer.dispose();
 return c.toDataURL('image/jpeg',.965).split(',')[1];
}`,
  },
  bundle: true,
  write: false,
  target: "es2020",
}).outputFiles[0].text;
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  try {
    const page = await browser.newPage({ offline: true });
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addScriptTag({ content: script });
    const src =
      "data:image/jpeg;base64," +
      fs.readFileSync(path.join(base, "src/game/room.jpg")).toString("base64");
    const result = await page.evaluate((url) => window.compose(url), src);
    if (errors.length) throw new Error(errors.join("\n"));
    fs.writeFileSync(
      path.join(base, "src/game/room-wastes.jpg"),
      Buffer.from(result, "base64"),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
