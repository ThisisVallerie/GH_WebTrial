"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import poses from "./flight.json";
import styles from "./hero.module.css";
import { garudaCharacters, garudaGrid } from "@/lib/garuda-ascii";

// The supplied clip repeats every 25 frames at 12 fps. Keep the grid
// stationary so each glyph can settle independently as the wings pass.
const frames = poses.map(rows => {
  const points: {x:number; y:number; index:number}[] = [];
  rows.forEach((row,y) => {
    for (let x=0; x<row.length; x++) {
      if (row[x] !== "#") continue;
      points.push({x,y,index:y*46+x});
    }
  });
  return {
    points,
    left: Math.min(...points.map(p=>p.x)),
    right: Math.max(...points.map(p=>p.x)),
    top: points[0].y,
    bottom: points[points.length-1].y,
  };
});

export default function Flight() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused,setPaused] = useState(false);
  const stopped = useRef(false);

  useEffect(()=>{
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      stopped.current = motion.matches;
      setPaused(stopped.current);
    };
    syncMotion();
    motion.addEventListener("change",syncMotion);

    const cells = Array.from({length:46*68},(_, index)=>({
      x:0, y:0, vx:0, vy:0, heat:0, symbol:"", change:0, seen:0,
      variation: Math.sin(index*78.233),
    }));
    const reds = ["#8e2631","#ac3039","#c63b42","#db4046","#ee4949","#ff6058","#ff8071","#ffb2a1"];
    let width=0, height=0, mx=-999, my=-999;
    let tick=0, previous=0, elapsed=0;
    const resize = () => {
      const scale = Math.min(devicePixelRatio,2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width*scale;
      canvas.height = height*scale;
      ctx.setTransform(scale,0,0,scale,0,0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const move = (e:PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mx=e.clientX-rect.left;
      my=e.clientY-rect.top;
    };
    const leave = () => { mx=my=-999; };
    const release = (e:PointerEvent) => { if(e.pointerType!=="mouse") leave(); };
    canvas.addEventListener("pointermove",move);
    canvas.addEventListener("pointerdown",move);
    canvas.addEventListener("pointerleave",leave);
    canvas.addEventListener("pointercancel",leave);
    canvas.addEventListener("pointerup",release);

    function draw(now:number) {
      tick=requestAnimationFrame(draw);
      const dt=Math.min(33,now-previous);
      previous=now;
      if (!stopped.current) elapsed+=dt;
      const id=(15+Math.floor(elapsed*.012))%frames.length;
      const frame=frames[id];
      const { mobile, unit, font } = garudaGrid(width,height);
      const ox=(mobile?width*.5:width*.255)-22*unit;
      const oy=(mobile?height*.405:height*.52)-34*unit;
      const x=ox+(frame.left-1.4)*unit, y=oy+(frame.top-1.4)*unit;
      const w=(frame.right-frame.left+2.8)*unit, h=(frame.bottom-frame.top+2.8)*unit;

      ctx.clearRect(0,0,width,height);
      ctx.lineWidth=.65;
      ctx.strokeStyle="#f1908c22";
      ctx.beginPath();
      for(const a of [x,x+w]){ctx.moveTo(a,0);ctx.lineTo(a,height)}
      for(const b of [y,y+h]){ctx.moveTo(0,b);ctx.lineTo(width,b)}
      ctx.stroke();
      ctx.strokeStyle="#f1908c68";
      ctx.strokeRect(x,y,w,h);
      ctx.fillStyle="#f1908cb0";
      for(const a of [x,x+w]) for(const b of [y,y+h]) ctx.fillRect(a-1.5,b-1.5,3,3);
      ctx.font="11px monospace";
      ctx.textAlign="left";
      ctx.fillText("GARUDA_01",x+1,y-9);
      ctx.textAlign="center";
      ctx.textBaseline="middle";
      ctx.font=font;
      const radius=Math.max(34,unit*4.6);
      const lightRadius=radius*2.65;
      const step=dt/16.67;
      const damping=Math.pow(.68,step);
      const cooling=Math.exp(-dt/230);
      ctx.shadowColor="#ff291fa8";
      const symbols=garudaCharacters;
      for(const p of frame.points){
        const px=ox+p.x*unit, py=oy+p.y*unit;
        const cell=cells[p.index];
        // A returning wing should never replay a previous hover.
        if (now-cell.seen>75) {
          cell.x=cell.y=cell.vx=cell.vy=cell.heat=0;
        }
        cell.seen=now;
        const dx=px-mx, dy=py-my;
        const distance=Math.hypot(dx,dy);
        const proximity=Math.max(0,1-distance/radius);
        // The light reaches past the smaller displacement zone.
        const light=Math.max(0,1-distance/lightRadius);
        const angle=Math.atan2(dy,dx)+cell.variation*.32*proximity;
        // The center clears quickly. Uneven radial targets soften the rim.
        const push=motion.matches ? 0 : radius*proximity**2*(.45+.095*cell.variation);
        cell.vx=(cell.vx+(Math.cos(angle)*push-cell.x)*.22*step)*damping;
        cell.vy=(cell.vy+(Math.sin(angle)*push-cell.y)*.22*step)*damping;
        cell.x+=cell.vx*step;
        cell.y+=cell.vy*step;
        cell.heat=Math.max(light*light*(3-2*light),cell.heat*cooling);
        if(proximity>.2 && now>cell.change && !motion.matches){
          cell.symbol=symbols[Math.floor(Math.random()*symbols.length)];
          cell.change=now+65+Math.random()*60;
        }
        const seed=(p.index*13+p.y*Math.floor(p.x))%11;
        const base=seed<2 ? 0 : seed<7 ? 1 : 2;
        ctx.fillStyle=reds[Math.min(7,base+Math.round(cell.heat*5))];
        ctx.shadowBlur=cell.heat>.16 ? unit*cell.heat*.85 : 0;
        const scramble=now<cell.change && cell.symbol && !motion.matches;
        ctx.fillText(scramble ? cell.symbol : "2+*#/2e#*+2"[seed],px+cell.x,py+cell.y);
      }
      ctx.shadowBlur=0;
      ctx.textBaseline="alphabetic";
    }
    tick=requestAnimationFrame(draw);
    return ()=>{
      cancelAnimationFrame(tick);
      observer.disconnect();
      motion.removeEventListener("change",syncMotion);
      canvas.removeEventListener("pointermove",move);
      canvas.removeEventListener("pointerdown",move);
      canvas.removeEventListener("pointerleave",leave);
      canvas.removeEventListener("pointercancel",leave);
      canvas.removeEventListener("pointerup",release);
    };
  },[]);
  return <>
    <canvas className={styles.canvas} ref={ref} aria-hidden="true" />
    <button className={styles.pause} onClick={()=>{
      stopped.current=!stopped.current;
      setPaused(stopped.current);
    }}>
      {paused ? <Play size={14}/> : <Pause size={14}/>}
      {paused ? "Play flight" : "Pause flight"}
    </button>
  </>;
}

