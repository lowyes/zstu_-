// Independent sheets of paper viewed across the spine. Coordinates match the book artwork.
(() => {
  const mounted = new WeakMap();
  const tau = Math.PI * 2;

  // A puff travels along the leaf before its tip settles back on the stack.
  function gust(phase) {
    return Math.exp(3.2 * (Math.cos(phase * tau) - 1));
  }

  function sheet(ctx, seconds, side, layer) {
    const right = side > 0;
    const t = seconds / (right ? 6.8 : 7.1) - (right ? .14 : .52) - layer * .058;
    const lift = (.74 + .22 * Math.sin(.92 * seconds + side)) * gust(t);
    const flutter = gust(t - .23) * Math.sin(t * 22);
    const length = 856 - layer * 17 + (right ? 22 : -5);
    const X = 791 + side * 3, Y = 843;
    const samples = 44, far = [], near = [];
    let x = X, y = Y;

    // Integrate the local tangent instead of stretching the image. The spine is
    // fixed, each segment keeps its length, and the tip catches the most air.
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      if (i) {
        const p = u - .5 / samples;
        const resting = .815 - .65*p + .27*Math.exp(-8*p)
          + .105*Math.cos(tau * (p - .68)) + layer*.034 + (right ? -.077 : -.004);
        const bend = p * ((.29 + layer*.1) * lift + .077 * flutter
          + .036 * Math.sin(seconds*2.4 - p*5 + side) + .12 * lift * Math.sin(p*7 - t*8));
        x += side * Math.cos(resting + bend) * length/samples;
        y -= Math.sin(resting + bend) * length/samples;
      }
      const width = (1-u) * (55 - 24*Math.sin(u*4.4) + 16*lift*Math.sin(u*5));
      far.push([x,y]);
      near.push([x + side * width * (.04 + .22 * Math.sin(u*5)), y + width]);
    }

    function rail(fraction, reverse = false, join = false) {
      for (let j = 0; j <= samples; j++) {
        const i = reverse ? samples-j : j;
        const [a,b] = far[i], [c,d] = near[i];
        const px = a+(c-a)*fraction, py = b+(d-b)*fraction;
        if (j || join) ctx.lineTo(px,py);
        else ctx.moveTo(px,py);
      }
    }
    function paperGradient(stops) {
      const grad = ctx.createLinearGradient(X,Y,x,y);
      for (const [pos,val] of stops) grad.addColorStop(pos,val);
      return grad;
    }
    ctx.globalAlpha = .57 + .41 * lift;
    ctx.beginPath();
    rail(0);
    rail(1,true,true);
    ctx.closePath();
    ctx.fillStyle = paperGradient([[0,'#dfdeec00'],[.16,'#e2e3efd8'],[.39,'#fcf8f1'],
      [.67 - .1 * lift,layer === 1 ? '#dadce8' : '#f4f1ee'],[.86,'#fffdf6'],[1,'#fff9ef']]);
    ctx.fill();

    // The curved underside picks up cooler light and a thin warm rim.
    const shade = paperGradient([[0,'#51567800'],[.27,'#464b6d20'],[.6,'#787c9c1e'],[1,'#9e714510']]);
    for (const f of [.45,.74,.90]) {
      ctx.beginPath();
      rail(f);
      rail(1,true,true);
      ctx.fillStyle = shade;
      ctx.fill();
    }
    const shine = paperGradient([[0,'#ffffff00'],[.3,'#fffefd'],[.8,'#ffffff'],[1,'#fffefa']]);
    for (const f of [0,.07,.22,.94]) {
      ctx.beginPath();
      rail(f);
      ctx.lineWidth = f ? .55 : 1.8;
      ctx.strokeStyle = shine;
      ctx.stroke();
    }
  }

  window.mountBookBreeze = canvas => {
    if (!canvas || mounted.has(canvas)) return mounted.get(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, last = 0, elapsed = 0, visible = false;
    function draw(now) {
      if (!canvas.isConnected) return dispose();
      frame = requestAnimationFrame(draw);
      if (now-last < 1000/60 - 1) return;
      if (last) elapsed += Math.min(now-last, 80)/1000;
      last = now;
      ctx.clearRect(0, 0, 1586, 992);
      for (const side of [-1,1]) {
        for (let i = 2; i >= 0; i--) sheet(ctx,elapsed,side,i);
      }
    }
    function update() {
      if (!canvas.isConnected) return dispose();
      if (visible && !document.hidden && !motion.matches) {
        if (!frame) frame = requestAnimationFrame(draw);
      } else {
        cancelAnimationFrame(frame);
        frame = last = 0;
        if (motion.matches) ctx.clearRect(0,0,1586,992);
      }
    }
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    const size = new ResizeObserver(([entry]) => {
      const {width,height} = entry.contentRect;
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2400/width);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(canvas.width / 1586,0,0,canvas.height / 992,0,0);
    });
    const removal = new MutationObserver(() => {
      if (!canvas.isConnected) dispose();
    });
    function dispose() {
      cancelAnimationFrame(frame);
      removal.disconnect();
      view.disconnect();
      size.disconnect();
      motion.removeEventListener('change',update);
      document.removeEventListener('visibilitychange',update);
      mounted.delete(canvas);
    }
    for (let p = canvas.parentElement; p; p = p.parentElement) {
      removal.observe(p,{childList:true});
    }
    view.observe(canvas);
    size.observe(canvas);
    motion.addEventListener('change',update);
    document.addEventListener('visibilitychange',update);
    mounted.set(canvas,dispose);
    return dispose;
  };
})();

