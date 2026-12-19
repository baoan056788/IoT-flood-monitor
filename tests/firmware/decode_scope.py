"""Decode 9600-baud 8N1 TX from Wokwi Logic Analyzer D1, falling triggers from D0."""
from pathlib import Path
from bisect import bisect_right
from statistics import median
import csv, sys
file=Path(sys.argv[1])
lines=file.read_text('ascii').splitlines()
assert '$timescale 1ns $end' in lines
assert any('! Trigger' in line for line in lines)
assert any('" UART' in line for line in lines)
now=0
pins={}
for line in lines:
    if line.startswith('#'): now=int(line[1:])
    elif len(line)==2 and line[0] in '01':
        pins.setdefault(line[1],[]).append((now,int(line[0])))
def state(pin,when):
    values=pins.get(pin,[])
    idx=bisect_right(values,(when,2))-1
    return values[idx][1] if idx>=0 else None
bit=1e9/9600
pulses=[(t,t1-t) for (t,b),(t1,b1) in zip(pins['!'],pins['!'][1:]) if t>0 and b==0 and b1==1]
starts=[t for t,dt in pulses]
rows=[]
skip=0
for t,b in pins['"']:
    if b or t<skip:continue
    skip=t+39.7*bit
    packet=[]
    for k in range(4):
        values=[state('"',t+(10*k+i+.5)*bit) for i in range(10)]
        if values[0]!=0 or values[-1]!=1:break
        packet.append(sum(v<<i for i,v in enumerate(values[1:-1])))
    pos=bisect_right(starts,t)-1
    if pos<0:continue
    trig,width=pulses[pos]
    valid=len(packet)==4 and packet[0]==255 and sum(packet[:3])%256==packet[3]
    rows.append(dict(triggerNs=trig,lowUs=width/1000,firstBitNs=t,latencyMs=(t-trig)/1e6,
                     uartHex=bytes(packet).hex(' ').upper(),checksum=valid if len(packet)==4 else None,
                     distanceCm=256*packet[1]+packet[2] if valid else None,
                     lowOKactiveLow=state('&',t),highWetActiveLow=state("'",t),relayPinAtFirstBit=state('(',t)))
with file.with_suffix('.csv').open('w',newline='',encoding='utf8') as f:
    wr=csv.DictWriter(f,fieldnames=rows[0].keys(),lineterminator='\n')
    wr.writeheader()
    wr.writerows(rows)
print('triggers',len(starts),'median period ms',median(b-a for a,b in zip(starts,starts[1:]))/1e6)
print('pulse width us min median max',min(dt for t,dt in pulses)/1e3,median(dt for t,dt in pulses)/1e3,max(dt for t,dt in pulses)/1e3)
print('decoded',len(rows),'bad checksum',sum(r['checksum'] is False for r in rows),'incomplete',sum(r['checksum'] is None for r in rows),'latency ms',median(r['latencyMs'] for r in rows))
