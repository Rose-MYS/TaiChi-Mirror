// A deterministic panorama, redrawn only on resize.
export function landscape(canvas,w,h){
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')
 ctx.scale(w/1000,h/690)
 let seed=72
 function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
 const sky=ctx.createLinearGradient(0,0,0,690)
 for(const [u,c] of [[0,'#c5dedf'],[.28,'#e6f0ec'],[.56,'#fcf9ea'],[.72,'#ebf4ef'],[1,'#c1d9d5']])sky.addColorStop(u,c)
 ctx.fillStyle=sky;ctx.fillRect(0,0,1000,690)
 ctx.save();ctx.translate(774,175);ctx.scale(h*1000/(690*w),1)
 ctx.fillStyle='#eeac8188';ctx.beginPath();ctx.arc(0,0,56,0,Math.PI*2);ctx.fill()
 ctx.restore()
 for(let j=0;j<6;j++){
   const base=269+43*j
   const color=ctx.createLinearGradient(0,base-68,0,base+92)
   color.addColorStop(0,'rgba(58,119,125,'+(.12+j*.041)+')')
   color.addColorStop(1,'#eaf3ef00')
   ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,540)
   let e=0
   for(let x=0;x<=1000;x++){
     e=e*.92+rand()*3-1.5
     const t=x+j*191
     const y=base+Math.sin(.014*t)*38+Math.sin(.029*t)*14+Math.sin(t*.068)*3+e+140*Math.exp(-(((x-495)/236)**2))
     ctx.lineTo(x,y)
   }
   ctx.lineTo(1000,540);ctx.fill()
 }
 for(let i=0;i<225;i++){
   ctx.fillStyle=rand()<.7?'#ffffff47':'#8dafac26'
   ctx.fillRect(rand()*1000,472+rand()*62,rand()*81,rand()*1.8)
 }
 for(const [x,y,d] of [[696,159,1],[728,137,.7],[680,132,.55]]){
   ctx.save();ctx.translate(x,y);ctx.scale(d,d);ctx.fillStyle='#375b60b0'
   ctx.beginPath();ctx.moveTo(-18,-6);ctx.quadraticCurveTo(-4,-4,0,1);ctx.quadraticCurveTo(6,-7,17,-8);ctx.quadraticCurveTo(4,-4,1,4);ctx.fill();ctx.restore()
 }
}
export function compass(ctx,width,height,cam,a){
 const small=width<570,r=small?28:39
 const c=cam.getWorldDirection(new a.scene.position.constructor())
 const head=new a.scene.position.constructor(0,0,-1).transformDirection(a.joints.Chest.matrixWorld)
 const ang=v=>Math.atan2(-v.x,-v.z)
 ctx.save()
 ctx.translate(r+(small?16:30),height-r-(small?22:32))
 ctx.fillStyle='#ffffff9c';ctx.strokeStyle='#6b9895';ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fill();ctx.stroke()
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=(small?10:12)+'px Microsoft YaHei'
 ctx.fillStyle='#295954'
 for(let i=0;i<4;i++){
   const t=ang(c)-i*Math.PI/2
   ctx.fillText('前左右后'[[0,1,3,2][i]],(r-8)*Math.sin(t),-(r-8)*Math.cos(t))
 }
 ctx.rotate(ang(c)-ang(head));ctx.fillStyle='#bc5134'
 ctx.beginPath();ctx.moveTo(0,-r*.56);ctx.lineTo(6,8);ctx.lineTo(0,4);ctx.lineTo(-6,8);ctx.fill();ctx.restore()
}
