import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve('public/assets');const provenance=[];
async function get(url,file){await fs.mkdir(path.dirname(file),{recursive:true});if(await fs.stat(file).catch(()=>false))return;const r=await fetch(url,{headers:{'User-Agent':'BasementDigitalTwin/1.0'}});if(!r.ok)throw Error(`${r.status}: ${url}`);await fs.writeFile(file,Buffer.from(await r.arrayBuffer()));}
async function asset(id,type){const r=await fetch(`https://api.polyhaven.com/files/${id}`);if(!r.ok)throw Error(id);const f=await r.json();const files=[];
 if(type==='texture'){for(const [key,name] of [['Diffuse','color'],['nor_gl','normal'],['Rough','roughness']]){const item=f[key]?.['1k']?.jpg;if(item){await get(item.url,path.join(root,id,`${name}.jpg`));files.push(item.url);}}}
 if(type==='hdri'){const item=f.hdri['1k'].hdr;await get(item.url,path.join(root,`${id}.hdr`));files.push(item.url);}
 if(type==='model'){const item=f.gltf['1k'].gltf;await get(item.url,path.join(root,id,`${id}.gltf`));files.push(item.url);for(const [rel,item2]of Object.entries(item.include)){await get(item2.url,path.join(root,id,rel));files.push(item2.url);}}
 provenance.push({id,source:`https://polyhaven.com/a/${id}`,license:'CC0-1.0',licenseUrl:'https://polyhaven.com/license',files});console.log('Downloaded',id);}
const tasks=[['red_brick','texture'],['concrete_wall_006','texture'],['grey_roof_tiles','texture'],['brown_mud_rocks_01','texture'],['stone_tiles_02','texture'],['wood_planks','texture'],['kloppenheim_06_puresky','hdri'],['shrub_02','model'],['tree_small_02','model']];
for(let i=0;i<tasks.length;i+=2){const results=await Promise.allSettled(tasks.slice(i,i+2).map(([id,type])=>asset(id,type)));for(const r of results)if(r.status==='rejected')console.error(r.reason);}
provenance.push({id:'suv',source:'https://www.innerscene.com/tools/library/3d-parts/charcoal-five-door-crossover-suv-a1996830',license:'CC0-1.0',author:'Innerscene',files:['https://www.innerscene.com/api/library/charcoal-five-door-crossover-suv-a1996830/download']});await fs.writeFile(path.join(root,'provenance.json'),JSON.stringify(provenance,null,2));
