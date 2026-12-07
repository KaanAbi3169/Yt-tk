const fs=require('fs');const src=fs.readFileSync('/home/user/Yt-tk/lignatherm-idle/src/game.js','utf8');
const body=`${src.replace("'use strict';","").replace("const $=id=>document.getElementById(id),","const ")}
 let bad=0,tot=0;
 for(let a=0;a<SLOTS.length;a++)for(let b=0;b<SLOTS.length;b++){if(a===b)continue;for(const off of [0,-1.1,1.2]){const p=routeSlots(a,b,off);tot++;
  for(let k=1;k<p.length;k++){const [x0,z0]=p[k-1],[x1,z1]=p[k];
   for(let s=0;s<SLOTS.length;s++){if(s===a||s===b)continue;const [sx,sz]=SLOTS[s];const h=4.8-.05;
    const minx=Math.min(x0,x1),maxx=Math.max(x0,x1),minz=Math.min(z0,z1),maxz=Math.max(z0,z1);
    if(maxx>sx-h&&minx<sx+h&&maxz>sz-h&&minz<sz+h)bad++;}}}}
 console.log('routes',tot,'kollisionen mit fremden Anlagen:',bad);`;
new Function(body.replace("const nf0","var nf0x"))();
