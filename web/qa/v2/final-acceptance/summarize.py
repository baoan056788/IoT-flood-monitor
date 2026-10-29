import json,statistics,pathlib
p=pathlib.Path('qa/v2/final-acceptance');a=json.loads((p/'session-10min.json').read_text())
def overview(s):return abs(s['camera'][0]+13.5)<.1 and abs(s['camera'][2]-22)<.1 and abs(s['pixelRatio']-1)<.01
rows=[]
for state in ['dry','rain','pump']:
 for q in ['high','medium']:
  b=[s for s in a if s['elapsedSeconds']>20 and s['quality']==q and overview(s) and ((state=='dry' and not s['rain'] and not s['explain'] and not s['xray'] and s['level']==10)or(state=='rain' and s['rain'] and not s['pump'] and not s['explain'])or(state=='pump' and s['pump'] and s['flow']>0 and s['xray'] and s['explain']))]
  rows.append(dict(state=state,quality=q,samples=len(b),meanFPS=round(statistics.mean(s['fps']for s in b),2)if b else None,meanP99ms=round(statistics.mean(s['p99FrameMs']for s in b),2)if b else None,triangles=round(statistics.mean(s['triangles']for s in b))if b else None,drawCalls=round(statistics.mean(s['drawCalls']for s in b))if b else None))
summary={'durationSeconds':a[-1]['elapsedSeconds'],'rows':rows,'memory':{'initialHeap':a[10]['heapUsed'],'finalHeap':a[-1]['heapUsed'],'minHeap':min(s['heapUsed']for s in a[10:]),'maxHeap':max(s['heapUsed']for s in a[10:]),'initialGeometries':a[10]['geometries'],'finalGeometries':a[-1]['geometries'],'textures':a[-1]['textures']}}
(p/'summary.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
