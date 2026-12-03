import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export function assess(data){
 let longest=0,segmentStart=null,previous=null,frames=0,lastHudAdvance=null;
 for(const s of data.samples??[]){
 if(!previous||s.metrics?.elapsedSeconds>previous.metrics?.elapsedSeconds)lastHudAdvance=s.elapsedMs;
 const valid=s.visibility==='visible'&&s.frameCount>0&&Number.isFinite(s.metrics?.fps)&&s.metrics.fps>0&&Number.isFinite(s.metrics.elapsedSeconds)&&s.elapsedMs-lastHudAdvance<=5000;
 const continuous=valid&&previous&&s.elapsedMs>previous.elapsedMs&&s.elapsedMs-previous.elapsedMs<=5000&&s.metrics.elapsedSeconds>=previous.metrics.elapsedSeconds;
 if(!valid){segmentStart=null;previous=null;continue;}
 if(!continuous)segmentStart=s.elapsedMs;
 longest=Math.max(longest,(s.elapsedMs-segmentStart)/1000);frames+=s.frameCount;previous=s;
 }
 const end=data.samples?.at(-1),errors=data.counts??{};
 const clean=['consoleErrors','uncaughtErrors','unhandledRejections','contextLost','webglErrors'].every(k=>errors[k]===0);
 const values=key=>(data.samples??[]).map(s=>s.metrics?.[key]).filter(Number.isFinite);
 const range=v=>v.length?{min:Math.min(...v),max:Math.max(...v)}:null;
 return {renderSoak: data.version===2&&data.kind==='browser'&&data.endedAt&&longest>=600&&clean?'PASS':'INCOMPLETE',longestContinuousRenderSeconds:longest,probeFrameCount:frames,ended:!!data.endedAt,errorCounters:errors,fps:range(values('fps')),p95FrameMs:range(values('p95FrameMs')),p99FrameMs:range(values('p99FrameMs')),heap:range((data.samples??[]).map(s=>s.heap).filter(Number.isFinite)),geometry:range(values('geometries')),textures:range(values('textures')),drawCalls:range(values('drawCalls')),final:end?.metrics??null,note:'Soak result only; manual functionality/console startup review and source hashes remain separate. RAF probe count is not renderer draw/frame count. No absolute memory leak claim.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){if(!process.argv[2])throw Error('Supply actual browser evidence JSON');const result=assess(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(result,null,2));if(result.renderSoak!=='PASS')process.exitCode=1;}
