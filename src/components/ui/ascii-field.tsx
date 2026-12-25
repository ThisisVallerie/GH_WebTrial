"use client";

import { useEffect, useRef } from "react";
import { garudaCharacters, garudaGrid } from "@/lib/garuda-ascii";
import { createFlow } from "./ascii-flow";

type AsciiFieldProps = {
  colors?: [string, string, string];
  characters?: string;
  className?: string;
};

// Canvas adaptation of @reacthive's ASCII Fluid Field. Store only the cells
// touched by the brush, so a larger screen doesn't require a larger simulation.
type Glyph = { x:number; y:number; vx:number; vy:number; weight:number; seed:number };

export function AsciiField({
  colors = ["#a32235", "#ff4940", "#ffb5a1"],
  characters = garudaCharacters,
  className = "",
}: AsciiFieldProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const gpu = useRef<HTMLCanvasElement>(null);
  const [dim, red, bright] = colors;

  useEffect(() => {
    const canvas = ref.current!;
    const page = canvas.parentElement!;
    const hero = page.querySelector<HTMLElement>("[data-flight-hero]") ?? canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx || !characters) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const overlay = gpu.current!;
    let flow = createFlow(overlay,characters,[dim,red,bright]);
    let prev: {x:number; y:number} | null = null;
    let fadeUntil = 0, speed = 0;
    const grid = new Map<number, Glyph>();
    let pointer: {x:number; y:number; active:boolean} | null = null;
    let raf = 0, last = 0, moved = 0;
    let cell = 1;

    const clear = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      pointer = null;
      prev = null;
      speed = 0;
      flow?.clear();
      grid.clear();
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    };
    const resize = () => {
      clear();
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const grid = garudaGrid(hero.clientWidth,hero.clientHeight);
      cell = Math.max(1,grid.unit);
      ctx.font = grid.font;
      flow?.resize(canvas.clientWidth,canvas.clientHeight,cell,grid.font,scale);
    };

    const draw = (now:number) => {
      const dt = Math.min(64, Math.max(0, now-last));
      last = now;
      if(flow && pointer) {
        const {x,y,active} = pointer;
        const start = prev ?? pointer;
        const travel = Math.hypot(x-start.x,y-start.y);
        speed = Math.max(speed*Math.exp(-dt/120),Math.min(1,travel/Math.max(1,dt)));
        const radius = Math.min(48,cell*(3.5+speed*1.4));
        flow.draw(now,dt,x,y,start.x,start.y,radius,speed,active);
        prev = pointer;
        if(active || now<fadeUntil) raf=requestAnimationFrame(draw);
        else clear();
        return;
      }
      const decay = Math.exp(-dt/445);
      const drag = Math.exp(-dt/180);
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      for (const [key, g] of grid) {
        const distance = pointer ? Math.hypot(g.x-pointer.x, g.y-pointer.y) : 0;
        const near = pointer?.active ? Math.max(0,1-distance/(cell*3.1)) : 0;
        g.weight = Math.max(g.weight*decay,near**1.5);
        if (g.weight < .035) {
          grid.delete(key);
          continue;
        }
        const flow = Math.sin(g.y*.037 + now*.003 + g.x*.013);
        const driftTime = near>0 ? 0 : dt*.001;
        g.x += (g.vx + flow*12)*driftTime;
        g.y += (g.vy - 10 + flow*8)*driftTime;
        g.vx *= drag;
        g.vy *= drag;
        const light = g.weight * (.62+.38*Math.exp(-distance/(cell*9)));
        const phase = Math.floor(now/260 + g.seed*4);
        const index = (Math.floor(g.seed*1531) + phase*7) % characters.length;
        ctx.globalAlpha = Math.min(1,light*1.35);
        ctx.fillStyle = light>.65 ? bright : light>.22 ? red : dim;
        ctx.fillText(characters[index], (Math.floor(g.x/cell)+.5)*cell, (Math.floor(g.y/cell)+.5)*cell);
      }
      raf = grid.size ? requestAnimationFrame(draw) : 0;
    };

    const move = (event:PointerEvent) => {
      if (motion.matches) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX-rect.left, y = event.clientY-rect.top;
      const now = performance.now();
      const start = pointer && now-moved<160 ? pointer : {x,y};
      const dx = x-start.x, dy = y-start.y;
      const length = Math.hypot(dx,dy);
      const speed = Math.min(1,length/Math.max(1,now-moved));
      moved = now;
      pointer = {x,y,active:true};
      if(flow) {
        if(!raf) {
          last = now;
          raf = requestAnimationFrame(draw);
        }
        return;
      }
      const radius = Math.min(48,cell*(3.5+speed*1.4));
      // Stamp along the segment so fast pointer motion leaves no gaps.
      const steps = Math.max(1,Math.ceil(length/(cell*1.5)));
      for(let n=1;n<=steps;n++){
        const cx = start.x+dx*n/steps, cy = start.y+dy*n/steps;
        for(let j=Math.floor((cy-radius)/cell);j<=(cy+radius)/cell;j++){
          for(let i=Math.floor((cx-radius)/cell);i<=(cx+radius)/cell;i++){
            const px = (i+.5)*cell, py = (j+.5)*cell;
            const d = Math.hypot(px-cx,py-cy)/radius;
            if(d>=1) continue;
            const key = j*65536+i;
            const seed = Math.abs(Math.sin(key*12.9898)*43758.5453)%1;
            if(seed<.18+d*.22) continue;
            const weight = (1-d*d)**2;
            if((grid.get(key)?.weight ?? 0)>weight) continue;
            const drift = 54*speed/Math.max(1,length);
            grid.set(key,{x:px,y:py,weight,seed,
              vx:dx*drift+(seed-.5)*35, vy:dy*drift+Math.cos(i*.5)*23});
          }
        }
      }
      if(!raf) {
        last = now;
        raf = requestAnimationFrame(draw);
      }
    };
    const leave = () => {
      if(!pointer?.active) return;
      if(pointer) pointer.active = false;
      prev = null;
      fadeUntil = performance.now()+1650;
      moved = -Infinity;
    };
    const lost = () => {
      flow?.destroy();
      flow = null;
      clear();
    };
    overlay.addEventListener("webglcontextlost",lost);
    const release = (e:PointerEvent) => { if(e.pointerType!=="mouse") leave(); };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    observer.observe(hero);
    resize();
    page.addEventListener("pointermove",move);
    page.addEventListener("pointerdown",move);
    page.addEventListener("pointerleave",leave);
    page.addEventListener("pointercancel",leave);
    page.addEventListener("pointerup",release);
    window.addEventListener("scroll",leave);
    window.addEventListener("blur",leave);
    motion.addEventListener("change",clear);
    return () => {
      clear();
      overlay.removeEventListener("webglcontextlost",lost);
      flow?.destroy();
      observer.disconnect();
      page.removeEventListener("pointermove",move);
      page.removeEventListener("pointerdown",move);
      page.removeEventListener("pointerleave",leave);
      page.removeEventListener("pointercancel",leave);
      page.removeEventListener("pointerup",release);
      window.removeEventListener("scroll",leave);
      window.removeEventListener("blur",leave);
      motion.removeEventListener("change",clear);
    };
  }, [dim,red,bright,characters]);

  const layer = `pointer-events-none fixed inset-0 z-10 h-full w-full mix-blend-screen ${className}`;
  return <>
    <canvas ref={ref} aria-hidden="true" className={layer}/>
    <canvas ref={gpu} aria-hidden="true" className={layer}/>
  </>;
}
