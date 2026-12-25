// Turns the renders in art/out into the pictures of the site: node art/export.mjs
import sharp from 'sharp'; import {mkdirSync,statSync} from 'fs';
import {fileURLToPath} from 'url';
const A=fileURLToPath(new URL('out/',import.meta.url)),O=fileURLToPath(new URL('../src/img/',import.meta.url));
const say=f=>console.log(f,Math.round(statSync(O+f).size/1024)+' KB');
const jobs=[];
const pic=(src,name,w,q=50,webp=true)=>jobs.push((async()=>{const i=sharp(A+src).resize({width:w});
  await i.clone().avif({quality:q,effort:6}).toFile(O+name+'.avif'); say(name+'.avif'); if(webp){await i.clone().webp({quality:80,alphaQuality:90,effort:6}).toFile(O+name+'.webp'); say(name+'.webp')}})());
for(const l of['back','base','front']){pic(`tree-${l}.png`,`tree-${l}`,1408,48,false);pic(`tree-${l}.png`,`tree-${l}-s`,760,50,false)}
pic('tree-full.png','tree',1000,50);
pic('m-track.png','move-track',1300,52);pic('m-track.png','move-track-s',700,52,false);
jobs.push((async()=>{ // the faintest part of the cart's shadow goes, it would show as a haze next to the island
  const {data,info}=await sharp(A+'m-cart.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});for(let i=3;i<data.length;i+=4)data[i]=Math.max(0,(data[i]-32)/223*255);
  const i=sharp(await sharp(data,{raw:info}).png().toBuffer()),o={quality:52,effort:6};
  await Promise.all([i.clone().avif(o).toFile(O+'move-cart.avif'),i.clone().resize(700).avif(o).toFile(O+'move-cart-s.avif'),i.clone().webp({quality:80,alphaQuality:90,effort:6}).toFile(O+'move-cart.webp')]);['move-cart.avif','move-cart-s.avif','move-cart.webp'].forEach(say)})());
for(const l of['full','hidden']){pic(`b-${l}.png`,`base-${l}`,1700,52);pic(`b-${l}.png`,`base-${l}-s`,860,52,false)}
for(const t of['dupe','eye','bed','command'])pic(`t-${t}.png`,`t-${t}`,360,58);
jobs.push((async()=>{ // birth maps: R back, G front, spread into the empty parts so that edges don't mix with nothing
  const W=704,H=900,g=async f=>{const {data}=await sharp(A+f).resize(W,H,{kernel:'nearest'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});let v=new Uint8Array(W*H),k=new Uint8Array(W*H);
    let mx=0,mn=255;for(let i=0;i<W*H;i++)if(data[i*4+3]>200){v[i]=data[i*4];k[i]=1;mx=Math.max(mx,v[i]);mn=Math.min(mn,v[i])}
    for(let n=0;n<24;n++){const v2=v.slice(),k2=k.slice();for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(k[i])continue;for(const d of[-1,1,-W,W])if(k[i+d]){v2[i]=v[i+d];k2[i]=1;break}}v=v2;k=k2}
    console.log(f,mn,mx);return v};
  const [b,f]=await Promise.all([g('tree-mapback.png'),g('tree-mapfront.png')]);const o=Buffer.alloc(W*H*3);for(let i=0;i<W*H;i++){o[i*3]=b[i];o[i*3+1]=f[i]}
  await sharp(o,{raw:{width:W,height:H,channels:3}}).webp({lossless:true,effort:6}).toFile(O+'tree-map.webp');say('tree-map.webp')})());
jobs.push((async()=>{ // when each block of the base goes away
  const {data,info:{width:W,height:H}}=await sharp(A+'b-map.png').ensureAlpha().raw().toBuffer({resolveWithObject:true}),o=Buffer.alloc(W*H*3);
  for(let i=0;i<W*H;i++)if(data[i*4+3]>127&&data[i*4+1]>127){o[i*3]=data[i*4];o[i*3+1]=255}
  for(let n=0;n<4;n++){const b=Buffer.from(o);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(o[i*3+1]||data[i*4+3]>127)continue; // the soft edge around a block goes with it
    for(const d of[-1,1,-W,W])if(o[(i+d)*3+1]){b[i*3]=o[(i+d)*3];b[i*3+1]=255;break}}b.copy(o)}
  await sharp(o,{raw:{width:W,height:H,channels:3}}).resize(850,null,{kernel:'nearest'}).webp({lossless:true,effort:6}).toFile(O+'base-map.webp');say('base-map.webp')})());
jobs.push(sharp(A+'mark.png').resize(192).png({palette:true,quality:95}).toFile(O+'icon.png').then(()=>say('icon.png')));
jobs.push(sharp(A+'mark.png').resize(96).webp({quality:90}).toFile(O+'mark.webp').then(()=>say('mark.webp')));
jobs.push(sharp(A+'mark.png').resize(150).extend({top:15,bottom:15,left:15,right:15,background:'#0000'}).flatten({background:'#0b0f0d'}).png().toFile(O+'touch.png').then(()=>say('touch.png')));
await Promise.all(jobs);
