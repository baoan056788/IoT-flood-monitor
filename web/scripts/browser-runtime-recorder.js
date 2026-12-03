// Read-only QA observer, started manually by the operator. Never changes telemetry.
export function startRecorder() {
 if(window.__iotRealRecorder)return window.__iotRealRecorder;
 const counts={consoleErrors:0,consoleWarnings:0,uncaughtErrors:0,unhandledRejections:0,contextLost:0,contextRestored:0,webglErrors:0};
 const started=performance.now(),samples=[],frameTimes=[],original={error:console.error,warn:console.warn};let previous=performance.now(),rafId,timer,stopped=false;
 const onError=()=>counts.uncaughtErrors++,onReject=()=>counts.unhandledRejections++,onLost=()=>counts.contextLost++,onRestore=()=>counts.contextRestored++;
 console.error=(...a)=>{counts.consoleErrors++;original.error.apply(console,a);};console.warn=(...a)=>{counts.consoleWarnings++;original.warn.apply(console,a);};
 addEventListener('error',onError);addEventListener('unhandledrejection',onReject);
 const canvas=document.querySelector('#scene canvas');canvas?.addEventListener('webglcontextlost',onLost);canvas?.addEventListener('webglcontextrestored',onRestore);
 const gl=canvas?.getContext('webgl2');
 const frame=now=>{if(stopped)return;frameTimes.push(now-previous);previous=now;rafId=requestAnimationFrame(frame);};rafId=requestAnimationFrame(frame);
 const data={version:2,kind:'browser',runId:Date.now(),startedAt:new Date().toISOString(),page:location.origin+location.pathname,samples,counts,notes:'Manual browser session; RAF count is probe count, HUD renderer progression separately recorded; errors counted since recorder start.'};
 const recorder={data,lastSave:'NOT_SAVED',async flush(){const r=await fetch('http://127.0.0.1:1883/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(!r.ok)throw Error('Evidence receiver HTTP '+r.status);recorder.lastSave=new Date().toISOString();return true;},async stop(){stopped=true;clearInterval(timer);cancelAnimationFrame(rafId);sample();data.endedAt=new Date().toISOString();await recorder.flush();console.error=original.error;console.warn=original.warn;removeEventListener('error',onError);removeEventListener('unhandledrejection',onReject);canvas?.removeEventListener('webglcontextlost',onLost);canvas?.removeEventListener('webglcontextrestored',onRestore);return data;}};
 function sample(){const now=performance.now(),sorted=frameTimes.splice(0).sort((a,b)=>a-b);let metrics=null;try{metrics=JSON.parse(document.querySelector('[data-metrics]')?.dataset.metrics||'null');}catch{}
 const codes=[];if(gl)for(let i=0;i<10;i++){const code=gl.getError();if(!code)break;codes.push(code);}counts.webglErrors+=codes.length;
 samples.push({at:new Date().toISOString(),elapsedMs:now-started,visibility:document.visibilityState,frameCount:sorted.length,p95FrameMs:sorted[Math.floor(sorted.length*.95)]??null,p99FrameMs:sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.99))]??null,heap:performance.memory?.usedJSHeapSize??null,metrics,webglErrorCodes:codes,counts:{...counts},mqtt:document.querySelector('#mqtt')?.textContent??null,liveSummary:document.querySelector('#live-summary')?.textContent??null});data.initial??=samples.at(-1);data.final=samples.at(-1);if(samples.length>400)samples.shift();data.elapsedMs=now-started;data.lastAt=new Date().toISOString();}
 timer=setInterval(()=>{sample();if(samples.length%5===0)recorder.flush().catch(()=>{recorder.lastSave='SAVE_FAILED';});},2000);
 window.__iotRealRecorder=recorder;recorder.flush().catch(()=>{recorder.lastSave='SAVE_FAILED';});return recorder;
}
if(window.parent===window)startRecorder();
