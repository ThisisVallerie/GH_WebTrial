import { AsciiField } from "@/components/ui/ascii-field";
import { ArrowDown, ArrowDownRight, ArrowUp, Plus } from "lucide-react";
import Flight from "./flight";
import Countdown from "./countdown";
import s from "./hero.module.css";

export const metadata = {
  title: "Garuda Hacks",
  description: "A hackathon for builders across Southeast Asia.",
};

const stages = [
  ["Find your crew", "Meet designers, developers and first-time hackers. Pick a problem you all want to solve."],
  ["Build a prototype", "Sketch the simplest version of your idea. Test it with another team, then make one thing work really well."],
  ["Take the stage", "Show the judges your working demo. Tell them who it helps and what you learned along the way."],
];
const questions = [
  ["Is this for beginners?", "Yes. Start with a problem you care about and a skill you’d like to try. A small, working prototype makes a great first project."],
  ["Can I join without a team?", "Come solo and meet other hackers at team formation. Bring a quick introduction and an idea of what you’d like to build."],
  ["Do I need to know how to code?", "Teams also need people who can research a problem, design an interface, test a prototype or tell the story behind it."],
  ["What should I bring?", "Bring a laptop, charger and any hardware your project needs. Make sure you can sign in to your design and development tools."],
  ["When will registration open?", "The registration date is still to be confirmed. The countdown shows a sample kickoff for this design preview."],
];

// Project three parametric surfaces onto a character grid.
function sculpture(kind: number) {
  const grid = Array.from({length:32},()=>Array(78).fill(" "));
  const depth = new Float32Array(78*32).fill(-10);
  for (let i=0;i<100;i++) for(let j=0;j<48;j++){
    const a=i*Math.PI/50, b=j*Math.PI/24;
    const ring = .74+.31*Math.cos(b);
    let x=ring*Math.cos(a), y=ring*Math.sin(a), z=.31*Math.sin(b);
    if(kind===1){
      x=Math.sin(b)*Math.cos(a); y=Math.cos(b); z=Math.sin(b)*Math.sin(a);
      if(j%3 && i%4) continue;
    } else if(kind===2){
      const r=.6+.35*Math.cos(3*a)+.13*Math.cos(b);
      x=r*Math.cos(2*a); y=r*Math.sin(2*a); z=.38*Math.sin(3*a)+.13*Math.sin(b);
    }
    const v=.62*y-.78*z, d=.78*y+.62*z;
    const col=Math.round(38+26*(.85*x+.53*v));
    const row=Math.round(15+13*(.85*v-.53*x));
    const index=row*78+col;
    if(grid[row] && d>depth[index]){
      depth[index]=d;
      grid[row][col]=".:/+*2#%@@"[Math.max(0,Math.min(9,Math.floor(4+4*d-1.6*v)))];
    }
  }
  return grid.map(line=>line.join("")).join("\n");
}

function Mark() {
  return <svg width="35" height="30" viewBox="0 0 35 30" fill="currentColor" aria-hidden="true">
    <path d="M0 2h8l10 11L28 2h7L18 21zM3 12h6l9 10 9-10h5L18 29zM14 3h8l-4 5z"/>
  </svg>;
}

export default function GarudaHacks() {
  return (
    <main className={s.page} id="top">
      <AsciiField />
      <section className={s.hero} data-flight-hero>
        <Flight />
        <header className={s.nav}>
          <a href="#top" aria-label="Garuda Hacks home"><Mark/> <b>Garuda Hacks</b></a>
          <nav><a href="#event">Countdown</a><a href="#experience">Experience</a><a href="#faq">FAQ</a></nav>
        </header>
        <div className={s.title}>
          <h1>Garuda Hacks</h1>
          <p><span>&gt;&gt;</span> Southeast Asia’s largest hackathon</p>
          <a className={s.cta} href="#event">Explore the event <ArrowDown size={16}/></a>
        </div>
      </section>
      <section id="event" className={s.event}>
        <small>01 &nbsp; / &nbsp; Countdown</small>
        <h2>Time until <em>takeoff</em></h2>
        <Countdown />
        <p>23 July 2027 · 09:00 WIB <span>Sample date</span></p>
      </section>
      <section id="experience" className={s.section}>
        <small>02 &nbsp; / &nbsp; The experience</small>
        <h2>From idea to <em>demo.</em></h2>
        <div className={s.cards}>{stages.map(([title,copy],i)=>
          <article key={title}>
            <small>[ 0{i+1} ]</small><ArrowDownRight aria-hidden="true" size={19}/>
            <pre aria-hidden="true">{sculpture(i)}</pre>
            <h3>{title}</h3><p>{copy}</p>
          </article>)}</div>
      </section>
      <section id="faq" className={s.section+" "+s.faq}>
        <div><small>03 &nbsp; / &nbsp; FAQ</small><h2>Before you <em>fly.</em></h2></div>
        <div>{questions.map(([q,a])=><details key={q} name="faq">
          <summary>{q}<Plus size={20}/></summary><p>{a}</p>
        </details>)}</div>
      </section>
      <footer className={s.footer}>
        <div><Mark/><a href="#top">Back to top <ArrowUp size={16}/></a></div>
        <strong>Garuda <em>Hacks</em></strong>
        <div><span>© Garuda Hacks</span><span>Design preview · Event details illustrative</span></div>
      </footer>
    </main>
  );
}

