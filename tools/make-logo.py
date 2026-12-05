# Regenerates public/logo/*.svg (pixel-art logo). Run from public/logo: python3 ../../tools/make-logo.py
import math
N=27; cx=cy=13
g={}
def put(x,y,c):
    if 0<=x<N and 0<=y<N: g[(x,y)]=c
for y in range(N):
    for x in range(N):
        d=math.hypot(x-cx,y-cy)
        if 8.3<=d<=10.2: put(x,y,'ring')
        if 3.6<=d<=4.6: put(x,y,'inner')
for k in range(3):
    for w in (0,1):
        put(cx-1+w,k,'ring'); put(cx-1+w,N-1-k,'ring'); put(k,cy-1+w,'ring'); put(N-1-k,cy-1+w,'ring')
for dx in (-1,0,1):
    for dy in (-1,0,1): put(cx+dx,cy+dy,'dot')
for x,y in [(16,10),(18,8),(20,6)]: put(x,y,'arc')
for y,x0,x1 in [(1,23,23),(2,22,24),(3,21,25),(4,20,26)]:
    for x in range(x0,x1+1): put(x,y,'node')
PAL={'dark':{'ring':'#ffffff','inner':'#2de2e6','dot':'#ffb020','arc':'#ffb020','node':'#ffb020','txt':'#ffffff','sub':'#2de2e6','bg':'#070b16'},
     'light':{'ring':'#000000','inner':'#000000','dot':'#000000','arc':'#000000','node':'#000000','txt':'#000000','sub':'#000000','bg':'#ffffff'},
     'game':{'ring':'#2de2e6','inner':'#8fefff','dot':'#ffb020','arc':'#ffb020','node':'#ffb020','txt':'#2de2e6','sub':'#ffb020','bg':None}}
def rects(cells,ox,oy,s,col):
    return ''.join(f'<rect x="{ox+x*s}" y="{oy+y*s}" width="{s}" height="{s}" fill="{col(c)}"/>' for (x,y),c in sorted(cells.items(),key=lambda k:(k[0][1],k[0][0])))
F={'T':['11111','00100','00100','00100','00100','00100','00100'],
'H':['10001','10001','10001','11111','10001','10001','10001'],
'R':['11110','10001','10001','11110','10100','10010','10001'],
'E':['11111','10000','10000','11110','10000','10000','11111'],
'A':['01110','10001','10001','11111','10001','10001','10001'],
'S':['01111','10000','10000','01110','00001','00001','11110'],
'C':['01111','10000','10000','10000','10000','10000','01111'],
'O':['01110','10001','10001','10001','10001','10001','01110'],
'P':['11110','10001','10001','11110','10000','10000','10000'],
'K':['10001','10010','10100','11000','10100','10010','10001'],
'I':['111','010','010','010','010','010','111'],
'.':['0','0','0','0','0','0','1'],' ':['00','00','00','00','00','00','00']}
def text(s,ox,oy,px,fill,gap=1):
    out='';x=0
    for ch in s:
        gl=F[ch]
        for r,row in enumerate(gl):
            for c,v in enumerate(row):
                if v=='1': out+=f'<rect x="{ox+(x+c)*px}" y="{oy+r*px}" width="{px}" height="{px}" fill="{fill}"/>'
        x+=len(gl[0])+gap
    return out,x*px
def svg(name,w,h,body,bg):
    b=f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    open(name,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" shape-rendering="crispEdges" role="img" aria-label="ThreatScope">{b}{body}</svg>')
for key,out in [('dark','dark'),('light','light')]:
    p=PAL[key]; col=lambda c:p[c]
    s=6
    svg(f'icon-{out}.svg',N*s+20,N*s+20,rects(g,10,10,s,col),p['bg'])
    m=rects(g,12,12,s,col)
    t1,w1=text('THREATSCOPE',12+N*s+22,40,6,p['txt'])
    t2,w2=text('SEE THE ATTACK. STOP IT.',12+N*s+22,104,2,p['sub'])
    W=12+N*s+22+max(w1,w2)+14
    svg(f'logo-{out}.svg',W,N*s+24,m+t1+t2,p['bg'])
p=PAL['game']; svg('mark.svg',N*6,N*6,rects(g,0,0,6,lambda c:p[c]),None)
