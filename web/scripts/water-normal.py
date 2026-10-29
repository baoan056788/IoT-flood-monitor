import pathlib,math,struct,zlib
# Deterministic small-scale water normal field. Original generated texture, no image sources.
n=256;raw=bytearray()
for y in range(n):
 raw.append(0)
 for x in range(n):
  u=x/n*math.tau;v=y/n*math.tau
  dx=.28*math.cos(u*5+math.sin(v*3))+.12*math.cos(u*13+v*7)
  dy=.23*math.cos(v*7+math.sin(u*2))+.1*math.cos(u*9-v*11)
  l=math.sqrt(dx*dx+dy*dy+1)
  raw.extend([round((dx/l*.5+.5)*255),round((dy/l*.5+.5)*255),round((1/l*.5+.5)*255)])
def chunk(tag,data):return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
pathlib.Path('public/assets/water-normal.png').write_bytes(png)
