'use strict';
handlers.visitZhi = () => {
  chatCtx=null; prefill=''; bookScope=''; go('ai');
  if(matchMedia('(pointer:fine)').matches) $('#askText')?.focus({preventScroll:true});
};

// Work in the original campus.png coordinates. The face, body, pencil and clouds
// stay on one fixed layer. Only the outlined parts of that same picture move.
(() => {
  const width=916, height=472;
  const pic=document.createElement('img');
  const clamp=x=>Math.max(0, Math.min(1,x));
  const {sin,PI}=Math;
  function layer(w,h,source=false){
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    return c.getContext('2d',{willReadFrequently:source||w!==width||h!==height});
  }
  function prepare(){
    const bg=layer(width,height,true);
    bg.drawImage(pic,0,0);
    const pixels=bg.getImageData(0,0,width,height).data;
    function sample(x,y){
      const n=(y*width+x)*4;
      return 'rgb('+pixels[n]+','+pixels[n+1]+','+pixels[n+2]+')';
    }
    // Draw the narrow bits of sky and the light trail revealed behind each part.
    function sprite(x,y,w,h,outline,behind){
      const path=new Path2D(outline), frame=layer(w,h);
      frame.translate(-x,-y);
      frame.fillStyle=frame.createPattern(pic,'no-repeat');
      frame.fill(path);
      bg.save();
      const mask=new Path2D(path);
      bg.lineJoin='round'; bg.lineWidth=5;
      if(behind==='arm'){
        // A small crescent of cheek and shoulder is visible behind the waving arm.
        const sky=bg.createLinearGradient(0,211,0,292);
        sky.addColorStop(0,sample(623,211));sky.addColorStop(1,sample(623,292));
        bg.fillStyle=bg.strokeStyle=sky;
        bg.save();
        bg.clip(new Path2D('M591.5 208 L588 231 L555 268 L555 300 L626 300 L626 208Z'));
        bg.fill(mask);bg.lineWidth=4.1;bg.stroke(mask);
        bg.restore();
        const cheek=bg.createLinearGradient(570,223,582,248);
        cheek.addColorStop(0,'#cecadb');cheek.addColorStop(.72,'#dbcac7');cheek.addColorStop(1,'#c4aeaa');
        bg.fillStyle=cheek;
        bg.fill(new Path2D('M534 265 Q554 240 570 220 Q582 214 592 214 Q588 246 545 268 L534 268Z'));
        const shoulder=bg.createLinearGradient(538,268,565,294);
        shoulder.addColorStop(0,'#d4beba');shoulder.addColorStop(.36,'#e5dce3');shoulder.addColorStop(1,'#c4d1ef');
        bg.fillStyle=shoulder;
        bg.fill(new Path2D('M533 265 Q555 256 567 294 L548 295Z'));
      }else{
        const g=bg.createLinearGradient(0,y,0,y+h);
        for(const t of [0,1]){
          const top=Math.round(y+t*h);
          g.addColorStop(t,sample(x+Math.round(w/2),top));
        }
        bg.fillStyle=bg.strokeStyle=g;
        bg.save();bg.shadowColor=sample(x,y+Math.round(h/2));bg.shadowBlur=5;
        bg.fill(mask);bg.stroke(mask);bg.restore();
        if(behind==='book'){
          bg.clip(mask);bg.strokeStyle='#fffffff0';bg.lineWidth=2.1;
          bg.shadowColor='white';bg.shadowBlur=7;
          bg.stroke(new Path2D('M151 266 C94 293 88 317 148 331'));
        }
      }
      bg.restore();
      return (ctx,cx,cy,dx=0,dy=0,angle=0,k=1,alpha=1)=>{
        ctx.save();ctx.translate(cx+dx,cy+dy);ctx.rotate(angle);ctx.scale(k,k);
        ctx.globalAlpha=alpha;ctx.drawImage(frame.canvas,x-cx,y-cy);ctx.restore();
      };
    }
    const arm=sprite(530,210,86,84,'M534.4 264.8 C542 257 552 248 561 234 C570 220 579 213.6 590 215.5 C609 217.5 616.4 236.3 606.2 252.6 C595.4 269 575.5 285.6 562 288.3 C552.6 290.3 538.7 279.6 534.4 264.8Z','arm');
    const book=sprite(150,120,127,105,'M157 160 Q155 144 171 139 L221 126.5 Q224 126 227 130 L270.7 176 L270 179 L265 182 L265 194 L269 199 L268 202 L215 217 Q207 220 202 215 L158 166Z');
    const open=sprite(41,259,125,87,'M45 296 L55 286 L54 280 Q73 271 93 279 Q104 264 126 265 L159 305 L157 310 L162 316 L161 319 L130 328 Q126 334 117 333 L81 342 L45 298Z','book');
    const plane=sprite(727,74,128,90,'M734 106 L848 78.7 Q851 79 849 82 L808 148.7 Q807 150.5 804 149 L791 140 L766 158 Q763 160 763 156 L759 121 L734 109Z');
    function spark(x,y,r){
      const edge=r+3;
      return sprite(x-r-5,y-r-5,2*r+10,2*r+10,
        `M${x} ${y-edge} l${edge} ${edge} l-${edge} ${edge} l-${edge} -${edge}Z`);
    }
    const lights=[spark(313,95,24),spark(108,219,19),spark(750,294,23)];
    return function draw(ctx,t,start){
      const narrow=clamp((width-ctx.canvas.width)/380);
      ctx.save();ctx.translate((ctx.canvas.width-width)/2,0);
      ctx.drawImage(bg.canvas,0,0);
      const u=t*2*PI/6700;
      const progress=clamp((t-start)/1790);
      const wave=sin(PI*progress)**1.5 * sin(4*PI*progress);
      arm(ctx,556,266,0,0,wave*.305);
      book(ctx,214,173,88*narrow+3*sin(2*u),-23*narrow-7*sin(u),.058*sin(u),1-.43*narrow);
      open(ctx,103,304,171*narrow+3.5*sin(u),-34*narrow+6*sin(2*u),-.048*sin(2*u),1-.44*narrow);
      plane(ctx,791,119,-139*narrow+12*sin(u),-13*narrow-8*sin(u)+3*sin(2*u),.066*sin(u),1-.35*narrow);
      [[313,95,22,-26],[108,219,178,-7],[750,294,-100,-3]].forEach(([x,y,dx,dy],i)=>{
        const shimmer=sin(2*u+i*2.08);
        lights[i](ctx,x,y,dx*narrow,dy*narrow+2.2*shimmer,.09*shimmer,(1-.24*narrow)*(1+.09*shimmer),.92+.08*shimmer);
      });
      ctx.restore();
    };
  }
  let artwork,stage,dispose;
  async function mount(target){
    if(!pic.src)pic.src='/static/campus.webp';
    await pic.decode();
    if(!target.isConnected||target!==stage)return;
    artwork=artwork||prepare();
    const ctx=layer(width,height), still=matchMedia('(prefers-reduced-motion: reduce)');
    const button=target.closest('button');
    let raf=0,t=0,start=0,prev=0,visible=false;
    function frame(now){
      raf=requestAnimationFrame(frame);
      if(now-prev<1000/32)return;
      t+=Math.min(now-prev,75);prev=now;
      if(t-start>=6700)start+=6700;
      artwork(ctx,t,start);
    }
    function play(){
      const run=visible&&!document.hidden&&!still.matches;
      if(run&&!raf){prev=performance.now();raf=requestAnimationFrame(frame)}
      if(!run&&raf){cancelAnimationFrame(raf);raf=0}
      if(still.matches)artwork(ctx,0,0);
    }
    function resize(){
      const rect=target.getBoundingClientRect();
      if(!rect.height)return;
      ctx.canvas.width=Math.round(Math.max(532,Math.min(width,height*rect.width/rect.height))/2)*2;
      artwork(ctx,still.matches?0:t,start);
    }
    function greet(){if(t-start>1850)start=t}
    const resizeObserver=new ResizeObserver(resize);
    const view=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;play()});
    resize();target.replaceChildren(ctx.canvas);target.classList.add('ready');
    resizeObserver.observe(target);view.observe(target);
    button.addEventListener('pointerenter',greet);
    button.addEventListener('focus',greet);
    document.addEventListener('visibilitychange',play);
    still.addEventListener('change',play);
    dispose=()=>{
      cancelAnimationFrame(raf);view.disconnect();resizeObserver.disconnect();
      button.removeEventListener('pointerenter',greet);button.removeEventListener('focus',greet);
      document.removeEventListener('visibilitychange',play);still.removeEventListener('change',play);
    };
  }
  function update(){
    const next=$('.pet-stage');
    if(next===stage)return;
    if(dispose){dispose();dispose=null}
    stage=next;
    if(stage)mount(stage).catch(()=>{}); // campus.png remains the clickable CSS fallback.
  }
  new MutationObserver(update).observe(main,{childList:true});update();
})();
