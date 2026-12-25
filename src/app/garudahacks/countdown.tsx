"use client";

import { useEffect, useState } from "react";
import s from "./hero.module.css";

const kickoff = Date.parse("2027-07-23T09:00:00+07:00");

export default function Countdown() {
  const [seconds, setSeconds] = useState<number>();
  useEffect(() => {
    const update = () => setSeconds(Math.max(0, Math.floor((kickoff-Date.now())/1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);
  return <div className={s.clock} role="timer" aria-label="Time until sample kickoff">
    {["Days","Hours","Minutes","Seconds"].map((label,i) => {
      const value = seconds === undefined ? "–" : Math.floor(seconds/[86400,3600,60,1][i]) % [Infinity,24,60,60][i];
      return <div key={label}>{String(value).padStart(2,"0")}<small>{label}</small></div>;
    })}
  </div>;
}
