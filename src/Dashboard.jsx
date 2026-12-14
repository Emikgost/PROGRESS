import { useState, useEffect, useMemo, useRef } from "react";
import { LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Brush, ReferenceLine, LabelList } from "recharts";

/* ═══ TOKENS ═══ */
// Two palettes: DARK (navy editorial) and LIGHT (warm paper editorial). Both keep the same
// amber accent identity. Light mode uses warm paper background so Fraunces italic feels at home.
// ═══ Apple-inspired design tokens. Semantic roles only — components never pick a theme. ═══
// DARK = premium graphite. LIGHT = soft-neutral. Orange is the accent in BOTH modes; green/blue/red
// carry success/info/negative meaning, never decoration.
// ═══ Green-led identity. Emerald is PROGRESS's brand + primary action; the other Apple system
// colors keep distinct semantic roles (blue=info/time, orange=focus, red=expense/negative,
// purple=analytics, cyan=secondary). Vivid on dark, slightly deepened on light for contrast. ═══
const DARK={
  bg:"#080B10",surface:"#141A23",surfaceDim:"#10141C",surfaceHi:"#1C2531",
  text:"#F5F7FA",textSec:"#A2ADBC",textDim:"#758195",
  hairline:"#293443",
  accent:"#32D583",accentBright:"#5BE49B",accentSoft:"rgba(50,213,131,0.14)",accentMed:"rgba(50,213,131,0.24)",
  accentGrad:"linear-gradient(135deg,#32D583 0%,#12B76A 100%)",
  green:"#32D583",greenSoft:"rgba(50,213,131,0.14)",greenMed:"rgba(50,213,131,0.22)",greenBright:"#5BE49B",
  red:"#FF453A",redSoft:"rgba(255,69,58,0.14)",
  blue:"#0A84FF",blueLight:"#409CFF",blueSoft:"rgba(10,132,255,0.14)",blueMed:"rgba(10,132,255,0.22)",
  gold:"#FFD479",goldBright:"#FFE3A6",goldSoft:"rgba(255,212,121,0.14)",goldMed:"rgba(255,212,121,0.22)",
  orange:"#FF9F0A",orangeSoft:"rgba(255,159,10,0.14)",
  purple:"#AF52DE",purpleSoft:"rgba(175,82,222,0.14)",
  cyan:"#32ADE6",cyanSoft:"rgba(50,173,230,0.14)",
  btnText:"#07140D", // near-black on vivid green
  shadow:"none",
  modalShadow:"0 14px 44px rgba(0,0,0,0.55)",
  mode:"dark"
};
const LIGHT={
  bg:"#F3F5F8",surface:"#FFFFFF",surfaceDim:"#EEF1F5",surfaceHi:"#EAEDF2",
  text:"#171B24",textSec:"#626D7D",textDim:"#8993A2",
  hairline:"#E2E7EF",
  accent:"#12B76A",accentBright:"#0E9E5A",accentSoft:"rgba(18,183,106,0.12)",accentMed:"rgba(18,183,106,0.20)",
  accentGrad:"linear-gradient(135deg,#16C878 0%,#0E9E5A 100%)",
  green:"#12B76A",greenSoft:"rgba(18,183,106,0.12)",greenMed:"rgba(18,183,106,0.20)",greenBright:"#17C06E",
  red:"#E5342A",redSoft:"rgba(229,52,42,0.10)",
  blue:"#0A6DD6",blueLight:"#2E86DE",blueSoft:"rgba(10,109,214,0.12)",blueMed:"rgba(10,109,214,0.20)",
  gold:"#B07400",goldBright:"#C98A00",goldSoft:"rgba(176,116,0,0.12)",goldMed:"rgba(176,116,0,0.20)",
  orange:"#D97A00",orangeSoft:"rgba(217,122,0,0.12)",
  purple:"#9333C4",purpleSoft:"rgba(147,51,196,0.12)",
  cyan:"#0C94C9",cyanSoft:"rgba(12,148,201,0.12)",
  btnText:"#FFFFFF", // white on the deeper light-mode green
  shadow:"0 1px 2px rgba(23,27,36,0.05), 0 6px 18px rgba(23,27,36,0.06)",
  modalShadow:"0 16px 48px rgba(23,27,36,0.16)",
  mode:"light"
};
// `C` is the *active* palette. Mutable reference — updated by the component when theme toggles.
// Module-level so legacy code keeps working, but React re-renders will see the swap because
// the component re-derives its own snapshot on each render.
let C=DARK;
let DIFF={easy:{pts:1,label:"Easy",color:C.green,bg:C.greenSoft},medium:{pts:3,label:"Med",color:C.blue,bg:C.blueSoft},hard:{pts:6,label:"Hard",color:C.orange,bg:C.orangeSoft}};
// SF Pro on Apple devices, Inter as the cross-platform fallback. One clean sans system — no serif,
// no mono, no condensed. Numbers are made tabular globally (see CSS) so metrics align.
const SANS="-apple-system,'SF Pro Text','Inter',system-ui,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DISP="-apple-system,'SF Pro Display','Inter',system-ui,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const FN={h:DISP,b:SANS,m:SANS};
// Smooth red→orange→yellow→green gradient by percent-to-goal (0=red, 100=green).
const progressColor=(pct)=>`hsl(${ladderHue(pct)},82%,45%)`;
let pC=p=>{const v=Math.max(0,Math.min(100,p||0));
  if(v>=90)return `hsl(${Math.round(100+((v-90)/10)*40)},72%,45%)`;      // 90-100  green
  if(v>=70)return `hsl(${Math.round(30+((v-70)/20)*25)},88%,52%)`;        // 70-90   orange -> yellow
  return `hsl(${Math.round((v/70)*18)},80%,50%)`;                          // 0-70    red -> red-orange
};
let gB=p=>p>=80?`linear-gradient(90deg,${C.green},${C.greenBright})`:p>=50?`linear-gradient(90deg,${C.blue},${C.green})`:p>=25?`linear-gradient(90deg,${C.gold},${C.blue})`:`linear-gradient(90deg,${C.red},${C.gold})`;
// Completion % → background tint. Recomputed on theme swap because dark/light want different saturations.
let pctBg=p=>{if(p<=0)return "transparent";const v=Math.max(0,Math.min(100,p));const a=C.mode==="light"?0.30:0.42;
  const h=v>=90?Math.round(100+((v-90)/10)*40):v>=70?Math.round(30+((v-70)/20)*25):Math.round((v/70)*18);
  return `hsla(${h},80%,50%,${a})`;
};
// ─── COMPLETION LADDER ───────────────────────────────────────────────────────
// One helper drives the whole staircase off the single percentage: the fill deepens,
// the number brightens + bolds, and three thresholds add markers (50% border, 90%
// accent hairline, 100% full accent ring). Same red→amber→green hue ramp as pctBg,
// so every rung stays in one family — a perfect day is just the top of the ladder.
// One smooth, continuous completion ramp: 0% = red (hue 0) → orange → yellow → green (hue ~132) at
// 100%. A gentle power curve keeps low values red/orange and reaches green near the top, with NO
// hue jumps at arbitrary thresholds. Every completion-% color in the app derives from this.
const ladderHue=v=>Math.round(Math.pow(Math.max(0,Math.min(100,v||0))/100,0.92)*132);
let dayLadder=p=>{
  const v=Math.max(0,Math.min(100,p||0));
  if(v<=0)return{fill:"transparent",border:`1px solid ${C.hairline}`,ring:"none",num:C.textDim,weight:600,perfect:false};
  const h=ladderHue(v);
  const aMax=C.mode==="light"?0.42:0.54, aMin=C.mode==="light"?0.06:0.10;
  const a=+(aMin+(v/100)*(aMax-aMin)).toFixed(3);                 // fill depth scales with completion
  const lum=Math.round((C.mode==="light"?42:52)+(v/100)*14);      // number brightens as you climb
  const weight=v>=70?800:v>=45?700:600;                           // …and firms up
  const num=`hsl(${h},${v>=70?86:80}%,${lum}%)`;
  const perfect=v>=100;
  // Thresholds
  let border=`1px solid ${C.hairline}`;
  if(v>=50)border=`1px solid hsla(${h},70%,50%,${(0.22+(v/100)*0.4).toFixed(2)})`; // 50%: defined shape
  let ring="none";
  if(perfect)      ring=`0 0 0 1.5px ${C.accent}, inset 0 0 0 1px ${C.mode==="light"?"rgba(255,255,255,0.4)":"rgba(255,255,255,0.14)"}`;
  else if(v>=90)   ring=`0 0 0 1px ${C.accentMed||C.accent}`;                       // 90%: accent whisper
  return{fill:`hsla(${h},80%,50%,${a})`,border,ring,num,weight,perfect,h};
};
// ─── PERFECT DAY (100%) — deep muted jade with soft champagne. Jewel-toned, calm, not neon. ───
// Tuned to sit beside the app's warm navy + parchment + amber palette rather than fight it.
const EMERALD_DEEP="#0E3B34",EMERALD="#1C5A4A",EMERALD_LIT="#2E7D63";
const GOLD="#D8B77A",GOLD_LIT="#F0DCA8",GOLD_DEEP="#A6864A";
const isPerfect=p=>Math.round(p||0)>=100;
const perfectBg=`linear-gradient(145deg,${EMERALD_DEEP} 0%,${EMERALD} 48%,${EMERALD_LIT} 100%)`;
let pctBorder=p=>{if(p<=0)return "transparent";const r=Math.round(248+(52-248)*(p/100));const g=Math.round(113+(211-113)*(p/100));const b=Math.round(113+(153-113)*(p/100));return `rgba(${r},${g},${b},0.55)`;};
// pd: parse a value into a Date WITHOUT the UTC-midnight shift. A "YYYY-MM-DD" string is a
// calendar day, so parse it as LOCAL midnight (new Date("YYYY-MM-DD") would parse as UTC and
// slide back a day in western timezones — that was the Aug 5 → Aug 4 bug). Anything else passes through.
const pd=d=>{if(d instanceof Date)return d;if(typeof d==="string"){const m=d.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(m)return new Date(+m[1],+m[2]-1,+m[3]);}return new Date(d);};
const dk=d=>{const t=pd(d);return`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`;};
const fd=d=>pd(d).toLocaleDateString("en-US",{month:"short",day:"numeric"});
const uid=()=>`_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
// ─── Shared calendar navigation ─── used by Today (daily + structured) and Health workout calendars.
// Monday-based start of the week containing d.
const weekStartOf=d=>{const t=new Date(pd(d));t.setHours(0,0,0,0);const dow=t.getDay();t.setDate(t.getDate()-(dow===0?6:dow-1));return t;};
// The 7 dates (Mon→Sun) of the week containing `anchor`.
const weekOf=anchor=>{const ws=weekStartOf(anchor);return Array.from({length:7},(_,i)=>{const d=new Date(ws);d.setDate(ws.getDate()+i);return d;});};
// Calendar-month cells for (year,monthIndex): leading blanks (null) so day 1 lands under its weekday, then each day Date. Sunday-first grid.
const monthGridCells=(year,month)=>{const lead=new Date(year,month,1).getDay();const dim=new Date(year,month+1,0).getDate();const cells=[];for(let i=0;i<lead;i++)cells.push(null);for(let dd=1;dd<=dim;dd++)cells.push(new Date(year,month,dd));return cells;};
// Short uppercase weekday label for a Date.
const DOW2=["SU","MO","TU","WE","TH","FR","SA"];
// Swipe gesture → prev/next. Right swipe (dx>0) = back in time (onPrev); left swipe = forward (onNext).
// Horizontal dominance + min distance guard so vertical scroll and taps never trigger it.
const makeSwipe=(ref,onPrev,onNext)=>({
  onTouchStart:e=>{const t=e.touches[0];ref.current={x:t.clientX,y:t.clientY,on:true};},
  onTouchEnd:e=>{const r=ref.current;if(!r||!r.on)return;r.on=false;const t=e.changedTouches[0];const dx=t.clientX-r.x,dy=t.clientY-r.y;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*2){if(dx>0)onPrev();else onNext();}}
});

let card={background:C.surface,borderRadius:16,padding:18,border:`1px solid ${C.hairline}`,boxShadow:C.shadow};
let lbl={fontFamily:FN.b,fontSize:12,fontWeight:700,color:C.textDim,marginBottom:12,textTransform:"uppercase",letterSpacing:"0.06em"};
let inp={background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:10,padding:"12px 14px",color:C.text,fontSize:15,fontFamily:FN.b,fontWeight:500,outline:"none",width:"100%"};
let numI={...inp,textAlign:"center",fontFamily:FN.m,fontWeight:700};
let btnB={background:C.accentGrad||C.accent,border:"none",borderRadius:12,padding:"13px 22px",color:C.btnText,fontSize:14,fontFamily:FN.b,fontWeight:600,cursor:"pointer",transition:"all 0.15s ease",boxShadow:C.mode==="dark"?`0 2px 12px ${C.accent}33`:`0 2px 10px ${C.accent}2E`};
let btnG={background:C.surfaceHi,border:`1px solid ${C.hairline}`,borderRadius:12,padding:"11px 18px",color:C.text,fontSize:13,fontFamily:FN.b,fontWeight:600,cursor:"pointer",transition:"all 0.15s ease"};
let pill=(on,clr)=>({background:on?(clr||C.accent):"transparent",border:`1px solid ${on?"transparent":C.hairline}`,borderRadius:8,padding:"7px 15px",color:on?C.btnText:C.textDim,fontSize:12,fontFamily:FN.b,fontWeight:700,cursor:"pointer",transition:"all 0.2s cubic-bezier(0.25,0.46,0.45,0.94)"});

let Tip=({active,payload,label:lb})=>{if(!active||!payload?.length)return null;return(<div style={{background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:8,padding:"8px 14px",fontSize:11,fontFamily:FN.m,boxShadow:C.modalShadow}}><div style={{color:C.textDim,marginBottom:3}}>{lb}</div>{payload.map((p,i)=>(<div key={i} style={{color:p.color||C.text,fontWeight:600}}>{p.name}: {typeof p.value==="number"?Math.round(p.value*10)/10:p.value}</div>))}</div>);};

// Rebind all theme-derived helpers when the palette swaps. Called by the component's theme effect.
function applyTheme(palette){
  C=palette;
  DIFF={easy:{pts:1,label:"Easy",color:C.green,bg:C.greenSoft},medium:{pts:3,label:"Med",color:C.blue,bg:C.blueSoft},hard:{pts:6,label:"Hard",color:C.orange,bg:C.orangeSoft}};
  // All completion-% colors ride the single smooth ladderHue ramp. Lightness is theme-aware so the
  // value stays legible on both the near-black and cream backgrounds.
  pC=p=>`hsl(${ladderHue(p)},${C.mode==="light"?80:82}%,${C.mode==="light"?40:56}%)`;
  gB=p=>{const v=Math.max(0,Math.min(100,p||0));return `linear-gradient(90deg,hsl(${ladderHue(v*0.35)},82%,50%),hsl(${ladderHue(v)},82%,48%))`;};
  pctBg=p=>{if(p<=0)return "transparent";const v=Math.max(0,Math.min(100,p));const a=C.mode==="light"?0.30:0.42;return `hsla(${ladderHue(v)},80%,50%,${a})`;};
  dayLadder=p=>{
    const v=Math.max(0,Math.min(100,p||0));
    if(v<=0)return{fill:"transparent",border:`1px solid ${C.hairline}`,ring:"none",num:C.textDim,weight:600,perfect:false};
    const h=ladderHue(v);
    const aMax=C.mode==="light"?0.42:0.54, aMin=C.mode==="light"?0.06:0.10;
    const a=+(aMin+(v/100)*(aMax-aMin)).toFixed(3);
    const lum=Math.round((C.mode==="light"?42:52)+(v/100)*14);
    const weight=v>=70?800:v>=45?700:600;
    const num=`hsl(${h},${v>=70?86:80}%,${lum}%)`;
    const perfect=v>=100;
    let border=`1px solid ${C.hairline}`;
    if(v>=50)border=`1px solid hsla(${h},70%,50%,${(0.22+(v/100)*0.4).toFixed(2)})`;
    let ring="none";
    if(perfect)      ring=`0 0 0 1.5px ${C.accent}, inset 0 0 0 1px ${C.mode==="light"?"rgba(255,255,255,0.4)":"rgba(255,255,255,0.14)"}`;
    else if(v>=90)   ring=`0 0 0 1px ${C.accentMed||C.accent}`;
    return{fill:`hsla(${h},80%,50%,${a})`,border,ring,num,weight,perfect,h};
  };
  pctBorder=p=>{if(p<=0)return "transparent";const r=Math.round(248+(52-248)*(p/100));const g=Math.round(113+(211-113)*(p/100));const b=Math.round(113+(153-113)*(p/100));return `rgba(${r},${g},${b},0.55)`;};
  card={background:C.surface,borderRadius:16,padding:18,border:`1px solid ${C.hairline}`,boxShadow:C.shadow};
  lbl={fontFamily:FN.b,fontSize:12,fontWeight:700,color:C.textDim,marginBottom:12,textTransform:"uppercase",letterSpacing:"0.06em"};
  inp={background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:10,padding:"12px 14px",color:C.text,fontSize:15,fontFamily:FN.b,fontWeight:500,outline:"none",width:"100%"};
  numI={...inp,textAlign:"center",fontFamily:FN.m,fontWeight:700};
  btnB={background:C.accentGrad||C.accent,border:"none",borderRadius:12,padding:"13px 22px",color:C.btnText,fontSize:14,fontFamily:FN.b,fontWeight:600,cursor:"pointer",transition:"all 0.15s ease",boxShadow:C.mode==="dark"?`0 2px 12px ${C.accent}33`:`0 2px 10px ${C.accent}2E`};
  btnG={background:C.surfaceHi,border:`1px solid ${C.hairline}`,borderRadius:12,padding:"11px 18px",color:C.text,fontSize:13,fontFamily:FN.b,fontWeight:600,cursor:"pointer",transition:"all 0.15s ease"};
  pill=(on,clr)=>({background:on?(clr||C.accent):"transparent",border:`1px solid ${on?"transparent":C.hairline}`,borderRadius:8,padding:"7px 15px",color:on?C.btnText:C.textDim,fontSize:12,fontFamily:FN.b,fontWeight:700,cursor:"pointer",transition:"all 0.2s cubic-bezier(0.25,0.46,0.45,0.94)"});
  Tip=({active,payload,label:lb})=>{if(!active||!payload?.length)return null;return(<div style={{background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:8,padding:"8px 14px",fontSize:11,fontFamily:FN.m,boxShadow:C.modalShadow}}><div style={{color:C.textDim,marginBottom:3}}>{lb}</div>{payload.map((p,i)=>(<div key={i} style={{color:p.color||C.text,fontWeight:600}}>{p.name}: {typeof p.value==="number"?Math.round(p.value*10)/10:p.value}</div>))}</div>);};
}

const FOCUS_ORANGE_G="#FB923C",FOCUS_PURPLE_G="#A78BFA";
// Garmin's official sleep-score bands (Firstbeat Analytics). Score blends sleep DURATION
// (vs. the 7-9h guideline, age-adjusted), sleep QUALITY (light/deep/REM balance, awakenings,
// restlessness) and overnight RECOVERY (HRV / parasympathetic activity).
const SLEEP_BANDS=[
  {name:"Excellent",min:90,max:100,color:"#22C55E",meaning:"Restorative sleep — good duration, healthy stage balance and strong HRV recovery. Rare: only ~5% of Garmin users average here. Green light to train hard."},
  {name:"Good",min:80,max:89,color:"#84CC16",meaning:"Solid, above-average night. Your body recovered well. Normal training load is fine."},
  {name:"Fair",min:60,max:79,color:"#F59E0B",meaning:"The most common range (global average is 72). Sleep was adequate but not restorative — short, fragmented, or stage-skewed. Moderate training; consider trimming intensity 10–20%."},
  {name:"Poor",min:0,max:59,color:"#EF4444",meaning:"Significantly compromised — too short, heavily fragmented, or low HRV recovery. Common causes: alcohol, late training, illness, stress. Prioritise recovery over intensity."},
];
const CSS=`
@keyframes checkStamp{0%{transform:scale(0.6);opacity:0}50%{transform:scale(1.15);opacity:1}100%{transform:scale(1);opacity:1}}
@keyframes strikeSweep{0%{transform:scaleX(0)}100%{transform:scaleX(1)}}
@keyframes perfectGlow{0%{box-shadow:0 0 0 1px var(--acc)}40%{box-shadow:0 0 0 2px var(--acc),0 0 14px -2px var(--acc)}100%{box-shadow:0 0 0 1.5px var(--acc)}}
.perfect-cell{animation:perfectGlow 1.4s ease-out}
@keyframes goldSheen{0%{transform:translateX(-140%) skewX(-18deg)}55%{transform:translateX(240%) skewX(-18deg)}100%{transform:translateX(240%) skewX(-18deg)}}
@keyframes goldPulse{0%,100%{opacity:0.6}50%{opacity:0.92}}
/* A 100% day: deep jade field, a fine champagne frame, faint corner light, a slow soft sheen.
   Reads like polished malachite with a gold inlay — jewel-toned but calm, matching the theme. */
.perfect-day{position:relative;overflow:hidden;isolation:isolate;
  box-shadow:0 0 0 1px rgba(216,183,122,0.55),0 3px 12px -4px rgba(14,59,52,0.5),inset 0 1px 0 rgba(240,220,168,0.16)}
.perfect-day::before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
  background:
    radial-gradient(circle at 15% 12%,rgba(240,220,168,0.24) 0,transparent 42%),
    radial-gradient(circle at 86% 90%,rgba(240,220,168,0.14) 0,transparent 40%),
    repeating-linear-gradient(135deg,rgba(216,183,122,0.06) 0 1px,transparent 1px 9px);
  animation:goldPulse 5s ease-in-out infinite}
.perfect-day::after{content:"";position:absolute;top:0;bottom:0;width:34%;z-index:1;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(240,220,168,0.28),transparent);
  animation:goldSheen 6.5s ease-in-out infinite}
.perfect-day>*{position:relative;z-index:2}
.perfect-crown{position:absolute;top:1px;right:2px;z-index:3;font-size:7px;line-height:1;color:#F0DCA8;text-shadow:0 0 4px rgba(216,183,122,0.7)}
@keyframes goalComplete{0%{transform:scale(1);opacity:1}35%{transform:scale(1.03)}70%{opacity:1}100%{transform:scale(0.97);opacity:0;max-height:0;margin-bottom:0}}
.goal-completing{animation:goalComplete 0.75s cubic-bezier(0.4,0,0.2,1) forwards;overflow:hidden}

/* WEEKLY complete — a teal light sweeps across, the card lifts, then files itself away to the right. */
@keyframes weeklyDone{0%{transform:translateX(0) scale(1);opacity:1}
  18%{transform:translateX(0) scale(1.025)}
  55%{transform:translateX(0) scale(1);opacity:1}
  100%{transform:translateX(34px) scale(0.95);opacity:0;max-height:0;margin-bottom:0;padding-top:0;padding-bottom:0}}
@keyframes weeklySweep{0%{transform:translateX(-120%) skewX(-16deg);opacity:0}
  25%{opacity:1}70%{opacity:1}100%{transform:translateX(260%) skewX(-16deg);opacity:0}}
.weekly-done{position:relative;overflow:hidden;isolation:isolate;
  animation:weeklyDone 0.95s cubic-bezier(0.34,1.2,0.44,1) forwards;
  box-shadow:0 0 0 1px rgba(52,226,155,0.7),0 6px 20px -6px rgba(52,226,155,0.45)}
.weekly-done::after{content:"";position:absolute;top:0;bottom:0;width:45%;z-index:3;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(52,226,155,0.55),transparent);
  animation:weeklySweep 0.85s ease-out forwards}

/* MONTHLY complete — the big one. Gold ignites from the centre, the card swells, then collapses. */
@keyframes monthlyDone{0%{transform:scale(1);opacity:1}
  14%{transform:scale(1.06)}
  30%{transform:scale(1.02)}
  62%{transform:scale(1.03);opacity:1}
  100%{transform:scale(0.9);opacity:0;max-height:0;margin-bottom:0;padding-top:0;padding-bottom:0}}
@keyframes goldIgnite{0%{opacity:0;transform:scale(0.4)}
  22%{opacity:1;transform:scale(1)}
  70%{opacity:0.85;transform:scale(1.05)}
  100%{opacity:0;transform:scale(1.25)}}
@keyframes goldRays{0%{opacity:0;transform:rotate(0deg) scale(0.6)}
  30%{opacity:0.9}100%{opacity:0;transform:rotate(38deg) scale(1.5)}}
.monthly-done{position:relative;overflow:hidden;isolation:isolate;
  animation:monthlyDone 1.15s cubic-bezier(0.34,1.15,0.4,1) forwards;
  box-shadow:0 0 0 1px rgba(232,196,106,0.9),0 8px 28px -6px rgba(232,196,106,0.5)}
.monthly-done::before{content:"";position:absolute;inset:-40%;z-index:2;pointer-events:none;
  background:conic-gradient(from 0deg,transparent 0deg,rgba(251,233,168,0.55) 12deg,transparent 24deg,transparent 45deg,rgba(251,233,168,0.5) 57deg,transparent 69deg,transparent 90deg,rgba(251,233,168,0.55) 102deg,transparent 114deg,transparent 135deg,rgba(251,233,168,0.5) 147deg,transparent 159deg,transparent 180deg,rgba(251,233,168,0.55) 192deg,transparent 204deg,transparent 225deg,rgba(251,233,168,0.5) 237deg,transparent 249deg,transparent 270deg,rgba(251,233,168,0.55) 282deg,transparent 294deg,transparent 315deg,rgba(251,233,168,0.5) 327deg,transparent 339deg);
  animation:goldRays 1.05s ease-out forwards}
.monthly-done::after{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;
  background:radial-gradient(circle at 50% 50%,rgba(251,233,168,0.85) 0%,rgba(232,196,106,0.45) 32%,transparent 68%);
  animation:goldIgnite 1.05s ease-out forwards}
.monthly-done>*{position:relative;z-index:3}
.focus-grid{display:grid;grid-template-columns:1fr;gap:14px}
@media(min-width:760px){.focus-grid{grid-template-columns:1.7fr 1fr;align-items:start}.focus-grid>.fg-main{grid-row:1/span 2}}
/* Desktop: use the full width but cap the content column so cards don't stretch uncomfortably thin */
@media(min-width:900px){
  .main-content{padding-left:40px;padding-right:40px;}
}
@keyframes rowDim{0%{background:rgba(245,158,11,0.12)}100%{background:transparent}}
@keyframes xpFloat{0%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-28px)}}
@keyframes slideUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
@keyframes scaleIn{from{opacity:0;transform:scale(0.95)}to{opacity:1;transform:scale(1)}}
@keyframes overlayIn{from{opacity:0}to{opacity:1}}
@keyframes fabIn{from{opacity:0;transform:translateY(8px) scale(0.95)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes modalIn{from{opacity:0;transform:translateY(20px) scale(0.97)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes fadeTab{from{opacity:0}to{opacity:1}}
@keyframes sunPulse{0%,100%{opacity:0.3}50%{opacity:0.5}}
@keyframes chainPulse{0%,100%{box-shadow:0 0 0 0 rgba(245,158,11,0.4)}50%{box-shadow:0 0 0 6px rgba(245,158,11,0)}}
@keyframes finishSweep{0%{background-position:-200% 0;opacity:0}30%{opacity:1}100%{background-position:200% 0;opacity:0}}
@keyframes finishGlow{0%{opacity:0;transform:scale(0.95)}40%{opacity:1;transform:scale(1.02)}100%{opacity:1;transform:scale(1)}}
@keyframes finishFade{0%{opacity:0;letter-spacing:0.5em}100%{opacity:1;letter-spacing:0.18em}}
@keyframes launchFade{0%{opacity:0;transform:translateY(-8px)}100%{opacity:1;transform:translateY(0)}}
@keyframes graduateBloom{0%{opacity:0;transform:scale(0.7)}50%{opacity:1;transform:scale(1.04)}100%{opacity:1;transform:scale(1)}}
@keyframes graduateRing{0%{stroke-dashoffset:628}100%{stroke-dashoffset:0}}
@keyframes graduateShimmer{0%,100%{opacity:0.4}50%{opacity:1}}
@keyframes liquidRise{0%{clip-path:inset(0 100% 0 0)}100%{clip-path:inset(0 0 0 0)}}
@keyframes textDim{0%{color:inherit}100%{opacity:0.55}}
@keyframes recPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.4;transform:scale(0.8)}}
@keyframes pageInR{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:translateX(0)}}
@keyframes pageInL{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:translateX(0)}}
.page-r{animation:pageInR 0.28s cubic-bezier(0.25,0.46,0.45,0.94)}
.page-l{animation:pageInL 0.28s cubic-bezier(0.25,0.46,0.45,0.94)}
.task-row{transition:opacity 0.35s ease, background 0.4s ease, border-color 0.3s ease}
@keyframes focusComplete{0%{transform:scale(1);opacity:1;max-height:70px}22%{transform:scale(1.05)}48%{transform:scale(1);opacity:1}72%{opacity:0.5}100%{transform:scale(0.82);opacity:0;max-height:0;margin-bottom:0;padding-top:0;padding-bottom:0;border-width:0}}
.focus-complete{animation:focusComplete 0.56s cubic-bezier(0.4,0,0.2,1) forwards;overflow:hidden}
@keyframes focusStrike{0%{transform:scaleX(0)}100%{transform:scaleX(1)}}
.task-row.just-checked{animation:rowDim 0.7s ease forwards}
.task-row:active{transform:scale(0.98)}
.sweep-fill{position:absolute;inset:0;border-radius:10px;pointer-events:none;animation:liquidRise 360ms cubic-bezier(0.4,0.0,0.2,1) forwards}
.check-stamp{animation:checkStamp 0.35s cubic-bezier(0.34,1.56,0.64,1)}
.strike-wrap{position:relative;display:inline-block}
.strike-line{position:absolute;left:0;right:0;top:55%;height:2px;border-radius:2px;background:linear-gradient(90deg,#34D399 0%,#10B981 50%,#059669 100%);box-shadow:0 0 8px rgba(52,211,153,0.4);transform-origin:left center;transform:scaleX(1);pointer-events:none}
.strike-line.animate{animation:strikeSweep 0.45s cubic-bezier(0.65,0,0.35,1) forwards}
.hide-scroll::-webkit-scrollbar{display:none}.hide-scroll{scrollbar-width:none}
.tab-content{animation:slideUp 0.25s cubic-bezier(0.25,0.46,0.45,0.94)}
.pill-btn{transition:all 0.2s cubic-bezier(0.25,0.46,0.45,0.94)}.pill-btn:active{transform:scale(0.95)}
.press{transition:transform 0.18s cubic-bezier(0.22,1,0.36,1),background 0.2s ease,border-color 0.2s ease,box-shadow 0.2s ease,color 0.18s ease,opacity 0.18s ease}.press:active{transform:scale(0.95)}
@keyframes dPaneIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@keyframes dSheetUp{from{opacity:0.4;transform:translateY(100%)}to{opacity:1;transform:translateY(0)}}
.d-pane{animation:dPaneIn 0.28s cubic-bezier(0.22,1,0.36,1)}
.d-sheet{animation:dSheetUp 0.34s cubic-bezier(0.22,1,0.36,1)}
@keyframes scanSweep{0%{top:5%}50%{top:90%}100%{top:5%}}
@keyframes scanPulse{0%,100%{opacity:0.5}50%{opacity:1}}
.scan-line{animation:scanSweep 1.5s ease-in-out infinite}
.scan-dot{animation:scanPulse 1.1s ease-in-out infinite}
.d-tap{transition:transform 0.18s cubic-bezier(0.22,1,0.36,1),background 0.22s ease,border-color 0.22s ease,color 0.18s ease,box-shadow 0.22s ease}.d-tap:active{transform:scale(0.95)}
.overlay-bg{animation:overlayIn 0.2s ease}
.modal-box{animation:modalIn 0.3s cubic-bezier(0.25,0.46,0.45,0.94)}
.card-enter{animation:scaleIn 0.2s cubic-bezier(0.25,0.46,0.45,0.94)}
.banner-fade{animation:fadeTab 0.6s ease}
.hero-num{font-family:${FN.m};font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-0.02em}
.display{font-family:${FN.h};font-weight:600;letter-spacing:-0.01em}
body,input,button,textarea,select{font-family:${FN.b}}
body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;font-variant-numeric:tabular-nums}
input::placeholder,textarea::placeholder{color:var(--tdim);opacity:0.75}
input:focus,textarea:focus,select:focus{border-color:var(--acc)!important;box-shadow:0 0 0 3px var(--acc-soft)}
.sheet-cell:focus{box-shadow:inset 0 0 0 1.6px var(--acc)!important;background:var(--acc-soft)!important;border-radius:2px}
button{cursor:pointer}
button:disabled{cursor:default}
@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:0.001ms!important;animation-iteration-count:1!important;transition-duration:0.001ms!important;scroll-behavior:auto!important}}
`;

/* ═══ SEED DATA ═══ */
const defTodos=[
  {id:"m1",text:"Bed Made",diff:"easy",grp:"morning",proof:false},
  {id:"m2",text:"Teeth Brushed",diff:"easy",grp:"morning",proof:false},
  {id:"m3",text:"Face Cleaned",diff:"easy",grp:"morning",proof:false},
  {id:"m4",text:"No Phone (AM)",diff:"medium",grp:"morning",proof:false},
  {id:"m5",text:"Minoxidil",diff:"easy",grp:"morning",proof:false},
  {id:"m6",text:"Vaseline",diff:"easy",grp:"morning",proof:false},
  {id:"m7",text:"Shower",diff:"easy",grp:"morning",proof:false},
  {id:"n1",text:"To-Do List",diff:"easy",grp:"night",proof:false},
  {id:"n2",text:"Calendar Done",diff:"easy",grp:"night",proof:false},
  {id:"n3",text:"Budgeting",diff:"medium",grp:"night",proof:false},
  {id:"n4",text:"Journal",diff:"medium",grp:"night",proof:false},
  {id:"n7",text:"Eat Healthy",diff:"medium",grp:"night",proof:false},
  {id:"n9",text:"Read 30 min",diff:"medium",grp:"night",proof:false},
  {id:"n11",text:"Talk to Family",diff:"medium",grp:"night",proof:false},
  {id:"n13",text:"I Won the Day",diff:"easy",grp:"night",proof:false},
  {id:"n14",text:"3L Water",diff:"medium",grp:"night",proof:false},
  {id:"n15",text:"Pills Taken",diff:"easy",grp:"night",proof:false},
  {id:"n16",text:"Clean Room",diff:"easy",grp:"night",proof:false},
  {id:"n17",text:"Teeth Clean",diff:"easy",grp:"night",proof:false},
  {id:"n20",text:"Shower (PM)",diff:"easy",grp:"night",proof:false},
];
const defFocusSeed=[
  {id:"f_ex",text:"Exercise",diff:"hard",proof:true},
  {id:"f_cw",text:"Career Work",diff:"hard",proof:false},
  {id:"f_sp",text:"Spanish 30 min",diff:"hard",proof:false},
  {id:"f_10k",text:"10K Steps",diff:"hard",proof:false},
  {id:"f_nsm",text:"No Social Media",diff:"hard",proof:false},
];
const defWeekly=[{id:"w1",text:"Workout 4 times",target:4,current:0},{id:"w2",text:"Go to Class 3x",target:3,current:0},{id:"w3",text:"Get Groceries",target:1,current:0}];
const defMonthly=[{id:"mg1",text:"Sign Morgan Stanley",type:"check",done:false},{id:"mg2",text:"Read a Full Book",type:"check",done:false}];
const defSplits={upper:["Bench Press","Lat Pull Down","Pec Dec","Mid Row","Tricep PD","Lat Raises","Ab Circuit"],lower:["Squat","RDL","Back Ext.","Leg Ext.","Calf Raises","Ab Circuit"],pull:["Rows (Up)","Rows (Mid)","Pulldown","Face Pulls","Shrugs"],push:["Cable Chest","Tricep Ext","Curls","Shoulder Press","Hammer Curls"],legs:["Paused Squat","Cable Lat Raise","Calf Raises"],running:[]};
// Splits that log distance + time instead of sets/weight/reps. A split is cardio if its key is here.
const CARDIO_SPLIT_KEYS=["running","cardio","run"];
const isCardioSplit=(key)=>CARDIO_SPLIT_KEYS.includes((key||"").toLowerCase());
const SPLIT_DEFAULTS={upper:"#0A84FF",lower:"#32D583",pull:"#FF9F0A",push:"#FF453A",legs:"#AF52DE"};
/* ═══ HEALTH ═══ */
const MACRO={calories:{label:"Calories",unit:"kcal",color:"#F59E0B"},protein:{label:"Protein",unit:"g",color:"#EF4444"},carbs:{label:"Carbs",unit:"g",color:"#3B82F6"},fat:{label:"Fat",unit:"g",color:"#A855F7"},water:{label:"Water",unit:"oz",color:"#06B6D4"}};
// Distinct palette for per-exercise strength lines
const EX_PALETTE=["#32D583","#0A84FF","#FF9F0A","#AF52DE","#32ADE6","#FF453A","#FFD60A","#FF2D55","#64D2FF","#BF5AF2","#30D158","#5E5CE6"];
const defDietGoals={calories:2200,protein:160,carbs:250,fat:70,water:64,cupOz:8};
// A workout draft counts as "actively being logged" when it has at least one non-zero set / cardio value entered.
const wkHasUnsaved=ws=>!!(ws&&ws.exercises&&ws.exercises.some(ex=>ex&&(ex.kind==="cardio"?((+ex.distance>0)||(+ex.timeMin>0)):(ex.sets||[]).some(s=>(+s.w>0)||(+s.r>0)))));
/* ═══════════════════════ DIET v2 — nutrition tracking system ═══════════════════════ */
/* Stable internal nutrient registry. ALL calculations key off these ids, never display names.
   Each nutrient: id, name, short badge text, standardized unit, group index, color, display decimals. */
const NUT_GROUPS=["Calories & Macros","Fats","Sugars & Fiber","Minerals","Vitamins","Other Nutrients"];
const NUTRIENTS=[
  {id:"calories",name:"Calories",short:"Cal",unit:"kcal",group:0,color:"#FF453A",dec:0},
  {id:"protein",name:"Protein",short:"Pro",unit:"g",group:0,color:"#FF9F0A",dec:1},
  {id:"carbs",name:"Carbs",short:"Carb",unit:"g",group:0,color:"#0A84FF",dec:1},
  {id:"fat",name:"Total Fat",short:"Fat",unit:"g",group:0,color:"#32D583",dec:1},
  {id:"satfat",name:"Saturated Fat",short:"Sat",unit:"g",group:1,color:"#F6C45A",dec:1},
  {id:"transfat",name:"Trans Fat",short:"Tr",unit:"g",group:1,color:"#F6C45A",dec:1},
  {id:"monofat",name:"Monounsaturated Fat",short:"Mono",unit:"g",group:1,color:"#F6C45A",dec:1},
  {id:"polyfat",name:"Polyunsaturated Fat",short:"Poly",unit:"g",group:1,color:"#F6C45A",dec:1},
  {id:"cholesterol",name:"Cholesterol",short:"Chol",unit:"mg",group:1,color:"#F6C45A",dec:0},
  {id:"fiber",name:"Fiber",short:"Fib",unit:"g",group:2,color:"#C77DFF",dec:1},
  {id:"sugar",name:"Total Sugar",short:"Sug",unit:"g",group:2,color:"#C77DFF",dec:1},
  {id:"addedsugar",name:"Added Sugar",short:"+Sug",unit:"g",group:2,color:"#C77DFF",dec:1},
  {id:"sodium",name:"Sodium",short:"Na",unit:"mg",group:3,color:"#32ADE6",dec:0},
  {id:"potassium",name:"Potassium",short:"K",unit:"mg",group:3,color:"#32ADE6",dec:0},
  {id:"calcium",name:"Calcium",short:"Ca",unit:"mg",group:3,color:"#32ADE6",dec:0},
  {id:"iron",name:"Iron",short:"Fe",unit:"mg",group:3,color:"#32ADE6",dec:1},
  {id:"magnesium",name:"Magnesium",short:"Mg",unit:"mg",group:3,color:"#32ADE6",dec:0},
  {id:"zinc",name:"Zinc",short:"Zn",unit:"mg",group:3,color:"#32ADE6",dec:1},
  {id:"phosphorus",name:"Phosphorus",short:"P",unit:"mg",group:3,color:"#32ADE6",dec:0},
  {id:"selenium",name:"Selenium",short:"Se",unit:"mcg",group:3,color:"#32ADE6",dec:0},
  {id:"copper",name:"Copper",short:"Cu",unit:"mg",group:3,color:"#32ADE6",dec:1},
  {id:"manganese",name:"Manganese",short:"Mn",unit:"mg",group:3,color:"#32ADE6",dec:1},
  {id:"iodine",name:"Iodine",short:"I",unit:"mcg",group:3,color:"#32ADE6",dec:0},
  {id:"vita",name:"Vitamin A",short:"A",unit:"mcg",group:4,color:"#7C6CF0",dec:0},
  {id:"vitb1",name:"Vitamin B1",short:"B1",unit:"mg",group:4,color:"#7C6CF0",dec:1},
  {id:"vitb2",name:"Vitamin B2",short:"B2",unit:"mg",group:4,color:"#7C6CF0",dec:1},
  {id:"vitb3",name:"Vitamin B3",short:"B3",unit:"mg",group:4,color:"#7C6CF0",dec:1},
  {id:"vitb5",name:"Vitamin B5",short:"B5",unit:"mg",group:4,color:"#7C6CF0",dec:1},
  {id:"vitb6",name:"Vitamin B6",short:"B6",unit:"mg",group:4,color:"#7C6CF0",dec:1},
  {id:"vitb7",name:"Vitamin B7",short:"B7",unit:"mcg",group:4,color:"#7C6CF0",dec:0},
  {id:"vitb9",name:"Vitamin B9",short:"B9",unit:"mcg",group:4,color:"#7C6CF0",dec:0},
  {id:"vitb12",name:"Vitamin B12",short:"B12",unit:"mcg",group:4,color:"#7C6CF0",dec:1},
  {id:"vitc",name:"Vitamin C",short:"C",unit:"mg",group:4,color:"#7C6CF0",dec:0},
  {id:"vitd",name:"Vitamin D",short:"D",unit:"mcg",group:4,color:"#7C6CF0",dec:1},
  {id:"vite",name:"Vitamin E",short:"E",unit:"mg",group:4,color:"#7C6CF0",dec:1},
  {id:"vitk",name:"Vitamin K",short:"K",unit:"mcg",group:4,color:"#7C6CF0",dec:0},
  {id:"choline",name:"Choline",short:"Chl",unit:"mg",group:5,color:"#5AC8B0",dec:0},
  {id:"water",name:"Water",short:"H₂O",unit:"ml",group:5,color:"#32ADE6",dec:0},
  {id:"caffeine",name:"Caffeine",short:"Caf",unit:"mg",group:5,color:"#5AC8B0",dec:0},
  {id:"alcohol",name:"Alcohol",short:"Alc",unit:"g",group:5,color:"#5AC8B0",dec:1},
  {id:"omega3",name:"Omega-3",short:"ω3",unit:"g",group:5,color:"#5AC8B0",dec:2},
  {id:"omega6",name:"Omega-6",short:"ω6",unit:"g",group:5,color:"#5AC8B0",dec:2},
];
const NUT_BY_ID=Object.fromEntries(NUTRIENTS.map(n=>[n.id,n]));
const DIET_MEALS=[{k:"breakfast",l:"Breakfast"},{k:"lunch",l:"Lunch"},{k:"dinner",l:"Dinner"},{k:"snacks",l:"Snacks"}];
const DIET_DEFAULT_DASH=["calories","protein","carbs","fat","fiber","sodium"];
const defDietTargets={calories:2200,protein:160,carbs:250,fat:70,fiber:30,sodium:2300,sugar:50,water:2500,potassium:3500,satfat:20};
const DIET_RANGES=[{w:1,l:"1W"},{w:2,l:"2W"},{w:4,l:"4W"},{w:10,l:"10W"},{w:26,l:"26W"},{w:52,l:"52W"}];
// Format a nutrient value for display using its decimals. Returns "" for null/undefined (NOT provided → distinct from 0).
const nutFmt=(id,v)=>{if(v===null||v===undefined||v==="")return"";const n=NUT_BY_ID[id];const d=n?n.dec:0;const m=Math.pow(10,d);const r=Math.round((+v||0)*m)/m;return d>0?(+r).toLocaleString(undefined,{maximumFractionDigits:d}):Math.round(r).toLocaleString();};
const nutUnit=id=>NUT_BY_ID[id]?NUT_BY_ID[id].unit:"";
const nutName=id=>NUT_BY_ID[id]?NUT_BY_ID[id].name:id;
const nutColor=id=>NUT_BY_ID[id]?NUT_BY_ID[id].color:"#32D583";
// Resolve any library item (food OR recipe) into a flat per-serving form:
// {id,kind,name,brand,servingGrams,servingLabel,nutr:{id:perServingValue}}. Recipes compute from raw ingredients.
function resolveFood(item,lib){
  if(!item)return null;
  if(item.kind==="recipe"){
    const servings=Math.max(1,+item.servings||1);
    const byId={};(lib||[]).forEach(f=>{byId[f.id]=f;});
    let rawGrams=0;const tot={};
    (item.ingredients||[]).forEach(ing=>{
      const f=byId[ing.foodId];if(!f||f.kind==="recipe")return; // ingredients are simple foods only (no double-count)
      const g=+ing.grams||0;if(g<=0)return;rawGrams+=g;
      const sg=+((f.serving||{}).grams)||0;if(sg<=0)return;
      Object.keys(f.nutr||{}).forEach(k=>{const pv=f.nutr[k];if(pv===null||pv===undefined)return;tot[k]=(tot[k]||0)+pv/sg*g;});
    });
    const denom=(+item.cookedWeight>0)?+item.cookedWeight:rawGrams; // cooked weight sets serving proportions; nutrients come from raw
    const servingGrams=servings>0?denom/servings:0;
    const nutr={};Object.keys(tot).forEach(k=>{nutr[k]=Math.round(tot[k]/servings*1000)/1000;});
    return{id:item.id,kind:"recipe",name:item.name,brand:item.brand||"",servingGrams:Math.round(servingGrams*10)/10,servingLabel:item.servingLabel||"serving",nutr,illo:item.illo};
  }
  return{id:item.id,kind:"food",name:item.name,brand:item.brand||"",servingGrams:+((item.serving||{}).grams)||0,servingLabel:(item.serving||{}).label||"serving",nutr:item.nutr||{},illo:item.illo};
}
// Seed library — a handful of real foods + drinks so search/library/analytics aren't empty on first run.
const DIET_SEED_FOODS=[
  {id:"seed_chicken",kind:"food",name:"Chicken Breast (Skinless)",brand:"",category:"food",serving:{label:"80 g",grams:80},nutr:{calories:115,protein:22,carbs:0,fat:3,satfat:0.9,cholesterol:62,sodium:45,potassium:220,phosphorus:140},seeded:true},
  {id:"seed_rice",kind:"food",name:"White Rice (cooked)",brand:"",category:"food",serving:{label:"1 cup",grams:158},nutr:{calories:205,protein:4,carbs:45,fat:0.4,fiber:0.6,sodium:2,magnesium:19},seeded:true},
  {id:"seed_eggs",kind:"food",name:"Eggs (2 large)",brand:"",category:"food",serving:{label:"2 large",grams:100},nutr:{calories:143,protein:13,carbs:0.7,fat:10,satfat:3.1,cholesterol:372,choline:294,vitd:2,vitb12:0.9,sodium:142},seeded:true},
  {id:"seed_yogurt",kind:"food",name:"Greek Yogurt (plain, nonfat)",brand:"",category:"food",serving:{label:"170 g",grams:170},nutr:{calories:100,protein:17,carbs:6,fat:0.7,sugar:6,calcium:187,potassium:240},seeded:true},
  {id:"seed_banana",kind:"food",name:"Banana",brand:"",category:"food",serving:{label:"1 medium",grams:118},nutr:{calories:105,protein:1.3,carbs:27,fat:0.4,fiber:3.1,sugar:14,potassium:422,vitb6:0.4,vitc:10},seeded:true},
  {id:"seed_almonds",kind:"food",name:"Almonds",brand:"",category:"food",serving:{label:"1 oz (28 g)",grams:28},nutr:{calories:164,protein:6,carbs:6,fat:14,satfat:1.1,monofat:8.6,fiber:3.5,magnesium:76,vite:7.3,calcium:76},seeded:true},
  {id:"seed_oats",kind:"food",name:"Oats (dry)",brand:"",category:"food",serving:{label:"40 g",grams:40},nutr:{calories:150,protein:5,carbs:27,fat:3,fiber:4,iron:1.8,magnesium:56,zinc:1.5},seeded:true},
  {id:"seed_oliveoil",kind:"food",name:"Olive Oil",brand:"",category:"food",serving:{label:"1 tbsp",grams:14},nutr:{calories:119,protein:0,carbs:0,fat:14,satfat:1.9,monofat:10,polyfat:1.4,vitk:8.1,vite:1.9},seeded:true},
  {id:"seed_salmon",kind:"food",name:"Salmon (Atlantic)",brand:"",category:"food",serving:{label:"100 g",grams:100},nutr:{calories:208,protein:20,carbs:0,fat:13,satfat:3.1,omega3:2.3,cholesterol:55,vitd:11,vitb12:3.2,potassium:363},seeded:true},
  {id:"seed_broccoli",kind:"food",name:"Broccoli (cooked)",brand:"",category:"food",serving:{label:"1 cup",grams:156},nutr:{calories:55,protein:4,carbs:11,fat:0.6,fiber:5,vitc:101,vitk:220,calcium:62,potassium:457,vitb9:168},seeded:true},
  {id:"seed_water",kind:"food",name:"Water (16 oz)",brand:"",category:"drink",serving:{label:"16 fl oz",grams:473},nutr:{calories:0,water:473},seeded:true},
  {id:"seed_coffee",kind:"food",name:"Black Coffee",brand:"",category:"drink",serving:{label:"1 cup",grams:237},nutr:{calories:2,caffeine:95,water:237,potassium:116},seeded:true},
  {id:"seed_oj",kind:"food",name:"Orange Juice",brand:"",category:"drink",serving:{label:"1 cup",grams:248},nutr:{calories:112,protein:1.7,carbs:26,fat:0.5,sugar:21,vitc:124,water:218,potassium:496},seeded:true},
];
/* ═══════════ DIET v2 — food illustrations, matcher & label parser ═══════════ */
// Custom flat 2D illustrations drawn specifically for PROGRESS. Each is (size)=>JSX on a 48×48 grid.
const ILLO={
  water:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#D6F0FA"/><path d="M17 15h14l-1.6 18a2 2 0 0 1-2 1.8h-6.8a2 2 0 0 1-2-1.8Z" fill="#fff"/><path d="M16.4 24.5h15.2l-1 11a2 2 0 0 1-2 1.8h-6.8a2 2 0 0 1-2-1.8Z" fill="#32ADE6"/></svg>),
  coffee:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#E7D7C6"/><path d="M15 19h16v9a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7Z" fill="#fff"/><path d="M15 19h16v3a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7Z" fill="#8A5A33"/><path d="M31 21h2.5a3 3 0 0 1 0 6H31" fill="none" stroke="#fff" strokeWidth="2.4"/><path d="M20 11c-1 1.6-1 3 0 4.5M25 11c-1 1.6-1 3 0 4.5" stroke="#B08968" strokeWidth="1.8" fill="none" strokeLinecap="round"/></svg>),
  drink:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#FBD9E7"/><path d="M17 17h14l-1.4 16a2 2 0 0 1-2 1.8h-7.2a2 2 0 0 1-2-1.8Z" fill="#fff"/><path d="M17.5 22h13l-1 11a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8Z" fill="#FF6FA5"/><path d="M27 9l-3 8" stroke="#FF6FA5" strokeWidth="2.2" strokeLinecap="round"/></svg>),
  smoothie:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#E9DCF8"/><path d="M17 20h14l-1.4 13a2 2 0 0 1-2 1.8h-7.2a2 2 0 0 1-2-1.8Z" fill="#fff"/><path d="M17.4 24h13.2l-1 9a2 2 0 0 1-2 1.8h-7.2a2 2 0 0 1-2-1.8Z" fill="#AF7BE8"/><path d="M17.5 20c2-3 11-3 13 0Z" fill="#C9A9F0"/><path d="M28 10l-3 10" stroke="#8E5BD0" strokeWidth="2.2" strokeLinecap="round"/></svg>),
  eggs:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#FDEFC2"/><path d="M15 27c-2-7 4-12 9-11s9 5 8 10c-1 5-6 6-9 6s-7 0-8-5Z" fill="#fff"/><circle cx="25" cy="24" r="5" fill="#FFC53D"/></svg>),
  pancakes:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#F0DCBE"/><ellipse cx="24" cy="30" rx="12" ry="3.4" fill="#C98A4B"/><ellipse cx="24" cy="26" rx="12" ry="3.4" fill="#E0A964"/><ellipse cx="24" cy="22" rx="12" ry="3.4" fill="#C98A4B"/><path d="M19 20c2 2 8 2 10 0l1 4c-2 2-9 2-11 0Z" fill="#F6C45A"/><rect x="21" y="16" width="6" height="4" rx="1" fill="#FFE08A"/></svg>),
  oats:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#EFE6D2"/><path d="M13 23h22a11 11 0 0 1-11 10 11 11 0 0 1-11-10Z" fill="#fff"/><path d="M15 23h18a9 9 0 0 1-9 8 9 9 0 0 1-9-8Z" fill="#D8B987"/><circle cx="20" cy="27" r="1.3" fill="#B2905E"/><circle cx="25" cy="29" r="1.3" fill="#B2905E"/><circle cx="28" cy="26" r="1.3" fill="#B2905E"/></svg>),
  yogurt:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#E7F6EE"/><path d="M14 22h20a10 10 0 0 1-10 11 10 10 0 0 1-10-11Z" fill="#fff"/><path d="M14 22h20v2H14Z" fill="#EDEFF3"/><circle cx="20" cy="20" r="2.4" fill="#7C6CF0"/><circle cx="26" cy="19" r="2.4" fill="#AF7BE8"/><circle cx="23" cy="22" r="2.2" fill="#FF6FA5"/></svg>),
  toast:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#F1E0C4"/><path d="M15 20c0-4 3-6 9-6s9 2 9 6v12a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2Z" fill="#E6B873"/><path d="M19 23h10v7H19Z" fill="#B5793C"/></svg>),
  pasta:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#FBDAD2"/><path d="M12 24h24a12 12 0 0 1-12 11 12 12 0 0 1-12-11Z" fill="#fff"/><path d="M14 24h20a10 10 0 0 1-10 9 10 10 0 0 1-10-9Z" fill="#F6C45A"/><path d="M16 25c3-1 5 1 8 0s5-1 8 0" stroke="#E0A030" strokeWidth="1.6" fill="none"/><circle cx="21" cy="28" r="2.2" fill="#FF5A4D"/><circle cx="28" cy="29" r="2.2" fill="#FF5A4D"/></svg>),
  pizza:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#FCE0C0"/><path d="M24 13l11 20a2 2 0 0 1-1.8 3H14.8a2 2 0 0 1-1.8-3Z" fill="#F6C45A"/><path d="M24 15l9.5 17.3a1 1 0 0 1-.9 1.5H15.4a1 1 0 0 1-.9-1.5Z" fill="#FFE0A3"/><circle cx="24" cy="26" r="2.2" fill="#FF5A4D"/><circle cx="20" cy="31" r="2" fill="#FF5A4D"/><circle cx="28" cy="31" r="2" fill="#FF5A4D"/></svg>),
  burger:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#FCE2C2"/><path d="M13 20c0-5 5-8 11-8s11 3 11 8Z" fill="#E6A95A"/><rect x="13" y="20" width="22" height="3.4" rx="1.5" fill="#54B15A"/><rect x="13" y="23" width="22" height="4" rx="1.5" fill="#8A5A33"/><path d="M13 27h22a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5Z" fill="#E6A95A"/></svg>),
  sandwich:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#E8F3D8"/><path d="M14 16h20l-9 18Z" fill="#E6B873"/><path d="M16 18h16l-7.5 13Z" fill="#FFF0C8"/><path d="M17 21h14l-6.5 9Z" fill="#54B15A"/><path d="M18.5 23.5h11l-5 7Z" fill="#FF8A66"/></svg>),
  salad:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#E2F4DF"/><path d="M12 23h24a12 12 0 0 1-12 12 12 12 0 0 1-12-12Z" fill="#fff"/><path d="M14 23h20a10 10 0 0 1-10 10 10 10 0 0 1-10-10Z" fill="#54B15A"/><circle cx="20" cy="27" r="2.4" fill="#79C96E"/><circle cx="27" cy="27" r="2.4" fill="#30B350"/><circle cx="24" cy="30" r="2.2" fill="#FF5A4D"/></svg>),
  soup:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#FCE4C4"/><path d="M11 24h26a13 13 0 0 1-13 11 13 13 0 0 1-13-11Z" fill="#fff"/><path d="M13 24h22a11 11 0 0 1-11 9 11 11 0 0 1-11-9Z" fill="#F0A64E"/><path d="M21 13c-1.4 1.8-1.4 3.4 0 5.2M27 13c-1.4 1.8-1.4 3.4 0 5.2" stroke="#D98B3A" strokeWidth="1.8" fill="none" strokeLinecap="round"/></svg>),
  rice:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#EFEFF2"/><path d="M12 23h24a12 12 0 0 1-12 12 12 12 0 0 1-12-12Z" fill="#fff"/><path d="M13.5 23c3-5 18-5 21 0Z" fill="#F4F4F6"/><circle cx="19" cy="20.5" r="1.1" fill="#CBD2DC"/><circle cx="23" cy="19.5" r="1.1" fill="#CBD2DC"/><circle cx="27" cy="20.5" r="1.1" fill="#CBD2DC"/><circle cx="25" cy="21.5" r="1.1" fill="#CBD2DC"/></svg>),
  chicken:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#F3DEC4"/><path d="M28 14a7 7 0 0 1 2 11l-9 9a4.5 4.5 0 1 1-5-5l9-9a7 7 0 0 1 3-6Z" fill="#D79A5C"/><path d="M17 30l-3 3m3-3a2.6 2.6 0 1 0-.1 0Z" fill="#fff" stroke="#E7E0D3" strokeWidth="1"/></svg>),
  meat:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#F6D4CE"/><path d="M15 20c0-4 5-7 10-7s9 3 9 8-5 11-11 11-9-4-9-8c0-2 1-3 1-4Z" fill="#C14A3E"/><path d="M18 22c0-2.5 3.5-4.5 7-4.5s6 2 6 5-3.5 7-7.5 7S17 26 17 24c0-1 .5-1.5 1-2Z" fill="#E3786B"/></svg>),
  fish:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#D7EEF7"/><path d="M12 24c4-6 12-8 18-6 2 .7 4 2 5 6-1 4-3 5.3-5 6-6 2-14 0-18-6Z" fill="#F08A5A"/><path d="M35 24l5-3v6Z" fill="#E07A4A"/><circle cx="18" cy="22" r="1.4" fill="#fff"/><path d="M24 20c2 2 2 6 0 8" stroke="#E07A4A" strokeWidth="1.4" fill="none"/></svg>),
  fruit:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#E4F3DB"/><path d="M24 16c-2-2-7-2-8 2-1.4 5 2 13 5 14 1.4.5 2 .5 3 0 3-1 6.4-9 5-14-1-4-3-4-5-2Z" fill="#FF5A4D"/><path d="M24 16c1-3 3-4 5-4-1 2-2 3.5-5 4Z" fill="#54B15A"/></svg>),
  veggie:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#DFF2DC"/><circle cx="19" cy="19" r="4.5" fill="#3FA84E"/><circle cx="26" cy="18" r="4.5" fill="#4CB85B"/><circle cx="29" cy="22" r="4" fill="#3FA84E"/><circle cx="22" cy="21" r="4.5" fill="#54C063"/><path d="M20 23h8l-1.5 9a2 2 0 0 1-2 1.6h-1a2 2 0 0 1-2-1.6Z" fill="#9BD98A"/></svg>),
  nuts:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#EFE1CC"/><path d="M19 16c3-2 5 1 5 4s-1 8-4 9-5-3-4-7c.6-2.4 1.6-4.8 3-6Z" fill="#C89B63"/><path d="M27 20c3-1 4 2 3.6 5s-2.6 6-5 5.6-2.6-4-1.6-7c.6-1.8 1.4-3.2 3-3.6Z" fill="#B5894F"/></svg>),
  dessert:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#FBDCEB"/><path d="M16 26h16l-2 8a2 2 0 0 1-2 1.6h-8a2 2 0 0 1-2-1.6Z" fill="#E7B873"/><path d="M15 26c1-5 4-7 9-7s8 2 9 7Z" fill="#FF6FA5"/><circle cx="24" cy="15" r="2" fill="#FF5A4D"/></svg>),
  cheese:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#FBEFC6"/><path d="M14 30l18-11 3 5-3 9a2 2 0 0 1-2 1.4H16a2 2 0 0 1-2-2Z" fill="#F6C945"/><path d="M14 30l18-11" stroke="#E0B23A" strokeWidth="1.4"/><circle cx="20" cy="30" r="1.6" fill="#E8C24A"/><circle cx="27" cy="29" r="1.4" fill="#E8C24A"/></svg>),
  bowl:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#D9F0EC"/><path d="M12 23h24a12 12 0 0 1-12 12 12 12 0 0 1-12-12Z" fill="#fff"/><path d="M14 23h20a10 10 0 0 1-10 10 10 10 0 0 1-10-10Z" fill="#35C2A8"/><circle cx="20" cy="27" r="2" fill="#7FE0CF"/><circle cx="27" cy="27" r="2" fill="#7FE0CF"/></svg>),
  plate:s=>(<svg width={s} height={s} viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#E7EAF0"/><circle cx="24" cy="24" r="12" fill="#fff"/><circle cx="24" cy="24" r="7.5" fill="#EDF0F5"/><rect x="9" y="17" width="2.2" height="14" rx="1.1" fill="#9AA6B6"/><rect x="37" y="17" width="2.2" height="14" rx="1.1" fill="#9AA6B6"/></svg>),
};
const ILLO_KEYS=Object.keys(ILLO);
// Pick an illustration from a food/dish name (+ optional extra text from ingredients). Ordered: most specific first.
function illoKey(name,extra){
  const t=((name||"")+" "+(extra||"")).toLowerCase();
  const has=re=>re.test(t);
  if(has(/smoothie|protein shake|milkshake|frapp/))return"smoothie";
  if(has(/coffee|espresso|latte|cappuccino|mocha|americano/))return"coffee";
  if(has(/\bwater\b|sparkling water|seltzer/))return"water";
  if(has(/juice|soda|cola|lemonade|gatorade|kool|punch|iced tea|\btea\b|matcha/))return"drink";
  if(has(/pancake|waffle|french toast/))return"pancakes";
  if(has(/yogurt|yoghurt|parfait|skyr/))return"yogurt";
  if(has(/oat|oatmeal|porridge|granola|muesli|cereal|overnight/))return"oats";
  if(has(/egg|omelet|omelette|scramble|frittata|benedict/))return"eggs";
  if(has(/pizza/))return"pizza";
  if(has(/pasta|spaghetti|noodle|ramen|mac\b|macaroni|penne|lasagna|fettuccine|udon|linguine/))return"pasta";
  if(has(/burger|cheeseburger|hamburger/))return"burger";
  if(has(/sandwich|\bsub\b|wrap|taco|burrito|quesadilla|panini|bagel.*(cream|lox)|blt/))return"sandwich";
  if(has(/soup|stew|chili|broth|bisque|chowder|ramen broth/))return"soup";
  if(has(/salad|greens|caesar|slaw/))return"salad";
  if(has(/salmon|tuna|fish|cod|tilapia|shrimp|seafood|sushi|crab|lobster/))return"fish";
  if(has(/chicken|turkey|poultry|nugget/))return"chicken";
  if(has(/steak|beef|pork|bacon|sausage|ham\b|ribeye|sirloin|meatball|lamb|brisket/))return"meat";
  if(has(/toast|bread|bagel|muffin|biscuit|croissant|roll\b/))return"toast";
  if(has(/rice|quinoa|couscous|grain bowl|poke/))return"rice";
  if(has(/cake|cookie|brownie|donut|doughnut|ice cream|candy|chocolate|dessert|pie\b|pastry|cupcake/))return"dessert";
  if(has(/cheese|feta|cheddar|mozzarella|parmesan/))return"cheese";
  if(has(/almond|peanut|cashew|walnut|pistachio|\bnut|trail mix/))return"nuts";
  if(has(/apple|banana|berry|blueberr|strawberr|orange\b|grape|mango|melon|peach|pear|fruit|kiwi|pineapple/))return"fruit";
  if(has(/broccoli|spinach|carrot|kale|asparagus|pepper|zucchini|cauliflower|vegetable|veggie|avocado|cucumber|tomato/))return"veggie";
  if(has(/bowl/))return"bowl";
  return"plate";
}
// Parse OCR text from a Nutrition Facts panel into {serving:{label,grams}, nutr:{...}}. Best-effort; blanks stay blank.
// OCR-tolerant nutrition-label parser: forgives common OCR errors (o→0, stray chars, loose spacing,
// comma decimals) and finds the number nearest each keyword rather than requiring an exact format.
function parseNutritionLabel(raw){
  const low=(raw||"").replace(/ /g," ").replace(/[|¡!]/g," ").toLowerCase();
  const toNum=s=>{if(s==null)return null;let t=String(s).replace(/o/gi,"0").replace(/,/g,".").replace(/[^0-9.]/g,"");const pr=t.split(".");if(pr.length>2)t=pr[0]+"."+pr.slice(1).join("");if(t===""||t===".")return null;const v=parseFloat(t);return isNaN(v)?null:v;};
  const out={serving:{label:"",grams:""},nutr:{}};
  let sm=low.match(/serv(?:ing)?\.?\s*size[^0-9a-z(]{0,4}([a-z0-9\/.\s-]*?)\(?\s*([\d.]+)\s*g\s*\)?/);
  if(sm){out.serving.label=sm[1].replace(/\s+/g," ").trim().slice(0,28);const g=toNum(sm[2]);if(g!=null)out.serving.grams=String(g);}
  else{const gm=low.match(/\(\s*([\d.]+)\s*g\s*\)/);if(gm){const g=toNum(gm[1]);if(g!=null)out.serving.grams=String(g);}const lm=low.match(/serv(?:ing)?\.?\s*size[:\s]*([a-z0-9\/.\s-]+)/);if(lm)out.serving.label=lm[1].replace(/\s+/g," ").trim().slice(0,28);}
  const set=(id,v)=>{if(v!=null&&!isNaN(v))out.nutr[id]=v;};
  const grab=(kw,unit)=>{const re=new RegExp(kw+"[^0-9oO]{0,8}([0-9oO]{1,5}(?:[.,][0-9oO]{1,2})?)\\s*"+(unit||""),"i");const m=low.match(re);return m?toNum(m[1]):null;};
  set("calories",grab("cal(?:ories|orie)?",""));
  set("fat",grab("t[o0]ta[l1]\\s*fat","g"));
  set("satfat",grab("sat(?:urated)?\\s*fat","g"));
  set("transfat",grab("trans\\s*(?:fat)?","g"));
  set("cholesterol",grab("ch[o0]+[l1]ester[o0][l1]","mg"));
  set("sodium",grab("s[o0]dium","mg"));
  set("carbs",grab("(?:t[o0]ta[l1]\\s*)?carb(?:[o0]hydrates?|s)?","g"));
  set("fiber",grab("(?:dietary\\s*)?fib(?:er|re)","g"));
  let sug=grab("t[o0]ta[l1]\\s*sugars?","g");if(sug==null)sug=grab("sugars?","g");set("sugar",sug);
  let add=grab("added\\s*sugars?","g");if(add==null){const m=low.match(/inc[l1]udes[^0-9]{0,6}([0-9.]+)\s*g\s*added/i);add=m?toNum(m[1]):null;}set("addedsugar",add);
  set("protein",grab("pr[o0]te[il1]n","g"));
  set("potassium",grab("p[o0]tassium","mg"));
  set("calcium",grab("ca[l1]cium","mg"));
  set("iron",grab("ir[o0]n","mg"));
  set("vitd",grab("vitamin\\s*d","mcg"));
  return out;
}
function preprocessForOCR(dataUrl){
  return new Promise(resolve=>{
    try{
      if(typeof document==="undefined")return resolve(dataUrl);
      const img=new Image();
      img.onload=()=>{try{
        let w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;if(!w||!h)return resolve(dataUrl);
        const scale=Math.min(3,Math.max(1,1500/Math.max(w,h)));
        const cw=Math.round(w*scale),ch=Math.round(h*scale);
        const cv=document.createElement("canvas");cv.width=cw;cv.height=ch;
        const ctx=cv.getContext("2d");ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.drawImage(img,0,0,cw,ch);
        const idata=ctx.getImageData(0,0,cw,ch),d=idata.data,hist=new Array(256).fill(0);
        for(let i=0;i<d.length;i+=4){const g=(d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114)|0;d[i]=d[i+1]=d[i+2]=g;hist[g]++;}
        const total=cw*ch;let sumAll=0;for(let i=0;i<256;i++)sumAll+=i*hist[i];
        let sumB=0,wB=0,maxVar=-1,thr=140;
        for(let i=0;i<256;i++){wB+=hist[i];if(!wB)continue;const wF=total-wB;if(wF<=0)break;sumB+=i*hist[i];const mB=sumB/wB,mF=(sumAll-sumB)/wF,v=wB*wF*(mB-mF)*(mB-mF);if(v>maxVar){maxVar=v;thr=i;}}
        const t2=thr+8;
        for(let i=0;i<d.length;i+=4){const v=d[i]>t2?255:0;d[i]=d[i+1]=d[i+2]=v;}
        ctx.putImageData(idata,0,0);
        resolve(cv.toDataURL("image/png"));
      }catch(e){resolve(dataUrl);}};
      img.onerror=()=>resolve(dataUrl);
      img.src=dataUrl;
    }catch(e){resolve(dataUrl);}
  });
}


// Circular progress ring (SVG). Center content passed as children.
function Ring({value,goal,size=120,stroke=12,color,children}){
  const r=(size-stroke)/2,c=2*Math.PI*r,pct=goal>0?Math.max(0,Math.min(1,value/goal)):0;
  return(<div style={{position:"relative",width:size,height:size,flexShrink:0}}>
    <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={C.surfaceDim} strokeWidth={stroke}/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c*(1-pct)} style={{transition:"stroke-dashoffset 0.7s cubic-bezier(0.34,1.2,0.64,1)"}}/>
    </svg>
    <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",textAlign:"center"}}>{children}</div>
  </div>);
}
const seedWH=[{id:"h6",date:"2026-03-15",split:"upper",exercises:[{name:"Bench Press",sets:[{w:50,r:10},{w:60,r:6}]},{name:"Lat Pull Down",sets:[{w:54,r:8},{w:59,r:7}]}]}];
const seedBW=[{date:"2025-10-01",weight:72.5},{date:"2026-01-01",weight:74.5},{date:"2026-03-01",weight:75.2},{date:"2026-03-29",weight:75.8}];
const seedTx={"2026-03-01":[{id:"t14",type:"out",amount:26.5,desc:"Sunday"}],"2026-03-06":[{id:"t16",type:"in",amount:30,desc:"Income"}]};
const defSettings={morningStart:5,morningEnd:12,nightStart:18,nightEnd:23,reflectHour:21,reviewDay:0,netWorthGoal:1000,debtWarningThreshold:1000,focusTransferHour:22,
  nwMin:0,nwTarget:1000,debtMax:1000,debtTarget:0,planDay:0,
  quickActions:["focus","workout","weight","journal"], // configurable + bar shortcut ids, in order
  reviewTemplates:[], // saved Stat Review decks
  splitRatio:0.64}; // Today split-screen: grid share of width on wide screens
const QA_DEFAULT=["focus","workout","weight","journal"]; // fallback when none saved

// ─── Budget categories (spec's taxonomy) ───
const TX_CATEGORIES=["Food","Transportation","Housing","Utilities","Entertainment","Shopping","Healthcare","Travel","Investments","Subscriptions","Income","Transfers","Other"];
const CAT_COLORS={Food:"#FF9F0A",Transportation:"#0A84FF",Housing:"#AF52DE",Utilities:"#32ADE6",Entertainment:"#FF2D55",Shopping:"#FF453A",Healthcare:"#FF375F",Travel:"#64D2FF",Investments:"#32D583",Subscriptions:"#BF5AF2",Income:"#30D158",Transfers:"#8E99A8",Other:"#98A2B3"};
// Seed merchant keywords → category. Substring match on the lowercased description.
const SEED_MERCHANTS={
  chipotle:"Food",mcdonald:"Food",starbucks:"Food",dunkin:"Food",subway:"Food",wendy:"Food","taco bell":"Food",chick:"Food",panera:"Food","five guys":"Food","whole foods":"Food",trader:"Food",kroger:"Food",safeway:"Food",aldi:"Food",publix:"Food",costco:"Food",restaurant:"Food",cafe:"Food",coffee:"Food",grocery:"Food",doordash:"Food",grubhub:"Food",ubereats:"Food","uber eats":"Food",
  chevron:"Transportation",shell:"Transportation",exxon:"Transportation",arco:"Transportation",mobil:"Transportation",gas:"Transportation",uber:"Transportation",lyft:"Transportation",parking:"Transportation",transit:"Transportation",metro:"Transportation",
  rent:"Housing",mortgage:"Housing",landlord:"Housing",hoa:"Housing",
  electric:"Utilities",pge:"Utilities",comcast:"Utilities",xfinity:"Utilities",verizon:"Utilities",att:"Utilities",tmobile:"Utilities","t-mobile":"Utilities",internet:"Utilities",utility:"Utilities",
  netflix:"Subscriptions",spotify:"Subscriptions",hulu:"Subscriptions",disney:"Subscriptions",audible:"Subscriptions","prime video":"Subscriptions",youtube:"Subscriptions",patreon:"Subscriptions",icloud:"Subscriptions",dropbox:"Subscriptions",notion:"Subscriptions",
  amazon:"Shopping",target:"Shopping",walmart:"Shopping",ebay:"Shopping",etsy:"Shopping","best buy":"Shopping",nike:"Shopping",apple:"Shopping",ikea:"Shopping","home depot":"Shopping",
  cvs:"Healthcare",walgreens:"Healthcare",pharmacy:"Healthcare",doctor:"Healthcare",dental:"Healthcare",clinic:"Healthcare",hospital:"Healthcare",
  delta:"Travel",southwest:"Travel",airbnb:"Travel",hotel:"Travel",marriott:"Travel",hilton:"Travel",expedia:"Travel",airline:"Travel",airlines:"Travel",flight:"Travel",
  vanguard:"Investments",fidelity:"Investments",schwab:"Investments",robinhood:"Investments",coinbase:"Investments",brokerage:"Investments",
  amc:"Entertainment",cinema:"Entertainment",movie:"Entertainment",theater:"Entertainment",steam:"Entertainment",playstation:"Entertainment",xbox:"Entertainment",concert:"Entertainment",
  payroll:"Income",salary:"Income",paycheck:"Income",deposit:"Income",venmo:"Transfers",zelle:"Transfers",paypal:"Transfers"
};

/* ═══ REFLECTION PROMPTS — rotate based on day quality ═══ */
const REFLECT_PROMPTS={
  great:["What worked today?","What's one thing you want to repeat tomorrow?","Who or what helped you show up?","When did you feel most yourself today?"],
  good:["What's one win, however small?","What surprised you today?","Where did you choose discipline over comfort?","One sentence: how did today actually feel?"],
  mid:["What got in the way today?","What were you avoiding?","Where did you spend energy that didn't matter?","If today happened again, what's the one thing you'd change?"],
  poor:["What was the hardest part of today?","What were you telling yourself when you skipped things?","What's one thing tomorrow that's non-negotiable?","Be honest — what are you actually afraid of right now?"],
  any:["One thing for tomorrow.","What are you grateful for, right now?","What's the version of you that you want to be tomorrow?","What's one sentence to your future self about today?"]
};
const pickPrompts=(pct)=>{const tier=pct>=80?"great":pct>=60?"good":pct>=30?"mid":"poor";const a=REFLECT_PROMPTS[tier];const b=REFLECT_PROMPTS.any;const seed=new Date().getDate();return[a[seed%a.length],b[(seed*7)%b.length]];};

/* ═══ GOAL CADENCE PARSER — extracts target frequency from natural-language goal text ═══ */
// Returns { text, cadence, targetDays, weeklyPace, type }
//   type: "recurring" | "check" | "vague"
//   cadence: "daily" | "weekly" | "monthly" | null
//   targetDays: number of days per month the user should hit
//   weeklyPace: derived days per week
function parseGoal(input){
  let text=input.trim();let cadence=null;let targetDays=null;let type="recurring";let isVague=false;
  // N days/week
  let m=text.match(/(\d+)\s*(?:days?|x|times?)?\s*(?:a|per|\/)?\s*(?:week|wk)/i);
  if(m){const n=parseInt(m[1]);targetDays=Math.round(n*4.3);cadence="weekly";text=text.replace(m[0],"").trim();}
  // N days/month
  if(!targetDays){m=text.match(/(\d+)\s*(?:days?|x|times?)?\s*(?:a|per|\/)?\s*(?:month|mo)/i);if(m){targetDays=parseInt(m[1]);cadence="monthly";text=text.replace(m[0],"").trim();}}
  // daily / every day
  if(!targetDays){m=text.match(/\b(daily|every ?day|everyday)\b/i);if(m){targetDays=30;cadence="daily";text=text.replace(m[0],"").trim();}}
  // most days ~75%
  if(!targetDays){m=text.match(/\bmost days\b/i);if(m){targetDays=23;cadence="weekly";text=text.replace(m[0],"").trim();}}
  // few times a week ~40%
  if(!targetDays){m=text.match(/\bfew times (?:a|per) week\b/i);if(m){targetDays=12;cadence="weekly";text=text.replace(m[0],"").trim();}}
  // one-time goal markers
  if(!targetDays&&/\b(finish|complete|sign|buy|launch|ship|get|achieve)\b/i.test(text)){type="check";}
  // vague aspirations
  if(!targetDays&&type==="recurring"&&/\bmore\b/i.test(text)){isVague=true;}
  // Clean up trailing connectors
  text=text.replace(/\s+(at least|around|about|roughly)\s*$/i,"").replace(/\s*(,|\.|-)?\s*$/,"").replace(/\s+/g," ").trim();
  const weeklyPace=targetDays?Math.round((targetDays/30)*7*10)/10:null;
  return{text,cadence,targetDays,weeklyPace,type,isVague};
}

/* ═══ NATURAL LANGUAGE PARSER for quick capture ═══ */
function parseQuick(input){
  let text=input.trim();let diff="medium";let proof=false;let when="today";let recurring=false;let group=null;
  // difficulty markers
  if(/!hard\b/i.test(text)){diff="hard";text=text.replace(/!hard\b/i,"").trim();}
  else if(/!easy\b/i.test(text)){diff="easy";text=text.replace(/!easy\b/i,"").trim();}
  else if(/!med(ium)?\b/i.test(text)){diff="medium";text=text.replace(/!med(ium)?\b/i,"").trim();}
  // photo proof
  if(/(?:📷|📸|\+photo|\bphoto\b)/i.test(text)){proof=true;text=text.replace(/(?:📷|📸|\+photo|\bphoto\b)/gi,"").trim();}
  // recurring
  if(/\b(every ?day|daily)\b/i.test(text)){recurring=true;text=text.replace(/\b(every ?day|daily)\b/i,"").trim();}
  // group
  if(/\b(morning|evening|night)\b/i.test(text)){const m=text.match(/\b(morning|evening|night)\b/i);group=m[1].toLowerCase()==="evening"?"night":m[1].toLowerCase();text=text.replace(/\b(morning|evening|night)\b/i,"").trim();}
  // when
  if(/\btomorrow\b/i.test(text)){when="tomorrow";text=text.replace(/\btomorrow\b/i,"").trim();}
  else if(/\btoday\b/i.test(text)){when="today";text=text.replace(/\btoday\b/i,"").trim();}
  // weekday
  const days=["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
  for(let i=0;i<7;i++){const re=new RegExp(`\\b${days[i]}\\b`,"i");if(re.test(text)){when=days[i];text=text.replace(re,"").trim();break;}}
  text=text.replace(/\s+/g," ").trim();
  return{text,diff,proof,when,recurring,group};
}
const whenToDate=(when)=>{const d=new Date();if(when==="today")return d;if(when==="tomorrow"){d.setDate(d.getDate()+1);return d;}const days=["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];const idx=days.indexOf(when);if(idx>=0){const cur=d.getDay();let diff=idx-cur;if(diff<=0)diff+=7;d.setDate(d.getDate()+diff);return d;}return d;};

/* ═══ REACTIVE BANNER — this is the identity piece ═══ */
function BannerScene({mode,dayPct,morningPct,eveningPct}){
  // Linear interpolation helper
  const lerp=(a,b,t)=>Math.round(a+(b-a)*t);
  const lerpHex=(c1,c2,t)=>{const p=x=>parseInt(x.slice(1),16);const r1=(p(c1)>>16)&255,g1=(p(c1)>>8)&255,b1=p(c1)&255;const r2=(p(c2)>>16)&255,g2=(p(c2)>>8)&255,b2=p(c2)&255;return `rgb(${lerp(r1,r2,t)},${lerp(g1,g2,t)},${lerp(b1,b2,t)})`;};
  // Morning: interpolate dark pre-dawn → bright day blue as morningPct grows
  const mt=Math.max(0,Math.min(1,morningPct/100));
  let skyA,skyB,skyC,groundColor,mountainColor,treeBase,treeCanopy,treeCanopyMid,treeCanopyTop;
  if(mode==="morning"){
    // Dark navy/indigo → warm dawn pink → full bright daylight blue
    skyA=lerpHex("#1E293B","#7DB9E8",mt); // top of sky
    skyB=lerpHex("#3B2E4E","#BEE0F5",mt); // middle (dawn pink → light blue)
    skyC=lerpHex("#5B4E6E","#E8F4FB",mt); // horizon (warm → nearly white)
    groundColor=lerpHex("#131A2B","#2D5F4E",mt);
    mountainColor=lerpHex("#1E1B2E","#4A7A8E",mt);
    treeBase=lerpHex("#2C1810","#3E2723",mt);
    treeCanopy=lerpHex("#1F3B2E","#2F5F3F",mt);
    treeCanopyMid=lerpHex("#2A5040","#3F7F4F",mt);
    treeCanopyTop=lerpHex("#34664F","#4F9F5F",mt);
  }else if(mode==="day"){
    // Full bright daylight — stays bright regardless, only sun position shifts
    skyA="#5FA8D9";skyB="#9ECBEB";skyC="#E0EFF8";
    groundColor="#2D5F4E";mountainColor="#4A7A8E";
    treeBase="#3E2723";treeCanopy="#2F5F3F";treeCanopyMid="#3F7F4F";treeCanopyTop="#4F9F5F";
  }else{
    // Evening: moody twilight. Darkens slightly as eveningPct grows (going to bed = deepest night)
    const et=Math.max(0,Math.min(1,eveningPct/100));
    skyA=lerpHex("#2B2440","#0D1022",et);
    skyB=lerpHex("#4A3055","#1F1A35",et);
    skyC=lerpHex("#7A4560","#3B2E4E",et);
    groundColor=lerpHex("#1A1525","#08060F",et);
    mountainColor=lerpHex("#2B1F3B","#141020",et);
    treeBase="#1C0F1E";treeCanopy="#1A2E24";treeCanopyMid="#233F30";treeCanopyTop="#2D4F3C";
  }
  // Sun arc is split into thirds across the three tabs so the sun tracks continuously through the day:
  //   Morning tab → first 1/3 of the arc (horizon-left to upper-left)
  //   All Day tab → middle 1/3 (upper-left to upper-right, across the peak)
  //   Evening tab → final 1/3 (upper-right back down to horizon-right)
  // Within each tab, the sun's position along that third is driven by that tab's own completion %.
  const mtm=Math.max(0,Math.min(1,morningPct/100));
  const eta=Math.max(0,Math.min(1,eveningPct/100));
  const dyt=Math.max(0,Math.min(1,dayPct/100));
  let arcProgress;
  if(mode==="morning")arcProgress=mtm*(1/3);
  else if(mode==="day")arcProgress=(1/3)+dyt*(1/3);
  else arcProgress=(2/3)+eta*(1/3);
  const angle=Math.PI*(1-arcProgress);
  const sunX=200+Math.cos(angle)*160;
  const sunY=180-Math.sin(angle)*130;
  // Sun color shifts with context
  const sunColor=mode==="evening"?"#E85A2B":mode==="morning"?(mtm>0.6?"#FFE066":mtm>0.3?"#FFB84D":"#E85A2B"):"#FFEB66";
  const sunGlow=mode==="evening"?(0.5-eta*0.3):(mode==="morning"?0.3+mtm*0.4:0.65);
  // Moon only appears once evening is fully complete — sun has set, night has arrived
  const showMoon=mode==="evening"&&eta>=1;
  // Sun shows in all three modes (sun sets through evening into horizon)
  const showSun=!showMoon;
  // Stars: visible in evening (fading in as it darkens), fade as morning lightens, hidden in day
  const showStars=mode==="evening"||(mode==="morning"&&mtm<0.5);
  const starOpacity=mode==="evening"?(0.3+eta*0.5):(mode==="morning"?(1-mtm*2):0);
  // Trees: only react in morning (grow with morningPct), frozen in day/evening
  const growValue=mode==="morning"?mtm:mode==="day"?1:1;
  const trees=[{x:80,s:0.95,grow:growValue},{x:200,s:1.15,grow:growValue},{x:320,s:0.9,grow:growValue}];
  return(
    <svg key={mode} viewBox="0 0 400 200" className="banner-fade" style={{width:"100%",height:"100%",display:"block"}} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skyA}/><stop offset="0.55" stopColor={skyB}/><stop offset="1" stopColor={skyC}/>
        </linearGradient>
        <radialGradient id="sung"><stop offset="0" stopColor={sunColor} stopOpacity="1"/><stop offset="1" stopColor={sunColor} stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="400" height="200" fill="url(#sky)"/>
      {showStars&&[...Array(22)].map((_,i)=>{const sx=(i*53)%400,sy=(i*37)%100;return <circle key={i} cx={sx} cy={sy} r={(i%3)*0.4+0.5} fill="#F8F5EC" opacity={starOpacity*(0.4+(i%3)*0.2)}/>;})}
      {/* Sun */}
      {!showMoon&&<g><circle cx={sunX} cy={sunY} r="36" fill={sunColor} opacity={sunGlow*0.35} style={{animation:"sunPulse 4s ease-in-out infinite"}}/><circle cx={sunX} cy={sunY} r="20" fill="url(#sung)" opacity={sunGlow+0.3}/><circle cx={sunX} cy={sunY} r="12" fill={sunColor}/></g>}
      {/* Moon for evening */}
      {showMoon&&<g><circle cx="320" cy="48" r="22" fill="#F8F5EC" opacity="0.12"/><circle cx="320" cy="48" r="14" fill="#F8F5EC" opacity="0.95"/><circle cx="326" cy="44" r="12" fill={skyA} opacity="0.85"/></g>}
      {/* Mountains */}
      <path d="M0,150 L60,110 L110,135 L170,95 L230,130 L290,100 L350,125 L400,110 L400,200 L0,200 Z" fill={mountainColor} opacity="0.85"/>
      <path d="M0,165 L80,140 L160,155 L240,135 L320,155 L400,145 L400,200 L0,200 Z" fill={groundColor} opacity="0.92"/>
      <rect x="0" y="172" width="400" height="28" fill={groundColor}/>
      {/* Trees */}
      {trees.map((t,i)=>{const h=8+t.grow*28;const lw=6+t.grow*14;return(
        <g key={i} transform={`translate(${t.x},172)`}>
          <rect x="-2" y={-h*0.4} width="4" height={h*0.4} fill={treeBase}/>
          <rect x="-3" y="-4" width="6" height="4" fill={treeBase}/>
          {t.grow>0.1&&<polygon points={`${-lw},${-h*0.4} 0,${-h} ${lw},${-h*0.4}`} fill={treeCanopy}/>}
          {t.grow>0.4&&<polygon points={`${-lw*0.8},${-h*0.6} 0,${-h*1.15} ${lw*0.8},${-h*0.6}`} fill={treeCanopyMid}/>}
          {t.grow>0.7&&<polygon points={`${-lw*0.6},${-h*0.8} 0,${-h*1.3} ${lw*0.6},${-h*0.8}`} fill={treeCanopyTop}/>}
          {t.grow<=0.1&&<g stroke={treeBase} strokeWidth="1.2" fill="none"><line x1="0" y1={-h*0.4} x2={-lw*0.5} y2={-h*0.7}/><line x1="0" y1={-h*0.4} x2={lw*0.5} y2={-h*0.7}/></g>}
        </g>
      );})}
    </svg>
  );
}

/* ═══ UI Bits ═══ */
function Overlay({open,onClose,title,children,wide}){if(!open)return null;return(<div style={{position:"fixed",inset:0,zIndex:200,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={onClose}><div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(5,8,16,0.75)",backdropFilter:"blur(10px)"}} /><div className="modal-box" onClick={e=>e.stopPropagation()} style={{position:"relative",background:C.surface,color:C.text,borderRadius:18,padding:24,width:"92%",maxWidth:wide?640:520,maxHeight:"85vh",overflowY:"auto",border:`1px solid ${C.hairline}`,boxShadow:"0 24px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04) inset"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}><h3 style={{fontSize:11,fontWeight:600,margin:0,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.1em"}}>{title}</h3><button className="press" onClick={onClose} style={{background:C.surfaceHi,border:`1px solid ${C.hairline}`,color:C.textDim,fontSize:16,cursor:"pointer",width:30,height:30,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center"}}>×</button></div>{children}</div></div>);}

function ProofModal({open,onClose,name,onDone}){if(!open)return null;let fileEl=null;const hf=e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>{onDone(ev.target.result);onClose();};r.readAsDataURL(f);};return(<div style={{position:"fixed",inset:0,zIndex:250,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={onClose}><div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.55)",backdropFilter:"blur(8px)"}} /><div className="modal-box" onClick={e=>e.stopPropagation()} style={{position:"relative",background:"#111",borderRadius:24,padding:32,width:"86%",maxWidth:360,textAlign:"center"}}><div style={{fontSize:12,fontWeight:600,color:"rgba(255,255,255,0.4)",marginBottom:8}}>Photo Proof Required</div><div style={{fontSize:15,fontWeight:600,color:"#fff",marginBottom:24}}>{name}</div><input ref={el=>fileEl=el} type="file" accept="image/*" capture="environment" onChange={hf} style={{display:"none"}} /><button onClick={()=>fileEl?.click()} style={{width:160,height:160,borderRadius:20,background:"rgba(255,255,255,0.05)",border:"2px dashed rgba(255,255,255,0.15)",margin:"0 auto 24px",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:6,cursor:"pointer"}}><span style={{fontSize:44}}>📸</span><span style={{fontSize:12,color:"rgba(255,255,255,0.5)",fontWeight:600}}>Tap to Open Camera</span></button><button onClick={onClose} style={{background:"transparent",border:"1px solid rgba(255,255,255,0.12)",borderRadius:10,color:"rgba(255,255,255,0.4)",fontSize:12,cursor:"pointer",padding:"10px 24px"}}>Cancel</button></div></div>);}

/* ═══ VIDEO JOURNAL STORAGE ═══ */
// Video blobs are large, so they live in IndexedDB (keyed by entry id) rather than localStorage.
// Only lightweight metadata (id, note, timestamp, duration) is kept in app state + localStorage.
const VJ_DB="progress-vj",VJ_STORE="videos";
function vjOpen(){return new Promise((res,rej)=>{const r=indexedDB.open(VJ_DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(VJ_STORE))r.result.createObjectStore(VJ_STORE);};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function vjPut(id,blob){const db=await vjOpen();return new Promise((res,rej)=>{const tx=db.transaction(VJ_STORE,"readwrite");tx.objectStore(VJ_STORE).put(blob,id);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}
async function vjGet(id){const db=await vjOpen();return new Promise((res,rej)=>{const tx=db.transaction(VJ_STORE,"readonly");const rq=tx.objectStore(VJ_STORE).get(id);rq.onsuccess=()=>res(rq.result||null);rq.onerror=()=>rej(rq.error);});}
async function vjDel(id){const db=await vjOpen();return new Promise((res,rej)=>{const tx=db.transaction(VJ_STORE,"readwrite");tx.objectStore(VJ_STORE).delete(id);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}
const fmtDur=ms=>{const s=Math.floor((ms||0)/1000);return`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;};

/* ═══ VIDEO RECORDER MODAL — live camera capture via MediaRecorder ═══ */
function VideoRecorderModal({open,onClose,onSave,dateLabel}){
  const videoRef=useRef(null);
  const streamRef=useRef(null);
  const recRef=useRef(null);
  const chunksRef=useRef([]);
  const startRef=useRef(0);
  const[phase,setPhase]=useState("idle"); // idle | recording | review
  const[elapsed,setElapsed]=useState(0);
  const[err,setErr]=useState(null);
  const[blob,setBlob]=useState(null);
  const[previewUrl,setPreviewUrl]=useState(null);
  const[saving,setSaving]=useState(false);

  // Acquire camera when the modal opens; tear everything down when it closes.
  useEffect(()=>{
    if(!open)return;
    let active=true;
    setPhase("idle");setElapsed(0);setErr(null);setBlob(null);setPreviewUrl(null);setSaving(false);
    (async()=>{
      try{
        const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user"},audio:true});
        if(!active){stream.getTracks().forEach(t=>t.stop());return;}
        streamRef.current=stream;
        if(videoRef.current){videoRef.current.srcObject=stream;videoRef.current.muted=true;videoRef.current.play().catch(()=>{});}
      }catch(e){setErr("Camera unavailable. Check permissions, or upload a file instead.");}
    })();
    return()=>{active=false;if(streamRef.current){streamRef.current.getTracks().forEach(t=>t.stop());streamRef.current=null;}};
  },[open]);

  // Tick the elapsed timer while recording.
  useEffect(()=>{if(phase!=="recording")return;const id=setInterval(()=>setElapsed(Date.now()-startRef.current),200);return()=>clearInterval(id);},[phase]);

  if(!open)return null;

  const start=()=>{
    const stream=streamRef.current;if(!stream)return;
    chunksRef.current=[];
    let mime="video/webm";
    if(window.MediaRecorder){if(MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus"))mime="video/webm;codecs=vp9,opus";else if(MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus"))mime="video/webm;codecs=vp8,opus";else if(MediaRecorder.isTypeSupported("video/mp4"))mime="video/mp4";}
    try{
      const rec=new MediaRecorder(stream,{mimeType:mime});
      rec.ondataavailable=e=>{if(e.data&&e.data.size>0)chunksRef.current.push(e.data);};
      rec.onstop=()=>{const b=new Blob(chunksRef.current,{type:mime});setBlob(b);setPreviewUrl(URL.createObjectURL(b));setPhase("review");};
      recRef.current=rec;startRef.current=Date.now();rec.start();setPhase("recording");
    }catch(e){setErr("Recording isn't supported on this browser. Try uploading a file instead.");}
  };
  const stop=()=>{if(recRef.current&&recRef.current.state!=="inactive")recRef.current.stop();};
  const retake=()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);setBlob(null);setPreviewUrl(null);setPhase("idle");setElapsed(0);if(videoRef.current&&streamRef.current){videoRef.current.srcObject=streamRef.current;videoRef.current.muted=true;videoRef.current.play().catch(()=>{});}};
  const save=async()=>{if(!blob)return;setSaving(true);await onSave(blob,elapsed);if(previewUrl)URL.revokeObjectURL(previewUrl);onClose();};

  return(<div style={{position:"fixed",inset:0,zIndex:260,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={phase==="recording"?undefined:onClose}>
    <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.7)",backdropFilter:"blur(8px)"}} />
    <div className="modal-box" onClick={e=>e.stopPropagation()} style={{position:"relative",background:"#0E0E12",borderRadius:24,padding:20,width:"90%",maxWidth:400}}>
      <div style={{fontSize:11,fontWeight:600,color:"rgba(255,255,255,0.45)",marginBottom:4,textTransform:"uppercase",letterSpacing:"0.08em"}}>Video Journal</div>
      {dateLabel&&<div style={{fontSize:15,fontWeight:600,color:"#fff",marginBottom:14,fontFamily:FN.h,fontStyle:"italic"}}>{dateLabel}</div>}
      {err?
        <div style={{padding:"24px 8px",textAlign:"center",color:"rgba(255,255,255,0.6)",fontSize:13,lineHeight:1.5}}>{err}</div>
      :<>
        <div style={{position:"relative",borderRadius:16,overflow:"hidden",background:"#000",aspectRatio:"3/4",marginBottom:14}}>
          {phase!=="review"&&<video ref={videoRef} playsInline muted style={{width:"100%",height:"100%",objectFit:"cover",transform:"scaleX(-1)"}} />}
          {phase==="review"&&previewUrl&&<video src={previewUrl} controls playsInline style={{width:"100%",height:"100%",objectFit:"contain",background:"#000"}} />}
          {phase==="recording"&&<div style={{position:"absolute",top:12,left:12,display:"flex",alignItems:"center",gap:6,background:"rgba(0,0,0,0.5)",borderRadius:20,padding:"5px 12px"}}><span style={{width:9,height:9,borderRadius:"50%",background:"#F87171",animation:"recPulse 1.2s ease-in-out infinite"}} /><span style={{fontSize:12,fontWeight:700,color:"#fff",fontFamily:FN.m}}>{fmtDur(elapsed)}</span></div>}
        </div>
        <div style={{display:"flex",gap:8,justifyContent:"center",alignItems:"center"}}>
          {phase==="idle"&&<button className="press" onClick={start} style={{display:"flex",alignItems:"center",gap:8,background:"#F87171",border:"none",borderRadius:30,padding:"12px 24px",color:"#fff",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.04em"}}><span style={{width:12,height:12,borderRadius:"50%",background:"#fff"}} />Record</button>}
          {phase==="recording"&&<button className="press" onClick={stop} style={{display:"flex",alignItems:"center",gap:8,background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:30,padding:"12px 24px",color:"#fff",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.04em"}}><span style={{width:11,height:11,borderRadius:2,background:"#F87171"}} />Stop</button>}
          {phase==="review"&&<>
            <button className="press" onClick={retake} style={{background:"transparent",border:"1px solid rgba(255,255,255,0.18)",borderRadius:10,color:"rgba(255,255,255,0.6)",fontSize:12,fontWeight:600,cursor:"pointer",padding:"11px 18px"}}>Retake</button>
            <button className="press" onClick={save} disabled={saving} style={{flex:1,background:"#34D399",border:"none",borderRadius:10,color:"#06281C",fontSize:13,fontWeight:700,cursor:"pointer",padding:"12px 18px",textTransform:"uppercase",letterSpacing:"0.04em",opacity:saving?0.6:1}}>{saving?"Saving…":"Save Entry"}</button>
          </>}
        </div>
      </>}
      {phase!=="recording"&&<button onClick={onClose} style={{display:"block",margin:"14px auto 0",background:"transparent",border:"none",color:"rgba(255,255,255,0.4)",fontSize:12,cursor:"pointer",padding:"4px 12px"}}>Close</button>}
    </div>
  </div>);
}

/* ═══ STAT REVIEW RECORDER ═══ builds a live "pitch deck" of chosen stats and composites each
   slide + a camera picture-in-picture into one recorded video (canvas.captureStream + mic). ═══ */
const CF="-apple-system,'SF Pro Display','SF Pro Text',Inter,system-ui,sans-serif";
const REVIEW_WINDOWS=[{k:"week",label:"This Week",full:"This Week",n:7,word:"week"},{k:"month",label:"Month",full:"This Month",n:30,word:"month"},{k:"quarter",label:"Quarter",full:"This Quarter",n:90,word:"quarter"},{k:"year",label:"Year",full:"This Year",n:365,word:"year"}];

/* ═══ CAREER — flexible professional-development workspace (Master Sheet · Tracks · Career Goals) ═══ */
const defCareer={objective:"",tracks:[],goals:[],seeded:false};
const careerColId=()=>"c_"+Math.random().toString(36).slice(2,8);
const RECRUIT_STATUSES=["Not Contacted","Contacted","Responded","Networking","Applied","Interviewing","Offer","Rejected"];
// Track templates: starting COLUMNS (each has an editable label + a type). "status"/"date(role)" columns
// drive the Master Sheet metrics by TYPE, so renaming a column never breaks anything.
const CAREER_TEMPLATES=[
  {k:"interview",name:"Interview Track",icon:"🏦",statuses:RECRUIT_STATUSES,
    columns:[{label:"Name",type:"text"},{label:"Company",type:"text"},{label:"Sector",type:"text"},{label:"LinkedIn",type:"text"},{label:"Role",type:"text"},{label:"Status",type:"status",role:"status"},{label:"Last contact",type:"date",role:"last"},{label:"Next step",type:"date",role:"next"},{label:"Notes",type:"text"}],
    desc:"Recruiting — people, companies & opportunities."},
  {k:"team",name:"Team Track",icon:"👥",statuses:RECRUIT_STATUSES,
    columns:[{label:"Name",type:"text"},{label:"Team",type:"text"},{label:"Company",type:"text"},{label:"LinkedIn",type:"text"},{label:"Role",type:"text"},{label:"Status",type:"status",role:"status"},{label:"Last contact",type:"date",role:"last"},{label:"Next step",type:"date",role:"next"},{label:"Notes",type:"text"}],
    desc:"Target specific teams within companies."},
  {k:"nonfinance",name:"Non-Finance Track",icon:"🌐",statuses:RECRUIT_STATUSES,
    columns:[{label:"Name",type:"text"},{label:"Company",type:"text"},{label:"Industry",type:"text"},{label:"LinkedIn",type:"text"},{label:"Role",type:"text"},{label:"Status",type:"status",role:"status"},{label:"Last contact",type:"date",role:"last"},{label:"Next step",type:"date",role:"next"},{label:"Notes",type:"text"}],
    desc:"Opportunities outside finance."},
  {k:"blank",name:"Custom Track",icon:"✨",statuses:["Active","In Progress","On Hold","Done"],
    columns:[{label:"Name",type:"text"},{label:"Detail",type:"text"},{label:"Status",type:"status",role:"status"},{label:"Due",type:"date",role:"next"},{label:"Notes",type:"text"}],
    desc:"Start from scratch — certifications, skills, anything."},
];
// Give template columns real ids.
const careerTemplateColumns=tpl=>tpl.columns.map(c=>({...c,id:careerColId()}));
// Migrate any track saved in the old fixed-field shape into the new {columns, records:[{cells}]} model.
function migrateCareerTrack(t){
  if(t.columns)return t;
  const cols=[];const add=(label,type,role)=>{const id=careerColId();cols.push(role?{id,label,type,role}:{id,label,type});return id;};
  const nameId=add("Name","text"),compId=add("Company","text"),grpId=add(t.groupLabel||"Group","text"),stId=add("Status","status","status"),lastId=add("Last contact","date","last"),nextId=add("Next step","date","next");
  const exIds=(t.extra||[]).map(f=>({f,id:add(f.label||"Field","text")}));
  const notesId=add("Notes","text");
  const records=(t.records||[]).map(r=>({id:r.id||("r_"+Math.random().toString(36).slice(2,8)),createdAt:r.createdAt,cells:{[nameId]:r.name||"",[compId]:r.company||"",[grpId]:r.group||"",[stId]:r.status||"",[lastId]:r.last||"",[nextId]:r.next||"",[notesId]:r.notes||"",...Object.fromEntries(exIds.map(e=>[e.id,(r.extra||{})[e.f.key]||""]))}}));
  const n={...t,columns:cols,records};delete n.groupLabel;delete n.groups;delete n.extra;return n;
}
const migrateCareer=c=>({...c,tracks:(c.tracks||[]).map(migrateCareerTrack)});
// Canonical status → stage, so the Master Sheet can aggregate across customized tracks by meaning, not exact text.
const careerStage=s=>{const t=(s||"").toLowerCase();
  if(/not contacted|uncontacted|no contact|not yet|to contact|prospect|new lead/.test(t))return"new";
  if(/reject|declin|closed|lost|withdraw/.test(t))return"closed";
  if(/offer|accept|hired|done|complete/.test(t))return"offer";
  if(/interview/.test(t))return"interview";
  if(/appl|submit/.test(t))return"applied";
  if(/network|respond|convo|conversation|meeting|call/.test(t))return"networking";
  if(/contact|reach|sent|outreach/.test(t))return"contacted";
  return"new";};
const CAREER_STAGE_COLOR={new:"#8993A2",contacted:"#0A84FF",networking:"#32ADE6",applied:"#FF9F0A",interview:"#AF52DE",offer:"#32D583",closed:"#FF453A"};
const careerStatusColor=s=>CAREER_STAGE_COLOR[careerStage(s)]||"#8993A2";
// Which stages count as "active / in motion" vs terminal.
const CAREER_ACTIVE_STAGES=["contacted","networking","applied","interview"];
// Pipeline columns for the Master Sheet matrix (ordered as a funnel).
const CAREER_STAGE_COLS=[{k:"new",l:"New"},{k:"contacted",l:"Contacted"},{k:"networking",l:"Network"},{k:"applied",l:"Applied"},{k:"interview",l:"Interview"},{k:"offer",l:"Offer"}];
const CAREER_METRICS=[
  {k:"opportunities",label:"Opportunities added"},
  {k:"contacted",label:"People contacted"},
  {k:"networking",label:"Networking conversations"},
  {k:"applied",label:"Applications submitted"},
  {k:"interview",label:"Interviews secured"},
  {k:"offer",label:"Offers"},
];
function rrect(ctx,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function clipText(ctx,t,maxW){t=String(t==null?"":t);if(ctx.measureText(t).width<=maxW)return t;while(t.length>1&&ctx.measureText(t+"…").width>maxW)t=t.slice(0,-1);return t+"…";}
function wrapLines(ctx,t,maxW,maxLines){const words=String(t||"").split(/\s+/);const lines=[];let cur="";for(const w of words){const test=cur?cur+" "+w:w;if(ctx.measureText(test).width>maxW&&cur){lines.push(cur);cur=w;if(lines.length>=maxLines-1)break;}else cur=test;}if(cur&&lines.length<maxLines)lines.push(clipText(ctx,cur+(words.length>lines.join(" ").split(/\s+/).length?"…":""),maxW));return lines.slice(0,maxLines);}
function drawBars(ctx,x,y,w,h,series,accent){const n=series.length;const gap=Math.min(18,w*0.02);const bw=(w-gap*(n-1))/n;const max=Math.max(1,...series.map(s=>s.value||0));series.forEach((s,i)=>{const bh=Math.max(2,(Math.max(0,s.value||0)/max)*(h-70));const bx=x+i*(bw+gap);const by=y+(h-70)-bh;const col=s.color||`hsl(${ladderHue(typeof s.value==="number"&&max<=100?s.value:(s.value/max)*100)},80%,52%)`;ctx.fillStyle=col;rrect(ctx,bx,by,bw,bh,Math.min(10,bw/2));ctx.fill();ctx.fillStyle=C.textSec;ctx.font="600 20px "+CF;ctx.textAlign="center";ctx.fillText(clipText(ctx,s.label,bw+gap),bx+bw/2,y+h-30);if(n<=10){ctx.fillStyle=C.text;ctx.font="700 22px "+CF;ctx.fillText(`${Math.round(s.value||0)}${s.suffix||""}`,bx+bw/2,by-12);}});ctx.textAlign="left";}
function drawSpark(ctx,x,y,w,h,series,accent){const vals=series.map(s=>s.value||0);const max=Math.max(1,...vals),min=Math.min(0,...vals);const span=max-min||1;const px=i=>x+(i/(series.length-1||1))*w;const py=v=>y+h-((v-min)/span)*h;ctx.beginPath();series.forEach((s,i)=>{const X=px(i),Y=py(s.value||0);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});const grad=ctx.createLinearGradient(0,y,0,y+h);grad.addColorStop(0,accent+"55");grad.addColorStop(1,accent+"00");ctx.lineTo(px(series.length-1),y+h);ctx.lineTo(px(0),y+h);ctx.closePath();ctx.fillStyle=grad;ctx.fill();ctx.beginPath();series.forEach((s,i)=>{const X=px(i),Y=py(s.value||0);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});ctx.strokeStyle=accent;ctx.lineWidth=5;ctx.lineJoin="round";ctx.stroke();const last=series[series.length-1];if(last){ctx.fillStyle=accent;ctx.beginPath();ctx.arc(px(series.length-1),py(last.value||0),9,0,7);ctx.fill();}}
function drawReviewSlide(ctx,W,H,slide,info){
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,C.bg);g.addColorStop(1,C.surfaceDim||C.bg);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const PAD=56;ctx.textBaseline="alphabetic";ctx.textAlign="left";
  ctx.fillStyle=C.textDim;ctx.font="700 22px "+CF;ctx.fillText(String(info.periodLabel||"REVIEW").toUpperCase(),PAD,80);
  ctx.textAlign="right";ctx.fillStyle=C.textDim;ctx.font="700 22px "+CF;ctx.fillText(`${info.idx+1} / ${info.total}`,W-PAD,80);ctx.textAlign="left";
  if(!slide){ctx.fillStyle=C.textSec;ctx.font="700 40px "+CF;ctx.fillText("No slides selected",PAD,240);return;}
  const acc=slide.accent||C.accent;
  ctx.fillStyle=C.text;ctx.font="800 50px "+CF;const tl=wrapLines(ctx,slide.title,W-PAD*2,2);tl.forEach((ln,i)=>ctx.fillText(ln,PAD,160+i*56));
  let y=160+tl.length*56+6;
  if(slide.subtitle){ctx.fillStyle=C.textSec;ctx.font="500 26px "+CF;ctx.fillText(clipText(ctx,slide.subtitle,W-PAD*2),PAD,y);y+=10;}
  const bodyTop=y+40,bodyH=720;
  if(slide.kind==="metric"){
    const val=`${slide.prefix||""}${slide.metric}${slide.unit||""}`;
    ctx.fillStyle=acc;ctx.font="800 150px "+CF;ctx.fillText(clipText(ctx,val,W-PAD*2),PAD,bodyTop+150);
    let sy=bodyTop+210;
    if(slide.delta!=null&&slide.delta!==""){ctx.fillStyle=slide.delta>=0?C.green:C.red;ctx.font="700 30px "+CF;ctx.fillText(`${slide.delta>=0?"▲":"▼"} ${Math.abs(slide.delta)}${slide.deltaUnit||slide.unit||""} vs last ${slide.periodWord||"period"}`,PAD,sy);sy+=20;}
    if(slide.series&&slide.series.length>1)drawSpark(ctx,PAD,sy+20,W-PAD*2,320,slide.series,acc);
  }else if(slide.kind==="chart"){
    if(!slide.series||!slide.series.length){ctx.fillStyle=C.textSec;ctx.font="500 30px "+CF;ctx.fillText("No data logged in this period.",PAD,bodyTop+60);}
    else{if(slide.metric!=null){ctx.fillStyle=C.text;ctx.font="800 72px "+CF;ctx.fillText(`${slide.prefix||""}${slide.metric}${slide.unit||""}`,PAD,bodyTop+56);if(slide.metricLabel){ctx.fillStyle=C.textSec;ctx.font="500 24px "+CF;ctx.fillText(slide.metricLabel,PAD,bodyTop+92);}}
      const cTop=slide.metric!=null?bodyTop+130:bodyTop;
      if(slide.series.length<=12)drawBars(ctx,PAD,cTop,W-PAD*2,bodyH-(cTop-bodyTop)-20,slide.series,acc);
      else drawSpark(ctx,PAD,cTop,W-PAD*2,bodyH-(cTop-bodyTop)-60,slide.series,acc);}
  }else if(slide.kind==="list"){
    const list=(slide.list||[]).slice(0,7);
    if(!list.length){ctx.fillStyle=C.textSec;ctx.font="500 30px "+CF;ctx.fillText("Nothing here yet for this period.",PAD,bodyTop+60);}
    const rowH=Math.min(96,(bodyH)/Math.max(1,list.length));let ly=bodyTop;
    list.forEach(it=>{ctx.fillStyle=C.surface;rrect(ctx,PAD,ly,W-PAD*2,rowH-16,18);ctx.fill();const pc=it.color||(typeof it.value==="number"?`hsl(${ladderHue(it.value)},80%,55%)`:acc);
      ctx.fillStyle=C.text;ctx.font="600 30px "+CF;ctx.fillText(clipText(ctx,it.label,W-PAD*2-220),PAD+28,ly+(rowH-16)/2+11);
      ctx.textAlign="right";ctx.fillStyle=pc;ctx.font="800 38px "+CF;ctx.fillText(`${it.value}${it.unit||""}`,W-PAD-28,ly+(rowH-16)/2+13);ctx.textAlign="left";ly+=rowH;});
  }
  if(slide.prompt){const pw=W-PAD*2-320,py=H-250;ctx.globalAlpha=0.13;ctx.fillStyle=acc;rrect(ctx,PAD,py,pw,170,22);ctx.fill();ctx.globalAlpha=1;
    ctx.fillStyle=acc;ctx.font="700 19px "+CF;ctx.fillText("REFLECT",PAD+28,py+40);
    ctx.fillStyle=C.text;ctx.font="500 27px "+CF;wrapLines(ctx,slide.prompt,pw-56,3).forEach((ln,i)=>ctx.fillText(ln,PAD+28,py+78+i*34));}
}
function ReviewRecorderModal({open,onClose,onSave,buildCatalog,windows,templates,onSaveTemplate}){
  const [phase,setPhase]=useState("pick"); // pick | ready | recording | review
  const [period,setPeriod]=useState("week");
  const [picked,setPicked]=useState([]); // ordered slide specs
  const [elapsed,setElapsed]=useState(0);
  const [idx,setIdx]=useState(0);
  const [err,setErr]=useState(null);
  const [blob,setBlob]=useState(null);
  const [previewUrl,setPreviewUrl]=useState(null);
  const [saving,setSaving]=useState(false);
  const [tplName,setTplName]=useState("");
  const [showTpl,setShowTpl]=useState(false);
  const [openCats,setOpenCats]=useState({}); // which category sections are expanded in the picker
  const camStreamRef=useRef(null), camVideoRef=useRef(null), canvasRef=useRef(null), recRef=useRef(null), chunksRef=useRef([]), startRef=useRef(0), rafRef=useRef(0);
  const slidesRef=useRef([]), idxRef=useRef(0), phaseRef=useRef("pick"), periodLabelRef=useRef("");
  const catalog=open?buildCatalog(period):{suggestions:[],groups:[]};
  const periodLabel=windows.find(w=>w.k===period)?.full||"";
  useEffect(()=>{slidesRef.current=picked;},[picked]);
  useEffect(()=>{idxRef.current=idx;},[idx]);
  useEffect(()=>{phaseRef.current=phase;},[phase]);
  useEffect(()=>{periodLabelRef.current=periodLabel;},[periodLabel]);
  // Reset whenever opened.
  useEffect(()=>{if(!open)return;setPhase("pick");setPicked([]);setElapsed(0);setIdx(0);setErr(null);setBlob(null);setPreviewUrl(null);setSaving(false);setPeriod("week");setShowTpl(false);setTplName("");},[open]);
  // Acquire camera once we leave the picker; tear down on close.
  useEffect(()=>{
    if(!open||(phase!=="ready"&&phase!=="recording"))return;
    if(camStreamRef.current)return;let active=true;
    (async()=>{try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user"},audio:true});if(!active){s.getTracks().forEach(t=>t.stop());return;}camStreamRef.current=s;if(camVideoRef.current){camVideoRef.current.srcObject=s;camVideoRef.current.muted=true;camVideoRef.current.play().catch(()=>{});}}catch(e){setErr("Camera/mic unavailable — check permissions.");}})();
    return()=>{active=false;};
  },[open,phase]);
  // Full teardown when the modal closes.
  useEffect(()=>{if(open)return;if(camStreamRef.current){camStreamRef.current.getTracks().forEach(t=>t.stop());camStreamRef.current=null;}if(rafRef.current)cancelAnimationFrame(rafRef.current);},[open]);
  // Draw loop runs during ready + recording.
  useEffect(()=>{
    if(phase!=="ready"&&phase!=="recording")return;
    const loop=()=>{const canvas=canvasRef.current;if(canvas){const ctx=canvas.getContext("2d");const W=canvas.width,H=canvas.height;drawReviewSlide(ctx,W,H,slidesRef.current[idxRef.current],{idx:idxRef.current,total:slidesRef.current.length,periodLabel:periodLabelRef.current});
      const v=camVideoRef.current;if(v&&v.readyState>=2&&v.videoWidth){const pw=300,ph=400,px=W-pw-44,py=H-ph-44;ctx.save();rrect(ctx,px,py,pw,ph,28);ctx.clip();ctx.translate(px+pw,py);ctx.scale(-1,1);const vr=v.videoWidth/v.videoHeight,br=pw/ph;let dw,dh,dx,dy;if(vr>br){dh=ph;dw=ph*vr;dx=-(dw-pw)/2;dy=0;}else{dw=pw;dh=pw/vr;dx=0;dy=-(dh-ph)/2;}ctx.drawImage(v,dx,dy,dw,dh);ctx.restore();ctx.strokeStyle=C.accent;ctx.lineWidth=4;rrect(ctx,px,py,pw,ph,28);ctx.stroke();}
      if(phaseRef.current==="recording"){ctx.fillStyle="#F87171";ctx.beginPath();ctx.arc(44+12,120,11,0,7);ctx.fill();ctx.fillStyle=C.text;ctx.font="700 26px "+CF;ctx.fillText(fmtDur(Date.now()-startRef.current),44+34,129);}}
      rafRef.current=requestAnimationFrame(loop);};
    rafRef.current=requestAnimationFrame(loop);
    return()=>{if(rafRef.current)cancelAnimationFrame(rafRef.current);};
  },[phase]);
  // Elapsed timer.
  useEffect(()=>{if(phase!=="recording")return;const id=setInterval(()=>setElapsed(Date.now()-startRef.current),200);return()=>clearInterval(id);},[phase]);
  // Keyboard slide advance.
  useEffect(()=>{if(phase!=="ready"&&phase!=="recording")return;const h=e=>{if(e.key==="ArrowRight")setIdx(i=>Math.min(slidesRef.current.length-1,i+1));else if(e.key==="ArrowLeft")setIdx(i=>Math.max(0,i-1));};window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h);},[phase]);
  if(!open)return null;

  const toggle=spec=>setPicked(p=>p.find(x=>x.key===spec.key)?p.filter(x=>x.key!==spec.key):[...p,spec]);
  const isPicked=k=>picked.some(x=>x.key===k);
  const goReady=()=>{if(!picked.length)return;setIdx(0);setErr(null);setPhase("ready");};
  const startRec=()=>{
    const canvas=canvasRef.current,cam=camStreamRef.current;if(!canvas){setErr("Canvas not ready.");return;}if(!cam){setErr("Camera/mic unavailable — check permissions.");return;}
    let cs;try{cs=canvas.captureStream(30);}catch(e){setErr("This browser can't record composited video. Try Chrome or Safari.");return;}
    const mixed=new MediaStream();cs.getVideoTracks().forEach(t=>mixed.addTrack(t));cam.getAudioTracks().forEach(t=>mixed.addTrack(t));
    let mime="video/webm";if(window.MediaRecorder){if(MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus"))mime="video/webm;codecs=vp9,opus";else if(MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus"))mime="video/webm;codecs=vp8,opus";else if(MediaRecorder.isTypeSupported("video/mp4"))mime="video/mp4";}
    try{const rec=new MediaRecorder(mixed,{mimeType:mime});chunksRef.current=[];rec.ondataavailable=e=>{if(e.data&&e.data.size>0)chunksRef.current.push(e.data);};rec.onstop=()=>{const b=new Blob(chunksRef.current,{type:mime});setBlob(b);setPreviewUrl(URL.createObjectURL(b));setPhase("review");};recRef.current=rec;startRef.current=Date.now();rec.start();setPhase("recording");}catch(e){setErr("Recording isn't supported here. Try another browser.");}
  };
  const stopRec=()=>{if(recRef.current&&recRef.current.state!=="inactive")recRef.current.stop();};
  const retake=()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);setBlob(null);setPreviewUrl(null);setElapsed(0);setIdx(0);setPhase("ready");};
  const save=async()=>{if(!blob)return;setSaving(true);await onSave(blob,elapsed,{kind:"review",period,slides:picked.map(s=>({title:s.title,key:s.key}))});if(previewUrl)URL.revokeObjectURL(previewUrl);onClose();};
  const download=()=>{if(!previewUrl)return;const a=document.createElement("a");a.href=previewUrl;a.download=`review-${period}-${new Date().toISOString().slice(0,10)}.webm`;a.click();};
  const saveTpl=()=>{const nm=tplName.trim();if(!nm||!picked.length)return;onSaveTemplate({id:uid(),name:nm,period,keys:picked.map(s=>s.key)});setTplName("");setShowTpl(false);};
  const loadTpl=t=>{const cat=buildCatalog(t.period||period);const all=[...cat.suggestions,...cat.groups.flatMap(g=>g.slides)];const map={};all.forEach(s=>{map[s.key]=s;});if(t.period)setPeriod(t.period);setPicked(t.keys.map(k=>map[k]).filter(Boolean));};
  // Flat lookup of every available slide + one-tap "quick decks" (themed bundles) so starting a review is a single tap.
  const slideByKey={};catalog.groups.forEach(g=>g.slides.forEach(s=>{slideByKey[s.key]=s;}));
  const setDeck=keys=>setPicked(keys.map(k=>slideByKey[k]).filter(Boolean));
  const deckFor=keys=>keys.filter(k=>slideByKey[k]);
  const QUICK_DECKS=[
    {name:"Weekly Check-in",icon:"🗓️",keys:deckFor(["habits-all","goals-all","habits-perfect"])},
    {name:"Training & Body",icon:"💪",keys:deckFor(["workouts-all","workouts-vol","sleep-score"])},
    {name:"Money",icon:"💰",keys:deckFor(["net-worth","debt"])},
    {name:"Full Review",icon:"✨",keys:catalog.groups.flatMap(g=>g.slides.filter(s=>s.cluster||["habits-perfect","sleep-score","net-worth"].includes(s.key)).map(s=>s.key))},
  ].filter(d=>d.keys.length>=1);
  const CAT_ICON={Habits:"🎯",Goals:"🏁",Workouts:"🏋️",Sleep:"😴",Nutrition:"🍎",Finances:"💵"};
  const toggleCat=d=>setOpenCats(p=>({...p,[d]:!p[d]}));
  const deckActive=keys=>keys.length>0&&keys.every(k=>isPicked(k))&&picked.length===keys.length;

  const overlay={position:"fixed",inset:0,zIndex:260,display:"flex",alignItems:"center",justifyContent:"center"};
  const sheet={position:"relative",background:C.bg,borderRadius:24,width:"94%",maxWidth:460,maxHeight:"92vh",display:"flex",flexDirection:"column",border:`1px solid ${C.hairline}`,overflow:"hidden"};
  const chip=(on,clr)=>({display:"inline-flex",alignItems:"center",gap:6,padding:"8px 13px",borderRadius:20,border:`1px solid ${on?(clr||C.accent):C.hairline}`,background:on?(clr||C.accent):"transparent",color:on?C.btnText:C.text,fontSize:12.5,fontWeight:600,cursor:"pointer",fontFamily:FN.b});

  return(<div style={overlay} onClick={phase==="recording"?undefined:onClose}>
    <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.72)",backdropFilter:"blur(8px)"}}/>
    <div className="modal-box" onClick={e=>e.stopPropagation()} style={sheet}>
      {phase==="pick"&&<>
        <div style={{padding:"18px 20px 10px",flexShrink:0}}>
          <div style={{fontSize:10,fontWeight:700,color:C.accent,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:4}}>Stat Review</div>
          <div className="display" style={{fontSize:21,fontStyle:"italic",color:C.text,marginBottom:12}}>What do you want to talk about?</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{windows.map(w=>(<button key={w.k} onClick={()=>setPeriod(w.k)} style={chip(period===w.k)}>{w.label}</button>))}</div>
        </div>
        <div className="hide-scroll" style={{overflowY:"auto",padding:"4px 20px 12px",flex:1}}>
          {/* QUICK DECKS — one tap loads a themed set, so you can start a review instantly */}
          {QUICK_DECKS.length>0&&<div style={{marginBottom:18}}>
            <div style={{fontSize:10,fontWeight:700,color:C.accent,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>Quick decks · one tap to start</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>{QUICK_DECKS.map(d=>{const on=deckActive(d.keys);return(
              <button key={d.name} onClick={()=>setDeck(d.keys)} style={{display:"flex",alignItems:"center",gap:9,padding:"12px 12px",borderRadius:12,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accentSoft||(C.accent+"18"):C.surface,cursor:"pointer",textAlign:"left"}}>
                <span style={{fontSize:18,flexShrink:0}}>{d.icon}</span>
                <span style={{minWidth:0}}><span style={{display:"block",fontSize:12.5,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{d.name}</span><span style={{display:"block",fontSize:10,color:C.textDim}}>{d.keys.length} slide{d.keys.length===1?"":"s"}</span></span>
              </button>
            );})}</div>
          </div>}
          {/* SAVED DECKS */}
          {templates&&templates.length>0&&<div style={{marginBottom:18}}>
            <div style={{fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:7}}>Your saved decks</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{templates.map(t=>(<button key={t.id} onClick={()=>loadTpl(t)} style={{...chip(false),borderStyle:"dashed"}}>↺ {t.name}</button>))}</div>
          </div>}
          {/* BROWSE BY AREA — collapsible categories, each option says what you'll talk about */}
          <div style={{fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>Or build your own · by area</div>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>{catalog.groups.map(grp=>{const open2=!!openCats[grp.domain];const sel=grp.slides.filter(s=>isPicked(s.key)).length;return(
            <div key={grp.domain} style={{border:`1px solid ${C.hairline}`,borderRadius:12,overflow:"hidden",background:C.surface}}>
              <button onClick={()=>toggleCat(grp.domain)} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"12px 14px",background:"transparent",border:"none",cursor:"pointer",textAlign:"left"}}>
                <span style={{fontSize:17,flexShrink:0}}>{CAT_ICON[grp.domain]||"•"}</span>
                <span style={{flex:1,fontSize:13.5,fontWeight:700,color:C.text}}>{grp.domain}</span>
                {sel>0&&<span style={{fontSize:10,fontWeight:800,color:C.btnText,background:C.accent,borderRadius:10,padding:"2px 8px"}}>{sel}</span>}
                <span style={{fontSize:12,color:C.textDim,transform:open2?"rotate(90deg)":"none",transition:"transform 0.2s ease"}}>›</span>
              </button>
              {open2&&<div style={{padding:"0 10px 10px",display:"flex",flexDirection:"column",gap:7}}>{grp.slides.map(s=>(
                <button key={s.key} onClick={()=>toggle(s)} style={{display:"flex",alignItems:"flex-start",gap:10,padding:"11px 12px",borderRadius:10,border:`1px solid ${isPicked(s.key)?C.accent:C.hairline}`,background:isPicked(s.key)?C.accentSoft||(C.accent+"18"):C.surfaceDim,cursor:"pointer",textAlign:"left"}}>
                  <span style={{width:22,height:22,borderRadius:6,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",background:isPicked(s.key)?C.accent:C.surface,color:isPicked(s.key)?C.btnText:C.textDim,fontSize:13,fontWeight:800,marginTop:1}}>{isPicked(s.key)?"✓":"+"}</span>
                  <span style={{flex:1,minWidth:0}}>
                    <span style={{display:"flex",alignItems:"center",gap:6}}><span style={{fontSize:13,fontWeight:600,color:C.text}}>{s.title}</span>{s.cluster&&<span style={{fontSize:8.5,fontWeight:700,color:C.accent,background:C.accent+"1A",borderRadius:4,padding:"1px 5px",textTransform:"uppercase",letterSpacing:"0.04em"}}>Cluster</span>}</span>
                    {s.prompt&&<span style={{display:"block",fontSize:11,color:C.textDim,lineHeight:1.4,marginTop:3}}>{s.prompt}</span>}
                  </span>
                </button>
              ))}</div>}
            </div>
          );})}</div>
        </div>
        <div style={{padding:"12px 20px",borderTop:`1px solid ${C.hairline}`,flexShrink:0}}>
          {showTpl
            ?<div style={{display:"flex",gap:6,marginBottom:10}}><input value={tplName} onChange={e=>setTplName(e.target.value)} placeholder="Deck name (e.g. Weekly Review)" style={{...inp,flex:1,padding:"9px 12px",fontSize:13}}/><button onClick={saveTpl} disabled={!tplName.trim()||!picked.length} style={{...btnG,opacity:tplName.trim()&&picked.length?1:0.4}}>Save</button></div>
            :<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}><span style={{fontSize:12,color:C.textDim}}>{picked.length} slide{picked.length===1?"":"s"} selected</span>{picked.length>0&&<button onClick={()=>setShowTpl(true)} style={{background:"transparent",border:"none",color:C.accent,fontSize:12,fontWeight:600,cursor:"pointer"}}>Save as deck</button>}</div>}
          <button onClick={goReady} disabled={!picked.length} style={{...btnB,width:"100%",opacity:picked.length?1:0.4,cursor:picked.length?"pointer":"default"}}>Build deck →</button>
          <button onClick={onClose} style={{display:"block",margin:"8px auto 0",background:"transparent",border:"none",color:C.textDim,fontSize:12,cursor:"pointer"}}>Cancel</button>
        </div>
      </>}
      {(phase==="ready"||phase==="recording")&&<div style={{padding:16}}>
        {err&&<div style={{padding:"10px 12px",marginBottom:10,borderRadius:10,background:C.red+"18",color:C.red,fontSize:12.5}}>{err}</div>}
        <video ref={camVideoRef} playsInline muted style={{display:"none"}}/>
        <div style={{position:"relative",borderRadius:16,overflow:"hidden",background:"#000",marginBottom:12}}>
          <canvas ref={canvasRef} width={720} height={1280} style={{width:"100%",display:"block",aspectRatio:"9/16"}}/>
        </div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:12}}>
          <button onClick={()=>setIdx(i=>Math.max(0,i-1))} disabled={idx===0} style={{...btnG,padding:"10px 16px",opacity:idx===0?0.4:1}}>‹ Prev</button>
          <span style={{fontSize:12,fontWeight:700,color:C.textSec,fontFamily:FN.m}}>{idx+1} / {picked.length}</span>
          <button onClick={()=>setIdx(i=>Math.min(picked.length-1,i+1))} disabled={idx>=picked.length-1} style={{...btnG,padding:"10px 16px",opacity:idx>=picked.length-1?0.4:1}}>Next ›</button>
        </div>
        <div style={{display:"flex",gap:8,justifyContent:"center"}}>
          {phase==="ready"&&<button onClick={startRec} style={{display:"flex",alignItems:"center",gap:8,background:"#F87171",border:"none",borderRadius:30,padding:"13px 28px",color:"#fff",fontSize:13,fontWeight:700,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.04em"}}><span style={{width:12,height:12,borderRadius:"50%",background:"#fff"}}/>Record</button>}
          {phase==="recording"&&<button onClick={stopRec} style={{display:"flex",alignItems:"center",gap:8,background:C.surfaceHi,border:`1px solid ${C.hairline}`,borderRadius:30,padding:"13px 28px",color:C.text,fontSize:13,fontWeight:700,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.04em"}}><span style={{width:11,height:11,borderRadius:2,background:"#F87171"}}/>Stop</button>}
        </div>
        {phase==="ready"&&<button onClick={()=>setPhase("pick")} style={{display:"block",margin:"12px auto 0",background:"transparent",border:"none",color:C.textDim,fontSize:12,cursor:"pointer"}}>← Edit deck</button>}
      </div>}
      {phase==="review"&&<div style={{padding:16}}>
        <div style={{fontSize:10,fontWeight:700,color:C.accent,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:10}}>Review · {fmtDur(elapsed)}</div>
        <div style={{borderRadius:16,overflow:"hidden",background:"#000",marginBottom:12}}>{previewUrl&&<video src={previewUrl} controls playsInline style={{width:"100%",display:"block",background:"#000"}}/>}</div>
        <div style={{display:"flex",gap:8,marginBottom:8}}>
          <button onClick={retake} style={{...btnG,flex:1}}>Retake</button>
          <button onClick={download} style={{...btnG,flex:1}}>↓ Export</button>
        </div>
        <button onClick={save} disabled={saving} style={{...btnB,width:"100%",opacity:saving?0.6:1}}>{saving?"Saving…":"Save to Journal"}</button>
        <button onClick={onClose} style={{display:"block",margin:"10px auto 0",background:"transparent",border:"none",color:C.textDim,fontSize:12,cursor:"pointer"}}>Discard</button>
      </div>}
    </div>
  </div>);
}

/* ═══ BUDGET LEDGER HELPERS ═══ */
const ACCT_META=[
  {key:"checking",label:"Debit Card",icon:"💳"},
  {key:"savings",label:"Savings",icon:"🏦"},
  {key:"credit",label:"Credit Card",icon:"🧾"},
  {key:"investment",label:"Investments",icon:"📈"},
];
// Lerp between two hex colors at t∈[0,1], returns an rgb() string.
const lerpHex=(a,b,t)=>{const ai=parseInt(a.slice(1),16),bi=parseInt(b.slice(1),16);
  const ar=(ai>>16)&255,ag=(ai>>8)&255,ab=ai&255,br=(bi>>16)&255,bg=(bi>>8)&255,bb=bi&255;
  return`rgb(${Math.round(ar+(br-ar)*t)},${Math.round(ag+(bg-ag)*t)},${Math.round(ab+(bb-ab)*t)})`;};
// t=0 → red, t=0.5 → yellow, t=1 → green. Used for both Net Worth (direct) and Debt (inverted) gradients.
const gradColor=t=>{t=Math.max(0,Math.min(1,t));return t<0.5?lerpHex("#F87171","#FBBF24",t*2):lerpHex("#FBBF24","#34D399",(t-0.5)*2);};

/* ═══ DRAG-TO-REORDER LIST — pointer-based so it works for both mouse and touch ═══ */
function DragReorderList({items,onReorder,renderContent}){
  const[seq,setSeq]=useState(()=>items.map(i=>i.id));
  const[dragId,setDragId]=useState(null);
  const draggingRef=useRef(null);
  // Re-sync from props whenever the list changes — but never mid-drag, or it would fight the user.
  useEffect(()=>{if(!draggingRef.current)setSeq(items.map(i=>i.id));},[items]);
  const byId={};items.forEach(i=>{byId[i.id]=i;});
  const reorder=(overId)=>{const id=draggingRef.current;if(!id||id===overId)return;setSeq(prev=>{const a=[...prev];const from=a.indexOf(id),to=a.indexOf(overId);if(from<0||to<0||from===to)return prev;a.splice(from,1);a.splice(to,0,id);return a;});};
  const down=(e,id)=>{draggingRef.current=id;setDragId(id);try{e.currentTarget.setPointerCapture(e.pointerId);}catch(_){}};
  const move=(e)=>{if(!draggingRef.current)return;const el=typeof document!=="undefined"&&document.elementFromPoint(e.clientX,e.clientY);const row=el&&el.closest&&el.closest("[data-rid]");if(row){const oid=row.getAttribute("data-rid");if(oid)reorder(oid);}};
  const up=()=>{if(!draggingRef.current)return;draggingRef.current=null;setDragId(null);setSeq(s=>{onReorder(s);return s;});};
  return(<div style={{position:"relative"}}>{seq.map(id=>{const it=byId[id];if(!it)return null;const active=dragId===id;const dragging=!!dragId;const d=it.diff&&DIFF[it.diff];return(
    <div key={id} data-rid={id} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",marginBottom:8,borderRadius:10,background:active?C.surfaceHi||C.surface:C.surface,border:`1px solid ${active?C.accent:C.hairline}`,boxShadow:active?"0 12px 28px rgba(0,0,0,0.28)":"none",opacity:dragging&&!active?0.55:1,transform:active?"scale(1.02)":"scale(1)",zIndex:active?5:1,position:"relative",transition:active?"box-shadow 0.15s ease, transform 0.15s ease, opacity 0.15s ease":"transform 0.22s cubic-bezier(0.2,0,0,1), opacity 0.2s ease, box-shadow 0.2s ease"}}>
      <div onPointerDown={e=>down(e,id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} title="Drag to reorder" style={{touchAction:"none",cursor:active?"grabbing":"grab",padding:"6px 6px",margin:"-6px -2px -6px -6px",display:"flex",flexDirection:"column",gap:3,flexShrink:0}}>
        {[0,1,2].map(r=>(<div key={r} style={{display:"flex",gap:3}}><span style={{width:3,height:3,borderRadius:"50%",background:active?C.accent:C.textDim}}/><span style={{width:3,height:3,borderRadius:"50%",background:active?C.accent:C.textDim}}/></div>))}
      </div>
      {renderContent?renderContent(it):<>
      {d&&<div style={{width:4,height:22,borderRadius:2,background:d.color,flexShrink:0}}/>}
      <span style={{flex:1,fontSize:13,fontWeight:500,color:C.text}}>{it.text}</span>
      {d&&<span style={{fontSize:9,fontWeight:700,fontFamily:FN.m,color:d.color,background:d.bg,borderRadius:4,padding:"2px 7px",flexShrink:0}}>{d.label}</span>}
      </>}
    </div>);})}</div>);
}

/* ═══ Icons for footer ═══ */
/* ═══ MUSCLE VISUALIZATION ═══ */
// Map an exercise name → the muscle groups it primarily trains (keyword based, order = specificity).
const MUSCLE_RULES=[
  {kw:["incline"],m:["chest","frontDelts","triceps"]},
  {kw:["bench","chest press","chest fly","pec","push up","pushup","chest dip","dip"],m:["chest","frontDelts","triceps"]},
  {kw:["overhead press","shoulder press","military","arnold","ohp"],m:["frontDelts","sideDelts","triceps"]},
  {kw:["lateral raise","side raise","lat raise"],m:["sideDelts"]},
  {kw:["front raise"],m:["frontDelts"]},
  {kw:["rear delt","reverse fly","face pull"],m:["rearDelts","upperBack","traps"]},
  {kw:["shrug"],m:["traps"]},
  {kw:["lat pulldown","pulldown","pull up","pullup","chin up","chinup","pull-up","chin-up"],m:["lats","biceps","upperBack"]},
  {kw:["row"],m:["upperBack","lats","rearDelts","biceps"]},
  {kw:["romanian","rdl","stiff leg","stiff-leg"],m:["hamstrings","glutes","lowerBack"]},
  {kw:["deadlift"],m:["hamstrings","glutes","lowerBack","traps","forearms"]},
  {kw:["hip thrust","glute bridge","glute"],m:["glutes","hamstrings"]},
  {kw:["leg curl","hamstring curl","lying curl"],m:["hamstrings"]},
  {kw:["squat","leg press","lunge","split squat","hack","step up","bulgarian"],m:["quads","glutes","hamstrings"]},
  {kw:["leg extension"],m:["quads"]},
  {kw:["calf"],m:["calves"]},
  {kw:["tricep","pushdown","skull","kickback","close grip","overhead extension","close-grip"],m:["triceps"]},
  {kw:["hammer curl","hammer"],m:["biceps","forearms"]},
  {kw:["curl","bicep","chin"],m:["biceps","forearms"]},
  {kw:["forearm","wrist"],m:["forearms"]},
  {kw:["crunch","sit up","situp","plank","leg raise","hanging","ab wheel","cable crunch","oblique","russian twist","ab "],m:["abs","obliques"]},
];
const musclesForExercise=(name)=>{const n=(name||"").toLowerCase();for(const r of MUSCLE_RULES){if(r.kw.some(k=>n.includes(k)))return r.m;}return [];};
const musclesForSplit=(exList)=>{const s=new Set();(exList||[]).forEach(name=>musclesForExercise(name).forEach(m=>s.add(m)));return s;};

// Clean, minimal front/back anatomical figure. Highlighted muscles fill with `accent`; the rest sit faint.
function MuscleBody({muscles,accent,base,skin,size=150,showLabels=false,gap=12}){
  const hi=muscles instanceof Set?muscles:new Set(muscles||[]);
  const f=id=>hi.has(id)?accent:base;
  const Front=(<g strokeLinejoin="round">
    <circle cx="50" cy="13" r="8.5" fill={skin}/><rect x="45.5" y="20" width="9" height="6" rx="3" fill={skin}/>
    <path d="M39 27 L50 25.5 L45 33 Z" fill={f("traps")}/><path d="M61 27 L50 25.5 L55 33 Z" fill={f("traps")}/>
    <ellipse cx="33" cy="40" rx="8" ry="7" fill={f("frontDelts")}/><ellipse cx="67" cy="40" rx="8" ry="7" fill={f("frontDelts")}/>
    <ellipse cx="26.5" cy="43" rx="4" ry="6.5" fill={f("sideDelts")}/><ellipse cx="73.5" cy="43" rx="4" ry="6.5" fill={f("sideDelts")}/>
    <path d="M37 35 Q50 33 49.2 52 Q42 54 37 49 Z" fill={f("chest")}/><path d="M63 35 Q50 33 50.8 52 Q58 54 63 49 Z" fill={f("chest")}/>
    <rect x="22.5" y="48" width="9" height="22" rx="4.5" fill={f("biceps")}/><rect x="68.5" y="48" width="9" height="22" rx="4.5" fill={f("biceps")}/>
    <rect x="19.5" y="71" width="8" height="25" rx="4" fill={f("forearms")}/><rect x="72.5" y="71" width="8" height="25" rx="4" fill={f("forearms")}/>
    <rect x="43" y="55" width="14" height="34" rx="4.5" fill={f("abs")}/>
    <path d="M37.5 56 L42.5 58 L42.5 85 L38.5 82 Z" fill={f("obliques")}/><path d="M62.5 56 L57.5 58 L57.5 85 L61.5 82 Z" fill={f("obliques")}/>
    <path d="M38 92 Q44 92 48 96 L47 139 Q42 141 39 136 Z" fill={f("quads")}/><path d="M62 92 Q56 92 52 96 L53 139 Q58 141 61 136 Z" fill={f("quads")}/>
    <rect x="39.5" y="147" width="8.5" height="40" rx="4" fill={f("calves")}/><rect x="52" y="147" width="8.5" height="40" rx="4" fill={f("calves")}/>
  </g>);
  const Back=(<g strokeLinejoin="round">
    <circle cx="50" cy="13" r="8.5" fill={skin}/><rect x="45.5" y="20" width="9" height="6" rx="3" fill={skin}/>
    <path d="M40 26 L60 26 L56 44 L50 47 L44 44 Z" fill={f("traps")}/>
    <ellipse cx="33" cy="40" rx="8" ry="7" fill={f("rearDelts")}/><ellipse cx="67" cy="40" rx="8" ry="7" fill={f("rearDelts")}/>
    <path d="M40 46 L60 46 L58 58 L42 58 Z" fill={f("upperBack")}/>
    <path d="M40 58 Q34 66 39 80 L48 78 L47 59 Z" fill={f("lats")}/><path d="M60 58 Q66 66 61 80 L52 78 L53 59 Z" fill={f("lats")}/>
    <rect x="22.5" y="48" width="9" height="22" rx="4.5" fill={f("triceps")}/><rect x="68.5" y="48" width="9" height="22" rx="4.5" fill={f("triceps")}/>
    <rect x="19.5" y="71" width="8" height="25" rx="4" fill={f("forearms")}/><rect x="72.5" y="71" width="8" height="25" rx="4" fill={f("forearms")}/>
    <rect x="44" y="80" width="12" height="12" rx="3" fill={f("lowerBack")}/>
    <path d="M39 92 Q49 92 49.5 100 L49.5 112 Q44 113 39 108 Z" fill={f("glutes")}/><path d="M61 92 Q51 92 50.5 100 L50.5 112 Q56 113 61 108 Z" fill={f("glutes")}/>
    <path d="M39 114 L48 114 L47 148 Q42 150 39 145 Z" fill={f("hamstrings")}/><path d="M61 114 L52 114 L53 148 Q58 150 61 145 Z" fill={f("hamstrings")}/>
    <rect x="39.5" y="151" width="8.5" height="38" rx="4" fill={f("calves")}/><rect x="52" y="151" width="8.5" height="38" rx="4" fill={f("calves")}/>
  </g>);
  return(<div style={{display:"flex",gap,alignItems:"flex-start"}}>
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}><svg viewBox="0 0 100 200" height={size} style={{overflow:"visible"}}>{Front}</svg>{showLabels&&<span style={{fontSize:8,color:skin,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:"'JetBrains Mono',monospace"}}>Front</span>}</div>
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}><svg viewBox="0 0 100 200" height={size} style={{overflow:"visible"}}>{Back}</svg>{showLabels&&<span style={{fontSize:8,color:skin,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:"'JetBrains Mono',monospace"}}>Back</span>}</div>
  </div>);
}
const MUSCLE_LABELS={chest:"Chest",frontDelts:"Front Delts",sideDelts:"Side Delts",rearDelts:"Rear Delts",traps:"Traps",biceps:"Biceps",triceps:"Triceps",forearms:"Forearms",abs:"Abs",obliques:"Obliques",lats:"Lats",upperBack:"Upper Back",lowerBack:"Lower Back",glutes:"Glutes",quads:"Quads",hamstrings:"Hamstrings",calves:"Calves"};
const DumbbellIcon=({size=20,color="currentColor"})=>(<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/></svg>);

const Icons={
  diet:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h0a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>,
  today:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>,
  groups:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  analytics:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  goals:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  career:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M2 13h20"/></svg>,
  journal:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>,
  workout:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/></svg>,
  budget:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg>
};

/* ═══ MAIN ═══ */
export default function Dashboard(){
  const[todos,setTodos]=useState(defTodos);
  const[focusByDate,setFocusByDate]=useState(()=>({[dk(new Date())]:defFocusSeed}));
  const[checks,setChecks]=useState({});
  const[photoLog,setPhotoLog]=useState({});
  const[wGoals,setWGoals]=useState(defWeekly);
  const[mGoals,setMGoals]=useState(defMonthly);
  // Aspirations — the new unified goal system. Each has shape:
  // {id, text, type:"recurring"|"check", targetDays (for recurring), cadence, done (for check), created, history:{monthKey:daysHit}}
  const[aspirations,setAspirations]=useState([]);
  const[wHist,setWHist]=useState(seedWH);
  const[bwLog,setBwLog]=useState(seedBW);
  const[exMeta,setExMeta]=useState({});
  const[sleepLog,setSleepLog]=useState({}); // {dateKey: garminScore 0-100}
  const[completingGoal,setCompletingGoal]=useState({}); // goalId -> mid completion animation
  const[carryover,setCarryover]=useState({}); // {periodKey: "carried"|"ended"} — remembers carryover answers
  const[carryPrompt,setCarryPrompt]=useState(null); // {kind:"month"|"week", goal, remaining}
  const[goalPeriod,setGoalPeriod]=useState({week:"",month:""}); // which week/month the CURRENT progress belongs to
  const[goalHistory,setGoalHistory]=useState({}); // {"w_2026-07-05":{goalId:{done,total}}, "m_2026-07":{...}} // {nameLower:{mode:"weight"|"time",wtype:"ext"|"bw"|"bwplus"|"bwminus",timeFmt:"ms"|"s"}}
  const[txns,setTxns]=useState(seedTx);
  const[groups,setGroups]=useState([{id:"g1",name:"Workout Crew",tasks:["f_ex"],members:[{name:"You",av:"E"},{name:"Alex",av:"A"}],feed:[]}]);
  const[splits,setSplits]=useState(defSplits);
  const[splitOrder,setSplitOrder]=useState([]); // ordered split keys (drag-to-reorder)
  const[splitReorder,setSplitReorder]=useState(false);
  const orderedSplitKeys=useMemo(()=>{const keys=Object.keys(splits);const inOrder=splitOrder.filter(k=>keys.includes(k));const rest=keys.filter(k=>!inOrder.includes(k));return[...inOrder,...rest];},[splits,splitOrder]);
  const[settings,setSettings]=useState(defSettings);
  const[curWkState,setCurWkState]=useState(null); // persisted workout draft
  const[wkActive,setWkActive]=useState(null); // timestamp of last real logging action; truthy = a workout is actively being logged (drives iOS resume). Cleared on save.
  // NEW: completion log — tracks the order you complete tasks each day, used to learn your actual routine
  // Shape: {dateKey: [{taskId, time, ordinal}]} — ordinal is the nth task you checked that day
  const[completionLog,setCompletionLog]=useState({});
  // Active workout session: when set, the entire app enters focus mode for this workout
  // Shape: {split, startTime (ms), exercises}
  const[activeSession,setActiveSession]=useState(null);
  const[sessionTick,setSessionTick]=useState(0); // forces re-render every second for the stopwatch
  const[finishingSession,setFinishingSession]=useState(false); // triggers the finish animation
  const[sessionMinimized,setSessionMinimized]=useState(false); // pop session out so user can navigate
  const[showCancelConfirm,setShowCancelConfirm]=useState(false);
  const[viewWorkout,setViewWorkout]=useState(null);
  const[saveError,setSaveError]=useState(null); // shows toast when saves fail
  useEffect(()=>{if(!activeSession)return;const id=setInterval(()=>setSessionTick(t=>t+1),1000);return()=>clearInterval(id);},[activeSession]);
  // NEW: chains (habit stacking), reflections, sunday reviews, quick-capture modal, weekly priorities
  const[chains,setChains]=useState([]); // [{id, name, taskIds:[], color}]
  const[reflections,setReflections]=useState({}); // {dateKey: [{prompt, answer, time}]}
  const[reviews,setReviews]=useState({}); // {weekKey: {numbers, kept, dropped, priorities, time}}
  const[weekPlan,setWeekPlan]=useState({}); // {weekKey: {planned:true, allocations:{goalId:hours}}}
  const[showWeekPlan,setShowWeekPlan]=useState(false);
  const[planDraft,setPlanDraft]=useState({}); // goalId -> hours for the current planning session
  const[weekPriorities,setWeekPriorities]=useState([]); // current week's top 3
  const[showQuick,setShowQuick]=useState(false);
  const[quickText,setQuickText]=useState("");
  const[quickPreview,setQuickPreview]=useState(null);
  const[showReflect,setShowReflect]=useState(false);
  const[reflectAnswers,setReflectAnswers]=useState(["",""]);
  const[showReview,setShowReview]=useState(false);
  const[reviewStep,setReviewStep]=useState(0);
  const[reviewPriorities,setReviewPriorities]=useState(["","",""]);
  const[reviewKept,setReviewKept]=useState({});
  const[reflectDismissed,setReflectDismissed]=useState({});
  const[launchDismissed,setLaunchDismissed]=useState({}); // keyed by date — morning card dismissed today?
  const[graduatingGoal,setGraduatingGoal]=useState(null); // the goal object being celebrated — triggers fullscreen ceremony
  const[eveningClosed,setEveningClosed]=useState({}); // keyed by date — evening card closed today?
  const[eveningCardOpen,setEveningCardOpen]=useState(false); // expanded input state
  const[eveningCarry,setEveningCarry]=useState(""); // "one thing to carry into tomorrow" input
  const[reviewDismissed,setReviewDismissed]=useState({});

  const[tab,setTab]=useState("today");
  const[menuTab,setMenuTab]=useState(null);
  const[vDate,setVDate]=useState(()=>new Date());
  const[showMenu,setShowMenu]=useState(false);
  const[showSettings,setShowSettings]=useState(false);
  const[showFullView,setShowFullView]=useState(false);
  // Theme: "dark" | "light". Persisted in settings (loaded below). Kept in component state so
  // React re-renders on swap; applyTheme() runs as a side-effect to rebind module helpers.
  const[theme,setTheme]=useState("dark");
  // Each split gets its own vibrant color, assigned by its position in the ordered list (so every split is visually distinct).
  const splitColorMap=useMemo(()=>{
    const pal=[C.green,C.blue,C.orange,C.purple,C.cyan,C.red,C.gold,"#FF375F","#5E5CE6","#30D0C6","#A3E635","#FF7AB6"];
    const m={};orderedSplitKeys.forEach((k,i)=>{m[k]=pal[i%pal.length];});return m;
  },[orderedSplitKeys,theme]);
  const spClr=name=>splitColorMap[name]||C.accent;
  // Apply theme synchronously so module-level helpers (C, card, btnB, pill, DIFF, etc.) reflect
  // the active palette before any child JSX reads them this render.
  applyTheme(theme==="light"?LIGHT:DARK);
  const[structuredMode,setStructuredMode]=useState(true); // default to structured (month grid) view
  const[gridExpanded,setGridExpanded]=useState(false); // week vs full month — default to Week
  const[dayWk,setDayWk]=useState(0); // Daily-tasks strip: weeks back from the current week (0=this week, never negative/future)
  const[structAnchor,setStructAnchor]=useState(()=>new Date()); // Structured mode: date whose week/month is displayed
  const[healthCalView,setHealthCalView]=useState("week"); // Health workout calendar: "week" | "month"
  const[healthAnchor,setHealthAnchor]=useState(()=>new Date()); // Health workout calendar: date whose week/month is displayed
  const[vw,setVw]=useState(typeof window!=="undefined"?window.innerWidth:1200); // live viewport width (drives the habit grid sizing)
  const[showFullCal,setShowFullCal]=useState(false);
  const[showRecap,setShowRecap]=useState(false);
  const[confetti,setConfetti]=useState(false);
  const[proofTask,setProofTask]=useState(null);
  const[todaySub,setTodaySub]=useState("morning"); // morning | evening | weekly | focus
  // ─── Weekly habits: sourced from measurable Goals that have a weekly commitment. Logging is entry-based. ───
  const[weeklyEntries,setWeeklyEntries]=useState({}); // {goalId:[{id,date,amt,note,t}]} — amt is MINUTES (hours goals) or COUNT (count goals)
  const[weeklyLogModal,setWeeklyLogModal]=useState(null); // {goalId, date, draft:{h,m,note}, editId?} — the tap-to-log interface
  const[behavioralLog,setBehavioralLog]=useState({}); // {habitId:{dateKey:{answer:"yes"|"partly"|"no",note,t}}} — behavioral goal reflections
  const[behavioralModal,setBehavioralModal]=useState(null); // {todoId,date,q,text,draft:{answer,note}} — the reflection check-in
  const[focusCollapsed,setFocusCollapsed]=useState({}); // {goalId:true} — collapsed goal cards in Today→Focus (default expanded)
  const[reorderMode,setReorderMode]=useState(false); // Today: drag-to-reorder habits
  const[focusReorder,setFocusReorder]=useState(false); // Today: drag-to-reorder focus tasks
  const[exReorder,setExReorder]=useState(false); // Workout logging: drag-to-reorder exercises in a split
  const[addExModal,setAddExModal]=useState(null); // {kind:"strength"|"cardio", name} — in-app add-exercise dialog (replaces prompt())
  const[focusQuick,setFocusQuick]=useState(""); // inline "add focus/daily task" composer text
  // Multi-part focus task composer: build a stepped or counted task instead of a plain checkmark.
  const[focusBuilder,setFocusBuilder]=useState(null); // null | {mode:"steps"|"count", text, parts:[], target}
  const[fbStep,setFbStep]=useState(""); // step-text input in the builder
  const[focusView,setFocusView]=useState("list"); // list | calendar — Today→Focus view mode
  const[calNewSlot,setCalNewSlot]=useState(null); // {startMin} — tapped empty slot, composing a timed task
  const[calNewText,setCalNewText]=useState("");
  const[completingFocus,setCompletingFocus]=useState({}); // focus task ids mid completion-animation
  const[habitOrder,setHabitOrder]=useState({}); // {taskId: index} — manual habit order, overrides smart-learned order
  const[editTask,setEditTask]=useState(null); // {task, source:"focus"|"todos"}
  const[editText,setEditText]=useState("");
  const[editDiff,setEditDiff]=useState("easy");
  const[editGrp,setEditGrp]=useState("morning");
  const[editProof,setEditProof]=useState(false);

  const[gSplit,setGSplit]=useState(null);const[gView,setGView]=useState("workouts");const[doneEx,setDoneEx]=useState({});const[nBW,setNBW]=useState("");const[addSplit,setAddSplit]=useState(false);const[nSpName,setNSpName]=useState("");const[nSpEx,setNSpEx]=useState("");
  // Diet feature toggle — off by default (user tracks nutrition in a dedicated app). All diet DATA
  // stays in storage; this only hides the tab. Re-enable in Settings to bring the feature back.
  const[dietEnabled,setDietEnabled]=useState(false);
  const[handwriting,setHandwriting]=useState(false); // journal: render in a handwriting font
  const[renameSplitVal,setRenameSplitVal]=useState(null); // in-progress split rename text (null = not editing)
  const[manualDuration,setManualDuration]=useState(""); // minutes for manual workout logging
  const[manualDate,setManualDate]=useState(dk(new Date())); // date for manual workout logging
  const[savingWk,setSavingWk]=useState(false); // brief "saved" feedback on the Save Workout button
  const[armDelWk,setArmDelWk]=useState(null); // id of workout whose delete is armed (tap-twice, no browser confirm)
  const[cardioLog,setCardioLog]=useState({distance:"",distUnit:"mi",timeMin:"",timeSec:""}); // running/cardio entry buffer
  // ─── HEALTH: Diet ───
  const[diet,setDiet]=useState({}); // {dateKey:{calories,protein,carbs,fat,water,entries}}
  const[foodDB,setFoodDB]=useState([]); // personal food database: {id,name,grams,calories,protein,carbs,fat}
  const[dietSearch,setDietSearch]=useState("");
  const[favFoods,setFavFoods]=useState([]); // favorite foodDB ids
  const[pickFood,setPickFood]=useState(null); // foodDB entry expanded to enter grams
  const[pickGrams,setPickGrams]=useState("");
  const[dietFoodTab,setDietFoodTab]=useState("recent"); // recent | frequent | favorites
  const[quickLog,setQuickLog]=useState(""); // multi-line quick-add text ("Chicken 220")
  const[quickLogMsg,setQuickLogMsg]=useState("");
  const[editFood,setEditFood]=useState(null); // food being edited in the DB
  const[dbSort,setDbSort]=useState("recent"); // recent | most | newest | favorites
  const[dbSearch,setDbSearch]=useState("");
  const[timelineOpen,setTimelineOpen]=useState({}); // meal -> collapsed? (default expanded)
  const[meals,setMeals]=useState([]); // saved reusable meals: {id,name,items:[{name,grams,calories,protein,carbs,fat}],createdAt}
  const[mealBuilder,setMealBuilder]=useState(null); // {id?,name,items:[]} while building/editing a meal
  const[mealSearch,setMealSearch]=useState("");
  const[showAddFood,setShowAddFood]=useState(false);
  const[foodHistOpen,setFoodHistOpen]=useState(null); // food id whose history is expanded
  const[perGramOpen,setPerGramOpen]=useState(null); // food id whose per-gram block is expanded
  const[dietGoals,setDietGoals]=useState(defDietGoals);
  const[dietDate,setDietDate]=useState(()=>dk(new Date()));
  const[dietSub,setDietSub]=useState("today"); // today (log) | trends (analytics)
  const[showFoodDB,setShowFoodDB]=useState(false); // Food Database drawer (was its own tab)
  const[showDietGoals,setShowDietGoals]=useState(false);
  // ─── DIET v2 (top-level Diet tab): clean FoodNoms-style system, separate from the legacy Health→Diet data ───
  const[foodLib,setFoodLib]=useState(DIET_SEED_FOODS);      // reusable foods + recipes (the library)
  const[dietLog,setDietLog]=useState([]);                    // food-log entries: {id,date,meal,srcId,srcKind,name,brand,servingLabel,servingGrams,qty,nutr(SNAPSHOT per serving),t}
  const[dietTargets,setDietTargets]=useState(defDietTargets);// per-day nutritional targets {id:number}
  const[dietDashVars,setDietDashVars]=useState(DIET_DEFAULT_DASH); // which metric boxes show on Today
  const[dietAnalyticsVars,setDietAnalyticsVars]=useState(["calories","protein","carbs","fiber"]); // up to 4 avg cards
  const[dietAnalyticsRange,setDietAnalyticsRange]=useState(4); // weeks: 1|2|4|10|26|52
  const[dietTrendVar,setDietTrendVar]=useState("calories");  // variable shown in the Analytics trend chart
  const[dietPane,setDietPane]=useState("today");             // today | analytics
  // Diet UI state
  const[libModal,setLibModal]=useState(null);   // {meal} food-library sheet (meal may be null when opened from Analytics)
  const[libBottom,setLibBottom]=useState("add");// add | library | drinks
  const[libFilter,setLibFilter]=useState("all");// all | food | recipe
  const[libSearch,setLibSearch]=useState("");
  const[logDetail,setLogDetail]=useState(null);  // {resolved,meal,editId?} serving/qty chooser
  const[foodEditor,setFoodEditor]=useState(null);// {mode:"food"|"recipe",draft}
  const[ingEditor,setIngEditor]=useState(null);// inline new-ingredient creator (layers above recipe editor)
  const[foodCreateMenu,setFoodCreateMenu]=useState(null);// {meal} chooser: New Food / New Recipe → Manual / Scan
  const[scanner,setScanner]=useState(null);// {phase:"camera"|"processing"|"error"|"nocam", meal, image, frame, progress, error}
  const scanVideoRef=useRef(null);
  const scanStreamRef=useRef(null);
  const scanBoxRef=useRef(null);
  const[dietVarPicker,setDietVarPicker]=useState(false);
  const[dietVarSearch,setDietVarSearch]=useState("");
  const[anCardCfg,setAnCardCfg]=useState(null);  // index of analytics card being configured, or "new"
  const[showDietTargets,setShowDietTargets]=useState(false);
  const[dietTrendPick,setDietTrendPick]=useState(false);
  const[dietConfirm,setDietConfirm]=useState(null); // {msg,label,onYes}
  const[dietAdd,setDietAdd]=useState({name:"",grams:"",calories:"",protein:"",carbs:"",fat:"",unit:"g",servings:"",servingSize:"",servingLabel:"serving"}); // quick-add buffer
  // ─── HEALTH: Progress filters ───
  const[strExSel,setStrExSel]=useState(null); // null = all exercises; otherwise array of names
  const[strView,setStrView]=useState("cards"); // cards | compare
  const[strExpanded,setStrExpanded]=useState(null); // exercise name expanded inline
  const[strCollapsed,setStrCollapsed]=useState({}); // {split:true} collapsed groups
  const[strRange,setStrRange]=useState("all"); // 30 | 90 | all
  const[progMetric,setProgMetric]=useState("weight"); // weight | strength — Progress page chart switcher
  // Progress redesign: selected split for per-split analytics, graph controls, timeline expansion.
  const[progSplit,setProgSplit]=useState(null); // null = overview; else a split key
  const[splitGraphEx,setSplitGraphEx]=useState([]); // exercise names selected for the split graph
  const[splitGraphRange,setSplitGraphRange]=useState("90"); // 7 | 30 | 90 | 180 | 365 | all
  const[splitGraphMetric,setSplitGraphMetric]=useState("weight"); // weight | reps | both
  const[expandedWk,setExpandedWk]=useState(null); // timeline: expanded workout id
  const[progCalDay,setProgCalDay]=useState(null); // Progress calendar: selected day key
  const[goalViewDay,setGoalViewDay]=useState(null); // Goals calendar: selected day for historical completed goals (null=today)
  const progCalRef=useRef(null); // Progress calendar strip scroll ref
  const[sleepDraft,setSleepDraft]=useState(""); // sleep-score input on the Progress card
  const[nutriRange,setNutriRange]=useState("30");
  const[nutriShow,setNutriShow]=useState({calories:true,protein:true,carbs:true,fat:true,water:true});
  const[bMonth,setBMonth]=useState(()=>new Date());const[selDay,setSelDay]=useState(null);const[txF,setTxF]=useState({type:"out",amount:"",desc:"",account:"",toAccount:"",category:""});
  const[editingTx,setEditingTx]=useState(null); // {day,id} of the transaction currently loaded into txF, or null when adding new
  const[gTab,setGTab]=useState("focus");
  // Unified task-add form state (camera+diff+grp upfront)
  const[addForm,setAddForm]=useState(null); // {target:"focus"|"morning"|"night"|"general"}
  const[fText,setFText]=useState("");const[fDiff,setFDiff]=useState("easy");const[fProof,setFProof]=useState(false);const[fGrp,setFGrp]=useState("morning");
  const[addWGoal,setAddWGoal]=useState(false);const[nwText,setNwText]=useState("");const[nwTarget,setNwTarget]=useState("");
  const[addMGoal,setAddMGoal]=useState(false);const[nmText,setNmText]=useState("");const[nmType,setNmType]=useState("check");const[nmTarget,setNmTarget]=useState("");
  // New goal creation flow
  const[showGoalCreator,setShowGoalCreator]=useState(false);
  const[gcStep,setGcStep]=useState(0); // 0=name, 1=type, 2=details
  const[gcName,setGcName]=useState("");
  const[gcType,setGcType]=useState(null); // "behavioral" | "measurable"
  const[gcDeadline,setGcDeadline]=useState("");
  const[gcHours,setGcHours]=useState("");
  const[gcMeasMode,setGcMeasMode]=useState("weekly"); // legacy (kept so old refs don't break)
  const[gcWeeklyCommit,setGcWeeklyCommit]=useState(""); // weekly target (hrs/week or count/week)
  const[gcUnit,setGcUnit]=useState("hours"); // hours | count (legacy)
  const[gcFreq,setGcFreq]=useState("daily");      // measurable: "daily" | "weekly"
  const[gcMeasure,setGcMeasure]=useState("time"); // measurable: "time" | "quantity"
  const[gcUnitLabel,setGcUnitLabel]=useState(""); // quantity unit label (e.g. "pages")
  const[gcDailyCommit,setGcDailyCommit]=useState(""); // daily target amount
  const[gcReflectQ,setGcReflectQ]=useState("");   // behavioral reflection question
  const[gcSteps,setGcSteps]=useState(["","",""]);
  const[gcTarget,setGcTarget]=useState(""); // days per month for habit type
  const[gcAction,setGcAction]=useState(""); // daily action text for habit type
  const[gcSlot,setGcSlot]=useState("morning"); // daily-habit slot ("morning"|"night")
  const[gcIntention,setGcIntention]=useState(""); // implementation intention — situational cue
  const[intentionPromptFor,setIntentionPromptFor]=useState(null); // legacy goal being asked about
  const[intentionPromptText,setIntentionPromptText]=useState("");
  const[intentionPromptDismissed,setIntentionPromptDismissed]=useState({}); // {goalId:true}
  const[gcOverride,setGcOverride]=useState(false); // direct habit override
  const resetGc=()=>{setGcStep(0);setGcName("");setGcType(null);setGcDeadline("");setGcHours("");setGcMeasMode("weekly");setGcWeeklyCommit("");setGcUnit("hours");setGcFreq("daily");setGcMeasure("time");setGcUnitLabel("");setGcDailyCommit("");setGcReflectQ("");setGcSteps(["","",""]);setGcTarget("");setGcAction("");setGcSlot("morning");setGcIntention("");setGcOverride(false);setShowGoalCreator(false);};
  const[showGal,setShowGal]=useState(false);
  const[selGrp,setSelGrp]=useState(null);const[mkGrp,setMkGrp]=useState(false);const[nGrpName,setNGrpName]=useState("");const[nGrpTasks,setNGrpTasks]=useState([]);
  const[modal,setModal]=useState(null);
  // ─── Video Journal (repurposed "Groups" tab) ───
  const[videoJournal,setVideoJournal]=useState({}); // {dateKey:[{id,note,time,duration,mime}]} — blobs live in IndexedDB
  const[writtenJournal,setWrittenJournal]=useState([]); // [{id,ts,title,body}] written entries, newest first
  const[jrnlView,setJrnlView]=useState("write"); // write | video
  const[jrnlEditor,setJrnlEditor]=useState(null); // {id?,title,body,ts} when composing/editing
  const[jrnlOpen,setJrnlOpen]=useState(null); // entry being read
  const[vjMonth,setVjMonth]=useState(()=>new Date());
  const[vjSel,setVjSel]=useState(null); // selected day number
  const[vjUrls,setVjUrls]=useState({}); // id -> object URL (rebuilt from IndexedDB)
  const[showVjRecorder,setShowVjRecorder]=useState(false);
  const[showStatReview,setShowStatReview]=useState(false); // Stat Review recorder modal
  // ── Career workspace ──
  const[career,setCareer]=useState(defCareer);
  const[careerView,setCareerView]=useState("overview"); // overview | tracks | goals
  const[careerTrackId,setCareerTrackId]=useState(null);  // selected track in Tracks view
  const[masterTrackId,setMasterTrackId]=useState(null);  // selected pipeline in Master Sheet
  const[masterPickerOpen,setMasterPickerOpen]=useState(false); // pipeline selector dropdown
  const[careerExportFor,setCareerExportFor]=useState(null); // trackId whose export menu is open
  const[careerToast,setCareerToast]=useState("");         // transient confirmation pill
  const[dragRec,setDragRec]=useState(null);               // {name,company,role,clr,w} floating card while dragging
  const[dragPos,setDragPos]=useState({x:0,y:0});
  const[dragHover,setDragHover]=useState(null);           // stage key currently hovered as a drop target
  const[boardLock,setBoardLock]=useState(false);          // lock board scroll during a drag
  const dragInfo=useRef(null);const hoverRef=useRef(null);const boardRef=useRef(null);const stageColRefs=useRef({});
  const[careerModal,setCareerModal]=useState(null);      // {kind, mode, ...} drives the career editor overlay
  const[careerDraft,setCareerDraft]=useState(null);      // local form draft (cheap edits, stable focus)
  const[careerSearch,setCareerSearch]=useState("");      // filter box for the tracks sheet
  const vjFileRef=useRef(null);
  // ─── Budget: Financial Snapshot ───
  const[accounts,setAccounts]=useState({checking:"",savings:"",cash:"",investment:"",credit:""});
  const[subscriptions,setSubscriptions]=useState([]); // [{id,name,cost,billDay,category}]
  const[budgetSub,setBudgetSub]=useState("current"); // legacy (single My Finances page now)
  // My Finances: stock-chart style time ranges for the Net Worth, Debt and Cash Flow graphs.
  const[nwRange,setNwRange]=useState("3M");
  const[debtRange,setDebtRange]=useState("3M");
  const[cfRange,setCfRange]=useState("3M");
  // Pie-chart period filters: {mode:"month"|"range"|"all", monthKey, startKey, endKey} (YYYY-MM).
  const[ieFilter,setIeFilter]=useState({mode:"month",monthKey:null,startKey:null,endKey:null});
  const[scFilter,setScFilter]=useState({mode:"month",monthKey:null,startKey:null,endKey:null});
  const[scCats,setScCats]=useState(null); // null = all categories; otherwise a Set of selected names
  const[finGoals,setFinGoals]=useState([]); // [{id,name,target,deadline,icon,createdOn}] — progress auto-tracked from tagged txns
  const[showFinGoal,setShowFinGoal]=useState(false);
  const[finGoalDraft,setFinGoalDraft]=useState({name:"",target:"",deadline:"",icon:"🎯"});
  const[catBudgets,setCatBudgets]=useState({}); // {category: monthlyLimit}
  const[showBudgetEdit,setShowBudgetEdit]=useState(false);
  const[txRules,setTxRules]=useState({}); // learned merchant-keyword -> category (persisted)
  const[catPrompt,setCatPrompt]=useState(null); // {desc, record, day} — ask-once when confidence is low
  const[showFinSnap,setShowFinSnap]=useState(true);
  // Sync status badge (from cloud.js) — hidden by default now that sync is stable; toggled in Settings.
  const[syncBadge,setSyncBadge]=useState(()=>{try{return localStorage.getItem("sync-badge-visible")==="1";}catch(e){return false;}});
  const toggleSyncBadge=()=>setSyncBadge(v=>{const nv=!v;try{nv?localStorage.setItem("sync-badge-visible","1"):localStorage.removeItem("sync-badge-visible");}catch(e){}if(!nv){const el=document.getElementById("sync-badge");if(el)el.remove();}return nv;});
  const[subForm,setSubForm]=useState({name:"",cost:"",billDay:"",category:""});
  const[subDayOpen,setSubDayOpen]=useState(false); // toggles the billing-day calendar picker
  const[addSub,setAddSub]=useState(false);
  // ─── Weekly goal creation (mirrors monthly's outcome step builder) ───
  const[showAddWeekly,setShowAddWeekly]=useState(false);
  const[nWkText,setNWkText]=useState("");
  const[nWkTarget,setNWkTarget]=useState("");
  const[nWkSteps,setNWkSteps]=useState(["","",""]);
  // ─── Focus productivity log: {dateKey: count} — counts Daily Tasks + Weekly/Monthly step completions.
  // Deliberately separate from `checks` (habit tracking) so habit and focus metrics can never be combined. ───
  const[focusCompletionLog,setFocusCompletionLog]=useState({});
  const[wantFocusInput,setWantFocusInput]=useState(false); // request to focus the Focus-task input after navigating
  const[anRange,setAnRange]=useState("1M"); // Analytics · Consistency graph range
  const[anGoalRange,setAnGoalRange]=useState("1M"); // Analytics · Goal Analytics focus-count range
  const[anGoalSel,setAnGoalSel]=useState(null); // selected goal id in the long-term timeline
  // The + "Focus Task" quick action routes here and asks the Focus-task input to take focus.
  useEffect(()=>{if(!wantFocusInput)return;const id=setTimeout(()=>{try{const el=document.querySelector('[data-focusquick]');if(el)el.focus();}catch(e){}setWantFocusInput(false);},90);return()=>clearTimeout(id);},[wantFocusInput,tab,todaySub,structuredMode]);
  // ─── PDF / report export wizard ───
  const[showExport,setShowExport]=useState(false);
  const[exportStep,setExportStep]=useState(1);
  const[exportSections,setExportSections]=useState({analytics:true,goals:false,workouts:false,nutrition:false,budget:false,journal:false});
  const[exportRange,setExportRange]=useState("30");
  const[exportCustomStart,setExportCustomStart]=useState("");
  const[exportCustomEnd,setExportCustomEnd]=useState("");

  // ─── Goal editing (monthly / weekly) ───
  const[editGoal,setEditGoal]=useState(null); // {kind:"monthly"|"weekly", goal}
  const[egText,setEgText]=useState("");
  const[egNum,setEgNum]=useState("");
  const[egDeadline,setEgDeadline]=useState("");
  const[egSteps,setEgSteps]=useState([]);
  // ─── Footer page swipe nav ───
  const[navDir,setNavDir]=useState(0); // -1 left, 1 right, 0 none — drives transition direction
  const calRef=useRef(null);
  const dietCalRef=useRef(null);
  const wkCalRef=useRef(null);
  const goalCalRef=useRef(null);
  const sleepCalRef=useRef(null);
  useEffect(()=>{if(gView==="sleep"&&sleepCalRef.current)sleepCalRef.current.scrollLeft=sleepCalRef.current.scrollWidth;},[gView]);
  useEffect(()=>{if(tab==="goals"&&goalCalRef.current){goalCalRef.current.scrollLeft=goalCalRef.current.scrollWidth;}},[tab,gTab]);
  useEffect(()=>{if(menuTab==="workout"&&gView==="workouts"&&!gSplit&&wkCalRef.current){wkCalRef.current.scrollLeft=wkCalRef.current.scrollWidth;}},[menuTab,gView,gSplit]);
  useEffect(()=>{if(menuTab==="workout"&&gView==="progress"&&progCalRef.current){progCalRef.current.scrollLeft=progCalRef.current.scrollWidth;}},[menuTab,gView]);
  // Re-read the viewport width after mount (and on resize/orientation). On first paint in an
  // installed PWA innerWidth isn't settled yet, which made the structured habit grid render
  // squished until the Week/Month toggle forced a re-render. Re-measuring here fixes it on open.
  useEffect(()=>{const on=()=>setVw(window.innerWidth);on();const r=requestAnimationFrame(on);const t=setTimeout(on,120);window.addEventListener("resize",on);window.addEventListener("orientationchange",on);return()=>{cancelAnimationFrame(r);clearTimeout(t);window.removeEventListener("resize",on);window.removeEventListener("orientationchange",on);};},[]);
  // Goals redesign: the "General" habit category is retired. Migrate any existing general
  // rituals into Morning so their history (checks keyed by id) is preserved and nothing is hidden.
  useEffect(()=>{if(todos.some(t=>t.grp==="general"))setTodos(p=>p.map(t=>t.grp==="general"?{...t,grp:"morning"}:t));},[todos]);
  // The + "Focus Task" quick action routes here and asks the Focus-task input to take focus.
  // Long-Term Goals: stamp completedOn the day a goal finishes (don't delete it), and clear it if the
  // goal is reopened. completedOn drives the active-vs-completed split and the calendar history view.
  useEffect(()=>{
    let changed=false;const justDone=[];
    const next=aspirations.map(a=>{
      if(a.graduated)return a;
      const done=isMonthlyDone(a);
      if(done&&!a.completedOn){changed=true;justDone.push(a.id);return{...a,completedOn:dk(now)};}
      if(!done&&a.completedOn){changed=true;const{completedOn,...rest}=a;return rest;}
      return a;
    });
    if(changed){setAspirations(next);justDone.forEach(id=>completeGoalAnim(id,"monthly"));}
  },[aspirations]);
  // Experimental habits graduate automatically after a 30-day consecutive streak: drop the testing
  // flag so they become permanent. Clearing the flag makes this fire once; history/streak are kept
  // (same todo id, same checks). A reached-30 graduation is independent of the daily-roster streak.
  useEffect(()=>{
    const grads=todos.filter(t=>t.experimental&&!t.removedOn&&habitStreakFor(t.id)>=30);
    if(grads.length){const ids=new Set(grads.map(g=>g.id));setTodos(p=>p.map(t=>ids.has(t.id)?{...t,experimental:false,graduatedOn:dk(now)}:t));}
  },[checks,todos]);

  const now=new Date();const vk=dk(vDate);const isToday=vk===dk(now);const dc=checks[vk]||{};

  /* ─── Habit history freezing ─── a habit counts on day K only between its createdOn and removedOn.
     Existing habits (no dates) count on every day; removing sets removedOn so past days stay frozen. */
  const habitActiveOn=(h,k)=>{const d=pd(k);if(h.createdOn&&d<pd(h.createdOn))return false;if(h.removedOn&&d>=pd(h.removedOn))return false;return true;};
  const activeTodos=(k)=>todos.filter(t=>habitActiveOn(t,k));
  /* Graduated goals also act as daily habits — but only from the day they became one, FORWARD.
     Adding a habit today must never rewrite the score of days you already lived. Archived/retired
     goals reuse the `graduated` flag internally, so they're excluded from the habit roster here. */
  const graduatedHabitsOn=(k)=>aspirations.filter(a=>{
    if(!a.graduated||a.status==="archived")return false;
    const start=a.graduatedAt||a.created||a.createdOn;
    if(start&&pd(k)<pd(start))return false;   // day predates the habit → not counted
    if(a.removedOn&&pd(k)>=pd(a.removedOn))return false;
    return true;
  });
  const dayHabitRoster=(k)=>[...activeTodos(k),...graduatedHabitsOn(k)];
  const dayHabitPct=(k)=>{const all=dayHabitRoster(k);if(all.length===0)return 0;const ch=checks[k]||{};return Math.round(all.filter(t=>ch[t.id]).length/all.length*100);};
  /* Measurable-goal progress = manual logged hours (hoursLogged) + the sum of per-day task
     completions (taskLog:{dayKey:hours}). Deriving from a per-day record makes checking/unchecking
     a day idempotent: toggling re-sets or deletes that day's entry instead of adding/subtracting a
     drifting delta, so repeated toggles can never inflate progress. Manual entries are never touched. */
  // Lifetime hours done = manual +h logging + per-day task completions + hours logged through weekly-habit entries.
  // Deriving the weekly-habit contribution straight from the single entry store means logging never double-counts.
  const goalDone=(a)=>{const we=(a.measureUnit==="count")?0:((weeklyEntries[a.id]||[]).reduce((s,e)=>s+(+e.amt||0),0)/60);return Math.round(((Number(a.hoursLogged)||0)+Object.values(a.taskLog||{}).reduce((s,v)=>s+(Number(v)||0),0)+we)*10)/10;};
  /* Consecutive-day completion streak for a habit id, ending today (or yesterday if not yet done
     today). Uses the same `checks` + local date rules as the rest of the app. Drives the "Testing"
     habit badge and the 30-day graduation of experimental habits. */
  const habitStreakFor=(id)=>{let s=0;const d=new Date();if(!((checks[dk(d)]||{})[id]))d.setDate(d.getDate()-1);while((checks[dk(d)]||{})[id]){s++;d.setDate(d.getDate()-1);}return s;};
  const removeHabit=(id)=>setTodos(p=>p.map(t=>t.id===id?{...t,removedOn:dk(now)}:t)); // soft-delete: keep on past days, drop from today onward
  /* ─── Weekly-habit helpers ─── A weekly habit is a MEASURABLE goal that carries a weekly commitment.
     Engagement reuses `checks` (so streaks/animations work). Activity is stored as individual dated ENTRIES in
     `weeklyEntries` (editable, multiple per day), summed over the Mon–Sun week for weekly progress and over all
     time for the goal's lifetime total. Weekly habits are kept OUT of the daily roster so an unworked day never
     drags down the daily completion %. */
  const wkDays=(k)=>{const mon=weekStartOf(k||dk(now));const out=[];for(let i=0;i<7;i++){const d=new Date(mon);d.setDate(mon.getDate()+i);out.push(dk(d));}return out;};
  // Weekly habits = active measurable goals with a weekly commitment set.
  const weeklyGoalHabits=()=>aspirations.filter(a=>a.goalType==="measurable"&&!a.graduated&&a.status!=="archived"&&!a.completedOn&&(+a.weeklyCommit>0));
  const weeklyUnit=(a)=>a.measureUnit==="count"?"count":"hours";
  const weeklyEntriesOf=(id)=>weeklyEntries[id]||[];
  const weeklyDayEntries=(id,dateKey)=>weeklyEntriesOf(id).filter(e=>e.date===dateKey).sort((a,b)=>(a.t||0)-(b.t||0));
  const weeklyDaySum=(id,dateKey)=>weeklyDayEntries(id,dateKey).reduce((s,e)=>s+(+e.amt||0),0); // minutes or count
  const weeklySum=(id,weekKey)=>{const set=new Set(wkDays(weekKey));return weeklyEntriesOf(id).reduce((s,e)=>set.has(e.date)?s+(+e.amt||0):s,0);};
  const weeklyDaysEngaged=(id,weekKey)=>{const ds=wkDays(weekKey);return ds.filter(k=>(checks[k]||{})[id]||weeklyDaySum(id,k)>0).length;};
  const weeklyStats=(a,weekKey)=>{const isHours=weeklyUnit(a)==="hours";const raw=weeklySum(a.id,weekKey);const totalInTarget=isHours?raw/60:raw;const target=+a.weeklyCommit||0;const pct=target>0?Math.min(100,Math.round(totalInTarget/target*100)):0;return{raw,totalInTarget:Math.round(totalInTarget*100)/100,target,pct,over:totalInTarget>target,remaining:Math.max(0,Math.round((target-totalInTarget)*100)/100),isHours,daysEngaged:weeklyDaysEngaged(a.id,weekKey)};};
  const weeklyStreakFor=(a)=>{const target=+a.weeklyCommit||0;if(!(target>0))return 0;let s=0,anchor=weekStartOf(now);for(let i=0;i<104;i++){anchor=new Date(anchor);anchor.setDate(anchor.getDate()-7);const wk=dk(anchor);const created=a.createdOn||a.created;if(created&&anchor<weekStartOf(created))break;const raw=weeklySum(a.id,wk);const tot=weeklyUnit(a)==="hours"?raw/60:raw;if(tot>=target)s++;else break;}return s;};
  // Entry mutations — logging auto-completes that day's checkbox; deleting never force-unchecks (manual control).
  const addWeeklyEntry=(id,dateKey,amt,note)=>{const a=Math.max(0,+amt||0);if(a<=0)return;const entry={id:uid(),date:dateKey,amt:a,note:(note||"").trim(),t:Date.now()};setWeeklyEntries(p=>({...p,[id]:[...(p[id]||[]),entry]}));if(!(checks[dateKey]||{})[id]){flashChecked(id);setChecks(p=>({...p,[dateKey]:{...(p[dateKey]||{}),[id]:true}}));}};
  const updateWeeklyEntry=(id,entryId,patch)=>setWeeklyEntries(p=>({...p,[id]:(p[id]||[]).map(e=>e.id===entryId?{...e,...patch}:e)}));
  const deleteWeeklyEntry=(id,entryId)=>setWeeklyEntries(p=>({...p,[id]:(p[id]||[]).filter(e=>e.id!==entryId)}));
  const toggleWeeklyEngage=(id,dateKey)=>{const k=dateKey||dk(now);const on=!!(checks[k]||{})[id];if(!on)flashChecked(id);setChecks(p=>({...p,[k]:{...(p[k]||{}),[id]:!on}}));};
  // Format a stored amount (minutes or count) for display.
  const fmtWeeklyAmt=(a,amt)=>{if(weeklyUnit(a)==="count")return `${Math.round(amt)} ${a.unitLabel||"×"}`;const m=Math.round(amt);const h=Math.floor(m/60),mm=m%60;return h>0?(mm>0?`${h}h ${mm}m`:`${h}h`):`${mm}m`;};
  const weeklyCountLabel=(a)=>a.unitLabel||"×"; // display label for count-type weekly goals
  const focusTasks=focusByDate[vk]||[];
  const morningT=activeTodos(vk).filter(t=>t.grp==="morning");
  const nightT=activeTodos(vk).filter(t=>t.grp==="night");

  /* ─── SMART ORDERING: learn the order you actually complete tasks ─── */
  // For each task, compute its average ordinal rank across the last 14 days.
  // Lower avg ordinal = you tend to do it first. Tasks with no data go to the bottom.
  const learnedOrder=useMemo(()=>{
    const stats={}; // {taskId: {total, count}}
    const today=new Date();
    for(let i=0;i<14;i++){
      const d=new Date(today);d.setDate(d.getDate()-i);
      const k=dk(d);
      const log=completionLog[k]||[];
      log.forEach(entry=>{
        if(!stats[entry.taskId])stats[entry.taskId]={total:0,count:0};
        stats[entry.taskId].total+=entry.ordinal;
        stats[entry.taskId].count+=1;
      });
    }
    const rank={};
    Object.keys(stats).forEach(id=>{rank[id]=stats[id].total/stats[id].count;});
    return rank;
  },[completionLog]);
  // Sort tasks: manual drag order wins; anything not manually placed falls back to the smart-learned order.
  const sortByLearned=(tasks)=>{
    const manual=tasks.filter(t=>habitOrder[t.id]!==undefined).sort((a,b)=>habitOrder[a.id]-habitOrder[b.id]);
    const rest=tasks.filter(t=>habitOrder[t.id]===undefined);
    const restSorted=[...rest.filter(t=>learnedOrder[t.id]!==undefined).sort((a,b)=>learnedOrder[a.id]-learnedOrder[b.id]),...rest.filter(t=>learnedOrder[t.id]===undefined)];
    return[...manual,...restSorted];
  };
  // Persist a new manual sequence for a group (indices only need to be monotonic within each filtered group).
  const applyHabitOrder=(ids)=>setHabitOrder(prev=>{const m={...prev};ids.forEach((id,i)=>{m[id]=i;});return m;});
  const morningTSorted=useMemo(()=>sortByLearned(morningT),[morningT,learnedOrder,habitOrder]);
  const nightTSorted=useMemo(()=>sortByLearned(nightT),[nightT,learnedOrder,habitOrder]);

  /* ─── Toggle ─── */
  const toggle=t=>{
    const on=dc[t.id];
    if(!on&&t.proof){setProofTask(t);return;}
    setChecks(p=>({...p,[vk]:{...(p[vk]||{}),[t.id]:!on}}));
    if(!on){
      // Record completion order (only for today, only for morning/night tasks)
      if(isToday&&(t.grp==="morning"||t.grp==="night")){
        setCompletionLog(p=>{const day=p[vk]||[];if(day.find(e=>e.taskId===t.id))return p;return{...p,[vk]:[...day,{taskId:t.id,time:Date.now(),ordinal:day.length}]};});
      }
      groups.filter(g=>g.tasks.includes(t.id)).forEach(()=>{
        setGroups(p=>p.map(g=>g.tasks.includes(t.id)?{...g,feed:[{user:"You",task:t.text,time:new Date().toISOString(),type:"complete"},...(g.feed||[]).slice(0,49)]}:g));
      });
    }
    // Daily/focus tasks (created via the Focus flow) have no `grp` — recurring habit todos always do.
    // Logging this separately from `checks` keeps Focus productivity stats independent of habit consistency stats.
    if(!t.grp&&isToday)logFocusCompletion(on?-1:1);
  };
  const proofDone=(t,img)=>{
    setChecks(p=>({...p,[vk]:{...(p[vk]||{}),[t.id]:true}}));
    setPhotoLog(p=>({...p,[vk]:[...(p[vk]||[]),{taskId:t.id,taskName:t.text,time:new Date().toISOString(),img:img||null}]}));
    groups.filter(g=>g.tasks.includes(t.id)).forEach(()=>{
      setGroups(p=>p.map(g=>g.tasks.includes(t.id)?{...g,feed:[{user:"You",task:t.text,time:new Date().toISOString(),type:"proof",img},...(g.feed||[]).slice(0,49)]}:g));
    });
    if(!t.grp&&isToday)logFocusCompletion(1);
  };

  /* ─── Focus daily tasks: animate completion, then move to "done" ─── */
  const completeFocusTask=(t)=>{
    if(dc[t.id]||completingFocus[t.id])return;
    setCompletingFocus(p=>({...p,[t.id]:true}));        // keeps the row rendered while it animates out
    setChecks(p=>({...p,[vk]:{...(p[vk]||{}),[t.id]:true}})); // logically done now → shows in "done" once anim ends
    if(isToday)logFocusCompletion(1);
    setTimeout(()=>setCompletingFocus(p=>{const n={...p};delete n[t.id];return n;}),560);
  };
  const restoreFocusTask=(t)=>{
    setChecks(p=>{const day={...(p[vk]||{})};delete day[t.id];return{...p,[vk]:day};});
    if(isToday)logFocusCompletion(-1);
  };

  /* ─── Streaks ─── */
  const allDayTasks=useMemo(()=>{const set={};Object.keys(focusByDate).forEach(d=>{(focusByDate[d]||[]).forEach(t=>{set[t.id]=t;});});return set;},[focusByDate]);

  // Habits = recurring routine todos + graduated habit-tracker items. Inlined (rather than referencing the
  // `habits` memo declared further below) so these formulas don't depend on declaration order.
  const streak=useMemo(()=>{const hit=(d)=>{const k=dk(d);const roster=dayHabitRoster(k);const tot=roster.length;if(tot===0)return false;return roster.filter(t=>(checks[k]||{})[t.id]).length>=tot*0.5;};let s=0;const d=new Date();d.setDate(d.getDate()-1);while(hit(d)){s++;d.setDate(d.getDate()-1);}if(hit(new Date()))s++;return s;},[checks,todos,aspirations]);
  const longestHabitStreak=useMemo(()=>{const keys=Object.keys(checks).sort();let mx=0,cu=0;for(const k of keys){const hb=dayHabitRoster(k);const tot=hb.length;if(tot===0){cu=0;continue;}if(hb.filter(t=>(checks[k]||{})[t.id]).length>=tot*0.5){cu++;mx=Math.max(mx,cu);}else cu=0;}return mx;},[checks,todos,aspirations]);

  /* ─── Today Completion — HABITS ONLY (per spec). Daily Tasks, Weekly/Monthly goal steps are Focus,
     and are deliberately excluded so the Today screen measures consistency, not productivity. ─── */
  const todayCompletion=useMemo(()=>{
    const all=dayHabitRoster(vk);
    if(all.length===0)return{done:0,total:0,pct:0};
    const done=all.filter(t=>dc[t.id]).length;
    return{done,total:all.length,pct:Math.round(done/all.length*100)};
  },[todos,aspirations,dc,vk]);

  /* ─── ASPIRATION PROGRESS — compute this month's hits and on-pace status per aspiration ─── */
  // Each aspiration of type "recurring" auto-surfaces as a focus task. We treat the aspiration
  // as "hit" on a given date if the user has checked it off in aspirationChecks for that date.
  // Rather than a separate store, we reuse the main `checks` blob keyed by the aspiration's id.
  const aspirationProgress=useMemo(()=>{
    const y=now.getFullYear(),mo=now.getMonth();
    const daysInMonth=new Date(y,mo+1,0).getDate();
    const dayOfMonth=now.getDate();
    return aspirations.map(a=>{
      // Count days hit this month (for all types — used for habit tracking + analytics)
      let daysHit=0;
      for(let i=1;i<=dayOfMonth;i++){
        const k=`${y}-${String(mo+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`;
        if((checks[k]||{})[a.id])daysHit++;
      }
      const target=a.targetDays||20;
      const expectedByNow=Math.round((target/daysInMonth)*dayOfMonth);
      const onPace=daysHit>=expectedByNow;
      const hitToday=!!(checks[dk(now)]||{})[a.id];
      const pct=target>0?Math.round((daysHit/target)*100):0;
      return{...a,daysHit,target,expectedByNow,onPace,hitToday,pct,daysInMonth,dayOfMonth};
    });
  },[aspirations,checks,now]);
  // Recurring aspirations that haven't been hit today — these surface on Today as focus tasks
  const todaysAspirations=useMemo(()=>aspirationProgress.filter(a=>a.goalType==="habit"&&!a.graduated),[aspirationProgress]);

  // Format a decimal-hours value as a short label: 1→"1h", 0.5→"30m", 1.5→"1h 30m".
  const fmtHrsLabel=(h)=>{const m=Math.round((+h||0)*60);const hh=Math.floor(m/60),mm=m%60;if(hh&&mm)return `${hh}h ${mm}m`;if(hh)return `${hh}h`;return `${mm}m`;};
  // A daily measurable goal's compact target label (e.g. "1h/day", "20 pages/day").
  const fmtDailyTarget=(a)=>a.measureUnit==="count"?`${a.dailyCommit} ${a.unitLabel||"×"}/day`:`${fmtHrsLabel(a.dailyCommit)}/day`;
  const defaultReflectQ=(name)=>`Did you stay true to "${name}" today?`;

  /* Submit a new long-term goal from the creation flow. Goals are the ONLY place habits are created:
     every goal automatically spawns the habit that appears in the Today tab.
       • Behavioral   → a daily reflection habit (todo flagged `behavioral`, linked by goalId).
       • Measurable+Daily  → a daily habit with a target (todo flagged `measurableDaily`).
       • Measurable+Weekly → a weekly habit (measurable aspiration w/ weeklyCommit, shown in Today › Weekly).
     The behavioral + daily goals use goalTypes the focus/plan machinery doesn't recognise, so they stay
     inert to it and surface purely through their generated habit. */
  const submitGoal=()=>{
    if(!gcName.trim())return;
    const name=gcName.trim();
    const base={id:uid(),text:name,created:dk(now),createdOn:dk(now),status:"active",graduated:false,monthsAtTarget:0};
    // Established-habit shortcut (unchanged — skips the funnel, lands straight in Habits).
    if(gcOverride){
      setAspirations(p=>[...p,{...base,goalType:"established",targetDays:parseInt(gcTarget)||20,dailyAction:gcAction.trim()||name,graduated:true,graduatedAt:dk(now)}]);
      resetGc();return;
    }
    const slot=gcSlot==="night"?"night":"morning";
    if(gcType==="behavioral"){
      const habitId=uid();const q=gcReflectQ.trim()||defaultReflectQ(name);
      setTodos(p=>[...p,{id:habitId,text:name,grp:slot,diff:"easy",createdOn:dk(now),behavioral:true,goalId:base.id,reflectQ:q}]);
      setAspirations(p=>[...p,{...base,goalType:"behavioral",slot,reflectQ:q,habitId}]);
      resetGc();return;
    }
    if(gcType==="measurable"){
      const isQty=gcMeasure==="quantity";
      const measureUnit=isQty?"count":"hours";
      const unitLabel=isQty?(gcUnitLabel.trim()||"times"):"";
      if(gcFreq==="weekly"){
        const wc=Math.round((parseFloat(gcWeeklyCommit)||0)*10)/10;
        const totalH=(!isQty&&parseFloat(gcHours)>0)?Math.round(parseFloat(gcHours)*10)/10:0;
        setAspirations(p=>[...p,{...base,goalType:"measurable",freq:"weekly",measureUnit,unitLabel,weeklyCommit:wc,weeklyHours:wc,
          ...(totalH>0?{totalHours:totalH}:{}),...(gcDeadline?{deadline:dk(new Date(gcDeadline))}:{}),hoursLogged:0}]);
        resetGc();return;
      }
      // Daily measurable → a daily habit carrying a per-day target.
      const daily=isQty?(parseFloat(gcDailyCommit)||0):(Math.round((parseFloat(gcDailyCommit)||0)*100)/100);
      const habitId=uid();
      setTodos(p=>[...p,{id:habitId,text:name,grp:slot,diff:"easy",createdOn:dk(now),measurableDaily:true,goalId:base.id,dailyCommit:daily,measureUnit,unitLabel}]);
      setAspirations(p=>[...p,{...base,goalType:"measurableDaily",freq:"daily",measureUnit,unitLabel,dailyCommit:daily,slot,habitId}]);
      resetGc();return;
    }
  };

  // Auto-derived weekly targets from monthly goals
  const weeklyTargets=useMemo(()=>{
    return aspirations.filter(a=>a.status==="active"&&!a.graduated&&!(a.goalType==="measurable"&&+a.weeklyCommit>0)).map(a=>{
      if(a.goalType==="measurable"){
        const remaining=Math.max(0,(a.totalHours||0)-goalDone(a));
        if(remaining<=0)return null; // goal met — disappears from the weekly funnel
        const deadlineDate=new Date(a.deadline||dk(now));
        const weeksLeft=Math.max(1,Math.ceil((deadlineDate-now)/(7*24*60*60*1000)));
        return{goalId:a.id,text:a.text,type:"hours",target:Math.round(remaining/weeksLeft*10)/10,unit:"hrs",parentGoal:a};
      }
      if(a.goalType==="outcome"){
        const pending=(a.steps||[]).filter(s=>!s.done);
        if(pending.length===0)return null; // all steps done — disappears from the weekly funnel
        return{goalId:a.id,text:a.text,type:"steps",target:Math.min(pending.length,3),steps:pending.slice(0,3),parentGoal:a};
      }
      if(a.goalType==="habit"){
        return{goalId:a.id,text:a.text,type:"frequency",target:a.weeklyPace||5,unit:"days",parentGoal:a,dailyAction:a.dailyAction};
      }
      return null;
    }).filter(Boolean);
  },[aspirations,now]);

  // Auto-derived daily focus tasks from goals (surfaces on Today)
  const goalDerivedFocus=useMemo(()=>{
    return aspirations.filter(a=>a.status==="active"&&!(a.goalType==="measurable"&&+a.weeklyCommit>0)).map(a=>{
      if(a.graduated&&a.goalType!=="established")return null; // graduated habits don't need focus
      const hitToday=!!(checks[dk(now)]||{})[a.id];
      if(a.goalType==="measurable")return{id:a.id,text:`${a.text} — study session`,goalId:a.id,goalType:a.goalType,hitToday,parentText:a.text};
      if(a.goalType==="outcome"){const next=(a.steps||[]).find(s=>!s.done);if(next)return{id:a.id,stepId:next.id,text:next.text,goalId:a.id,goalType:a.goalType,hitToday,parentText:a.text};
        // All steps done: keep it visible (struck) on its completion day; gone on later days.
        return a.completedOn===dk(now)?{id:a.id,text:a.text,goalId:a.id,goalType:a.goalType,hitToday:true,done:true,parentText:a.text}:null;}
      if(a.goalType==="habit"||a.goalType==="established")return{id:a.id,text:a.dailyAction||a.text,goalId:a.id,goalType:a.goalType,hitToday,graduated:a.graduated,implementationIntention:a.implementationIntention,parentText:a.text};
      return null;
    }).filter(Boolean);
  },[aspirations,checks,now]);

  // Habits — graduated items
  const habits=useMemo(()=>aspirations.filter(a=>a.graduated),[aspirations]);

  /* ─── FOCUS vs HABITS — these are deliberately separate systems (per spec) and never share a completion score. ───
     Monthly Goals (Focus) = active goalDerivedFocus items, excluding "established" overrides (those are
     immediately-graduated habits and already live in the Habits tab — counting them here too would double-count
     the same action as both a habit and a focus item). */
  const monthlyGoalFocus=useMemo(()=>goalDerivedFocus.filter(f=>f.goalType!=="established"),[goalDerivedFocus]);

  // Bumps (or un-bumps) today's focus-productivity counter. Kept entirely separate from `checks` (habit data)
  // so Habit Analytics and Focus Analytics can never be derived from the same source.
  const logFocusCompletion=(delta)=>setFocusCompletionLog(p=>({...p,[dk(now)]:Math.max(0,(p[dk(now)]||0)+delta)}));

  // Completing a Monthly Goal's active step: for outcome-type goals this actually marks the STEP done
  // (which auto-advances `goalDerivedFocus` to the next step on next render — fixing the old bug where
  // checking it off here never advanced anything). For habit/measurable/established types, the daily
  // action is tracked the same way habits are (via `checks`), since there's no discrete "step" to advance.
  const completeMonthlyFocus=(item)=>{
    if(item.done)return; // already-complete outcome marker — shown struck, not interactive
    const wasHit=item.goalType==="outcome"?false:item.hitToday;
    if(item.goalType==="outcome"&&item.stepId){
      setAspirations(p=>p.map(a=>a.id===item.goalId?{...a,steps:(a.steps||[]).map(s=>s.id===item.stepId?{...s,done:!s.done}:s)}:a));
    }else{
      const on=!!(checks[dk(now)]||{})[item.id];
      if(!on)flashChecked(item.id);
      setChecks(p=>({...p,[dk(now)]:{...(p[dk(now)]||{}),[item.id]:!on}}));
    }
    logFocusCompletion(wasHit?-1:1);
  };

  /* ─── Weekly Goals — same outcome-style step model as Monthly, plus the legacy counter style kept for back-compat ─── */
  const weeklyActiveStep=g=>(g.steps||[]).find(s=>!s.done)||null;
  const weeklyFocusItems=useMemo(()=>{
    return wGoals.map(g=>{
      if(g.steps&&g.steps.length>0){
        const next=weeklyActiveStep(g);
        return next?{id:g.id,stepId:next.id,text:next.text,goalId:g.id,parentText:g.text,kind:"step"}:null;
      }
      return{id:g.id,text:g.text,goalId:g.id,parentText:g.text,kind:"counter",current:g.current||0,target:g.target||1};
    }).filter(Boolean);
  },[wGoals]);
  const completeWeeklyFocus=(item)=>{
    if(item.kind==="step"){
      setWGoals(p=>p.map(g=>g.id===item.goalId?{...g,steps:(g.steps||[]).map(s=>s.id===item.stepId?{...s,done:!s.done}:s)}:g));
      logFocusCompletion(1);
    }else{
      setWGoals(p=>p.map(g=>g.id===item.goalId?{...g,current:(g.current||0)+1}:g));
      logFocusCompletion(1);
    }
  };
  const addWeeklyGoal=()=>{
    if(!nWkText.trim())return;
    const steps=nWkSteps.filter(s=>s.trim()).map(s=>({id:uid(),text:s.trim(),done:false}));
    const goal=steps.length>0
      ?{id:uid(),text:nWkText.trim(),steps}
      :{id:uid(),text:nWkText.trim(),target:Math.max(1,parseInt(nWkTarget)||1),current:0};
    setWGoals(p=>[...p,goal]);
    setNWkText("");setNWkTarget("");setNWkSteps(["","",""]);setShowAddWeekly(false);
  };

  /* ─── TODAY → FOCUS: full-goal cards (expandable dropdowns of steps / occurrence checkboxes). ───
     Completed goals are filtered out so they disappear once everything inside them is checked off. */
  const weeklyFocusGoals=useMemo(()=>wGoals.map(g=>{
    if(g.steps&&g.steps.length>0){const done=g.steps.filter(s=>s.done).length;return{id:g.id,text:g.text,kind:"steps",steps:g.steps,done,total:g.steps.length,complete:done>=g.steps.length};}
    const current=g.current||0,target=g.target||1;return{id:g.id,text:g.text,kind:"count",current,target,complete:current>=target};
  }).filter(g=>!g.complete),[wGoals]);
  const monthlyFocusGoals=useMemo(()=>{const tkn=dk(now);return aspirations.filter(a=>a.status==="active"&&!a.graduated&&a.goalType!=="established"&&a.goalType!=="behavioral"&&a.goalType!=="measurableDaily"&&!(a.goalType==="measurable"&&+a.weeklyCommit>0)).map(a=>{
    if(a.goalType==="outcome"){const steps=a.steps||[];const done=steps.filter(s=>s.done).length;return{id:a.id,text:a.text,kind:"steps",steps,done,total:steps.length,complete:steps.length>0&&done>=steps.length,completedOn:a.completedOn};}
    const hit=!!(checks[tkn]||{})[a.id];
    return{id:a.id,text:a.text,kind:"action",actionText:a.dailyAction||(a.goalType==="measurable"?`${a.text} — study session`:a.text),implementationIntention:a.implementationIntention,complete:hit||a.completedOn===tkn,completedOn:a.completedOn};
  // Keep a goal that was completed TODAY (shown struck through, like a finished Focus task); drop it
  // only once it was completed on an earlier day, giving a clean slate for the new day.
  }).filter(g=>!(g.completedOn&&g.completedOn!==tkn));},[aspirations,checks,now]);

  const toggleWeeklyStep=(goalId,stepId)=>{const g=wGoals.find(x=>x.id===goalId);const s=g&&(g.steps||[]).find(st=>st.id===stepId);const turningOn=s?!s.done:true;if(turningOn)flashChecked(stepId);setWGoals(p=>p.map(x=>x.id===goalId?{...x,steps:(x.steps||[]).map(st=>st.id===stepId?{...st,done:!st.done}:st)}:x));logFocusCompletion(turningOn?1:-1);if(turningOn&&g){const after=(g.steps||[]).map(st=>st.id===stepId?{...st,done:true}:st);if(after.length>0&&after.every(st=>st.done))completeGoalAnim(goalId,"weekly");}};
  const setWeeklyCount=(goalId,newCount)=>{const g=wGoals.find(x=>x.id===goalId);if(!g)return;const tgt=g.target||1;const nc=Math.max(0,Math.min(tgt,newCount));logFocusCompletion(nc-(g.current||0));setWGoals(p=>p.map(x=>x.id===goalId?{...x,current:nc}:x));if(nc>=tgt&&(g.current||0)<tgt)completeGoalAnim(goalId,"weekly");};
  const toggleMonthlyStep=(goalId,stepId)=>{const a=aspirations.find(x=>x.id===goalId);const s=a&&(a.steps||[]).find(st=>st.id===stepId);const turningOn=s?!s.done:true;if(turningOn)flashChecked(stepId);setAspirations(p=>p.map(x=>x.id===goalId?{...x,steps:(x.steps||[]).map(st=>st.id===stepId?{...st,done:!st.done}:st),lastProgress:turningOn?dk(now):x.lastProgress}:x));logFocusCompletion(turningOn?1:-1);/* completion animation + completedOn handled centrally by the completion effect */};
  const toggleMonthlyAction=(goalId)=>{const on=!!(checks[dk(now)]||{})[goalId];if(!on)flashChecked(goalId);setChecks(p=>({...p,[dk(now)]:{...(p[dk(now)]||{}),[goalId]:!on}}));logFocusCompletion(on?-1:1);if(!on)celebrateGoal();};

  // Graduation check — runs when aspirationProgress updates
  // If a habit-type goal has been at ≥80% of target for 3+ months, offer graduation
  const graduationCandidates=useMemo(()=>{
    return aspirationProgress.filter(a=>a.goalType==="habit"&&!a.graduated&&a.monthsAtTarget>=3);
  },[aspirationProgress]);

  // Demotion check — graduated habits that dropped below 50% this month
  const demotionCandidates=useMemo(()=>{
    return aspirationProgress.filter(a=>a.graduated&&a.goalType!=="established"&&a.pct<50&&a.dayOfMonth>=14);
  },[aspirationProgress]);

  const graduateGoal=(id)=>{const g=aspirations.find(a=>a.id===id);if(g)setGraduatingGoal(g);};
  const finalizeGraduation=()=>{if(!graduatingGoal)return;setAspirations(p=>p.map(a=>a.id===graduatingGoal.id?{...a,graduated:true,graduatedAt:dk(now),status:"active"}:a));setGraduatingGoal(null);};
  const demoteGoal=(id)=>{setAspirations(p=>p.map(a=>a.id===id?{...a,graduated:false,monthsAtTarget:0}:a));};
  const removeGoal=(id)=>{const g=aspirations.find(a=>a.id===id);setAspirations(p=>p.filter(a=>a.id!==id));if(g&&g.habitId)setTodos(p=>p.filter(t=>t.id!==g.habitId));}; // behavioral/daily goals also drop their linked Today habit

  /* ─── LEGACY IMPLEMENTATION INTENTION PROMPT — auto-popup disabled (no more nudges) ─── */
  // The overlay no longer surfaces on its own. Implementation intentions can still be set
  // when editing a goal directly; this just stops the periodic prompt from interrupting.
  // (Effect intentionally left as a no-op.)

  const saveIntentionPrompt=()=>{
    if(!intentionPromptFor)return;
    const goalId=intentionPromptFor.id;
    if(intentionPromptText.trim()){
      setAspirations(p=>p.map(a=>a.id===goalId?{...a,implementationIntention:intentionPromptText.trim()}:a));
    }
    setIntentionPromptDismissed(p=>({...p,[goalId]:true}));
    setIntentionPromptFor(null);
    setIntentionPromptText("");
  };
  const skipIntentionPrompt=()=>{
    if(!intentionPromptFor)return;
    setIntentionPromptDismissed(p=>({...p,[intentionPromptFor.id]:true}));
    setIntentionPromptFor(null);
    setIntentionPromptText("");
  };

  // Monthly avg completion rate (equal weight)
  const monthCompletionAvg=useMemo(()=>{
    const y=vDate.getFullYear(),mo=vDate.getMonth();
    const mx=(y===now.getFullYear()&&mo===now.getMonth())?now.getDate():new Date(y,mo+1,0).getDate();
    if(!mx)return 0;
    let sum=0,days=0;
    for(let i=1;i<=mx;i++){
      const k=`${y}-${String(mo+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`;
      const ch=checks[k]||{};
      const dayFocus=focusByDate[k]||[];
      const all=[...activeTodos(k),...dayFocus];
      if(all.length===0)continue;
      const done=all.filter(t=>ch[t.id]).length;
      sum+=(done/all.length)*100;days++;
    }
    return days>0?Math.round(sum/days):0;
  },[checks,todos,focusByDate,vDate]);

  // Avg focus task completion per day

  // Per-habit rates for Strong/Weak
  const hRates=useMemo(()=>{
    const y=vDate.getFullYear(),mo=vDate.getMonth();
    const mx=(y===now.getFullYear()&&mo===now.getMonth())?now.getDate():new Date(y,mo+1,0).getDate();
    if(!mx)return{};
    const r={};
    todos.forEach(h=>{
      let d=0;
      for(let i=1;i<=mx;i++){
        const k=`${y}-${String(mo+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`;
        if((checks[k]||{})[h.id])d++;
      }
      r[h.id]={name:h.text,rate:Math.round(d/mx*100)};
    });
    return r;
  },[checks,vDate,todos]);
  const sortedH=useMemo(()=>Object.values(hRates).sort((a,b)=>b.rate-a.rate),[hRates]);
  const weakHabits=useMemo(()=>sortedH.filter(h=>h.rate<40).slice(-5).reverse(),[sortedH]);

  /* ═══ HABIT ANALYTICS — consistency only. Never mixed with Focus metrics below. ═══ */
  const habitPctForDate=(k)=>dayHabitPct(k);
  const habitToday=todayCompletion.pct;
  const habitWeekly=useMemo(()=>{let sum=0;for(let i=0;i<7;i++){const d=new Date(now);d.setDate(d.getDate()-i);sum+=habitPctForDate(dk(d));}return Math.round(sum/7);},[checks,todos,aspirations,now]);
  const habitMonthly=useMemo(()=>{const dom=now.getDate();let sum=0;for(let i=1;i<=dom;i++){sum+=habitPctForDate(dk(new Date(now.getFullYear(),now.getMonth(),i)));}return Math.round(sum/dom);},[checks,todos,aspirations,now]);
  const habitPrevWeekly=useMemo(()=>{let sum=0;for(let i=7;i<14;i++){const d=new Date(now);d.setDate(d.getDate()-i);sum+=habitPctForDate(dk(d));}return Math.round(sum/7);},[checks,todos,aspirations,now]);
  const habitTrendDelta=habitWeekly-habitPrevWeekly;
  const habitTrendArrow=habitTrendDelta>2?"↑":habitTrendDelta<-2?"↓":"→";
  const habitTrendColor=habitTrendDelta>2?C.green:habitTrendDelta<-2?C.red:C.textDim;
  const habitConsistency14d=useMemo(()=>{const out=[];for(let i=13;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);out.push({date:`${d.getMonth()+1}/${d.getDate()}`,pct:habitPctForDate(dk(d))});}return out;},[checks,todos,aspirations,now]);

  /* ═══ FOCUS ANALYTICS — productivity only (items completed per day), never a completion %. ═══ */
  const focusToday=focusCompletionLog[dk(now)]||0;
  const focusWeeklyAvg=useMemo(()=>{let sum=0;for(let i=0;i<7;i++){const d=new Date(now);d.setDate(d.getDate()-i);sum+=focusCompletionLog[dk(d)]||0;}return Math.round((sum/7)*10)/10;},[focusCompletionLog,now]);
  const focusMonthlyAvg=useMemo(()=>{const dom=now.getDate();let sum=0;for(let i=1;i<=dom;i++){sum+=focusCompletionLog[dk(new Date(now.getFullYear(),now.getMonth(),i))]||0;}return Math.round((sum/dom)*10)/10;},[focusCompletionLog,now]);
  const focusTotalThisMonth=useMemo(()=>{const ym=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;return Object.entries(focusCompletionLog).filter(([k])=>k.startsWith(ym)).reduce((a,[,v])=>a+v,0);},[focusCompletionLog,now]);
  const focusBestDay=useMemo(()=>Object.values(focusCompletionLog).reduce((a,v)=>Math.max(a,v),0),[focusCompletionLog]);
  const focusBestWeek=useMemo(()=>{const keys=Object.keys(focusCompletionLog).sort();let best=0;for(let i=0;i<keys.length;i++){const start=new Date(keys[i]);let sum=0;for(let d=0;d<7;d++){const k=dk(new Date(start.getFullYear(),start.getMonth(),start.getDate()+d));sum+=focusCompletionLog[k]||0;}best=Math.max(best,sum);}return best;},[focusCompletionLog]);
  const focusBestMonth=useMemo(()=>{const byMonth={};Object.entries(focusCompletionLog).forEach(([k,v])=>{const ym=k.slice(0,7);byMonth[ym]=(byMonth[ym]||0)+v;});return Object.values(byMonth).reduce((a,v)=>Math.max(a,v),0);},[focusCompletionLog]);
  const focusTrend14d=useMemo(()=>{const out=[];for(let i=13;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);out.push({date:`${d.getMonth()+1}/${d.getDate()}`,items:focusCompletionLog[dk(d)]||0});}return out;},[focusCompletionLog,now]);
  // ─── Analytics shared series (same calc the PDF reuses). Local calendar days; null = no data (gap). ───
  const RANGE_DAYS={"1W":7,"1M":30,"3M":90,"6M":180,"1Y":365};
  const consistencySeries=useMemo(()=>{const days=RANGE_DAYS[anRange]||30;const out=[];for(let i=days-1;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);const k=dk(d);const roster=dayHabitRoster(k);out.push({key:k,date:fd(d),pct:roster.length===0?null:habitPctForDate(k)});}return out;},[anRange,checks,todos,aspirations,now]);
  const focusCountSeries=useMemo(()=>{const keys=Object.keys(focusCompletionLog).sort();const firstDay=keys.length?pd(keys[0]):now;const dayCount=k=>focusCompletionLog[k]||0;const known=d=>pd(dk(d))>=pd(dk(firstDay));const r=anGoalRange;const out=[];
    if(r==="today"){out.push({label:"Today",count:dayCount(dk(now))});return out;}
    if(r==="week"||r==="month"||r==="3M"){const n=r==="week"?7:r==="month"?30:90;for(let i=n-1;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);out.push({label:fd(d),count:known(d)?dayCount(dk(d)):null});}return out;}
    if(r==="year"){for(let w=51;w>=0;w--){const end=new Date(now);end.setDate(end.getDate()-w*7);let sum=0,any=false;for(let dd=0;dd<7;dd++){const d=new Date(end);d.setDate(d.getDate()-dd);if(known(d)){any=true;sum+=dayCount(dk(d));}}out.push({label:fd(end),count:any?sum:null});}return out;}
    const start=new Date(firstDay.getFullYear(),firstDay.getMonth(),1),cur=new Date(now.getFullYear(),now.getMonth(),1);for(let d=new Date(start);d<=cur;d.setMonth(d.getMonth()+1)){const ym=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;const sum=Object.entries(focusCompletionLog).filter(([k])=>k.startsWith(ym)).reduce((a,[,v])=>a+v,0);out.push({label:d.toLocaleDateString("en-US",{month:"short",year:"2-digit"}),count:sum});}return out;
  },[anGoalRange,focusCompletionLog,now]);
  const goalsTimeline=useMemo(()=>aspirations.map(a=>({id:a.id,text:a.text,type:a.goalType,start:a.created||a.createdOn||null,end:a.completedOn||(a.graduated?a.graduatedAt:null)||null,status:a.graduated?"graduated":a.completedOn?"completed":a.status==="archived"?"archived":a.status==="paused"?"paused":"active"})).sort((x,y)=>(pd(y.start||dk(now))-pd(x.start||dk(now)))),[aspirations,now]);

  /* ═══ CAREER — derived aggregation for the Master Sheet + goal progress (enter data once, everything updates) ═══ */
  // ── Column-aware normalization: find a track's status/date/name columns by TYPE, so labels can be
  //    renamed freely without breaking metrics, and project each record's cells into those roles. ──
  const trackCols=t=>{const cols=t.columns||[];const status=cols.find(c=>c.type==="status");const dates=cols.filter(c=>c.type==="date");const next=cols.find(c=>c.role==="next")||dates.find(c=>c.role!=="last")||dates[0];const last=cols.find(c=>c.role==="last")||dates.find(c=>c!==next)||null;
    const texts=cols.filter(c=>c.type==="text");const byLabel=re=>texts.find(c=>re.test(c.label||""));
    const name=byLabel(/\bname\b|contact|person|lead/i)||texts[0];
    const role=byLabel(/\brole\b|title|position/i)||null;
    const notes=cols.find(c=>c.type==="text"&&/note/i.test(c.label||""))||null;
    // Company: a labelled column, else the first text column that isn't the name/role/notes (keeps generic tracks working).
    let company=byLabel(/company|firm|employer|\borg\b|organi[sz]ation|fund|bank|team|industry|sector/i)||null;
    if(!company)company=texts.find(c=>c!==name&&c!==role&&c!==notes)||null;
    return{status,next,last,name,role,company,notes};};
  const normRecs=t=>{const m=trackCols(t);return(t.records||[]).map(r=>({id:r.id,status:m.status?(r.cells[m.status.id]||""):"",last:m.last?(r.cells[m.last.id]||""):"",next:m.next?(r.cells[m.next.id]||""):"",name:m.name?(r.cells[m.name.id]||""):"",company:m.company?(r.cells[m.company.id]||""):"",role:m.role?(r.cells[m.role.id]||""):"",trackId:t.id,trackName:t.name,trackIcon:t.icon,_rec:r}));};
  // Count a metric across normalized records (used by the Master Sheet and auto-advancing goal milestones).
  const careerMetricCount=(records,metric)=>{
    if(metric==="opportunities")return records.length;
    if(metric==="offer")return records.filter(r=>careerStage(r.status)==="offer").length;
    if(metric==="interview")return records.filter(r=>["interview","offer"].includes(careerStage(r.status))).length;
    if(metric==="applied")return records.filter(r=>["applied","interview","offer"].includes(careerStage(r.status))).length;
    if(metric==="networking")return records.filter(r=>["networking","applied","interview","offer"].includes(careerStage(r.status))).length;
    if(metric==="contacted")return records.filter(r=>careerStage(r.status)!=="new").length;
    return 0;
  };
  const careerStats=useMemo(()=>{
    const todayMid=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
    const activeTracks=career.tracks.filter(t=>!t.archived);
    const all=activeTracks.flatMap(normRecs);
    const stageOf=r=>careerStage(r.status);
    const daysSince=d=>d?Math.floor((todayMid-pd(d).getTime())/86400000):null;
    const opportunities=all.length;
    const contacted=all.filter(r=>stageOf(r)!=="new").length;
    const networking=all.filter(r=>stageOf(r)==="networking").length;
    const applied=careerMetricCount(all,"applied");
    const interviews=careerMetricCount(all,"interview");
    const offers=all.filter(r=>stageOf(r)==="offer").length;
    const active=all.filter(r=>CAREER_ACTIVE_STAGES.includes(stageOf(r)));
    const pending=all.filter(r=>["contacted","applied"].includes(stageOf(r)));
    const followUpsDue=all.filter(r=>r.next&&pd(r.next).getTime()<=todayMid&&!["closed","offer"].includes(stageOf(r)));
    const stale=all.filter(r=>CAREER_ACTIVE_STAGES.includes(stageOf(r))&&r.last&&daysSince(r.last)>=7&&!(r.next&&pd(r.next).getTime()>todayMid));
    const traction=activeTracks.map(t=>{const nr=normRecs(t);return{id:t.id,name:t.name,icon:t.icon,active:nr.filter(r=>CAREER_ACTIVE_STAGES.includes(careerStage(r.status))||careerStage(r.status)==="offer").length,total:t.records.length};}).sort((a,b)=>b.active-a.active);
    const actions=[];
    followUpsDue.forEach(r=>{const dd=daysSince(r.next);actions.push({id:"fu"+r.id,kind:"followup",urgency:0,days:dd,label:`Follow up with ${r.name||"opportunity"}`,sub:`${r.trackName} · ${dd>0?`${dd}d overdue`:"due today"}`,color:C.red,trackId:r.trackId});});
    all.filter(r=>r.next&&pd(r.next).getTime()>todayMid&&stageOf(r)==="interview").forEach(r=>{const dd=-daysSince(r.next);if(dd<=5)actions.push({id:"iv"+r.id,kind:"interview",urgency:1,days:dd,label:`Interview with ${r.name||"opportunity"}`,sub:`${r.trackName} · in ${dd}d`,color:"#AF52DE",trackId:r.trackId});});
    stale.forEach(r=>{const dd=daysSince(r.last);actions.push({id:"st"+r.id,kind:"stale",urgency:2,days:dd,label:`Reconnect with ${r.name||"opportunity"}`,sub:`${r.trackName} · quiet ${dd}d`,color:C.orange,trackId:r.trackId});});
    pending.filter(r=>!followUpsDue.includes(r)&&!stale.includes(r)).forEach(r=>{actions.push({id:"pd"+r.id,kind:"pending",urgency:3,days:daysSince(r.last)||0,label:`Awaiting reply — ${r.name||"opportunity"}`,sub:`${r.trackName} · ${r.status||"—"}`,color:C.blue,trackId:r.trackId});});
    actions.sort((a,b)=>a.urgency-b.urgency||(b.days||0)-(a.days||0));
    return{opportunities,contacted,networking,applied,interviews,offers,active:active.length,pending:pending.length,followUpsDue,stale,traction,actions,all,activeTracks};
  },[career,now]);
  // Career goal progress: milestones with a metric auto-advance from their linked track's activity.
  const careerGoalProgress=g=>{
    const track=g.trackId?career.tracks.find(t=>t.id===g.trackId):null;
    const recs=track?normRecs(track):careerStats.all;
    const ms=(g.milestones||[]).map(m=>{
      if(m.metric&&m.target>0){const c=careerMetricCount(recs,m.metric);return{...m,auto:true,count:c,pct:Math.max(0,Math.min(100,Math.round(c/m.target*100))),done:c>=m.target};}
      return{...m,auto:false,pct:m.done?100:0};
    });
    const pct=ms.length?Math.round(ms.reduce((a,m)=>a+m.pct,0)/ms.length):0;
    return{milestones:ms,pct,track};
  };
  // ── Career mutations ──
  const careerSave=fn=>setCareer(prev=>{const next=fn(JSON.parse(JSON.stringify(prev)));return next;});
  const careerAddTrack=tpl=>{const id=uid();careerSave(c=>{c.tracks.push({id,name:tpl.name,icon:tpl.icon,statuses:[...tpl.statuses],columns:careerTemplateColumns(tpl),records:[],archived:false,createdAt:dk(now)});return c;});setCareerTrackId(id);return id;};
  const careerUpdTrack=(id,patch)=>careerSave(c=>{const t=c.tracks.find(x=>x.id===id);if(t)Object.assign(t,patch);return c;});
  // Targeted immutable updates (no full deep-clone) so typing directly into grid cells stays snappy.
  const careerAddRecord=trackId=>{const id=uid();setCareer(c=>({...c,tracks:c.tracks.map(t=>t.id!==trackId?t:{...t,records:[...t.records,{id,cells:{},createdAt:dk(now)}]})}));return id;};
  const careerUpdCell=(trackId,recId,colId,val)=>setCareer(c=>({...c,tracks:c.tracks.map(t=>t.id!==trackId?t:{...t,records:t.records.map(r=>r.id!==recId?r:{...r,cells:{...r.cells,[colId]:val}})})}));
  const careerDelRecord=(trackId,recId)=>setCareer(c=>({...c,tracks:c.tracks.map(t=>t.id!==trackId?t:{...t,records:t.records.filter(r=>r.id!==recId)})}));
  // Permanently remove a whole track (distinct from Archive, which only hides it).
  const careerDelTrack=id=>{setCareer(c=>({...c,tracks:c.tracks.filter(t=>t.id!==id)}));setCareerTrackId(p=>p===id?null:p);setMasterTrackId(p=>p===id?null:p);};
  const toast=msg=>{setCareerToast(msg);setTimeout(()=>setCareerToast(x=>x===msg?"":x),1900);};
  // ── Export one track ──────────────────────────────────────────────────────────
  const careerExportCSV=t=>{const cols=t.columns||[];const esc=v=>{v=v==null?"":String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
    const head=cols.map(c=>esc(c.label||"")).join(",");
    const rows=(t.records||[]).map(r=>cols.map(c=>esc((r.cells||{})[c.id]||"")).join(","));
    const csv=[head,...rows].join("\r\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});const url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download=`${(t.name||"track").replace(/[^\w.-]+/g,"_")}_${dk(now)}.csv`;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1500);
    toast("CSV downloaded");};
  // A clean, labelled block per contact — built for pasting straight into Claude to draft outreach.
  const careerExportText=t=>{const cols=t.columns||[];const recs=t.records||[];
    const lines=[`TRACK: ${t.name}`];if(career.objective)lines.push(`OBJECTIVE: ${career.objective}`);lines.push(`CONTACTS: ${recs.length}`,"");
    recs.forEach((r,i)=>{const nameCol=trackCols(t).name;const nm=(nameCol&&(r.cells||{})[nameCol.id])||"(no name)";lines.push(`${i+1}. ${nm}`);
      cols.forEach(c=>{if(nameCol&&c.id===nameCol.id)return;const v=(r.cells||{})[c.id];if(v!=null&&String(v).trim())lines.push(`   ${c.label}: ${v}`);});lines.push("");});
    return lines.join("\n");};
  const careerCopyForClaude=async t=>{const txt=careerExportText(t);let ok=false;try{await navigator.clipboard.writeText(txt);ok=true;}catch(e){try{const ta=document.createElement("textarea");ta.value=txt;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();ok=document.execCommand("copy");document.body.removeChild(ta);}catch(_){ok=false;}}
    toast(ok?"Copied — paste into Claude":"Copy failed");};
  // ── Pipeline drag-and-drop: move a card to a new stage → write a matching status ──
  const statusForStage=(track,stage)=>{const s=(track.statuses||[]).find(x=>careerStage(x)===stage);if(s)return s;return({new:"Not Contacted",contacted:"Contacted",networking:"Networking",applied:"Applied",interview:"Interviewing",offer:"Offer"}[stage])||"";};
  const careerSetStage=(track,recId,stage)=>{const sc=trackCols(track).status;if(!sc)return;careerUpdCell(track.id,recId,sc.id,statusForStage(track,stage));};
  const startCardDrag=(e,r,col,mt)=>{
    if(e.button!==undefined&&e.button!==0)return;
    const sx=e.clientX,sy=e.clientY,el=e.currentTarget,rect=el.getBoundingClientRect();
    dragInfo.current={recId:r.id,trackId:mt.id,fromStage:col.k,sx,sy,active:false,offX:sx-rect.left,offY:sy-rect.top,w:rect.width,card:{name:r.name,company:r.company,role:r.role,clr:CAREER_STAGE_COLOR[col.k]}};
    const timer=setTimeout(()=>{const di=dragInfo.current;if(!di)return;di.active=true;
      const rects={};CAREER_STAGE_COLS.forEach(c=>{const ce=stageColRefs.current[c.k];if(ce)rects[c.k]=ce.getBoundingClientRect();});di.rects=rects;
      setDragRec({...di.card,w:di.w});setDragPos({x:di.sx,y:di.sy});setBoardLock(true);
      try{document.body.style.overflow="hidden";}catch(_){}try{navigator.vibrate&&navigator.vibrate(12);}catch(_){}
    },230);
    const move=ev=>{const di=dragInfo.current;if(!di)return;
      if(!di.active){if(Math.hypot(ev.clientX-di.sx,ev.clientY-di.sy)>12){clearTimeout(timer);cleanup();}return;}
      ev.preventDefault();setDragPos({x:ev.clientX,y:ev.clientY});
      let hov=null;for(const k in di.rects){const rc=di.rects[k];if(ev.clientX>=rc.left&&ev.clientX<=rc.right&&ev.clientY>=rc.top-60){hov=k;break;}}
      hoverRef.current=hov;setDragHover(hov);
      const sc=boardRef.current;if(sc){const br=sc.getBoundingClientRect();if(ev.clientX>br.right-42)sc.scrollLeft+=16;else if(ev.clientX<br.left+42)sc.scrollLeft-=16;}};
    const cleanup=()=>{clearTimeout(timer);window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);
      const di=dragInfo.current;dragInfo.current=null;try{document.body.style.overflow="";}catch(_){}
      if(di&&di.active){const tgt=hoverRef.current;if(tgt&&tgt!==di.fromStage){const tk=career.tracks.find(x=>x.id===di.trackId);if(tk){careerSetStage(tk,di.recId,tgt);toast("Moved to "+(CAREER_STAGE_COLS.find(c=>c.k===tgt)||{}).l);}}}
      hoverRef.current=null;setDragHover(null);setDragRec(null);setBoardLock(false);};
    const up=()=>{const di=dragInfo.current;
      if(di&&!di.active){clearTimeout(timer);window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);dragInfo.current=null;setCareerModal({kind:"record",trackId:di.trackId,recId:di.recId});return;}
      cleanup();};
    window.addEventListener("pointermove",move,{passive:false});window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up);
  };
  // ── Column (field) mutations — rename / add / remove / reorder / retype, fully fluid per track ──
  const careerAddColumn=(trackId,col)=>setCareer(c=>({...c,tracks:c.tracks.map(t=>t.id!==trackId?t:{...t,columns:[...(t.columns||[]),{id:careerColId(),label:(col&&col.label)||"New column",type:(col&&col.type)||"text"}]})}));
  const careerUpdColumn=(trackId,colId,patch)=>setCareer(c=>({...c,tracks:c.tracks.map(t=>t.id!==trackId?t:{...t,columns:t.columns.map(col=>col.id!==colId?col:{...col,...patch})})}));
  const careerDelColumn=(trackId,colId)=>setCareer(c=>({...c,tracks:c.tracks.map(t=>t.id!==trackId?t:{...t,columns:t.columns.filter(col=>col.id!==colId),records:t.records.map(r=>{const cells={...r.cells};delete cells[colId];return{...r,cells};})})}));
  const careerMoveColumn=(trackId,colId,dir)=>setCareer(c=>({...c,tracks:c.tracks.map(t=>{if(t.id!==trackId)return t;const i=(t.columns||[]).findIndex(x=>x.id===colId);const j=i+dir;if(i<0||j<0||j>=t.columns.length)return t;const cols=[...t.columns];[cols[i],cols[j]]=[cols[j],cols[i]];return{...t,columns:cols};})}));
  // One-time sort (reorders the records in place, like Google Sheets "sort range"), remembered per track.
  const CAREER_STAGE_SEQ=["new","contacted","networking","applied","interview","offer","closed"];
  const careerSortRecords=(trackId,colId,dir)=>setCareer(c=>({...c,tracks:c.tracks.map(t=>{if(t.id!==trackId)return t;const col=(t.columns||[]).find(x=>x.id===colId);if(!col)return t;const sv=r=>{const v=(r.cells||{})[colId]||"";if(col.type==="status")return v?CAREER_STAGE_SEQ.indexOf(careerStage(v)):99;if(col.type==="date")return v?pd(v).getTime():Infinity;return v?String(v).toLowerCase():"￿";};const recs=[...t.records].sort((a,b)=>{const x=sv(a),y=sv(b);return x<y?-1*dir:x>y?1*dir:0;});return{...t,records:recs,sort:{col:colId,dir}};})}));
  const careerAddGoal=g=>{const id=uid();careerSave(c=>{c.goals.push({id,title:"",targetDate:"",trackId:null,milestones:[],archived:false,createdAt:dk(now),...g});return c;});return id;};
  const careerUpdGoal=(id,patch)=>careerSave(c=>{const g=c.goals.find(x=>x.id===id);if(g)Object.assign(g,patch);return c;});
  const careerDelGoal=id=>careerSave(c=>{c.goals=c.goals.filter(x=>x.id!==id);return c;});
  // Seed the career editor draft whenever a modal opens.
  useEffect(()=>{
    if(!careerModal){setCareerDraft(null);return;}
    const m=careerModal;
    if(m.kind==="track-edit"){const t=career.tracks.find(x=>x.id===m.trackId);if(t)setCareerDraft({name:t.name,icon:t.icon,statuses:[...(t.statuses||[])]});}
    else if(m.kind==="goal"){if(m.mode==="edit"&&m.goal)setCareerDraft({...m.goal,milestones:(m.goal.milestones||[]).map(x=>({...x}))});else setCareerDraft({title:"",targetDate:"",trackId:null,milestones:[]});}
    else setCareerDraft(null);
  },[careerModal]);

  // Weekly recap (in terms of completion %)
  const weekRecap=useMemo(()=>{
    let totPct=0,days=0,best=0,bestD="",perf=0;
    const daily=[];
    for(let i=6;i>=0;i--){
      const d=new Date();d.setDate(d.getDate()-i);
      const k=dk(d);
      const ch=checks[k]||{};
      const dayFocus=focusByDate[k]||[];
      const all=[...activeTodos(k),...dayFocus];
      const done=all.length>0?all.filter(t=>ch[t.id]).length:0;
      const pct=all.length>0?Math.round(done/all.length*100):0;
      daily.push({day:d.toLocaleDateString("en-US",{weekday:"short"}),pct,done,total:all.length});
      if(pct>0){totPct+=pct;days++;}
      if(pct>best){best=pct;bestD=fd(d);}
      if(pct===100)perf++;
    }
    return{avg:days>0?Math.round(totPct/days):0,days,best,bestD,perf,daily};
  },[checks,todos,focusByDate]);

  // 14-day completion timeline for Full Report
  const fullReportData=useMemo(()=>{
    const out=[];
    for(let i=29;i>=0;i--){
      const d=new Date();d.setDate(d.getDate()-i);
      const k=dk(d);
      const ch=checks[k]||{};
      const dayFocus=focusByDate[k]||[];
      const all=[...activeTodos(k),...dayFocus];
      const done=all.length>0?all.filter(t=>ch[t.id]).length:0;
      const pct=all.length>0?Math.round(done/all.length*100):0;
      const focusDone=dayFocus.length>0?Math.round(dayFocus.filter(t=>ch[t.id]).length/dayFocus.length*100):0;
      out.push({date:`${d.getMonth()+1}/${d.getDate()}`,completion:pct,focus:focusDone});
    }
    return out;
  },[checks,todos,focusByDate]);

  // Weekly feedback label
  const weekLabel=weekRecap.avg>=75?"Good":weekRecap.avg>=50?"Okay":"Weak";
  const weekLabelColor=weekRecap.avg>=75?C.green:weekRecap.avg>=50?C.gold:C.red;

  /* ─── ACTIONABLE ANALYTICS — insight, trends, win rate, behavior, recommendation ─── */
  // Previous week comparison for trends
  const prevWeekAvg=useMemo(()=>{
    let totPct=0,days=0;
    for(let i=13;i>=7;i--){
      const d=new Date();d.setDate(d.getDate()-i);
      const k=dk(d);const ch=checks[k]||{};const dayFocus=focusByDate[k]||[];
      const all=[...activeTodos(k),...dayFocus];
      if(all.length===0)continue;
      const done=all.filter(t=>ch[t.id]).length;
      totPct+=(done/all.length)*100;days++;
    }
    return days>0?Math.round(totPct/days):0;
  },[checks,todos,focusByDate]);
  const trendDelta=weekRecap.avg-prevWeekAvg;
  const trendArrow=trendDelta>2?"↑":trendDelta<-2?"↓":"→";
  const trendColor=trendDelta>2?C.green:trendDelta<-2?C.red:C.textDim;
  // Win rate: days at ≥85% completion this week
  const winRate=useMemo(()=>{
    let wins=0;weekRecap.daily.forEach(d=>{if(d.pct>=85)wins++;});return wins;
  },[weekRecap]);
  // Daily performance label for today
  const dailyLabel=todayCompletion.pct>=85?{text:"Strong Day",color:C.green}:todayCompletion.pct>=60?{text:"Solid Day",color:C.accent}:todayCompletion.pct>0?{text:"Needs Work",color:C.red}:{text:"Day Ahead",color:C.textDim};
  // Behavior pattern — compare morning vs evening completion across the month
  const behaviorPattern=useMemo(()=>{
    const mornIds=activeTodos(dk(now)).filter(t=>t.grp==="morning").map(t=>t.id);
    const nightIds=activeTodos(dk(now)).filter(t=>t.grp==="night").map(t=>t.id);
    if(mornIds.length===0&&nightIds.length===0)return null;
    let mornHit=0,mornTot=0,nightHit=0,nightTot=0,focusHit=0,focusTot=0;
    Object.entries(checks).forEach(([k,ch])=>{
      mornIds.forEach(id=>{mornTot++;if(ch[id])mornHit++;});
      nightIds.forEach(id=>{nightTot++;if(ch[id])nightHit++;});
      (focusByDate[k]||[]).forEach(t=>{focusTot++;if(ch[t.id])focusHit++;});
    });
    const mornRate=mornTot>0?(mornHit/mornTot)*100:0;
    const nightRate=nightTot>0?(nightHit/nightTot)*100:0;
    const focusRate=focusTot>0?(focusHit/focusTot)*100:0;
    const diff=Math.abs(mornRate-nightRate);
    if(diff>20){return mornRate>nightRate?"Morning strong, evenings inconsistent":"Evening strong, mornings inconsistent";}
    if(focusRate>70&&(mornRate+nightRate)/2<60)return "Strong on focus tasks, weak on routines";
    if(focusRate<40&&(mornRate+nightRate)/2>70)return "Routines locked in, focus tasks slipping";
    if(weekRecap.avg>=80)return "Consistent across the board";
    if(weekRecap.avg<40)return "Wide gap between intent and action";
    return "Steady pattern, room to push";
  },[checks,todos,focusByDate,weekRecap]);
  // Weekly Insight — one sentence summarizing what the data says
  const weeklyInsight=useMemo(()=>{
    if(Object.keys(checks).length===0)return "Track a few days to see your patterns.";
    if(trendDelta>5)return `You're up ${Math.round(trendDelta)}% from last week — momentum is real.`;
    if(trendDelta<-5)return `Down ${Math.abs(Math.round(trendDelta))}% from last week. Worth a look at what shifted.`;
    if(winRate>=5)return `${winRate} winning days this week. You've found your rhythm.`;
    if(winRate===0&&weekRecap.avg<50)return "Zero days above 85% this week. Maybe the bar is too high — consider trimming.";
    if(weakHabits.length>=3)return `${weakHabits[0].name} and ${weakHabits.length-1} other habits are slipping.`;
    return weekLabel==="Good"?"Solid week. Keep the foundation.":weekLabel==="Okay"?"Hovering near average. One change could move the needle.":"Tough week. Pick one thing tomorrow and protect it.";
  },[checks,trendDelta,winRate,weekRecap,weakHabits,weekLabel]);
  // Recommendation — single actionable next step
  const recommendation=useMemo(()=>{
    if(weakHabits.length>0)return `Tomorrow: prioritize ${weakHabits[0].name}.`;
    if(focusWeeklyAvg<2)return "Tomorrow: knock out at least 2 focus items.";
    if(winRate===0)return "Tomorrow: aim for one task before noon to build momentum.";
    if(todayCompletion.pct<50&&todayCompletion.total>0)return `${todayCompletion.total-todayCompletion.done} habits left today. Pick one, do it now.`;
    return "Keep doing what's working. Small wins compound.";
  },[weakHabits,focusWeeklyAvg,winRate,todayCompletion]);

  /* ═══ PDF EXPORT — builds a branded, print-ready report and hands it to the browser's PDF engine. ═══
     Client-side + dependency-free so it works the same on Vercel as locally. */
  const generateExport=()=>{
    // Resolve the selected timeframe into a [start,end] window.
    const today=new Date();let start,end=new Date(today),rangeLabel;
    if(exportRange==="7"){start=new Date(today);start.setDate(start.getDate()-6);rangeLabel="Last 7 Days";}
    else if(exportRange==="30"){start=new Date(today);start.setDate(start.getDate()-29);rangeLabel="Last 30 Days";}
    else if(exportRange==="month"){start=new Date(today.getFullYear(),today.getMonth(),1);rangeLabel=today.toLocaleDateString("en-US",{month:"long",year:"numeric"});}
    else{start=exportCustomStart?new Date(exportCustomStart):new Date(today.getFullYear(),today.getMonth(),1);end=exportCustomEnd?new Date(exportCustomEnd):new Date(today);rangeLabel=`${fd(start)} – ${fd(end)}`;}
    const inRange=k=>{const d=pd(k);return d>=pd(start)&&d<=pd(end);};
    const dayCount=Math.max(1,Math.round((pd(end)-pd(start))/86400000)+1);

    // Habits
    let habitSum=0,habitDays=0;
    Object.keys(checks).filter(inRange).forEach(k=>{const habitAll=dayHabitRoster(k);if(habitAll.length===0)return;const ch=checks[k]||{};habitSum+=habitAll.filter(t=>ch[t.id]).length/habitAll.length*100;habitDays++;});
    const habitAvg=habitDays>0?Math.round(habitSum/habitDays):0;
    // Focus
    const focusEntries=Object.entries(focusCompletionLog).filter(([k])=>inRange(k));
    const focusTotal=focusEntries.reduce((a,[,v])=>a+v,0);
    const focusAvg=Math.round((focusTotal/dayCount)*10)/10;
    const focusBest=focusEntries.reduce((a,[,v])=>Math.max(a,v),0);

    const esc=s=>String(s==null?"":s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
    const acc="#12B76A",ink="#171B24",dim="#626D7D",line="#E2E7EF",amber="#C77700",blue="#0A6DD6",purple="#9333C4",red="#D92D20";
    const money=n=>`${n<0?"-":""}$${Math.abs(n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
    const card=(label,val,sub,color)=>`<div style="flex:1;min-width:118px;border:1px solid ${line};border-radius:12px;padding:15px 16px;background:#fff"><div style="font-size:9px;letter-spacing:0.08em;text-transform:uppercase;color:${dim};font-weight:700;margin-bottom:7px">${esc(label)}</div><div style="font-size:26px;font-weight:800;color:${color||ink};line-height:1">${esc(val)}</div>${sub?`<div style="font-size:10px;color:${dim};margin-top:4px">${esc(sub)}</div>`:""}</div>`;
    const cards=arr=>`<div style="display:flex;gap:9px;flex-wrap:wrap">${arr.join("")}</div>`;
    const sectionTitle=(t,sub)=>`<h2 style="font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:${acc};border-bottom:2px solid ${acc};padding-bottom:6px;margin:32px 0 14px">${esc(t)}${sub?`<span style="float:right;font-size:10px;letter-spacing:0.04em;color:${dim};font-weight:600;text-transform:none">${esc(sub)}</span>`:""}</h2>`;
    const bar=(label,pct,color,right)=>`<div style="margin-bottom:9px"><div style="display:flex;justify-content:space-between;font-size:12px;color:${ink};margin-bottom:4px"><span>${esc(label)}</span><span style="font-weight:700;color:${color||acc}">${esc(right!=null?right:pct+"%")}</span></div><div style="height:7px;background:${line};border-radius:4px;overflow:hidden"><div style="height:100%;width:${Math.min(100,Math.max(0,pct))}%;background:${color||acc};border-radius:4px"></div></div></div>`;
    const table=(heads,rows,aligns)=>rows.length?`<table style="width:100%;border-collapse:collapse;margin-top:12px;font-size:11.5px"><tr style="text-align:left;color:${dim};border-bottom:1.5px solid ${line}">${heads.map((h,i)=>`<th style="padding:6px 4px;font-weight:700;text-align:${(aligns&&aligns[i])||"left"}">${esc(h)}</th>`).join("")}</tr>${rows.map(r=>`<tr style="border-bottom:1px solid ${line}">${r.map((c,i)=>`<td style="padding:6px 4px;text-align:${(aligns&&aligns[i])||"left"}">${c}</td>`).join("")}</tr>`).join("")}</table>`:"";
    const note=t=>`<p style="color:${dim};font-size:12px;margin:6px 0 0">${esc(t)}</p>`;

    let body="";

    // ── OVERVIEW (always) ──
    body+=sectionTitle("Overview",rangeLabel);
    body+=cards([card("Habit Completion",habitAvg+"%",`${habitDays} days tracked`,acc),card("Current Streak",streak+"d"),card("Longest Streak",longestHabitStreak+"d"),card("Focus Done",focusTotal,`${focusAvg}/day avg`,blue)]);
    if(weeklyInsight)body+=`<div style="margin-top:12px;padding:13px 16px;border-radius:10px;background:#F4FBF7;border:1px solid #CDEBDD"><div style="font-size:9px;letter-spacing:0.08em;text-transform:uppercase;color:${acc};font-weight:700;margin-bottom:4px">Insight</div><div style="font-size:13px;color:${ink}">${esc(weeklyInsight)}</div>${recommendation?`<div style="font-size:12px;color:${dim};margin-top:6px">→ ${esc(recommendation)}</div>`:""}</div>`;

    // ── ANALYTICS ──
    if(exportSections.analytics){
      body+=sectionTitle("Habit Analytics","Consistency");
      body+=cards([card("Completion",habitAvg+"%",rangeLabel,acc),card("Current Streak",streak+"d"),card("Longest Streak",longestHabitStreak+"d")]);
      const ranked=sortedH.slice().sort((a,b)=>b.rate-a.rate);
      if(ranked.length)body+=`<div style="margin-top:14px">${ranked.slice(0,10).map(h=>bar(h.name,h.rate,h.rate>=70?acc:h.rate>=40?amber:red)).join("")}</div>`;
      else body+=note("No habit data in this range yet.");
      body+=sectionTitle("Focus Analytics","Productivity");
      body+=cards([card("Total Completed",focusTotal,rangeLabel,blue),card("Daily Average",focusAvg,"items / day",blue),card("Best Day",focusBest,"items")]);
    }

    // ── GOALS ──
    if(exportSections.goals){
      body+=sectionTitle("Goals");
      const wkStep=wGoals.filter(g=>g.steps&&g.steps.length>0);
      const wkCount=wGoals.filter(g=>(!g.steps||!g.steps.length)&&g.target);
      const active=aspirations.filter(a=>a.status==="active"&&!a.graduated);
      const outcome=active.filter(a=>a.goalType==="outcome"),measurable=active.filter(a=>a.goalType==="measurable"),habitG=active.filter(a=>a.goalType==="habit");
      if(!wkStep.length&&!wkCount.length&&!active.length)body+=note("No goals in progress.");
      if(wkStep.length||wkCount.length){body+=`<div style="font-size:11px;font-weight:700;color:${amber};text-transform:uppercase;letter-spacing:0.06em;margin:6px 0 8px">Weekly</div>`;
        wkStep.forEach(g=>{const d=g.steps.filter(s=>s.done).length;body+=bar(g.text,Math.round(d/g.steps.length*100),amber,`${d}/${g.steps.length} steps`);});
        wkCount.forEach(g=>{body+=bar(g.text,Math.round((g.progress||0)/g.target*100),amber,`${g.progress||0}/${g.target}`);});}
      if(outcome.length||measurable.length||habitG.length){body+=`<div style="font-size:11px;font-weight:700;color:${purple};text-transform:uppercase;letter-spacing:0.06em;margin:16px 0 8px">Monthly</div>`;
        outcome.forEach(a=>{const t=(a.steps||[]).length,d=(a.steps||[]).filter(s=>s.done).length;body+=bar(a.text,t?Math.round(d/t*100):0,purple,`${d}/${t} steps`);});
        measurable.forEach(a=>{const g=a.totalHours||0,h=goalDone(a);body+=bar(a.text,g?Math.round(h/g*100):0,purple,`${h}/${g} hrs`);});
        habitG.forEach(a=>{body+=bar(a.text+" (habit)",0,purple,`${a.weeklyPace||5}×/wk pace`);});}
    }

    // ── HEALTH: WORKOUTS + STRENGTH + BODYWEIGHT ──
    if(exportSections.workouts){
      const ws=wHist.filter(w=>inRange(dk(pd(w.date))));
      const sets=ws.reduce((a,w)=>a+(w.exercises||[]).reduce((x,e)=>x+e.sets.length,0),0);
      const vol=ws.reduce((a,w)=>a+(w.exercises||[]).reduce((x,e)=>x+e.sets.reduce((y,s)=>y+(s.w||0)*(s.r||0),0),0),0);
      body+=sectionTitle("Workouts",rangeLabel);
      body+=cards([card("Sessions",ws.length),card("Total Sets",sets),card("Volume",Math.round(vol).toLocaleString()+" lb"),card("Bodyweight",(bwLog.length?bwLog[bwLog.length-1].weight:0)+" lb")]);
      // split frequency
      const splitFreq={};ws.forEach(w=>{splitFreq[w.split]=(splitFreq[w.split]||0)+1;});
      const sf=Object.entries(splitFreq).sort((a,b)=>b[1]-a[1]);
      if(sf.length)body+=`<div style="margin-top:14px">${sf.map(([s,n])=>bar(s.toUpperCase(),Math.round(n/ws.length*100),acc,`${n}×`)).join("")}</div>`;
      // strength PRs (computed within range)
      const exMap={};ws.forEach(w=>(w.exercises||[]).forEach(ex=>{const mx=exMetric(ex);if(mx>0)(exMap[ex.name]=exMap[ex.name]||[]).push({date:w.date,w:mx});}));
      const exStats=Object.entries(exMap).map(([name,arr])=>{arr.sort((a,b)=>pd(a.date)-pd(b.date));const wv=arr.map(a=>a.w);return{name,latest:wv[wv.length-1],pr:Math.max(...wv),change:wv[wv.length-1]-wv[0],sessions:arr.length};}).sort((a,b)=>b.pr-a.pr);
      if(exStats.length){body+=`<div style="font-size:11px;font-weight:700;color:${acc};text-transform:uppercase;letter-spacing:0.06em;margin:18px 0 0">Strength · Personal Records</div>`;
        body+=table(["Exercise","Latest","PR","Change","Sessions"],exStats.slice(0,16).map(e=>[esc(e.name),`${e.latest} lb`,`<b>${e.pr} lb</b>`,`<span style="color:${e.change>0?acc:e.change<0?red:dim}">${e.change>0?"+":""}${e.change} lb</span>`,e.sessions]),["left","right","right","right","right"]);}
      // recent sessions
      if(ws.length){body+=`<div style="font-size:11px;font-weight:700;color:${dim};text-transform:uppercase;letter-spacing:0.06em;margin:18px 0 0">Recent Sessions</div>`;
        body+=table(["Date","Split","Exercises","Sets"],ws.slice().reverse().slice(0,12).map(w=>[esc(fd(w.date)),`<span style="text-transform:uppercase">${esc(w.split)}</span>`,(w.exercises||[]).length,(w.exercises||[]).reduce((a,e)=>a+e.sets.length,0)]),["left","left","right","right"]);}
      // bodyweight
      if(bwLog.length>=2){const cur=bwLog[bwLog.length-1].weight,st=bwLog[0].weight,ch=(cur-st).toFixed(1);
        body+=`<div style="font-size:11px;font-weight:700;color:${dim};text-transform:uppercase;letter-spacing:0.06em;margin:18px 0 8px">Bodyweight</div>`;
        body+=cards([card("Current",cur+" lb"),card("Start",st+" lb"),card("Change",(ch>0?"+":"")+ch+" lb",null,ch>0?acc:red)]);}
    }

    // ── HEALTH: NUTRITION ──
    if(exportSections.nutrition){
      body+=sectionTitle("Nutrition",rangeLabel);
      const days=Object.entries(diet).filter(([k])=>inRange(k)).sort((a,b)=>new Date(b[0])-new Date(a[0]));
      if(!days.length)body+=note("No nutrition logged in this range.");
      else{
        const avg=key=>Math.round(days.reduce((a,[,v])=>a+(v[key]||0),0)/days.length);
        const ac=avg("calories"),ap=avg("protein"),acb=avg("carbs"),af=avg("fat"),aw=avg("water");
        body+=cards([card("Avg Calories",ac,`goal ${dietGoals.calories}`,amber),card("Avg Protein",ap+"g",`goal ${dietGoals.protein}g`,red),card("Avg Carbs",acb+"g",`goal ${dietGoals.carbs}g`,blue),card("Avg Fat",af+"g",`goal ${dietGoals.fat}g`,purple),card("Avg Water",aw+" oz",`goal ${dietGoals.water} oz`,"#06B6D4")]);
        body+=`<div style="margin-top:14px">${[["Calories",ac,dietGoals.calories,amber],["Protein",ap,dietGoals.protein,red],["Carbs",acb,dietGoals.carbs,blue],["Fat",af,dietGoals.fat,purple]].map(([l,v,g,c])=>bar(l+" adherence",g?Math.round(v/g*100):0,c,`${v} / ${g}`)).join("")}</div>`;
        body+=table(["Date","Cal","P","C","F","Water"],days.slice(0,14).map(([k,v])=>[esc(fd(k)),Math.round(v.calories||0),`${Math.round(v.protein||0)}g`,`${Math.round(v.carbs||0)}g`,`${Math.round(v.fat||0)}g`,`${Math.round(v.water||0)}oz`]),["left","right","right","right","right","right"]);
      }
    }

    // ── BUDGET ──
    if(exportSections.budget){
      body+=sectionTitle("Budget");
      const nw=acctNow.checking+acctNow.savings+acctNow.investment;
      body+=cards([card("Net Worth",money(nw),null,acc),card("Debt",money(Math.max(0,acctNow.credit)),null,red)]);
      // cash flow in range
      const txR=allTx.filter(t=>inRange(t.date));
      const income=txR.filter(t=>t.type==="in").reduce((a,t)=>a+t.amount,0);
      const expense=txR.filter(t=>t.type==="out").reduce((a,t)=>a+t.amount,0);
      body+=`<div style="margin-top:10px">${cards([card("Income",money(income),rangeLabel,acc),card("Expenses",money(expense),rangeLabel,red),card("Net Flow",money(income-expense),null,income-expense>=0?acc:red)])}</div>`;
      body+=`<div style="font-size:11px;font-weight:700;color:${dim};text-transform:uppercase;letter-spacing:0.06em;margin:18px 0 8px">Accounts</div>`;
      body+=cards(ACCT_META.map(a=>card(a.label,money(acctNow[a.key]||0))));
      // recent transactions
      const recent=txR.slice().sort((a,b)=>pd(b.date)-pd(a.date)).slice(0,14);
      if(recent.length){body+=`<div style="font-size:11px;font-weight:700;color:${dim};text-transform:uppercase;letter-spacing:0.06em;margin:18px 0 0">Recent Transactions</div>`;
        body+=table(["Date","Description","Type","Amount"],recent.map(t=>[esc(fd(t.date)),esc(t.desc||"—"),t.type==="in"?"Income":t.type==="out"?"Expense":"Transfer",`<span style="color:${t.type==="in"?acc:t.type==="out"?red:dim}">${t.type==="out"?"-":t.type==="in"?"+":""}${money(t.amount).replace("$","$")}</span>`]),["left","left","left","right"]);}
      // subscriptions
      if(subscriptions.length){const subTot=subscriptions.reduce((a,s)=>a+(parseFloat(s.cost)||0),0);
        body+=`<div style="font-size:11px;font-weight:700;color:${dim};text-transform:uppercase;letter-spacing:0.06em;margin:18px 0 0">Subscriptions · ${money(subTot)}/mo</div>`;
        body+=table(["Name","Category","Bills","Cost"],subscriptions.map(s=>[esc(s.name),esc(s.category||"—"),s.billDay?`Day ${s.billDay}`:"—",money(parseFloat(s.cost)||0)]),["left","left","left","right"]);}
    }

    // ── SLEEP ANALYTICS (available scores only; never fabricated) ──
    {const sVals=Object.keys(sleepLog).filter(inRange).map(k=>({k,s:sleepLog[k]})).filter(x=>typeof x.s==="number").sort((a,b)=>pd(a.k)-pd(b.k));
      if(sVals.length){const sc=sVals.map(x=>x.s);const avg=Math.round(sc.reduce((a,b)=>a+b,0)/sc.length);const best=Math.max(...sc),worst=Math.min(...sc);
        body+=sectionTitle("Sleep Analytics",rangeLabel);
        body+=`<div class="pdf-sec">`+cards([card("Avg Score",avg,`${sVals.length} nights`,blue),card("Best",best,null,acc),card("Lowest",worst,null,worst<60?red:amber)]);
        body+=table(["Date","Score"],sVals.slice().reverse().slice(0,24).map(x=>[esc(fd(x.k)),`<b>${x.s}</b>`]),["left","right"]);
        body+=note("Scores are the Garmin 0–100 values you entered. Nights without an entry are omitted (no data, not zero).")+`</div>`;}}
    // ── LONG-TERM GOALS TIMELINE (stored dates only) ──
    {if(goalsTimeline.length){body+=sectionTitle("Long-Term Goals","Timeline");
      body+=`<div class="pdf-sec">`+table(["Goal","Type","Started","Status","Completed"],goalsTimeline.map(g=>[esc(g.text),esc(g.type||"—"),g.start?esc(fd(g.start)):"unavailable",`<span style="color:${(g.status==="completed"||g.status==="graduated")?acc:g.status==="active"?blue:dim};font-weight:700;text-transform:capitalize">${esc(g.status)}</span>`,g.end?esc(fd(g.end)):(g.status==="active"?"active":"unavailable")]),["left","left","left","left","left"])+`</div>`;}}
    // ── INSIGHTS (Patterns / behavior) ──
    {const hasP=patternInsights&&patternInsights.length;if(hasP||behaviorPattern){body+=sectionTitle("Insights");body+=`<div class="pdf-sec">`;
      if(behaviorPattern)body+=`<div style="font-size:12.5px;color:${ink};margin-bottom:10px">${esc(behaviorPattern)}</div>`;
      if(hasP)body+=`<ul style="margin:0;padding-left:18px">${patternInsights.map(p=>`<li style="font-size:12px;color:${ink};margin-bottom:6px;line-height:1.5">${esc(typeof p==="string"?p:(p.txt||p.text||p.label||""))}</li>`).join("")}</ul>`;
      body+=`</div>`;}}

    if(exportSections.journal){
      body+=sectionTitle("Journal");
      const entries=[...writtenJournal].sort((a,b)=>b.ts-a.ts);
      if(!entries.length){body+=`<div style="font-size:12px;color:${dim}">No written entries yet.</div>`;}
      entries.forEach(en=>{body+=`<div style="margin:0 0 22px;page-break-inside:avoid"><div style="font-size:10px;font-weight:700;color:${acc};text-transform:uppercase;letter-spacing:0.1em">${esc(new Date(en.ts).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}))}</div><div style="font-size:17px;font-weight:700;color:${ink};margin:4px 0 8px">${esc(en.title||"Untitled")}</div><div style="font-size:12.5px;line-height:1.7;color:${ink};white-space:pre-wrap">${esc(en.body||"")}</div></div>`;});
    }

    const html=`<!doctype html><html><head><meta charset="utf-8"><title>Progress Report — ${esc(rangeLabel)}</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>@page{margin:48px 38px 56px;@bottom-right{content:"Page " counter(page);font-family:'Inter',sans-serif;font-size:9px;color:#8993A2}}@media print{.noprint{display:none}}body{font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${ink};margin:0;padding:38px 40px 56px;background:#fff}
h2{page-break-after:avoid}table{page-break-inside:auto}tr{page-break-inside:avoid}.pdf-sec{page-break-inside:avoid}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid ${acc};padding-bottom:16px;margin-bottom:6px}
.foot{position:fixed;bottom:14px;left:0;right:0;text-align:center;font-size:9px;color:${dim}}</style></head>
<body>
<div class="hd"><div><div style="font-family:'Space Grotesk',sans-serif;font-size:24px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:${acc}">Progress</div><div style="font-size:13px;color:${dim};margin-top:3px;font-weight:500">Personal Performance Report</div></div>
<div style="text-align:right;font-size:11px;color:${dim}"><div style="font-weight:700;color:${ink};font-size:13px">${esc(rangeLabel)}</div><div>Generated ${esc(new Date().toLocaleString("en-US",{month:"long",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}))}</div><div>Appearance: ${esc(theme==="light"?"Light":"Dark")} · green-led palette</div></div></div>
${body}
<div class="foot">Progress · Personal Performance Report · ${esc(rangeLabel)} · ${esc(new Date().toLocaleDateString("en-US"))}</div>
</body></html>`;


    // Trigger a real file download of the report (works everywhere, including mobile/PWA) ...
    const downloadHtml=()=>{
      try{
        const blob=new Blob([html],{type:"text/html"});
        const url=URL.createObjectURL(blob);
        const a=document.createElement("a");
        a.href=url;a.download=`Progress-Report-${rangeLabel.replace(/[^a-z0-9]+/gi,"-")}.html`;
        document.body.appendChild(a);a.click();
        setTimeout(()=>{document.body.removeChild(a);URL.revokeObjectURL(url);},1500);
      }catch(e){setSaveError("Couldn't generate the report file.");}
    };
    // ... and also open it in a hidden iframe and fire the print dialog, so you can "Save as PDF" directly.
    // The iframe avoids the popup-blocker problem that silently broke the old window.open() approach.
    try{
      const iframe=document.createElement("iframe");
      iframe.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;";
      document.body.appendChild(iframe);
      const doc=iframe.contentWindow.document;
      doc.open();doc.write(html);doc.close();
      let printed=false;
      const doPrint=()=>{
        if(printed)return;printed=true;
        try{iframe.contentWindow.focus();iframe.contentWindow.print();}
        catch(e){downloadHtml();} // printing unsupported (some webviews) → fall back to file download
        setTimeout(()=>{try{document.body.removeChild(iframe);}catch(_){}}, 60000);
      };
      iframe.onload=()=>setTimeout(doPrint,250);
      setTimeout(doPrint,800); // safety net if onload doesn't fire after document.write
    }catch(e){
      downloadHtml(); // iframe path failed entirely → guaranteed file download
    }
    setShowExport(false);
  };

  /* ─── MORNING LAUNCH MESSAGE — first-hour framing generator ─── */
  // Returns a single Fraunces-italic sentence that frames today. Generated from actual data.
  // Only shows if: (a) time is between 5am-12pm, (b) not yet dismissed for today, (c) not on today's start
  // Compute yesterday's completion + recovery-mode data. If yPct < 40%, we show the Recovery Card
  // instead of the regular launchMessage. This uses abstinence-violation-effect research — rather
  // than framing a bad day as failure, we externally attribute it (via day-of-week patterns) and
  // offer one specific small win to collapse the shame cascade.
  const recoveryData=useMemo(()=>{
    const h=now.getHours();
    if(h<5||h>=13)return null;
    const todayKey=dk(now);
    if(launchDismissed[todayKey])return null;
    const y=now.getFullYear(),mo=now.getMonth(),d=now.getDate();
    const yesterday=new Date(y,mo,d-1);const yKey=dk(yesterday);
    const yDow=yesterday.getDay();
    const yCh=checks[yKey]||{};
    const yAll=[...todos];
    if(yAll.length===0)return null;
    const yDone=yAll.filter(t=>yCh[t.id]).length;
    const yPct=Math.round(yDone/yAll.length*100);
    if(yPct>=40)return null; // not a rough day — normal launch card applies
    // Check day-of-week miss rate over last 30 days — if yesterday's DOW is historically hard
    // (completion rate below 40%), frame it externally. Otherwise say "yesterday was a rough one."
    const dowDays=[];
    for(let i=1;i<=30;i++){
      const dt=new Date(y,mo,d-i);if(dt.getDay()!==yDow)continue;
      const k=dk(dt);const ch=checks[k]||{};
      if(yAll.length===0)continue;
      const done=yAll.filter(t=>ch[t.id]).length;
      dowDays.push(done/yAll.length);
    }
    const dowAvg=dowDays.length>=2?dowDays.reduce((a,v)=>a+v,0)/dowDays.length:null;
    const dowName=["Sundays","Mondays","Tuesdays","Wednesdays","Thursdays","Fridays","Saturdays"][yDow];
    const todayDow=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][now.getDay()];
    const externallyAttributed=dowAvg!==null&&dowAvg<0.4;
    const headline=externallyAttributed
      ?`${dowName} are hard for you. Let's make ${todayDow} count.`
      :`Yesterday was a rough one. Today's a new day.`;
    // Pick one specific action: easiest uncompleted morning habit today
    const dcToday=checks[todayKey]||{};
    const morningCandidates=activeTodos(dk(now)).filter(t=>t.grp==="morning"&&!dcToday[t.id]);
    let startHere=null;
    if(morningCandidates.length>0){
      // Prefer easy difficulty. If none, pick the one with the highest historical completion rate.
      const easies=morningCandidates.filter(t=>t.diff==="easy");
      if(easies.length>0){startHere=easies[0];}
      else{
        const ranked=morningCandidates.map(t=>{
          let hit=0,tot=0;
          for(let i=1;i<=30;i++){const dt=new Date(y,mo,d-i);const k=dk(dt);const ch=checks[k]||{};tot++;if(ch[t.id])hit++;}
          return{t,rate:tot>0?hit/tot:0};
        }).sort((a,b)=>b.rate-a.rate);
        startHere=ranked[0]?.t||morningCandidates[0];
      }
    }
    return{headline,startHere,yPct};
  },[now,launchDismissed,checks,todos]);

  const launchMessage=useMemo(()=>{
    if(recoveryData)return null; // recovery card takes over
    const h=now.getHours();
    if(h<5||h>=13)return null;
    const todayKey=dk(now);
    if(launchDismissed[todayKey])return null;
    // Gather signals
    const y=now.getFullYear(),mo=now.getMonth(),d=now.getDate();
    const dow=now.getDay();
    const yesterday=new Date(y,mo,d-1);const yKey=dk(yesterday);
    const yCh=checks[yKey]||{};
    const yAll=[...todos];
    const yDone=yAll.filter(t=>yCh[t.id]).length;
    const yPct=yAll.length>0?Math.round(yDone/yAll.length*100):0;
    // Count days hit this week
    const weekStart=new Date(y,mo,d-(dow===0?6:dow-1));
    let weekHits=0,weekTotal=0;
    for(let i=0;i<7;i++){const wd=new Date(weekStart);wd.setDate(wd.getDate()+i);if(wd>now)break;const k=dk(wd);const ch=checks[k]||{};const all=[...activeTodos(k)];if(all.length===0)continue;const done=all.filter(t=>ch[t.id]).length;if(done/all.length>=0.8)weekHits++;weekTotal++;}
    // Struggling aspirations
    const behind=aspirationProgress.filter(a=>a.goalType==="habit"&&!a.graduated&&!a.hitToday&&!a.onPace);
    const closeToTarget=aspirationProgress.filter(a=>a.goalType==="habit"&&!a.graduated&&a.daysHit>=a.target-2&&a.daysHit<a.target);
    // Pick the most resonant message
    if(closeToTarget.length>0){const a=closeToTarget[0];return`${a.text} is at ${a.daysHit} of ${a.target} this month. Today's rep could close it.`;}
    if(weekHits>=3&&dow>=4)return`${weekHits} strong days this week. Hit today and the week is yours.`;
    if(weekHits===0&&dow>=3)return "Week's been soft so far. One good day changes the shape.";
    if(behind.length>=2)return`${behind.length} goals are off pace. Pick the one that matters and start there.`;
    if(behind.length===1)return`${behind[0].text} is behind. Today's the correction.`;
    if(dow===1)return "New week. What does a strong Monday look like?";
    if(dow===0)return "Sunday. End the week with intention, not exhaustion.";
    if(dow===5)return "Friday. One more day of momentum before the weekend.";
    if(todos.length>10)return `${todos.length} habits to move through today. Start with the one that's hardest.`;
    return "New day. What are you giving it?";
  },[now,launchDismissed,checks,todos,aspirationProgress,recoveryData]);
  const dismissLaunch=()=>{const k=dk(now);setLaunchDismissed(p=>({...p,[k]:true}));};

  /* ─── EVENING RECONCILIATION — closes the day, 8pm–midnight ─── */
  const showEveningCard=(()=>{
    const h=now.getHours();
    if(h<20)return false;
    const k=dk(now);
    if(eveningClosed[k])return false;
    return true;
  })();
  const closeTheDay=()=>{
    const k=dk(now);
    setEveningClosed(p=>({...p,[k]:true}));
    if(eveningCarry.trim()){
      // Store as a reflection so the weekly review can see it
      setReflections(p=>[...p,{id:uid(),date:k,prompt:"What I'm carrying into tomorrow",answer:eveningCarry.trim()}]);
    }
    setEveningCardOpen(false);
    setEveningCarry("");
  };

  /* ─── PATTERN SYNTHESIS — detects cross-week behavioral patterns ─── */
  // Runs over the last 21+ days of data and surfaces correlations and consistent patterns
  // that would be hard for the user to notice themselves. Returns an array of insight strings.
  const patternInsights=useMemo(()=>{
    const insights=[];
    const mornIds=activeTodos(dk(now)).filter(t=>t.grp==="morning").map(t=>t.id);
    const nightIds=activeTodos(dk(now)).filter(t=>t.grp==="night").map(t=>t.id);
    // Gather last 21 days of completion data
    const dayData=[];
    for(let i=0;i<21;i++){
      const d=new Date();d.setDate(d.getDate()-i);
      const k=dk(d);const ch=checks[k]||{};
      const mornDone=mornIds.length>0?mornIds.filter(id=>ch[id]).length/mornIds.length:null;
      const nightDone=nightIds.length>0?nightIds.filter(id=>ch[id]).length/nightIds.length:null;
      const all=[...activeTodos(k)];
      const total=all.length>0?all.filter(t=>ch[t.id]).length/all.length:0;
      dayData.push({date:k,dow:d.getDay(),mornDone,nightDone,total,ch});
    }
    const nonEmpty=dayData.filter(d=>d.total>0);
    if(nonEmpty.length<7)return[]; // not enough data
    // ─── Pattern 1: Morning vs Evening consistent gap
    const mornAvg=dayData.filter(d=>d.mornDone!==null).reduce((a,d)=>a+d.mornDone,0)/Math.max(1,dayData.filter(d=>d.mornDone!==null).length);
    const nightAvg=dayData.filter(d=>d.nightDone!==null).reduce((a,d)=>a+d.nightDone,0)/Math.max(1,dayData.filter(d=>d.nightDone!==null).length);
    if(Math.abs(mornAvg-nightAvg)>0.25&&mornIds.length>0&&nightIds.length>0){
      const strong=mornAvg>nightAvg?"mornings":"evenings";
      const weak=mornAvg>nightAvg?"evenings":"mornings";
      const strongPct=Math.round((mornAvg>nightAvg?mornAvg:nightAvg)*100);
      const weakPct=Math.round((mornAvg>nightAvg?nightAvg:mornAvg)*100);
      insights.push({type:"rhythm",text:`Your ${strong} hit ${strongPct}% on average. Your ${weak} average ${weakPct}%. That gap has held for 3 weeks.`});
    }
    // ─── Pattern 2: Day-of-week strength/weakness
    const dowBuckets=[[],[],[],[],[],[],[]];
    nonEmpty.forEach(d=>dowBuckets[d.dow].push(d.total));
    const dowAvg=dowBuckets.map(b=>b.length>0?b.reduce((a,v)=>a+v,0)/b.length:null);
    const dowNames=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    const validDows=dowAvg.map((a,i)=>({a,i})).filter(x=>x.a!==null);
    if(validDows.length>=4){
      const best=validDows.reduce((a,b)=>a.a>b.a?a:b);
      const worst=validDows.reduce((a,b)=>a.a<b.a?a:b);
      if(best.a-worst.a>0.25){
        insights.push({type:"dow",text:`${dowNames[best.i]}s are your strongest day (${Math.round(best.a*100)}% avg). ${dowNames[worst.i]}s are your weakest (${Math.round(worst.a*100)}%).`});
      }
    }
    // ─── Pattern 3: Correlation between specific habits
    // When habit A is done, how often is habit B done?
    if(todos.length>=4){
      const pairs=[];
      for(let i=0;i<todos.length;i++){
        for(let j=0;j<todos.length;j++){
          if(i===j)continue;
          const a=todos[i],b=todos[j];
          const aDays=nonEmpty.filter(d=>d.ch[a.id]);
          const bGivenA=aDays.filter(d=>d.ch[b.id]).length;
          const bAll=nonEmpty.filter(d=>d.ch[b.id]).length;
          if(aDays.length>=5&&bAll<nonEmpty.length){
            const pWithA=bGivenA/aDays.length;
            const pBase=bAll/nonEmpty.length;
            if(pWithA>=0.85&&pBase<0.6&&pWithA-pBase>0.25){
              pairs.push({a:a.text,b:b.text,strength:pWithA-pBase});
            }
          }
        }
      }
      pairs.sort((x,y)=>y.strength-x.strength);
      if(pairs[0]){insights.push({type:"link",text:`You rarely miss "${pairs[0].b}" on days when you do "${pairs[0].a}". The link is stronger than average.`});}
    }
    // ─── Pattern 4: Aspirations momentum
    const habitAsps=aspirations.filter(a=>a.goalType==="habit"&&!a.graduated);
    if(habitAsps.length>0){
      const winning=habitAsps.filter(a=>{const p=aspirationProgress.find(x=>x.id===a.id);return p&&p.onPace&&p.pct>=60;});
      if(winning.length>=2)insights.push({type:"momentum",text:`${winning.length} habits are on pace this month. You're building real consistency.`});
    }
    // ─── Pattern 5: Streak detection
    let currentStreak=0;
    for(let i=0;i<dayData.length;i++){if(dayData[i].total>=0.7)currentStreak++;else break;}
    if(currentStreak>=5)insights.push({type:"streak",text:`${currentStreak} days in a row above 70%. Protect this.`});
    // ─── Pattern 6: Quiet struggle signal
    const last7=nonEmpty.slice(0,7);
    if(last7.length>=5){
      const trend=last7.slice(0,3).reduce((a,d)=>a+d.total,0)/3 - last7.slice(-3).reduce((a,d)=>a+d.total,0)/3;
      if(trend<-0.2)insights.push({type:"warning",text:`Last 3 days averaged ${Math.round(trend*-100)}% lower than the 3 before. Something shifted.`});
      else if(trend>0.2)insights.push({type:"rising",text:`Last 3 days averaged ${Math.round(trend*100)}% higher than the 3 before. Momentum is building.`});
    }
    return insights.slice(0,4);
  },[checks,todos,aspirations,aspirationProgress]);

  // Photo stats
  const photoStreak=useMemo(()=>{let s=0;const d=new Date();while(true){const k=dk(d);if((photoLog[k]||[]).length>0)s++;else break;d.setDate(d.getDate()-1);}return s;},[photoLog]);
  const allPhotos=useMemo(()=>{const out=[];Object.entries(photoLog).sort(([a],[b])=>b.localeCompare(a)).forEach(([date,items])=>{items.forEach(p=>out.push({...p,date}));});return out;},[photoLog]);

  /* ─── Calendar days (relative to vDate) ─── */
  const dayPct=useMemo(()=>dayHabitPct(vk),[vk,checks,todos,focusByDate,habits]);
  const calDays=useMemo(()=>{
    const days=[];
    for(let i=-14;i<=14;i++){
      const d=new Date(vDate);d.setDate(d.getDate()+i);
      const k=dk(d);
      const pct=dayHabitPct(k);
      days.push({date:new Date(d),key:k,pct,isToday:k===dk(now),dayNum:d.getDate(),dayName:d.toLocaleDateString("en-US",{weekday:"short"}).slice(0,2)});
    }
    return days;
  },[vDate,checks,todos,aspirations]);
  useEffect(()=>{if(calRef.current)calRef.current.scrollLeft=14*56-100;},[vk]);
  useEffect(()=>{if(dietCalRef.current)dietCalRef.current.scrollLeft=14*52-120;},[dietDate,gView,menuTab]);


  /* ─── Storage — bulletproof save system ─── */
  // HYDRATION GATE: nothing may be SAVED until the load below has finished and its state has landed.
  // Without this, the save effects below run on mount with the *initial default* state (empty checks,
  // seed todos) and overwrite real saved data — which cloud sync then pushes up. This is the guard.
  const[hydrated,setHydrated]=useState(false);
  // LOAD: read main blob + separate photoLog key
  useEffect(()=>{try{
    let s=localStorage.getItem("dash-v18");if(!s)s=localStorage.getItem("dash-v17");
    if(s){const d=JSON.parse(s);
      if(d.todos)setTodos(d.todos);if(d.focusByDate)setFocusByDate(d.focusByDate);if(d.checks)setChecks(d.checks);
      if(d.weeklyEntries)setWeeklyEntries(d.weeklyEntries);else if(d.weeklyLog){const we={};Object.keys(d.weeklyLog).forEach(id=>{we[id]=Object.keys(d.weeklyLog[id]||{}).map(date=>({id:uid(),date,amt:+(d.weeklyLog[id][date])||0,note:"",t:Date.now()})).filter(e=>e.amt>0);});setWeeklyEntries(we);}
      if(d.behavioralLog)setBehavioralLog(d.behavioralLog);
      if(d.wGoals)setWGoals(d.wGoals);if(d.mGoals)setMGoals(d.mGoals);if(d.wHist)setWHist(d.wHist);
      if(d.bwLog)setBwLog(d.bwLog);if(d.exMeta)setExMeta(d.exMeta);if(d.sleepLog)setSleepLog(d.sleepLog);if(d.carryover)setCarryover(d.carryover);if(d.goalPeriod)setGoalPeriod(d.goalPeriod);if(d.goalHistory)setGoalHistory(d.goalHistory);if(d.txns)setTxns(d.txns);if(d.groups)setGroups(d.groups);if(d.splits)setSplits(d.splits);if(d.splitOrder)setSplitOrder(d.splitOrder);
      if(d.settings)setSettings({...defSettings,...d.settings});
      if(d.theme==="light"||d.theme==="dark")setTheme(d.theme);
      if(d.curWkState)setCurWkState(d.curWkState);if(d.chains)setChains(d.chains);if(d.reflections)setReflections(d.reflections);
      if(d.reviews)setReviews(d.reviews);if(d.weekPriorities)setWeekPriorities(d.weekPriorities);
      if(d.reflectDismissed)setReflectDismissed(d.reflectDismissed);if(d.reviewDismissed)setReviewDismissed(d.reviewDismissed);if(d.launchDismissed)setLaunchDismissed(d.launchDismissed);if(d.eveningClosed)setEveningClosed(d.eveningClosed);if(d.intentionPromptDismissed)setIntentionPromptDismissed(d.intentionPromptDismissed);
      if(d.completionLog)setCompletionLog(d.completionLog);if(d.activeSession)setActiveSession(d.activeSession);
      if(d.diet)setDiet(d.diet);if(d.dietGoals)setDietGoals({...defDietGoals,...d.dietGoals});if(d.foodDB)setFoodDB(d.foodDB);if(d.favFoods)setFavFoods(d.favFoods);if(d.meals)setMeals(d.meals);
      if(d.foodLib)setFoodLib(d.foodLib);if(d.dietLog)setDietLog(d.dietLog);if(d.dietTargets)setDietTargets({...defDietTargets,...d.dietTargets});if(d.dietDashVars)setDietDashVars(d.dietDashVars);if(d.dietAnalyticsVars)setDietAnalyticsVars(d.dietAnalyticsVars);if(typeof d.dietAnalyticsRange==="number")setDietAnalyticsRange(d.dietAnalyticsRange);if(d.dietTrendVar)setDietTrendVar(d.dietTrendVar);
      if(d.aspirations||d.weeklyHabits){const base=d.aspirations?[...d.aspirations]:[];const have=new Set(base.map(a=>a.id));(d.weeklyHabits||[]).forEach(h=>{if(!have.has(h.id)&&!h.removedOn)base.push({id:h.id,text:h.name,goalType:"measurable",measureUnit:h.unit==="count"?"count":"hours",weeklyCommit:+h.target||0,weeklyHours:+h.target||0,hoursLogged:0,status:"active",created:h.createdOn||dk(now)});});if(base.length)setAspirations(base);}
      if(d.videoJournal)setVideoJournal(d.videoJournal);if(d.writtenJournal)setWrittenJournal(d.writtenJournal);
      if(d.accounts)setAccounts({checking:"",savings:"",cash:"",investment:"",credit:"",...d.accounts});
      if(d.subscriptions)setSubscriptions(d.subscriptions);if(d.txRules)setTxRules(d.txRules);if(d.weekPlan)setWeekPlan(d.weekPlan);if(d.finGoals)setFinGoals(d.finGoals);if(typeof d.dietEnabled==="boolean")setDietEnabled(d.dietEnabled);if(typeof d.handwriting==="boolean")setHandwriting(d.handwriting);if(d.catBudgets)setCatBudgets(d.catBudgets);
      if(d.focusCompletionLog)setFocusCompletionLog(d.focusCompletionLog);
      if(d.habitOrder)setHabitOrder(d.habitOrder);
      if(d.career)setCareer(migrateCareer({...defCareer,...d.career}));
      // RESTORE ACTIVE WORKOUT: only when a workout is genuinely being logged (wkActive set by a real
      // logging action — typing a set, adding a set, or marking Done — not the pre-filled template, and
      // not a saved/idle draft). Reopens that split's log instead of landing on Home when iOS reloads the
      // PWA mid-workout. Stale (>12h) active flags are ignored so a forgotten workout never hijacks launch.
      if(typeof d.wkActive==="number")setWkActive(d.wkActive);
      if(d.wkActive&&(Date.now()-d.wkActive<12*3600*1000)&&d.curWkState&&d.splits&&d.splits[d.curWkState.split]){setTab(null);setMenuTab("workout");setGView("workouts");setGSplit(d.curWkState.split);}
      // Migrate photoLog from main blob to separate key (one-time)
      if(d.photoLog&&d.photoLog.length>0){try{localStorage.setItem("dash-v18-photos",JSON.stringify(d.photoLog));}catch(e){}}
    }
    // Load photoLog from its own key (split to save ~500KB-2MB of main blob space)
    try{const ph=localStorage.getItem("dash-v18-photos");if(ph)setPhotoLog(JSON.parse(ph));}catch(e){}
  }catch(e){console.error("Load failed:",e);}
  finally{setHydrated(true);}
  },[]);

  // iOS hardening: the moment the app is hidden/suspended (iOS reclaims PWAs after a few min in the
  // background), flush the live workout draft to storage immediately rather than waiting for the debounce,
  // so the set you just typed is never lost on a cold reload.
  useEffect(()=>{
    const flush=()=>{try{const raw=localStorage.getItem("dash-v18");const d=raw?JSON.parse(raw):{};d.curWkState=curWkState;d.wkActive=wkActive;localStorage.setItem("dash-v18",JSON.stringify(d));}catch(e){}};
    const onVis=()=>{if(typeof document!=="undefined"&&document.visibilityState==="hidden")flush();};
    if(typeof window!=="undefined"){window.addEventListener("pagehide",flush);document.addEventListener("visibilitychange",onVis);}
    return()=>{if(typeof window!=="undefined"){window.removeEventListener("pagehide",flush);document.removeEventListener("visibilitychange",onVis);}};
  },[curWkState,wkActive]);

  // SAVE HELPER — writes to localStorage with error surfacing
  const trySave=(key,data)=>{
    try{localStorage.setItem(key,JSON.stringify(data));setSaveError(null);return true;}
    catch(e){
      console.error("Save failed:",key,e);
      if(e.name==="QuotaExceededError")setSaveError("Storage full — clear proof photos in Settings");
      else setSaveError("Save failed — your changes may not persist");
      return false;
    }
  };

  // CRITICAL STATE — saved immediately on every change, no debounce. These are the things
  // that absolutely cannot be lost: your check-offs, your focus tasks, your todos, your aspirations.
  const criticalRef=useRef({checks,focusByDate,todos,aspirations});

  /* ─── FOCUS ROLLOVER ─── carry unfinished focus tasks forward; only past the transfer hour ─── */
  const rollRef=useRef({checks,settings});
  useEffect(()=>{rollRef.current={checks,settings};},[checks,settings]);
  useEffect(()=>{
    const nextKey=k=>{const d=pd(k);d.setDate(d.getDate()+1);return dk(d);};
    const run=()=>{
      const {checks:ck,settings:st}=rollRef.current;
      const H=parseInt(st.focusTransferHour);const hour=isNaN(H)?22:H;
      const now=new Date();const todayK=dk(now);
      // Day is "closed" for focus once the clock passes the transfer hour → leftovers go to the next day.
      const activeDay=now.getHours()>=hour?nextKey(todayK):todayK;
      setFocusByDate(prev=>{
        const work={...prev};
        let landing=[...(prev[activeDay]||[])];
        const ids=new Set(landing.map(t=>t.id));
        let moved=false;
        Object.keys(prev).forEach(k=>{
          if(pd(k)>=pd(activeDay))return;          // only days before the active day roll over
          const list=prev[k]||[];
          const dayChecks=ck[k]||{};
          const incomplete=list.filter(t=>!dayChecks[t.id]);
          if(incomplete.length===0)return;
          work[k]=list.filter(t=>dayChecks[t.id]);             // completed stay as that day's history
          incomplete.forEach(t=>{if(!ids.has(t.id)){landing.push(t);ids.add(t.id);}});
          moved=true;
        });
        if(!moved)return prev;
        work[activeDay]=landing;
        return work;
      });
    };
    const t=setTimeout(run,1500);              // let storage load first
    const id=setInterval(run,60000);           // re-check each minute so it fires when the hour passes
    return()=>{clearTimeout(t);clearInterval(id);};
  },[]);
  criticalRef.current={checks,focusByDate,todos,aspirations};
  useEffect(()=>{
    if(!hydrated)return;   // never write before load has landed — this was wiping checks on every mount
    const blob=JSON.parse(localStorage.getItem("dash-v18")||"{}");
    blob.checks=checks;blob.focusByDate=focusByDate;blob.todos=todos;blob.aspirations=aspirations;
    // Strip photoLog from main blob if it migrated
    delete blob.photoLog;
    trySave("dash-v18",blob);
  },[hydrated,checks,focusByDate,todos,aspirations]);

  // NON-CRITICAL STATE — saved with 400ms debounce. These matter but a 400ms loss window is acceptable.
  useEffect(()=>{if(!hydrated)return;const t=setTimeout(()=>{
    const blob=JSON.parse(localStorage.getItem("dash-v18")||"{}");
    Object.assign(blob,{wGoals,mGoals,wHist,bwLog,txns,groups,splits,settings,curWkState,wkActive,chains,reflections,reviews,weekPriorities,reflectDismissed,reviewDismissed,launchDismissed,eveningClosed,intentionPromptDismissed,completionLog,activeSession,theme,videoJournal,accounts,subscriptions,focusCompletionLog,habitOrder,diet,dietGoals,foodDB,writtenJournal,splitOrder,favFoods,meals,exMeta,sleepLog,carryover,goalPeriod,goalHistory,txRules,weekPlan,finGoals,catBudgets,aspirations,dietEnabled,handwriting,career,foodLib,dietLog,dietTargets,dietDashVars,dietAnalyticsVars,dietAnalyticsRange,dietTrendVar,weeklyEntries,behavioralLog});
    delete blob.photoLog;
    trySave("dash-v18",blob);
  },400);return()=>clearTimeout(t);},[hydrated,wGoals,mGoals,wHist,bwLog,txns,groups,splits,settings,curWkState,wkActive,chains,reflections,reviews,weekPriorities,reflectDismissed,reviewDismissed,launchDismissed,eveningClosed,intentionPromptDismissed,completionLog,activeSession,theme,videoJournal,accounts,subscriptions,focusCompletionLog,habitOrder,diet,dietGoals,foodDB,writtenJournal,splitOrder,favFoods,meals,exMeta,sleepLog,carryover,goalPeriod,goalHistory,txRules,weekPlan,finGoals,catBudgets,aspirations,dietEnabled,handwriting,career,foodLib,dietLog,dietTargets,dietDashVars,dietAnalyticsVars,dietAnalyticsRange,dietTrendVar,weeklyEntries,behavioralLog]);

  // PHOTO LOG — saved to its own key, only when photos change
  useEffect(()=>{if(photoLog.length>0)trySave("dash-v18-photos",photoLog);},[photoLog]);

  // VISIBILITY CHANGE — force-save everything when user switches tabs, locks phone, or backgrounds app
  useEffect(()=>{
    const handleVisChange=()=>{
      if(document.visibilityState==="hidden"){
        // Synchronous save of all critical state — this MUST complete before iOS suspends JS
        const c=criticalRef.current;
        try{
          const blob=JSON.parse(localStorage.getItem("dash-v18")||"{}");
          blob.checks=c.checks;blob.focusByDate=c.focusByDate;blob.todos=c.todos;blob.aspirations=c.aspirations;
          delete blob.photoLog;
          localStorage.setItem("dash-v18",JSON.stringify(blob));
        }catch(e){console.error("Visibility save failed:",e);}
      }
    };
    document.addEventListener("visibilitychange",handleVisChange);
    return()=>document.removeEventListener("visibilitychange",handleVisChange);
  },[]);

  /* ─── Workout ─── */
  useEffect(()=>{
    if(gSplit&&(!curWkState||curWkState.split!==gSplit)){
      const exs=(splits[gSplit]||[]).map(name=>{
        const ls=[...wHist].reverse().find(h=>h.split===gSplit);
        const le=ls?.exercises?.find(e=>e.name===name);
        return{name,sets:Array.from({length:le?le.sets.length:3},(_,i)=>({w:le?.sets?.[i]?.w||0,r:le?.sets?.[i]?.r||0}))};
      });
      setCurWkState({split:gSplit,exercises:exs});
      setDoneEx({});
    }
  },[gSplit]);
  // Sync write of just the active session — fires on every keystroke so a phone lock can't lose data
  const syncSession=(s)=>{try{const raw=localStorage.getItem("dash-v18");const d=raw?JSON.parse(raw):{};d.activeSession=s;delete d.photoLog;localStorage.setItem("dash-v18",JSON.stringify(d));}catch(e){setSaveError("Workout save failed — try clearing photos in Settings");}};
  const uSet=(ei,si,f,v)=>{
    if(activeSession){setActiveSession(p=>{const n=JSON.parse(JSON.stringify(p));n.exercises[ei].sets[si][f]=parseFloat(v)||0;syncSession(n);return n;});}
    else{setCurWkState(p=>{const n=JSON.parse(JSON.stringify(p));n.exercises[ei].sets[si][f]=parseFloat(v)||0;return n;});setWkActive(Date.now());}
  };
  const aSet=ei=>{
    if(activeSession){setActiveSession(p=>{const n=JSON.parse(JSON.stringify(p));n.exercises[ei].sets.push({w:0,r:0,sec:0});syncSession(n);return n;});}
    else{setCurWkState(p=>{const n=JSON.parse(JSON.stringify(p));n.exercises[ei].sets.push({w:0,r:0,sec:0});return n;});setWkActive(Date.now());}
  };
  const rSet=ei=>{
    if(activeSession){setActiveSession(p=>{const n=JSON.parse(JSON.stringify(p));if(n.exercises[ei].sets.length>1)n.exercises[ei].sets.pop();syncSession(n);return n;});}
    else{setCurWkState(p=>{const n=JSON.parse(JSON.stringify(p));if(n.exercises[ei].sets.length>1)n.exercises[ei].sets.pop();return n;});setWkActive(Date.now());}
  };
  // Rename an exercise in the current split (updates the live draft + saved template by index; muscle groups re-map automatically from the new name)
  const renameExercise=(ei,name)=>{
    setCurWkState(p=>{if(!p)return p;const n=JSON.parse(JSON.stringify(p));if(n.exercises[ei])n.exercises[ei].name=name;return n;});
    setSplits(p=>{const arr=[...(p[gSplit]||[])];if(ei<arr.length)arr[ei]=name;return{...p,[gSplit]:arr};});
  };
  // Start a workout: take the current curWkState (or build from split) and lock it as activeSession
  const startSession=(splitKey)=>{
    const exs=(splits[splitKey]||[]).map(name=>{const ls=[...wHist].reverse().find(h=>h.split===splitKey);const le=ls?.exercises?.find(e=>e.name===name);return{name,sets:Array.from({length:le?le.sets.length:3},(_,i)=>({w:0,r:0}))};});
    const sess={split:splitKey,startTime:Date.now(),exercises:exs};
    setActiveSession(sess);syncSession(sess);
    setDoneEx({});
  };
  const finishSession=()=>{
    if(!activeSession)return;
    setFinishingSession(true);
    setTimeout(()=>{
      setWHist(p=>[...p,{id:uid(),date:dk(now),split:activeSession.split,exercises:activeSession.exercises,duration:Date.now()-activeSession.startTime}]);
      setActiveSession(null);syncSession(null);setDoneEx({});setFinishingSession(false);setSessionMinimized(false);
    },1800);
  };
  const cancelSession=()=>setShowCancelConfirm(true);
  const confirmCancel=()=>{setActiveSession(null);syncSession(null);setDoneEx({});setShowCancelConfirm(false);setSessionMinimized(false);};
  const saveWk=()=>{if(!curWkState||savingWk)return;const durMin=parseFloat(manualDuration);const dur=durMin>0?Math.round(durMin*60000):undefined;setWHist(p=>[...p,{id:uid(),date:manualDate||dk(now),split:curWkState.split,exercises:curWkState.exercises,...(dur?{duration:dur}:{})}]);setWkActive(null);setConfetti(true);setSavingWk(true);setTimeout(()=>setSavingWk(false),2200);setTimeout(()=>{setConfetti(false);setCurWkState(p=>({...p,exercises:p.exercises.map(ex=>ex.kind==="cardio"?{name:ex.name,kind:"cardio",distance:0,distUnit:ex.distUnit||"mi",timeMin:0,sets:[]}:({name:ex.name,sets:ex.sets.map(()=>({w:0,r:0}))}))}));setDoneEx({});setManualDuration("");setManualDate(dk(new Date()));},2000);};
  // Save a running/cardio workout: distance + time (min:sec) → wHist entry with type:"cardio".
  const saveCardio=()=>{
    const dist=parseFloat(cardioLog.distance)||0;
    const tMin=parseInt(cardioLog.timeMin)||0, tSec=parseInt(cardioLog.timeSec)||0;
    const totalMin=tMin+tSec/60;
    if(dist<=0&&totalMin<=0)return;
    setWHist(p=>[...p,{id:uid(),date:manualDate||dk(now),split:gSplit,type:"cardio",distance:dist,distUnit:cardioLog.distUnit,timeMin:Math.round(totalMin*100)/100,...(totalMin>0?{duration:Math.round(totalMin*60000)}:{})}]);
    setConfetti(true);
    setTimeout(()=>{setConfetti(false);setCardioLog({distance:"",distUnit:cardioLog.distUnit,timeMin:"",timeSec:""});setManualDate(dk(new Date()));},2000);
  };
  // Pace string from distance + minutes, e.g. "8:30 /mi"
  const paceStr=(dist,totalMin,unit)=>{if(!dist||!totalMin)return"—";const p=totalMin/dist;const m=Math.floor(p);const s=Math.round((p-m)*60);return `${m}:${String(s).padStart(2,"0")} /${unit}`;};
  // Pre-fill the current draft with the most recent logged workout of this split — weights/reps and all,
  // so a repeat session is one tap to load, then edit. (User then hits Save to log it as a new entry.)
  const duplicateLastWorkout=()=>{
    if(!gSplit)return;
    const last=[...wHist].filter(h=>h.split===gSplit&&h.type!=="cardio"&&h.exercises).sort((a,b)=>pd(b.date)-pd(a.date))[0];
    if(!last){setSaveError&&setSaveError("No previous "+gSplit+" workout to duplicate");return;}
    setCurWkState({split:gSplit,exercises:last.exercises.map(ex=>({name:ex.name,sets:ex.sets.map(s=>({...s}))}))});
    setManualDate(dk(new Date()));setDoneEx({});
  };
  // Rename a workout template. Migrates past workout history to the new name so nothing is lost.
  const renameSplit=(oldKey,rawName)=>{
    const newKey=(rawName||"").trim().toLowerCase();
    setRenameSplitVal(null);
    if(!newKey||newKey===oldKey)return;
    if(splits[newKey]){setSaveError&&setSaveError("A workout named that already exists.");return;}
    setSplits(p=>{const n={};Object.entries(p).forEach(([k,v])=>{n[k===oldKey?newKey:k]=v;});return n;});
    setWHist(p=>p.map(w=>w.split===oldKey?{...w,split:newKey}:w));
    if(curWkState&&curWkState.split===oldKey)setCurWkState(p=>({...p,split:newKey}));
    if(activeSession&&activeSession.split===oldKey)setActiveSession(p=>({...p,split:newKey}));
    if(gSplit===oldKey)setGSplit(newKey);
    setSplitOrder(o=>o.map(k=>k===oldKey?newKey:k));
  };
  const lastSess=useMemo(()=>{const k=activeSession?activeSession.split:gSplit;return k?wHist.filter(h=>h.split===k).sort((a,b)=>pd(b.date)-pd(a.date))[0]||null:null;},[wHist,gSplit,activeSession]);
  // Format stopwatch
  const sessionElapsed=activeSession?Math.floor((Date.now()-activeSession.startTime)/1000):0;

  /* ─── HEALTH: Diet helpers ─── */
  /* ═══ DIET v2 helpers ═══ */
  // Nutrient badge (consistent circular identity used everywhere).
  const nutBadge=(id,size)=>{const s=size||30;const n=NUT_BY_ID[id];return(<span style={{width:s,height:s,borderRadius:8,flexShrink:0,background:(n?n.color:C.accent)+"26",color:n?n.color:C.accent,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:s<=24?9:10.5,fontWeight:800,fontFamily:FN.b,letterSpacing:"-0.02em"}}>{n?n.short:"?"}</span>);};
  const dietInp={width:"100%",boxSizing:"border-box",background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:10,padding:"11px 12px",color:C.text,fontSize:14,fontFamily:FN.b,outline:"none"};
  // contribution of ONE log entry to a nutrient = snapshot per-serving value × quantity
  const entryTotal=(e,id)=>{const v=e.nutr&&e.nutr[id];return(v===null||v===undefined?0:v)*(+e.qty||0);};
  // entries for the currently-selected date, grouped by meal
  const dietDayByMeal=useMemo(()=>{const m={breakfast:[],lunch:[],dinner:[],snacks:[]};dietLog.forEach(e=>{if(e.date===dietDate&&m[e.meal])m[e.meal].push(e);});Object.values(m).forEach(a=>a.sort((x,y)=>(x.t||0)-(y.t||0)));return m;},[dietLog,dietDate]);
  // daily totals for the selected date (only nutrients actually recorded contribute)
  const dietDayTotals=useMemo(()=>{const t={};dietLog.forEach(e=>{if(e.date!==dietDate)return;Object.keys(e.nutr||{}).forEach(k=>{const v=e.nutr[k];if(v===null||v===undefined)return;t[k]=(t[k]||0)+v*(+e.qty||0);});});return t;},[dietLog,dietDate]);
  // library mutations
  const dietSaveFood=(item)=>setFoodLib(prev=>{const i=prev.findIndex(f=>f.id===item.id);if(i<0)return[...prev,item];const c=[...prev];c[i]={...item,updatedAt:Date.now()};return c;});
  const dietDeleteFood=(id)=>setFoodLib(prev=>prev.filter(f=>f.id!==id));
  const dietDuplicateFood=(id)=>{const src=foodLib.find(f=>f.id===id);if(!src)return null;const copy={...JSON.parse(JSON.stringify(src)),id:uid(),name:(src.name||"Food")+" (copy)",seeded:false,createdAt:Date.now(),updatedAt:Date.now()};setFoodLib(prev=>[...prev,copy]);return copy;};
  // illustration resolution + render
  const illoForFood=(f)=>{if(!f)return"plate";if(f.illo)return f.illo;let extra="";if(f.kind==="recipe"&&f.ingredients)extra=f.ingredients.map(i=>{const g=foodLib.find(x=>x.id===i.foodId);return g?g.name:"";}).join(" ");return illoKey(f.name,extra);};
  const illoEl=(key,size)=>{const s=size||38;return(<span style={{width:s,height:s,flexShrink:0,display:"inline-flex",lineHeight:0}}>{(ILLO[key]||ILLO.plate)(s)}</span>);};
  // dedupe helper: find an existing library food matching a normalized name (+brand)
  const findFoodByIdentity=(name,brand)=>{const nn=(name||"").trim().toLowerCase();const bb=(brand||"").trim().toLowerCase();return foodLib.find(f=>f.kind!=="recipe"&&f.name.trim().toLowerCase()===nn&&(f.brand||"").trim().toLowerCase()===bb);};
  // logging (snapshots nutrients at log time so later edits to the library don't rewrite history)
  const dietLogFood=(resolved,meal,qty)=>{const q=+qty||1;const entry={id:uid(),date:dietDate,meal,srcId:resolved.id||null,srcKind:resolved.kind||"food",name:resolved.name,brand:resolved.brand||"",servingLabel:resolved.servingLabel,servingGrams:resolved.servingGrams,qty:q,nutr:{...resolved.nutr},illo:resolved.illo||illoKey(resolved.name),t:Date.now()};setDietLog(prev=>[...prev,entry]);};
  const dietUpdEntry=(id,patch)=>setDietLog(prev=>prev.map(e=>e.id===id?{...e,...patch}:e));
  const dietDelEntry=(id)=>setDietLog(prev=>prev.filter(e=>e.id!==id));
  const dietLogWater=(ml,meal)=>{const entry={id:uid(),date:dietDate,meal:meal||"snacks",srcId:null,srcKind:"water",name:"Water",brand:"",servingLabel:ml+" ml",servingGrams:ml,qty:1,nutr:{water:ml},illo:"water",t:Date.now()};setDietLog(prev=>[...prev,entry]);};
  // recent + search over the library
  const dietRecentFoods=useMemo(()=>{const seen=new Set(),out=[];[...dietLog].sort((a,b)=>(b.t||0)-(a.t||0)).forEach(e=>{if(e.srcId&&!seen.has(e.srcId)){seen.add(e.srcId);const f=foodLib.find(x=>x.id===e.srcId);if(f)out.push(f);}});return out.slice(0,8);},[dietLog,foodLib]);
  // Per-meal food memory: foods most frequently logged under a given meal (breakfast/lunch/dinner/snacks), ranked by count then recency.
  const dietMealFoods=(meal)=>{if(!meal)return[];const score={},last={};dietLog.forEach(e=>{if(e.meal!==meal||!e.srcId)return;score[e.srcId]=(score[e.srcId]||0)+1;last[e.srcId]=Math.max(last[e.srcId]||0,e.t||0);});return Object.keys(score).map(id=>{const f=foodLib.find(x=>x.id===id);return f?{...f,_count:score[id],_last:last[id]}:null;}).filter(Boolean).sort((a,b)=>b._count-a._count||b._last-a._last).slice(0,12);};
  const dietLibMatches=useMemo(()=>{const q=libSearch.trim().toLowerCase();let list=foodLib;if(libBottom==="drinks")list=foodLib.filter(f=>f.category==="drink");else if(libFilter==="recipe")list=foodLib.filter(f=>f.kind==="recipe");else if(libFilter==="food")list=foodLib.filter(f=>f.kind!=="recipe");if(!q)return list;return list.filter(f=>f.name.toLowerCase().includes(q)||(f.brand||"").toLowerCase().includes(q));},[foodLib,libSearch,libBottom,libFilter]);
  // ── Analytics: day-key range ending today (no future), per-day totals, averages over days ACTUALLY recorded ──
  const dietRangeKeys=useMemo(()=>{const n=dietAnalyticsRange*7;const arr=[];const base=new Date();base.setHours(0,0,0,0);for(let i=0;i<n;i++){const d=new Date(base);d.setDate(d.getDate()-i);arr.push(dk(d));}return arr;},[dietAnalyticsRange]);
  const dietRangeData=useMemo(()=>{const keySet=new Set(dietRangeKeys);const byDay={};dietLog.forEach(e=>{if(!keySet.has(e.date))return;const day=byDay[e.date]||(byDay[e.date]={});Object.keys(e.nutr||{}).forEach(k=>{const v=e.nutr[k];if(v===null||v===undefined)return;day[k]=(day[k]||0)+v*(+e.qty||0);});});return byDay;},[dietLog,dietRangeKeys]);
  const dietLoggedDays=useMemo(()=>Object.keys(dietRangeData).length,[dietRangeData]);
  const dietAvg=(id)=>{const vals=Object.values(dietRangeData).filter(d=>d[id]!==undefined);if(!vals.length)return{avg:null,n:0};return{avg:vals.reduce((s,d)=>s+d[id],0)/vals.length,n:vals.length};};
  const dietTrendSeries=useMemo(()=>{const keys=[...dietRangeKeys].reverse();return keys.map(k=>{const d=dietRangeData[k];const v=d&&d[dietTrendVar]!==undefined?d[dietTrendVar]:null;const dt=pd(k);return{day:`${dt.getMonth()+1}/${dt.getDate()}`,date:k,v:v===null?null:Math.round(v*10)/10};});},[dietRangeKeys,dietRangeData,dietTrendVar]);
  const dietTrendMax=useMemo(()=>{let mx=0;dietTrendSeries.forEach(p=>{if(p.v!==null&&p.v>mx)mx=p.v;});const tg=dietTargets[dietTrendVar];if(tg>mx)mx=tg;return mx;},[dietTrendSeries,dietTargets,dietTrendVar]);
  // Build editor drafts (strings for inputs; blank = not provided).
  const makeFoodDraft=(f)=>{const nutr={};if(f&&f.nutr)Object.keys(f.nutr).forEach(k=>{nutr[k]=String(f.nutr[k]);});return{mode:"food",id:f?f.id:null,name:f?f.name:"",brand:f?(f.brand||""):"",category:f?(f.category||"food"):"food",serving:{label:f?((f.serving||{}).label||""):"",grams:f?String((f.serving||{}).grams||""):""},nutr,expand:{0:true},createdAt:f?f.createdAt:null};};
  const makeIngDraft=()=>({name:"",brand:"",serving:{label:"",grams:""},amount:"",nutr:{},expand:{0:true}});
  // ── Nutrition-label scanner: lazy-load OCR, run it, open the New Food form prefilled ──
  const loadTesseract=()=>new Promise((res,rej)=>{if(typeof window!=="undefined"&&window.Tesseract)return res(window.Tesseract);if(typeof document==="undefined")return rej(new Error("no-doc"));
    const urls=["https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js","https://unpkg.com/tesseract.js@5/dist/tesseract.min.js"];
    const tryLoad=i=>{if(i>=urls.length)return rej(new Error("Couldn't load the scanner. Check your connection and try again."));const sc=document.createElement("script");sc.src=urls[i];sc.async=true;sc.onload=()=>window.Tesseract?res(window.Tesseract):tryLoad(i+1);sc.onerror=()=>tryLoad(i+1);document.head.appendChild(sc);};
    tryLoad(0);});
  const scanOpenResult=(parsed,img,meal,text)=>{const nutr={};Object.keys(parsed.nutr||{}).forEach(k=>{nutr[k]=String(parsed.nutr[k]);});setFoodEditor({mode:"food",id:null,name:"",brand:"",category:"food",serving:{label:parsed.serving.label||"",grams:(parsed.serving.grams!==""&&parsed.serving.grams!=null)?String(parsed.serving.grams):""},nutr,expand:{0:true,1:Object.keys(nutr).some(k=>NUT_BY_ID[k]&&NUT_BY_ID[k].group===1)},createdAt:null,scanImage:img,scanText:text||"",_meal:meal||null});setScanner(null);};
  const scanRunOcr=async(img,meal)=>{setScanner(s=>({...(s||{}),phase:"processing",image:img,meal:meal,progress:0,error:""}));try{
    const T=await loadTesseract();
    const proc=await preprocessForOCR(img).catch(()=>img);
    const logger=m=>{if(!m)return;setScanner(s=>{if(!s||s.phase!=="processing")return s;const st=(m.status||"");const prog=Math.round((m.progress||0)*100);const msg=/recogn/i.test(st)?"Reading the label":/(load|init|download|fetch)/i.test(st)?"Preparing scanner (first run downloads the engine)":s.statusMsg;return{...s,progress:prog,statusMsg:msg};});};
    let text="";
    if(T.createWorker){
      const worker=await T.createWorker("eng",1,{logger});
      try{try{await worker.setParameters({tessedit_pageseg_mode:"6",preserve_interword_spaces:"1"});}catch(e){}const rr=await worker.recognize(proc);text=(rr&&rr.data&&rr.data.text)||"";}
      finally{try{await worker.terminate();}catch(e){}}
    }else{const rr=await T.recognize(proc,"eng",{logger});text=(rr&&rr.data&&rr.data.text)||"";}
    const parsed=parseNutritionLabel(text);
    const found=Object.keys(parsed.nutr||{}).length;
    if(found===0&&!parsed.serving.grams){setScanner(s=>({...(s||{}),phase:"error",image:img,error:"Nothing readable was found on that image.",scanText:text}));return;}
    scanOpenResult(parsed,img,meal,text);
  }catch(e){setScanner(s=>({...(s||{}),phase:"error",image:img,error:String((e&&e.message)||e)}));}};
  useEffect(()=>{
    if(!(scanner&&scanner.phase==="camera"))return;
    let cancelled=false;
    (async()=>{try{
      if(typeof navigator==="undefined"||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){setScanner(s=>s?{...s,phase:"nocam"}:s);return;}
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}}});
      if(cancelled){stream.getTracks().forEach(t=>t.stop());return;}
      scanStreamRef.current=stream;
      if(scanVideoRef.current){scanVideoRef.current.srcObject=stream;const pr=scanVideoRef.current.play();if(pr&&pr.catch)pr.catch(()=>{});}
    }catch(e){setScanner(s=>s?{...s,phase:"nocam",error:String((e&&e.message)||e)}:s);}})();
    return()=>{cancelled=true;if(scanStreamRef.current){scanStreamRef.current.getTracks().forEach(t=>t.stop());scanStreamRef.current=null;}};
  },[scanner&&scanner.phase]);
  const makeRecipeDraft=(f)=>({mode:"recipe",id:f?f.id:null,name:f?f.name:"",brand:f?(f.brand||""):"",ingredients:f&&f.ingredients?f.ingredients.map(i=>({foodId:i.foodId,grams:String(i.grams)})):[{foodId:"",grams:""}],servings:f?String(f.servings||1):"1",cookedWeight:f&&f.cookedWeight?String(f.cookedWeight):"",servingLabel:f?(f.servingLabel||"serving"):"serving",createdAt:f?f.createdAt:null});
  const dietDay=diet[dietDate]||{calories:0,protein:0,carbs:0,fat:0,water:0};
  const setDietMetric=(key,val)=>setDiet(p=>({...p,[dietDate]:{calories:0,protein:0,carbs:0,fat:0,water:0,...(p[dietDate]||{}),[key]:Math.max(0,val)}}));
  const addDietMetric=(key,delta)=>setDietMetric(key,(dietDay[key]||0)+delta);
  // Resolve whichever unit the user typed into grams — the single source of truth for scaling.
  // Gram mode: the number as typed. Serving mode: servings x grams-per-serving.
  const dietAddGrams=(a)=>{
    if(!a)return 0;
    if(a.unit==="srv"){
      const n=parseFloat(a.servings)||0, per=parseFloat(a.servingSize)||0;
      return n>0&&per>0?Math.round(n*per*10)/10:0;
    }
    return parseFloat(a.grams)||0;
  };
  const commitDietAdd=()=>{
    const cals=parseFloat(dietAdd.calories)||0,p=parseFloat(dietAdd.protein)||0,c=parseFloat(dietAdd.carbs)||0,f=parseFloat(dietAdd.fat)||0;
    // Serving mode: N servings x grams-per-serving. Gram mode: grams as typed.
    const grams=dietAddGrams(dietAdd);
    if(cals===0&&p===0&&c===0&&f===0)return; // nothing to log
    const name=(dietAdd.name||"").trim()||"Quick add";
    const entry={id:uid(),name,grams,calories:cals,protein:p,carbs:c,fat:f,t:Date.now()};
    setDiet(prev=>{
      const cur=prev[dietDate]||{calories:0,protein:0,carbs:0,fat:0,water:0};
      return{...prev,[dietDate]:{...cur,calories:Math.max(0,(cur.calories||0)+cals),protein:Math.max(0,(cur.protein||0)+p),carbs:Math.max(0,(cur.carbs||0)+c),fat:Math.max(0,(cur.fat||0)+f),entries:[...(cur.entries||[]),entry]}};
    });
    // Save to personal food database (dedupe by name; keep the first serving as the per-gram reference)
    if(grams>0&&name!=="Quick add"){
      const srvSize=parseFloat(dietAdd.servingSize)||(dietAdd.unit==="srv"?grams/Math.max(1,parseFloat(dietAdd.servings)||1):0);
      const srvLabel=(dietAdd.servingLabel||"serving").trim()||"serving";
      setFoodDB(prev=>prev.find(x=>x.name.toLowerCase()===name.toLowerCase())?prev:[...prev,{id:uid(),name,grams,calories:cals,protein:p,carbs:c,fat:f,createdAt:Date.now(),tags:[],
        ...(srvSize>0?{servingSize:Math.round(srvSize*10)/10,servingLabel:srvLabel}:{})}]);
    }
    setDietAdd({name:"",grams:"",calories:"",protein:"",carbs:"",fat:"",unit:dietAdd.unit,servings:"",servingSize:"",servingLabel:"serving"});
  };
  // Update a diet-add field; when the name matches a saved food, auto-scale macros off the
  // EFFECTIVE grams (typed grams, or servings x grams-per-serving).
  const onDietField=(field,value)=>setDietAdd(prev=>{
    const next={...prev,[field]:value};
    const match=foodDB.find(x=>x.name.toLowerCase()===(next.name||"").trim().toLowerCase());
    // Picking a saved food adopts its serving definition so "2 servings" means something.
    if(field==="name"&&match){
      if(match.servingSize>0){next.servingSize=String(match.servingSize);next.servingLabel=match.servingLabel||"serving";}
      else if(match.grams>0&&!next.servingSize){next.servingSize=String(match.grams);next.servingLabel=match.servingLabel||"serving";}
    }
    if(["name","grams","unit","servings","servingSize"].includes(field)){
      const g=dietAddGrams(next);
      if(match&&match.grams>0&&g>0){const s=k=>String(Math.round((match[k]/match.grams)*g*10)/10);next.calories=s("calories");next.protein=s("protein");next.carbs=s("carbs");next.fat=s("fat");}
    }
    return next;
  });
  const deleteFood=(id)=>setFoodDB(prev=>prev.filter(x=>x.id!==id));
  const duplicateFood=(food)=>{const copy={...food,id:uid(),name:`${food.name} (copy)`,createdAt:Date.now(),tags:[...(food.tags||[])]};setFoodDB(prev=>[...prev,copy]);openEditFood(copy);};
  const openEditFood=(f)=>setEditFood({id:f.id,name:f.name,grams:String(f.grams),calories:String(f.calories),protein:String(f.protein),carbs:String(f.carbs),fat:String(f.fat),tagsStr:(f.tags||[]).join(", ")});
  const saveEditFood=(edited)=>{const tags=(edited.tagsStr||"").split(",").map(t=>t.trim()).filter(Boolean);setFoodDB(prev=>prev.map(f=>f.id===edited.id?{...f,name:(edited.name||"").trim()||f.name,grams:parseFloat(edited.grams)||f.grams,calories:parseFloat(edited.calories)||0,protein:parseFloat(edited.protein)||0,carbs:parseFloat(edited.carbs)||0,fat:parseFloat(edited.fat)||0,tags}:f));setEditFood(null);};
  // Per-food usage statistics derived from every logged entry.
  const foodStats=useMemo(()=>{const s={};Object.values(diet).forEach(day=>{(day.entries||[]).forEach(e=>{const key=(e.name||"").toLowerCase();if(!s[key])s[key]={count:0,last:0,first:Infinity,gramsSum:0,gramsMax:0,calSum:0,logs:[]};const o=s[key];o.count++;o.last=Math.max(o.last,e.t||0);if(e.t)o.first=Math.min(o.first,e.t);o.gramsSum+=e.grams||0;o.gramsMax=Math.max(o.gramsMax,e.grams||0);o.calSum+=e.calories||0;o.logs.push({t:e.t||0,grams:e.grams||0,calories:e.calories||0});});});Object.values(s).forEach(o=>{o.avgServing=o.count?Math.round(o.gramsSum/o.count):0;o.avgCal=o.count?Math.round(o.calSum/o.count):0;o.logs.sort((a,b)=>b.t-a.t);});return s;},[diet]);
  const statFor=(name)=>foodStats[(name||"").toLowerCase()]||null;
  const typicalServing=(food)=>{const st=statFor(food.name);return st&&st.avgServing>0?st.avgServing:food.grams;};
  const toggleFav=(id)=>setFavFoods(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);
  const logFoodScaled=(food,gramsRaw)=>{const g=parseFloat(gramsRaw)||food.grams||0;if(g<=0)return;const r=food.grams>0?g/food.grams:1;const rnd=(n,d=0)=>{const m=Math.pow(10,d);return Math.round(n*m)/m;};const cal=rnd(food.calories*r),p=rnd(food.protein*r,1),c=rnd(food.carbs*r,1),f=rnd(food.fat*r,1);const entry={id:uid(),name:food.name,grams:g,calories:cal,protein:p,carbs:c,fat:f,t:Date.now()};setDiet(prev=>{const cur=prev[dietDate]||{calories:0,protein:0,carbs:0,fat:0,water:0};return{...prev,[dietDate]:{...cur,calories:Math.max(0,(cur.calories||0)+cal),protein:Math.max(0,(cur.protein||0)+p),carbs:Math.max(0,(cur.carbs||0)+c),fat:Math.max(0,(cur.fat||0)+f),entries:[...(cur.entries||[]),entry]}};});setPickFood(null);setPickGrams("");setDietSearch("");};
  const findFood=(rawName)=>{const n=(rawName||"").trim().toLowerCase();if(!n)return null;return foodDB.find(f=>f.name.toLowerCase()===n)||foodDB.find(f=>f.name.toLowerCase().startsWith(n))||foodDB.find(f=>f.name.toLowerCase().includes(n))||foodDB.find(f=>(f.tags||[]).some(t=>t.toLowerCase()===n));};
  // ── Meals (reusable) ──
  const scaleFood=(food,grams)=>{const g=parseFloat(grams)||food.grams||0;const r=food.grams>0?g/food.grams:1;const rnd=(n,d=0)=>{const m=Math.pow(10,d);return Math.round(n*m)/m;};return{name:food.name,grams:g,calories:rnd(food.calories*r),protein:rnd(food.protein*r,1),carbs:rnd(food.carbs*r,1),fat:rnd(food.fat*r,1)};};
  const addFoodToMeal=(food)=>setMealBuilder(p=>p?{...p,items:[...p.items,scaleFood(food,typicalServing(food))]}:p);
  const removeMealItem=(idx)=>setMealBuilder(p=>p?{...p,items:p.items.filter((_,i)=>i!==idx)}:p);
  const setMealItemGrams=(idx,grams)=>setMealBuilder(p=>{if(!p)return p;const items=p.items.map((it,i)=>{if(i!==idx)return it;const food=findFood(it.name)||{grams:it.grams,calories:it.calories,protein:it.protein,carbs:it.carbs,fat:it.fat,name:it.name};const per=food.grams>0?food.grams:it.grams;const base=findFood(it.name)||{...it,grams:per};return scaleFood(base,grams);});return{...p,items};});
  const saveMeal=()=>{const b=mealBuilder;if(!b||!b.name.trim()||b.items.length===0){setMealBuilder(null);return;}setMeals(prev=>{if(b.id)return prev.map(m=>m.id===b.id?{...m,name:b.name.trim(),items:b.items}:m);return[...prev,{id:uid(),name:b.name.trim(),items:b.items,createdAt:Date.now()}];});setMealBuilder(null);setMealSearch("");};
  const deleteMeal=(id)=>setMeals(prev=>prev.filter(m=>m.id!==id));
  const mealTotals=(m)=>(m.items||[]).reduce((s,it)=>({calories:s.calories+(it.calories||0),protein:s.protein+(it.protein||0),carbs:s.carbs+(it.carbs||0),fat:s.fat+(it.fat||0),grams:s.grams+(it.grams||0)}),{calories:0,protein:0,carbs:0,fat:0,grams:0});
  const logMeal=(m)=>{const t=mealTotals(m);const entry={id:uid(),name:m.name,grams:Math.round(t.grams),calories:Math.round(t.calories),protein:Math.round(t.protein*10)/10,carbs:Math.round(t.carbs*10)/10,fat:Math.round(t.fat*10)/10,t:Date.now(),mealId:m.id};setDiet(prev=>{const cur=prev[dietDate]||{calories:0,protein:0,carbs:0,fat:0,water:0};return{...prev,[dietDate]:{...cur,calories:(cur.calories||0)+entry.calories,protein:(cur.protein||0)+entry.protein,carbs:(cur.carbs||0)+entry.carbs,fat:(cur.fat||0)+entry.fat,entries:[...(cur.entries||[]),entry]}};});};
  // ── One-click repeat: re-log a meal-group from a previous day onto the selected day ──
  const mealOfTime=t=>{const h=new Date(t||Date.now()).getHours();return h<11?"Breakfast":h<16?"Lunch":h<21?"Dinner":"Snack";};
  const yesterdayMeals=useMemo(()=>{const y=pd(dietDate);y.setDate(y.getDate()-1);const yk=dk(y);const ents=(diet[yk]||{}).entries||[];const g={};ents.forEach(e=>{(g[mealOfTime(e.t)]=g[mealOfTime(e.t)]||[]).push(e);});return g;},[diet,dietDate]);
  const repeatMealGroup=(items)=>{const add=items.reduce((s,e)=>({calories:s.calories+(e.calories||0),protein:s.protein+(e.protein||0),carbs:s.carbs+(e.carbs||0),fat:s.fat+(e.fat||0)}),{calories:0,protein:0,carbs:0,fat:0});const now2=Date.now();const cloned=items.map((e,i)=>({...e,id:uid(),t:now2+i}));setDiet(prev=>{const cur=prev[dietDate]||{calories:0,protein:0,carbs:0,fat:0,water:0};return{...prev,[dietDate]:{...cur,calories:(cur.calories||0)+add.calories,protein:(cur.protein||0)+add.protein,carbs:(cur.carbs||0)+add.carbs,fat:(cur.fat||0)+add.fat,entries:[...(cur.entries||[]),...cloned]}};});};
  // Quick Add: parse lines like "Chicken 220" (one per line) and log each against the food database.
  const commitQuickLog=()=>{
    const lines=(quickLog||"").split("\n").map(l=>l.trim()).filter(Boolean);
    if(!lines.length)return;
    const unmatched=[];let logged=0;
    lines.forEach(line=>{
      const gm=line.match(/\s(\d+(?:\.\d+)?)\s*g?$/i);
      let grams=null,name=line;
      if(gm){grams=parseFloat(gm[1]);name=line.slice(0,gm.index).trim();}
      const food=findFood(name);
      if(food){logFoodScaled(food,grams||typicalServing(food));logged++;}
      else unmatched.push(name);
    });
    if(unmatched.length)setQuickLogMsg(`Not in your database yet: ${unmatched.join(", ")}. Add ${unmatched.length>1?"them":"it"} below first, then quick-add.`);
    else setQuickLogMsg("");
    if(logged>0&&!unmatched.length)setQuickLog("");
  };
  const dietFoodList=useMemo(()=>{const q=dietSearch.trim().toLowerCase();const matchQ=f=>f.name.toLowerCase().includes(q)||(f.tags||[]).some(t=>t.toLowerCase().includes(q));if(q)return foodDB.filter(matchQ);if(dietFoodTab==="favorites")return foodDB.filter(f=>favFoods.includes(f.id));if(dietFoodTab==="frequent")return[...foodDB].filter(f=>statFor(f.name)).sort((a,b)=>(statFor(b.name)?.count||0)-(statFor(a.name)?.count||0));return[...foodDB].sort((a,b)=>(statFor(b.name)?.last||0)-(statFor(a.name)?.last||0));},[foodDB,dietSearch,dietFoodTab,favFoods,foodStats]);
  // Weekly nutrition report + consistency
  const dietInsights=useMemo(()=>{const days=[];for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()-i);const day=diet[dk(d)];if(day)days.push({day});}const logged=days.filter(x=>((x.day.calories||0)+(x.day.protein||0))>0);const n=logged.length||1;const sum=f=>logged.reduce((s,x)=>s+(x.day[f]||0),0);const avg={calories:Math.round(sum("calories")/n),protein:Math.round(sum("protein")/n),carbs:Math.round(sum("carbs")/n),fat:Math.round(sum("fat")/n),water:Math.round(sum("water")/n)};const g=dietGoals;const proteinHit=logged.filter(x=>(x.day.protein||0)>=(g.protein||0)*0.95).length;const calWithin=logged.filter(x=>{const c=x.day.calories||0;return c>=(g.calories||0)*0.85&&c<=(g.calories||0)*1.1;}).length;const waterHit=logged.filter(x=>(x.day.water||0)>=(g.water||0)*0.95).length;const consistency=logged.length?Math.round((proteinHit+calWithin+waterHit)/(logged.length*3)*100):0;let hi=null,lo=null;logged.forEach(x=>{if(!hi||(x.day.calories||0)>hi.day.calories)hi=x;if(!lo||(x.day.calories||0)<lo.day.calories)lo=x;});const fc={};days.forEach(x=>(x.day.entries||[]).forEach(e=>{fc[e.name]=(fc[e.name]||0)+1;}));const mostLogged=Object.entries(fc).sort((a,b)=>b[1]-a[1]).slice(0,3);return{loggedCount:logged.length,avg,consistency,proteinHit,calWithin,waterHit,hi,lo,mostLogged};},[diet,dietGoals]);
  const foodTrends=useMemo(()=>{const now2=Date.now(),m30=now2-30*864e5,m60=now2-60*864e5;const cur={},prev={};Object.values(diet).forEach(day=>(day.entries||[]).forEach(e=>{if(!e.t)return;if(e.t>=m30)cur[e.name]=(cur[e.name]||0)+1;else if(e.t>=m60)prev[e.name]=(prev[e.name]||0)+1;}));const names=new Set([...Object.keys(cur),...Object.keys(prev)]);const trends=[];names.forEach(nm=>{const c=cur[nm]||0,p=prev[nm]||0;if(c+p<3)return;const pct=p>0?Math.round((c-p)/p*100):(c>0?100:0);if(pct!==0)trends.push({name:nm,pct});});trends.sort((a,b)=>Math.abs(b.pct)-Math.abs(a.pct));return trends.slice(0,4);},[diet]);
  const deleteDietEntry=(id)=>{
    setDiet(prev=>{
      const cur=prev[dietDate];if(!cur||!cur.entries)return prev;
      const e=cur.entries.find(x=>x.id===id);if(!e)return prev;
      return{...prev,[dietDate]:{...cur,calories:Math.max(0,(cur.calories||0)-(e.calories||0)),protein:Math.max(0,(cur.protein||0)-(e.protein||0)),carbs:Math.max(0,(cur.carbs||0)-(e.carbs||0)),fat:Math.max(0,(cur.fat||0)-(e.fat||0)),entries:cur.entries.filter(x=>x.id!==id)}};
    });
  };
  // Reorder the day's focus tasks (active ones first, in new order; completed kept after).
  const reorderFocus=(ids)=>setFocusByDate(prev=>{
    const list=prev[vk]||[];const idSet=new Set(ids);const byId={};list.forEach(t=>{byId[t.id]=t;});
    const q=ids.map(id=>byId[id]).filter(Boolean);let qi=0;
    // Reorder only the tasks in `ids`, in-place — everything else (other section, completed) keeps its slot.
    return{...prev,[vk]:list.map(t=>idSet.has(t.id)?(q[qi++]||t):t)};
  });

  /* ─── HEALTH: Strength progression — per exercise, max weight per day ─── */
  // ── Exercise types: external weight / bodyweight variants / time-based (defined before charts use them) ──
  const getMeta=(name)=>({mode:"weight",wtype:"ext",timeFmt:"ms",...(exMeta[(name||"").toLowerCase()]||{})});
  const setMetaFor=(name,patch)=>setExMeta(p=>{const k=(name||"").toLowerCase();return{...p,[k]:{mode:"weight",wtype:"ext",timeFmt:"ms",...(p[k]||{}),...patch}};});
  const latestBW=()=>bwLog.length?bwLog[bwLog.length-1].weight:0;
  const effLoad=(s,meta)=>{const bw=latestBW(),w=s.w||0;switch(meta.wtype){case"bw":return bw;case"bwplus":return bw+w;case"bwminus":return Math.max(0,bw-w);default:return w;}};
  const exMetric=(ex)=>{const meta=getMeta(ex.name);const sets=ex.sets||[];return meta.mode==="time"?Math.max(0,...sets.map(s=>s.sec||0)):Math.max(0,...sets.map(s=>effLoad(s,meta)));};
  const strengthData=useMemo(()=>{
    const exSet=new Set();const byDate={};
    // Every exercise you've put into ANY split becomes a tracked line — even before it's logged,
    // it shows up in the legend/filter. Finishing a workout then fills that line with data points.
    Object.values(splits).forEach(list=>(list||[]).forEach(name=>exSet.add(name)));
    // In-progress exercises (current draft / active session) count too, so a just-typed exercise appears.
    (curWkState?.exercises||[]).forEach(ex=>exSet.add(ex.name));
    (activeSession?.exercises||[]).forEach(ex=>exSet.add(ex.name));
    wHist.forEach(w=>{
      (w.exercises||[]).forEach(ex=>{
        const mx=exMetric(ex);
        exSet.add(ex.name);
        if(mx>0){byDate[w.date]=byDate[w.date]||{date:w.date};byDate[w.date][ex.name]=Math.max(byDate[w.date][ex.name]||0,mx);}
      });
    });
    const rows=Object.values(byDate).sort((a,b)=>pd(a.date)-pd(b.date)).map(r=>({...r,label:fd(r.date)}));
    return{exercises:[...exSet],rows};
  },[wHist,splits,curWkState,activeSession,exMeta,bwLog]);
  const strRows=useMemo(()=>{
    if(strRange==="all")return strengthData.rows;
    const cut=new Date(Date.now()-parseInt(strRange)*86400000);
    return strengthData.rows.filter(r=>pd(r.date)>=cut);
  },[strengthData,strRange]);
  const strShownEx=strExSel||strengthData.exercises;

  /* ─── Per-exercise progression stats for the organized cards view ─── */
  // ── Per-split exercise progression ── for Progress → <Split>. For each exercise in the split,
  // build a per-workout series using the heaviest completed working set's weight AND its reps
  // (consistent representative value per spec §5C). Keeps weight & reps as separate series.
  const splitExerciseSeries=useMemo(()=>{
    const out={}; // exName -> [{date,label,weight,reps,e1rm}]
    wHist.forEach(w=>{
      if(w.type==="cardio")return;
      (w.exercises||[]).forEach(ex=>{
        const meta=getMeta(ex.name);if(meta.mode==="time")return;
        const sets=ex.sets||[];if(!sets.length)return;
        // heaviest working set by effective load; tie-break on reps
        let best=null;sets.forEach(s=>{const load=effLoad(s,meta),reps=s.r||0;if(load<=0&&reps<=0)return;if(!best||load>best.load||(load===best.load&&reps>best.reps))best={load,reps};});
        if(!best)return;
        const e1rm=Math.round(best.load*(1+best.reps/30)*10)/10;
        (out[ex.name]=out[ex.name]||[]).push({date:w.date,label:fd(w.date),weight:best.load,reps:best.reps,e1rm});
      });
    });
    Object.keys(out).forEach(n=>out[n].sort((a,b)=>pd(a.date)-pd(b.date)));
    return out;
  },[wHist,exMeta,bwLog]);
  // Progression status for an exercise: improving / stagnating / declining / new (needs ≥2 sessions).
  const exerciseStatus=(name)=>{
    const s=splitExerciseSeries[name]||[];
    if(s.length<2)return{label:s.length?"Logged once":"No data",clr:C.textDim,dir:0};
    // compare recent half vs earlier half on est-1RM (captures weight OR rep progress)
    const mid=Math.floor(s.length/2);
    const earlier=s.slice(0,mid),recent=s.slice(mid);
    const avg=a=>a.reduce((x,y)=>x+y.e1rm,0)/a.length;
    const d=avg(recent)-avg(earlier);
    const pct=avg(earlier)>0?d/avg(earlier)*100:0;
    if(pct>3)return{label:"Improving",clr:"#22C55E",dir:1};
    if(pct<-3)return{label:"Declining",clr:"#E85B5B",dir:-1};
    return{label:"Stagnating",clr:"#E8A33D",dir:0};
  };

  const exerciseStats=useMemo(()=>{
    const cut=strRange==="all"?null:new Date(Date.now()-parseInt(strRange)*86400000);
    const byEx={}; // name -> {dateKey: maxWeight}
    wHist.forEach(w=>{
      if(cut&&pd(w.date)<cut)return;
      (w.exercises||[]).forEach(ex=>{
        const mx=exMetric(ex);
        if(mx>0){byEx[ex.name]=byEx[ex.name]||{};byEx[ex.name][w.date]=Math.max(byEx[ex.name][w.date]||0,mx);}
      });
    });
    // include every split exercise (even with no data yet) + assign each to its split
    const names=new Set();const splitOf={};
    Object.entries(splits).forEach(([sp,list])=>(list||[]).forEach(n=>{names.add(n);if(!splitOf[n])splitOf[n]=sp;}));
    Object.keys(byEx).forEach(n=>names.add(n));
    const stats=[...names].map(name=>{
      const days=byEx[name]||{};
      const series=Object.entries(days).map(([date,weight])=>({date,label:fd(date),weight})).sort((a,b)=>pd(a.date)-pd(b.date));
      const ws=series.map(s=>s.weight);
      const latest=ws.length?ws[ws.length-1]:0,first=ws.length?ws[0]:0,pr=ws.length?Math.max(...ws):0;
      return{name,split:splitOf[name]||"other",series,latest,first,pr,change:latest-first,sessions:series.length};
    });
    // group by split, preserving split order then "other"
    const order=[...Object.keys(splits),"other"];
    const groups=order.map(sp=>({split:sp,items:stats.filter(s=>s.split===sp)})).filter(g=>g.items.length>0);
    return{stats,groups};
  },[wHist,splits,strRange,exMeta,bwLog]);

  // ── Multi-dimensional strength progress ── answers "am I getting stronger?" across
  // weight, reps, volume, estimated 1RM (Epley), and consistency — not just top weight.
  const strengthProgress=useMemo(()=>{
    const cut=strRange==="all"?null:new Date(Date.now()-parseInt(strRange)*86400000);
    // Per exercise, per session: best set by est-1RM, plus session volume.
    const byEx={};
    wHist.forEach(w=>{
      if(cut&&pd(w.date)<cut)return;
      (w.exercises||[]).forEach(ex=>{
        const meta=getMeta(ex.name);if(meta.mode==="time")return; // strength = weighted only
        const sets=ex.sets||[];if(!sets.length)return;
        let vol=0,bestE=0,bestW=0,bestReps=0,topSet=null;
        sets.forEach(s=>{const load=effLoad(s,meta),reps=s.r||0;vol+=load*reps;
          const e=load*(1+reps/30); // Epley 1RM
          if(e>bestE){bestE=e;bestW=load;bestReps=reps;topSet={w:load,r:reps};}});
        if(vol<=0&&bestE<=0)return;
        (byEx[ex.name]=byEx[ex.name]||[]).push({date:w.date,vol:Math.round(vol),e1rm:Math.round(bestE*10)/10,w:bestW,reps:bestReps});
      });
    });
    const exercises=Object.entries(byEx).map(([name,sess])=>{
      sess.sort((a,b)=>pd(a.date)-pd(b.date));
      const first=sess[0],last=sess[sess.length-1];
      const e1rmChange=last.e1rm-first.e1rm;
      const e1rmPct=first.e1rm>0?Math.round(e1rmChange/first.e1rm*100):0;
      const volChange=last.vol-first.vol;
      const volPct=first.vol>0?Math.round(volChange/first.vol*100):0;
      const wChange=last.w-first.w;
      const repChange=last.reps-first.reps;
      const prE=Math.max(...sess.map(s=>s.e1rm));
      const prVol=Math.max(...sess.map(s=>s.vol));
      const improving=e1rmChange>0||volChange>0;
      return{name,sessions:sess,count:sess.length,first,last,e1rmChange:Math.round(e1rmChange*10)/10,e1rmPct,volChange,volPct,wChange,repChange,prE:Math.round(prE*10)/10,prVol,improving};
    }).filter(e=>e.count>=1);
    // Overall strength score: composite of est-1RM improvement, volume improvement, and consistency.
    const withHistory=exercises.filter(e=>e.count>=2);
    let score=0,scoreParts=null;
    if(withHistory.length){
      const avgE1rmPct=withHistory.reduce((a,e)=>a+e.e1rmPct,0)/withHistory.length;
      const avgVolPct=withHistory.reduce((a,e)=>a+e.volPct,0)/withHistory.length;
      const improvingShare=withHistory.filter(e=>e.improving).length/withHistory.length;
      // 30-day training consistency: distinct training days / expected (~3.5/wk over the window)
      const winDays=strRange==="all"?90:parseInt(strRange);
      const cutC=new Date(Date.now()-winDays*86400000);
      const trainDays=new Set(wHist.filter(w=>pd(w.date)>=cutC).map(w=>w.date)).size;
      const expected=Math.max(1,Math.round(winDays/7*3.5));
      const consistency=Math.min(1,trainDays/expected);
      // score 0..100: strength gains (50%) + volume gains (25%) + consistency (25%)
      const strScore=Math.max(0,Math.min(50,25+avgE1rmPct*1.5));
      const volScore=Math.max(0,Math.min(25,12.5+avgVolPct*0.5));
      const conScore=consistency*25;
      score=Math.round(strScore+volScore+conScore);
      scoreParts={avgE1rmPct:Math.round(avgE1rmPct),avgVolPct:Math.round(avgVolPct),improvingShare:Math.round(improvingShare*100),consistency:Math.round(consistency*100),trainDays,expected};
    }
    exercises.sort((a,b)=>b.e1rmPct-a.e1rmPct);
    return{exercises,score,scoreParts,hasData:withHistory.length>0};
  },[wHist,strRange,exMeta,bwLog,splits]);

  /* ─── HEALTH: Nutrition history for the grouped bar chart ─── */
  const nutritionRows=useMemo(()=>{
    const cut=nutriRange==="all"?null:new Date(Date.now()-parseInt(nutriRange)*86400000);
    return Object.entries(diet).map(([date,v])=>({date,label:fd(date),calories:v.calories||0,protein:v.protein||0,carbs:v.carbs||0,fat:v.fat||0,water:v.water||0}))
      .filter(r=>!cut||pd(r.date)>=cut).sort((a,b)=>pd(a.date)-pd(b.date));
  },[diet,nutriRange]);
  const fmtTime=s=>{const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=s%60;return h>0?`${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`:`${m}:${String(sec).padStart(2,"0")}`;};
  const fmtDur=(sec,fmt)=>fmt==="s"?`${sec}s`:fmtTime(sec||0);
  const fmtSet=(s,meta)=>{if(!s)return "—";if(meta.mode==="time")return fmtDur(s.sec||0,meta.timeFmt);const w=s.w||0,r=s.r||0;switch(meta.wtype){case"bw":return `BW×${r}`;case"bwplus":return `BW+${w}×${r}`;case"bwminus":return `BW−${w}×${r}`;default:return `${w}×${r}`;}};
  const WTYPE_LABEL={ext:"External",bw:"Bodyweight",bwplus:"BW + Added",bwminus:"BW − Assist"};
  // ── Sleep Score (Garmin, manual entry) ──
  const sleepFor=(d)=>{const v=sleepLog[dk(d||now)];return typeof v==="number"?v:null;};
  const setSleepFor=(d,v)=>{const k=dk(d||now);const n=(v===""||v==null)?null:Math.max(0,Math.min(100,Math.round(Number(v))));setSleepLog(p=>{const c={...p};if(n==null||isNaN(n))delete c[k];else c[k]=n;return c;});};
  const sleepColor=(v)=>{if(v==null)return C.textDim;const b=SLEEP_BANDS.find(x=>v>=x.min&&v<=x.max);return b?b.color:C.textDim;};
  const sleepBand=(v)=>v==null?"—":v>=90?"Excellent":v>=80?"Good":v>=60?"Fair":"Poor";
  const sleepStats=useMemo(()=>{const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=dk(d);days.push({key:k,label:d.toLocaleDateString("en-US",{weekday:"short"}).slice(0,2),score:typeof sleepLog[k]==="number"?sleepLog[k]:null});}
    const vals=days.filter(x=>x.score!=null).map(x=>x.score);
    const avg=vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length):null;
    const all=Object.values(sleepLog).filter(v=>typeof v==="number");
    const avgAll=all.length?Math.round(all.reduce((a,b)=>a+b,0)/all.length):null;
    const best=vals.length?Math.max(...vals):null,worst=vals.length?Math.min(...vals):null;
    return{days,avg,avgAll,best,worst,logged:vals.length};},[sleepLog,now]);

  // ── Goal planning engine: calendar-aware, auto-redistributing ──
  // Everything here is DERIVED, so it recalculates automatically whenever hours are logged
  // or a day is missed. Nothing to store, nothing to get stale.
  const monthBounds=(d)=>{const s=new Date(d.getFullYear(),d.getMonth(),1);const e=new Date(d.getFullYear(),d.getMonth()+1,0);return{start:s,end:e};};
  const weekEnd=(d)=>{const e=new Date(d);e.setDate(e.getDate()+(6-e.getDay()));e.setHours(23,59,59,999);return e;};
  const daysBetween=(a,b)=>Math.max(0,Math.round((new Date(b.getFullYear(),b.getMonth(),b.getDate())-new Date(a.getFullYear(),a.getMonth(),a.getDate()))/86400000)+1);
  const goalPlan=useMemo(()=>{
    const plans={};
    aspirations.filter(a=>a.goalType==="measurable"&&!a.graduated).forEach(a=>{
      const total=Number(a.totalHours)||0;
      const done=total>0?Math.min(total,goalDone(a)):goalDone(a);
      const remaining=Math.max(0,total-done);
      const pct=total>0?Math.min(100,Math.round(done/total*100)):0;
      // Deadline: explicit, else end of the current month.
      const mEnd=a.deadline?new Date(a.deadline+"T23:59:59"):monthBounds(now).end;
      const daysLeft=Math.max(1,daysBetween(now,mEnd));
      // Days left in THIS week (capped by the deadline) - this is what makes a partial
      // first/last week get a smaller, correct share instead of a naive 1/4 of the total.
      const wEnd=weekEnd(now);
      const effWeekEnd=wEnd<mEnd?wEnd:mEnd;
      const daysLeftThisWeek=Math.max(1,daysBetween(now,effWeekEnd));
      // Proportional split by remaining days => a short week gets proportionally less.
      const thisWeekTarget=Math.round((remaining*(daysLeftThisWeek/daysLeft))*10)/10;
      const perDay=Math.round((remaining/daysLeft)*10)/10;
      const weeksLeft=Math.max(1,Math.ceil(daysLeft/7));
      // Are we on pace? Compare done vs. what we "should" have done by now.
      const mStart=a.created?new Date(a.created+"T00:00:00"):monthBounds(now).start;
      const elapsed=Math.max(1,daysBetween(mStart,now));
      const span=Math.max(1,daysBetween(mStart,mEnd));
      const expected=Math.round((total*(elapsed/span))*10)/10;
      return plans[a.id]={total,done,remaining,pct,daysLeft,weeksLeft,daysLeftThisWeek,thisWeekTarget,perDay,expected,onPace:done>=expected,behindBy:Math.max(0,Math.round((expected-done)*10)/10),deadline:mEnd};
    });
    return plans;
  },[aspirations,now]);
  // ── #4 Auto-generated daily Focus Tasks from goals ──
  // DERIVED (not stored) so they can never drift out of sync or duplicate. Check state
  // lives in `checks`, which already persists per-day.
  const goalFocusTasks=useMemo(()=>{
    const out=[];const tkn=dk(now);
    aspirations.filter(a=>a.goalType==="measurable"&&!a.graduated).forEach(a=>{
      const pl=goalPlan[a.id];
      if(!pl)return;
      // Completed on an earlier day → gone (clean slate). Completed today → stays, shown struck.
      if(a.completedOn&&a.completedOn!==tkn)return;
      if(!a.completedOn&&pl.remaining<=0)return;
      out.push({id:"gt_"+a.id,goalId:a.id,text:a.text,hours:pl.perDay,total:pl.total,done:pl.done,pct:pl.pct,goalComplete:a.completedOn===tkn});
    });
    return out;
  },[aspirations,goalPlan,now]);
  const toggleGoalTask=(t)=>{
    const key=dk(now);
    const on=!!(checks[key]||{})[t.id];
    if(!on){
      flashChecked(t.id);
      // Idempotent: record this day's hours in taskLog[key]. Re-checking the same day overwrites
      // the same key (never adds), so toggling can't inflate progress (fixes the creep bug).
      setAspirations(p=>p.map(a=>{
        if(a.id!==t.goalId)return a;
        // Idempotent per-day record. Completion animation + completedOn are handled centrally by
        // the completion effect, so both measurable and outcome goals animate the same way.
        return{...a,taskLog:{...(a.taskLog||{}),[key]:t.hours},lastProgress:key};
      }));
      logFocusCompletion(1);
    }else{
      // Unchecking deletes exactly this day's recorded hours — returns to the prior value precisely.
      setAspirations(p=>p.map(a=>{if(a.id!==t.goalId)return a;const tl={...(a.taskLog||{})};delete tl[key];return{...a,taskLog:tl};}));
      logFocusCompletion(-1);
    }
    setChecks(p=>({...p,[key]:{...(p[key]||{}),[t.id]:!on}}));
  };
  // ── #1/#7 Goal completion: same animation as focus tasks, then remove from the active list ──
  const completeGoalAnim=(id,kind,after)=>{
    setCompletingGoal(p=>({...p,[id]:kind||"weekly"}));
    celebrateGoal();
    const dur=kind==="monthly"?1200:1000;
    setTimeout(()=>{ setCompletingGoal(p=>{const c={...p};delete c[id];return c;}); if(after)after(); },dur);
  };
  // A goal is "done" when it hits 100%. Done goals leave the active list and move to Completed.
  const isWeeklyDone=(g)=>{const st=g.steps||[];return st.length?st.every(x=>x.done):(g.target>0&&(g.current||0)>=g.target);};
  const isMonthlyDone=(a)=>{
    if(a.goalType==="measurable")return (Number(a.totalHours)||0)>0&&goalDone(a)>=(Number(a.totalHours)||0);
    const st=a.steps||[];if(st.length)return st.every(x=>x.done);
    if(a.goalType==="check")return !!a.done;
    return false;
  };
  // ── CALENDAR-CALIBRATED PERIODS ──
  // Weekly goals live inside a real Sun–Sat week; monthly goals inside a real calendar month.
  // When the calendar rolls over, progress is archived and the goals get a clean slate.
  const weekKeyOf=(d)=>{const s2=new Date(d);s2.setDate(s2.getDate()-s2.getDay());return dk(s2);};
  const monthKeyOf=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
  const gpWeekKey=weekKeyOf(now), gpMonthKey=monthKeyOf(now);
  // Weekly planning prompt: fires on your planning day if this week isn't planned yet.
  const planReady=now.getDay()===(settings.planDay??0)&&!(weekPlan[gpWeekKey]?.planned);
  const openWeekPlan=()=>{
    const draft={};aspirations.filter(a=>a.goalType==="measurable"&&!a.graduated&&a.status!=="archived").forEach(a=>{
      const pl=goalPlan[a.id];draft[a.id]=pl?Math.min(pl.remaining,pl.perWeek||Math.ceil((pl.remaining||0)/2)):0;});
    setPlanDraft(draft);setShowWeekPlan(true);
  };
  const saveWeekPlan=()=>{setWeekPlan(p=>({...p,[gpWeekKey]:{planned:true,allocations:{...planDraft},at:dk(now)}}));setShowWeekPlan(false);};
  // Calendar facts the app can act on.
  const calInfo=useMemo(()=>{
    const wStart=new Date(now); wStart.setDate(wStart.getDate()-wStart.getDay());
    const wEnd=new Date(wStart); wEnd.setDate(wEnd.getDate()+6);
    const mStart=new Date(now.getFullYear(),now.getMonth(),1);
    const mEnd=new Date(now.getFullYear(),now.getMonth()+1,0);
    const daysLeftWeek=daysBetween(now,wEnd);     // inclusive of today
    const daysLeftMonth=daysBetween(now,mEnd);
    const weekDays=[];
    for(let i=0;i<7;i++){const d=new Date(wStart);d.setDate(d.getDate()+i);
      weekDays.push({key:dk(d),dayNum:d.getDate(),label:["S","M","T","W","T","F","S"][i],
        isToday:dk(d)===dk(now),isPast:d<pd(dk(now)),isFuture:d>pd(dk(now))});}
    const monthDays=[];
    for(let i=1;i<=mEnd.getDate();i++){const d=new Date(now.getFullYear(),now.getMonth(),i);
      monthDays.push({key:dk(d),dayNum:i,isToday:dk(d)===dk(now),isPast:d<pd(dk(now))});}
    return{wStart,wEnd,mStart,mEnd,daysLeftWeek,daysLeftMonth,weekDays,monthDays,
      weekLabel:`${wStart.toLocaleDateString("en-US",{month:"short",day:"numeric"})} – ${wEnd.toLocaleDateString("en-US",{month:"short",day:"numeric"})}`,
      monthLabel:now.toLocaleDateString("en-US",{month:"long",year:"numeric"})};
  },[now]);
  // ROLLOVER — idempotent: only writes when the calendar period ACTUALLY changed.
  // (If it wrote on every mount it would churn the data and break cross-device sync.)
  useEffect(()=>{
    if(!hydrated)return;
    // First ever run: just record where we are. Never wipe existing progress.
    if(!goalPeriod.week||!goalPeriod.month){
      setGoalPeriod({week:gpWeekKey,month:gpMonthKey});
      return;
    }
    if(goalPeriod.week!==gpWeekKey){
      // Archive the finished week, then clean-slate the weekly goals.
      const snap={};
      wGoals.forEach(g=>{const total=(g.steps||[]).length||g.target||0;
        const done=(g.steps||[]).length?(g.steps||[]).filter(x=>x.done).length:(g.current||0);
        snap[g.id]={text:g.text,done,total};});
      setGoalHistory(p=>({...p,["w_"+goalPeriod.week]:snap}));
      setWGoals(p=>p.map(g=>(g.steps||[]).length
        ?{...g,steps:g.steps.map(st=>({...st,done:false}))}   // steps reset
        :{...g,current:0}));                                   // counts reset
      setGoalPeriod(p=>({...p,week:gpWeekKey}));
    }
    if(goalPeriod.month!==gpMonthKey){
      const snap={};
      aspirations.filter(a=>!a.graduated).forEach(a=>{
        snap[a.id]={text:a.text,done:goalDone(a),total:Number(a.totalHours)||0};});
      setGoalHistory(p=>({...p,["m_"+goalPeriod.month]:snap}));
      // Monthly goals whose deadline has passed are retired; the carryover prompt already
      // offered to roll their remaining hours into a fresh goal for this month.
      setAspirations(p=>p.map(a=>{
        if(a.graduated||a.goalType!=="measurable")return a;
        const dl=a.deadline?new Date(a.deadline+"T23:59:59"):null;
        return dl&&dl<now?{...a,graduated:true,status:"archived"}:a;
      }));
      setGoalPeriod(p=>({...p,month:gpMonthKey}));
    }
  },[hydrated,gpWeekKey,gpMonthKey,goalPeriod.week,goalPeriod.month]);

  // ── #8/#9 Carryover ──
  const periodKeys=useMemo(()=>{
    const m=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
    const ws=new Date(now); ws.setDate(ws.getDate()-ws.getDay());
    return{month:m,week:dk(ws)};
  },[now]);
  const isMonthEnd=useMemo(()=>{const e=new Date(now.getFullYear(),now.getMonth()+1,0);return daysBetween(now,e)<=1;},[now]);
  const isWeekEnd=useMemo(()=>now.getDay()===6,[now]);
  const carryCandidates=useMemo(()=>{
    const out=[];
    if(isMonthEnd){
      aspirations.filter(a=>a.goalType==="measurable"&&!a.graduated).forEach(a=>{
        const pl=goalPlan[a.id];
        const k=`m_${periodKeys.month}_${a.id}`;
        if(pl&&pl.remaining>0&&!carryover[k])out.push({kind:"month",key:k,goal:a,remaining:pl.remaining});
      });
    }
    if(isWeekEnd){
      wGoals.forEach(g=>{
        const total=(g.steps||[]).length||g.target||0;
        const done=(g.steps||[]).length?(g.steps||[]).filter(x=>x.done).length:(g.current||0);
        const k=`w_${periodKeys.week}_${g.id}`;
        if(total>0&&done<total&&!carryover[k])out.push({kind:"week",key:k,goal:g,remaining:total-done});
      });
    }
    return out;
  },[isMonthEnd,isWeekEnd,aspirations,goalPlan,wGoals,carryover,periodKeys]);
  const answerCarry=(c,choice,perDay)=>{
    setCarryover(p=>({...p,[c.key]:choice}));
    if(choice==="ended"){
      if(c.kind==="month")setAspirations(p=>p.map(a=>a.id===c.goal.id?{...a,graduated:true,status:"archived"}:a));
      setCarryPrompt(null);return;
    }
    if(c.kind==="month"){
      // Carry the remaining hours into a fresh goal for next month, distributed as chosen.
      const nm=new Date(now.getFullYear(),now.getMonth()+1,1);
      const nmEnd=new Date(nm.getFullYear(),nm.getMonth()+1,0);
      const days=nmEnd.getDate();
      const total=perDay&&perDay>0?Math.min(c.remaining,Math.round(perDay*days*10)/10):c.remaining;
      setAspirations(p=>[...p.map(a=>a.id===c.goal.id?{...a,graduated:true,status:"archived"}:a),
        {id:uid(),text:c.goal.text,goalType:"measurable",totalHours:Math.max(1,Math.round(c.remaining*10)/10),hoursLogged:0,
         created:dk(nm),deadline:dk(nmEnd),status:"active",graduated:false,monthsAtTarget:0,carriedFrom:c.goal.id}]);
    }else{
      // Weekly: reset progress so the goal continues into next week with the remaining work.
      setWGoals(p=>p.map(g=>g.id===c.goal.id?((g.steps||[]).length?g:{...g,current:0}):g));
    }
    setCarryPrompt(null);
  };
  const logGoalHours=(id,delta)=>setAspirations(p=>p.map(a=>{
    if(a.id!==id)return a;
    // Manual +/- hours are stored separately in hoursLogged; task-day completions live in taskLog.
    // Completion animation + completedOn are handled centrally by the completion effect.
    const nextManual=Math.max(0,Math.round(((Number(a.hoursLogged)||0)+delta)*10)/10);
    return{...a,hoursLogged:nextManual,lastProgress:delta>0?dk(now):a.lastProgress};
  }));
  // ── Smart suggestions: which goals are stalled or behind pace, so they feel alive ──
  const goalSuggestions=useMemo(()=>{
    const out={};const today=new Date(dk(now));
    aspirations.filter(a=>!a.graduated&&a.status!=="archived"&&a.goalType!=="behavioral"&&a.goalType!=="measurableDaily").forEach(a=>{
      // days since last progress
      const lp=a.lastProgress||a.created||a.createdOn;
      if(lp){const days=Math.round((today-new Date(lp))/86400000);
        if(days>=7)out[a.id]={txt:`No progress in ${days} days`,tone:"warn"};}
      // pace vs deadline for measurable (hours) goals
      if(a.goalType==="measurable"&&a.deadline){
        const total=Number(a.totalHours)||0,done=goalDone(a),left=total-done;
        const daysLeft=Math.ceil((new Date(a.deadline)-today)/86400000);
        if(left>0&&daysLeft>0&&total>0){
          const created=new Date(a.created||a.createdOn||dk(now));
          const elapsed=Math.max(1,Math.round((today-created)/86400000));
          const rate=done/elapsed; // hrs/day so far
          const projDays=rate>0?Math.ceil(left/rate):Infinity;
          if(projDays>daysLeft){const over=projDays-daysLeft;
            out[a.id]={txt:rate>0?`At this pace, ~${over>=14?Math.round(over/7)+" weeks":over+" days"} late`:`No pace yet — ${left}h left in ${daysLeft}d`,tone:"behind"};}
          else if(!out[a.id])out[a.id]={txt:`On track · ${left}h left, ${daysLeft}d`,tone:"ok"};
        }
      }
      // deadline passed
      if(a.deadline&&new Date(a.deadline)<today&&!out[a.id])out[a.id]={txt:"Past deadline",tone:"behind"};
    });
    return out;
  },[aspirations,now]);

  /* ─── Budget: calendar plumbing ─── */
  const bY=bMonth.getFullYear(),bM=bMonth.getMonth(),bDIM=new Date(bY,bM+1,0).getDate(),bFD=new Date(bY,bM,1).getDay(),bCM=bY===now.getFullYear()&&bM===now.getMonth();
  const bDK=d=>`${bY}-${String(bM+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  const bGT=d=>txns[bDK(d)]||[];
  // Net cash-flow for a day — transfers are excluded since they move money between accounts rather than in/out overall.
  const bGN=d=>bGT(d).reduce((a,t)=>t.type==="in"?a+t.amount:t.type==="out"?a-t.amount:a,0);

  /* ─── Ledger: every account balance is opening balance + every transaction that ever touched it. ───
     Balances are NEVER stored directly — they're always derived here, so editing or deleting any past
     transaction automatically keeps every total correct. */
  const allTx=useMemo(()=>Object.entries(txns).flatMap(([date,arr])=>(arr||[]).map(t=>({...t,date}))),[txns]);
  const computeBalances=cutoffKey=>{
    const bal={checking:parseFloat(accounts.checking)||0,savings:parseFloat(accounts.savings)||0,credit:parseFloat(accounts.credit)||0,investment:parseFloat(accounts.investment)||0};
    for(const t of allTx){
      if(cutoffKey&&t.date>cutoffKey)continue;
      if(t.type==="transfer"){
        if(bal[t.account]!==undefined)bal[t.account]-=t.amount;
        // Paying a credit card down REDUCES debt rather than adding a deposit to it.
        if(bal[t.toAccount]!==undefined)bal[t.toAccount]+=(t.toAccount==="credit"?-t.amount:t.amount);
      }else if(bal[t.account]!==undefined){
        // For the credit account, "in" (a refund/credit) reduces debt and "out" (a purchase) increases it.
        const sign=t.account==="credit"?-1:1;
        bal[t.account]+=(t.type==="in"?sign:-sign)*t.amount;
      }
    }
    return bal;
  };
  const acctNow=useMemo(()=>computeBalances(null),[allTx,accounts]);
  // ── Overview analytics ──
  const spendByCategory=useMemo(()=>{
    const m={};allTx.forEach(t=>{const dt=pd(t.date);if(dt.getFullYear()===bY&&dt.getMonth()===bM&&t.type==="out"){const c=t.category||"Other";m[c]=(m[c]||0)+t.amount;}});
    return Object.entries(m).map(([name,value])=>({name,value:Math.round(value*100)/100,color:CAT_COLORS[name]||CAT_COLORS.Other})).sort((a,b)=>b.value-a.value);
  },[allTx,bY,bM]);
  // Budget vs actual — per category with a set limit
  const budgetVsActual=useMemo(()=>{
    const spent={};spendByCategory.forEach(c=>{spent[c.name]=c.value;});
    return Object.entries(catBudgets).filter(([,lim])=>parseFloat(lim)>0).map(([cat,lim])=>{
      const budget=parseFloat(lim),actual=spent[cat]||0,pct=Math.round(actual/budget*100);
      return{cat,budget,actual,pct,over:actual>budget,color:CAT_COLORS[cat]||CAT_COLORS.Other};
    }).sort((a,b)=>b.pct-a.pct);
  },[catBudgets,spendByCategory]);
  const spendByMonth=useMemo(()=>{
    const arr=[];for(let i=5;i>=0;i--){const base=new Date(bY,bM-i,1);const y=base.getFullYear(),m=base.getMonth();
      let inc=0,exp=0;allTx.forEach(t=>{const dt=pd(t.date);if(dt.getFullYear()===y&&dt.getMonth()===m&&t.type!=="transfer"){if(t.type==="in")inc+=t.amount;else exp+=t.amount;}});
      arr.push({label:base.toLocaleDateString("en-US",{month:"short"}),income:Math.round(inc),expenses:Math.round(exp),net:Math.round(inc-exp),rate:inc>0?Math.round((inc-exp)/inc*100):0});}
    return arr;
  },[allTx,bY,bM]);
  const spendByWeek=useMemo(()=>{
    const arr=[];for(let w=3;w>=0;w--){const end=new Date();end.setDate(end.getDate()-w*7);const start=pd(end);start.setDate(start.getDate()-6);
      let exp=0;allTx.forEach(t=>{const dt=pd(t.date);if(dt>=start&&dt<=end&&t.type==="out")exp+=t.amount;});
      arr.push({label:w===0?"This wk":`${w}w ago`,expenses:Math.round(exp)});}
    return arr;
  },[allTx]);
  const savingsRate=useMemo(()=>{const m=spendByMonth[spendByMonth.length-1];return m&&m.income>0?m.rate:0;},[spendByMonth]);
  // Auto monthly insights — compares this month to last, and to the 3-month average.
  const monthInsights=useMemo(()=>{
    const out=[];const cur=spendByMonth[spendByMonth.length-1],prev=spendByMonth[spendByMonth.length-2];
    if(!cur)return out;
    if(prev){
      if(prev.expenses>0){const d=Math.round((cur.expenses-prev.expenses)/prev.expenses*100);if(Math.abs(d)>=8)out.push({txt:`You spent ${Math.abs(d)}% ${d>0?"more":"less"} overall this month.`,good:d<0});}
      const rd=cur.rate-prev.rate;if(Math.abs(rd)>=4)out.push({txt:`Your savings rate ${rd>0?"improved":"dropped"} by ${Math.abs(rd)}%.`,good:rd>0});
    }
    // category-level: biggest mover vs last month
    const catNow={},catPrev={};allTx.forEach(t=>{if(t.type!=="out")return;const dt=pd(t.date);const c=t.category||"Other";
      if(dt.getFullYear()===bY&&dt.getMonth()===bM)catNow[c]=(catNow[c]||0)+t.amount;
      const pm=new Date(bY,bM-1,1);if(dt.getFullYear()===pm.getFullYear()&&dt.getMonth()===pm.getMonth())catPrev[c]=(catPrev[c]||0)+t.amount;});
    Object.keys(catNow).forEach(c=>{const a=catNow[c],b=catPrev[c]||0;if(b>0){const d=Math.round((a-b)/b*100);if(Math.abs(d)>=15&&Math.abs(a-b)>=20)out.push({txt:`${c} spending ${d>0?"increased":"decreased"} ${d>0?d+"%":"$"+Math.round(b-a)}${d>0?"":" "}this month.`,good:d<0});}});
    return out.slice(0,5);
  },[allTx,bY,bM,spendByMonth]);
  const acct30Ago=useMemo(()=>computeBalances(dk(new Date(Date.now()-30*86400000))),[allTx,accounts]);
  // ── Net worth & debt HISTORY, derived from the ledger ──
  // Walk from the starting balances forward through every transaction, snapshotting net worth and
  // debt at the end of each day that had activity. Populates the trend graphs immediately.
  // ── Financial goals: progress auto-tracked from transactions tagged with goalId ──
  const finGoalProgress=useMemo(()=>{
    const sums={};allTx.forEach(t=>{if(t.goalId){sums[t.goalId]=(sums[t.goalId]||0)+(t.type==="in"?t.amount:t.type==="out"?-t.amount:t.amount);}});
    return finGoals.map(g=>{
      const saved=Math.max(0,Math.round((sums[g.id]||0)*100)/100);
      const target=parseFloat(g.target)||0;
      const pct=target>0?Math.min(100,Math.round(saved/target*100)):0;
      // ETA: from contribution rate since goal creation
      let eta=null,monthlyRate=0;
      const contribs=allTx.filter(t=>t.goalId===g.id).sort((a,b)=>pd(a.date)-pd(b.date));
      if(contribs.length>=1&&saved>0&&saved<target){
        const start=pd(g.createdOn||contribs[0].date);
        const days=Math.max(1,(Date.now()-start)/86400000);
        monthlyRate=Math.round((saved/days)*30);
        if(monthlyRate>0){const monthsLeft=(target-saved)/monthlyRate;const d=new Date();d.setMonth(d.getMonth()+Math.ceil(monthsLeft));eta=d.toLocaleDateString("en-US",{month:"short",year:"numeric"});}
      }
      // on-track vs deadline
      let pace=null;
      if(g.deadline&&saved<target){const dl=new Date(g.deadline);const monthsToDeadline=Math.max(0.1,(dl-Date.now())/(30*86400000));const needPerMonth=(target-saved)/monthsToDeadline;
        pace={need:Math.round(needPerMonth),onTrack:monthlyRate>=needPerMonth&&monthlyRate>0};}
      return{...g,saved,target,pct,eta,monthlyRate,pace,done:saved>=target&&target>0};
    });
  },[finGoals,allTx]);
  const addFinGoal=()=>{const d=finGoalDraft;if(!d.name.trim()||!(parseFloat(d.target)>0))return;
    setFinGoals(p=>[...p,{id:uid(),name:d.name.trim(),target:parseFloat(d.target),deadline:d.deadline||"",icon:d.icon||"🎯",createdOn:dk(now)}]);
    setFinGoalDraft({name:"",target:"",deadline:"",icon:"🎯"});setShowFinGoal(false);};
  const removeFinGoal=(id)=>{setFinGoals(p=>p.filter(g=>g.id!==id));setTxns(p=>{const n={};for(const k in p)n[k]=(p[k]||[]).map(t=>t.goalId===id?{...t,goalId:undefined}:t);return n;});};

  // ── Financial Health Score (0–100): weighted composite of the metrics that matter ──
  // ── Recurring payment detection ── finds repeated same-merchant, similar-amount charges
  const recurringDetected=useMemo(()=>{
    const byMerchant={};
    allTx.filter(t=>t.type==="out"&&t.desc).forEach(t=>{const key=t.desc.toLowerCase().trim();(byMerchant[key]=byMerchant[key]||[]).push(t);});
    const found=[];
    Object.entries(byMerchant).forEach(([key,txs])=>{
      if(txs.length<2)return;
      txs.sort((a,b)=>pd(a.date)-pd(b.date));
      // gaps between charges
      const gaps=[];for(let i=1;i<txs.length;i++)gaps.push((pd(txs[i].date)-pd(txs[i-1].date))/86400000);
      const avgGap=gaps.reduce((a,b)=>a+b,0)/gaps.length;
      const amounts=txs.map(t=>t.amount);
      const avgAmt=amounts.reduce((a,b)=>a+b,0)/amounts.length;
      const lastAmt=amounts[amounts.length-1],firstAmt=amounts[0];
      let cadence=null;
      if(avgGap>=25&&avgGap<=35)cadence="monthly";
      else if(avgGap>=6&&avgGap<=8)cadence="weekly";
      else if(avgGap>=350&&avgGap<=380)cadence="yearly";
      else if(avgGap>=13&&avgGap<=16)cadence="biweekly";
      if(!cadence)return;
      const lastDate=pd(txs[txs.length-1].date);
      const nextDate=new Date(lastDate);nextDate.setDate(nextDate.getDate()+Math.round(avgGap));
      const daysSinceLast=Math.round((Date.now()-lastDate)/86400000);
      found.push({name:txs[0].desc,cadence,avgAmt:Math.round(avgAmt*100)/100,count:txs.length,category:txs[txs.length-1].category||"Other",
        nextDate:dk(nextDate),priceIncrease:lastAmt>firstAmt*1.05?Math.round((lastAmt-firstAmt)/firstAmt*100):0,
        daysSinceLast,unused:daysSinceLast>avgGap*2});
    });
    return found.sort((a,b)=>a.name.localeCompare(b.name));
  },[allTx]);
  // Upcoming recurring in the next 30 days
  const upcomingRecurring=useMemo(()=>recurringDetected.filter(r=>{const d=(new Date(r.nextDate)-Date.now())/86400000;return d>=-3&&d<=30;}).sort((a,b)=>new Date(a.nextDate)-new Date(b.nextDate)),[recurringDetected]);

  const worthHistory=useMemo(()=>{
    const bal={checking:parseFloat(accounts.checking)||0,savings:parseFloat(accounts.savings)||0,credit:parseFloat(accounts.credit)||0,investment:parseFloat(accounts.investment)||0};
    const dates=[...new Set(allTx.map(t=>t.date))].sort();
    const apply=(t)=>{
      if(t.type==="transfer"){if(bal[t.account]!==undefined)bal[t.account]-=t.amount;if(bal[t.toAccount]!==undefined)bal[t.toAccount]+=(t.toAccount==="credit"?-t.amount:t.amount);}
      else if(bal[t.account]!==undefined){const sign=t.account==="credit"?-1:1;bal[t.account]+=(t.type==="in"?sign:-sign)*t.amount;}
    };
    const byDate={};allTx.forEach(t=>{(byDate[t.date]=byDate[t.date]||[]).push(t);});
    const series=[];
    // seed point: starting position, one day before the first transaction
    if(dates.length){const d0=new Date(dates[0]);d0.setDate(d0.getDate()-1);
      series.push({date:dk(d0),worth:bal.checking+bal.savings+bal.investment,debt:Math.max(0,bal.credit)});}
    for(const date of dates){(byDate[date]||[]).forEach(apply);
      series.push({date,worth:Math.round((bal.checking+bal.savings+bal.investment)*100)/100,debt:Math.round(Math.max(0,bal.credit)*100)/100});}
    return series;
  },[allTx,accounts]);
  // ── Cash flow: this month vs last, with % change ──
  const cashFlow=useMemo(()=>{
    const monthOf=(offset)=>{const base=new Date(bY,bM+offset,1);const y=base.getFullYear(),m=base.getMonth();
      let inc=0,exp=0;allTx.forEach(t=>{const dt=pd(t.date);if(dt.getFullYear()===y&&dt.getMonth()===m&&t.type!=="transfer"){if(t.type==="in")inc+=t.amount;else exp+=t.amount;}});
      return{inc,exp,net:inc-exp};};
    const cur=monthOf(0),prev=monthOf(-1);
    const pct=(a,b)=>b===0?(a>0?100:0):Math.round((a-b)/Math.abs(b)*100);
    return{cur,prev,incPct:pct(cur.inc,prev.inc),expPct:pct(cur.exp,prev.exp),netPct:pct(cur.net,prev.net)};
  },[allTx,bY,bM]);
  const netWorth=acctNow.checking+acctNow.savings+acctNow.investment;
  const debt=Math.max(0,acctNow.credit);
  const netWorthGoal=parseFloat(settings.netWorthGoal)||1000;
  const debtThreshold=parseFloat(settings.debtWarningThreshold)||1000;
  // Configurable ranges (fall back to legacy single-value settings if unset).
  const bNwMin=parseFloat(settings.nwMin)||0;
  const bNwTarget=parseFloat(settings.nwTarget)||netWorthGoal;
  const bDebtMax=parseFloat(settings.debtMax)||debtThreshold;
  const bDebtTarget=parseFloat(settings.debtTarget)||0;
  // Net worth: red at min → amber → green at target. Debt: red at max → amber → green at target (lower is better).
  const nwRangePct=bNwTarget<=bNwMin?1:Math.max(0,Math.min(1,(netWorth-bNwMin)/(bNwTarget-bNwMin)));
  const debtRangePct=bDebtMax<=bDebtTarget?1:Math.max(0,Math.min(1,(bDebtMax-debt)/(bDebtMax-bDebtTarget)));
  const netWorthColor=gradColor(nwRangePct);
  const debtColor=gradColor(debtRangePct);

  /* ─── Stat Review: build the catalog of topics (clusters + specifics) for a time window ─── */
  const buildReviewCatalog=(period)=>{
    const W=REVIEW_WINDOWS.find(w=>w.k===period)||REVIEW_WINDOWS[0];const N=W.n;
    const days=[];for(let i=N-1;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);days.push(d);}
    const keys=days.map(dk);const inRange=k=>keys.includes(k);
    const shortLbl=d=>N<=10?DOW2[d.getDay()]:`${d.getMonth()+1}/${d.getDate()}`;
    const sample=arr=>{if(arr.length<=24)return arr;const step=Math.ceil(arr.length/24);return arr.filter((_,i)=>i%step===0||i===arr.length-1);};
    const groups=[],suggestions=[];
    // Habits
    const habSeries=days.map(d=>({label:shortLbl(d),value:dayHabitPct(dk(d))}));
    const habVals=habSeries.map(s=>s.value);const habAvg=Math.round(habVals.reduce((a,b)=>a+b,0)/(habVals.length||1));
    const perfectDays=habVals.filter(v=>v>=100).length;
    groups.push({domain:"Habits",slides:[
      {key:"habits-all",title:"Habit Completion",subtitle:W.full,cluster:true,kind:"chart",series:sample(habSeries),metric:habAvg,unit:"%",metricLabel:"average completion",accent:C.accent,prompt:`What drove your completion this ${W.word}? Which habit needs tightening?`},
      {key:"habits-perfect",title:"Perfect Days",subtitle:`${perfectDays} of ${N} days at 100%`,kind:"metric",metric:perfectDays,unit:` / ${N}`,accent:C.green,prompt:"What made your perfect days work, and how do you repeat them?"}]});
    // Goals
    const goals=(aspirationProgress||[]).map(a=>({label:a.dailyAction||a.text||"Goal",value:Math.round(a.pct||0),unit:"%"}));
    if(goals.length)groups.push({domain:"Goals",slides:[{key:"goals-all",title:"Goals Progress",subtitle:`${goals.length} active`,cluster:true,kind:"list",list:goals,accent:C.accent,prompt:"Which goal is ahead, which is slipping, and what's the next action?"}]});
    // Workouts
    const wr=(wHist||[]).filter(w=>inRange(w.date));
    const bySplit={};wr.forEach(w=>{bySplit[w.split]=(bySplit[w.split]||0)+1;});
    const splitSeries=Object.entries(bySplit).map(([k,v])=>({label:String(k).slice(0,4).toUpperCase(),value:v,color:spClr(k)||C.accent}));
    const vol=wr.reduce((a,w)=>a+(w.exercises||[]).reduce((x,e)=>x+(e.sets||[]).reduce((s,st)=>s+(st.w||0)*(st.r||0),0),0),0);
    groups.push({domain:"Workouts",slides:[
      {key:"workouts-all",title:"Workouts",subtitle:W.full,cluster:true,kind:"chart",series:splitSeries,metric:wr.length,unit:" sessions",metricLabel:"by split",accent:spClr("lower")||C.accent,prompt:"Did your training hit the split balance you wanted?"},
      {key:"workouts-vol",title:"Training Volume",subtitle:W.full,kind:"metric",metric:vol>=1000?`${(vol/1000).toFixed(1)}k`:vol,unit:" lbs",accent:spClr("push")||C.accent,prompt:"Is your volume trending where you want it?"}]});
    // Sleep
    const sleepSeries=days.map(d=>({label:shortLbl(d),value:(typeof sleepLog[dk(d)]==="number"?sleepLog[dk(d)]:null)})).filter(s=>s.value!=null);
    if(sleepSeries.length){const sAvg=Math.round(sleepSeries.reduce((a,s)=>a+s.value,0)/sleepSeries.length);
      groups.push({domain:"Sleep",slides:[{key:"sleep-score",title:"Sleep Score",subtitle:W.full,kind:"metric",metric:sAvg,metricLabel:"average",series:sample(sleepSeries),accent:C.blue||"#60A5FA",prompt:"How did sleep track with your energy and completion?"}]});}
    // Nutrition
    if(dietEnabled){const calDays=days.map(d=>(diet[dk(d)]||{}).calories||0).filter(c=>c>0);
      if(calDays.length){const avgCal=Math.round(calDays.reduce((a,b)=>a+b,0)/calDays.length);
        groups.push({domain:"Nutrition",slides:[{key:"nutrition-cal",title:"Calories",subtitle:W.full,kind:"metric",metric:avgCal,unit:" kcal",metricLabel:`avg · goal ${dietGoals.calories||0}`,delta:dietGoals.calories?avgCal-dietGoals.calories:null,deltaUnit:" kcal",periodWord:W.word,accent:C.orange||"#FF9F0A",prompt:`Were you fueling for your goals this ${W.word}?`}]});}}
    // Finances
    const wh=(worthHistory||[]).filter(pt=>inRange(pt.date));
    if(wh.length)groups.push({domain:"Finances",slides:[
      {key:"net-worth",title:"Net Worth",subtitle:W.full,kind:"metric",metric:Math.round(netWorth),prefix:"$",series:sample(wh.map(pt=>({label:"",value:pt.worth}))),accent:C.green,prompt:`What moved your net worth, and what's the plan next ${W.word}?`},
      ...(debt>0?[{key:"debt",title:"Debt",subtitle:W.full,kind:"metric",metric:Math.round(debt),prefix:"$",series:sample(wh.map(pt=>({label:"",value:pt.debt||0}))),accent:C.red,prompt:"Is your debt trending down the way you want?"}]:[])]});
    // Suggested starter deck
    const byKey={};groups.forEach(g=>g.slides.forEach(s=>{byKey[s.key]=s;}));
    ["habits-all","goals-all","workouts-all","sleep-score","net-worth"].forEach(k=>{if(byKey[k])suggestions.push(byKey[k]);});
    return{suggestions,groups};
  };
  // Save a review recording into the journal timeline (reuses the video-journal IndexedDB store).
  const reviewAdd=async(blob,duration,meta)=>{
    const sel=vjSel!=null?vjSel:now.getDate();const key=vjDK(sel);const id=uid();
    try{await vjPut(id,blob);}catch(e){setSaveError("Couldn't save review — storage may be full");return;}
    const url=URL.createObjectURL(blob);setVjUrls(p=>({...p,[id]:url}));
    setVideoJournal(p=>({...p,[key]:[...(p[key]||[]),{id,time:new Date().toISOString(),duration:duration||0,note:"",mime:blob.type||"video/webm",...(meta||{})}]}));
  };
  const reviewTemplates=settings.reviewTemplates||[];
  const addReviewTemplate=t=>setSettings(p=>({...p,reviewTemplates:[...(p.reviewTemplates||[]),t].slice(-12)}));
  // ── Analytical read on the trends: what's actually happening + when you'll hit target ──
  const worthAnalytics=useMemo(()=>{
    const H=worthHistory;if(H.length<2)return null;
    const first=H[0],last=H[H.length-1];
    const spanDays=Math.max(1,(pd(last.date)-pd(first.date))/86400000);
    const analyze=(key,target,lowerBetter)=>{
      const vals=H.map(p=>p[key]);
      const cur=vals[vals.length-1];
      // 30-day moving average (last point)
      const cutoff=new Date();cutoff.setDate(cutoff.getDate()-30);
      const recent=H.filter(p=>pd(p.date)>=cutoff).map(p=>p[key]);
      const ma30=recent.length?Math.round(recent.reduce((a,b)=>a+b,0)/recent.length):cur;
      // average change per 30 days
      const totalChange=cur-vals[0];
      const perMonth=Math.round((totalChange/spanDays)*30);
      // projection to target
      let etaText=null,etaDays=null;
      const needed=target-cur;
      const rate=totalChange/spanDays; // per day
      if(lowerBetter){
        if(cur<=target){etaText="Target reached";}
        else if(rate<0){etaDays=Math.ceil((cur-target)/Math.abs(rate));}
      }else{
        if(cur>=target){etaText="Target reached";}
        else if(rate>0){etaDays=Math.ceil((target-cur)/rate);}
      }
      if(etaDays!=null&&etaDays<=3650){const d=new Date();d.setDate(d.getDate()+etaDays);etaText=d.toLocaleDateString("en-US",{month:"short",year:"numeric"});}
      else if(etaText==null)etaText=lowerBetter?(rate>=0?"Not decreasing":"—"):(rate<=0?"Not growing":"—");
      // % improvement vs previous month value (~30 days ago)
      const monthAgo=(()=>{const c=new Date();c.setDate(c.getDate()-30);let best=vals[0];for(const p of H){if(pd(p.date)<=c)best=p[key];}return best;})();
      const pctImp=monthAgo!==0?Math.round((cur-monthAgo)/Math.abs(monthAgo)*100):0;
      return{cur,ma30,perMonth,etaText,pctImp,target};
    };
    return{nw:analyze("worth",bNwTarget,false),debt:analyze("debt",bDebtTarget,true)};
  },[worthHistory,bNwTarget,bDebtTarget]);

  const healthScore=useMemo(()=>{
    const parts=[];
    // 1. Savings rate (kept / income) — weight 30
    const inc=cashFlow.cur.inc, exp=cashFlow.cur.exp;
    const sr=inc>0?(inc-exp)/inc:0;
    parts.push({label:"Savings rate",weight:30,pct:Math.max(0,Math.min(1,sr/0.2)),detail:inc>0?`${Math.round(sr*100)}%`:"—"}); // 20%+ = full
    // 2. Debt-to-net-worth — weight 20 (lower is better)
    const dti=netWorth>0?debt/Math.max(1,netWorth+debt):1;
    parts.push({label:"Debt load",weight:20,pct:Math.max(0,Math.min(1,1-dti/0.5)),detail:`${Math.round(dti*100)}% of assets`}); // <0 debt best, 50%+ worst
    // 3. Emergency fund — months of expenses in savings — weight 25
    const monthlyExp=exp>0?exp:1;
    const efMonths=(parseFloat(accounts.savings)||acctNow.savings||0)/monthlyExp;
    parts.push({label:"Emergency fund",weight:25,pct:Math.max(0,Math.min(1,efMonths/6)),detail:`${efMonths.toFixed(1)} mo`}); // 6 months = full
    // 4. Investment rate — investments / net worth — weight 15
    const invShare=netWorth>0?(acctNow.investment||0)/netWorth:0;
    parts.push({label:"Investing",weight:15,pct:Math.max(0,Math.min(1,invShare/0.4)),detail:`${Math.round(invShare*100)}%`}); // 40%+ = full
    // 5. Net worth trend — weight 10
    const nwGrowing=worthAnalytics?worthAnalytics.nw.perMonth:0;
    parts.push({label:"Net worth trend",weight:10,pct:nwGrowing>0?1:nwGrowing===0?0.5:0.15,detail:nwGrowing>0?`+$${nwGrowing}/mo`:nwGrowing<0?"declining":"flat"});
    const score=Math.round(parts.reduce((a,p)=>a+p.pct*p.weight,0));
    return{score,parts};
  },[cashFlow,netWorth,debt,accounts,acctNow,worthAnalytics]);


  /* ─── Add / edit / delete a ledger transaction (the only way balances ever change) ─── */
  /* ─── Intelligent transaction categorization ─── learns merchant→category like the workout
     page learns exercises. Seeded with common merchants; high-confidence auto-applies, low
     confidence asks once, then the answer is remembered forever in `txRules` (persisted). */
  /* ─── Intelligent transaction categorization ─── learns merchant→category like the workout
     page learns exercises. Seeded with common merchants; high-confidence auto-applies, low
     confidence asks once, then the answer is remembered forever in `txRules` (persisted). */
  const categorize=(descRaw)=>{
    const desc=(descRaw||"").toLowerCase().trim();
    if(!desc)return{category:"Other",confidence:"low",source:"empty"};
    if(txRules[desc])return{category:txRules[desc],confidence:"high",source:"learned"};
    for(const key in txRules){if(key.length>=3&&desc.includes(key))return{category:txRules[key],confidence:"high",source:"learned"};}
    for(const key in SEED_MERCHANTS){if(desc.includes(key))return{category:SEED_MERCHANTS[key],confidence:"high",source:"seed"};}
    return{category:"Other",confidence:"low",source:"none"};
  };
  const learnCategory=(descRaw,category)=>{
    const desc=(descRaw||"").toLowerCase().trim();if(!desc)return;
    const first=desc.split(/\s+/)[0];
    setTxRules(p=>({...p,[desc]:category,...(first&&first.length>=3?{[first]:category}:{})}));
  };
  // Manual override: set a transaction's category on a given day and remember it going forward.
  const setTxCategory=(dayKey,id,category)=>{
    setTxns(p=>{const day=(p[dayKey]||[]).map(t=>t.id===id?{...t,category}:t);const tx=(p[dayKey]||[]).find(t=>t.id===id);if(tx)learnCategory(tx.desc,category);return{...p,[dayKey]:day};});
  };
  const txValid=!!txF.amount&&parseFloat(txF.amount)>0&&!!txF.account&&(txF.type!=="transfer"||(!!txF.toAccount&&txF.toAccount!==txF.account));
  const aTx=()=>{
    if(!txValid||!selDay)return;
    const k=bDK(selDay);
    let category=txF.category||"";
    let needsAsk=false;
    if(txF.type==="transfer"){category="Transfers";}
    else if(!category){const guess=categorize(txF.desc);category=guess.category;if(guess.confidence==="low"&&(txF.desc||"").trim())needsAsk=true;}
    const rec={id:editingTx?.id||uid(),type:txF.type,amount:parseFloat(txF.amount),desc:txF.desc||"",account:txF.account,category,...(txF.type==="transfer"?{toAccount:txF.toAccount}:{})};
    setTxns(p=>{
      if(editingTx){ // moving (or keeping) the edited record into the currently-selected day, removed from wherever it was
        const without={...p,[editingTx.day]:(p[editingTx.day]||[]).filter(t=>t.id!==editingTx.id)};
        return{...without,[k]:[...(without[k]||[]),rec]};
      }
      return{...p,[k]:[...(p[k]||[]),rec]};
    });
    setTxF({type:"out",amount:"",desc:"",account:"",toAccount:"",category:""});setEditingTx(null);
    if(needsAsk&&!editingTx)setCatPrompt({desc:rec.desc,day:k,id:rec.id,current:category});
  };
  const rTx=(d,id)=>{const k=bDK(d);setTxns(p=>({...p,[k]:(p[k]||[]).filter(t=>t.id!==id)}));if(editingTx?.day===k&&editingTx?.id===id)cancelEditTx();};
  const startEditTx=(d,t)=>{setEditingTx({day:bDK(d),id:t.id});setTxF({type:t.type,amount:String(t.amount),desc:t.desc||"",category:t.category||"",account:t.account||"",toAccount:t.toAccount||""});};
  const cancelEditTx=()=>{setEditingTx(null);setTxF({type:"out",amount:"",desc:"",account:"",toAccount:"",category:""});};
  // Income/expense totals for the month — transfers are excluded since they're neither income nor a true expense.
  const bTot=useMemo(()=>{let i=0,o=0;for(let d=1;d<=bDIM;d++)bGT(d).forEach(t=>{if(t.type==="in")i+=t.amount;else if(t.type==="out")o+=t.amount;});return{i,o,net:i-o};},[txns,bY,bM,bDIM]);

  /* ─── Subscriptions ─── */
  const subTotal=useMemo(()=>subscriptions.reduce((a,s)=>a+(parseFloat(s.cost)||0),0),[subscriptions]);
  const upcomingBills=useMemo(()=>{const today=now.getDate();return subscriptions.map(s=>{const day=Math.min(31,Math.max(1,parseInt(s.billDay)||1));let du=day-today;if(du<0)du+=30;return{...s,day,daysUntil:du};}).sort((a,b)=>a.daysUntil-b.daysUntil);},[subscriptions,now]);
  const addSubscription=()=>{if(!subForm.name.trim())return;setSubscriptions(p=>[...p,{id:uid(),name:subForm.name.trim(),cost:subForm.cost||"0",billDay:subForm.billDay||"1",category:subForm.category.trim()}]);setSubForm({name:"",cost:"",billDay:"",category:""});setAddSub(false);};
  const removeSubscription=id=>setSubscriptions(p=>p.filter(s=>s.id!==id));

  /* ─── Video Journal calendar + storage ─── */
  const vjY=vjMonth.getFullYear(),vjM=vjMonth.getMonth(),vjDIM=new Date(vjY,vjM+1,0).getDate(),vjFD=new Date(vjY,vjM,1).getDay(),vjCM=vjY===now.getFullYear()&&vjM===now.getMonth();
  const vjDK=d=>`${vjY}-${String(vjM+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  const vjEntries=d=>videoJournal[vjDK(d)]||[];
  const vjWritten=d=>writtenJournal.filter(en=>dk(new Date(en.ts))===vjDK(d)).sort((a,b)=>b.ts-a.ts);
  // When a day is selected, hydrate object URLs for its entries from IndexedDB.
  useEffect(()=>{
    if(vjSel==null)return;
    const key=vjDK(vjSel);const entries=videoJournal[key]||[];let cancelled=false;
    entries.forEach(en=>{if(vjUrls[en.id])return;vjGet(en.id).then(blob=>{if(blob&&!cancelled){const url=URL.createObjectURL(blob);setVjUrls(p=>p[en.id]?p:{...p,[en.id]:url});}}).catch(()=>{});});
    return()=>{cancelled=true;};
  },[vjSel,vjMonth,videoJournal]);
  const vjAdd=async(blob,duration)=>{
    if(vjSel==null)return;
    const key=vjDK(vjSel);const id=uid();
    try{await vjPut(id,blob);}catch(e){setSaveError("Couldn't save video — storage may be full");return;}
    const url=URL.createObjectURL(blob);
    setVjUrls(p=>({...p,[id]:url}));
    setVideoJournal(p=>({...p,[key]:[...(p[key]||[]),{id,time:new Date().toISOString(),duration:duration||0,note:"",mime:blob.type||"video/webm"}]}));
  };
  const vjUpload=e=>{const f=e.target.files?.[0];if(f)vjAdd(f,0);if(vjFileRef.current)vjFileRef.current.value="";};
  const vjRemove=async(key,id)=>{try{await vjDel(id);}catch(e){}setVideoJournal(p=>({...p,[key]:(p[key]||[]).filter(en=>en.id!==id)}));setVjUrls(p=>{const n={...p};if(n[id])URL.revokeObjectURL(n[id]);delete n[id];return n;});};
  const vjSetNote=(key,id,note)=>setVideoJournal(p=>({...p,[key]:(p[key]||[]).map(en=>en.id===id?{...en,note}:en)}));

  /* ─── Written Journal ─── */
  const jrnlDateLabel=ts=>new Date(ts).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"});
  const wordCount=t=>((t||"").trim().match(/\S+/g)||[]).length;
  const openNewJournal=()=>setJrnlEditor({title:"",body:"",ts:Date.now()});
  // ─── Configurable quick-action registry. Only valid destinations; stale ids are filtered out. ───
  const QA_ALL=[
    {id:"focus",l:"Focus Task",ic:"◎"},
    {id:"workout",l:"Log Workout",ic:<DumbbellIcon size={15} color="#fff"/>},
    {id:"weight",l:"Add Weight",ic:"⚖️"},
    {id:"journal",l:"Journal",ic:"✎"},
    {id:"goal",l:"New Goal",ic:"🎯"},
    {id:"habits",l:"Habits",ic:"✅"},
    {id:"transaction",l:"Add Transaction",ic:"＄"},
    {id:"analytics",l:"Analytics",ic:"📊"},
  ];
  const QUICK_REG=Object.fromEntries(QA_ALL.map(a=>[a.id,a]));
  const runQuickAction=(id)=>{switch(id){
    case"focus":setTab("today");setMenuTab(null);setTodaySub("focus");setWantFocusInput(true);break;
    case"workout":setMenuTab("workout");setGView("workouts");setGSplit(null);setTab(null);break;
    case"weight":setMenuTab("workout");setGView("progress");setTab(null);break;
    case"journal":setTab("groups");setMenuTab(null);openNewJournal();break;
    case"goal":setTab("goals");setMenuTab(null);setGTab("monthly");setShowGoalCreator(true);break;
    case"habits":setTab("goals");setMenuTab(null);setGTab("habits");break;
    case"transaction":setMenuTab("budget");setTab(null);setSelDay(new Date().getDate());break;
    case"analytics":setTab("analytics");setMenuTab(null);break;
    default:break;
  }};
  const[showQuickAdd,setShowQuickAdd]=useState(false); // floating + quick-add menu
  const saveJournalEntry=()=>{const e=jrnlEditor;if(!e)return;const title=(e.title||"").trim(),body=(e.body||"").trim();if(!title&&!body){setJrnlEditor(null);return;}setWrittenJournal(p=>{if(e.id)return p.map(x=>x.id===e.id?{...x,title:title||"Untitled",body,ts:e.ts}:x);return[{id:uid(),ts:e.ts||Date.now(),title:title||"Untitled",body},...p];});setJrnlEditor(null);};
  const deleteJournalEntry=id=>{setWrittenJournal(p=>p.filter(x=>x.id!==id));setJrnlOpen(null);setJrnlEditor(null);};
  const sortedWritten=useMemo(()=>[...writtenJournal].sort((a,b)=>b.ts-a.ts),[writtenJournal]);

  /* ─── Goal editing (monthly aspirations + manual weekly) ─── */
  const openGoalEdit=(goal,kind)=>{
    setEditGoal({kind,goal});setEgText(goal.text||"");setEgDeadline(goal.deadline||"");setEgSteps((goal.steps||[]).map(s=>({...s})));
    if(kind==="weekly")setEgNum(String(goal.target||""));
    else if(goal.goalType==="habit")setEgNum(String(goal.targetDays||""));
    else if(goal.goalType==="measurable")setEgNum(String(goal.totalHours||""));
    else setEgNum("");
  };
  const saveGoalEdit=()=>{
    if(!editGoal||!egText.trim())return;
    const{kind,goal}=editGoal;
    if(kind==="weekly"){const t=Math.max(1,parseInt(egNum)||goal.target||1);setWGoals(p=>p.map(g=>g.id===goal.id?{...g,text:egText.trim(),target:t}:g));}
    else{const newText=egText.trim();let habitId=null;setAspirations(p=>p.map(a=>{if(a.id!==goal.id)return a;const u={...a,text:newText};if(a.goalType==="habit")u.targetDays=Math.max(1,parseInt(egNum)||a.targetDays);else if(a.goalType==="measurable"){u.totalHours=Math.max(1,parseInt(egNum)||a.totalHours);u.deadline=egDeadline||a.deadline;}else if(a.goalType==="outcome")u.steps=egSteps.filter(s=>s.text&&s.text.trim());if(a.habitId)habitId=a.habitId;return u;}));if(habitId)setTodos(p=>p.map(t=>t.id===habitId?{...t,text:newText}:t));}
    setEditGoal(null);
  };
  const deleteGoalEdit=()=>{if(!editGoal)return;const{kind,goal}=editGoal;if(kind==="weekly")setWGoals(p=>p.filter(g=>g.id!==goal.id));else removeGoal(goal.id);setEditGoal(null);};

  /* ─── Footer page navigation with swipe ─── */
  const pageOrder=["today","groups","analytics","goals","career","diet","workout","budget"];
  const curPage=menuTab||tab||"today";
  const goPage=(key)=>{
    const from=pageOrder.indexOf(curPage),to=pageOrder.indexOf(key);
    setNavDir(to>from?1:to<from?-1:0);
    if(key==="workout"||key==="budget"){setMenuTab(key);setTab(null);}else{setTab(key);setMenuTab(null);}
  };
  const swipeNav=(dir)=>{const i=pageOrder.indexOf(curPage);const ni=i+dir;if(ni<0||ni>=pageOrder.length)return;goPage(pageOrder[ni]);};
  // Page-level swipe: only fires for a clear, deliberate horizontal gesture that doesn't start
  // on a swipe-to-delete row OR inside a horizontally-scrollable strip (calendars, the split row,
  // any .hide-scroll track) — otherwise scrolling those used to flip tabs.
  const pageTouch=useRef({x:0,y:0,active:false});
  const onPageTouchStart=e=>{if(e.target.closest("[data-swiperow]")||e.target.closest(".hide-scroll")){pageTouch.current.active=false;return;}const t=e.touches[0];pageTouch.current={x:t.clientX,y:t.clientY,active:true};};
  const onPageTouchEnd=e=>{if(!pageTouch.current.active)return;pageTouch.current.active=false;const t=e.changedTouches[0];const dx=t.clientX-pageTouch.current.x,dy=t.clientY-pageTouch.current.y;if(Math.abs(dx)>110&&Math.abs(dx)>Math.abs(dy)*2.2){swipeNav(dx<0?1:-1);}};

  /* ─── Calendar navigation (shared) ─── per-calendar touch refs + prev/next handlers.
     "prev" = back in time, "next" = forward; forward is clamped so no calendar runs past the current week/month. */
  const dayCalTouch=useRef(null), structCalTouch=useRef(null), structStripTouch=useRef(null), healthCalTouch=useRef(null);
  const structMonthStripRef=useRef(null);
  const dayCalPrev=()=>setDayWk(w=>w+1);
  const dayCalNext=()=>setDayWk(w=>Math.max(0,w-1));
  const shiftAnchor=(a,view,dir)=>{const d=new Date(a);if(view==="month"){const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+dir);const dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,dim));}else d.setDate(d.getDate()+dir*7);return d;};
  const pastCurrent=(d,view)=>{const lim=new Date();if(view==="month")return d.getFullYear()>lim.getFullYear()||(d.getFullYear()===lim.getFullYear()&&d.getMonth()>lim.getMonth());return weekStartOf(d).getTime()>weekStartOf(lim).getTime();};
  const structPrev=()=>setStructAnchor(a=>shiftAnchor(a,gridExpanded?"month":"week",-1));
  const structNext=()=>setStructAnchor(a=>{const d=shiftAnchor(a,gridExpanded?"month":"week",1);return pastCurrent(d,gridExpanded?"month":"week")?a:d;});
  const healthPrev=()=>setHealthAnchor(a=>shiftAnchor(a,healthCalView,-1));
  const healthNext=()=>setHealthAnchor(a=>{const d=shiftAnchor(a,healthCalView,1);return pastCurrent(d,healthCalView)?a:d;});
  // Today split-screen: draggable divider ratio (grid share). Live state for smooth drag; persisted to settings on release.
  const[splitRatio,setSplitRatio]=useState(0.64);
  const splitRowRef=useRef(null), splitDragRef=useRef(false), splitRafRef=useRef(0);
  const splitTo=clientX=>{const el=splitRowRef.current;if(!el)return;const r=el.getBoundingClientRect();let ratio=(clientX-r.left)/r.width;setSplitRatio(Math.max(0.42,Math.min(0.82,ratio)));};
  const splitDown=e=>{splitDragRef.current=true;try{e.currentTarget.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();};
  const splitMove=e=>{if(!splitDragRef.current)return;const x=e.clientX;if(splitRafRef.current)cancelAnimationFrame(splitRafRef.current);splitRafRef.current=requestAnimationFrame(()=>splitTo(x));};
  const splitUp=()=>{if(!splitDragRef.current)return;splitDragRef.current=false;setSettings(p=>({...p,splitRatio}));};
  useEffect(()=>{if(hydrated&&typeof settings.splitRatio==="number")setSplitRatio(settings.splitRatio);},[hydrated]);
  // Keep the structured month scroll-strip positioned on today (current month) or the start (past months).
  useEffect(()=>{if(structuredMode&&gridExpanded&&structMonthStripRef.current){const el=structMonthStripRef.current;const inMonth=structAnchor.getFullYear()===now.getFullYear()&&structAnchor.getMonth()===now.getMonth();el.scrollLeft=inMonth?Math.max(0,(now.getDate()-1)*48-el.clientWidth/2+24):0;}},[structAnchor,gridExpanded,structuredMode]);

  /* ─── Focus task CRUD (per-date) ─── */
  const addFocus=(t)=>setFocusByDate(p=>({...p,[vk]:[...(p[vk]||[]),{createdOn:dk(now),...t}]}));
  // ── Multi-part focus tasks ── a task can carry `parts` (steps) or `target` (a count).
  // It auto-checks in the normal `checks` map once all parts are done / the count hits target.
  const focusPartDone=(taskId,partId)=>{
    setFocusByDate(p=>{
      const arr=(p[vk]||[]).map(t=>{if(t.id!==taskId)return t;const parts=(t.parts||[]).map(pt=>pt.id===partId?{...pt,done:!pt.done}:pt);return{...t,parts};});
      const task=arr.find(t=>t.id===taskId);
      const allDone=task&&task.parts&&task.parts.length>0&&task.parts.every(pt=>pt.done);
      setChecks(c=>({...c,[vk]:{...(c[vk]||{}),[taskId]:allDone}}));
      return{...p,[vk]:arr};
    });
  };
  const focusCountStep=(taskId,delta)=>{
    setFocusByDate(p=>{
      const arr=(p[vk]||[]).map(t=>{if(t.id!==taskId)return t;const target=t.target||0;const count=Math.max(0,Math.min(target,(t.count||0)+delta));return{...t,count};});
      const task=arr.find(t=>t.id===taskId);
      const hit=task&&task.target>0&&(task.count||0)>=task.target;
      setChecks(c=>({...c,[vk]:{...(c[vk]||{}),[taskId]:hit}}));
      return{...p,[vk]:arr};
    });
  };
  const addBuiltFocus=()=>{
    const b=focusBuilder;if(!b||!b.text.trim())return;
    if(b.mode==="steps"){const parts=(b.parts||[]).filter(x=>x.text.trim());if(!parts.length)return;addFocus({id:uid(),text:b.text.trim(),diff:"medium",parts:parts.map(x=>({id:uid(),text:x.text.trim(),done:false}))});}
    else{const target=parseInt(b.target)||0;if(target<=0)return;addFocus({id:uid(),text:b.text.trim(),diff:"medium",target,count:0,unit:(b.unit||"").trim()});}
    setFocusBuilder(null);setFbStep("");
  };
  const removeFocus=(id)=>setFocusByDate(p=>({...p,[vk]:(p[vk]||[]).filter(t=>t.id!==id)}));
  const updateFocus=(id,updates)=>setFocusByDate(p=>({...p,[vk]:(p[vk]||[]).map(t=>t.id===id?{...t,...updates}:t)}));
  // ── Timed focus tasks (calendar) ── a task with `startMin` (minutes from midnight) + `durMin`
  // shows on the day calendar. Tasks without startMin stay in the normal list, untouched.
  const SLOT_MIN=30, PX_PER_MIN=1.0; // 30-min slots, 60px per slot (1px/min → tune below)
  const CAL_ROW_H=48; // px per 30-min slot
  const minToLabel=(m)=>{const h=Math.floor(m/60)%24,mm=m%60;const ap=h<12?"AM":"PM";const h12=h%12===0?12:h%12;return `${h12}:${String(mm).padStart(2,"0")} ${ap}`;};
  const addTimedFocus=(startMin,text,durMin=30)=>{if(!text||!text.trim())return;addFocus({id:uid(),text:text.trim(),startMin,durMin});};
  // Reorder exercises within the current split — reorders both the live draft and the saved template.
  const reorderExercises=(names)=>{
    setCurWkState(p=>{if(!p)return p;const byName={};p.exercises.forEach(e=>{byName[e.name]=e;});return{...p,exercises:names.map(n=>byName[n]).filter(Boolean)};});
    setSplits(p=>({...p,[gSplit]:names.slice()}));
  };
  // Add a strength exercise into the current split.
  const addStrengthExercise=(name)=>{
    const nm=(name||"").trim();if(!nm)return;
    setSplits(p=>({...p,[gSplit]:[...(p[gSplit]||[]),nm]}));
    setCurWkState(p=>({...p,exercises:[...p.exercises,{name:nm,sets:[{w:0,r:0},{w:0,r:0},{w:0,r:0}]}]}));
  };
  // Add a cardio/running exercise into the current split — logs distance + time alongside lifts.
  const addCardioExercise=(name)=>{
    const nm=(name||"").trim();if(!nm)return;
    setSplits(p=>({...p,[gSplit]:[...(p[gSplit]||[]),nm]}));
    setExMeta(p=>({...p,[nm.toLowerCase()]:{...(p[nm.toLowerCase()]||{}),kind:"cardio"}}));
    setCurWkState(p=>({...p,exercises:[...p.exercises,{name:nm,kind:"cardio",distance:0,distUnit:"mi",timeMin:0,sets:[]}]}));
  };
  const clampMin=(m)=>Math.max(0,Math.min(1440-SLOT_MIN,m));
  // Full-day calendar for timed focus tasks. Rebuilt for fluidity: drags track a LOCAL
  // offset (no state writes mid-drag) and commit once on release; a movement threshold keeps
  // taps as taps so checkboxes and slot-taps work. Google-Calendar-style now-line + 30-min grid.
  const FocusCalendar=({tasks,onCreate,onUpdate,onRemove,checks:dayChecks,onToggle,isToday})=>{
    const scrollRef=useRef(null);
    const [nowMin,setNowMin]=useState(()=>{const d=new Date();return d.getHours()*60+d.getMinutes();});
    // drag holds only transient visual state; committed to real task on release.
    const [dragId,setDragId]=useState(null);
    const drag=useRef(null); // {id,mode,startY,origStart,origDur,curStart,curDur,moved}
    const [tick,setTick]=useState(0); // forces re-render of the dragged block during a drag

    useEffect(()=>{const t=setInterval(()=>{const d=new Date();setNowMin(d.getHours()*60+d.getMinutes());},60000);return()=>clearInterval(t);},[]);
    useEffect(()=>{if(scrollRef.current){scrollRef.current.scrollTop=Math.max(0,((isToday?nowMin:480)-60)/SLOT_MIN*CAL_ROW_H);}},[]);

    const timed=tasks.filter(t=>typeof t.startMin==="number").sort((a,b)=>a.startMin-b.startMin);
    const THRESH=4; // px before a press becomes a drag

    const beginDrag=(e,t,mode)=>{
      const y=e.touches?e.touches[0].clientY:e.clientY;
      drag.current={id:t.id,mode,startY:y,origStart:t.startMin,origDur:t.durMin||30,curStart:t.startMin,curDur:t.durMin||30,moved:false};
      setDragId(t.id);
    };
    useEffect(()=>{
      if(!dragId)return;
      const move=(e)=>{
        const d=drag.current;if(!d)return;
        const y=e.touches?e.touches[0].clientY:e.clientY;
        const dy=y-d.startY;
        if(!d.moved&&Math.abs(dy)<THRESH)return; // still a tap
        d.moved=true;
        if(e.cancelable)e.preventDefault();
        const deltaMin=Math.round(dy/CAL_ROW_H*SLOT_MIN/15)*15; // snap 15
        if(d.mode==="move"){d.curStart=clampMin(d.origStart+deltaMin);}
        else{d.curDur=Math.max(15,Math.min(1440-d.origStart,d.origDur+deltaMin));}
        setTick(x=>x+1);
      };
      const up=()=>{
        const d=drag.current;
        if(d&&d.moved){
          if(d.mode==="move"&&d.curStart!==d.origStart)onUpdate(d.id,{startMin:d.curStart});
          else if(d.mode==="resize"&&d.curDur!==d.origDur)onUpdate(d.id,{durMin:d.curDur});
        }
        drag.current=null;setDragId(null);
      };
      window.addEventListener("mousemove",move);window.addEventListener("mouseup",up);
      window.addEventListener("touchmove",move,{passive:false});window.addEventListener("touchend",up);
      return()=>{window.removeEventListener("mousemove",move);window.removeEventListener("mouseup",up);window.removeEventListener("touchmove",move);window.removeEventListener("touchend",up);};
    },[dragId]);

    const hours=[];for(let h=0;h<24;h++)hours.push(h);
    return(
      <div ref={scrollRef} style={{position:"relative",maxHeight:"64vh",overflowY:"auto",WebkitOverflowScrolling:"touch",border:`1px solid ${C.hairline}`,borderRadius:14,background:C.surface}}>
        <div style={{position:"relative",height:`${24*2*CAL_ROW_H}px`}}>
          {/* hour rows — each hour is one label + two 30-min slots you can tap */}
          {hours.map(h=>{
            const topH=h*2*CAL_ROW_H;
            const lbl=(h===0?"12 AM":h<12?`${h} AM`:h===12?"12 PM":`${h-12} PM`);
            return(
              <div key={h} style={{position:"absolute",top:`${topH}px`,left:0,right:0,height:`${2*CAL_ROW_H}px`}}>
                <span style={{position:"absolute",left:8,top:-6,fontSize:10,color:C.textDim,fontFamily:FN.m,background:C.surface,padding:"0 3px"}}>{lbl}</span>
                <div onClick={()=>{if(!drag.current)onCreate(h*60);}} style={{position:"absolute",top:0,left:48,right:0,height:`${CAL_ROW_H}px`,borderTop:`1px solid ${C.hairline}`,cursor:"pointer"}}/>
                <div onClick={()=>{if(!drag.current)onCreate(h*60+30);}} style={{position:"absolute",top:`${CAL_ROW_H}px`,left:48,right:0,height:`${CAL_ROW_H}px`,borderTop:`1px dashed ${C.hairline}88`,cursor:"pointer"}}/>
              </div>
            );
          })}
          {/* now line */}
          {isToday&&<div style={{position:"absolute",top:`${nowMin/SLOT_MIN*CAL_ROW_H}px`,left:44,right:0,height:0,borderTop:"2px solid #3B82F6",zIndex:20,pointerEvents:"none"}}>
            <div style={{position:"absolute",left:-5,top:-5,width:9,height:9,borderRadius:"50%",background:"#3B82F6"}}/>
          </div>}
          {/* task blocks */}
          {timed.map(t=>{
            const d=drag.current;
            const isDragging=dragId===t.id&&d&&d.moved;
            const start=isDragging?d.curStart:t.startMin;
            const dur=isDragging&&d.mode==="resize"?d.curDur:(t.durMin||30);
            const top=start/SLOT_MIN*CAL_ROW_H;
            const height=Math.max(26,dur/SLOT_MIN*CAL_ROW_H);
            const done=dayChecks[t.id];
            const tall=height>=CAL_ROW_H;
            return(
              <div key={t.id} style={{position:"absolute",top:`${top}px`,left:52,right:8,height:`${height}px`,zIndex:isDragging?30:10,transition:isDragging?"none":"top 0.12s ease,height 0.12s ease"}}>
                <div
                  onMouseDown={e=>{if(e.button!==0)return;if(e.target.closest("[data-nodrag]"))return;beginDrag(e,t,"move");}}
                  onTouchStart={e=>{if(e.target.closest("[data-nodrag]"))return;beginDrag(e,t,"move");}}
                  style={{position:"relative",height:"100%",boxSizing:"border-box",background:done?C.surfaceDim:C.accent,border:`1px solid ${done?C.hairline:C.accent}`,borderRadius:9,padding:tall?"7px 9px":"0 9px",overflow:"hidden",boxShadow:isDragging?"0 10px 26px rgba(0,0,0,0.4)":"0 1px 3px rgba(0,0,0,0.15)",opacity:done?0.55:1,cursor:"grab",touchAction:"none",display:"flex",alignItems:tall?"flex-start":"center",gap:8}}>
                  <button data-nodrag onClick={e=>{e.stopPropagation();onToggle(t.id);}} style={{flexShrink:0,width:17,height:17,borderRadius:5,border:`2px solid ${done?C.accent:"#ffffffcc"}`,background:done?C.accent:"rgba(255,255,255,0.15)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",padding:0,marginTop:tall?1:0}}>
                    {done&&<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={C.accent==="#0AA063"?"#fff":C.btnText} strokeWidth="4" strokeLinecap="round"><path d="M20 6 9 17l-5-5"/></svg>}
                  </button>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12,fontWeight:600,color:done?C.textDim:(C.accent==="#0AA063"?"#fff":C.btnText),textDecoration:done?"line-through":"none",lineHeight:1.2,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:tall?2:1,WebkitBoxOrient:"vertical",wordBreak:"break-word"}}>{t.text}</div>
                    {tall&&<div style={{fontSize:9,color:done?C.textDim:(C.accent==="#0AA063"?"#ffffffcc":"#ffffffcc"),fontFamily:FN.m,marginTop:2}}>{minToLabel(start)} · {dur>=60?`${Math.floor(dur/60)}h${dur%60?` ${dur%60}m`:""}`:`${dur}m`}</div>}
                  </div>
                  <button data-nodrag onClick={e=>{e.stopPropagation();onRemove(t.id);}} style={{flexShrink:0,background:"transparent",border:"none",color:done?C.textDim:(C.accent==="#0AA063"?"#ffffffcc":"#ffffffaa"),fontSize:15,cursor:"pointer",lineHeight:1,padding:"0 2px"}}>×</button>
                  {/* resize handle */}
                  <div data-nodrag onMouseDown={e=>{e.stopPropagation();beginDrag(e,t,"resize");}} onTouchStart={e=>{e.stopPropagation();beginDrag(e,t,"resize");}} style={{position:"absolute",left:0,right:0,bottom:0,height:14,cursor:"ns-resize",display:"flex",alignItems:"flex-end",justifyContent:"center",touchAction:"none"}}>
                    <div style={{width:26,height:3,borderRadius:2,background:done?C.hairline:"#ffffffaa",marginBottom:3}}/>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const openEdit=(t,source)=>{setEditTask({task:t,source});setEditText(t.text);setEditDiff(t.diff);setEditGrp(t.grp||"morning");setEditProof(t.proof||false);};
  const saveEdit=()=>{
    if(!editTask||!editText.trim())return;
    const updates={text:editText.trim(),diff:editDiff,proof:editProof};
    if(editTask.source==="focus"){updateFocus(editTask.task.id,updates);}
    else{setTodos(p=>p.map(t=>t.id===editTask.task.id?{...t,...updates,grp:editGrp}:t));}
    setEditTask(null);
  };
  const deleteEditTask=()=>{
    if(!editTask)return;
    if(editTask.source==="focus"){removeFocus(editTask.task.id);}
    else{removeHabit(editTask.task.id);}
    setEditTask(null);
  };

  const startAddForm=(target)=>{setAddForm(target);setFText("");setFDiff(target==="focus"?"hard":"easy");setFProof(false);setFGrp(target==="focus"?"morning":target);};
  const submitAddForm=()=>{
    if(!fText.trim())return;
    const task={id:uid(),text:fText.trim(),diff:fDiff,proof:fProof};
    if(addForm==="focus"){addFocus(task);}
    else{setTodos(p=>[...p,{createdOn:dk(now),...task,grp:fGrp}]);}
    setAddForm(null);setFText("");
  };

  /* ─── NEW: Quick capture, reflections, sunday review ─── */
  const weekKey=(d=new Date())=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-x.getDay());return dk(x);};
  const curWeekKey=weekKey();
  const todayK=dk(now);
  useEffect(()=>{if(!quickText.trim()){setQuickPreview(null);return;}setQuickPreview(parseQuick(quickText));},[quickText]);
  const submitQuick=()=>{
    if(!quickPreview||!quickPreview.text)return;
    const{text,diff,proof,when,recurring,group}=quickPreview;
    const targetDate=whenToDate(when);const tk=dk(targetDate);
    const newTask={id:uid(),text,diff,proof};
    if(recurring)setTodos(p=>[...p,{createdOn:dk(now),...newTask,grp:group||"general"}]);
    else setFocusByDate(p=>({...p,[tk]:[...(p[tk]||[]),newTask]}));
    setQuickText("");setQuickPreview(null);setShowQuick(false);
  };
  const todayReflection=reflections[todayK];
  const reflectReady=now.getHours()>=settings.reflectHour&&!todayReflection&&!reflectDismissed[todayK];
  const startReflect=()=>{setReflectAnswers(["",""]);setShowReflect(true);};
  const saveReflect=()=>{
    const prompts=pickPrompts(todayCompletion.pct);
    const entries=prompts.map((p,i)=>({prompt:p,answer:reflectAnswers[i]||"",time:new Date().toISOString()})).filter(e=>e.answer.trim());
    if(entries.length>0)setReflections(p=>({...p,[todayK]:entries}));
    setShowReflect(false);
  };
  const reviewReady=now.getDay()===settings.reviewDay&&!reviews[curWeekKey]&&!reviewDismissed[curWeekKey];
  const startReview=()=>{setReviewStep(0);setReviewKept({});setReviewPriorities(weekPriorities[0]?[...weekPriorities,"","",""].slice(0,3):["","",""]);setShowReview(true);};
  const saveReview=()=>{
    setReviews(p=>({...p,[curWeekKey]:{numbers:weekRecap,kept:reviewKept,priorities:reviewPriorities.filter(x=>x.trim()),time:new Date().toISOString()}}));
    setWeekPriorities(reviewPriorities.filter(x=>x.trim()));
    setShowReview(false);
  };
  const weekReflections=useMemo(()=>{const out=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=dk(d);if(reflections[k])out.push({date:k,entries:reflections[k]});}return out;},[reflections]);
  const weakHabitsForReview=useMemo(()=>sortedH.filter(h=>h.rate<40).slice(0,5),[sortedH]);
  const strongHabitsForReview=useMemo(()=>sortedH.filter(h=>h.rate>=80).slice(0,5),[sortedH]);

  const[justChecked,setJustChecked]=useState({});
  // Chain builder state
  const[buildingChain,setBuildingChain]=useState(false);
  const[chainName,setChainName]=useState("");
  const[chainPicks,setChainPicks]=useState([]);
  const[stackStep,setStackStep]=useState(0); // 0=anchor, 1=new habit, 2=name/confirm
  const saveChain=()=>{if(!chainName.trim()||chainPicks.length<2)return;setChains(p=>[...p,{id:uid(),name:chainName.trim(),taskIds:chainPicks}]);setChainName("");setChainPicks([]);setBuildingChain(false);};
  const removeChain=id=>setChains(p=>p.filter(c=>c.id!==id));
  // Build a map: taskId → chain it belongs to
  const taskToChain=useMemo(()=>{const m={};chains.forEach(c=>{c.taskIds.forEach((tid,i)=>{m[tid]={chain:c,index:i,total:c.taskIds.length};});});return m;},[chains]);
  // Find which task in a chain is the next one to check (first uncompleted)
  const chainNextId=useMemo(()=>{const m={};chains.forEach(c=>{const next=c.taskIds.find(tid=>!dc[tid]);if(next)m[c.id]=next;});return m;},[chains,dc]);
  const flashChecked=(id)=>{setJustChecked(p=>({...p,[id]:true}));setTimeout(()=>setJustChecked(p=>{const n={...p};delete n[id];return n;}),420);};
  const celebrateGoal=()=>{setConfetti(true);setTimeout(()=>setConfetti(false),1600);};
  // Behavioral goals complete through a reflection check-in (not a plain tick). Tapping opens the
  // modal — pre-filled if already answered today — so the day's answer can be set or revised.
  const openReflection=(t)=>{
    const ex=(behavioralLog[t.id]||{})[vk];
    setBehavioralModal({todoId:t.id,date:vk,q:t.reflectQ||`Did you stay true to "${t.text}" today?`,text:t.text,draft:{answer:ex?.answer||"",note:ex?.note||""}});
  };
  const saveReflection=()=>{
    if(!behavioralModal)return;const{todoId,date,draft}=behavioralModal;
    if(!draft.answer)return;
    setBehavioralLog(p=>({...p,[todoId]:{...(p[todoId]||{}),[date]:{answer:draft.answer,note:(draft.note||"").trim(),t:Date.now()}}}));
    if(!(checks[date]||{})[todoId])flashChecked(todoId);
    setChecks(p=>({...p,[date]:{...(p[date]||{}),[todoId]:true}}));
    setBehavioralModal(null);
  };
  const clearReflection=()=>{
    if(!behavioralModal)return;const{todoId,date}=behavioralModal;
    setBehavioralLog(p=>{const n={...p};if(n[todoId]){const m={...n[todoId]};delete m[date];n[todoId]=m;}return n;});
    setChecks(p=>{const day={...(p[date]||{})};delete day[todoId];return{...p,[date]:day};});
    setBehavioralModal(null);
  };
  const handleCheck=(t)=>{
    if(t.behavioral){openReflection(t);return;}
    const wasOff=!dc[t.id];
    toggle(t);
    if(wasOff){
      setJustChecked(p=>({...p,[t.id]:true}));
      setTimeout(()=>setJustChecked(p=>{const n={...p};delete n[t.id];return n;}),420);
    }
  };

  /* ─── Task Row ─── */
  // Golden fluid completion flashes — goalId → timestamp
  const[goldFlash,setGoldFlash]=useState({});
  const flashGold=id=>{setGoldFlash(p=>({...p,[id]:true}));setTimeout(()=>setGoldFlash(p=>{const n={...p};delete n[id];return n;}),900);};

  // Swipe-to-delete helper for goal rows
  const SwipeRow=({children,onDelete,bg,border,padY=12})=>{
    const[sx,setSx]=useState(0);const[ss,setSs]=useState(null);const[hover,setHover]=useState(false);
    const ts=e=>{if(!onDelete)return;setSs(e.touches[0].clientX);};
    const tm=e=>{if(ss===null)return;const dx=e.touches[0].clientX-ss;if(dx<0)setSx(Math.max(dx,-72));else if(sx<0)setSx(Math.min(0,-72+dx));};
    const te=()=>{if(ss===null)return;setSs(null);if(sx<-36)setSx(-72);else setSx(0);};
    const open=sx<-10;
    return(<div data-swiperow style={{position:"relative",marginBottom:8,display:"flex",alignItems:"stretch"}}>
      {/* Swipe-revealed strip (mobile) */}
      {onDelete&&<div onClick={()=>{onDelete();setSx(0);}} style={{position:"absolute",right:0,top:0,bottom:0,width:72,background:C.red,borderTopRightRadius:10,borderBottomRightRadius:10,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",opacity:open?1:0,pointerEvents:open?"auto":"none",transition:"opacity 0.2s ease",zIndex:1}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg></div>}
      <div onTouchStart={ts} onTouchMove={tm} onTouchEnd={te} style={{flex:1,minWidth:0,position:"relative",padding:`${padY}px 14px`,paddingRight:onDelete?12:14,borderRadius:onDelete?"10px 0 0 10px":10,background:bg||C.surface,border:border||`1px solid ${C.hairline}`,borderRight:onDelete?"none":undefined,overflow:"hidden",transform:`translateX(${sx}px)`,transition:ss===null?"transform 0.3s ease":"none"}}>
        {children}
      </div>
      {/* Real, visible delete button — a normal flex sibling (not overlaid, not clipped). One click deletes. */}
      {onDelete&&<button type="button" onClick={()=>onDelete()} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} aria-label="Delete" title="Delete" style={{flexShrink:0,width:44,border:border||`1px solid ${C.hairline}`,borderLeft:"none",borderRadius:"0 10px 10px 0",background:hover?C.red:(bg||C.surface),color:hover?"#fff":C.red,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"background 0.15s ease,color 0.15s ease",WebkitTapHighlightColor:"transparent"}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg></button>}
    </div>);
  };

  // Golden liquid fill overlay — reusable for goal completions
  const GoldLiquid=({flashing,done})=>{
    if(!done&&!flashing)return null;
    return(<div style={{position:"absolute",inset:0,overflow:"hidden",borderRadius:10,pointerEvents:"none",borderLeft:`3px solid ${C.accentBright}`}}>
      {!flashing&&done&&<div style={{position:"absolute",inset:0,background:theme==="light"?"rgba(217,119,6,0.14)":"rgba(245,158,11,0.20)"}}/>}
      {flashing&&<div className="sweep-fill" style={{background:theme==="light"?"rgba(217,119,6,0.18)":"rgba(245,158,11,0.28)"}}/>}
    </div>);
  };

  const renderWeeklySection=()=>{
    const list=weeklyGoalHabits();const tk=dk(now);
    return(<>
      <div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
          <div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em"}}>Week of {fd(weekStartOf(now))} · resets Monday</div>
        </div>
        {list.length===0&&<div style={{textAlign:"center",padding:"30px 24px"}}>
          <div style={{width:54,height:54,borderRadius:16,background:C.accentSoft,color:C.accent,display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:16}}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div>
          <div style={{fontSize:16,fontWeight:700,fontFamily:FN.h,fontStyle:"italic",color:C.text,marginBottom:8}}>Weekly habits come from your Goals</div>
          <div style={{fontSize:12.5,color:C.textDim,fontWeight:500,lineHeight:1.6,maxWidth:300,margin:"0 auto 18px"}}>Create a <strong>Measurable</strong> goal in the <strong>Goals</strong> tab and set it to <strong>Weekly</strong>. It appears here automatically — log your time or count on any day toward the week's commitment.</div>
          <button className="press" onClick={()=>setTab("goals")} style={{display:"inline-flex",alignItems:"center",gap:6,background:"transparent",border:`1px solid ${C.hairline}`,borderRadius:10,padding:"9px 16px",color:C.textDim,fontSize:11.5,fontWeight:700,fontFamily:FN.b,cursor:"pointer"}}>Go to Goals <span style={{fontSize:13}}>→</span></button>
        </div>}
        {(()=>{if(list.length===0)return null;
          const days=wkDays(tk);const DOW=["M","T","W","T","F","S","S"];const AMBER="#E8A33D";
          const todayMid=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
          const gridCols="minmax(68px,1.25fr) repeat(7,1fr) 50px";
          const boxFmt=(a,sum)=>{if(weeklyUnit(a)==="count")return String(Math.round(sum));const m=Math.round(sum);if(m===0)return"";if(m<60)return m+"m";return m%60===0?(m/60)+"h":(Math.round(m/60*10)/10)+"h";};
          const openLog=(id,k)=>setWeeklyLogModal({goalId:id,date:k,draft:{h:"",m:"",amt:"",note:""},editId:null});
          return(<div>
            {/* Column header — day letters + dates, mirrors the habit grid */}
            <div style={{display:"grid",gridTemplateColumns:gridCols,gap:3,alignItems:"end",marginBottom:8,paddingRight:2}}>
              <div/>
              {days.map((k,i)=>{const d=pd(k);const isT=k===tk;return(<div key={k} style={{textAlign:"center"}}>
                <div style={{fontSize:9,fontFamily:FN.m,fontWeight:isT?800:600,color:isT?C.accent:C.textSec}}>{DOW[i]}</div>
                <div style={{fontSize:11,fontFamily:FN.m,fontWeight:isT?800:500,color:isT?C.accent:C.text}}>{d.getDate()}</div>
              </div>);})}
              <div style={{textAlign:"center",fontSize:8,fontFamily:FN.m,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em"}}>Left</div>
            </div>
            {list.map(a=>{const st=weeklyStats(a,tk);const unit=weeklyUnit(a);const done=st.pct>=100;const flash=justChecked[a.id];
              const remDisp=unit==="hours"?Math.round(st.remaining*10)/10:st.remaining;
              const lifeTot=+a.totalHours||0;const lifeDone=goalDone(a);const wkStreak=weeklyStreakFor(a);
              return(<div key={a.id} style={{marginBottom:12}}>
                <div style={{display:"grid",gridTemplateColumns:gridCols,gap:3,alignItems:"center"}}>
                  {/* Name + weekly commitment subtitle */}
                  <div onClick={()=>openLog(a.id,tk)} style={{minWidth:0,paddingRight:4,cursor:"pointer"}}>
                    <div style={{fontSize:13,fontWeight:600,fontFamily:FN.b,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{a.text}</div>
                    <div style={{fontSize:8.5,color:C.textDim,fontFamily:FN.m,fontWeight:700,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{a.weeklyCommit}{unit==="hours"?"h":` ${weeklyCountLabel(a)}`}/wk{wkStreak>0?` · 🔥${wkStreak}`:""}</div>
                  </div>
                  {/* One box per day — green with the logged amount, amber "+" for today-empty */}
                  {days.map(k=>{const sum=weeklyDaySum(a.id,k);const has=sum>0;const d=pd(k);const cdMid=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();const isT=k===tk;const isFuture=cdMid>todayMid;
                    const bg=has?(done?C.greenBright:C.green):(isT?`${AMBER}22`:"transparent");
                    const bd=has?"none":(isT?`1px solid ${AMBER}`:`1px solid ${C.hairline}`);
                    return(<div key={k} onClick={()=>{if(!isFuture)openLog(a.id,k);}} title={has?fmtWeeklyAmt(a,sum):""} style={{height:34,borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center",cursor:isFuture?"default":"pointer",opacity:isFuture?0.4:1,background:bg,border:bd,transition:"all 0.15s ease",animation:flash&&isT?"checkStamp 0.4s ease":"none"}}>
                      {has?<span style={{fontSize:10,fontWeight:800,fontFamily:FN.m,color:"#0B1120"}}>{boxFmt(a,sum)}</span>:isT?<span style={{fontSize:13,fontWeight:700,color:AMBER,lineHeight:1}}>+</span>:null}
                    </div>);})}
                  {/* Weekly number that counts down + percent complete */}
                  <div style={{textAlign:"center",lineHeight:1.15}}>
                    <div style={{fontSize:13,fontFamily:FN.m,fontWeight:800,color:done?C.greenBright:C.text}}>{done?"✓":`${remDisp}${unit==="hours"?"h":""}`}</div>
                    <div style={{fontSize:8.5,fontFamily:FN.m,fontWeight:700,color:done?C.greenBright:(st.pct>=50?C.accent:C.textDim)}}>{st.pct}%</div>
                  </div>
                </div>
                {/* Thin weekly progress bar under the row */}
                <div style={{height:4,background:C.surfaceDim,borderRadius:2,overflow:"hidden",marginTop:7}}><div style={{height:"100%",width:`${st.pct}%`,background:done?C.greenBright:C.accent,borderRadius:2,transition:"width 0.45s cubic-bezier(0.4,0,0.2,1)"}}/></div>
                {lifeTot>0&&<div style={{fontSize:8.5,color:C.textDim,fontFamily:FN.m,marginTop:4,textAlign:"right"}}>Lifetime {lifeDone}/{lifeTot}h</div>}
              </div>);})}
          </div>);})()}
      </div>
      {weeklyLogModal&&(()=>{const a=aspirations.find(x=>x.id===weeklyLogModal.goalId);if(!a)return null;
        const unit=weeklyUnit(a);const selDate=weeklyLogModal.date;const draft=weeklyLogModal.draft||{h:"",m:"",amt:"",note:""};
        const setDraft=pp=>setWeeklyLogModal(x=>({...x,draft:{...draft,...pp}}));
        const days=wkDays(dk(now));const dayEntries=weeklyDayEntries(a.id,selDate);
        const weekTotal=weeklySum(a.id,dk(now));const wkDisp=unit==="hours"?Math.round(weekTotal/60*10)/10:weekTotal;
        const canSave=unit==="hours"?((parseInt(draft.h)||0)*60+(parseInt(draft.m)||0)>0):(parseFloat(draft.amt)>0);
        const saveEntry=()=>{let amt;if(unit==="hours")amt=(parseInt(draft.h)||0)*60+(parseInt(draft.m)||0);else amt=parseFloat(draft.amt)||0;if(amt<=0)return;if(weeklyLogModal.editId)updateWeeklyEntry(a.id,weeklyLogModal.editId,{amt,note:(draft.note||"").trim()});else addWeeklyEntry(a.id,selDate,amt,draft.note);setWeeklyLogModal(x=>({...x,draft:{h:"",m:"",amt:"",note:""},editId:null}));};
        const editEntry=e=>{if(unit==="hours")setWeeklyLogModal(x=>({...x,editId:e.id,draft:{h:String(Math.floor(e.amt/60)||""),m:String(e.amt%60||""),note:e.note||"",amt:""}}));else setWeeklyLogModal(x=>({...x,editId:e.id,draft:{amt:String(e.amt),note:e.note||"",h:"",m:""}}));};
        const DOW=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
        return(<div style={{position:"fixed",inset:0,zIndex:600,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={()=>setWeeklyLogModal(null)}>
          <div style={{position:"absolute",inset:0,background:"rgba(5,8,16,0.75)",backdropFilter:"blur(8px)"}}/>
          <div onClick={e=>e.stopPropagation()} style={{position:"relative",background:C.bg,width:"100%",maxWidth:480,maxHeight:"92vh",overflowY:"auto",borderTopLeftRadius:22,borderTopRightRadius:22,border:`1px solid ${C.hairline}`,padding:"18px 20px 26px",animation:"overlayIn 0.22s ease"}} className="hide-scroll">
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
              <span style={{fontSize:16,fontWeight:800,color:C.text,fontFamily:FN.h}}>Log · {a.text}</span>
              <button className="press" onClick={()=>setWeeklyLogModal(null)} style={{background:"transparent",border:"none",color:C.accent,fontSize:14,fontWeight:700,fontFamily:FN.b,cursor:"pointer"}}>Done</button>
            </div>
            {/* day picker — this week */}
            <div className="hide-scroll" style={{display:"flex",gap:6,overflowX:"auto",marginBottom:16,paddingBottom:2}}>
              {days.map((d,i)=>{const on=d===selDate;const sum=weeklyDaySum(a.id,d);const isFuture=pd(d)>pd(dk(now));const dt=pd(d);return(
                <button key={d} disabled={isFuture} onClick={()=>setWeeklyLogModal(x=>({...x,date:d,draft:{h:"",m:"",amt:"",note:""},editId:null}))} className="press" style={{flex:"0 0 auto",width:46,padding:"7px 0",borderRadius:11,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:C.surface,cursor:isFuture?"default":"pointer",opacity:isFuture?0.35:1,display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
                  <span style={{fontSize:9,fontWeight:700,color:on?C.btnText:C.textDim,textTransform:"uppercase"}}>{DOW[i]}</span>
                  <span style={{fontSize:14,fontWeight:800,color:on?C.btnText:C.text,fontFamily:FN.h,lineHeight:1}}>{dt.getDate()}</span>
                  <span style={{width:5,height:5,borderRadius:"50%",background:sum>0?(on?C.btnText:C.green):"transparent"}}/>
                </button>);})}
            </div>
            {/* entry input */}
            <div style={{fontSize:12,color:C.textDim,marginBottom:9}}>{weeklyLogModal.editId?"Edit entry":unit==="hours"?"How much time did you spend?":"How many did you do?"}</div>
            {unit==="hours"?<div style={{display:"flex",gap:10,marginBottom:12}}>
              <div style={{flex:1}}><input type="number" inputMode="numeric" value={draft.h} onChange={e=>setDraft({h:e.target.value})} placeholder="0" style={{...inp,textAlign:"center",marginBottom:0}}/><div style={{fontSize:9.5,color:C.textDim,fontWeight:700,textAlign:"center",marginTop:4,textTransform:"uppercase"}}>Hours</div></div>
              <div style={{flex:1}}><input type="number" inputMode="numeric" value={draft.m} onChange={e=>setDraft({m:e.target.value})} placeholder="0" style={{...inp,textAlign:"center",marginBottom:0}}/><div style={{fontSize:9.5,color:C.textDim,fontWeight:700,textAlign:"center",marginTop:4,textTransform:"uppercase"}}>Minutes</div></div>
            </div>:<div style={{marginBottom:12}}><input type="number" inputMode="decimal" value={draft.amt} onChange={e=>setDraft({amt:e.target.value})} placeholder="1" style={{...inp,textAlign:"center",marginBottom:0}}/><div style={{fontSize:9.5,color:C.textDim,fontWeight:700,textAlign:"center",marginTop:4,textTransform:"uppercase"}}>Count</div></div>}
            <input value={draft.note} onChange={e=>setDraft({note:e.target.value})} placeholder="Add a short note (optional)" style={{...inp,marginBottom:12}}/>
            <button className="press" onClick={saveEntry} disabled={!canSave} style={{...btnB,width:"100%",opacity:canSave?1:0.45,cursor:canSave?"pointer":"default",marginBottom:weeklyLogModal.editId?8:0}}>{weeklyLogModal.editId?"Save changes":"Save entry"}</button>
            {weeklyLogModal.editId&&<button className="press" onClick={()=>setWeeklyLogModal(x=>({...x,editId:null,draft:{h:"",m:"",amt:"",note:""}}))} style={{...btnG,width:"100%"}}>Cancel edit</button>}
            {/* entries for the selected day */}
            {dayEntries.length>0&&<div style={{marginTop:18}}>
              <div style={{fontSize:10.5,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:8}}>{pd(selDate).toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"})} · {fmtWeeklyAmt(a,weeklyDaySum(a.id,selDate))}</div>
              {dayEntries.map(e=>(<div key={e.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 0",borderTop:`1px solid ${C.hairline}`}}>
                <span style={{fontSize:13.5,fontWeight:800,color:C.text,fontFamily:FN.m,minWidth:56}}>{fmtWeeklyAmt(a,e.amt)}</span>
                <span style={{flex:1,minWidth:0,fontSize:12,color:C.textDim,fontWeight:500,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{e.note||"—"}</span>
                <button className="press" onClick={()=>editEntry(e)} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",padding:4}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
                <button className="press" onClick={()=>deleteWeeklyEntry(a.id,e.id)} style={{background:"transparent",border:"none",color:C.red,cursor:"pointer",padding:4,opacity:0.8}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button>
              </div>))}
            </div>}
            <div style={{marginTop:16,paddingTop:14,borderTop:`1px solid ${C.hairline}`,display:"flex",justifyContent:"space-between",fontSize:11.5,fontFamily:FN.m,fontWeight:700}}>
              <span style={{color:C.textDim}}>This week</span>
              <span style={{color:C.text}}>{wkDisp}{unit==="hours"?" h":` ${weeklyCountLabel(a)}`} / {a.weeklyCommit}{unit==="hours"?" h":` ${weeklyCountLabel(a)}`}</span>
            </div>
          </div>
        </div>);})()}
    </>);
  };

  const TRow=({t,big,onEdit,onDelete})=>{
    const on=dc[t.id];const flash=justChecked[t.id];const link=taskToChain[t.id];const isNext=link&&chainNextId[link.chain.id]===t.id&&!on;
    // Goal-linked habits (generated from a long-term goal) get a distinct gold treatment so they read
    // as coming from the Goals tab. Behavioral ones also carry their reflection answer for the day.
    const goalLinked=t.behavioral||t.measurableDaily;
    const refl=t.behavioral?(behavioralLog[t.id]||{})[vk]:null;
    const REFL_CLR={yes:C.greenBright,partly:"#E8A33D",no:C.textDim};
    const[swipeX,setSwipeX]=useState(0);const[swipeStart,setSwipeStart]=useState(null);
    const onTouchStart=e=>{if(!onDelete)return;setSwipeStart(e.touches[0].clientX);};
    const onTouchMove=e=>{if(swipeStart===null)return;const dx=e.touches[0].clientX-swipeStart;if(dx<0)setSwipeX(Math.max(dx,-80));else if(swipeX<0)setSwipeX(Math.min(0,swipeX+dx));};
    const onTouchEnd=()=>{if(swipeStart===null)return;setSwipeStart(null);if(swipeX<-50)setSwipeX(-72);else setSwipeX(0);};
    return(
    <div data-swiperow style={{position:"relative",marginBottom:big?10:8,marginLeft:link?14:0}}>
      {onDelete&&swipeX<0&&<div onClick={onDelete} style={{position:"absolute",right:0,top:0,bottom:0,width:72,background:C.red,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg></div>}
    <div className={`task-row${flash?" just-checked":""}`} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} style={{position:"relative",display:"flex",alignItems:"center",gap:big?14:12,padding:big?"18px 18px":"14px 16px",borderRadius:10,background:C.surface,border:`1px solid ${isNext?C.accent:(goalLinked&&!on?(C.accentMed||C.accent):C.hairline)}`,borderLeft:goalLinked&&!on?`3px solid ${C.accent}`:undefined,opacity:on?0.65:1,animation:isNext?"chainPulse 2.4s ease-in-out infinite":"none",overflow:"hidden",transform:`translateX(${swipeX}px)`,transition:swipeStart===null?"transform 0.3s ease, opacity 0.5s ease":"none"}}>
      {/* Behavioral goal — faint gold wash so it's clearly set apart from ordinary daily habits */}
      {t.behavioral&&!on&&<div style={{position:"absolute",inset:0,pointerEvents:"none",background:theme==="light"?"rgba(217,119,6,0.06)":"rgba(245,158,11,0.09)"}}/>}
      {on&&<div style={{position:"absolute",inset:0,borderRadius:10,pointerEvents:"none",overflow:"hidden",borderLeft:`3px solid ${C.green}`}}>
        {/* Settled state — solid soft green once the sweep has finished */}
        {!flash&&<div style={{position:"absolute",inset:0,background:theme==="light"?"rgba(5,150,105,0.10)":"rgba(52,211,153,0.18)"}}/>}
        {/* Sweep animation — fills left-to-right via clip-path, 360ms */}
        {flash&&<div className="sweep-fill" style={{background:theme==="light"?"rgba(5,150,105,0.14)":"rgba(52,211,153,0.24)"}}/>}
      </div>}
      {link&&<div style={{position:"absolute",left:-14,top:0,bottom:0,width:14,display:"flex",flexDirection:"column",alignItems:"center",zIndex:1}}>
        {link.index>0&&<div style={{flex:1,width:2,background:C.accent,opacity:0.5}}/>}
        <div style={{width:8,height:8,borderRadius:"50%",background:on?C.accent:isNext?C.accent:C.surfaceHi,border:`1.5px solid ${C.accent}`,flexShrink:0}}/>
        {link.index<link.total-1&&<div style={{flex:1,width:2,background:C.accent,opacity:0.5}}/>}
      </div>}
      <div onClick={()=>handleCheck(t)} style={{position:"relative",zIndex:2,width:big?24:22,height:big?24:22,borderRadius:7,flexShrink:0,border:on?"none":`2px solid ${C.textDim}`,background:on?`linear-gradient(135deg,${C.greenBright},${C.green})`:"transparent",boxShadow:on?`0 2px 8px ${C.green}55`:"none",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",transition:"all 0.2s cubic-bezier(0.34,1.4,0.5,1)"}}>{on&&<svg width={big?15:13} height={big?15:13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>}</div>
      {t.diff&&DIFF[t.diff]&&<div style={{position:"relative",zIndex:2,width:4,height:big?26:20,borderRadius:2,background:DIFF[t.diff].color,flexShrink:0,opacity:on?0.4:1}}/>}
      <span onClick={()=>handleCheck(t)} style={{position:"relative",zIndex:2,flex:1,fontSize:big?15:13,fontWeight:500,fontFamily:big?FN.h:FN.b,fontStyle:big?"italic":"normal",color:on?C.textDim:C.text,cursor:"pointer",transition:"color 0.4s ease"}}>{t.text}</span>
      {t.behavioral&&<span onClick={()=>openReflection(t)} style={{position:"relative",zIndex:2,display:"inline-flex",alignItems:"center",gap:6,flexShrink:0,cursor:"pointer"}}>
        {refl&&<span title={`Reflected: ${refl.answer}`} style={{width:8,height:8,borderRadius:"50%",background:REFL_CLR[refl.answer]||C.textDim,flexShrink:0}}/>}
        <span style={{fontSize:8.5,fontWeight:800,color:C.accent,background:`${C.accent}1F`,border:`1px solid ${C.accent}55`,borderRadius:5,padding:"2px 6px",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.05em"}}>✨ Goal</span>
      </span>}
      {t.measurableDaily&&<span style={{position:"relative",zIndex:2,display:"inline-flex",alignItems:"center",gap:6,flexShrink:0}}>
        <span style={{fontSize:9,fontWeight:800,color:C.accent,fontFamily:FN.m,whiteSpace:"nowrap"}}>{t.measureUnit==="count"?`${t.dailyCommit} ${t.unitLabel||"×"}`:fmtHrsLabel(t.dailyCommit)}<span style={{color:C.textDim,fontWeight:600}}>/day</span></span>
        <span style={{fontSize:8.5,fontWeight:800,color:C.accent,background:`${C.accent}1F`,border:`1px solid ${C.accent}55`,borderRadius:5,padding:"2px 6px",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.05em"}}>Goal</span>
      </span>}
      {t.experimental&&(()=>{const st=habitStreakFor(t.id);return(<span style={{position:"relative",zIndex:2,display:"inline-flex",alignItems:"center",gap:5,flexShrink:0}}><span style={{fontSize:8.5,fontWeight:800,color:C.accent,background:`${C.accent}1F`,border:`1px solid ${C.accent}55`,borderRadius:5,padding:"2px 6px",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.05em"}}>🧪 Test</span><span style={{fontSize:9.5,fontWeight:800,color:st>=1?"#E8A33D":C.textDim,fontFamily:FN.m}}>{st}/30</span></span>);})()}
      {!t.experimental&&t.diff&&DIFF[t.diff]&&<span style={{position:"relative",zIndex:2,fontSize:9,fontWeight:700,fontFamily:FN.m,color:DIFF[t.diff].color,background:DIFF[t.diff].bg,borderRadius:4,padding:"2px 7px",flexShrink:0,opacity:on?0.5:1}}>{DIFF[t.diff].label}</span>}
      {t.proof&&<svg style={{position:"relative",zIndex:2}} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.textDim} strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>}
      {onEdit&&<button onClick={e=>{e.stopPropagation();onEdit();}} style={{position:"relative",zIndex:2,background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:12,padding:"2px 6px"}}>edit</button>}
    </div>
    </div>);};

  /* Daily focus task row — strike + pop animation on complete, then it moves to the Done list. */
  const FocusDailyRow=({t})=>{
    const completing=!!completingFocus[t.id];
    const d=t.diff&&DIFF[t.diff];
    // Multi-part: steps checklist
    if(t.parts&&t.parts.length>0){
      const doneN=t.parts.filter(p=>p.done).length;
      return(<div style={{padding:"11px 13px",borderRadius:10,background:C.surface,border:`1px solid ${C.hairline}`,marginBottom:8}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
          <span style={{flex:1,fontSize:15,fontWeight:600,fontFamily:FN.b,color:C.text}}>{t.text}</span>
          <span style={{fontSize:10,fontFamily:FN.m,fontWeight:700,color:doneN===t.parts.length?C.greenBright:C.textDim}}>{doneN}/{t.parts.length}</span>
        </div>
        <div style={{height:5,background:C.surfaceDim,borderRadius:3,overflow:"hidden",marginBottom:9}}><div style={{height:"100%",width:`${doneN/t.parts.length*100}%`,background:doneN===t.parts.length?C.greenBright:C.accent,borderRadius:3,transition:"width 0.3s ease"}}/></div>
        {t.parts.map(pt=>(
          <div key={pt.id} onClick={()=>focusPartDone(t.id,pt.id)} style={{display:"flex",alignItems:"center",gap:9,padding:"6px 0",cursor:"pointer"}}>
            <div style={{width:18,height:18,borderRadius:5,flexShrink:0,border:`1.5px solid ${pt.done?C.greenBright:C.hairline}`,background:pt.done?C.greenBright:"transparent",display:"flex",alignItems:"center",justifyContent:"center"}}>{pt.done&&<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"><path d="M20 6 9 17l-5-5"/></svg>}</div>
            <span style={{fontSize:13,color:pt.done?C.textDim:C.text,textDecoration:pt.done?"line-through":"none"}}>{pt.text}</span>
          </div>
        ))}
      </div>);
    }
    // Multi-part: numeric counter
    if(t.target>0){
      const count=t.count||0;const pct=Math.min(100,count/t.target*100);const hit=count>=t.target;
      return(<div style={{padding:"11px 13px",borderRadius:10,background:C.surface,border:`1px solid ${C.hairline}`,marginBottom:8}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
          <span style={{flex:1,fontSize:15,fontWeight:600,fontFamily:FN.b,color:C.text}}>{t.text}</span>
          <span style={{fontSize:12,fontFamily:FN.m,fontWeight:800,color:hit?C.greenBright:C.text}}>{count}<span style={{color:C.textDim,fontWeight:600}}>/{t.target}{t.unit?` ${t.unit}`:""}</span></span>
        </div>
        <div style={{height:5,background:C.surfaceDim,borderRadius:3,overflow:"hidden",marginBottom:10}}><div style={{height:"100%",width:`${pct}%`,background:hit?C.greenBright:C.accent,borderRadius:3,transition:"width 0.3s ease"}}/></div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          <button onClick={()=>focusCountStep(t.id,-1)} style={{width:34,height:34,borderRadius:8,border:`1px solid ${C.hairline}`,background:C.surfaceDim,color:C.text,fontSize:18,cursor:"pointer",lineHeight:1}}>−</button>
          <button onClick={()=>focusCountStep(t.id,1)} style={{flex:1,height:34,borderRadius:8,border:"none",background:C.accent,color:C.btnText,fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:FN.b}}>+1</button>
          <button onClick={()=>focusCountStep(t.id,5)} style={{width:44,height:34,borderRadius:8,border:`1px solid ${C.hairline}`,background:C.surfaceDim,color:C.text,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:FN.m}}>+5</button>
        </div>
      </div>);
    }
    return(<div className={completing?"focus-complete":""} style={{display:"flex",alignItems:"center",gap:11,padding:"13px 4px",marginBottom:7,borderBottom:`1px solid ${C.hairline}`}}>
      <div onClick={()=>!completing&&completeFocusTask(t)} style={{width:24,height:24,borderRadius:7,border:completing?"none":`2px solid ${C.textDim}`,background:completing?`linear-gradient(135deg,${C.greenBright},${C.green})`:"transparent",boxShadow:completing?`0 2px 8px ${C.green}55`:"none",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",transition:"all 0.2s cubic-bezier(0.34,1.4,0.5,1)",flexShrink:0}}>{completing&&<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>}</div>
      {d&&<div style={{width:4,height:24,borderRadius:2,background:d.color,flexShrink:0,opacity:completing?0.4:1}}/>}
      <span onClick={()=>!completing&&completeFocusTask(t)} style={{flex:1,position:"relative",fontSize:15.5,fontWeight:500,fontFamily:FN.b,color:completing?C.textDim:C.text,cursor:"pointer"}}>
        {t.text}
        {completing&&<span style={{position:"absolute",left:0,top:"52%",height:2,width:"100%",background:C.green,transformOrigin:"left center",animation:"focusStrike 0.28s ease forwards"}}/>}
      </span>
      {d&&<span style={{fontSize:9,fontWeight:700,fontFamily:FN.m,color:d.color,background:d.bg,borderRadius:4,padding:"2px 7px",flexShrink:0,opacity:completing?0.5:1}}>{d.label}</span>}
    </div>);
  };
  /* Completed focus tasks for the viewed day — tap to restore. Reused in Today→Focus and Goals→Focus. */
  const renderFocusDone=()=>{
    const done=focusTasks.filter(t=>dc[t.id]&&!completingFocus[t.id]);
    if(done.length===0)return null;
    return(<div style={{marginTop:18}}>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
        <span style={{fontSize:10,fontWeight:700,color:C.green,textTransform:"uppercase",letterSpacing:"0.08em"}}>Done {isToday?"Today":""}</span>
        <span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{done.length}</span>
        <div style={{flex:1,height:1,background:C.hairline}}/>
      </div>
      {done.map(t=>(<div key={t.id} onClick={()=>restoreFocusTask(t)} className="card-enter" style={{display:"flex",alignItems:"center",gap:11,padding:"10px 4px",borderBottom:`1px solid ${C.hairline}`,cursor:"pointer"}} title="Tap to restore">
        <div style={{width:23,height:23,borderRadius:7,background:C.greenBright,display:"flex",alignItems:"center",justifyContent:"center",color:C.btnText,fontSize:13,fontWeight:800,flexShrink:0}}>✓</div>
        <span style={{flex:1,fontSize:14,color:C.textDim,textDecoration:"line-through",fontFamily:FN.h,fontStyle:"italic"}}>{t.text}</span>
        {t.diff&&DIFF[t.diff]&&<span style={{fontSize:9,fontWeight:700,fontFamily:FN.m,color:C.textDim,background:C.surfaceDim,borderRadius:4,padding:"2px 7px",flexShrink:0}}>{DIFF[t.diff].label}</span>}
      </div>))}
    </div>);
  };

  const mainTabs=[{k:"today",l:"Today",i:Icons.today},{k:"groups",l:"Journal",i:Icons.journal},{k:"analytics",l:"Analytics",i:Icons.analytics},{k:"goals",l:"Goals",i:Icons.goals},{k:"career",l:"Career",i:Icons.career},{k:"diet",l:"Diet",i:Icons.diet},{k:"workout",l:"Health",i:Icons.workout},{k:"budget",l:"Budget",i:Icons.budget}];

  /* ─── Analytics: on-graph value labels (declutters automatically on longer ranges) ─── */
  const anLabel=(count,unit,color)=>(props)=>{const {x,y,value,index}=props;if(value==null||x==null||y==null)return null;const step=count<=8?1:count<=16?2:count<=31?3:Math.ceil(count/9);if(index%step!==0&&index!==count-1)return null;return <text x={x} y={y-7} textAnchor="middle" fontSize={9} fontWeight={700} fill={color}>{value}{unit||""}</text>;};

  /* ─── Shared Focus-Mode goal components (used by Today Flow Mode AND the structured split-screen) ─── */
  const FOCUS_PURPLE="#A78BFA";
  const SectionHeader=({title,color,count})=>(
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,marginTop:18}}>
      <div style={{width:8,height:8,borderRadius:2,background:color}}/>
      <span style={{fontSize:11,fontWeight:800,color,textTransform:"uppercase",letterSpacing:"0.1em"}}>{title}</span>
      <span style={{fontSize:9,fontFamily:FN.m,color:C.textDim,fontWeight:700}}>{count}</span>
    </div>
  );
  const GoalCard=({goal,color,badge,summary,children})=>{
    const collapsed=focusCollapsed[goal.id];
    const done=goal.done!=null?goal.done:(goal.current!=null?goal.current:0);
    const total=goal.total!=null?goal.total:(goal.target!=null?goal.target:0);
    const pct=total>0?Math.round(Math.min(100,done/total*100)):0;
    const complete=total>0&&pct>=100;
    return(<div className={completingGoal[goal.id]==="monthly"?"monthly-done":completingGoal[goal.id]?"weekly-done":""} style={{marginBottom:8,borderRadius:12,background:C.surface,border:`1px solid ${complete?color:C.hairline}`,borderLeft:`3px solid ${color}`,overflow:"hidden",transition:"border-color 0.3s ease"}}>
      <div onClick={()=>setFocusCollapsed(p=>({...p,[goal.id]:!p[goal.id]}))} style={{display:"flex",alignItems:"center",gap:12,padding:"14px 16px",cursor:"pointer"}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:9,fontFamily:FN.m,color,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:2}}>{badge}</div>
          <div style={{fontSize:15,fontWeight:500,fontFamily:FN.h,fontStyle:"italic",color:C.text,overflow:"hidden",textOverflow:"ellipsis"}}>{goal.text}</div>
          {total>0&&<div style={{marginTop:8,display:"flex",alignItems:"center",gap:8}}><div style={{flex:1,height:5,background:C.surfaceDim,borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:complete?C.greenBright:color,borderRadius:3,transition:"width 0.45s cubic-bezier(0.4,0,0.2,1)"}}/></div><span style={{fontSize:10,fontFamily:FN.m,fontWeight:700,color:complete?C.greenBright:color}}>{done}/{total}</span></div>}
        </div>
        {total>0?<div style={{flexShrink:0}}><Ring value={done} goal={total||1} size={40} stroke={4} color={complete?C.greenBright:color}><span style={{fontSize:complete?12:9,fontWeight:800,fontFamily:FN.m,color:complete?C.greenBright:C.text}}>{complete?"✓":`${pct}%`}</span></Ring></div>:<span style={{fontSize:11,fontFamily:FN.m,fontWeight:700,color,flexShrink:0}}>{summary}</span>}
        <span style={{fontSize:12,color:C.textDim,transform:collapsed?"none":"rotate(180deg)",transition:"transform 0.2s ease",flexShrink:0}}>▾</span>
      </div>
      {!collapsed&&<div style={{padding:"0 16px 12px"}}>{children}</div>}
    </div>);
  };
  const StepRow=({done,active,text,onToggle,color,flashKey})=>{const flash=justChecked[flashKey];return(
    <div onClick={onToggle} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 0",cursor:"pointer",borderTop:`1px solid ${C.hairline}`}}>
      <div style={{width:18,height:18,borderRadius:4,border:`1.5px solid ${done?C.greenBright:active?color:C.textDim}`,background:done?C.greenBright:"transparent",display:"flex",alignItems:"center",justifyContent:"center",color:C.btnText,fontSize:10,fontWeight:800,flexShrink:0,transition:"all 0.2s ease",animation:flash?"checkStamp 0.4s ease":"none"}}>{done&&"✓"}</div>
      <span style={{position:"relative",fontSize:13,color:done?C.textDim:C.text,fontWeight:active&&!done?700:400,flex:1}}>{text}<span style={{position:"absolute",left:0,top:"52%",height:1.5,width:"100%",background:C.green,transformOrigin:"left center",transform:done&&!flash?"scaleX(1)":"scaleX(0)",animation:flash?"strikeSweep 0.32s ease forwards":"none",opacity:done?1:0}}/></span>
      {active&&!done&&<span style={{fontSize:8,fontFamily:FN.m,color,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em"}}>Next</span>}
    </div>);
  };
  // The one Monthly Goals interface — rendered identically in Flow Mode and the structured split-screen.
  const renderMonthlyGoals=()=>{
    const monthlyGoals=monthlyFocusGoals;
    if(monthlyGoals.length===0)return null;
    return(<>
      <SectionHeader title="Monthly Goals" color={FOCUS_PURPLE} count={monthlyGoals.length}/>
      {monthlyGoals.map(goal=>{
        if(goal.kind==="steps"){
          const activeId=goal.steps.find(s=>!s.done)?.id;
          return(<GoalCard key={goal.id} goal={goal} color={FOCUS_PURPLE} badge="Monthly" summary={`${goal.done}/${goal.total}`}>
            {goal.steps.map(s=><StepRow key={s.id} done={s.done} active={s.id===activeId} text={s.text} color={FOCUS_PURPLE} flashKey={s.id} onToggle={()=>toggleMonthlyStep(goal.id,s.id)} />)}
          </GoalCard>);
        }
        const flash=justChecked[goal.id];const done=goal.complete;const fullyDone=!!goal.completedOn;
        return(<div key={goal.id} onClick={()=>{if(!fullyDone)toggleMonthlyAction(goal.id);}} className={`task-row${flash?" just-checked":""}`} style={{display:"flex",alignItems:"center",gap:14,padding:"16px 18px",marginBottom:8,borderRadius:10,background:C.surface,border:`1px solid ${done?C.greenBright:C.hairline}`,borderLeft:`3px solid ${done?C.greenBright:FOCUS_PURPLE}`,cursor:fullyDone?"default":"pointer",opacity:done?0.75:1}}>
          <div style={{width:22,height:22,borderRadius:4,flexShrink:0,border:`1.5px solid ${done?C.greenBright:C.textDim}`,background:done?C.greenBright:"transparent",display:"flex",alignItems:"center",justifyContent:"center",color:C.btnText,fontSize:12,fontWeight:800}}>{done&&"✓"}</div>
          <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:2}}>
            <span style={{fontSize:9,fontFamily:FN.m,color:FOCUS_PURPLE,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em"}}>Monthly{goal.implementationIntention?` · ${goal.implementationIntention}`:""}</span>
            <span style={{position:"relative",display:"inline-block",alignSelf:"flex-start",fontSize:15,fontWeight:500,fontFamily:FN.h,fontStyle:"italic",color:done?C.textDim:C.text}}>{goal.actionText}<span className={flash?"strike-line animate":"strike-line"} style={done?undefined:{display:"none"}}/></span>
          </div>
        </div>);
      })}
    </>);
  };

  /* ═══ RENDER ═══ */
  return(
    <div style={{"--acc":C.accent,"--acc-soft":C.accentSoft,"--tdim":C.textDim,background:C.bg,minHeight:"100vh",color:C.text,fontFamily:FN.b,display:"flex",flexDirection:"column",transition:"background 0.4s ease, color 0.4s ease"}}>
      <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&family=Caveat:wght@400;500;600;700&display=swap" rel="stylesheet" />
      {/* #8/#9 — Carryover modal: choose how the remaining work is redistributed */}
      {carryPrompt&&(()=>{const c=carryPrompt;const nm=new Date(now.getFullYear(),now.getMonth()+1,1);
        const nmEnd=new Date(nm.getFullYear(),nm.getMonth()+1,0);const days=nmEnd.getDate();
        const monthName=nm.toLocaleDateString("en-US",{month:"long"});
        const evenPerDay=Math.round((c.remaining/days)*10)/10;
        return(
        <div onClick={()=>setCarryPrompt(null)} style={{position:"fixed",inset:0,zIndex:400,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:440,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px",maxHeight:"86vh",overflowY:"auto"}}>
            <div style={{...lbl,marginBottom:6}}>Carry into {c.kind==="month"?monthName:"next week"}</div>
            <div style={{fontSize:13,color:C.textSec||C.text,lineHeight:1.5,marginBottom:16}}>
              <b>{c.goal.text}</b> — <b>{c.remaining}{c.kind==="month"?"h":""}</b> remaining.
              {c.kind==="month"&&<> Spread evenly that's <b>{evenPerDay}h/day</b> across {days} days.</>}
            </div>
            {c.kind==="month"?(<>
              <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:8}}>How much per day?</div>
              <div style={{display:"flex",gap:8,marginBottom:16,flexWrap:"wrap"}}>
                {[evenPerDay,Math.round(evenPerDay*1.5*10)/10,Math.round(evenPerDay*2*10)/10].filter((v,i,arr)=>v>0&&arr.indexOf(v)===i).map(v=>(
                  <button key={v} onClick={()=>answerCarry(c,"carried",v)} className="press" style={{flex:1,minWidth:90,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:10,padding:"12px 8px",cursor:"pointer",fontFamily:FN.b}}>
                    <div style={{fontSize:17,fontWeight:800,color:C.accent,fontFamily:FN.m,lineHeight:1}}>{v}h</div>
                    <div style={{fontSize:8,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:4}}>per day · {Math.ceil(c.remaining/v)}d</div>
                  </button>
                ))}
              </div>
              <button onClick={()=>answerCarry(c,"carried",evenPerDay)} style={{...btnB,width:"100%",marginBottom:8}}>Carry all {c.remaining}h into {monthName}</button>
            </>):(
              <button onClick={()=>answerCarry(c,"carried")} style={{...btnB,width:"100%",marginBottom:8}}>Continue into next week</button>
            )}
            <button onClick={()=>setCarryPrompt(null)} style={{...btnG,width:"100%"}}>Cancel</button>
          </div>
        </div>);
      })()}
      {/* Ask-once categorization — fires when a new transaction can't be confidently categorized */}
      {catPrompt&&(()=>{const c=catPrompt;return(
        <div onClick={()=>setCatPrompt(null)} style={{position:"fixed",inset:0,zIndex:600,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:440,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px",maxHeight:"80vh",overflowY:"auto"}}>
            <div style={{...lbl,marginBottom:6}}>What kind of expense is this?</div>
            <div style={{fontSize:14,color:C.text,fontWeight:700,marginBottom:4,fontFamily:FN.h,fontStyle:"italic"}}>{c.desc}</div>
            <div style={{fontSize:11,color:C.textDim,marginBottom:16}}>Pick a category — I'll remember <b>{c.desc}</b> from now on.</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              {TX_CATEGORIES.filter(cat=>cat!=="Transfers").map(cat=>(
                <button key={cat} onClick={()=>{setTxCategory(c.day,c.id,cat);setCatPrompt(null);}} className="press" style={{display:"flex",alignItems:"center",gap:8,padding:"11px 12px",borderRadius:10,border:`1px solid ${C.hairline}`,background:C.surfaceDim,color:C.text,fontSize:12,fontWeight:700,cursor:"pointer",textAlign:"left"}}>
                  <span style={{width:10,height:10,borderRadius:3,background:CAT_COLORS[cat],flexShrink:0}}/>{cat}
                </button>
              ))}
            </div>
            <button onClick={()=>setCatPrompt(null)} style={{...btnG,width:"100%",marginTop:12}}>Skip — leave as Other</button>
          </div>
        </div>);
      })()}
      {/* Weekly planning modal — allocate hours from monthly goals into this week */}
      {showWeekPlan&&(()=>{
        const goals=aspirations.filter(a=>a.goalType==="measurable"&&!a.graduated&&a.status!=="archived");
        const totalPlanned=Object.values(planDraft).reduce((a,b)=>a+(Number(b)||0),0);
        return(
        <div onClick={()=>setShowWeekPlan(false)} style={{position:"fixed",inset:0,zIndex:600,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:460,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px",maxHeight:"86vh",overflowY:"auto"}}>
            <div style={{...lbl,marginBottom:4}}>Plan this week</div>
            <div style={{fontSize:11,color:C.textDim,marginBottom:16,lineHeight:1.5}}>Set the hours you want to put toward each goal this week. This becomes your target — daily focus tasks pull from it.</div>
            {goals.length===0?<div style={{fontSize:12,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,textAlign:"center",padding:20}}>No hour-based goals yet.</div>:
            goals.map(a=>{const pl=goalPlan[a.id];const rem=pl?pl.remaining:(Number(a.totalHours)||0)-goalDone(a);const v=Number(planDraft[a.id])||0;return(
              <div key={a.id} style={{padding:"12px 0",borderTop:`1px solid ${C.hairline}`}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
                  <span style={{fontSize:13,fontWeight:600,color:C.text,fontFamily:FN.h,fontStyle:"italic"}}>{a.text}</span>
                  <span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{rem}h left total</span>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <button onClick={()=>setPlanDraft(p=>({...p,[a.id]:Math.max(0,Math.round(((Number(p[a.id])||0)-0.5)*10)/10)}))} style={{...btnG,padding:"6px 12px"}}>−</button>
                  <div style={{flex:1,textAlign:"center"}}>
                    <span style={{fontSize:20,fontWeight:800,color:v>0?C.accent:C.textDim,fontFamily:FN.m}}>{v}</span>
                    <span style={{fontSize:11,color:C.textDim,marginLeft:3}}>h</span>
                  </div>
                  <button onClick={()=>setPlanDraft(p=>({...p,[a.id]:Math.min(rem,Math.round(((Number(p[a.id])||0)+0.5)*10)/10)}))} style={{...btnB,padding:"6px 12px"}}>+</button>
                </div>
              </div>
            );})}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",margin:"16px 0",padding:"10px 12px",background:C.surfaceDim,borderRadius:10}}>
              <span style={{fontSize:11,color:C.textDim,fontWeight:600}}>This week's total</span>
              <span style={{fontSize:16,fontWeight:800,color:C.accent,fontFamily:FN.m}}>{Math.round(totalPlanned*10)/10}h</span>
            </div>
            <button onClick={saveWeekPlan} style={{...btnB,width:"100%"}}>Lock in this week's plan</button>
            <button onClick={()=>setShowWeekPlan(false)} style={{...btnG,width:"100%",marginTop:8}}>Cancel</button>
          </div>
        </div>);
      })()}
      {/* Financial goal creation */}
      {showFinGoal&&(
        <div onClick={()=>setShowFinGoal(false)} style={{position:"fixed",inset:0,zIndex:600,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:440,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px"}}>
            <div style={{...lbl,marginBottom:14}}>New Financial Goal</div>
            <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
              {["🎯","🏠","🚗","✈️","💍","🎓","🛟","💰"].map(ic=>(
                <button key={ic} onClick={()=>setFinGoalDraft(p=>({...p,icon:ic}))} style={{fontSize:20,width:40,height:40,borderRadius:10,border:`1px solid ${finGoalDraft.icon===ic?C.accent:C.hairline}`,background:finGoalDraft.icon===ic?`${C.accent}1A`:"transparent",cursor:"pointer"}}>{ic}</button>
              ))}
            </div>
            <input value={finGoalDraft.name} onChange={e=>setFinGoalDraft(p=>({...p,name:e.target.value}))} placeholder="Goal name (Emergency Fund)" style={{...inp,width:"100%",boxSizing:"border-box",marginBottom:10}}/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:16}}>
              <div><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Target</div><div style={{display:"flex",alignItems:"center",gap:3}}><span style={{color:C.textDim}}>$</span><input type="number" inputMode="decimal" value={finGoalDraft.target} onChange={e=>setFinGoalDraft(p=>({...p,target:e.target.value}))} placeholder="10000" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m}}/></div></div>
              <div><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Deadline (optional)</div><input type="date" value={finGoalDraft.deadline} onChange={e=>setFinGoalDraft(p=>({...p,deadline:e.target.value}))} style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:11}}/></div>
            </div>
            <button onClick={addFinGoal} style={{...btnB,width:"100%"}}>Create goal</button>
            <button onClick={()=>setShowFinGoal(false)} style={{...btnG,width:"100%",marginTop:8}}>Cancel</button>
          </div>
        </div>
      )}
      {/* Category budget limits editor */}
      {showBudgetEdit&&(
        <div onClick={()=>setShowBudgetEdit(false)} style={{position:"fixed",inset:0,zIndex:600,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:440,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px",maxHeight:"84vh",overflowY:"auto"}}>
            <div style={{...lbl,marginBottom:4}}>Monthly Budget Limits</div>
            <div style={{fontSize:11,color:C.textDim,marginBottom:16,lineHeight:1.5}}>Set a monthly cap per category. Leave blank for no limit.</div>
            {TX_CATEGORIES.filter(c=>!["Income","Transfers"].includes(c)).map(cat=>(
              <div key={cat} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderTop:`1px solid ${C.hairline}`}}>
                <span style={{width:9,height:9,borderRadius:2,background:CAT_COLORS[cat],flexShrink:0}}/>
                <span style={{fontSize:12,color:C.text,flex:1}}>{cat}</span>
                <div style={{display:"flex",alignItems:"center",gap:3}}><span style={{fontSize:12,color:C.textDim}}>$</span>
                  <input type="number" inputMode="decimal" value={catBudgets[cat]||""} onChange={e=>setCatBudgets(p=>{const n={...p};if(e.target.value)n[cat]=e.target.value;else delete n[cat];return n;})} placeholder="—" style={{...inp,width:80,fontFamily:FN.m,textAlign:"right"}}/>
                </div>
              </div>
            ))}
            <button onClick={()=>setShowBudgetEdit(false)} style={{...btnB,width:"100%",marginTop:16}}>Done</button>
          </div>
        </div>
      )}
      {/* New timed focus task — opened by tapping a calendar slot */}
      {calNewSlot&&(
        <div onClick={()=>setCalNewSlot(null)} style={{position:"fixed",inset:0,zIndex:600,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:440,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px"}}>
            <div style={{fontSize:10,fontWeight:800,color:C.accent,textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:FN.m,marginBottom:4}}>New task · {minToLabel(calNewSlot.startMin)}</div>
            <input autoFocus value={calNewText} onChange={e=>setCalNewText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&calNewText.trim()){addTimedFocus(calNewSlot.startMin,calNewText);setCalNewSlot(null);setCalNewText("");}}} placeholder="What are you focusing on?" style={{...inp,width:"100%",boxSizing:"border-box",fontSize:16,marginBottom:12}}/>
            <div style={{display:"flex",gap:6,marginBottom:16}}>
              {[30,60,90,120].map(d=>(
                <button key={d} onClick={()=>{if(calNewText.trim()){addTimedFocus(calNewSlot.startMin,calNewText,d);setCalNewSlot(null);setCalNewText("");}}} disabled={!calNewText.trim()} style={{flex:1,padding:"9px 0",borderRadius:8,border:`1px solid ${C.hairline}`,background:C.surfaceDim,color:calNewText.trim()?C.text:C.textDim,fontSize:11,fontWeight:700,fontFamily:FN.m,cursor:calNewText.trim()?"pointer":"default",opacity:calNewText.trim()?1:0.5}}>{d<60?`${d}m`:`${d/60}h`}</button>
              ))}
            </div>
            <button onClick={()=>{if(calNewText.trim()){addTimedFocus(calNewSlot.startMin,calNewText);setCalNewSlot(null);setCalNewText("");}}} disabled={!calNewText.trim()} style={{...btnB,width:"100%",opacity:calNewText.trim()?1:0.5}}>Add at {minToLabel(calNewSlot.startMin)}</button>
            <button onClick={()=>setCalNewSlot(null)} style={{...btnG,width:"100%",marginTop:8}}>Cancel</button>
          </div>
        </div>
      )}
      {/* Add exercise / cardio — in-app dialog (prompt() is blocked in installed PWAs) */}
      {addExModal&&(
        <div onClick={()=>setAddExModal(null)} style={{position:"fixed",inset:0,zIndex:600,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
          <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:440,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px"}}>
            <div style={{...lbl,marginBottom:14}}>{addExModal.kind==="cardio"?"Add Cardio":"Add Exercise"}</div>
            <input autoFocus value={addExModal.name} onChange={e=>setAddExModal(m=>({...m,name:e.target.value}))} onKeyDown={e=>{if(e.key==="Enter"&&addExModal.name.trim()){(addExModal.kind==="cardio"?addCardioExercise:addStrengthExercise)(addExModal.name);setAddExModal(null);}}} placeholder={addExModal.kind==="cardio"?"e.g. Treadmill, Row, Bike":"e.g. Bench Press"} style={{...inp,width:"100%",boxSizing:"border-box",fontSize:16,marginBottom:16}}/>
            <button onClick={()=>{if(addExModal.name.trim()){(addExModal.kind==="cardio"?addCardioExercise:addStrengthExercise)(addExModal.name);setAddExModal(null);}}} disabled={!addExModal.name.trim()} style={{...btnB,width:"100%",opacity:addExModal.name.trim()?1:0.4}}>Add {addExModal.kind==="cardio"?"cardio":"exercise"}</button>
            <button onClick={()=>setAddExModal(null)} style={{...btnG,width:"100%",marginTop:8}}>Cancel</button>
          </div>
        </div>
      )}
      <style>{CSS}</style>

      {confetti&&<div style={{position:"fixed",inset:0,zIndex:300,pointerEvents:"none",overflow:"hidden"}}>{Array.from({length:30}).map((_,i)=>{const l=Math.random()*100,d=Math.random()*2+1;const c=[C.green,C.goldBright,C.blue,C.orange,"#fff"][Math.floor(Math.random()*5)];return(<div key={i} style={{position:"absolute",left:`${l}%`,top:-10,width:7,height:7,borderRadius:"50%",background:c,animation:`xpFloat ${d}s ease-out forwards`}} />);})}</div>}

      <ProofModal open={!!proofTask} onClose={()=>setProofTask(null)} name={proofTask?.text||""} onDone={img=>{if(proofTask)proofDone(proofTask,img);}} />
      <VideoRecorderModal open={showVjRecorder} onClose={()=>setShowVjRecorder(false)} onSave={vjAdd} dateLabel={vjSel!=null?new Date(vjY,vjM,vjSel).toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"}):""} />
      <ReviewRecorderModal open={showStatReview} onClose={()=>setShowStatReview(false)} onSave={reviewAdd} buildCatalog={buildReviewCatalog} windows={REVIEW_WINDOWS} templates={reviewTemplates} onSaveTemplate={addReviewTemplate} />

      {/* ═══ STICKY HEADER ═══ */}
      <div className="app-header" style={{position:"sticky",top:0,zIndex:100,background:C.surface,boxShadow:"0 2px 12px rgba(0,0,0,0.06)",paddingBottom:8}}>
        <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:8,padding:"13px 14px 9px"}}>
          {/* left spacer balances the right button cluster so the wordmark stays centered & never overlaps */}
          <div style={{width:58,flexShrink:0,height:1}} aria-hidden="true" />
          <button className="press" onClick={()=>{setTab("today");setMenuTab(null);}} style={{flex:1,minWidth:0,background:"transparent",border:"none",cursor:"pointer",padding:0}}>
            <span style={{display:"block",textAlign:"center",fontFamily:"'Space Grotesk',sans-serif",fontSize:27,fontWeight:700,letterSpacing:"0.18em",textIndent:"0.18em",textTransform:"uppercase",lineHeight:1.05,color:theme==="light"?"#12B76A":"#32D583",whiteSpace:"nowrap"}}>Progress</span>
          </button>
          <div style={{width:58,flexShrink:0,display:"flex",gap:6,justifyContent:"flex-end",alignItems:"flex-start"}}>
            <button className="press" onClick={()=>setStructuredMode(p=>!p)} style={{background:structuredMode?C.accentSoft:"transparent",border:structuredMode?`1px solid ${C.accentMed}`:"1px solid transparent",borderRadius:6,cursor:"pointer",padding:5,display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.2s ease"}} title="Structured Mode"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/><rect x="6" y="1" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/><rect x="11" y="1" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/><rect x="1" y="6" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/><rect x="6" y="6" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/><rect x="11" y="6" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/><rect x="1" y="11" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/><rect x="6" y="11" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/><rect x="11" y="11" width="4" height="4" rx="1" fill={structuredMode?C.accent:C.textDim}/></svg></button>
            <button className="press" onClick={()=>setShowSettings(true)} style={{background:"transparent",border:"none",cursor:"pointer",padding:4}}><svg width="18" height="18" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="3" stroke={C.goldBright} strokeWidth="1.5"/><path d="M10 1v2M10 17v2M1 10h2M17 10h2M3.5 3.5l1.4 1.4M15.1 15.1l1.4 1.4M3.5 16.5l1.4-1.4M15.1 4.9l1.4-1.4" stroke={C.goldBright} strokeWidth="1.5" strokeLinecap="round"/></svg></button>
          </div>
        </div>


        {/* Calendar — only on the Today tab; other tabs get the full page */}
        {curPage==="today"&&<>
        {!structuredMode&&<div style={{display:"flex",alignItems:"center",gap:6,padding:"0 12px"}}>
          <button className="press" onClick={dayCalPrev} title="Previous week" style={{background:"transparent",border:"none",color:C.textSec,fontSize:20,lineHeight:1,cursor:"pointer",padding:"0 2px",flexShrink:0}}>‹</button>
          <div ref={calRef} data-swiperow {...makeSwipe(dayCalTouch,dayCalPrev,dayCalNext)} style={{display:"flex",gap:4,flex:1,padding:"4px 0",touchAction:"pan-y"}}>
            {(()=>{const ws=weekStartOf(now);ws.setDate(ws.getDate()-dayWk*7);const todayMid=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();return Array.from({length:7},(_,i)=>{const d=new Date(ws);d.setDate(ws.getDate()+i);const k=dk(d);const pct=dayHabitPct(k);const isToday=k===dk(now);const sel=vk===k;const future=d.getTime()>todayMid;return(
              <div key={i} onClick={()=>{if(future)return;setVDate(d);setTab("today");setMenuTab(null);}} style={{flex:1,minWidth:0,textAlign:"center",padding:"6px 0",borderRadius:9,cursor:future?"default":"pointer",opacity:future?0.4:1,
                background:sel?C.accent:C.surfaceDim,
                border:sel?"1px solid transparent":isToday?`1px solid ${C.accent}`:`1px solid ${C.hairline}`,
                transition:"background 0.25s ease"}}>
                <div style={{fontSize:9,fontWeight:700,color:sel?C.btnText:C.textSec,textTransform:"uppercase",letterSpacing:"0.04em"}}>{DOW2[d.getDay()]}</div>
                <div className="hero-num" style={{fontSize:16,color:sel?C.btnText:isToday?C.accent:C.text,lineHeight:1.15}}>{d.getDate()}</div>
                <div style={{fontFamily:FN.m,fontSize:9,fontWeight:700,color:sel?C.btnText:pct>0?pC(pct):C.textDim,marginTop:1}}>{pct>0?`${pct}%`:"·"}</div>
                <div style={{height:3,borderRadius:2,margin:"4px 6px 0",background:sel?"rgba(255,255,255,0.28)":C.surface,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:sel?C.btnText:pC(pct),borderRadius:2,transition:"width 0.4s ease"}}/></div>
              </div>
            );});})()}
          </div>
          <button className="press" onClick={dayCalNext} disabled={dayWk===0} title="Next week" style={{background:"transparent",border:"none",color:dayWk===0?C.hairline:C.textSec,fontSize:20,lineHeight:1,cursor:dayWk===0?"default":"pointer",padding:"0 2px",flexShrink:0}}>›</button>
          <button className="press" onClick={()=>setShowFullCal(!showFullCal)} style={{background:showFullCal?C.goldSoft:C.surfaceDim,border:"none",borderRadius:10,padding:"6px 8px",cursor:"pointer",flexShrink:0}}><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="2" y="3" width="14" height="13" rx="2.5" stroke={showFullCal?C.goldBright:C.textDim} strokeWidth="1.4"/><line x1="2" y1="7" x2="16" y2="7" stroke={showFullCal?C.goldBright:C.textDim} strokeWidth="1.2"/></svg></button>
        </div>}
        {/* Structured-mode calendar — the left-to-right scroll strip (Week) or full month grid (Month), driven by structAnchor */}
        {structuredMode&&(()=>{
          const anchor=structAnchor;
          const todayMid=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
          const atCur=gridExpanded?(anchor.getFullYear()===now.getFullYear()&&anchor.getMonth()===now.getMonth()):(weekStartOf(anchor).getTime()===weekStartOf(now).getTime());
          const wk=weekOf(anchor);
          const periodLabel=gridExpanded?anchor.toLocaleDateString("en-US",{month:"long",year:"numeric"}):`${fd(wk[0])} – ${fd(wk[6])}`;
          const navB=dis=>({background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:8,width:28,height:28,color:dis?C.hairline:C.textSec,fontSize:15,lineHeight:1,cursor:dis?"default":"pointer",padding:0,flexShrink:0});
          const weekBox=d=>{const k=dk(d);const pct=dayHabitPct(k);const isToday=k===dk(now);const sel=vk===k;const future=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()>todayMid;return(
            <div key={k} onClick={()=>{if(future)return;setVDate(d);}} style={{flex:1,minWidth:0,textAlign:"center",padding:"9px 0",borderRadius:11,cursor:future?"default":"pointer",opacity:future?0.4:1,background:sel?C.accent:C.surfaceDim,border:sel?"1px solid transparent":isToday?`1px solid ${C.accent}`:`1px solid ${C.hairline}`,transition:"background 0.25s ease"}}>
              <div style={{fontSize:10,fontWeight:700,color:sel?C.btnText:C.textSec,textTransform:"uppercase",letterSpacing:"0.04em"}}>{DOW2[d.getDay()]}</div>
              <div className="hero-num" style={{fontSize:20,color:sel?C.btnText:isToday?C.accent:C.text,lineHeight:1.15,marginTop:1}}>{d.getDate()}</div>
              <div style={{fontFamily:FN.m,fontSize:10,fontWeight:700,color:sel?C.btnText:pct>0?pC(pct):C.textDim,marginTop:2}}>{pct>0?`${pct}%`:"·"}</div>
              <div style={{height:3,borderRadius:2,margin:"5px 7px 0",background:sel?"rgba(255,255,255,0.28)":C.surface,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:sel?C.btnText:pC(pct),borderRadius:2,transition:"width 0.4s ease"}}/></div>
            </div>
          );};
          return(<div style={{padding:"0 12px"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:5}}>
              <span style={{fontSize:11,fontFamily:FN.m,fontWeight:700,color:C.textSec,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{atCur?(gridExpanded?"This Month":"This Week"):periodLabel}</span>
              <div style={{display:"flex",alignItems:"center",gap:5,flexShrink:0}}>
                <button className="press" onClick={structPrev} title={gridExpanded?"Previous month":"Previous week"} style={navB(false)}>‹</button>
                <button className="press" onClick={structNext} disabled={atCur} title={gridExpanded?"Next month":"Next week"} style={navB(atCur)}>›</button>
                <button className="press" onClick={()=>setGridExpanded(p=>!p)} style={{...btnG,fontSize:10,padding:"6px 10px"}}>{gridExpanded?"Week":"Month"}</button>
              </div>
            </div>
            {!gridExpanded
              ?<div data-swiperow {...makeSwipe(structStripTouch,structPrev,structNext)} style={{display:"flex",gap:4,padding:"2px 0 4px",touchAction:"pan-y"}}>
                {wk.map(weekBox)}
              </div>
              :<div ref={structMonthStripRef} className="hide-scroll" style={{display:"flex",gap:4,overflowX:"auto",padding:"2px 0 6px"}}>
                {Array.from({length:new Date(anchor.getFullYear(),anchor.getMonth()+1,0).getDate()},(_,i)=>new Date(anchor.getFullYear(),anchor.getMonth(),i+1)).map(cd=>{const k=dk(cd);const pct=dayHabitPct(k);const isToday=k===dk(now);const sel=vk===k;const future=new Date(cd.getFullYear(),cd.getMonth(),cd.getDate()).getTime()>todayMid;return(
                  <div key={k} onClick={()=>{if(future)return;setVDate(cd);}} style={{flex:"1 0 44px",minWidth:44,textAlign:"center",padding:"8px 0",borderRadius:10,cursor:future?"default":"pointer",opacity:future?0.4:1,background:sel?C.accent:C.surfaceDim,border:sel?"1px solid transparent":isToday?`1px solid ${C.accent}`:`1px solid ${C.hairline}`}}>
                    <div style={{fontSize:9,fontWeight:700,color:sel?C.btnText:C.textSec,textTransform:"uppercase",letterSpacing:"0.04em"}}>{DOW2[cd.getDay()]}</div>
                    <div className="hero-num" style={{fontSize:17,color:sel?C.btnText:isToday?C.accent:C.text,lineHeight:1.15,marginTop:1}}>{cd.getDate()}</div>
                    <div style={{fontFamily:FN.m,fontSize:9,fontWeight:700,color:sel?C.btnText:pct>0?pC(pct):C.textDim,marginTop:2}}>{pct>0?`${pct}%`:"·"}</div>
                  </div>
                );})}
              </div>}
          </div>);
        })()}
        {!structuredMode&&showFullCal&&<div className="card-enter" style={{...card,margin:"4px 12px 0",padding:14}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}><button onClick={()=>setVDate(new Date(vDate.getFullYear(),vDate.getMonth()-1,1))} style={btnG}>‹</button><span style={{fontSize:13,fontWeight:700}}>{vDate.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</span><button onClick={()=>setVDate(new Date(vDate.getFullYear(),vDate.getMonth()+1,1))} style={btnG}>›</button></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2}}>{["S","M","T","W","T","F","S"].map((d,i)=><div key={i} style={{textAlign:"center",fontSize:9,color:C.textDim,fontWeight:600}}>{d}</div>)}{Array.from({length:new Date(vDate.getFullYear(),vDate.getMonth(),1).getDay()}).map((_,i)=><div key={`e${i}`} />)}{Array.from({length:new Date(vDate.getFullYear(),vDate.getMonth()+1,0).getDate()}).map((_,i)=>{const cd=new Date(vDate.getFullYear(),vDate.getMonth(),i+1);const cp=dayHabitPct(dk(cd));const L=dayLadder(cp);const perf=L.perfect;const selD=vDate.getDate()===i+1;return(<div key={i+1} onClick={()=>{setVDate(cd);setShowFullCal(false);}} className={perf?"perfect-cell":""} style={{textAlign:"center",padding:"5px 0",borderRadius:6,cursor:"pointer",fontSize:11,fontWeight:selD?700:L.weight===800?600:400,
  "--acc":C.accent,
  background:selD?C.goldBright:L.fill,
  border:selD?"1px solid transparent":L.border,
  boxShadow:selD?"none":L.ring,
  color:selD?"#fff":cp>0?L.num:C.text}}>{i+1}</div>);})}</div>
        </div>}
        {/* Today at a Glance — compact, lives in the sticky header so it stays visible while scrolling */}
        {(()=>{const tk=vk;const dd=diet[tk]||{};const calEaten=Math.round(dd.calories||0),calGoal=dietGoals.calories||0;const water=Math.round(dd.water||0),waterGoal=dietGoals.water||0;const wkT=wHist.filter(w=>w.date===tk);const splits=[...new Set(wkT.map(w=>w.split))];const workedOut=splits.length>0;const wVal=workedOut?(splits.length>1?`${splits.length}×`:(splits[0].charAt(0).toUpperCase()+splits[0].slice(1))):"—";const daySleep=(typeof sleepLog[tk]==="number"?sleepLog[tk]:null);const goDiet=()=>{setMenuTab("workout");setGView("diet");setTab(null);};const tiles=[
          {k:"tasks",l:"Tasks",v:`${dayPct}%`,c:pC(dayPct),pct:dayPct,go:null},
          ...(dietEnabled?[{k:"food",l:"Eaten",v:`${calEaten}`,c:MACRO.calories.color,pct:calGoal?Math.min(100,calEaten/calGoal*100):0,go:goDiet},
          {k:"water",l:"Water",v:`${water}`,c:MACRO.water.color,pct:waterGoal?Math.min(100,water/waterGoal*100):0,go:goDiet}]:[]),
          {k:"workout",l:"Workout",v:wVal,c:workedOut?C.green:C.textDim,pct:workedOut?100:0,go:()=>{setMenuTab("workout");setGView("workouts");setTab(null);}},
          {k:"sleep",l:"Sleep",v:(daySleep==null?"—":String(daySleep)),c:sleepColor(daySleep),pct:daySleep==null?0:Math.min(100,daySleep),go:()=>{setMenuTab("workout");setGView("progress");setTab(null);setTimeout(()=>{const el=document.getElementById("sleep-card");if(el)el.scrollIntoView({behavior:"smooth",block:"center"});},300);}},
        ];return(
          <div style={{display:"flex",gap:5,padding:"7px 10px 3px"}}>{tiles.map(t=>{const perf=t.k==="tasks"&&isPerfect(dayPct);return(
            <div key={t.k} onClick={t.go||undefined} className={`${t.go?"press":""}${perf?" perfect-cell":""}`} style={{flex:1,minWidth:0,background:C.surfaceDim,borderRadius:10,padding:"9px 7px",cursor:t.go?"pointer":"default","--acc":C.accent,boxShadow:perf?`0 0 0 1.5px ${C.accent}`:"none"}}>
              <div style={{fontSize:9,color:perf?C.accent:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.05em",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",marginBottom:3}}>{t.l}</div>
              <div style={{fontSize:18,fontWeight:800,color:t.c,fontFamily:FN.m,lineHeight:1.1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{t.v}</div>
              <div style={{height:4,background:C.surface,borderRadius:2,overflow:"hidden",marginTop:7}}><div style={{height:"100%",width:`${t.pct}%`,background:t.c,borderRadius:2,transition:"width 0.5s ease"}}/></div>
            </div>
          );})}</div>
        );})()}
        </>}
      </div>

      {/* ═══ SCROLLABLE MIDDLE ═══ */}
      <div className="main-content" onTouchStart={onPageTouchStart} onTouchEnd={onPageTouchEnd} style={{flex:1,overflowY:"auto",padding:"12px 20px 24px"}}>
      <div key={curPage} className={navDir<0?"page-l":navDir>0?"page-r":"tab-content"}>

        {/* ═══ TODAY TAB ═══ */}
        {/* ═══ STRUCTURED MODE — interactive grid view ═══ */}
        {tab==="today"&&structuredMode&&(()=>{
          // Real "today" references (streaks & elapsed-% always measure against the actual current day, not the viewed period).
          const RY=now.getFullYear(),RM=now.getMonth(),RD=now.getDate();
          const todayMid=new Date(RY,RM,RD).getTime();
          const RK=dk(now);
          // Displayed period is driven by structAnchor + the Week/Month toggle (shared nav).
          const anchor=structAnchor;
          const y=anchor.getFullYear(),mo=anchor.getMonth();
          const daysInMonth=new Date(y,mo+1,0).getDate();
          // Columns as real Date objects (so week views crossing a month boundary, and any month, resolve keys correctly).
          const colDates=gridExpanded
            ?Array.from({length:daysInMonth},(_,i)=>new Date(y,mo,i+1))
            :weekOf(anchor);
          const dayLabels=colDates.map(d=>["S","M","T","W","T","F","S"][d.getDay()]);
          // ── Split-screen geometry ── on a wide screen the grid sits in a left column (splitRatio of
          // the width) with Focus/Monthly on the right; on a phone it stacks full-width. The grid sizes
          // itself from its OWN column width (gridW), so every cell/label scales proportionally as the
          // divider moves — not just shrinking independently.
          const contentW=Math.max(320,vw-40);
          const wide=vw>=900;
          const DIV_W=18;
          const leftW=wide?Math.round((contentW-DIV_W)*splitRatio):contentW;
          const gridW=Math.max(260,leftW-6);
          // Proportional columns: label + %/streak scale with the grid width; the rest goes to day cells.
          const LABEL_W=Math.round(gridExpanded?Math.max(92,Math.min(150,gridW*0.26)):Math.max(84,Math.min(128,gridW*0.3)));
          const PCT_W=Math.round(Math.max(40,Math.min(60,gridW*0.12)));
          const STREAK_W=Math.round(Math.max(26,Math.min(40,gridW*0.08)));
          const avail=gridW-LABEL_W-PCT_W-STREAK_W-16;
          const cellW=Math.max(gridExpanded?22:28,Math.floor(avail/colDates.length));
          const morningItems=activeTodos(dk(now)).filter(t=>t.grp==="morning");
          const nightItems=activeTodos(dk(now)).filter(t=>t.grp==="night");
          const generalItems=activeTodos(dk(now)).filter(t=>t.grp==="general");
          const goalItems=goalDerivedFocus;

          const toggleCell=(id,cd)=>{
            const k=dk(cd);
            const cur=(checks[k]||{})[id];
            if(!cur)flashChecked(id);
            setChecks(p=>({...p,[k]:{...(p[k]||{}),[id]:!cur}}));
          };

          // Streak calc for a habit — always counts back from the real current day.
          const getStreak=(id)=>{let s=0;const d=new Date(RY,RM,RD);for(let i=0;i<400;i++){const k=dk(d);if((checks[k]||{})[id])s++;else break;d.setDate(d.getDate()-1);}return s;};

          const renderGridSection=(title,items,color,badge)=>{
            if(items.length===0)return null;
            return(<div style={{marginBottom:20}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8,paddingLeft:2}}>
                <span style={{fontSize:12,fontWeight:700,color,textTransform:"uppercase",letterSpacing:"0.1em"}}>{title}</span>
                {badge&&<span style={{fontSize:8,padding:"1px 6px",borderRadius:4,background:`${color}20`,color,fontWeight:700,fontFamily:FN.m}}>{badge}</span>}
              </div>
              {/* Column headers */}
              <div style={{display:"flex",marginBottom:4}}>
                <div style={{width:LABEL_W,flexShrink:0}}/>
                {colDates.map((cd,ci)=>{const isT=dk(cd)===RK;return(<div key={ci} style={{width:cellW,textAlign:"center"}}>
                  <div style={{fontSize:10,color:isT?C.accent:C.textSec,fontFamily:FN.m,fontWeight:isT?800:600}}>{dayLabels[ci]}</div>
                  <div style={{fontSize:13,color:isT?C.accent:C.text,fontFamily:FN.m,fontWeight:isT?800:500}}>{cd.getDate()}</div>
                </div>);})}
                <div style={{width:PCT_W,textAlign:"center",fontSize:10,color:C.textDim,fontFamily:FN.m,fontWeight:700}}>%</div>
                <div style={{width:STREAK_W,textAlign:"center",fontSize:10,color:C.textDim,fontFamily:FN.m}}>🔥</div>
              </div>
              {/* Rows */}
              {items.map(t=>{
                const id=t.id||t.goalId;
                const streak=getStreak(id);
                const ap=aspirationProgress.find(x=>x.id===id);
                const isGoalDerived=!!t.goalId;
                const isGraduated=t.graduated;
                const atRisk=ap&&ap.pct<50&&ap.dayOfMonth>=10;
                return(<div key={id} style={{display:"flex",alignItems:"center",marginBottom:4}}>
                  <div style={{width:LABEL_W,flexShrink:0,display:"flex",alignItems:"center",gap:4,paddingRight:4}}>
                    {isGoalDerived&&<div style={{width:4,height:4,borderRadius:"50%",background:C.accent,flexShrink:0}}/>}
                    {isGraduated&&<div style={{width:4,height:4,borderRadius:"50%",background:C.green,flexShrink:0}}/>}
                    {t.experimental&&<span style={{fontSize:10,flexShrink:0}} title="Testing — graduates at a 30-day streak">🧪</span>}
                    <span style={{fontSize:13.5,fontWeight:600,color:atRisk?C.red:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",flex:1}}>{t.text||t.dailyAction}</span>
                    {atRisk&&<span style={{fontSize:7,color:C.red,fontWeight:800}}>!</span>}
                  </div>
                  {colDates.map((cd,ci)=>{
                    const k=dk(cd);
                    const done=(checks[k]||{})[id];
                    const cdMid=new Date(cd.getFullYear(),cd.getMonth(),cd.getDate()).getTime();
                    const isToday=k===RK;
                    const isPast=cdMid<todayMid;
                    const isFuture=cdMid>todayMid;
                    const missed=isPast&&!done;
                    const ch=Math.max(22,Math.min(40,cellW-6));const ck=Math.round(ch*0.45);
                    return(<div key={ci} onClick={()=>{if(!isFuture)toggleCell(id,cd);}} style={{width:cellW,height:ch,display:"flex",alignItems:"center",justifyContent:"center",cursor:isFuture?"default":"pointer",opacity:isFuture?0.4:1,borderRadius:5,margin:"0 1px",background:done?`${color}`:missed?`${C.red}15`:isToday?C.surfaceHi:"transparent",border:isToday&&!done?`1px solid ${C.accent}50`:"1px solid transparent",transition:"all 0.15s ease"}}>
                      {done&&<svg width={ck} height={ck} viewBox="0 0 16 16"><polyline points="3,8 7,12 13,4" fill="none" stroke="#0B1120" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                      {missed&&<div style={{width:4,height:1,background:C.red,borderRadius:1}}/>}
                    </div>);
                  })}
                  {(()=>{const elapsed=colDates.filter(cd=>new Date(cd.getFullYear(),cd.getMonth(),cd.getDate()).getTime()<=todayMid);const doneC=elapsed.filter(cd=>(checks[dk(cd)]||{})[id]).length;const pct=elapsed.length?Math.round(doneC/elapsed.length*100):0;const pc=pct>=80?C.green:pct>=50?C.accent:C.red;return(
                    <div style={{width:PCT_W,textAlign:"center",fontSize:13,fontFamily:FN.m,fontWeight:800,color:pc}}>{elapsed.length?`${pct}%`:""}</div>
                  );})()}
                  <div style={{width:STREAK_W,textAlign:"center",fontSize:12,fontFamily:FN.m,fontWeight:700,color:streak>=7?C.green:streak>=3?C.accent:C.textDim}}>{streak>0?streak:""}</div>
                </div>);
              })}
            </div>);
          };

          // Demotion warnings
          const atRiskItems=aspirationProgress.filter(a=>a.graduated&&a.pct<50&&a.dayOfMonth>=14);

          const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
          const atCurrent=gridExpanded?(y===RY&&mo===RM):(weekStartOf(anchor).getTime()===weekStartOf(now).getTime());
          const periodLabel=gridExpanded?`${MONTHS[mo]} ${y}`:`${fd(colDates[0])} – ${fd(colDates[6])}`;
          const gridBlock=(<>
            {/* Mode header — period + Week/Month controls now live in the sticky calendar strip above */}
            <div style={{marginBottom:14}}>
              <div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.12em"}}>Structured Mode</div>
              <div className="display" style={{fontSize:18,fontStyle:"italic",color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{atCurrent?(gridExpanded?"This Month":"This Week"):periodLabel}</div>
            </div>

            {/* Demotion warnings */}
            {atRiskItems.length>0&&<div style={{padding:"10px 14px",marginBottom:14,borderRadius:10,background:`${C.red}12`,border:`1px solid ${C.red}30`}}>
              <div style={{fontSize:9,fontWeight:700,color:C.red,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:4}}>⚠ Habits at Risk</div>
              {atRiskItems.map(a=>(<div key={a.id} style={{fontSize:11,color:C.text,marginTop:4}}>{a.dailyAction||a.text} — <span style={{color:C.red,fontWeight:700}}>{a.pct}%</span> this month</div>))}
            </div>}

            {/* Grid sections */}
            {renderGridSection("Morning",morningItems,C.accent)}
            {renderGridSection("Evening",nightItems,"#60A5FA")}
            {generalItems.length>0&&renderGridSection("All Day",generalItems,C.green)}
            {goalItems.length>0&&renderGridSection("Goals",goalItems.map(g=>({...g,id:g.goalId})),C.accent,"auto")}
            {/* Weekly commitments — shown in the grid view too so they are visible every day */}
            <div style={{marginTop:8,marginBottom:4}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}><span style={{width:8,height:8,borderRadius:2,background:C.accent}}/><span style={{fontSize:11,fontWeight:800,color:C.accent,textTransform:"uppercase",letterSpacing:"0.1em"}}>Weekly</span></div>
              {renderWeeklySection()}
            </div>

            {/* ═══ ONE overall monthly completion % — across all habits, all elapsed days ═══ */}
            {(()=>{
              const elapsed=colDates.filter(cd=>new Date(cd.getFullYear(),cd.getMonth(),cd.getDate()).getTime()<=todayMid);
              const allItems=[...morningItems,...nightItems,...generalItems];
              if(!elapsed.length||!allItems.length)return null;
              let tot=0,cnt=0;allItems.forEach(t=>{const id=t.id||t.goalId;elapsed.forEach(cd=>{const k=dk(cd);cnt++;if((checks[k]||{})[id])tot++;});});
              const pct=cnt?Math.round(tot/cnt*100):0;const pc=pct>=80?C.green:pct>=50?C.accent:C.red;
              return(
                <div style={{marginTop:18,padding:"18px 22px",borderRadius:14,background:C.surface,border:`1px solid ${C.hairline}`,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                  <div>
                    <div style={{fontSize:10,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:4}}>Monthly Completion</div>
                    <div style={{fontSize:12,color:C.textDim}}>Across all habits · {[ "Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][mo]}</div>
                  </div>
                  <div style={{fontSize:46,fontWeight:800,color:pc,fontFamily:FN.m,lineHeight:1}}>{pct}%</div>
                </div>
              );
            })()}

          </>);
          {/* ═══ FOCUS — daily tasks (addable) + goals + daily summary — the right-hand productivity column ═══ */}
          const focusBlock=(<div>
              <div style={{fontSize:12,fontWeight:700,color:"#60A5FA",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:10}}>Focus · Today</div>
              <div style={{display:"flex",gap:8,marginBottom:12}}>
                <input data-focusquick value={focusQuick} onChange={e=>setFocusQuick(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&focusQuick.trim()){addFocus({id:uid(),text:focusQuick.trim(),diff:"easy"});setFocusQuick("");}}} placeholder="Add a focus task for today…" style={{...inp,flex:1}}/>
                <button onClick={()=>{if(focusQuick.trim()){addFocus({id:uid(),text:focusQuick.trim(),diff:"easy"});setFocusQuick("");}}} disabled={!focusQuick.trim()} style={{...btnB,opacity:focusQuick.trim()?1:0.4,cursor:focusQuick.trim()?"pointer":"default"}}>Add</button>
                <button onClick={()=>setFocusBuilder(focusBuilder?null:{mode:"steps",text:"",parts:[],target:"",unit:""})} title="Multi-part task" style={{...btnG,padding:"0 12px",fontSize:16,fontWeight:700}}>{focusBuilder?"×":"⋯"}</button>
              </div>
              {focusBuilder&&<div style={{...card,marginBottom:10,padding:14}}>
                <div style={{display:"flex",gap:6,marginBottom:10}}>
                  {[{k:"steps",l:"Steps"},{k:"count",l:"Count"}].map(m=>{const on=focusBuilder.mode===m.k;return(
                    <button key={m.k} onClick={()=>setFocusBuilder(b=>({...b,mode:m.k}))} style={{flex:1,padding:"7px 0",borderRadius:8,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:11,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.04em"}}>{m.l}</button>
                  );})}
                </div>
                <input value={focusBuilder.text} onChange={e=>setFocusBuilder(b=>({...b,text:e.target.value}))} placeholder={focusBuilder.mode==="steps"?"Task name (e.g. Clean apartment)":"Task name (e.g. Read pages)"} style={{...inp,width:"100%",boxSizing:"border-box",marginBottom:10}}/>
                {focusBuilder.mode==="steps"?<>
                  {(focusBuilder.parts||[]).map((pt,i)=>(<div key={pt.id} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}><span style={{fontSize:11,color:C.textDim,fontFamily:FN.m,width:16}}>{i+1}.</span><span style={{flex:1,fontSize:13,color:C.text}}>{pt.text}</span><button onClick={()=>setFocusBuilder(b=>({...b,parts:b.parts.filter(x=>x.id!==pt.id)}))} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:14}}>×</button></div>))}
                  <div style={{display:"flex",gap:8,marginBottom:12}}><input value={fbStep} onChange={e=>setFbStep(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&fbStep.trim()){setFocusBuilder(b=>({...b,parts:[...(b.parts||[]),{id:uid(),text:fbStep.trim()}]}));setFbStep("");}}} placeholder="Add a step…" style={{...inp,flex:1,fontSize:13}}/><button onClick={()=>{if(fbStep.trim()){setFocusBuilder(b=>({...b,parts:[...(b.parts||[]),{id:uid(),text:fbStep.trim()}]}));setFbStep("");}}} style={{...btnG,fontSize:12}}>+ Step</button></div>
                </>:<>
                  <div style={{display:"flex",gap:8,marginBottom:12,alignItems:"center"}}><div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Target</div><input type="number" inputMode="numeric" value={focusBuilder.target} onChange={e=>setFocusBuilder(b=>({...b,target:e.target.value}))} placeholder="30" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,textAlign:"center"}}/></div><div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Unit (optional)</div><input value={focusBuilder.unit} onChange={e=>setFocusBuilder(b=>({...b,unit:e.target.value}))} placeholder="pages, reps…" style={{...inp,width:"100%",boxSizing:"border-box",fontSize:13}}/></div></div>
                </>}
                <button onClick={addBuiltFocus} style={{...btnB,width:"100%"}}>Add {focusBuilder.mode==="steps"?"stepped":"counted"} task</button>
              </div>}
              {focusTasks.filter(t=>!dc[t.id]).length===0&&!focusBuilder&&<div style={{fontSize:12,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,padding:"4px 0 10px"}}>No focus tasks yet for today.</div>}
              {focusTasks.filter(t=>!dc[t.id]).map(t=><FocusDailyRow key={t.id} t={t} />)}

              {/* Weekly + Monthly goals (compact, read-only summaries) */}
              {weeklyFocusGoals.length>0&&<div style={{marginTop:16}}>
                <div style={{fontSize:11,fontWeight:700,color:C.accentMed||C.accent,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>Weekly Goals</div>
                {weeklyFocusGoals.map(g=>{const prog=aspirationProgress.find(x=>x.id===g.id);const pct=prog?prog.pct:0;return(
                  <div key={g.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0"}}>
                    <span style={{flex:1,fontSize:13,color:C.text,fontFamily:FN.h,fontStyle:"italic"}}>{g.text||g.title}</span>
                    <div style={{width:90,height:5,background:C.surfaceDim,borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:pct>=100?C.greenBright:C.accent,borderRadius:3}}/></div>
                    <span style={{fontSize:10,fontFamily:FN.m,fontWeight:700,color:C.textDim,width:34,textAlign:"right"}}>{pct}%</span>
                  </div>
                );})}
              </div>}
              {/* Real Monthly Goals interface — the same component used in Focus/Flow mode (not a % summary) */}
              {renderMonthlyGoals()}
              {/* Daily Completion Summary — quick read on today's focus + goal progress */}
              {(()=>{const fT=focusTasks.length,fD=focusTasks.filter(t=>dc[t.id]).length;const gl=[...weeklyFocusGoals,...monthlyFocusGoals];const gAvg=gl.length?Math.round(gl.reduce((a,g)=>{const p=aspirationProgress.find(x=>x.id===g.id);return a+(p?p.pct:0);},0)/gl.length):0;const fPct=fT?Math.round(fD/fT*100):0;return(
                <div style={{marginTop:20,padding:"14px 16px",borderRadius:14,background:C.surface,border:`1px solid ${C.hairline}`}}>
                  <div style={{fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10}}>Today's Progress</div>
                  <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:gl.length?12:0}}>
                    <span style={{fontSize:12,color:C.text,flex:1}}>Focus tasks</span>
                    <div style={{flex:2,height:7,background:C.surfaceDim,borderRadius:4,overflow:"hidden"}}><div style={{height:"100%",width:`${fPct}%`,background:fPct>=100?C.greenBright:C.accent,borderRadius:4,transition:"width 0.4s ease"}}/></div>
                    <span style={{fontSize:12,fontFamily:FN.m,fontWeight:800,color:fPct>=100?C.green:C.text,width:44,textAlign:"right"}}>{fD}/{fT}</span>
                  </div>
                  {gl.length>0&&<div style={{display:"flex",alignItems:"center",gap:10}}>
                    <span style={{fontSize:12,color:C.text,flex:1}}>Goals pace</span>
                    <div style={{flex:2,height:7,background:C.surfaceDim,borderRadius:4,overflow:"hidden"}}><div style={{height:"100%",width:`${gAvg}%`,background:gAvg>=80?C.green:gAvg>=50?C.accent:C.red,borderRadius:4,transition:"width 0.4s ease"}}/></div>
                    <span style={{fontSize:12,fontFamily:FN.m,fontWeight:800,color:C.text,width:44,textAlign:"right"}}>{gAvg}%</span>
                  </div>}
                </div>
              );})()}
            </div>);
          // ── Layout: wide screens split [grid | divider | focus]; phones stack with Focus pulled to the top so it's immediately visible ──
          const divider=(<div onPointerDown={splitDown} onPointerMove={splitMove} onPointerUp={splitUp} onPointerCancel={splitUp} title="Drag to resize" style={{width:DIV_W,flexShrink:0,alignSelf:"stretch",display:"flex",alignItems:"center",justifyContent:"center",cursor:"col-resize",touchAction:"none"}}>
            <div style={{width:4,borderRadius:3,height:60,background:C.hairline}}/>
          </div>);
          if(wide)return(<div className="tab-content" style={{paddingBottom:140}}>
            <div ref={splitRowRef} style={{display:"flex",alignItems:"flex-start"}}>
              <div data-swiperow {...makeSwipe(structCalTouch,structPrev,structNext)} style={{width:leftW,flexShrink:0,minWidth:0}}>{gridBlock}</div>
              {divider}
              <div style={{flex:1,minWidth:0}}>{focusBlock}</div>
            </div>
          </div>);
          return(<div className="tab-content" style={{paddingBottom:140}}>
            <div style={{marginBottom:22}}>{focusBlock}</div>
            <div data-swiperow {...makeSwipe(structCalTouch,structPrev,structNext)} style={{paddingTop:20,borderTop:`1px solid ${C.hairline}`}}>{gridBlock}</div>
          </div>);
        })()}

        {/* ═══ TODAY — Flow Mode (default card-based view) ═══ */}
        {tab==="today"&&!structuredMode&&(()=>{
          const mPct=morningT.length>0?Math.round(morningT.filter(t=>dc[t.id]).length/morningT.length*100):0;
          const ePct=nightT.length>0?Math.round(nightT.filter(t=>dc[t.id]).length/nightT.length*100):0;
          const empties={morning:"The day hasn't started yet.",focus:"What are you actually going to do today?",evening:"Nothing to close out. Rest, or add something worth doing."};
          return(<div className="tab-content" style={{paddingBottom:140}}>
          {/* Pinned weekly priorities — set during Sunday review */}
          {weekPriorities.length>0&&<div style={{marginBottom:14,padding:"14px 16px",background:C.surface,borderRadius:12,border:`1px solid ${C.hairline}`,borderLeft:`3px solid ${C.accent}`}}>
            <div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:8}}>This Week</div>
            {weekPriorities.map((p,i)=>(<div key={i} style={{display:"flex",alignItems:"baseline",gap:10,marginBottom:4}}><span className="hero-num" style={{fontSize:11,color:C.accent}}>{i+1}</span><span className="display" style={{fontSize:14,fontStyle:"italic",color:C.text}}>{p}</span></div>))}
          </div>}


          {/* Big tab selector */}
          <div style={{display:"flex",gap:0,marginBottom:22,borderBottom:`1px solid ${C.hairline}`}}>
            {[{k:"morning",l:"Morning"},{k:"evening",l:"Evening"},{k:"weekly",l:"Weekly"},{k:"focus",l:"Focus"}].map(s=>{const on=todaySub===s.k;return(
              <button key={s.k} onClick={()=>setTodaySub(s.k)} style={{flex:1,padding:"16px 8px",background:"transparent",border:"none",borderBottom:on?`2px solid ${C.accent}`:"2px solid transparent",cursor:"pointer",color:on?C.text:C.textDim,fontFamily:FN.b,fontSize:12,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",transition:"all 0.2s ease",marginBottom:-1}}>{s.l}</button>
            );})}
          </div>

          {todaySub==="morning"&&<div>
            {morningT.length===0&&<div style={{textAlign:"center",padding:40,color:C.textDim,fontFamily:FN.h,fontSize:16,fontStyle:"italic"}}>{empties.morning}</div>}
            {morningT.length>1&&<div style={{display:"flex",justifyContent:"flex-end",marginBottom:8}}><button onClick={()=>setReorderMode(m=>!m)} style={{background:reorderMode?C.accent:"transparent",border:`1px solid ${reorderMode?C.accent:C.hairline}`,color:reorderMode?C.btnText:C.textDim,borderRadius:8,padding:"5px 12px",fontSize:10,fontWeight:700,fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.06em",cursor:"pointer"}}>{reorderMode?"Done":"⇅ Reorder"}</button></div>}
            {reorderMode&&morningT.length>1
              ?<DragReorderList items={morningTSorted} onReorder={applyHabitOrder} />
              :morningTSorted.map(t=><TRow key={t.id} t={t} />)}
          </div>}
          {todaySub==="focus"&&(()=>{
            const dailyTasks=focusTasks.filter(t=>!dc[t.id]||completingFocus[t.id]); // active + mid-animation
            const weeklyGoals=weeklyFocusGoals;
            const monthlyGoals=monthlyFocusGoals;
            const FOCUS_BLUE="#60A5FA",FOCUS_ORANGE="#FB923C",FOCUS_PURPLE="#A78BFA";
            const SectionHeader=({title,color,count})=>(
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,marginTop:18}}>
                <div style={{width:8,height:8,borderRadius:2,background:color}}/>
                <span style={{fontSize:11,fontWeight:800,color,textTransform:"uppercase",letterSpacing:"0.1em"}}>{title}</span>
                <span style={{fontSize:9,fontFamily:FN.m,color:C.textDim,fontWeight:700}}>{count}</span>
              </div>
            );
            // Expandable goal card with a dropdown of step / occurrence checkboxes
            const GoalCard=({goal,color,badge,summary,children})=>{
              const collapsed=focusCollapsed[goal.id];
              const done=goal.done!=null?goal.done:(goal.current!=null?goal.current:0);
              const total=goal.total!=null?goal.total:(goal.target!=null?goal.target:0);
              const pct=total>0?Math.round(Math.min(100,done/total*100)):0;
              const complete=total>0&&pct>=100;
              return(<div className={completingGoal[goal.id]==="monthly"?"monthly-done":completingGoal[goal.id]?"weekly-done":""} style={{marginBottom:8,borderRadius:12,background:C.surface,border:`1px solid ${complete?color:C.hairline}`,borderLeft:`3px solid ${color}`,overflow:"hidden",transition:"border-color 0.3s ease"}}>
                <div onClick={()=>setFocusCollapsed(p=>({...p,[goal.id]:!p[goal.id]}))} style={{display:"flex",alignItems:"center",gap:12,padding:"14px 16px",cursor:"pointer"}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:9,fontFamily:FN.m,color,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:2}}>{badge}</div>
                    <div style={{fontSize:15,fontWeight:500,fontFamily:FN.h,fontStyle:"italic",color:C.text,overflow:"hidden",textOverflow:"ellipsis"}}>{goal.text}</div>
                    {total>0&&<div style={{marginTop:8,display:"flex",alignItems:"center",gap:8}}><div style={{flex:1,height:5,background:C.surfaceDim,borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:complete?C.greenBright:color,borderRadius:3,transition:"width 0.45s cubic-bezier(0.4,0,0.2,1)"}}/></div><span style={{fontSize:10,fontFamily:FN.m,fontWeight:700,color:complete?C.greenBright:color}}>{done}/{total}</span></div>}
                  </div>
                  {total>0?<div style={{flexShrink:0}}><Ring value={done} goal={total||1} size={40} stroke={4} color={complete?C.greenBright:color}><span style={{fontSize:complete?12:9,fontWeight:800,fontFamily:FN.m,color:complete?C.greenBright:C.text}}>{complete?"✓":`${pct}%`}</span></Ring></div>:<span style={{fontSize:11,fontFamily:FN.m,fontWeight:700,color,flexShrink:0}}>{summary}</span>}
                  <span style={{fontSize:12,color:C.textDim,transform:collapsed?"none":"rotate(180deg)",transition:"transform 0.2s ease",flexShrink:0}}>▾</span>
                </div>
                {!collapsed&&<div style={{padding:"0 16px 12px"}}>{children}</div>}
              </div>);
            };
            const StepRow=({done,active,text,onToggle,color,flashKey})=>{const flash=justChecked[flashKey];return(
              <div onClick={onToggle} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 0",cursor:"pointer",borderTop:`1px solid ${C.hairline}`}}>
                <div style={{width:18,height:18,borderRadius:4,border:`1.5px solid ${done?C.greenBright:active?color:C.textDim}`,background:done?C.greenBright:"transparent",display:"flex",alignItems:"center",justifyContent:"center",color:C.btnText,fontSize:10,fontWeight:800,flexShrink:0,transition:"all 0.2s ease",animation:flash?"checkStamp 0.4s ease":"none"}}>{done&&"✓"}</div>
                <span style={{position:"relative",fontSize:13,color:done?C.textDim:C.text,fontWeight:active&&!done?700:400,flex:1}}>{text}<span style={{position:"absolute",left:0,top:"52%",height:1.5,width:"100%",background:C.green,transformOrigin:"left center",transform:done&&!flash?"scaleX(1)":"scaleX(0)",animation:flash?"strikeSweep 0.32s ease forwards":"none",opacity:done?1:0}}/></span>
                {active&&!done&&<span style={{fontSize:8,fontFamily:FN.m,color,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em"}}>Next</span>}
              </div>);
            };
            const addFocusQuick=()=>{const t=focusQuick.trim();if(!t)return;addFocus({id:uid(),text:t,diff:"easy"});setFocusQuick("");};
            return(<div>
              {/* #8/#9 — Carryover prompt at week / month end */}
              {carryCandidates.length>0&&<div style={{...card,marginBottom:14,borderLeft:`3px solid ${C.accent}`}}>
                <div style={{...lbl,marginBottom:6}}>{carryCandidates[0].kind==="month"?"Month is ending":"Week is ending"}</div>
                <div style={{fontSize:12,color:C.textSec||C.text,lineHeight:1.5,marginBottom:11}}>
                  <b>{carryCandidates[0].goal.text}</b> has <b>{carryCandidates[0].remaining}{carryCandidates[0].kind==="month"?"h":""}</b> left. Carry it into next {carryCandidates[0].kind}, or call it done?
                </div>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={()=>setCarryPrompt(carryCandidates[0])} className="press" style={{...btnB,flex:2}}>Carry over</button>
                  <button onClick={()=>answerCarry(carryCandidates[0],"ended")} className="press" style={{...btnG,flex:1}}>End it</button>
                </div>
              </div>}

              <div className="focus-grid">
              <div className="fg-main">
              {/* List / Calendar toggle — Calendar organizes TIMED focus tasks; List is the existing view */}
              {/* Section 1 — Daily Tasks (highest priority) — add directly here */}
              <SectionHeader title="Daily Tasks" color={FOCUS_BLUE} count={dailyTasks.length+goalFocusTasks.length}/>
              {focusTasks.length>1&&<div style={{display:"flex",justifyContent:"flex-end",marginBottom:8}}><button onClick={()=>setFocusReorder(m=>!m)} style={{background:focusReorder?C.accent:"transparent",border:`1px solid ${focusReorder?C.accent:C.hairline}`,color:focusReorder?C.btnText:C.textDim,borderRadius:8,padding:"5px 12px",fontSize:10,fontWeight:700,fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.06em",cursor:"pointer"}}>{focusReorder?"Done":"⇅ Reorder"}</button></div>}
              {(()=>{const today=dk(now);const todayTasks=dailyTasks.filter(t=>t.createdOn===today);const prevTasks=dailyTasks.filter(t=>t.createdOn!==today);const Divider=({label,color,n})=>(<div style={{display:"flex",alignItems:"center",gap:10,margin:"16px 0 9px"}}><span style={{fontSize:10,fontWeight:800,color,textTransform:"uppercase",letterSpacing:"0.12em"}}>{label}</span><div style={{flex:1,height:1,background:C.hairline}}/><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{n}</span></div>);return(<>
                  {!focusReorder&&<div style={{display:"flex",gap:8,marginBottom:10}}>
                    <input data-focusquick value={focusQuick} onChange={e=>setFocusQuick(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")addFocusQuick();}} placeholder="Add a focus task for today…" style={{...inp,flex:1}}/>
                    <button onClick={addFocusQuick} disabled={!focusQuick.trim()} style={{...btnB,opacity:focusQuick.trim()?1:0.4,cursor:focusQuick.trim()?"pointer":"default"}}>Add</button>
                    <button onClick={()=>setFocusBuilder(focusBuilder?null:{mode:"steps",text:"",parts:[],target:"",unit:""})} title="Multi-part task" style={{...btnG,padding:"0 12px",fontSize:16,fontWeight:700}}>{focusBuilder?"×":"⋯"}</button>
                  </div>}
                  {/* Multi-part builder — a stepped or counted focus task */}
                  {!focusReorder&&focusBuilder&&<div style={{...card,marginBottom:10,padding:14}}>
                    <div style={{display:"flex",gap:6,marginBottom:10}}>
                      {[{k:"steps",l:"Steps"},{k:"count",l:"Count"}].map(m=>{const on=focusBuilder.mode===m.k;return(
                        <button key={m.k} onClick={()=>setFocusBuilder(b=>({...b,mode:m.k}))} style={{flex:1,padding:"7px 0",borderRadius:8,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:11,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.04em"}}>{m.l}</button>
                      );})}
                    </div>
                    <input value={focusBuilder.text} onChange={e=>setFocusBuilder(b=>({...b,text:e.target.value}))} placeholder={focusBuilder.mode==="steps"?"Task name (e.g. Clean apartment)":"Task name (e.g. Read pages)"} style={{...inp,width:"100%",boxSizing:"border-box",marginBottom:10}}/>
                    {focusBuilder.mode==="steps"?<>
                      {(focusBuilder.parts||[]).map((pt,i)=>(
                        <div key={pt.id} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                          <span style={{fontSize:11,color:C.textDim,fontFamily:FN.m,width:16}}>{i+1}.</span>
                          <span style={{flex:1,fontSize:13,color:C.text}}>{pt.text}</span>
                          <button onClick={()=>setFocusBuilder(b=>({...b,parts:b.parts.filter(x=>x.id!==pt.id)}))} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:14}}>×</button>
                        </div>
                      ))}
                      <div style={{display:"flex",gap:8,marginBottom:12}}>
                        <input value={fbStep} onChange={e=>setFbStep(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&fbStep.trim()){setFocusBuilder(b=>({...b,parts:[...(b.parts||[]),{id:uid(),text:fbStep.trim()}]}));setFbStep("");}}} placeholder="Add a step…" style={{...inp,flex:1,fontSize:13}}/>
                        <button onClick={()=>{if(fbStep.trim()){setFocusBuilder(b=>({...b,parts:[...(b.parts||[]),{id:uid(),text:fbStep.trim()}]}));setFbStep("");}}} style={{...btnG,fontSize:12}}>+ Step</button>
                      </div>
                    </>:<>
                      <div style={{display:"flex",gap:8,marginBottom:12,alignItems:"center"}}>
                        <div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Target</div><input type="number" inputMode="numeric" value={focusBuilder.target} onChange={e=>setFocusBuilder(b=>({...b,target:e.target.value}))} placeholder="30" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,textAlign:"center"}}/></div>
                        <div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Unit (optional)</div><input value={focusBuilder.unit} onChange={e=>setFocusBuilder(b=>({...b,unit:e.target.value}))} placeholder="pages, reps…" style={{...inp,width:"100%",boxSizing:"border-box",fontSize:13}}/></div>
                      </div>
                    </>}
                    <button onClick={addBuiltFocus} style={{...btnB,width:"100%"}}>Add {focusBuilder.mode==="steps"?"stepped":"counted"} task</button>
                  </div>}
                  {todayTasks.length>0&&<><Divider label="Today" color={FOCUS_BLUE} n={todayTasks.length}/>{focusReorder&&todayTasks.length>1?<DragReorderList items={todayTasks} onReorder={reorderFocus} />:todayTasks.map(t=><FocusDailyRow key={t.id} t={t} />)}</>}
                  {prevTasks.length>0&&<><Divider label="Previous" color={C.textDim} n={prevTasks.length}/>{focusReorder&&prevTasks.length>1?<DragReorderList items={prevTasks} onReorder={reorderFocus} />:prevTasks.map(t=><FocusDailyRow key={t.id} t={t} />)}</>}
                </>);})()}
              {/* #4 — auto-generated from your hour-based goals (no manual duplication) */}
              {goalFocusTasks.length>0&&<>
                <div style={{display:"flex",alignItems:"center",gap:10,margin:"16px 0 9px"}}><span style={{fontSize:10,fontWeight:800,color:FOCUS_PURPLE,textTransform:"uppercase",letterSpacing:"0.12em"}}>From your goals</span><div style={{flex:1,height:1,background:C.hairline}}/><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{goalFocusTasks.length}</span></div>
                {goalFocusTasks.map(t=>{const done=!!(checks[dk(now)]||{})[t.id]||t.goalComplete;const flash=justChecked[t.id];return(
                  <div key={t.id} onClick={()=>{if(!t.goalComplete)toggleGoalTask(t);}} className={`task-row${flash?" just-checked":""}`} style={{display:"flex",alignItems:"center",gap:12,padding:"14px 16px",marginBottom:8,borderRadius:10,background:C.surface,border:`1px solid ${t.goalComplete?C.greenBright:C.hairline}`,borderLeft:`3px solid ${t.goalComplete?C.greenBright:FOCUS_PURPLE}`,cursor:t.goalComplete?"default":"pointer",opacity:t.goalComplete?0.75:1}}>
                    <div style={{width:20,height:20,borderRadius:4,flexShrink:0,border:`1.5px solid ${done?C.greenBright:C.textDim}`,background:done?C.greenBright:"transparent",display:"flex",alignItems:"center",justifyContent:"center",color:C.btnText,fontSize:11,fontWeight:800,animation:flash?"checkStamp 0.4s ease":"none"}}>{done&&"✓"}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <span style={{fontSize:9,fontFamily:FN.m,color:FOCUS_PURPLE,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em"}}>Goal · {t.hours}h today</span>
                      <div style={{position:"relative",fontSize:14,fontWeight:500,fontFamily:FN.h,fontStyle:"italic",color:done?C.textDim:C.text}}>{t.text}<span style={{position:"absolute",left:0,top:"52%",height:1.5,width:"100%",background:C.green,transformOrigin:"left center",transform:done&&!flash?"scaleX(1)":"scaleX(0)",animation:flash?"strikeSweep 0.32s ease forwards":"none",opacity:done?1:0}}/></div>
                      <div style={{marginTop:6,display:"flex",alignItems:"center",gap:7}}><div style={{flex:1,height:4,background:C.surfaceDim,borderRadius:2,overflow:"hidden"}}><div style={{height:"100%",width:`${t.pct}%`,background:t.pct>=100?C.greenBright:FOCUS_PURPLE,borderRadius:2,transition:"width 0.45s ease"}}/></div><span style={{fontSize:9,fontFamily:FN.m,color:C.textDim,fontWeight:700}}>{t.done}/{t.total}h</span></div>
                    </div>
                  </div>
                );})}
              </>}
              {renderFocusDone()}
              </div>

              <div className="fg-side">
              {/* Section 2 — Weekly Goals (second priority): checkbox dropdowns */}
              {weeklyGoals.length>0&&<>
                <SectionHeader title="Weekly Goals" color={FOCUS_ORANGE} count={weeklyGoals.length}/>
                {weeklyGoals.map(goal=>{
                  if(goal.kind==="steps"){
                    const activeId=goal.steps.find(s=>!s.done)?.id;
                    return(<GoalCard key={goal.id} goal={goal} color={FOCUS_ORANGE} badge="Weekly" summary={`${goal.done}/${goal.total}`}>
                      {goal.steps.map(s=><StepRow key={s.id} done={s.done} active={s.id===activeId} text={s.text} color={FOCUS_ORANGE} flashKey={s.id} onToggle={()=>toggleWeeklyStep(goal.id,s.id)} />)}
                    </GoalCard>);
                  }
                  return(<GoalCard key={goal.id} goal={goal} color={FOCUS_ORANGE} badge="Weekly" summary={`${goal.current}/${goal.target}`}>
                    <div style={{display:"flex",flexWrap:"wrap",gap:8,paddingTop:12,borderTop:`1px solid ${C.hairline}`}}>
                      {Array.from({length:goal.target}).map((_,i)=>{const checked=i<goal.current;return(
                        <div key={i} onClick={()=>setWeeklyCount(goal.id,checked?i:i+1)} style={{width:36,height:36,borderRadius:8,border:`1.5px solid ${checked?C.greenBright:C.textDim}`,background:checked?C.greenBright:"transparent",display:"flex",alignItems:"center",justifyContent:"center",color:checked?C.btnText:C.textDim,fontSize:13,fontWeight:800,cursor:"pointer",fontFamily:FN.m,transition:"all 0.2s ease"}}>{checked?"✓":i+1}</div>
                      );})}
                    </div>
                  </GoalCard>);
                })}
              </>}

              {/* Section 3 — Monthly Goals: the one shared interface (also used in the structured split-screen) */}
              {renderMonthlyGoals()}
              </div>
              </div>
            </div>);
          })()}
          {todaySub==="evening"&&<div>
            {nightT.length===0&&<div style={{textAlign:"center",padding:40,color:C.textDim,fontFamily:FN.h,fontSize:16,fontStyle:"italic"}}>{empties.evening}</div>}
            {nightT.length>1&&<div style={{display:"flex",justifyContent:"flex-end",marginBottom:8}}><button onClick={()=>setReorderMode(m=>!m)} style={{background:reorderMode?C.accent:"transparent",border:`1px solid ${reorderMode?C.accent:C.hairline}`,color:reorderMode?C.btnText:C.textDim,borderRadius:8,padding:"5px 12px",fontSize:10,fontWeight:700,fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.06em",cursor:"pointer"}}>{reorderMode?"Done":"⇅ Reorder"}</button></div>}
            {reorderMode&&nightT.length>1
              ?<DragReorderList items={nightTSorted} onReorder={applyHabitOrder} />
              :nightTSorted.map(t=><TRow key={t.id} t={t} />)}
          </div>}

          {todaySub==="weekly"&&renderWeeklySection()}


        </div>);})()}

        {/* ═══ GROUPS ═══ (unchanged behavior) */}
        {tab==="groups"&&<div className="tab-content">
          {/* ═══ JOURNAL ═══ */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
            <h2 style={{fontWeight:700,fontSize:18,margin:0,fontFamily:FN.h,fontStyle:"italic"}}>Journal</h2>
            <span style={{fontSize:10,color:C.textDim,fontFamily:FN.m}}>{writtenJournal.length} written · {Object.values(videoJournal).reduce((a,v)=>a+v.length,0)} video</span>
          </div>

          <div style={card}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}><button onClick={()=>{setVjMonth(new Date(vjY,vjM-1,1));setVjSel(null);}} style={btnG}>‹</button><span style={{fontSize:14,fontWeight:700}}>{vjMonth.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</span><button onClick={()=>{setVjMonth(new Date(vjY,vjM+1,1));setVjSel(null);}} style={btnG}>›</button></div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2,marginBottom:4}}>{["S","M","T","W","T","F","S"].map((d,i)=><div key={i} style={{textAlign:"center",fontSize:10,color:C.textDim,fontWeight:600}}>{d}</div>)}</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:3}}>{Array.from({length:vjFD}).map((_,i)=><div key={`e${i}`} />)}{Array.from({length:vjDIM}).map((_,i)=>{const d=i+1;const isT=vjCM&&d===now.getDate();const vCnt=vjEntries(d).length;const wCnt=vjWritten(d).length;const cnt=vCnt+wCnt;const sel=vjSel===d;return(<div key={d} onClick={()=>setVjSel(sel?null:d)} style={{aspectRatio:"1",borderRadius:8,cursor:"pointer",padding:3,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:sel?C.accentMed:cnt>0?C.accentSoft:C.surfaceDim,border:isT?`2px solid ${C.accent}`:cnt>0?`1.5px solid ${C.accentMed}`:"1.5px solid transparent",transition:"all 0.2s ease"}}><span style={{fontSize:12,fontWeight:isT?800:500,color:isT?C.accent:C.text}}>{d}</span>{cnt>0&&<span style={{display:"flex",alignItems:"center",gap:2,marginTop:2}}>{wCnt>0&&<span style={{width:4,height:4,borderRadius:"50%",background:C.gold||"#F5B301"}}/>}{vCnt>0&&<span style={{width:4,height:4,borderRadius:"50%",background:C.accent}}/>}</span>}</div>);})}</div>

            {vjSel&&(()=>{const key=vjDK(vjSel);const entries=videoJournal[key]||[];const written=vjWritten(vjSel);const dayTs=new Date(vjY,vjM,vjSel,12,0,0).getTime();const dateLabel=new Date(vjY,vjM,vjSel).toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"});return(
              <div style={{marginTop:14,borderTop:`1px solid ${C.surfaceDim}`,paddingTop:14}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12,flexWrap:"wrap",gap:8}}>
                  <div style={{fontSize:14,fontWeight:700}}>{dateLabel}</div>
                  <div style={{display:"flex",gap:6}}>
                    <button className="press" onClick={()=>setJrnlEditor({title:"",body:"",ts:dayTs})} style={{display:"flex",alignItems:"center",gap:5,background:C.gold||"#F5B301",border:"none",borderRadius:8,padding:"8px 12px",color:"#3A2E00",fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em"}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#3A2E00" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>Write</button>
                    <button className="press" onClick={()=>setShowVjRecorder(true)} style={{display:"flex",alignItems:"center",gap:6,background:C.accent,border:"none",borderRadius:8,padding:"8px 12px",color:C.btnText,fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em"}}><span style={{width:9,height:9,borderRadius:"50%",background:C.btnText}}/>Record</button>
                    <button className="press" onClick={()=>setShowStatReview(true)} title="Record a stat review" style={{display:"flex",alignItems:"center",gap:6,background:C.surfaceHi,border:`1px solid ${C.accent}`,borderRadius:8,padding:"8px 12px",color:C.accent,fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em"}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="20" x2="6" y2="13"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="18" y1="20" x2="18" y2="9"/></svg>Review</button>
                    <button className="press" onClick={()=>vjFileRef.current?.click()} style={{...btnG,padding:"8px 12px",fontSize:11}}>↑ Upload</button>
                  </div>
                </div>
                <input ref={vjFileRef} type="file" accept="video/*" onChange={vjUpload} style={{display:"none"}} />
                {written.map(en=>{const preview=(en.body||"").replace(/\s+/g," ").trim();return(
                  <button key={en.id} onClick={()=>setJrnlOpen(en)} className="press" style={{...card,width:"100%",textAlign:"left",cursor:"pointer",marginBottom:10,display:"block",padding:"14px 16px",borderLeft:`3px solid ${C.gold||"#F5B301"}`}}>
                    <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:5}}><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={C.gold||"#F5B301"} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><span style={{fontSize:9,fontWeight:700,color:C.gold||"#F5B301",textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:FN.m}}>{new Date(en.ts).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}</span></div>
                    <div style={{fontSize:15,fontWeight:600,color:C.text,fontFamily:FN.h,lineHeight:1.25,marginBottom:preview?4:0}}>{en.title}</div>
                    {preview&&<div style={{fontSize:12,color:C.textDim,lineHeight:1.5,fontFamily:"Georgia,serif",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{preview}</div>}
                  </button>
                );})}
                {entries.length===0&&written.length===0&&<div style={{textAlign:"center",padding:"24px 12px",color:C.textDim,fontFamily:FN.h,fontStyle:"italic",fontSize:13}}>Nothing yet. Write, record, or upload to capture this day.</div>}
                {entries.map(en=>{const url=vjUrls[en.id];return(
                  <div key={en.id} style={{background:C.surfaceDim,borderRadius:12,padding:10,marginBottom:10,border:`1px solid ${C.hairline}`}}>
                    <div style={{borderRadius:10,overflow:"hidden",background:"#000",marginBottom:8}}>
                      {url?<video src={url} controls playsInline style={{width:"100%",maxHeight:340,display:"block",background:"#000"}} />:<div style={{aspectRatio:"16/9",display:"flex",alignItems:"center",justifyContent:"center",color:C.textDim,fontSize:12}}>Loading video…</div>}
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                      <span style={{fontSize:10,color:C.textDim,fontFamily:FN.m}}>{new Date(en.time).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}{en.duration?` · ${fmtDur(en.duration)}`:""}</span>
                      {en.kind==="review"&&<span style={{fontSize:8.5,fontWeight:800,color:C.accent,background:C.accent+"1A",borderRadius:4,padding:"2px 7px",textTransform:"uppercase",letterSpacing:"0.04em",fontFamily:FN.m}}>📊 Review{en.slides?` · ${en.slides.length}`:""}</span>}
                      <button onClick={()=>vjRemove(key,en.id)} style={{marginLeft:"auto",background:"transparent",border:"none",color:C.red,cursor:"pointer",fontSize:11,fontWeight:600,fontFamily:FN.b,display:"flex",alignItems:"center",gap:4}}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.red} strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>Delete</button>
                    </div>
                    <input value={en.note||""} onChange={e=>vjSetNote(key,en.id,e.target.value)} placeholder="Add a note or caption…" style={{...inp,padding:"9px 12px",fontSize:12}} />
                  </div>
                );})}
              </div>
            );})()}
          </div>
          <div style={{textAlign:"center",fontSize:10,color:C.textDim,fontFamily:FN.m,marginTop:12,lineHeight:1.5,padding:"0 8px"}}>Written entries and videos both appear here. <span style={{color:C.gold||"#F5B301"}}>●</span> written · <span style={{color:C.accent}}>●</span> video. Videos stay private on this device.</div>

          {/* Writing interface — full-screen, distraction-free */}
          {jrnlEditor&&<div style={{position:"fixed",inset:0,zIndex:400,background:C.bg,display:"flex",flexDirection:"column",animation:"overlayIn 0.22s ease"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 18px",borderBottom:`1px solid ${C.hairline}`,flexShrink:0}}>
              <button onClick={()=>setJrnlEditor(null)} style={{background:"transparent",border:"none",color:C.textDim,fontSize:14,fontWeight:600,fontFamily:FN.b,cursor:"pointer"}}>Cancel</button>
              <span style={{fontSize:11,color:C.textDim,fontFamily:FN.m}}>{wordCount(jrnlEditor.body)} words</span>
              <button onClick={saveJournalEntry} style={{background:C.accent,border:"none",borderRadius:9,padding:"8px 18px",color:C.btnText,fontSize:13,fontWeight:700,fontFamily:FN.b,cursor:"pointer"}}>Done</button>
            </div>
            <div style={{flex:1,overflowY:"auto",padding:"26px 18px 60px",width:"100%",boxSizing:"border-box"}}>
              <div style={{fontSize:13,fontWeight:800,color:C.accent,textTransform:"uppercase",letterSpacing:"0.18em",fontFamily:FN.m,marginBottom:10}}>{jrnlDateLabel(jrnlEditor.ts)}</div>
              <input value={jrnlEditor.title} onChange={e=>setJrnlEditor(p=>({...p,title:e.target.value}))} placeholder="Title" style={{width:"100%",boxSizing:"border-box",border:"none",outline:"none",background:"transparent",fontSize:handwriting?44:34,fontWeight:handwriting?700:800,fontFamily:handwriting?'"Caveat",cursive':FN.h,color:C.text,marginBottom:14,lineHeight:1.15,paddingBottom:14,borderBottom:`1px solid ${C.hairline}`}}/>
              <textarea value={jrnlEditor.body} onChange={e=>setJrnlEditor(p=>({...p,body:e.target.value}))} placeholder="Write freely…" style={{width:"100%",boxSizing:"border-box",minHeight:"52vh",border:"none",outline:"none",background:"transparent",resize:"none",fontSize:handwriting?25:18,lineHeight:handwriting?1.5:1.75,fontFamily:handwriting?'"Caveat",cursive':"Georgia,serif",color:C.text,marginTop:16}}/>
            </div>
          </div>}

          {/* Reader — full entry */}
          {jrnlOpen&&<div style={{position:"fixed",inset:0,zIndex:400,background:C.bg,display:"flex",flexDirection:"column",animation:"overlayIn 0.22s ease"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 18px",borderBottom:`1px solid ${C.hairline}`,flexShrink:0}}>
              <button onClick={()=>setJrnlOpen(null)} style={{background:"transparent",border:"none",color:C.textDim,fontSize:20,cursor:"pointer",lineHeight:1}}>←</button>
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>{setJrnlEditor({id:jrnlOpen.id,title:jrnlOpen.title,body:jrnlOpen.body,ts:jrnlOpen.ts});setJrnlOpen(null);}} style={{...btnG,padding:"7px 14px",fontSize:12}}>Edit</button>
                <button onClick={()=>deleteJournalEntry(jrnlOpen.id)} style={{background:"transparent",border:`1px solid ${C.hairline}`,borderRadius:8,padding:"7px 12px",color:C.red,fontSize:12,fontWeight:600,fontFamily:FN.b,cursor:"pointer"}}>Delete</button>
              </div>
            </div>
            <div style={{flex:1,overflowY:"auto",padding:"26px 18px 60px",width:"100%",boxSizing:"border-box"}}>
              <div style={{fontSize:13,fontWeight:800,color:C.accent,textTransform:"uppercase",letterSpacing:"0.18em",fontFamily:FN.m,marginBottom:10}}>{jrnlDateLabel(jrnlOpen.ts)}</div>
              <div style={{fontSize:handwriting?44:34,fontWeight:handwriting?700:800,fontFamily:handwriting?'"Caveat",cursive':FN.h,color:C.text,lineHeight:1.15,marginBottom:14,paddingBottom:14,borderBottom:`1px solid ${C.hairline}`}}>{jrnlOpen.title}</div>
              <div style={{fontSize:handwriting?25:18,lineHeight:handwriting?1.5:1.8,fontFamily:handwriting?'"Caveat",cursive':"Georgia,serif",color:C.text,whiteSpace:"pre-wrap",marginTop:16}}>{jrnlOpen.body}</div>
            </div>
          </div>}
        </div>}

        {/* ═══ ANALYTICS ═══ (simplified) */}
        {tab==="analytics"&&<div className="tab-content">
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
            <h2 style={{fontWeight:700,fontSize:24,margin:0,fontFamily:FN.b,letterSpacing:"-0.01em"}}>Analytics</h2>
            <button onClick={()=>{setExportStep(1);setShowExport(true);}} className="press" style={{...btnB,display:"flex",alignItems:"center",gap:6}}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.btnText} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Export
            </button>
          </div>

          {/* WEEKLY INSIGHT — actionable, dynamic, top of analytics */}
          <div style={{...card,marginBottom:14,padding:"18px 20px",borderLeft:`3px solid ${C.accent}`,background:`linear-gradient(135deg,${C.accentSoft},${C.surface})`}}>
            <div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:8}}>This Week · Insight</div>
            <div className="display" style={{fontSize:16,fontStyle:"italic",color:C.text,lineHeight:1.4,marginBottom:12}}>{weeklyInsight}</div>
            <div style={{paddingTop:12,borderTop:`1px solid ${C.hairline}`,display:"flex",alignItems:"center",gap:10}}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
              <span style={{fontSize:12,color:C.textSec,fontFamily:FN.b,fontWeight:500}}>{recommendation}</span>
            </div>
          </div>

          {/* ═══ 1 · CONSISTENCY ═══ */}
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
            <div style={{width:9,height:9,borderRadius:3,background:C.green}}/>
            <span style={{fontSize:20,fontWeight:700,color:C.text,letterSpacing:"-0.01em"}}>Consistency</span>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:12}}>
            {[{l:"Today",v:habitToday},{l:"Weekly",v:habitWeekly},{l:"Monthly",v:habitMonthly}].map((s,i)=>(<div key={i} style={{...card,padding:"16px 12px",textAlign:"center"}}><div style={{fontSize:11,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:7}}>{s.l}</div><div className="hero-num" style={{fontSize:32,color:pC(s.v),lineHeight:1}}>{s.v}<span style={{fontSize:15,color:C.textDim}}>%</span></div></div>))}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
            <div style={{...card,padding:"14px 14px",textAlign:"center"}}><div style={{fontSize:10,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:5}}>Current Streak</div><div style={{fontSize:22,fontWeight:800,color:streak>=7?C.green:streak>=3?C.accent:C.text,fontFamily:FN.m}}>{streak}<span style={{fontSize:11,color:C.textDim}}>d</span></div></div>
            <div style={{...card,padding:"14px 14px",textAlign:"center"}}><div style={{fontSize:10,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:5}}>Longest Streak</div><div style={{fontSize:22,fontWeight:800,color:C.text,fontFamily:FN.m}}>{longestHabitStreak}<span style={{fontSize:11,color:C.textDim}}>d</span></div></div>
          </div>
          {/* Interactive completion-consistency graph with range controls */}
          <div style={{...card,marginBottom:20}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
              <div style={{...lbl,margin:0}}>Completion over time</div>
              <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m}}>{anRange==="1W"?"7 days":anRange==="1M"?"30 days":anRange==="3M"?"90 days":anRange==="6M"?"180 days":"1 year"}</div>
            </div>
            {(()=>{const hasAny=consistencySeries.some(p=>p.pct!=null);if(!hasAny)return(<div style={{height:150,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>No completion data in this range yet.</div>);
              return(<ResponsiveContainer width="100%" height={160}><AreaChart data={consistencySeries} margin={{top:6,right:6,left:-14,bottom:0}}>
                <defs><linearGradient id="consGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.green} stopOpacity={0.32}/><stop offset="100%" stopColor={C.green} stopOpacity={0}/></linearGradient></defs>
                <CartesianGrid stroke={C.hairline} strokeDasharray="2 5" vertical={false}/>
                <XAxis dataKey="date" tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} minTickGap={28}/>
                <YAxis domain={[0,100]} tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} width={30}/>
                <Tooltip content={<Tip />}/>
                <Area type="monotone" dataKey="pct" stroke={C.green} strokeWidth={2.5} fill="url(#consGrad)" dot={false} connectNulls={false} isAnimationActive={false} name="%"><LabelList dataKey="pct" content={anLabel(consistencySeries.length,"%",C.textSec)}/></Area>
              </AreaChart></ResponsiveContainer>);})()}
            <div style={{display:"flex",gap:5,marginTop:10}}>{["1W","1M","3M","6M","1Y"].map(r=>{const on=anRange===r;return(<button key={r} onClick={()=>setAnRange(r)} style={{flex:1,padding:"7px 0",borderRadius:8,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:11,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{r}</button>);})}</div>
          </div>

          {/* ═══ 2 · GOAL ANALYTICS — focus tasks + long-term goals ═══ */}
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
            <div style={{width:9,height:9,borderRadius:3,background:C.blue}}/>
            <span style={{fontSize:20,fontWeight:700,color:C.text,letterSpacing:"-0.01em"}}>Goal Analytics</span>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:10}}>
            <div style={{...card,padding:"16px 12px",textAlign:"center"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>Today</div><div className="hero-num" style={{fontSize:26,color:C.text,lineHeight:1}}>{focusToday}</div><div style={{fontSize:8,color:C.textDim,fontFamily:FN.m,marginTop:2}}>completed</div></div>
            <div style={{...card,padding:"16px 12px",textAlign:"center"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>Weekly</div><div className="hero-num" style={{fontSize:26,color:"#60A5FA",lineHeight:1}}>{focusWeeklyAvg}</div><div style={{fontSize:8,color:C.textDim,fontFamily:FN.m,marginTop:2}}>items/day</div></div>
            <div style={{...card,padding:"16px 12px",textAlign:"center"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>Monthly</div><div className="hero-num" style={{fontSize:26,color:"#60A5FA",lineHeight:1}}>{focusMonthlyAvg}</div><div style={{fontSize:8,color:C.textDim,fontFamily:FN.m,marginTop:2}}>items/day</div></div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
            <div style={{...card,padding:"14px 16px"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:4}}>Total This Month</div><div style={{fontSize:22,fontWeight:800,color:C.text,fontFamily:FN.m}}>{focusTotalThisMonth}<span style={{fontSize:11,color:C.textDim,fontWeight:500}}> items</span></div></div>
            <div style={{...card,padding:"14px 16px"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:4}}>Best Day</div><div style={{fontSize:22,fontWeight:800,color:C.green,fontFamily:FN.m}}>{focusBestDay}<span style={{fontSize:11,color:C.textDim,fontWeight:500}}> items</span></div></div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
            <div style={{...card,padding:"14px 16px"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:4}}>Best Week</div><div style={{fontSize:22,fontWeight:800,color:C.text,fontFamily:FN.m}}>{focusBestWeek}<span style={{fontSize:11,color:C.textDim,fontWeight:500}}> items</span></div></div>
            <div style={{...card,padding:"14px 16px"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:4}}>Best Month</div><div style={{fontSize:22,fontWeight:800,color:C.text,fontFamily:FN.m}}>{focusBestMonth}<span style={{fontSize:11,color:C.textDim,fontWeight:500}}> items</span></div></div>
          </div>
          {/* Focus tasks completed — range-controlled, counted on completion date */}
          <div style={{...card,marginBottom:14}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
              <div style={{...lbl,margin:0}}>Focus tasks completed</div>
            </div>
            {(()=>{const hasAny=focusCountSeries.some(p=>p.count!=null&&p.count>0);if(!hasAny)return(<div style={{height:150,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>No completed focus tasks in this range yet.</div>);
              return(<ResponsiveContainer width="100%" height={160}><LineChart data={focusCountSeries} margin={{top:6,right:8,left:-18,bottom:0}}>
                <CartesianGrid stroke={C.hairline} strokeDasharray="2 5" vertical={false}/>
                <XAxis dataKey="label" tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} minTickGap={24}/>
                <YAxis domain={[0,"auto"]} allowDecimals={false} tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} width={26}/>
                <Tooltip content={<Tip />}/>
                <Line type="monotone" dataKey="count" stroke={C.blue} strokeWidth={2.5} dot={{r:2.5,fill:C.blue,strokeWidth:0}} activeDot={{r:4}} name="completed" isAnimationActive={false}><LabelList dataKey="count" content={anLabel(focusCountSeries.length,"",C.textSec)}/></Line>
              </LineChart></ResponsiveContainer>);})()}
            <div style={{display:"flex",gap:4,marginTop:10,flexWrap:"wrap"}}>{[["today","Today"],["week","Week"],["month","Month"],["3M","3M"],["year","Year"],["all","All"]].map(([k,l])=>{const on=anGoalRange===k;return(<button key={k} onClick={()=>setAnGoalRange(k)} style={{flex:"1 0 14%",padding:"7px 0",borderRadius:8,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:10.5,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{l}</button>);})}</div>
          </div>
          {/* Long-term goals timeline — stored dates only; active goals extend to today, clearly marked */}
          <div style={{...card,marginBottom:20}}>
            <div style={{...lbl,marginBottom:12}}>Long-Term Goals Timeline</div>
            {goalsTimeline.length===0?<div style={{fontSize:12.5,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,padding:"4px 0"}}>No long-term goals yet.</div>
              :(()=>{const stClr={active:C.blue,completed:C.green,graduated:C.green,paused:C.accent,archived:C.textDim};const tzb={measurable:"📐",outcome:"🎯",habit:"🔄"};return(
              <div style={{display:"flex",flexDirection:"column",gap:4}}>{goalsTimeline.map(g=>{const sel=anGoalSel===g.id;const clr=stClr[g.status]||C.textDim;return(
                <div key={g.id}>
                  <div onClick={()=>setAnGoalSel(sel?null:g.id)} className="press" style={{display:"flex",alignItems:"center",gap:10,padding:"11px 12px",borderRadius:10,background:sel?C.surfaceDim:"transparent",cursor:"pointer",borderBottom:`1px solid ${C.hairline}`}}>
                    <span style={{fontSize:14,flexShrink:0}}>{tzb[g.type]||"•"}</span>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:14,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{g.text}</div>
                      <div style={{fontSize:10.5,color:C.textDim,fontFamily:FN.m,marginTop:2}}>{g.start?fd(g.start):"start unavailable"} → {g.status==="active"?"active":g.end?fd(g.end):"date unavailable"}</div>
                    </div>
                    <span style={{fontSize:9,fontWeight:800,color:clr,background:`${clr}1F`,border:`1px solid ${clr}44`,borderRadius:5,padding:"2px 8px",textTransform:"uppercase",letterSpacing:"0.04em",flexShrink:0}}>{g.status}</span>
                  </div>
                  {sel&&(()=>{const a=aspirations.find(x=>x.id===g.id);if(!a)return null;const steps=a.steps||[];return(
                    <div style={{padding:"8px 12px 12px 34px",fontSize:11.5,color:C.textDim}}>
                      {a.goalType==="measurable"&&<div>{goalDone(a)}/{a.totalHours}h logged</div>}
                      {a.goalType==="outcome"&&steps.length>0&&<div>{steps.filter(s=>s.done).length}/{steps.length} steps · {steps.map(s=>s.text).slice(0,4).join(", ")}{steps.length>4?"…":""}</div>}
                      {a.goalType==="habit"&&<div>Habit-building goal</div>}
                      {g.start&&<div style={{marginTop:3}}>Started {pd(g.start).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}{g.end?` · ${g.status} ${pd(g.end).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}`:g.status==="active"?" · still active":""}</div>}
                    </div>);})()}
                </div>
              );})}</div>);})()}
          </div>

          {/* ═══ 3 · JOURNAL TIMELINE ═══ */}
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
            <div style={{width:9,height:9,borderRadius:3,background:C.purple}}/>
            <span style={{fontSize:20,fontWeight:700,color:C.text,letterSpacing:"-0.01em"}}>Journal Timeline</span>
          </div>
          {(()=>{const entries=[...writtenJournal].sort((a,b)=>b.ts-a.ts);if(entries.length===0)return(<div style={{...card,marginBottom:20,padding:"22px 16px",textAlign:"center",fontSize:12.5,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>No journal entries yet — write one from the Journal tab.</div>);
            return(<div style={{...card,marginBottom:20,padding:"6px 0"}}>{entries.slice(0,40).map((en,i)=>{const preview=(en.body||"").replace(/\s+/g," ").trim().slice(0,90);return(
              <button key={en.id} onClick={()=>{setTab("groups");setMenuTab(null);setJrnlOpen(en);}} className="press" style={{display:"flex",alignItems:"flex-start",gap:12,width:"100%",textAlign:"left",background:"transparent",border:"none",cursor:"pointer",padding:"12px 16px",borderBottom:i<Math.min(entries.length,40)-1?`1px solid ${C.hairline}`:"none"}}>
                <div style={{width:46,flexShrink:0,textAlign:"center"}}>
                  <div style={{fontSize:9,fontWeight:700,color:C.purple,textTransform:"uppercase",letterSpacing:"0.04em"}}>{new Date(en.ts).toLocaleDateString("en-US",{month:"short"})}</div>
                  <div className="hero-num" style={{fontSize:20,color:C.text,lineHeight:1.05}}>{new Date(en.ts).getDate()}</div>
                  <div style={{fontSize:8,color:C.textDim,fontFamily:FN.m}}>{new Date(en.ts).getFullYear()}</div>
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14.5,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{en.title||"Untitled"}</div>
                  {preview&&<div style={{fontSize:11.5,color:C.textDim,marginTop:3,lineHeight:1.4,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{preview}</div>}
                </div>
                <span style={{fontSize:14,color:C.textDim,flexShrink:0,marginTop:2}}>›</span>
              </button>
            );})}</div>);})()}

          {/* ═══ WORKOUT ANALYTICS — frequency + most-trained muscles (30d) ═══ */}
          {(()=>{const cutoff=Date.now()-30*864e5;const wk=wHist.filter(w=>pd(w.date).getTime()>=cutoff);if(wk.length===0)return null;const totalMin=Math.round(wk.reduce((a,w)=>a+(w.duration||0),0)/60000);const cnt={};wk.forEach(w=>(w.exercises||[]).forEach(ex=>musclesForExercise(ex.name).forEach(m=>{cnt[m]=(cnt[m]||0)+1;})));const ranked=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);const maxM=ranked.length?ranked[0][1]:1;return(<>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}><div style={{width:8,height:8,borderRadius:2,background:C.green}}/><span style={{fontSize:12,fontWeight:800,color:C.green,textTransform:"uppercase",letterSpacing:"0.1em"}}>Workout Analytics</span><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>last 30 days</span></div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
              <div style={{...card,padding:"16px 14px",textAlign:"center"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:5}}>Sessions</div><div className="hero-num" style={{fontSize:24,color:C.green,lineHeight:1}}>{wk.length}</div></div>
              <div style={{...card,padding:"16px 14px",textAlign:"center"}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:5}}>Time Trained</div><div className="hero-num" style={{fontSize:24,color:C.text,lineHeight:1}}>{totalMin>0?(totalMin>=60?`${Math.floor(totalMin/60)}h${totalMin%60?` ${totalMin%60}m`:""}`:`${totalMin}m`):"—"}</div></div>
            </div>
          {/* ═══ SLEEP ANALYTICS ═══ */}
          {(()=>{
            const n=30; // last 30 nights
            const vals=[];
            for(let i=n-1;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=dk(d);
              const sc=typeof sleepLog[k]==="number"?sleepLog[k]:null;
              if(sc!=null)vals.push({key:k,score:sc,date:d});}
            if(vals.length===0)return null;
            const scores=vals.map(v=>v.score);
            const avg=Math.round(scores.reduce((a,b)=>a+b,0)/scores.length);
            const best=Math.max(...scores), worst=Math.min(...scores);
            // Band distribution (Garmin's official bands)
            const dist=SLEEP_BANDS.map(b=>({...b,count:scores.filter(v=>v>=b.min&&v<=b.max).length}));
            // Consistency: standard deviation (lower = more regular)
            const mean=scores.reduce((a,b)=>a+b,0)/scores.length;
            const sd=Math.round(Math.sqrt(scores.reduce((a,b)=>a+Math.pow(b-mean,2),0)/scores.length));
            // Correlations — does training / eating late move the needle?
            const trained=vals.filter(v=>wHist.some(w=>w.date===v.key));
            const rested=vals.filter(v=>!wHist.some(w=>w.date===v.key));
            const avgOf=a=>a.length?Math.round(a.reduce((x,y)=>x+y.score,0)/a.length):null;
            const trainAvg=avgOf(trained), restAvg=avgOf(rested);
            // Sleep on the night BEFORE a workout vs. performance proxy (did you train at all next day)
            const vsGarmin=avg-72; // Garmin's published global average
            return(
            <div style={{...card,marginBottom:12}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}><div style={{width:8,height:8,borderRadius:2,background:"#8B7FE8"}}/><span style={{fontSize:12,fontWeight:800,color:"#8B7FE8",textTransform:"uppercase",letterSpacing:"0.1em"}}>Sleep</span><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{vals.length} nights logged</span></div>

              {/* Headline numbers */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:8,marginBottom:14}}>
                {[["Avg",avg,sleepColor(avg)],["Best",best,sleepColor(best)],["Worst",worst,sleepColor(worst)],["Variance","±"+sd,C.textDim]].map(([l2,v,clr])=>(
                  <div key={l2} style={{background:C.surfaceDim,borderRadius:9,padding:"10px 4px",textAlign:"center"}}>
                    <div style={{fontSize:19,fontWeight:800,color:clr,fontFamily:FN.m,lineHeight:1}}>{v}</div>
                    <div style={{fontSize:8,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:4}}>{l2}</div>
                  </div>
                ))}
              </div>

              {/* Trend line */}
              <div style={{height:110,marginBottom:6}}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={vals.map(v=>({d:fd(v.date),score:v.score}))} margin={{top:5,right:5,left:-22,bottom:0}}>
                    <CartesianGrid stroke={C.hairline} strokeDasharray="2 4" vertical={false}/>
                    <XAxis dataKey="d" tick={{fontSize:8,fill:C.textDim}} axisLine={false} tickLine={false} interval="preserveStartEnd"/>
                    <YAxis domain={[0,100]} ticks={[0,60,80,90,100]} tick={{fontSize:8,fill:C.textDim}} axisLine={false} tickLine={false}/>
                    <ReferenceLine y={72} stroke={C.textDim} strokeDasharray="3 3" label={{value:"Garmin avg 72",fontSize:7,fill:C.textDim,position:"insideTopRight"}}/>
                    <Tooltip contentStyle={{background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:8,fontSize:11}}/>
                    <Line type="monotone" dataKey="score" stroke="#8B7FE8" strokeWidth={2} dot={{r:2,fill:"#8B7FE8"}}><LabelList dataKey="score" content={anLabel(vals.length,"",C.textSec)}/></Line>
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div style={{fontSize:10,color:vsGarmin>=0?C.greenBright:(C.amber||"#E8A33D"),fontFamily:FN.m,marginBottom:14}}>
                You average <b>{avg}</b> — {vsGarmin>=0?`${vsGarmin} above`:`${Math.abs(vsGarmin)} below`} Garmin's global average of 72.
              </div>

              {/* Band distribution */}
              <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:8}}>Nights by band</div>
              <div style={{display:"flex",height:12,borderRadius:6,overflow:"hidden",marginBottom:8}}>
                {dist.map(b=>{const w=(b.count/vals.length)*100;return w>0?<div key={b.name} style={{width:`${w}%`,background:b.color}}/>:null;})}
              </div>
              <div style={{display:"flex",flexWrap:"wrap",gap:"4px 12px",marginBottom:14}}>
                {dist.map(b=>(<span key={b.name} style={{display:"flex",alignItems:"center",gap:5,fontSize:9,color:C.textSec||C.text}}>
                  <span style={{width:8,height:8,borderRadius:2,background:b.color}}/>{b.name} <b style={{fontFamily:FN.m}}>{b.count}</b>
                  <span style={{color:C.textDim}}>({Math.round(b.count/vals.length*100)}%)</span>
                </span>))}
              </div>

              {/* Correlation with training */}
              {(trainAvg!=null&&restAvg!=null)&&<div style={{paddingTop:12,borderTop:`1px solid ${C.hairline}`}}>
                <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:9}}>Training vs. sleep</div>
                <div style={{display:"flex",gap:8}}>
                  <div style={{flex:1,background:C.surfaceDim,borderRadius:9,padding:"10px 8px",textAlign:"center"}}>
                    <div style={{fontSize:18,fontWeight:800,color:sleepColor(trainAvg),fontFamily:FN.m,lineHeight:1}}>{trainAvg}</div>
                    <div style={{fontSize:8,color:C.textDim,textTransform:"uppercase",marginTop:4}}>Nights you trained</div>
                  </div>
                  <div style={{flex:1,background:C.surfaceDim,borderRadius:9,padding:"10px 8px",textAlign:"center"}}>
                    <div style={{fontSize:18,fontWeight:800,color:sleepColor(restAvg),fontFamily:FN.m,lineHeight:1}}>{restAvg}</div>
                    <div style={{fontSize:8,color:C.textDim,textTransform:"uppercase",marginTop:4}}>Rest days</div>
                  </div>
                </div>
                <div style={{fontSize:10,color:C.textDim,lineHeight:1.5,marginTop:9,fontStyle:"italic",fontFamily:FN.h}}>
                  {Math.abs(trainAvg-restAvg)<3?"Training days and rest days score about the same for you."
                    :trainAvg>restAvg?`You sleep ${trainAvg-restAvg} points better on days you train.`
                    :`You sleep ${restAvg-trainAvg} points worse on days you train — late or intense sessions can suppress overnight recovery.`}
                </div>
              </div>}
            </div>);
          })()}


            {ranked.length>0&&<div style={{...card,marginBottom:18}}>
              <div style={{...lbl,marginBottom:12}}>Most Trained Muscles</div>
              {ranked.slice(0,8).map(([m,n])=>(<div key={m} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}><span style={{fontSize:10,color:C.text,fontWeight:600,width:78,flexShrink:0}}>{MUSCLE_LABELS[m]}</span><div style={{flex:1,height:8,background:C.surfaceDim,borderRadius:4,overflow:"hidden"}}><div style={{height:"100%",width:`${Math.round(n/maxM*100)}%`,background:C.green,borderRadius:4,transition:"width 0.4s ease"}}/></div><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m,width:22,textAlign:"right"}}>{n}×</span></div>))}
            </div>}
          </>);})()}

          {/* ═══ NUTRITION SUMMARY — 7-day averages vs goals ═══ */}
          {(()=>{let days=0,cal=0,p=0,c=0,f=0;for(let i=0;i<7;i++){const dd=new Date();dd.setDate(dd.getDate()-i);const day=diet[dk(dd)];if(day&&((day.calories||0)+(day.protein||0)+(day.carbs||0)+(day.fat||0))>0){days++;cal+=day.calories||0;p+=day.protein||0;c+=day.carbs||0;f+=day.fat||0;}}if(days===0)return null;const A={calories:Math.round(cal/days),protein:Math.round(p/days),carbs:Math.round(c/days),fat:Math.round(f/days)};return(<>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}><div style={{width:8,height:8,borderRadius:2,background:MACRO.calories.color}}/><span style={{fontSize:12,fontWeight:800,color:MACRO.calories.color,textTransform:"uppercase",letterSpacing:"0.1em"}}>Nutrition Summary</span><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{days}-day avg</span></div>
            <div style={{...card,marginBottom:18}}>
              {["calories","protein","carbs","fat"].map(k=>{const goal=dietGoals[k]||0;const val=A[k];const pct=goal?Math.min(100,Math.round(val/goal*100)):0;return(<div key={k} style={{marginBottom:12}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}><span style={{fontSize:11,fontWeight:700,color:MACRO[k].color,textTransform:"uppercase",letterSpacing:"0.04em"}}>{MACRO[k].label}</span><span style={{fontSize:11,fontFamily:FN.m,color:C.text}}>{val}<span style={{color:C.textDim}}> / {goal} {MACRO[k].unit}</span></span></div><div style={{height:6,background:C.surfaceDim,borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:MACRO[k].color,borderRadius:3,transition:"width 0.4s ease"}}/></div></div>);})}
            </div>
          </>);})()}

          {/* ═══ 5 · INSIGHTS ═══ */}
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12,marginTop:4}}>
            <div style={{width:9,height:9,borderRadius:3,background:C.accent}}/>
            <span style={{fontSize:20,fontWeight:700,color:C.text,letterSpacing:"-0.01em"}}>Insights</span>
          </div>

          {/* Behavior pattern */}
          {behaviorPattern&&<div style={{...card,marginBottom:14,padding:"14px 18px",display:"flex",alignItems:"center",gap:12}}>
            <div style={{width:32,height:32,borderRadius:8,background:C.surfaceHi,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg></div>
            <div><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:2}}>Pattern</div><div style={{fontSize:13,color:C.text,fontFamily:FN.h,fontStyle:"italic"}}>{behaviorPattern}</div></div>
          </div>}

          {/* ═══ DEEP PATTERNS — cross-week synthesis, shows only if enough data ═══ */}
          {patternInsights.length>0&&<div style={{...card,marginBottom:14,padding:"16px 20px",borderLeft:`3px solid ${C.accent}`,background:C.surface}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2"><path d="M12 2l3 7h7l-5.5 4.5 2 7.5L12 17l-6.5 4 2-7.5L2 9h7z"/></svg>
              <div>
                <div style={{fontSize:9,color:C.accent,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.14em"}}>Patterns</div>
                <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginTop:2}}>What the data sees across your weeks</div>
              </div>
            </div>
            {patternInsights.map((ins,i)=>{
              const tint=ins.type==="warning"?C.red:ins.type==="rising"||ins.type==="momentum"||ins.type==="streak"?C.green:ins.type==="dow"?"#93C5FD":C.accent;
              const icon=ins.type==="warning"?"⚠":ins.type==="rising"?"↗":ins.type==="streak"?"🔥":ins.type==="link"?"→":ins.type==="momentum"?"●":ins.type==="dow"?"◐":"◆";
              return(<div key={i} style={{display:"flex",gap:12,alignItems:"flex-start",padding:"10px 0",borderTop:i>0?`1px solid ${C.hairline}`:"none"}}>
                <span style={{fontSize:14,color:tint,flexShrink:0,marginTop:1}}>{icon}</span>
                <div style={{fontSize:12,color:C.text,lineHeight:1.5,fontFamily:FN.b}}>{ins.text}</div>
              </div>);
            })}
          </div>}

          {/* Weekly Recap */}
          <div style={{...card,marginBottom:14,background:`linear-gradient(135deg,${C.goldSoft},${C.surface})`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}><span style={{fontSize:13,fontWeight:700}}>Weekly Recap</span><span style={{fontSize:10,fontWeight:700,color:"#fff",background:weekLabelColor,borderRadius:6,padding:"2px 8px"}}>{weekLabel.toUpperCase()}</span></div>
              <button className="press" onClick={()=>setShowRecap(true)} style={{...btnG,fontSize:11}}>Full Report 📊</button>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:8}}>
              <div style={{textAlign:"center"}}><div style={{fontSize:18,fontWeight:800,color:C.goldBright}}>{weekRecap.avg}%</div><div style={{fontSize:9,color:C.textDim}}>Avg</div></div>
              <div style={{textAlign:"center"}}><div style={{fontSize:18,fontWeight:800,color:C.blue}}>{weekRecap.days}/7</div><div style={{fontSize:9,color:C.textDim}}>Active</div></div>
              <div style={{textAlign:"center"}}><div style={{fontSize:18,fontWeight:800,color:C.green}}>{weekRecap.perf}</div><div style={{fontSize:9,color:C.textDim}}>Perfect</div></div>
              <div style={{textAlign:"center"}}><div style={{fontSize:18,fontWeight:800,color:C.orange}}>{weekRecap.best}%</div><div style={{fontSize:9,color:C.textDim}}>Best</div></div>
            </div>
          </div>

          {/* Sleep Score — replaces the old photo strip */}
          {(()=>{
            const strip=[];for(let i=13;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=dk(d);
              strip.push({key:k,label:d.toLocaleDateString("en-US",{weekday:"short"}).slice(0,1),dayNum:d.getDate(),
                score:typeof sleepLog[k]==="number"?sleepLog[k]:null});}
            const vals=strip.filter(x=>x.score!=null).map(x=>x.score);
            const avg=vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length):null;
            const all=Object.values(sleepLog).filter(v=>typeof v==="number");
            const avgAll=all.length?Math.round(all.reduce((a,b)=>a+b,0)/all.length):null;
            const trend=(()=>{const h=vals.slice(-7),p=vals.slice(-14,-7);
              if(h.length<2||p.length<2)return null;
              const a1=h.reduce((a,b)=>a+b,0)/h.length,a2=p.reduce((a,b)=>a+b,0)/p.length;
              return Math.round(a1-a2);})();
            // Streak of nights at or above Garmin's global average (72)
            let streak=0;for(let i=strip.length-1;i>=0;i--){if(strip[i].score!=null&&strip[i].score>=72)streak++;else if(strip[i].score!=null)break;}
            return(
            <div style={{...card,marginBottom:14}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                <div style={{fontSize:13,fontWeight:700}}>Sleep Score</div>
                <div style={{fontSize:11,color:C.textDim,fontFamily:FN.m}}>
                  {avg!=null?<>14d avg <b style={{color:sleepColor(avg)}}>{avg}</b></>:"No data yet"}
                  {streak>0&&<> · 🔥 {streak}d</>}
                </div>
              </div>
              {vals.length===0
                ?<div style={{textAlign:"center",padding:20,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",fontSize:12}}>Log a Garmin sleep score in Health → Sleep to see it here.</div>
                :<>
                <div style={{display:"flex",alignItems:"flex-end",gap:3,height:66,marginBottom:10}}>
                  {strip.map(d=>{const h=d.score==null?0:Math.max(5,(d.score/100)*52);return(
                    <div key={d.key} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
                      <div style={{fontSize:7,fontFamily:FN.m,fontWeight:700,color:d.score==null?"transparent":sleepColor(d.score)}}>{d.score??"0"}</div>
                      <div title={d.score==null?"no data":String(d.score)} style={{width:"100%",height:h,background:d.score==null?C.surfaceDim:sleepColor(d.score),borderRadius:3,transition:"height 0.4s ease"}}/>
                      <div style={{fontSize:7,color:C.textDim}}>{d.label}</div>
                    </div>
                  );})}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,paddingTop:10,borderTop:`1px solid ${C.hairline}`}}>
                  {[["14-day",avg,sleepColor(avg)],["All-time",avgAll,sleepColor(avgAll)],
                    ["vs last wk",trend==null?"—":(trend>0?`+${trend}`:String(trend)),trend==null?C.textDim:trend>=0?C.greenBright:C.red]].map(([l2,v,clr])=>(
                    <div key={l2} style={{textAlign:"center"}}>
                      <div style={{fontSize:17,fontWeight:800,color:clr,fontFamily:FN.m,lineHeight:1}}>{v??"—"}</div>
                      <div style={{fontSize:8,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:4}}>{l2}</div>
                    </div>
                  ))}
                </div>
                </>}
            </div>);
          })()}

          {/* Recent Reflections */}
          {Object.keys(reflections).length>0&&<div style={{...card,marginBottom:14}}>
            <div style={lbl}>Recent Reflections</div>
            <div style={{maxHeight:240,overflowY:"auto"}} className="hide-scroll">
              {Object.entries(reflections).sort(([a],[b])=>b.localeCompare(a)).slice(0,7).map(([date,entries])=>(
                <div key={date} style={{marginBottom:14,paddingBottom:12,borderBottom:`1px solid ${C.hairline}`}}>
                  <div style={{fontSize:9,fontFamily:FN.m,color:C.textDim,marginBottom:6,textTransform:"uppercase",letterSpacing:"0.08em"}}>{fd(date)}</div>
                  {entries.map((e,i)=>(<div key={i} style={{marginBottom:6,paddingLeft:10,borderLeft:`2px solid ${C.accent}`}}>
                    <div style={{fontSize:11,fontFamily:FN.h,fontStyle:"italic",color:C.textDim,marginBottom:2}}>{e.prompt}</div>
                    <div style={{fontSize:13,color:C.text,lineHeight:1.5}}>{e.answer}</div>
                  </div>))}
                </div>
              ))}
            </div>
          </div>}

          {/* Strong / Weak */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            <div style={card}>
              <div style={{...lbl,color:C.green,fontSize:12,display:"flex",alignItems:"center",gap:6}}>Strongest <span style={{fontSize:9,background:C.greenBright,color:"#fff",borderRadius:4,padding:"1px 6px"}}>GOOD</span></div>
              {sortedH.filter(h=>h.rate>=50).slice(0,5).map((h,i)=>(<div key={i} style={{display:"flex",justifyContent:"space-between",padding:"5px 8px",marginBottom:2,borderRadius:6,background:C.greenSoft}}><span style={{fontSize:11}}>{h.name}</span><span style={{fontSize:10,fontWeight:700,color:pC(h.rate)}}>{h.rate}%</span></div>))}
              {sortedH.filter(h=>h.rate>=50).length===0&&<div style={{fontSize:11,color:C.textDim,padding:8}}>Track to see</div>}
            </div>
            <div style={card}>
              <div style={{...lbl,color:C.red,fontSize:12,display:"flex",alignItems:"center",gap:6}}>Needs Work <span style={{fontSize:9,background:C.red,color:"#fff",borderRadius:4,padding:"1px 6px"}}>WEAK</span></div>
              {sortedH.filter(h=>h.rate<50).slice(-5).reverse().map((h,i)=>(<div key={i} style={{display:"flex",justifyContent:"space-between",padding:"5px 8px",marginBottom:2,borderRadius:6,background:C.redSoft}}><span style={{fontSize:11}}>{h.name}</span><span style={{fontSize:10,fontWeight:700,color:pC(h.rate)}}>{h.rate}%</span></div>))}
            </div>
          </div>
        </div>}

        {/* ═══ GOALS — 4 sub-tabs: Monthly / Weekly / Focus / Habits ═══ */}
        {tab==="goals"&&<div className="tab-content">
          {/* Weekly planning prompt — fires on your planning day */}
          {planReady&&aspirations.some(a=>a.goalType==="measurable"&&!a.graduated)&&(
            <div style={{...card,marginBottom:14,borderLeft:`3px solid ${C.accent}`,background:`linear-gradient(135deg, ${C.accent}14, transparent)`}}>
              <div style={{fontSize:13,fontWeight:800,color:C.text,fontFamily:FN.h,fontStyle:"italic",marginBottom:4}}>Plan your week</div>
              <div style={{fontSize:11,color:C.textSec||C.textDim,lineHeight:1.5,marginBottom:11}}>What would you like to accomplish this week? Pull hours from your monthly goals into this week's workload.</div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={openWeekPlan} className="press" style={{...btnB,flex:2}}>Plan this week</button>
                <button onClick={()=>setWeekPlan(p=>({...p,[gpWeekKey]:{planned:true,skipped:true}}))} className="press" style={{...btnG,flex:1}}>Skip</button>
              </div>
            </div>
          )}
          {/* Shared scrolling calendar for the whole Goals tab — same strip as Diet / Workouts.
              Shows the real week + month boundaries so you can see exactly when things reset. */}
          {(()=>{const days=[];
            for(let i=-20;i<=6;i++){const d=new Date();d.setDate(d.getDate()+i);
              const k=dk(d);
              const hits=Object.keys(checks[k]||{}).length;
              const isToday=k===dk(now);
              const isFuture=pd(k)>pd(dk(now));
              const isWeekStart=d.getDay()===0;
              const isMonthStart=d.getDate()===1;
              const isWeekEndDay=d.getDay()===6;
              const isMonthEndDay=d.getDate()===new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
              days.push({key:k,dayNum:d.getDate(),dayName:d.toLocaleDateString("en-US",{weekday:"short"}).slice(0,2),hits,isToday,isFuture,isWeekStart,isMonthStart,isWeekEndDay,isMonthEndDay});}
            return(
            <div style={{marginBottom:14}}>
              <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:8}}>
                <span style={{fontSize:11,fontWeight:800,color:C.text,textTransform:"uppercase",letterSpacing:"0.08em"}}>{calInfo.monthLabel}</span>
                <span style={{fontSize:9,fontFamily:FN.m,color:C.textDim}}>
                  <span style={{color:calInfo.daysLeftWeek<=2?(C.amber||"#E8A33D"):C.textDim}}>Week resets in {calInfo.daysLeftWeek}d</span>
                  {" · "}
                  <span style={{color:calInfo.daysLeftMonth<=3?(C.amber||"#E8A33D"):C.textDim}}>Month in {calInfo.daysLeftMonth}d</span>
                </span>
              </div>
              <div ref={goalCalRef} className="hide-scroll" style={{display:"flex",gap:4,overflowX:"auto",padding:"4px 0"}}>
                {days.map((dy,i)=>{const sel=(goalViewDay||dk(now))===dy.key;const hasDone=aspirations.some(a=>!a.graduated&&a.completedOn===dy.key);return(
                  <div key={i} onClick={()=>!dy.isFuture&&setGoalViewDay(dy.key===dk(now)?null:dy.key)} className={dy.isFuture?"":"press"} style={{flex:"0 0 48px",textAlign:"center",padding:"6px 2px",borderRadius:8,cursor:dy.isFuture?"default":"pointer",
                    background:sel?C.accent:dy.hits>0?`${C.greenBright}1F`:"transparent",
                    border:sel?`2px solid ${C.accent}`:dy.hits>0?`1px solid ${C.greenBright}`:dy.isToday?`1px solid ${C.accent}`:`1px solid ${C.hairline}`,
                    borderLeft:sel?`2px solid ${C.accent}`:dy.isMonthStart?`2px solid ${FOCUS_PURPLE_G}`:dy.isWeekStart?`2px solid ${FOCUS_ORANGE_G}`:undefined,
                    opacity:dy.isFuture?0.5:1}}>
                    <div style={{fontSize:9,fontWeight:600,color:sel?C.btnText:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em"}}>{dy.dayName}</div>
                    <div className="hero-num" style={{fontSize:16,color:sel?C.btnText:dy.isToday?C.accent:C.text}}>{dy.dayNum}</div>
                    <div style={{fontFamily:FN.m,fontSize:8,fontWeight:700,color:sel?C.btnText:hasDone?GOLD:dy.hits>0?C.greenBright:C.textDim,marginTop:1,whiteSpace:"nowrap",overflow:"hidden"}}>
                      {hasDone?"✦":dy.isMonthEndDay?"M•END":dy.isWeekEndDay?"W•END":dy.hits>0?dy.hits:"·"}
                    </div>
                  </div>
                );})}
              </div>
              <div style={{display:"flex",gap:12,marginTop:7}}>
                <span style={{fontSize:8,color:C.textDim,display:"flex",alignItems:"center",gap:4}}><span style={{width:2,height:9,background:FOCUS_ORANGE_G,display:"inline-block"}}/>Week starts</span>
                <span style={{fontSize:8,color:C.textDim,display:"flex",alignItems:"center",gap:4}}><span style={{width:2,height:9,background:FOCUS_PURPLE_G,display:"inline-block"}}/>Month starts</span>
              </div>
            </div>);})()}
          <div style={{display:"flex",gap:10,marginBottom:18}}>{[{k:"monthly",l:"Long-Term Goals"},{k:"focus",l:"Focus"},{k:"habits",l:"Habits"}].map(t=>{const on=gTab===t.k;return(<button key={t.k} onClick={()=>setGTab(t.k)} style={{flex:1,padding:"14px 0",borderRadius:14,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:12.5,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.04em",lineHeight:1.15,transition:"all 0.2s ease"}}>{t.l}</button>);})}</div>

          {/* ─── MONTHLY GOALS ─── */}
          {gTab==="monthly"&&<div>
            <button onClick={()=>setShowGoalCreator(true)} className="press" style={{...btnB,width:"100%",padding:"14px 0",fontSize:12,marginBottom:14}}>+ New Long-Term Goal</button>
            {aspirations.filter(a=>!a.graduated).length===0&&<div style={{textAlign:"center",padding:30,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",fontSize:14}}>No goals yet. What are you working toward?</div>}
            {aspirations.filter(a=>!a.graduated).map(a=>{const selDay=goalViewDay||dk(now);
              // Completed goals stay in place, struck through, on their completion day (and when the
              // calendar navigates back to it). On any later day they drop out of the active list —
              // a clean slate — without being deleted. Same strike-sweep + dim as a Focus task.
              if(a.completedOn&&a.completedOn!==selDay&&!completingGoal[a.id])return null;
              if(a.completedOn){const flash=!!completingGoal[a.id];const steps=(a.steps||[]);return(
                <SwipeRow key={a.id} onDelete={()=>removeGoal(a.id)} bg={C.surface} padY={14}>
                  <div style={{display:"flex",alignItems:"center",gap:12,opacity:0.72,transition:"opacity 0.5s ease"}}>
                    <div style={{width:20,height:20,borderRadius:4,background:C.greenBright,display:"flex",alignItems:"center",justifyContent:"center",color:C.btnText,fontSize:11,fontWeight:800,flexShrink:0}}>✓</div>
                    <div style={{flex:1,minWidth:0}}>
                      <span className="strike-wrap"><span style={{fontSize:14,fontWeight:600,color:C.textDim}}>{a.text}</span><span className={flash?"strike-line animate":"strike-line"}/></span>
                      <div style={{fontSize:9,color:GOLD,fontFamily:FN.m,marginTop:3}}>{a.goalType==="measurable"?`${goalDone(a)}/${a.totalHours}h complete`:a.goalType==="outcome"?`${steps.length}/${steps.length} steps complete`:"complete"}</div>
                    </div>
                    <span style={{fontSize:13,color:GOLD,fontWeight:800,flexShrink:0}}>✦</span>
                  </div>
                  {a.goalType==="outcome"&&steps.length>0&&<div style={{marginTop:8,paddingLeft:32}}>{steps.map((s,si)=>(<div key={s.id||si} style={{fontSize:10.5,color:C.textDim,padding:"2px 0",display:"flex",alignItems:"center",gap:6}}><span style={{color:GOLD,fontSize:9}}>✓</span><span style={{textDecoration:"line-through"}}>{s.text}</span></div>))}</div>}
                </SwipeRow>
              );}
              const p=aspirationProgress.find(x=>x.id===a.id);const pct=p?.pct||0;const typeBadge=a.goalType==="behavioral"?"✨":a.goalType==="measurableDaily"?"📊":a.goalType==="measurable"?"📐":a.goalType==="outcome"?"🎯":"🔄";return(
              <SwipeRow key={a.id} onDelete={()=>removeGoal(a.id)} bg={C.surface} padY={14}>
                <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:a.goalType==="habit"||a.goalType==="measurable"?8:0}}>
                  <span style={{fontSize:14}}>{typeBadge}</span>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:600,color:C.text}}>{a.text}</div>
                    <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginTop:2}}>
                      {a.goalType==="measurable"&&(+a.weeklyCommit>0
                        ?`${a.weeklyCommit}${a.measureUnit==="count"?` ${a.unitLabel||"×"}`:"h"}/week${+a.totalHours>0?` · ${goalDone(a)}/${a.totalHours}h lifetime`:""}`
                        :(()=>{const pl=goalPlan[a.id];return pl?`${pl.done}/${pl.total}h · ${pl.pct}%`:`${goalDone(a)}/${a.totalHours||0}h`;})())}
                      {a.goalType==="behavioral"&&`Daily check-in · ${a.slot==="night"?"evening":"morning"}${a.habitId?` · 🔥 ${habitStreakFor(a.habitId)}`:""}`}
                      {a.goalType==="measurableDaily"&&`${fmtDailyTarget(a)}${a.habitId?` · 🔥 ${habitStreakFor(a.habitId)}`:""}`}
                      {a.goalType==="outcome"&&`${(a.steps||[]).filter(s=>s.done).length}/${(a.steps||[]).length} steps`}
                      {a.goalType==="habit"&&`${p?.daysHit||0}/${a.targetDays} days · ${p?.onPace?"on pace":"behind"}`}
                    </div>
                    {goalSuggestions[a.id]&&(()=>{const s=goalSuggestions[a.id];const clr=s.tone==="behind"?"#E85B5B":s.tone==="warn"?"#E8A33D":s.tone==="ok"?"#22C55E":C.textDim;return(
                      <div style={{display:"inline-flex",alignItems:"center",gap:5,marginTop:5,padding:"3px 8px",borderRadius:6,background:`${clr}1A`,border:`1px solid ${clr}44`}}>
                        <span style={{width:5,height:5,borderRadius:"50%",background:clr,flexShrink:0}}/>
                        <span style={{fontSize:9.5,fontWeight:700,color:clr,fontFamily:FN.m}}>{s.txt}</span>
                      </div>);
                    })()}
                  </div>
                  {a.goalType==="habit"&&a.monthsAtTarget>=3&&<button onClick={()=>graduateGoal(a.id)} className="press" style={{background:C.accent,border:"none",borderRadius:6,padding:"5px 10px",color:C.btnText,fontSize:9,fontWeight:700,fontFamily:FN.b,textTransform:"uppercase",cursor:"pointer"}}>Graduate</button>}
                  <button onClick={()=>openGoalEdit(a,"monthly")} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:11,fontFamily:FN.b,padding:"2px 4px",flexShrink:0}}>edit</button>
                </div>
                {(a.goalType==="habit"||a.goalType==="measurable")&&<div style={{height:4,background:C.surfaceDim,borderRadius:2,overflow:"hidden"}}><div style={{height:"100%",width:`${Math.min(pct,100)}%`,background:pct>=80?C.greenBright:pct>=50?C.accent:C.red,borderRadius:2,transition:"width 0.5s ease"}}/></div>}
                {a.goalType==="measurable"&&(()=>{const pl=goalPlan[a.id];if(!pl)return null;return(
                  <div style={{marginTop:10,paddingTop:10,borderTop:`1px solid ${C.hairline}`}}>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:6,marginBottom:10}}>
                      {[["This week",pl.thisWeekTarget+"h",C.accent],["Per day",pl.perDay+"h",C.text],["Left",pl.remaining+"h",C.text],["Days",String(pl.daysLeft),C.textDim]].map(([l2,v,clr])=>(
                        <div key={l2} style={{background:C.surfaceDim,borderRadius:8,padding:"7px 3px",textAlign:"center"}}>
                          <div style={{fontSize:14,fontWeight:800,color:clr,fontFamily:FN.m,lineHeight:1}}>{v}</div>
                          <div style={{fontSize:7,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:3}}>{l2}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:6}}>
                      <span style={{fontSize:9,color:pl.onPace?C.greenBright:(C.amber||"#E8A33D"),fontWeight:700,textTransform:"uppercase",letterSpacing:"0.04em",flex:1}}>{pl.onPace?"On pace":`Behind by ${pl.behindBy}h`}</span>
                      {+a.weeklyCommit>0
                        ?<span style={{fontSize:9,color:C.accent,fontWeight:800,fontFamily:FN.m,textTransform:"uppercase",letterSpacing:"0.04em"}}>Log in Today › Weekly</span>
                        :<>{[0.5,1,2].map(h=>(<button key={h} onClick={()=>logGoalHours(a.id,h)} className="press" style={{background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:7,padding:"5px 9px",fontSize:10,fontWeight:700,color:C.text,fontFamily:FN.m,cursor:"pointer"}}>+{h}h</button>))}
                      <button onClick={()=>logGoalHours(a.id,-0.5)} className="press" style={{background:"transparent",border:`1px solid ${C.hairline}`,borderRadius:7,padding:"5px 8px",fontSize:10,fontWeight:700,color:C.textDim,fontFamily:FN.m,cursor:"pointer"}}>−</button></>}
                    </div>
                  </div>
                );})()}
                {a.goalType==="outcome"&&(()=>{const total=(a.steps||[]).length;const done=(a.steps||[]).filter(s=>s.done).length;const sp=total>0?Math.round(done/total*100):0;const activeId=(a.steps||[]).find(s=>!s.done)?.id;return(<><div style={{height:4,background:C.surfaceDim,borderRadius:2,overflow:"hidden",marginBottom:6}}><div style={{height:"100%",width:`${sp}%`,background:sp>=100?C.greenBright:C.accent,borderRadius:2,transition:"width 0.5s ease"}}/></div><div>{(a.steps||[]).map((s,si)=>{const isActive=s.id===activeId;return(<div key={s.id||si} onClick={()=>{const turningOn=!s.done;setAspirations(p=>p.map(g=>g.id===a.id?{...g,steps:g.steps.map((st,i)=>i===si?{...st,done:!st.done}:st)}:g));logFocusCompletion(turningOn?1:-1);}} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",cursor:"pointer",borderTop:si>0?`1px solid ${C.hairline}`:"none"}}>
                  <div style={{width:16,height:16,borderRadius:3,border:`1.5px solid ${s.done?C.greenBright:isActive?C.accent:C.textDim}`,background:s.done?C.greenBright:"transparent",display:"flex",alignItems:"center",justifyContent:"center",color:C.btnText,fontSize:9,fontWeight:800,flexShrink:0}}>{s.done&&"✓"}</div>
                  <span style={{fontSize:12,color:s.done?C.textDim:C.text,textDecoration:s.done?"line-through":"none",fontWeight:isActive?700:400}}>{s.text}</span>
                  {isActive&&<span style={{fontSize:8,fontFamily:FN.m,color:C.accent,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",marginLeft:"auto"}}>Active</span>}
                </div>);})}</div></>);})()}
              </SwipeRow>
            );})}
            {(()=>{const selDay=goalViewDay||dk(now);const isToday=selDay===dk(now);const anyActive=aspirations.some(a=>!a.graduated&&!a.completedOn);const doneHere=aspirations.some(a=>!a.graduated&&a.completedOn===selDay);if(isToday||anyActive||doneHere)return null;return(<div style={{textAlign:"center",padding:24,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",fontSize:13}}>Nothing completed on {fd(selDay)}.</div>);})()}
          </div>}

          {/* ─── WEEKLY (auto-derived) ─── */}
          {gTab==="weekly"&&<div>
            <div style={{display:"flex",justifyContent:"flex-end",marginBottom:14}}>{!showAddWeekly&&<button onClick={()=>setShowAddWeekly(true)} className="press" style={btnB}>+ New Weekly Goal</button>}</div>
            {showAddWeekly&&<div style={{...card,marginBottom:16}}>
              <input value={nWkText} onChange={e=>setNWkText(e.target.value)} placeholder="e.g. Create Presentation" style={{...inp,marginBottom:10,fontSize:14,fontFamily:FN.h,fontStyle:"italic"}} autoFocus/>
              <div style={{fontSize:11,fontWeight:600,color:C.textDim,marginBottom:8}}>Optional — ordered steps (active step auto-advances when checked off):</div>
              {nWkSteps.map((s,i)=>(<input key={i} value={s} onChange={e=>{const n=[...nWkSteps];n[i]=e.target.value;setNWkSteps(n);}} placeholder={`Step ${i+1}...`} style={{...inp,marginBottom:8}}/>))}
              {nWkSteps.length<5&&<button onClick={()=>setNWkSteps(p=>[...p,""])} style={{...btnG,width:"100%",fontSize:10,marginBottom:10}}>+ Add step</button>}
              <div style={{fontSize:11,fontWeight:600,color:C.textDim,marginBottom:8}}>— or, if no steps, a weekly target count:</div>
              <input type="number" min="1" value={nWkTarget} onChange={e=>setNWkTarget(e.target.value)} placeholder="e.g. 4 (times this week)" style={{...numI,width:"100%",marginBottom:12}}/>
              <div style={{display:"flex",gap:8}}><button onClick={addWeeklyGoal} disabled={!nWkText.trim()} style={{...btnB,flex:1,opacity:nWkText.trim()?1:0.4}}>Create</button><button onClick={()=>{setShowAddWeekly(false);setNWkText("");setNWkTarget("");setNWkSteps(["","",""]);}} style={btnG}>Cancel</button></div>
            </div>}

            {wGoals.length===0&&!showAddWeekly&&<div style={{textAlign:"center",padding:30,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",fontSize:13}}>No weekly goals yet — create one above.</div>}
            {wGoals.filter(g=>!isWeeklyDone(g)||completingGoal[g.id]).map(g=>{
              const active=weeklyActiveStep(g);
              const hasSteps=g.steps&&g.steps.length>0;
              const pct=hasSteps?Math.round((g.steps.filter(s=>s.done).length/g.steps.length)*100):Math.min(100,((g.current||0)/(g.target||1))*100);
              return(
              <SwipeRow key={g.id} onDelete={()=>setWGoals(p=>p.filter(x=>x.id!==g.id))} bg={C.surface} padY={12}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                  <span style={{fontSize:13,fontWeight:600,color:C.text}}>{g.text}</span>
                  <div style={{display:"flex",gap:6,alignItems:"center"}}>
                    <button onClick={()=>openGoalEdit(g,"weekly")} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:11,fontFamily:FN.b,padding:"2px 4px"}}>edit</button>
                    <button onClick={()=>setWGoals(p=>p.filter(x=>x.id!==g.id))} title="Delete" style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:12,padding:"2px 5px"}}>🗑</button>
                    {hasSteps?<span style={{fontFamily:FN.m,fontSize:11,fontWeight:700,color:C.accent}}>{pct}%</span>:<>
                      <button onClick={()=>setWGoals(p=>p.map(x=>x.id===g.id?{...x,current:Math.max(0,(x.current||0)-1)}:x))} style={{...btnG,padding:"3px 10px",fontSize:12}}>−</button>
                      <span style={{fontFamily:FN.m,fontSize:12,fontWeight:700,minWidth:40,textAlign:"center"}}>{g.current||0}/{g.target}</span>
                      <button onClick={()=>setWGoals(p=>p.map(x=>x.id===g.id?{...x,current:(x.current||0)+1}:x))} style={{...btnG,padding:"3px 10px",fontSize:12}}>+</button>
                    </>}
                  </div>
                </div>
                {hasSteps&&<div style={{fontSize:11,color:C.textDim,padding:"4px 0",fontFamily:FN.b}}>{active?<>Active step: <span style={{color:"#FB923C",fontWeight:600}}>{active.text}</span></>:<span style={{color:C.green,fontWeight:600}}>All steps complete ✓</span>}</div>}
                <div style={{height:4,background:C.surfaceDim,borderRadius:2,overflow:"hidden",marginTop:4}}><div style={{height:"100%",width:`${pct}%`,background:pct>=100?C.greenBright:C.accent,borderRadius:2,transition:"width 0.5s ease"}}/></div>
              </SwipeRow>
            );})}
            {(()=>{const done=wGoals.filter(g=>isWeeklyDone(g)&&!completingGoal[g.id]);if(done.length===0)return null;return(<>
              <div style={{display:"flex",alignItems:"center",gap:10,margin:"18px 0 9px"}}><span style={{fontSize:10,fontWeight:800,color:C.greenBright,textTransform:"uppercase",letterSpacing:"0.12em"}}>Completed</span><div style={{flex:1,height:1,background:C.hairline}}/><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{done.length}</span></div>
              {done.map(g=>(
                <div key={g.id} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 14px",marginBottom:6,borderRadius:10,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderLeft:`3px solid ${C.greenBright}`,opacity:0.75}}>
                  <span style={{color:C.greenBright,fontSize:13,fontWeight:800}}>✓</span>
                  <span style={{flex:1,fontSize:12.5,color:C.textDim,textDecoration:"line-through"}}>{g.text}</span>
                  <button onClick={()=>setWGoals(p=>p.map(x=>x.id===g.id?((x.steps||[]).length?{...x,steps:x.steps.map(st=>({...st,done:false}))}:{...x,current:0}):x))} title="Reopen" style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:11,padding:"2px 5px"}}>↺</button>
                  <button onClick={()=>setWGoals(p=>p.filter(x=>x.id!==g.id))} title="Delete" style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:12,padding:"2px 5px"}}>🗑</button>
                </div>
              ))}
            </>);})()}

            {/* Auto-derived weekly pacing forecast from monthly goals (read-only — these steps are completed via the Monthly goal itself) */}
            {weeklyTargets.length>0&&<div style={{marginTop:20}}><div style={{...lbl,marginBottom:8}}>Weekly Pace — from Monthly Goals</div>
            {weeklyTargets.map(w=>(<div key={w.goalId} style={{...card,padding:16,marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
                <span style={{fontSize:13,fontWeight:600,color:C.text}}>{w.text}</span>
                <span style={{fontSize:10,fontFamily:FN.m,color:C.accent,fontWeight:700}}>{w.type==="hours"?`${w.target} hrs/wk`:w.type==="frequency"?`${w.target} days/wk`:`${w.target} steps`}</span>
              </div>
              {w.type==="steps"&&w.steps&&w.steps.map((s,i)=>(<div key={s.id||i} style={{fontSize:11,color:C.textDim,padding:"4px 0",borderTop:i>0?`1px solid ${C.hairline}`:"none"}}>→ {s.text}</div>))}
              <div style={{fontSize:9,color:C.textDim,fontFamily:FN.m,marginTop:6}}>Auto-derived from monthly goal</div>
            </div>))}
            </div>}
          </div>}

          {/* ─── FOCUS — only the active step for every Weekly and Monthly goal, with parent context ─── */}
          {gTab==="focus"&&<div>
            <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginBottom:14}}>These surface automatically on your Today tab too. Check them off here or there — auto-advances to the next step.</div>
            {weeklyFocusItems.length===0&&monthlyGoalFocus.length===0&&<div style={{textAlign:"center",padding:30,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",fontSize:13}}>No active goal steps right now.</div>}
            {weeklyFocusItems.filter(i=>i.kind==="step").map(item=>(
              <div key={item.id} onClick={()=>completeWeeklyFocus(item)} style={{...card,padding:"12px 16px",marginBottom:8,display:"flex",alignItems:"center",gap:10,cursor:"pointer",borderLeft:"3px solid #FB923C"}}>
                <div style={{width:4,height:4,borderRadius:"50%",background:"#FB923C",flexShrink:0}}/>
                <span style={{fontSize:13,fontWeight:500,flex:1,color:C.text}}><span style={{color:C.textDim,fontWeight:600}}>({item.parentText})</span> {item.text}</span>
                <span style={{fontSize:9,fontFamily:FN.m,color:C.textDim}}>weekly</span>
              </div>
            ))}
            {monthlyGoalFocus.map(f=>(
              <div key={f.id} onClick={()=>completeMonthlyFocus(f)} style={{...card,padding:"12px 16px",marginBottom:8,display:"flex",alignItems:"center",gap:10,cursor:"pointer",borderLeft:"3px solid #A78BFA",background:f.hitToday?C.greenSoft:C.surface,opacity:f.hitToday?0.6:1}}>
                <div style={{width:4,height:4,borderRadius:"50%",background:"#A78BFA",flexShrink:0}}/>
                <span style={{fontSize:13,fontWeight:500,flex:1,color:f.hitToday?C.textDim:C.text,textDecoration:f.hitToday?"line-through":"none"}}><span style={{color:C.textDim,fontWeight:600}}>({f.parentText})</span> {f.text}</span>
                {f.hitToday?<span style={{fontSize:9,fontFamily:FN.m,color:C.green,fontWeight:700}}>Done today</span>:<span style={{fontSize:9,fontFamily:FN.m,color:C.textDim}}>monthly</span>}
              </div>
            ))}
            {/* Manual focus tasks for today — add directly here */}
            <div style={{marginTop:16}}>
              <div style={{...lbl,marginBottom:8}}>Manual Focus — {fd(vDate)}</div>
              <div style={{display:"flex",gap:8,marginBottom:10}}>
                <input value={focusQuick} onChange={e=>setFocusQuick(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){const t=focusQuick.trim();if(t){addFocus({id:uid(),text:t,diff:"easy"});setFocusQuick("");}}}} placeholder="Add a focus task…" style={{...inp,flex:1}}/>
                <button onClick={()=>{const t=focusQuick.trim();if(t){addFocus({id:uid(),text:t,diff:"easy"});setFocusQuick("");}}} disabled={!focusQuick.trim()} style={{...btnB,opacity:focusQuick.trim()?1:0.4,cursor:focusQuick.trim()?"pointer":"default"}}>Add</button>
              </div>
              {focusTasks.length>1&&<div style={{display:"flex",justifyContent:"flex-end",marginBottom:8}}><button onClick={()=>setFocusReorder(m=>!m)} style={{background:focusReorder?C.accent:"transparent",border:`1px solid ${focusReorder?C.accent:C.hairline}`,color:focusReorder?C.btnText:C.textDim,borderRadius:8,padding:"5px 12px",fontSize:10,fontWeight:700,fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.06em",cursor:"pointer"}}>{focusReorder?"Done":"⇅ Reorder"}</button></div>}
              {focusReorder
                ?<DragReorderList items={focusTasks.filter(t=>!dc[t.id])} onReorder={reorderFocus} />
                :focusTasks.filter(t=>!dc[t.id]).map(t=>(<SwipeRow key={t.id} onDelete={()=>removeFocus(t.id)} bg={C.surface} padY={11}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:13,fontWeight:500,flex:1,color:C.text}}>{t.text}</span>
                  {t.diff&&DIFF[t.diff]&&<span style={{fontSize:9,fontWeight:700,color:DIFF[t.diff].color,background:DIFF[t.diff].bg,borderRadius:4,padding:"2px 6px",fontFamily:FN.m}}>{DIFF[t.diff].label}</span>}
                  <button onClick={()=>openEdit(t,"focus")} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:11,fontFamily:FN.b}}>edit</button>
                </div>
              </SwipeRow>))}
              {renderFocusDone()}
            </div>
          </div>}

          {/* ─── HABITS (graduated + override) ─── */}
          {gTab==="habits"&&<div>
            {habits.length===0&&<div style={{textAlign:"center",padding:30,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",fontSize:14}}>No habits yet. Goals graduate here after 3 months of consistency.</div>}
            {habits.map(h=>{const p=aspirationProgress.find(x=>x.id===h.id);return(
              <SwipeRow key={h.id} onDelete={()=>removeGoal(h.id)} bg={C.surface} padY={14}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <div style={{width:8,height:8,borderRadius:"50%",background:p?.hitToday?C.greenBright:C.textDim}}/>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:600,color:C.text}}>{h.dailyAction||h.text}</div>
                    <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginTop:2}}>
                      {p?`${p.daysHit}/${p.target} this month · ${p.pct}%`:"Established habit"}
                      {h.goalType==="established"&&" · override"}
                    </div>
                  </div>
                  {p&&p.pct<50&&p.dayOfMonth>=14&&<button onClick={()=>demoteGoal(h.id)} style={{...btnG,fontSize:9,color:C.red,borderColor:C.red+"40",padding:"4px 8px"}}>Demote</button>}
                </div>
              </SwipeRow>
            );})}
            {/* Demotion warnings */}
            {demotionCandidates.length>0&&<div style={{...card,padding:14,marginTop:12,background:C.redSoft||"rgba(239,68,68,0.08)",border:`1px solid ${C.red}30`}}>
              <div style={{fontSize:10,fontWeight:700,color:C.red,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>Slipping</div>
              <div style={{fontSize:12,color:C.textDim}}>Some habits have dropped below 50% this month. Consider demoting them back to goals to rebuild momentum.</div>
            </div>}
            <button onClick={()=>{setGcOverride(true);setShowGoalCreator(true);}} style={{width:"100%",background:"transparent",border:`1px dashed ${C.hairline}`,borderRadius:10,padding:12,color:C.textDim,fontSize:11,fontWeight:600,cursor:"pointer",marginTop:12,textTransform:"uppercase",letterSpacing:"0.06em"}}>+ Add established habit (skip funnel)</button>

            {/* Daily Rituals — morning/evening/general recurring tasks */}
            <div style={{marginTop:28}}>
              <div style={{fontSize:11,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:14}}>Daily Rituals</div>
              {["morning","night"].map(grp=>{const items=todos.filter(t=>t.grp===grp&&!t.removedOn&&!t.goalId);return(
                <div key={grp} style={{marginBottom:16}}>
                  <div style={{fontSize:10,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:6,paddingLeft:2}}>{grp==="night"?"Evening":grp.charAt(0).toUpperCase()+grp.slice(1)}</div>
                  {items.map(t=>{const exp=t.experimental;const st=exp?habitStreakFor(t.id):0;return(<SwipeRow key={t.id} onDelete={()=>removeHabit(t.id)} bg={exp?`${C.accent}0D`:C.surface} border={exp?`1px solid ${C.accent}55`:undefined} padY={11}>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontSize:13,fontWeight:500,flex:1,color:C.text}}>{t.text}</span>
                      {exp&&<span style={{fontSize:8.5,fontWeight:800,color:C.accent,background:`${C.accent}1F`,border:`1px solid ${C.accent}55`,borderRadius:5,padding:"2px 7px",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.06em",whiteSpace:"nowrap"}}>🧪 Testing</span>}
                      {exp&&<span style={{fontSize:10,fontWeight:800,color:st>=1?"#E8A33D":C.textDim,fontFamily:FN.m,whiteSpace:"nowrap"}}>{st}/30🔥</span>}
                      {t.proof&&<span style={{fontSize:12,opacity:0.6}}>📷</span>}
                      {!exp&&t.diff&&DIFF[t.diff]&&<span style={{fontSize:9,fontWeight:700,color:DIFF[t.diff].color,background:DIFF[t.diff].bg,borderRadius:4,padding:"2px 6px",fontFamily:FN.m}}>{DIFF[t.diff].label}</span>}
                      <button onClick={()=>openEdit(t,"todos")} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:11,fontFamily:FN.b}}>edit</button>
                    </div>
                  </SwipeRow>);})}
                  {addForm===grp?
                    <div style={{background:C.surfaceDim,borderRadius:12,padding:14,marginTop:6,border:`1px solid ${C.hairline}`}}>
                      <input value={fText} onChange={e=>setFText(e.target.value)} placeholder="New task..." style={{...inp,marginBottom:10}} autoFocus/>
                      <div style={{display:"flex",gap:4,marginBottom:8}}>{["easy","medium","hard"].map(d=>(<button key={d} onClick={()=>setFDiff(d)} style={{...pill(fDiff===d,DIFF[d].color),flex:1,fontSize:11}}>{DIFF[d].label}</button>))}</div>
                      <div style={{display:"flex",gap:4,marginBottom:8}}>{["morning","night"].map(g=>(<button key={g} onClick={()=>setFGrp(g)} style={{...pill(fGrp===g),flex:1,fontSize:11,textTransform:"capitalize"}}>{g==="night"?"Evening":g}</button>))}</div>
                      <div style={{display:"flex",gap:4,marginBottom:10}}><button onClick={()=>setFProof(false)} style={{...pill(!fProof),flex:1,fontSize:11}}>📷 No</button><button onClick={()=>setFProof(true)} style={{...pill(fProof,C.blue),flex:1,fontSize:11}}>📸 Yes</button></div>
                      <div style={{display:"flex",gap:8}}><button onClick={submitAddForm} style={{...btnB,flex:1}}>Add</button><button onClick={()=>setAddForm(null)} style={btnG}>Cancel</button></div>
                    </div>
                    :<button onClick={()=>startAddForm(grp)} style={{width:"100%",background:"transparent",border:`1px dashed ${C.hairline}`,borderRadius:10,padding:9,color:C.textDim,fontSize:10,fontWeight:600,cursor:"pointer",marginTop:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>+ Add {grp==="night"?"evening":grp}</button>
                  }
                </div>
              );})}
            </div>

            {/* ─── HABIT STACKING ─── */}
            <div style={{marginTop:28}}>
              <div style={{fontSize:11,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>Habit Stacking</div>
              <div style={{fontSize:11,color:C.textDim,fontFamily:FN.m,marginBottom:12,lineHeight:1.5}}>Anchor a new habit to one you already do. Evidence-backed approach (BJ Fogg, James Clear) — existing cues carry new behaviors.</div>
              {/* Existing stacks */}
              {chains.map(c=>(<div key={c.id} style={{...card,padding:"14px 16px",marginBottom:8}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                  <div style={{fontSize:12,fontWeight:600,color:C.text}}>{c.name}</div>
                  <button onClick={()=>removeChain(c.id)} style={{background:"transparent",border:"none",color:C.red,cursor:"pointer",fontSize:13,opacity:0.5}}>×</button>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:0,flexWrap:"wrap"}}>{c.taskIds.map((tid,i)=>{const task=todos.find(t=>t.id===tid);if(!task)return null;return(<div key={tid} style={{display:"flex",alignItems:"center",gap:4}}>{i>0&&<span style={{color:C.accent,fontSize:12,margin:"0 4px"}}>→</span>}<span style={{fontSize:10,fontFamily:FN.m,color:C.text,background:C.surfaceHi,padding:"4px 8px",borderRadius:5,border:`1px solid ${C.hairline}`}}>{task.text}</span></div>);})}</div>
              </div>))}
              <button onClick={()=>{setBuildingChain(true);setStackStep(0);setChainPicks([]);setChainName("");}} style={{width:"100%",background:"transparent",border:`1px dashed ${C.hairline}`,borderRadius:10,padding:14,color:C.textDim,fontSize:11,fontWeight:600,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.06em",marginTop:chains.length>0?4:0}}>+ Build a habit stack</button>
            </div>
          </div>}
        </div>}

        {/* ═══ HABIT STACK BUILDER MODAL — two-step anchor-and-new-habit flow ═══ */}
        <Overlay open={buildingChain} onClose={()=>{setBuildingChain(false);setStackStep(0);setChainName("");setChainPicks([]);}} title={stackStep===0?"The Anchor":stackStep===1?"The New Habit":"Name Your Stack"}>
          {/* Step 0: pick the anchor (something they already do every day) */}
          {stackStep===0&&<div>
            <div className="display" style={{fontSize:17,fontStyle:"italic",color:C.text,lineHeight:1.4,marginBottom:14}}>What do you already do every day?</div>
            <div style={{fontSize:11,color:C.textDim,fontFamily:FN.m,marginBottom:14,lineHeight:1.5}}>Pick one of your most reliable habits — the cue that will trigger the new one.</div>
            <div style={{maxHeight:240,overflowY:"auto",marginBottom:12}} className="hide-scroll">
              {todos.map(t=>{
                const sel=chainPicks[0]===t.id;
                return(<div key={t.id} onClick={()=>setChainPicks([t.id])} style={{padding:"11px 14px",marginBottom:4,borderRadius:8,border:`1px solid ${sel?C.accent:C.hairline}`,background:sel?C.accentSoft:"transparent",cursor:"pointer",fontSize:13,color:sel?C.text:C.textSec,fontWeight:sel?600:500,display:"flex",alignItems:"center",gap:10,transition:"all 0.15s ease"}}>
                  <div style={{width:16,height:16,borderRadius:"50%",border:`1.5px solid ${sel?C.accent:C.textDim}`,background:sel?C.accent:"transparent",flexShrink:0}}/>
                  <span style={{flex:1}}>{t.text}</span>
                  <span style={{fontSize:8,color:C.textDim,fontFamily:FN.m,textTransform:"uppercase",letterSpacing:"0.06em"}}>{t.grp==="night"?"evening":t.grp}</span>
                </div>);
              })}
            </div>
            <button disabled={chainPicks.length===0} onClick={()=>setStackStep(1)} style={{...btnB,width:"100%",opacity:chainPicks.length>0?1:0.4}}>Next →</button>
          </div>}

          {/* Step 1: pick the new habit */}
          {stackStep===1&&<div>
            <div className="display" style={{fontSize:17,fontStyle:"italic",color:C.text,lineHeight:1.4,marginBottom:8}}>What new habit do you want to attach to it?</div>
            {(()=>{const anchor=todos.find(t=>t.id===chainPicks[0]);return anchor&&<div style={{fontSize:11,fontFamily:FN.m,color:C.textDim,marginBottom:14,padding:"8px 12px",background:C.surfaceDim,borderRadius:8,borderLeft:`2px solid ${C.accent}`}}>After "{anchor.text}", I will...</div>;})()}
            <div style={{fontSize:11,color:C.textDim,fontFamily:FN.m,marginBottom:10}}>Pick an existing habit to attach, or add the anchor only and come back later:</div>
            <div style={{maxHeight:200,overflowY:"auto",marginBottom:12}} className="hide-scroll">
              {todos.filter(t=>t.id!==chainPicks[0]&&!chainPicks.includes(t.id)).map(t=>{
                return(<div key={t.id} onClick={()=>setChainPicks(p=>[...p,t.id])} style={{padding:"10px 14px",marginBottom:3,borderRadius:8,border:`1px solid ${C.hairline}`,cursor:"pointer",fontSize:12,color:C.textSec,transition:"all 0.15s ease"}}>+ {t.text}</div>);
              })}
            </div>
            {chainPicks.length>1&&<div style={{padding:"10px 12px",marginBottom:12,background:C.surfaceDim,borderRadius:8}}>
              <div style={{fontSize:9,fontWeight:700,color:C.accent,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:6}}>Your Stack</div>
              <div style={{display:"flex",alignItems:"center",flexWrap:"wrap"}}>{chainPicks.map((tid,i)=>{const t=todos.find(x=>x.id===tid);if(!t)return null;return(<div key={tid+i} style={{display:"flex",alignItems:"center",gap:4}}>{i>0&&<span style={{color:C.accent,fontSize:11,margin:"0 4px"}}>→</span>}<span onClick={()=>setChainPicks(p=>p.filter((_,j)=>j!==i))} style={{fontSize:10,fontFamily:FN.m,background:C.surfaceHi,padding:"4px 8px",borderRadius:5,cursor:"pointer",border:`1px solid ${C.hairline}`}}>{t.text} ×</span></div>);})}</div>
            </div>}
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>setStackStep(0)} style={{...btnG,flex:1}}>Back</button>
              <button disabled={chainPicks.length<2} onClick={()=>setStackStep(2)} style={{...btnB,flex:2,opacity:chainPicks.length>=2?1:0.4}}>Next →</button>
            </div>
          </div>}

          {/* Step 2: name and save */}
          {stackStep===2&&<div>
            <div className="display" style={{fontSize:17,fontStyle:"italic",color:C.text,lineHeight:1.4,marginBottom:14}}>Name your stack.</div>
            <input value={chainName} onChange={e=>setChainName(e.target.value)} placeholder="e.g. Morning routine, Evening wind-down" style={{...inp,marginBottom:12}} autoFocus/>
            <div style={{padding:"10px 12px",marginBottom:14,background:C.surfaceDim,borderRadius:8,borderLeft:`2px solid ${C.accent}`}}>
              <div style={{display:"flex",alignItems:"center",flexWrap:"wrap"}}>{chainPicks.map((tid,i)=>{const t=todos.find(x=>x.id===tid);if(!t)return null;return(<div key={tid+i} style={{display:"flex",alignItems:"center",gap:4}}>{i>0&&<span style={{color:C.accent,fontSize:11,margin:"0 4px"}}>→</span>}<span style={{fontSize:10,fontFamily:FN.m,color:C.text,background:C.surfaceHi,padding:"4px 8px",borderRadius:5,border:`1px solid ${C.hairline}`}}>{t.text}</span></div>);})}</div>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>setStackStep(1)} style={{...btnG,flex:1}}>Back</button>
              <button disabled={!chainName.trim()} onClick={()=>{saveChain();setStackStep(0);}} style={{...btnB,flex:2,opacity:chainName.trim()?1:0.4}}>Save Stack</button>
            </div>
          </div>}
        </Overlay>

        {/* ═══ LEGACY IMPLEMENTATION INTENTION PROMPT — surfaces once per pre-existing habit goal ═══ */}
        <Overlay open={!!intentionPromptFor} onClose={skipIntentionPrompt} title="Quick question">
          {intentionPromptFor&&<div>
            <div className="display" style={{fontSize:17,fontStyle:"italic",color:C.text,lineHeight:1.4,marginBottom:6}}>"{intentionPromptFor.dailyAction||intentionPromptFor.text}"</div>
            <div style={{fontSize:13,color:C.textSec,fontFamily:FN.b,lineHeight:1.5,marginBottom:16}}>When do you actually do this? It makes a measurable difference.</div>
            <input value={intentionPromptText} onChange={e=>setIntentionPromptText(e.target.value)} placeholder="e.g. after morning coffee, when I get home from class, before I open my laptop" style={{...inp,marginBottom:8}} autoFocus/>
            <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,fontStyle:"italic",marginBottom:16,lineHeight:1.5}}>A situational cue, not a time. Anchor it to something you already do.</div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={skipIntentionPrompt} style={{...btnG,flex:1}}>Skip</button>
              <button onClick={saveIntentionPrompt} disabled={!intentionPromptText.trim()} style={{...btnB,flex:2,opacity:intentionPromptText.trim()?1:0.4,cursor:intentionPromptText.trim()?"pointer":"not-allowed"}}>Save</button>
            </div>
          </div>}
        </Overlay>

        {/* ═══ GOAL CREATION MODAL — multi-step flow ═══ */}
        <Overlay open={showGoalCreator} onClose={resetGc} title={gcOverride?"Add Established Habit":"New Goal"}>
          {/* ── Established-habit shortcut (unchanged) ── */}
          {gcOverride&&<div>
            <div style={{fontSize:12,color:C.textDim,marginBottom:12}}>What are you working toward?</div>
            <input value={gcName} onChange={e=>setGcName(e.target.value)} placeholder="e.g. Brush teeth, Morning stretch" style={{...inp,marginBottom:14,fontSize:15,fontFamily:FN.h,fontStyle:"italic"}} autoFocus/>
            <div style={{fontSize:12,color:C.textDim,marginBottom:8}}>How often should you do this?</div>
            <input type="number" value={gcTarget} onChange={e=>setGcTarget(e.target.value)} placeholder="Days per month (e.g. 28)" style={{...inp,marginBottom:10}}/>
            <input value={gcAction} onChange={e=>setGcAction(e.target.value)} placeholder="Daily action (e.g. Morning stretch 10 min)" style={{...inp,marginBottom:14}}/>
            <button onClick={submitGoal} disabled={!gcName.trim()} style={{...btnB,width:"100%",opacity:gcName.trim()?1:0.4}}>Add as Habit</button>
          </div>}
          {/* ── Flexible single-page goal creation: name, pick a type (switchable anytime), fill details inline ── */}
          {!gcOverride&&<div>
            <div style={{fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:8}}>What are you working toward?</div>
            <input value={gcName} onChange={e=>setGcName(e.target.value)} placeholder="e.g. Study for IO exam, Learn Spanish" style={{...inp,marginBottom:18,fontSize:15,fontFamily:FN.h,fontStyle:"italic"}} autoFocus/>
            <div style={{fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:8}}>Goal type <span style={{textTransform:"none",fontWeight:500,color:C.textDim,opacity:0.7}}>· each one becomes a habit in Today</span></div>
            {[
              {k:"behavioral",icon:"✨",title:"Behavioral",desc:"A way of being you practise daily. Completed with a short reflection — not a number. Highlighted in Today.",ex:"Be more present · Act with honesty"},
              {k:"measurable",icon:"📊",title:"Measurable",desc:"Track time or a count — daily or across the week. Auto-becomes a trackable habit in Today.",ex:"Study 1h/day · Read 10 pages · Work out 4×/week"},
            ].map(t=>{const on=gcType===t.k;return(<button key={t.k} onClick={()=>setGcType(t.k)} className="press" style={{display:"flex",gap:11,width:"100%",textAlign:"left",padding:"14px 16px",marginBottom:8,borderRadius:12,background:on?(C.accentSoft||C.accent+"18"):C.surfaceDim,border:`1px solid ${on?C.accent:C.hairline}`,cursor:"pointer",transition:"all 0.18s ease"}}>
              <span style={{width:24,height:24,borderRadius:7,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",background:on?C.accent:"transparent",fontSize:on?13:17,fontWeight:800,color:on?C.btnText:C.text}}>{on?"✓":t.icon}</span>
              <span style={{flex:1,minWidth:0}}>
                <span style={{display:"block",fontSize:14,fontWeight:700,color:C.text,marginBottom:3}}>{t.title}</span>
                <span style={{display:"block",fontSize:11,color:C.textDim,lineHeight:1.4,marginBottom:3}}>{t.desc}</span>
                <span style={{display:"block",fontSize:10,color:C.accent,fontFamily:FN.m,fontStyle:"italic"}}>e.g. "{t.ex}"</span>
              </span>
            </button>);})}
            {/* Inline, type-specific details — appear under the picker and change as you switch types */}
            {gcType&&<div style={{marginTop:6,paddingTop:16,borderTop:`1px solid ${C.hairline}`}}>
              {gcType==="behavioral"&&<div>
                <div style={{fontSize:12,color:C.textDim,marginBottom:10}}>Becomes a <strong style={{color:C.text}}>daily habit</strong> in Today, highlighted as a goal. When will you check in?</div>
                <div style={{display:"flex",gap:8,marginBottom:16}}>
                  {[{k:"morning",l:"☀️ Morning"},{k:"night",l:"🌙 Evening"}].map(s=>{const on=gcSlot===s.k;return(<button key={s.k} onClick={()=>setGcSlot(s.k)} style={{flex:1,padding:"13px 0",borderRadius:12,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:13,fontWeight:800,fontFamily:FN.b,cursor:"pointer",transition:"all 0.2s ease"}}>{s.l}</button>);})}
                </div>
                <div style={{fontSize:12,color:C.textDim,marginBottom:8}}>Reflection question <span style={{opacity:0.7}}>(optional)</span></div>
                <input value={gcReflectQ} onChange={e=>setGcReflectQ(e.target.value)} placeholder={gcName.trim()?`Did you stay true to "${gcName.trim()}" today?`:"e.g. Did you act with patience today?"} style={{...inp,marginBottom:14}}/>
                <div style={{padding:"12px 14px",background:C.accentSoft,borderRadius:10,border:`1px solid ${C.accentMed}`}}>
                  <div style={{fontSize:11,color:C.text,fontFamily:FN.m,lineHeight:1.55}}>Each day you'll answer with a quick <strong>Yes / Partly / No</strong> and an optional note — an intentional check-in, not a box to tick.</div>
                </div>
              </div>}
              {gcType==="measurable"&&<div>
                <div style={{fontSize:12,color:C.textDim,marginBottom:8}}>How often?</div>
                <div style={{display:"flex",gap:8,marginBottom:16}}>
                  {[{k:"daily",l:"Daily"},{k:"weekly",l:"Weekly"}].map(f=>{const on=gcFreq===f.k;return(<button key={f.k} onClick={()=>setGcFreq(f.k)} style={{flex:1,padding:"13px 0",borderRadius:12,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:13,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{f.l}</button>);})}
                </div>
                <div style={{fontSize:12,color:C.textDim,marginBottom:8}}>Measured in</div>
                <div style={{display:"flex",gap:8,marginBottom:gcMeasure==="quantity"?10:16}}>
                  {[{k:"time",l:"⏱ Time"},{k:"quantity",l:"# Quantity"}].map(u=>{const on=gcMeasure===u.k;return(<button key={u.k} onClick={()=>setGcMeasure(u.k)} style={{flex:1,padding:"11px 0",borderRadius:10,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:12,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{u.l}</button>);})}
                </div>
                {gcMeasure==="quantity"&&<input value={gcUnitLabel} onChange={e=>setGcUnitLabel(e.target.value)} placeholder="Unit — e.g. pages, workouts, books" style={{...inp,marginBottom:16}}/>}
                {gcFreq==="daily"?<>
                  <div style={{fontSize:12,color:C.textDim,marginBottom:8}}>Daily target</div>
                  <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
                    <input type="number" inputMode="decimal" value={gcDailyCommit} onChange={e=>setGcDailyCommit(e.target.value)} placeholder={gcMeasure==="time"?"1":"20"} style={{...inp,width:110,textAlign:"center",marginBottom:0}}/>
                    <span style={{fontSize:13,color:C.textDim,fontWeight:600}}>{gcMeasure==="time"?"hours / day":`${gcUnitLabel.trim()||"units"} / day`}</span>
                  </div>
                </>:<>
                  <div style={{fontSize:12,color:C.textDim,marginBottom:8}}>Weekly commitment</div>
                  <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
                    <input type="number" inputMode="decimal" value={gcWeeklyCommit} onChange={e=>setGcWeeklyCommit(e.target.value)} placeholder={gcMeasure==="time"?"10":"4"} style={{...inp,width:110,textAlign:"center",marginBottom:0}}/>
                    <span style={{fontSize:13,color:C.textDim,fontWeight:600}}>{gcMeasure==="time"?"hours / week":`${gcUnitLabel.trim()||"units"} / week`}</span>
                  </div>
                  {gcMeasure==="time"&&<><div style={{fontSize:12,color:C.textDim,marginBottom:8}}>Lifetime total hours <span style={{opacity:0.7}}>(optional)</span></div>
                  <input type="number" inputMode="decimal" value={gcHours} onChange={e=>setGcHours(e.target.value)} placeholder="e.g. 200" style={{...inp,marginBottom:14}}/></>}
                </>}
                {(()=>{const amt=gcFreq==="daily"?gcDailyCommit:gcWeeklyCommit;if(!(+amt>0))return null;const per=gcFreq==="daily"?"day":"week";const unit=gcMeasure==="time"?"hrs":(gcUnitLabel.trim()||"×");const where=gcFreq==="daily"?"Today as a daily habit":"Today → Weekly";return(
                  <div style={{...card,padding:12,marginBottom:4,background:C.accentSoft,border:`1px solid ${C.accentMed}`}}>
                    <div style={{fontSize:11,fontFamily:FN.m,color:C.text,lineHeight:1.5}}>Appears in <strong>{where}</strong>. Commit to <strong>{amt} {unit}/{per}</strong>{gcFreq==="weekly"&&gcMeasure==="time"&&+gcHours>0?<> · lifetime <strong>{gcHours}h</strong></>:null}.</div>
                  </div>);})()}
              </div>}
            </div>}
            {(()=>{const ok=gcName.trim()&&(gcType==="behavioral"||(gcType==="measurable"&&(gcFreq==="daily"?+gcDailyCommit>0:+gcWeeklyCommit>0)&&(gcMeasure!=="quantity"||gcUnitLabel.trim())));return(
            <button onClick={submitGoal} disabled={!ok} style={{...btnB,width:"100%",marginTop:14,opacity:ok?1:0.4,cursor:ok?"pointer":"default"}}>Create Goal</button>);})()}
            {!gcType&&<div style={{fontSize:11,color:C.textDim,textAlign:"center",marginTop:8,fontStyle:"italic"}}>Pick a goal type to continue</div>}
          </div>}
        </Overlay>

        {/* ═══ BEHAVIORAL REFLECTION CHECK-IN ═══ completes a behavioral goal's daily habit */}
        <Overlay open={!!behavioralModal} onClose={()=>setBehavioralModal(null)} title="Daily check-in">
          {behavioralModal&&(()=>{const draft=behavioralModal.draft||{answer:"",note:""};const had=!!(behavioralLog[behavioralModal.todoId]||{})[behavioralModal.date];
            const OPTS=[{k:"yes",l:"Yes",clr:C.greenBright},{k:"partly",l:"Partly",clr:"#E8A33D"},{k:"no",l:"No",clr:C.textDim}];
            return(<div>
              <div style={{fontSize:9.5,color:C.accent,fontWeight:800,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>✨ {behavioralModal.text}</div>
              <div style={{fontSize:16,fontWeight:700,fontFamily:FN.h,fontStyle:"italic",color:C.text,lineHeight:1.4,marginBottom:16}}>{behavioralModal.q}</div>
              <div style={{display:"flex",gap:8,marginBottom:16}}>
                {OPTS.map(o=>{const on=draft.answer===o.k;return(<button key={o.k} onClick={()=>setBehavioralModal(m=>({...m,draft:{...m.draft,answer:o.k}}))} style={{flex:1,padding:"14px 0",borderRadius:12,border:`1.5px solid ${on?o.clr:C.hairline}`,background:on?o.clr:"transparent",color:on?"#fff":C.textDim,fontSize:13.5,fontWeight:800,fontFamily:FN.b,cursor:"pointer",transition:"all 0.18s ease"}}>{o.l}</button>);})}
              </div>
              <div style={{fontSize:12,color:C.textDim,marginBottom:8}}>Note <span style={{opacity:0.7}}>(optional)</span></div>
              <textarea value={draft.note} onChange={e=>setBehavioralModal(m=>({...m,draft:{...m.draft,note:e.target.value}}))} placeholder="A word on how it went…" rows={2} style={{...inp,fontFamily:FN.b,fontSize:13,resize:"none",lineHeight:1.5,marginBottom:14}}/>
              <button className="press" onClick={saveReflection} disabled={!draft.answer} style={{...btnB,width:"100%",opacity:draft.answer?1:0.4,cursor:draft.answer?"pointer":"default",marginBottom:had?8:0}}>{had?"Update check-in":"Save check-in"}</button>
              {had&&<button className="press" onClick={clearReflection} style={{...btnG,width:"100%"}}>Clear today's check-in</button>}
            </div>);})()}
        </Overlay>

        {/* ═══════════════ CAREER TAB ═══════════════ */}
        {tab==="career"&&<div className="tab-content">
          <div style={{marginBottom:16}}>
            <div style={{fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.12em"}}>Career</div>
            <div className="display" style={{fontSize:22,fontStyle:"italic",color:C.text}}>Professional workspace</div>
          </div>
          {/* Sub-nav */}
          <div style={{display:"flex",gap:8,marginBottom:18}}>{[{k:"overview",l:"Master Sheet"},{k:"tracks",l:"Tracks"},{k:"goals",l:"Goals"}].map(t=>{const on=careerView===t.k;return(<button key={t.k} onClick={()=>setCareerView(t.k)} style={{flex:1,padding:"13px 0",borderRadius:13,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:12,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.04em",transition:"all 0.2s ease"}}>{t.l}</button>);})}</div>

          {/* ─────────── MASTER SHEET (Overview) ─────────── */}
          {careerView==="overview"&&(()=>{
            const empty=careerStats.activeTracks.length===0;
            // Pipeline matrix: each track's records bucketed by stage, plus column totals.
            const pipeline=careerStats.activeTracks.map(t=>{const st={};CAREER_STAGE_COLS.forEach(c=>st[c.k]=0);let closed=0;normRecs(t).forEach(r=>{const g=careerStage(r.status);if(g==="closed")closed++;else if(st[g]!=null)st[g]++;});return{id:t.id,name:t.name,icon:t.icon,st,closed,total:t.records.length};});
            const stageTotals=CAREER_STAGE_COLS.map(c=>({...c,count:pipeline.reduce((a,p)=>a+p.st[c.k],0)}));
            const cellName={width:142,flexShrink:0,padding:"10px 12px",fontSize:12.5,display:"flex",alignItems:"center",gap:6,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",position:"sticky",left:0,zIndex:1};
            const cellNum={width:54,flexShrink:0,padding:"10px 2px",textAlign:"center",fontSize:12.5,fontFamily:FN.m};
            const secLbl={fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:9};
            return(<div>
              {/* Objective — open header, not a boxed card */}
              <div style={{marginBottom:16,paddingBottom:12,borderBottom:`1px solid ${C.hairline}`}}>
                <div style={{fontSize:9,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:7}}>Current objective</div>
                <input value={career.objective} onChange={e=>careerSave(c=>{c.objective=e.target.value;return c;})} placeholder="e.g. Secure a 2027 Private Banking Analyst position" style={{width:"100%",boxSizing:"border-box",background:"transparent",border:"none",outline:"none",color:C.text,fontSize:23,lineHeight:1.25,fontFamily:FN.h,fontStyle:"italic",padding:0}}/>
              </div>
              {empty?(
                <div style={{...card,padding:"28px 20px",textAlign:"center"}}>
                  <div style={{fontSize:30,marginBottom:10}}>🧭</div>
                  <div style={{fontSize:15,fontWeight:700,color:C.text,marginBottom:6}}>Your career command center</div>
                  <div style={{fontSize:12.5,color:C.textDim,lineHeight:1.55,marginBottom:16,maxWidth:300,marginLeft:"auto",marginRight:"auto"}}>The Master Sheet pulls everything from your Tracks into one live pipeline — who's responding, what's overdue, where you're gaining traction. Create a track to begin.</div>
                  <button onClick={()=>{setCareerView("tracks");setCareerModal({kind:"track-new"});}} style={{...btnB,padding:"12px 24px"}}>Create your first track</button>
                </div>
              ):(<>
                {/* Compact KPI strip */}
                <div style={{display:"flex",marginBottom:18,border:`1px solid ${C.hairline}`,borderRadius:12,overflow:"hidden"}}>
                  {[{l:"Opportunities",v:careerStats.opportunities,c:C.text},{l:"Active",v:careerStats.active,c:C.accent},{l:"Interviews",v:careerStats.interviews,c:CAREER_STAGE_COLOR.interview},{l:"Offers",v:careerStats.offers,c:CAREER_STAGE_COLOR.offer},{l:"Due",v:careerStats.followUpsDue.length,c:careerStats.followUpsDue.length?C.red:C.textDim}].map((s,i)=>(
                    <div key={s.l} style={{flex:1,minWidth:0,padding:"12px 4px",textAlign:"center",borderLeft:i?`1px solid ${C.hairline}`:"none"}}>
                      <div className="hero-num" style={{fontSize:22,color:s.c,lineHeight:1}}>{s.v}</div>
                      <div style={{fontSize:8.5,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.02em",marginTop:4,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{s.l}</div>
                    </div>
                  ))}
                </div>
                {/* PIPELINE — contact cards grouped by stage, one track at a time (CRM board) */}
                {(()=>{
                  const mt=careerStats.activeTracks.find(t=>t.id===masterTrackId)||careerStats.activeTracks[0];
                  const recs=mt?normRecs(mt):[];
                  const byStage={};CAREER_STAGE_COLS.forEach(c=>byStage[c.k]=[]);
                  recs.forEach(r=>{const g=careerStage(r.status);if(byStage[g])byStage[g].push(r);});
                  return(<div style={{marginBottom:20}}>
                    {/* Header: label + top-right pipeline selector */}
                    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,marginBottom:11}}>
                      <div style={{...secLbl,marginBottom:0}}>Pipeline</div>
                      <div style={{position:"relative"}}>
                        <button onClick={()=>setMasterPickerOpen(o=>!o)} className="press" style={{display:"flex",alignItems:"center",gap:8,background:C.surfaceDim,border:`1px solid ${masterPickerOpen?C.accent:C.hairline}`,borderRadius:10,padding:"8px 12px",cursor:"pointer",color:C.text,fontSize:12.5,fontWeight:700,fontFamily:FN.b,maxWidth:200}}>
                          <span style={{flexShrink:0}}>{mt.icon}</span>
                          <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{mt.name}</span>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.textDim} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,transform:masterPickerOpen?"rotate(180deg)":"none",transition:"transform 0.2s ease"}}><polyline points="6 9 12 15 18 9"/></svg>
                        </button>
                        {masterPickerOpen&&<><div onClick={()=>setMasterPickerOpen(false)} style={{position:"fixed",inset:0,zIndex:19}}/>
                          <div style={{position:"absolute",top:"calc(100% + 6px)",right:0,zIndex:20,minWidth:200,background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:12,boxShadow:C.modalShadow,overflow:"hidden"}}>
                            {careerStats.activeTracks.map((t,i)=>{const on=t.id===mt.id;return(<button key={t.id} onClick={()=>{setMasterTrackId(t.id);setMasterPickerOpen(false);}} className="press" style={{display:"flex",alignItems:"center",gap:9,width:"100%",textAlign:"left",padding:"11px 13px",background:on?C.accentSoft:"transparent",border:"none",borderTop:i?`1px solid ${C.hairline}`:"none",cursor:"pointer",color:on?C.accent:C.text,fontSize:13,fontWeight:on?800:600,fontFamily:FN.b}}>
                              <span style={{flexShrink:0}}>{t.icon}</span><span style={{flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.name}</span><span style={{fontSize:11,color:C.textDim,fontFamily:FN.m}}>{t.records.length}</span>
                            </button>);})}
                          </div></>}
                      </div>
                    </div>
                    {/* Board — stage columns spread across the width; cards scroll in on narrow screens.
                        Press-and-hold a card to drag it to another stage (drops rewrite the contact's status). */}
                    <div ref={boardRef} className="hide-scroll" style={{display:"flex",gap:10,overflowX:"auto",alignItems:"flex-start",paddingBottom:4,touchAction:boardLock?"none":"auto"}}>
                      {CAREER_STAGE_COLS.map(col=>{const list=byStage[col.k]||[];const clr=CAREER_STAGE_COLOR[col.k];const isTarget=dragRec&&dragHover===col.k;const isSource=dragRec&&dragInfo.current&&dragInfo.current.fromStage===col.k;return(
                        <div key={col.k} ref={el=>stageColRefs.current[col.k]=el} style={{flex:"1 0 152px",minWidth:152,maxWidth:300,borderRadius:12,padding:isTarget?"6px":0,margin:isTarget?"-6px":0,background:isTarget?clr+"14":"transparent",outline:isTarget?`2px dashed ${clr}`:"none",transition:"background 0.15s ease"}}>
                          <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:9,paddingBottom:7,borderBottom:`2px solid ${clr}`}}>
                            <span style={{width:7,height:7,borderRadius:"50%",background:clr,flexShrink:0}}/>
                            <span style={{fontSize:10,fontWeight:800,color:C.text,textTransform:"uppercase",letterSpacing:"0.03em",whiteSpace:"nowrap"}}>{col.l}</span>
                            <span style={{marginLeft:"auto",fontSize:11,fontWeight:800,fontFamily:FN.m,color:list.length?clr:C.textDim}}>{list.length}</span>
                          </div>
                          {list.length===0
                            ?<div style={{fontSize:11,color:C.textDim,textAlign:"center",padding:"16px 0",opacity:isTarget?0.9:0.55}}>{isTarget?"Drop here":"—"}</div>
                            :list.map(r=>{const dragging=dragRec&&dragInfo.current&&dragInfo.current.recId===r.id;return(<div key={r.id} onPointerDown={e=>startCardDrag(e,r,col,mt)} className="press" style={{display:"block",width:"100%",textAlign:"left",background:C.surface,border:`1px solid ${C.hairline}`,borderLeft:`3px solid ${clr}`,borderRadius:10,padding:"10px 11px",marginBottom:8,cursor:"grab",opacity:dragging?0.35:1,userSelect:"none",touchAction:"pan-y"}}>
                                <div style={{fontSize:13,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name||"Unnamed"}</div>
                                {r.company&&<div style={{fontSize:11,color:C.textSec,fontWeight:600,marginTop:3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.company}</div>}
                                {r.role&&<div style={{fontSize:10,color:C.textDim,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.role}</div>}
                              </div>);})}
                        </div>);})}
                    </div>
                    <div style={{fontSize:10.5,color:C.textDim,marginTop:8,textAlign:"center"}}>Tap a card to open it · <b style={{color:C.textSec}}>press &amp; hold to drag</b> between stages · switch pipelines top-right</div>
                  </div>);
                })()}
                {/* FUNNEL graph */}
                <div style={{marginBottom:20}}>
                  <div style={secLbl}>Funnel</div>
                  <div style={{...card,padding:"14px 10px 4px"}}>
                    <ResponsiveContainer width="100%" height={150}><BarChart data={stageTotals.map(c=>({name:c.l,count:c.count,k:c.k}))} margin={{top:16,right:6,left:-22,bottom:0}}>
                      <CartesianGrid stroke={C.hairline} strokeDasharray="2 5" vertical={false}/>
                      <XAxis dataKey="name" tick={{fill:C.textDim,fontSize:8}} axisLine={false} tickLine={false} interval={0}/>
                      <YAxis allowDecimals={false} domain={[0,"auto"]} tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} width={26}/>
                      <Tooltip content={<Tip/>}/>
                      <Bar dataKey="count" radius={[4,4,0,0]} isAnimationActive={false}>{stageTotals.map((c,i)=><Cell key={i} fill={CAREER_STAGE_COLOR[c.k]}/>)}<LabelList dataKey="count" position="top" content={anLabel(stageTotals.length,"",C.textSec)}/></Bar>
                    </BarChart></ResponsiveContainer>
                  </div>
                </div>
                {/* Action items */}
                <div>
                  <div style={{...secLbl,display:"flex",alignItems:"center",gap:8}}>What needs attention{careerStats.actions.length>0&&<span style={{fontSize:10,fontWeight:800,color:C.btnText,background:C.accent,borderRadius:10,padding:"1px 8px"}}>{careerStats.actions.length}</span>}</div>
                  {careerStats.actions.length===0?(
                    <div style={{border:`1px solid ${C.hairline}`,borderRadius:12,padding:"16px",textAlign:"center",fontSize:13,color:C.textDim}}>✓ You're all caught up. Nothing overdue.</div>
                  ):(
                    <div style={{border:`1px solid ${C.hairline}`,borderRadius:12,overflow:"hidden"}}>{careerStats.actions.slice(0,8).map((a,i)=>(
                      <button key={a.id} onClick={()=>{setCareerTrackId(a.trackId);setCareerView("tracks");}} style={{display:"flex",alignItems:"center",gap:11,width:"100%",padding:"11px 13px",background:C.surface,border:"none",borderTop:i?`1px solid ${C.hairline}`:"none",cursor:"pointer",textAlign:"left"}}>
                        <span style={{width:8,height:8,borderRadius:"50%",background:a.color,flexShrink:0}}/>
                        <span style={{flex:1,minWidth:0}}><span style={{display:"block",fontSize:13,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{a.label}</span><span style={{display:"block",fontSize:11,color:C.textDim}}>{a.sub}</span></span>
                        <span style={{fontSize:16,color:C.textDim}}>›</span>
                      </button>
                    ))}</div>
                  )}
                </div>
              </>)}
            </div>);
          })()}

          {/* ─────────── TRACKS ─────────── */}
          {careerView==="tracks"&&(()=>{
            const activeTracks=career.tracks.filter(t=>!t.archived);
            const archivedTracks=career.tracks.filter(t=>t.archived);
            if(career.tracks.length===0)return(
              <div style={{...card,padding:"28px 20px",textAlign:"center"}}>
                <div style={{fontSize:30,marginBottom:10}}>🗂️</div>
                <div style={{fontSize:15,fontWeight:700,color:C.text,marginBottom:6}}>Create a Career Track</div>
                <div style={{fontSize:12.5,color:C.textDim,lineHeight:1.55,marginBottom:16,maxWidth:300,marginLeft:"auto",marginRight:"auto"}}>A track is where you log people, companies, applications and interviews. Start from a template — everything stays editable.</div>
                <button onClick={()=>setCareerModal({kind:"track-new"})} style={{...btnB,padding:"12px 24px"}}>+ New Track</button>
              </div>
            );
            const cur=career.tracks.find(t=>t.id===careerTrackId&&!t.archived)||activeTracks[0]||null;
            return(<div>
              {/* Track switcher */}
              <div className="hide-scroll" style={{display:"flex",gap:7,overflowX:"auto",marginBottom:14,paddingBottom:2}}>
                {activeTracks.map(t=>{const on=cur&&cur.id===t.id;return(<button key={t.id} onClick={()=>{setCareerTrackId(t.id);setCareerSearch("");}} style={{flexShrink:0,display:"flex",alignItems:"center",gap:7,padding:"9px 14px",borderRadius:20,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.text,fontSize:12.5,fontWeight:700,cursor:"pointer",fontFamily:FN.b}}><span>{t.icon}</span>{t.name}<span style={{fontSize:10,opacity:0.7}}>{t.records.length}</span></button>);})}
                <button onClick={()=>setCareerModal({kind:"track-new"})} style={{flexShrink:0,padding:"9px 14px",borderRadius:20,border:`1px dashed ${C.hairline}`,background:"transparent",color:C.textDim,fontSize:12.5,fontWeight:700,cursor:"pointer",fontFamily:FN.b}}>+ Track</button>
              </div>
              {cur&&(()=>{
                // Columns live on the track and are fully editable (rename inline, add/remove/retype in settings).
                // Metrics key off column TYPE (status / date), so renaming a column never breaks anything.
                const cols=cur.columns||[];
                const m=trackCols(cur);
                const DELW=34, ADDW=42;
                const colW=c=>c.type==="status"?150:c.type==="date"?138:150;
                const minW=cols.reduce((a,c)=>a+colW(c),0)+DELW+ADDW;
                const todayMid=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
                const cellBox=(w,sticky,bg)=>({width:w,flexShrink:0,borderRight:`1px solid ${C.hairline}`,...(sticky?{position:"sticky",left:0,zIndex:1,background:bg}:{})});
                const inp2={width:"100%",boxSizing:"border-box",background:"transparent",border:"none",outline:"none",color:C.text,fontSize:12.5,fontFamily:FN.b,padding:"10px 9px"};
                const q=careerSearch.trim().toLowerCase();
                const displayRecs=q?cur.records.filter(r=>cols.some(c=>String(r.cells[c.id]||"").toLowerCase().includes(q))):cur.records;
                const sortState=cur.sort;
                return(<div>
                {/* Track header */}
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:16,fontWeight:800,color:C.text,display:"flex",alignItems:"center",gap:8}}><span>{cur.icon}</span>{cur.name}</div>
                    <div style={{fontSize:11,color:C.textDim,marginTop:2}}>{cur.records.length} {cur.records.length===1?"row":"rows"} · {cols.length} columns</div>
                  </div>
                  {/* Export this track */}
                  <div style={{position:"relative",flexShrink:0}}>
                    <button onClick={()=>setCareerExportFor(careerExportFor===cur.id?null:cur.id)} title="Export this track" style={{background:careerExportFor===cur.id?C.accentSoft:C.surfaceDim,border:`1px solid ${careerExportFor===cur.id?C.accent:C.hairline}`,borderRadius:10,width:38,height:38,cursor:"pointer",color:careerExportFor===cur.id?C.accent:C.textSec,display:"flex",alignItems:"center",justifyContent:"center"}}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
                    {careerExportFor===cur.id&&<><div onClick={()=>setCareerExportFor(null)} style={{position:"fixed",inset:0,zIndex:19}}/>
                      <div style={{position:"absolute",top:"calc(100% + 6px)",right:0,zIndex:20,width:236,background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:13,boxShadow:C.modalShadow,overflow:"hidden"}}>
                        <div style={{padding:"11px 13px 8px",fontSize:9,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em"}}>Export {cur.name}</div>
                        <button onClick={()=>{careerCopyForClaude(cur);setCareerExportFor(null);}} className="press" style={{display:"flex",alignItems:"flex-start",gap:10,width:"100%",textAlign:"left",padding:"11px 13px",background:"transparent",border:"none",borderTop:`1px solid ${C.hairline}`,cursor:"pointer"}}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{marginTop:1,flexShrink:0}}><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                          <span><span style={{display:"block",fontSize:13,fontWeight:700,color:C.text}}>Copy for Claude</span><span style={{display:"block",fontSize:10.5,color:C.textDim,marginTop:1}}>Labelled text to paste for drafting emails</span></span>
                        </button>
                        <button onClick={()=>{careerExportCSV(cur);setCareerExportFor(null);}} className="press" style={{display:"flex",alignItems:"flex-start",gap:10,width:"100%",textAlign:"left",padding:"11px 13px",background:"transparent",border:"none",borderTop:`1px solid ${C.hairline}`,cursor:"pointer"}}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.textSec} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{marginTop:1,flexShrink:0}}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                          <span><span style={{display:"block",fontSize:13,fontWeight:700,color:C.text}}>Download CSV</span><span style={{display:"block",fontSize:10.5,color:C.textDim,marginTop:1}}>Opens in Excel or Google Sheets</span></span>
                        </button>
                      </div></>}
                  </div>
                  <button onClick={()=>setCareerModal({kind:"track-edit",trackId:cur.id})} title="Columns & settings" style={{flexShrink:0,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:10,width:38,height:38,cursor:"pointer",color:C.textSec,display:"flex",alignItems:"center",justifyContent:"center"}}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
                </div>
                {/* Search + quick add */}
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
                  <div style={{flex:1,display:"flex",alignItems:"center",gap:8,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:10,padding:"0 12px"}}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.textDim} strokeWidth="2"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input value={careerSearch} onChange={e=>setCareerSearch(e.target.value)} placeholder="Search this track…" style={{flex:1,minWidth:0,background:"transparent",border:"none",outline:"none",color:C.text,fontSize:13,padding:"10px 0",fontFamily:FN.b}}/>
                    {careerSearch&&<button onClick={()=>setCareerSearch("")} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:13,flexShrink:0}}>✕</button>}
                  </div>
                  {sortState&&<button onClick={()=>careerUpdTrack(cur.id,{sort:null})} title="Clear sort" style={{...btnG,padding:"10px 12px",fontSize:11,flexShrink:0}}>Clear sort</button>}
                  <button onClick={()=>careerAddRecord(cur.id)} style={{...btnB,padding:"10px 15px",flexShrink:0}}>+ Add</button>
                </div>
                {/* Editable sheet — scrolls inside its own frame so the header row stays pinned while you scroll down */}
                <div className="hide-scroll" style={{maxHeight:"70vh",overflow:"auto",border:`1px solid ${C.hairline}`,borderRadius:12}}>
                  <div style={{minWidth:minW}}>
                    {/* Header row — column names are editable inline; sticky to the top on vertical scroll */}
                    <div style={{display:"flex",background:C.surfaceDim,borderBottom:`1px solid ${C.hairline}`,position:"sticky",top:0,zIndex:5}}>
                      {cols.map((c,ci)=>{const sortedHere=sortState&&sortState.col===c.id;return(<div key={c.id} style={{...cellBox(colW(c),ci===0,C.surfaceDim),zIndex:ci===0?7:6,display:"flex",alignItems:"center"}}>
                        <input className="sheet-cell" value={c.label} onChange={e=>careerUpdColumn(cur.id,c.id,{label:e.target.value})} placeholder="Column" style={{width:"100%",minWidth:0,boxSizing:"border-box",background:"transparent",border:"none",outline:"none",color:C.textDim,fontSize:9.5,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.04em",padding:"9px 6px 9px 9px",fontFamily:FN.b}}/>
                        {c.type==="status"&&<span title="Status column — drives your metrics" style={{fontSize:8,color:C.accent,flexShrink:0}}>●</span>}
                        {c.type==="date"&&<span title="Date column" style={{fontSize:8,color:C.textDim,flexShrink:0}}>◷</span>}
                        <button onClick={()=>{const dir=(sortedHere&&sortState.dir===1)?-1:1;careerSortRecords(cur.id,c.id,dir);}} title="Sort by this column" style={{background:"transparent",border:"none",cursor:"pointer",color:sortedHere?C.accent:C.textDim,fontSize:9,padding:"0 6px 0 3px",flexShrink:0,opacity:sortedHere?1:0.55}}>{sortedHere?(sortState.dir===1?"▲":"▼"):"⇅"}</button>
                      </div>);})}
                      <button onClick={()=>careerAddColumn(cur.id)} title="Add column" style={{width:ADDW,flexShrink:0,background:C.surfaceDim,border:"none",borderRight:`1px solid ${C.hairline}`,color:C.accent,fontSize:17,fontWeight:700,cursor:"pointer"}}>+</button>
                      <div style={{width:DELW,flexShrink:0}}/>
                    </div>
                    {/* Rows — colour-coded down the left edge by pipeline stage */}
                    {displayRecs.map(r=>{const statusVal=m.status?(r.cells[m.status.id]||""):"";const sc=careerStatusColor(statusVal);const stageColor=m.status?(CAREER_STAGE_COLOR[careerStage(statusVal)]||C.hairline):C.hairline;const nextVal=m.next?(r.cells[m.next.id]||""):"";const overdue=nextVal&&pd(nextVal).getTime()<todayMid;return(
                      <div key={r.id} style={{display:"flex",borderBottom:`1px solid ${C.hairline}`,background:C.surface}}>
                        {cols.map((c,ci)=>{const v=r.cells[c.id]||"";return(<div key={c.id} style={{...cellBox(colW(c),ci===0,C.surface),...(ci===0?{borderLeft:`4px solid ${stageColor}`,display:"flex",alignItems:"center"}:{})}}>
                          {c.type==="status"
                            ?<select className="sheet-cell" value={v} onChange={e=>careerUpdCell(cur.id,r.id,c.id,e.target.value)} style={{...inp2,...(ci===0?{flex:1,minWidth:0}:{}),color:sc,fontWeight:700,WebkitAppearance:"none",appearance:"none",cursor:"pointer"}}><option value="">—</option>{(cur.statuses||[]).map(s=><option key={s} value={s} style={{color:C.text}}>{s}</option>)}{v&&!(cur.statuses||[]).includes(v)&&<option value={v}>{v}</option>}</select>
                            :c.type==="date"
                            ?<input type="date" className="sheet-cell" value={v} onChange={e=>careerUpdCell(cur.id,r.id,c.id,e.target.value)} style={{...inp2,...(ci===0?{flex:1,minWidth:0}:{}),fontFamily:FN.m,fontSize:11,color:c.id===(m.next&&m.next.id)&&overdue?C.red:C.text}}/>
                            :<input className="sheet-cell" value={v} onChange={e=>careerUpdCell(cur.id,r.id,c.id,e.target.value)} placeholder={ci===0?"Add name…":""} style={{...inp2,fontWeight:ci===0?600:400,...(ci===0?{flex:1,minWidth:0}:{})}}/>}
                          {ci===0&&<button onClick={()=>setCareerModal({kind:"record",trackId:cur.id,recId:r.id})} title="Open detail page" className="press" style={{flexShrink:0,background:"transparent",border:"none",color:C.textDim,cursor:"pointer",padding:"0 7px",display:"flex",alignItems:"center"}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg></button>}
                        </div>);})}
                        <div style={{width:ADDW,flexShrink:0,borderRight:`1px solid ${C.hairline}`}}/>
                        <button onClick={()=>careerDelRecord(cur.id,r.id)} title="Delete row" style={{width:DELW,flexShrink:0,background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:13}}>✕</button>
                      </div>
                    );})}
                    {q&&displayRecs.length===0&&<div style={{padding:"18px",textAlign:"center",fontSize:12.5,color:C.textDim,position:"sticky",left:0}}>No matches for "{careerSearch}"</div>}
                    {/* Add-row */}
                    {!q&&<button onClick={()=>careerAddRecord(cur.id)} style={{display:"flex",alignItems:"center",gap:8,width:"100%",padding:"11px 12px",background:"transparent",border:"none",color:C.accent,fontSize:12.5,fontWeight:700,cursor:"pointer",fontFamily:FN.b,position:"sticky",left:0}}>+ Add row</button>}
                  </div>
                </div>
                <div style={{fontSize:10.5,color:C.textDim,marginTop:8,textAlign:"center",lineHeight:1.5}}>Type into any cell · tap <b style={{color:C.textSec}}>›</b> to open a contact's detail page · <b style={{color:C.textSec}}>tap a column name</b> to rename · <b style={{color:C.textSec}}>▲▼</b> to sort.</div>
                </div>);
              })()}
              {archivedTracks.length>0&&<div style={{marginTop:10,fontSize:11,color:C.textDim,textAlign:"center"}}>{archivedTracks.length} archived track{archivedTracks.length===1?"":"s"} · <span onClick={()=>setCareerModal({kind:"archived"})} style={{color:C.accent,cursor:"pointer",fontWeight:600}}>view</span></div>}
            </div>);
          })()}

          {/* ─────────── CAREER GOALS ─────────── */}
          {careerView==="goals"&&(()=>{
            const goals=career.goals.filter(g=>!g.archived);
            return(<div>
              <button onClick={()=>setCareerModal({kind:"goal",mode:"new"})} className="press" style={{...btnB,width:"100%",padding:"14px 0",fontSize:12,marginBottom:14}}>+ New Career Goal</button>
              {goals.length===0?(
                <div style={{...card,padding:"28px 20px",textAlign:"center"}}>
                  <div style={{fontSize:30,marginBottom:10}}>🎯</div>
                  <div style={{fontSize:15,fontWeight:700,color:C.text,marginBottom:6}}>Set a career objective</div>
                  <div style={{fontSize:12.5,color:C.textDim,lineHeight:1.55,maxWidth:300,marginLeft:"auto",marginRight:"auto"}}>Break a big goal into milestones. Link it to a track and milestones advance automatically as you log activity.</div>
                </div>
              ):(
                <div style={{display:"flex",flexDirection:"column",gap:14}}>{goals.map(g=>{const gp=careerGoalProgress(g);return(
                  <div key={g.id} style={{...card,padding:"16px 17px"}}>
                    <div style={{display:"flex",alignItems:"flex-start",gap:10,marginBottom:12}}>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:15.5,fontWeight:800,color:C.text,lineHeight:1.25}}>{g.title||"Untitled goal"}</div>
                        <div style={{display:"flex",alignItems:"center",gap:8,marginTop:5,flexWrap:"wrap"}}>
                          {g.targetDate&&<span style={{fontSize:10.5,color:C.textDim}}>🗓 {fd(pd(g.targetDate))}</span>}
                          {gp.track&&<span style={{fontSize:10,fontWeight:700,color:C.accent,background:C.accent+"18",borderRadius:20,padding:"2px 9px"}}>{gp.track.icon} {gp.track.name}</span>}
                        </div>
                      </div>
                      <button onClick={()=>setCareerModal({kind:"goal",mode:"edit",goal:g})} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:13,padding:4}}>Edit</button>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
                      <div style={{flex:1,height:8,background:C.surfaceDim,borderRadius:5,overflow:"hidden"}}><div style={{height:"100%",width:`${gp.pct}%`,background:gp.pct>=100?C.greenBright:C.accentGrad||C.accent,borderRadius:5,transition:"width 0.4s ease"}}/></div>
                      <span style={{fontSize:14,fontFamily:FN.m,fontWeight:800,color:gp.pct>=100?C.green:C.text,width:42,textAlign:"right"}}>{gp.pct}%</span>
                    </div>
                    <div style={{display:"flex",flexDirection:"column",gap:2}}>{gp.milestones.map(m=>(
                      <div key={m.id} onClick={()=>{if(!m.auto)careerUpdGoal(g.id,{milestones:g.milestones.map(x=>x.id===m.id?{...x,done:!x.done}:x)});}} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 2px",cursor:m.auto?"default":"pointer"}}>
                        <span style={{width:20,height:20,borderRadius:6,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",background:m.done?C.accent:"transparent",border:`1.5px solid ${m.done?C.accent:C.hairline}`,color:C.btnText,fontSize:12,fontWeight:800}}>{m.done?"✓":""}</span>
                        <span style={{flex:1,fontSize:13,color:m.done?C.textDim:C.text,textDecoration:m.done?"line-through":"none"}}>{m.text||"Milestone"}</span>
                        {m.auto&&<span style={{fontSize:11,fontFamily:FN.m,fontWeight:700,color:m.done?C.green:C.textSec}}>{m.count}/{m.target}</span>}
                      </div>
                    ))}</div>
                    {gp.milestones.length===0&&<div style={{fontSize:12,color:C.textDim,fontStyle:"italic",padding:"6px 2px"}}>No milestones yet — tap Edit to add some.</div>}
                  </div>
                );})}</div>
              )}
            </div>);
          })()}
        </div>}

        {/* ═══ CAREER EDITOR MODAL ═══ */}
        <Overlay open={!!careerModal} onClose={()=>setCareerModal(null)} wide={!!careerModal&&careerModal.kind==="record"} title={!careerModal?"":careerModal.kind==="track-new"?"New Track":careerModal.kind==="track-edit"?"Track Settings":careerModal.kind==="archived"?"Archived Tracks":careerModal.kind==="record"?"Opportunity":careerModal.kind==="goal"?(careerModal.mode==="edit"?"Edit Career Goal":"New Career Goal"):""}>
          {careerModal&&(()=>{
            const lblMini={fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:6};
            const m=careerModal, d=careerDraft;
            // ── New track: template picker ──
            if(m.kind==="track-new")return(<div>
              <div style={{fontSize:12,color:C.textDim,marginBottom:14,lineHeight:1.5}}>Pick a starting point — you can rename it, change how it's grouped, and edit its fields anytime.</div>
              {CAREER_TEMPLATES.map(tpl=>(<button key={tpl.k} onClick={()=>{careerAddTrack(tpl);setCareerModal(null);setCareerView("tracks");}} className="press" style={{display:"flex",gap:12,width:"100%",textAlign:"left",padding:"15px 16px",marginBottom:9,borderRadius:13,background:C.surfaceDim,border:`1px solid ${C.hairline}`,cursor:"pointer"}}>
                <span style={{fontSize:22,flexShrink:0}}>{tpl.icon}</span>
                <span style={{flex:1,minWidth:0}}><span style={{display:"block",fontSize:14,fontWeight:700,color:C.text}}>{tpl.name}</span><span style={{display:"block",fontSize:11.5,color:C.textDim,lineHeight:1.4,marginTop:2}}>{tpl.desc}</span></span>
              </button>))}
            </div>);
            // ── Archived tracks ──
            if(m.kind==="archived")return(<div>
              {career.tracks.filter(t=>t.archived).map(t=>(<div key={t.id} style={{display:"flex",alignItems:"center",gap:10,padding:"13px 15px",marginBottom:8,borderRadius:12,background:C.surfaceDim,border:`1px solid ${C.hairline}`}}>
                <span style={{fontSize:18}}>{t.icon}</span><span style={{flex:1,fontSize:13.5,fontWeight:600,color:C.text}}>{t.name}</span><span style={{fontSize:11,color:C.textDim}}>{t.records.length} entries</span>
                <button onClick={()=>careerUpdTrack(t.id,{archived:false})} style={{...btnG,padding:"7px 12px",fontSize:11}}>Restore</button>
              </div>))}
            </div>);
            // ── Opportunity detail page — a dedicated, sectioned workspace for one contact.
            //    Every field edits the SAME track record, so changes sync straight to Tracks + Master. ──
            if(m.kind==="record"){
              const t=career.tracks.find(x=>x.id===m.trackId);
              const r=t&&(t.records||[]).find(x=>x.id===m.recId);
              if(!t||!r)return(<div style={{fontSize:13,color:C.textDim,textAlign:"center",padding:"10px 0"}}>This opportunity no longer exists.</div>);
              const cols=t.columns||[];const mm=trackCols(t);
              const val=c=>c?(r.cells[c.id]||""):"";
              const nm=val(mm.name),status=val(mm.status),sclr=CAREER_STAGE_COLOR[careerStage(status)]||C.textDim;
              const detailCols=cols.filter(c=>c!==mm.name&&c!==mm.status&&c!==mm.notes&&c!==mm.last&&c!==mm.next);
              const notesVal=mm.notes?val(mm.notes):"";
              const writeNotes=text=>{if(mm.notes){careerUpdCell(t.id,r.id,mm.notes.id,text);return;}const colId=careerColId();setCareer(c=>({...c,tracks:c.tracks.map(tt=>tt.id!==t.id?tt:{...tt,columns:[...(tt.columns||[]),{id:colId,label:"Notes",type:"text"}],records:tt.records.map(rr=>rr.id!==r.id?rr:{...rr,cells:{...rr.cells,[colId]:text}})})}));};
              const secL={fontSize:10,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:10};
              const fieldLbl={fontSize:9.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:5};
              const subline=[val(mm.role),val(mm.company)].filter(Boolean).join(" · ");
              return(<div>
                {/* Identity header */}
                <div style={{marginBottom:18,paddingBottom:14,borderBottom:`1px solid ${C.hairline}`}}>
                  <div style={{fontSize:9,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:7}}>{t.icon} {t.name}</div>
                  <div style={{fontSize:23,fontWeight:800,color:C.text,fontFamily:FN.h,fontStyle:"italic",lineHeight:1.2}}>{nm||"Unnamed opportunity"}</div>
                  <div style={{display:"flex",alignItems:"center",gap:9,marginTop:8,flexWrap:"wrap"}}>
                    {subline&&<span style={{fontSize:12.5,color:C.textSec,fontWeight:600}}>{subline}</span>}
                    {status&&<span style={{fontSize:10.5,fontWeight:800,color:sclr,background:sclr+"20",borderRadius:20,padding:"3px 11px"}}>{status}</span>}
                  </div>
                </div>
                {/* Pipeline — status + follow-up dates */}
                <div style={{marginBottom:18}}>
                  <div style={secL}>Pipeline</div>
                  {mm.status&&<div style={{marginBottom:12}}>
                    <div style={fieldLbl}>Status</div>
                    <select value={status} onChange={e=>careerUpdCell(t.id,r.id,mm.status.id,e.target.value)} style={{...inp,width:"100%",boxSizing:"border-box",appearance:"auto",WebkitAppearance:"menulist",color:sclr,fontWeight:700}}><option value="">—</option>{(t.statuses||[]).map(s=><option key={s} value={s} style={{color:C.text}}>{s}</option>)}{status&&!(t.statuses||[]).includes(status)&&<option value={status}>{status}</option>}</select>
                  </div>}
                  <div style={{display:"flex",gap:10}}>
                    {mm.last&&<div style={{flex:1,minWidth:0}}><div style={fieldLbl}>{mm.last.label||"Last contact"}</div><input type="date" value={val(mm.last)} onChange={e=>careerUpdCell(t.id,r.id,mm.last.id,e.target.value)} style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:13}}/></div>}
                    {mm.next&&<div style={{flex:1,minWidth:0}}><div style={fieldLbl}>{mm.next.label||"Next step"}</div><input type="date" value={val(mm.next)} onChange={e=>careerUpdCell(t.id,r.id,mm.next.id,e.target.value)} style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:13}}/></div>}
                  </div>
                </div>
                {/* Details — every other field, labelled */}
                {detailCols.length>0&&<div style={{marginBottom:18}}>
                  <div style={secL}>Details</div>
                  {detailCols.map(c=>(<div key={c.id} style={{marginBottom:10}}>
                    <div style={fieldLbl}>{c.label||"Field"}</div>
                    {c.type==="date"
                      ?<input type="date" value={val(c)} onChange={e=>careerUpdCell(t.id,r.id,c.id,e.target.value)} style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:13}}/>
                      :c.type==="status"
                      ?<select value={val(c)} onChange={e=>careerUpdCell(t.id,r.id,c.id,e.target.value)} style={{...inp,width:"100%",boxSizing:"border-box",appearance:"auto",WebkitAppearance:"menulist"}}><option value="">—</option>{(t.statuses||[]).map(s=><option key={s} value={s}>{s}</option>)}</select>
                      :<input value={val(c)} onChange={e=>careerUpdCell(t.id,r.id,c.id,e.target.value)} placeholder="—" style={{...inp,width:"100%",boxSizing:"border-box"}}/>}
                  </div>))}
                </div>}
                {/* Notes — persistent, synced to the sheet */}
                <div>
                  <div style={secL}>Notes</div>
                  <textarea value={notesVal} onChange={e=>writeNotes(e.target.value)} placeholder="How you met, what you discussed, mutual connections, next steps…" rows={6} style={{...inp,width:"100%",boxSizing:"border-box",resize:"vertical",lineHeight:1.55,fontFamily:FN.b,fontSize:14,minHeight:120}}/>
                </div>
                <div style={{display:"flex",gap:10,marginTop:18}}>
                  <button onClick={()=>setCareerModal(null)} className="press" style={{...btnB,flex:1}}>Done</button>
                  <button onClick={()=>{careerDelRecord(t.id,r.id);setCareerModal(null);}} className="press" style={{...btnG,color:C.red,padding:"11px 18px"}}>Delete</button>
                </div>
              </div>);
            }
            // ── Track settings + live column manager ──
            if(m.kind==="track-edit"&&d){const set=p=>setCareerDraft(v=>({...v,...p}));const t=career.tracks.find(x=>x.id===m.trackId);if(!t)return null;return(<div>
              <div style={lblMini}>Track name</div>
              <div style={{display:"flex",gap:10,marginBottom:16}}>
                <input value={d.icon} onChange={e=>set({icon:e.target.value.slice(0,2)})} style={{...inp,width:52,textAlign:"center",fontSize:18}}/>
                <input value={d.name} onChange={e=>set({name:e.target.value})} style={{...inp,flex:1}}/>
              </div>
              <div style={lblMini}>Columns</div>
              <div style={{fontSize:11,color:C.textDim,marginBottom:10,lineHeight:1.45}}>Rename, reorder, or retype any column. A <b style={{color:C.accent}}>Status</b> column powers your pipeline; <b style={{color:C.textSec}}>Date</b> columns power follow-ups.</div>
              {t.columns.map((col,i)=>(<div key={col.id} style={{display:"flex",gap:5,marginBottom:7,alignItems:"center"}}>
                <input value={col.label} onChange={e=>careerUpdColumn(t.id,col.id,{label:e.target.value})} placeholder="Column name" style={{...inp,flex:1,minWidth:0}}/>
                <select value={col.type} onChange={e=>careerUpdColumn(t.id,col.id,{type:e.target.value,...(e.target.value==="status"?{role:"status"}:{})})} style={{...inp,width:78,boxSizing:"border-box",appearance:"auto",WebkitAppearance:"menulist",fontSize:11,padding:"9px 5px"}}><option value="text">Text</option><option value="date">Date</option><option value="status">Status</option></select>
                <button onClick={()=>careerMoveColumn(t.id,col.id,-1)} disabled={i===0} style={{...btnG,padding:"0 8px",opacity:i===0?0.35:1}}>↑</button>
                <button onClick={()=>careerMoveColumn(t.id,col.id,1)} disabled={i===t.columns.length-1} style={{...btnG,padding:"0 8px",opacity:i===t.columns.length-1?0.35:1}}>↓</button>
                <button onClick={()=>careerDelColumn(t.id,col.id)} style={{...btnG,padding:"0 10px",color:C.red}}>✕</button>
              </div>))}
              <button onClick={()=>careerAddColumn(t.id)} style={{...btnG,width:"100%",fontSize:11,marginBottom:18}}>+ Add column</button>
              <div style={lblMini}>Status options</div>
              {d.statuses.map((s,i)=>(<div key={i} style={{display:"flex",gap:8,marginBottom:7,alignItems:"center"}}><span style={{width:10,height:10,borderRadius:"50%",background:careerStatusColor(s),flexShrink:0}}/><input value={s} onChange={e=>set({statuses:d.statuses.map((x,j)=>j===i?e.target.value:x)})} style={{...inp,flex:1}}/><button onClick={()=>set({statuses:d.statuses.filter((_,j)=>j!==i)})} style={{...btnG,padding:"0 14px",color:C.red}}>✕</button></div>))}
              <button onClick={()=>set({statuses:[...d.statuses,""]})} style={{...btnG,width:"100%",fontSize:11,marginBottom:18}}>+ Add status</button>
              <button onClick={()=>{careerUpdTrack(m.trackId,{name:d.name,icon:d.icon,statuses:d.statuses.filter(x=>x.trim())});setCareerModal(null);}} style={{...btnB,width:"100%"}}>Done</button>
              <div style={{display:"flex",gap:8,marginTop:8}}>
                <button onClick={()=>{careerUpdTrack(m.trackId,{archived:true});setCareerModal(null);}} style={{...btnG,flex:1}}>Archive</button>
                <button onClick={()=>{if(d.confirmDel){careerDelTrack(m.trackId);setCareerModal(null);}else set({confirmDel:true});}} style={{...btnG,flex:1,color:C.red,borderColor:d.confirmDel?C.red:C.hairline,background:d.confirmDel?C.red+"14":C.surfaceHi,fontWeight:d.confirmDel?800:600}}>{d.confirmDel?"Tap to confirm delete":"Delete"}</button>
              </div>
              {d.confirmDel&&<div style={{fontSize:10.5,color:C.textDim,textAlign:"center",marginTop:7}}>Permanently removes this track and all {(career.tracks.find(x=>x.id===m.trackId)||{}).records?.length||0} contacts. Archive instead to just hide it.</div>}
            </div>);}
            // ── Career goal form ──
            if(m.kind==="goal"&&d){const set=p=>setCareerDraft(v=>({...v,...p}));const setMs=(i,p)=>set({milestones:d.milestones.map((x,j)=>j===i?{...x,...p}:x)});return(<div>
              <div style={lblMini}>Objective</div>
              <input value={d.title} onChange={e=>set({title:e.target.value})} placeholder="e.g. Secure a Private Wealth Management role" style={{...inp,marginBottom:14,fontFamily:FN.h,fontStyle:"italic"}} autoFocus/>
              <div style={{display:"flex",gap:10,marginBottom:14}}>
                <div style={{flex:1,minWidth:0}}><div style={lblMini}>Target date</div><input type="date" value={d.targetDate} onChange={e=>set({targetDate:e.target.value})} style={{...inp,width:"100%",boxSizing:"border-box"}}/></div>
                <div style={{flex:1,minWidth:0}}><div style={lblMini}>Linked track</div><select value={d.trackId||""} onChange={e=>set({trackId:e.target.value||null})} style={{...inp,width:"100%",boxSizing:"border-box",appearance:"auto",WebkitAppearance:"menulist"}}><option value="">None</option>{career.tracks.filter(t=>!t.archived).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
              </div>
              <div style={lblMini}>Milestones</div>
              <div style={{fontSize:11,color:C.textDim,marginBottom:10,lineHeight:1.45}}>Give a milestone a metric and it fills in automatically from the linked track's activity.</div>
              {d.milestones.map((ms,i)=>(<div key={i} style={{padding:"11px 12px",marginBottom:8,borderRadius:11,background:C.surfaceDim,border:`1px solid ${C.hairline}`}}>
                <div style={{display:"flex",gap:8,marginBottom:8}}><input value={ms.text} onChange={e=>setMs(i,{text:e.target.value})} placeholder={`Milestone ${i+1}`} style={{...inp,flex:1}}/><button onClick={()=>set({milestones:d.milestones.filter((_,j)=>j!==i)})} style={{...btnG,padding:"0 12px",color:C.red}}>✕</button></div>
                <div style={{display:"flex",gap:8}}>
                  <select value={ms.metric||""} onChange={e=>setMs(i,{metric:e.target.value||null,target:e.target.value?(ms.target||5):0,done:false})} style={{...inp,flex:1,minWidth:0,boxSizing:"border-box",appearance:"auto",WebkitAppearance:"menulist",fontSize:12,padding:"9px 10px"}}><option value="">Manual (check off)</option>{CAREER_METRICS.map(mt=><option key={mt.k} value={mt.k}>{mt.label}</option>)}</select>
                  {ms.metric&&<input type="number" value={ms.target||""} onChange={e=>setMs(i,{target:parseInt(e.target.value)||0})} placeholder="Target" style={{...inp,width:90,boxSizing:"border-box",fontSize:12,padding:"9px 10px"}}/>}
                </div>
              </div>))}
              <button onClick={()=>set({milestones:[...d.milestones,{id:uid(),text:"",done:false,metric:null,target:0}]})} style={{...btnG,width:"100%",fontSize:11,marginBottom:16}}>+ Add milestone</button>
              <button onClick={()=>{const payload={title:d.title,targetDate:d.targetDate,trackId:d.trackId,milestones:d.milestones.filter(x=>x.text.trim()||x.metric)};if(m.mode==="new")careerAddGoal(payload);else careerUpdGoal(m.goal.id,payload);setCareerModal(null);}} disabled={!d.title.trim()} style={{...btnB,width:"100%",opacity:d.title.trim()?1:0.4}}>{m.mode==="new"?"Create Goal":"Save"}</button>
              {m.mode==="edit"&&<button onClick={()=>{careerDelGoal(m.goal.id);setCareerModal(null);}} style={{...btnG,width:"100%",marginTop:8,color:C.red,borderColor:(C.red+"55")}}>Delete goal</button>}
            </div>);}
            return null;
          })()}
        </Overlay>

        {/* Transient confirmation pill (export / drag) */}
        {careerToast&&<div style={{position:"fixed",left:"50%",bottom:96,transform:"translateX(-50%)",zIndex:400,background:C.text,color:C.bg,fontSize:12.5,fontWeight:700,fontFamily:FN.b,padding:"10px 18px",borderRadius:999,boxShadow:"0 8px 24px rgba(0,0,0,0.3)",pointerEvents:"none",animation:"slideUp 0.2s ease",maxWidth:"86vw",textAlign:"center"}}>{careerToast}</div>}
        {/* Floating card that follows the finger while dragging between pipeline stages */}
        {dragRec&&<div style={{position:"fixed",inset:0,zIndex:300,touchAction:"none",cursor:"grabbing"}}>
          <div style={{position:"absolute",left:dragPos.x-((dragInfo.current&&dragInfo.current.offX)||20),top:dragPos.y-((dragInfo.current&&dragInfo.current.offY)||18),width:dragRec.w||170,background:C.surface,border:`1px solid ${C.hairline}`,borderLeft:`3px solid ${dragRec.clr}`,borderRadius:10,padding:"10px 11px",boxShadow:"0 16px 38px rgba(0,0,0,0.5)",transform:"scale(1.05) rotate(-1.5deg)",pointerEvents:"none"}}>
            <div style={{fontSize:13,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{dragRec.name||"Unnamed"}</div>
            {dragRec.company&&<div style={{fontSize:11,color:C.textSec,fontWeight:600,marginTop:3,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{dragRec.company}</div>}
            {dragRec.role&&<div style={{fontSize:10,color:C.textDim,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{dragRec.role}</div>}
          </div>
        </div>}

        {tab==="diet"&&<div className="tab-content">
          {/* ═══ DIET HEADER ═══ */}
          <div style={{display:"flex",alignItems:"flex-end",justifyContent:"space-between",marginBottom:14}}>
            <div style={{fontSize:23,fontWeight:800,fontFamily:FN.h,color:C.text,letterSpacing:"-0.01em"}}>Diet</div>
            <div style={{display:"flex",gap:8}}>
              <button className="press" title="Food Library" onClick={()=>{setLibModal({meal:null});setLibBottom("library");setLibSearch("");}} style={{width:38,height:38,borderRadius:10,background:C.surface,border:`1px solid ${C.hairline}`,color:C.accent,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
              </button>
            </div>
          </div>
          {/* internal Today / Analytics tabs */}
          <div style={{display:"flex",gap:8,marginBottom:18,background:C.surfaceDim,borderRadius:12,padding:4,border:`1px solid ${C.hairline}`}}>
            {[{k:"today",l:"Today"},{k:"analytics",l:"Analytics"}].map(p=>{const on=dietPane===p.k;return(<button key={p.k} onClick={()=>setDietPane(p.k)} className="press" style={{flex:1,padding:"10px 0",borderRadius:9,border:"none",background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:12.5,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.05em",transition:"all 0.2s ease"}}>{p.l}</button>);})}
          </div>

          {/* ══════════════ TODAY PANE ══════════════ */}
          {dietPane==="today"&&(()=>{
            const today=dk(new Date());const isToday=dietDate===today;const sel=pd(dietDate);
            const stepDay=(delta)=>{const d=pd(dietDate);d.setDate(d.getDate()+delta);const nk=dk(d);if(nk>today)return;setDietDate(nk);};
            const days=[];{const base=new Date();base.setHours(0,0,0,0);for(let i=59;i>=0;i--){const d=new Date(base);d.setDate(d.getDate()-i);days.push(d);}}
            const WD=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
            return(<div key="d-today" className="d-pane">
              {/* date header + chevrons */}
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
                <button className="press" onClick={()=>stepDay(-1)} style={{background:"transparent",border:"none",color:C.textSec,fontSize:24,lineHeight:1,cursor:"pointer",padding:"0 6px"}}>‹</button>
                <div style={{textAlign:"center"}}>
                  <div style={{fontSize:14.5,fontWeight:800,color:C.text,fontFamily:FN.h}}>{isToday?"Today":sel.toLocaleDateString(undefined,{weekday:"long"})}</div>
                  <div style={{fontSize:11,color:C.textDim,fontWeight:600,fontFamily:FN.m}}>{sel.toLocaleDateString(undefined,{month:"long",day:"numeric",year:"numeric"})}</div>
                </div>
                <button className="press" onClick={()=>stepDay(1)} disabled={isToday} style={{background:"transparent",border:"none",color:isToday?C.hairline:C.textSec,fontSize:24,lineHeight:1,cursor:isToday?"default":"pointer",padding:"0 6px"}}>›</button>
              </div>
              {/* scrollable day strip */}
              <div ref={el=>{if(el&&!el._diInit){el._diInit=1;el.scrollLeft=el.scrollWidth;}}} className="hide-scroll" style={{display:"flex",gap:5,overflowX:"auto",padding:"2px 0 10px"}}>
                {days.map(d=>{const kk=dk(d);const on=kk===dietDate;const td=kk===today;return(
                  <button key={kk} onClick={()=>setDietDate(kk)} className="press" style={{flex:"0 0 auto",width:44,padding:"7px 0",borderRadius:11,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:C.surface,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
                    <span style={{fontSize:9,fontWeight:700,color:on?C.btnText:C.textDim,fontFamily:FN.b,textTransform:"uppercase"}}>{WD[d.getDay()]}</span>
                    <span style={{fontSize:15,fontWeight:800,color:on?C.btnText:C.text,fontFamily:FN.h,lineHeight:1}}>{d.getDate()}</span>
                    <span style={{width:4,height:4,borderRadius:"50%",background:td?(on?C.btnText:C.accent):"transparent"}}/>
                  </button>);})}
              </div>

              {/* ── nutrition dashboard (horizontal scroll) ── */}
              <div className="hide-scroll" style={{display:"flex",gap:10,overflowX:"auto",padding:"2px 0 4px",marginBottom:16}}>
                {dietDashVars.length===0&&<div style={{flex:1,padding:"20px 16px",textAlign:"center",color:C.textDim,fontSize:12,border:`1px dashed ${C.hairline}`,borderRadius:14}}>No metrics selected — tap the gear to choose what to track.</div>}
                {dietDashVars.map(id=>{const n=NUT_BY_ID[id];if(!n)return null;const cons=dietDayTotals[id]||0;const tgt=dietTargets[id];const has=tgt>0;const pct=has?Math.min(100,Math.round(cons/tgt*100)):0;const left=has?tgt-cons:0;return(
                  <div key={id} style={{flex:"0 0 auto",width:152,background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:15,padding:"13px 14px"}}>
                    <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:9}}>{nutBadge(id,24)}<span style={{fontSize:12,fontWeight:700,color:C.text,fontFamily:FN.b,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{n.name}</span></div>
                    <div style={{display:"flex",alignItems:"baseline",gap:4,marginBottom:3}}><span style={{fontSize:22,fontWeight:800,color:n.color,fontFamily:FN.h,lineHeight:1}}>{nutFmt(id,cons)||"0"}</span><span style={{fontSize:10,color:C.textDim,fontWeight:700}}>{n.unit}</span></div>
                    {has?<>
                      <div style={{fontSize:9.5,color:C.textDim,fontWeight:600,marginBottom:7,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{left>=0?`${nutFmt(id,left)} ${n.unit} left`:`${nutFmt(id,-left)} over`} · {pct}%</div>
                      <div style={{height:4,borderRadius:3,background:C.surfaceDim,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:n.color,borderRadius:3,transition:"width 0.3s ease"}}/></div>
                    </>:<div style={{fontSize:9.5,color:C.textDim,fontWeight:600,marginTop:4}}>No target</div>}
                  </div>);})}
                <button className="press" onClick={()=>{setDietVarPicker(true);setDietVarSearch("");}} title="Customize metrics" style={{flex:"0 0 auto",width:52,background:C.surfaceDim,border:`1px dashed ${C.hairline}`,borderRadius:15,color:C.textDim,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                </button>
              </div>

              {/* ── meal sections ── */}
              {DIET_MEALS.map(m=>{const items=dietDayByMeal[m.k];const mcal=items.reduce((s,e)=>s+entryTotal(e,"calories"),0);return(
                <div key={m.k} style={{marginBottom:12,background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:15,overflow:"hidden"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 15px 10px"}}>
                    <span style={{fontSize:15.5,fontWeight:800,color:C.text,fontFamily:FN.h}}>{m.l}</span>
                    {mcal>0&&<span style={{fontSize:11,color:C.textDim,fontWeight:700,fontFamily:FN.m}}>{Math.round(mcal)} kcal</span>}
                  </div>
                  {items.map(e=>{const grams=Math.round((e.servingGrams||0)*(+e.qty||0));return(
                    <div key={e.id} onClick={()=>setLogDetail({resolved:{id:e.srcId,kind:e.srcKind,name:e.name,brand:e.brand,servingGrams:e.servingGrams,servingLabel:e.servingLabel,nutr:e.nutr},meal:e.meal,editId:e.id,qty:e.qty})} className="press" style={{display:"flex",alignItems:"center",gap:10,padding:"10px 15px",borderTop:`1px solid ${C.hairline}`,cursor:"pointer"}}>
                      {illoEl(e.illo||illoKey(e.name),30)}
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:13.5,fontWeight:600,color:C.text,fontFamily:FN.b,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{e.name}{e.brand?<span style={{color:C.textDim,fontWeight:500}}> · {e.brand}</span>:null}</div>
                        <div style={{fontSize:10.5,color:C.textDim,fontWeight:600,fontFamily:FN.m,marginTop:2}}>{(+e.qty||0)===1?"1 serving":`${(+e.qty||0)} × ${e.servingLabel}`}{grams>0?` · ${grams} g`:""}</div>
                      </div>
                      <div style={{display:"flex",gap:8,alignItems:"center",flexShrink:0}}>
                        <span style={{fontSize:13,fontWeight:800,color:NUT_BY_ID.calories.color,fontFamily:FN.h}}>{Math.round(entryTotal(e,"calories"))}</span>
                        <span style={{fontSize:9,color:C.textDim,fontWeight:700}}>kcal</span>
                        <button onClick={ev=>{ev.stopPropagation();dietDelEntry(e.id);}} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:16,padding:"0 2px",lineHeight:1}}>×</button>
                      </div>
                    </div>);})}
                  <button className="press" onClick={()=>{setLibModal({meal:m.k});setLibBottom("add");setLibSearch("");}} style={{display:"flex",alignItems:"center",gap:7,width:"100%",padding:"11px 15px",background:"transparent",border:"none",borderTop:`1px solid ${C.hairline}`,color:C.accent,fontSize:12.5,fontWeight:700,fontFamily:FN.b,cursor:"pointer"}}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg> Add Food
                  </button>
                </div>);})}
            </div>);})()}

          {/* ══════════════ ANALYTICS PANE ══════════════ */}
          {dietPane==="analytics"&&(()=>{
            const rangeL=DIET_RANGES.find(r=>r.w===dietAnalyticsRange);const first=pd(dietRangeKeys[dietRangeKeys.length-1]),last=pd(dietRangeKeys[0]);
            const fmtShort=d=>d.toLocaleDateString(undefined,{month:"short",day:"numeric"});
            return(<div key="d-an" className="d-pane">
              {/* range selector */}
              <div className="hide-scroll" style={{display:"flex",gap:7,overflowX:"auto",marginBottom:10,paddingBottom:2}}>
                {DIET_RANGES.map(r=>{const on=r.w===dietAnalyticsRange;return(<button key={r.w} onClick={()=>setDietAnalyticsRange(r.w)} className="press" style={{flex:"0 0 auto",padding:"8px 15px",borderRadius:20,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:11.5,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{r.l}</button>);})}
              </div>
              <div style={{fontSize:10.5,color:C.textDim,fontWeight:600,fontFamily:FN.m,marginBottom:16}}>{fmtShort(first)} – {fmtShort(last)} · averages from {dietLoggedDays} logged {dietLoggedDays===1?"day":"days"}</div>

              {/* up to 4 avg metric cards */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:18}}>
                {dietAnalyticsVars.map((id,i)=>{const n=NUT_BY_ID[id];if(!n)return null;const{avg,n:nd}=dietAvg(id);const tgt=dietTargets[id];return(
                  <div key={i} onClick={()=>setAnCardCfg(i)} className="press" style={{background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:15,padding:"14px 15px",cursor:"pointer",position:"relative"}}>
                    <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:10}}>{nutBadge(id,22)}<span style={{fontSize:11,fontWeight:700,color:C.textSec,fontFamily:FN.b,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{n.name}</span></div>
                    <div style={{display:"flex",alignItems:"baseline",gap:4}}><span style={{fontSize:25,fontWeight:800,color:C.text,fontFamily:FN.h,lineHeight:1}}>{avg===null?"—":nutFmt(id,avg)}</span><span style={{fontSize:11,color:C.textDim,fontWeight:700}}>{n.unit}</span></div>
                    <div style={{fontSize:9.5,color:C.textDim,fontWeight:600,marginTop:6}}>avg/day · {nd} {nd===1?"day":"days"}{tgt>0&&avg!==null?` · goal ${nutFmt(id,tgt)}`:""}</div>
                  </div>);})}
                {dietAnalyticsVars.length<4&&<button onClick={()=>setAnCardCfg("new")} className="press" style={{background:C.surfaceDim,border:`1px dashed ${C.hairline}`,borderRadius:15,padding:"14px 15px",color:C.textDim,cursor:"pointer",fontSize:12,fontWeight:700,fontFamily:FN.b,minHeight:92,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>+ Add metric</button>}
              </div>

              {/* trend chart */}
              <div style={{background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:15,padding:"15px 14px 10px",marginBottom:18}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{fontSize:12.5,fontWeight:800,color:C.text,fontFamily:FN.b}}>Daily Trend</span>
                  <button onClick={()=>setDietTrendPick(true)} className="press" style={{display:"flex",alignItems:"center",gap:6,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:9,padding:"6px 10px",cursor:"pointer"}}>{nutBadge(dietTrendVar,18)}<span style={{fontSize:11.5,fontWeight:700,color:C.text,fontFamily:FN.b}}>{nutName(dietTrendVar)}</span><span style={{color:C.textDim,fontSize:10}}>▾</span></button>
                </div>
                <div style={{fontSize:10,color:C.textDim,fontWeight:600,marginBottom:10}}>{nutUnit(dietTrendVar)} per day</div>
                <ResponsiveContainer width="100%" height={190}>
                  <LineChart data={dietTrendSeries} margin={{top:8,right:8,left:-14,bottom:0}}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.hairline} vertical={false}/>
                    <XAxis dataKey="day" tick={{fontSize:9,fill:C.textDim}} interval={Math.max(0,Math.floor(dietTrendSeries.length/7))} axisLine={{stroke:C.hairline}} tickLine={false}/>
                    <YAxis domain={[0,Math.ceil((dietTrendMax||10)*1.15)]} tick={{fontSize:9,fill:C.textDim}} axisLine={false} tickLine={false} width={38}/>
                    <Tooltip contentStyle={{background:C.surfaceHi,border:`1px solid ${C.hairline}`,borderRadius:10,fontSize:11,color:C.text}} labelStyle={{color:C.textDim}} formatter={v=>[`${nutFmt(dietTrendVar,v)} ${nutUnit(dietTrendVar)}`,nutName(dietTrendVar)]}/>
                    {dietTargets[dietTrendVar]>0&&<ReferenceLine y={dietTargets[dietTrendVar]} stroke={C.accent} strokeDasharray="4 4" strokeOpacity={0.7}/>}
                    <Line type="monotone" dataKey="v" stroke={nutColor(dietTrendVar)} strokeWidth={2.4} dot={{r:2.5,fill:nutColor(dietTrendVar)}} activeDot={{r:5}} connectNulls={false}/>
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* progress toward targets */}
              {(()=>{const rows=dietDashVars.filter(id=>dietTargets[id]>0);if(!rows.length)return null;return(
                <div style={{background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:15,padding:"15px 15px 7px",marginBottom:18}}>
                  <div style={{fontSize:12.5,fontWeight:800,color:C.text,fontFamily:FN.b,marginBottom:12}}>Average vs Target</div>
                  {rows.map(id=>{const n=NUT_BY_ID[id];const{avg}=dietAvg(id);const tgt=dietTargets[id];const pct=avg===null?0:Math.min(100,Math.round(avg/tgt*100));return(
                    <div key={id} style={{marginBottom:11}}>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}><span style={{fontSize:11,fontWeight:700,color:C.textSec,fontFamily:FN.b}}>{n.name}</span><span style={{fontSize:10.5,fontWeight:700,color:C.textDim,fontFamily:FN.m}}>{avg===null?"—":nutFmt(id,avg)} / {nutFmt(id,tgt)} {n.unit}</span></div>
                      <div style={{height:5,borderRadius:3,background:C.surfaceDim,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:n.color,borderRadius:3}}/></div>
                    </div>);})}
                </div>);})()}

              <button className="press" onClick={()=>{setLibModal({meal:null});setLibBottom("library");setLibSearch("");}} style={{...btnG,width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginBottom:6}}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg> Open Food Library
              </button>
              <button className="press" onClick={()=>setShowDietTargets(true)} style={{...btnG,width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>Edit Daily Targets</button>
            </div>);})()}

          {/* ═══════════ FOOD LIBRARY SHEET ═══════════ */}
          {libModal&&(()=>{const meal=libModal.meal;const mealL=meal?(DIET_MEALS.find(x=>x.k===meal)||{}).l:"Food Library";
            const openLog=f=>{const r=resolveFood(f,foodLib);if(meal)setLogDetail({resolved:r,meal,qty:1});else setFoodEditor(f.kind==="recipe"?makeRecipeDraft(f):makeFoodDraft(f));};
            const mealFav=meal?dietMealFoods(meal):[];
            const waters=[{l:"8 oz",ml:237},{l:"12 oz",ml:355},{l:"16 oz",ml:473},{l:"24 oz",ml:710}];
            return(<div style={{position:"fixed",inset:0,zIndex:500,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={()=>setLibModal(null)}>
              <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(5,8,16,0.72)",backdropFilter:"blur(8px)"}}/>
              <div onClick={e=>e.stopPropagation()} className="d-sheet" style={{position:"relative",background:C.bg,width:"100%",maxWidth:560,height:"90vh",borderTopLeftRadius:22,borderTopRightRadius:22,border:`1px solid ${C.hairline}`,borderBottom:"none",display:"flex",flexDirection:"column",overflow:"hidden"}}>
                {/* header */}
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 18px 12px"}}>
                  <span style={{fontSize:16,fontWeight:800,color:C.text,fontFamily:FN.h}}>{meal?`Log ${mealL}`:"Food Library"}</span>
                  <button className="press" onClick={()=>setLibModal(null)} style={{background:"transparent",border:"none",color:C.accent,fontSize:14,fontWeight:700,fontFamily:FN.b,cursor:"pointer"}}>Cancel</button>
                </div>
                {/* search */}
                <div style={{padding:"0 18px 12px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:9,background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:11,padding:"11px 13px"}}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.textDim} strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                    <input value={libSearch} onChange={e=>setLibSearch(e.target.value)} placeholder="Search for any food or brand" style={{flex:1,background:"transparent",border:"none",outline:"none",color:C.text,fontSize:14,fontFamily:FN.b}}/>
                    {libSearch&&<button onClick={()=>setLibSearch("")} style={{background:"transparent",border:"none",color:C.textDim,fontSize:16,cursor:"pointer"}}>×</button>}
                  </div>
                </div>
                {/* filter chips + quick New */}
                {libBottom!=="drinks"&&<div style={{display:"flex",alignItems:"center",gap:7,padding:"0 18px 12px"}}>
                  {[{k:"all",l:"All"},{k:"food",l:"Foods"},{k:"recipe",l:"Recipes"}].map(ff=>{const on=libFilter===ff.k;return(<button key={ff.k} className="press" onClick={()=>setLibFilter(ff.k)} style={{padding:"7px 13px",borderRadius:20,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:11,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{ff.l}</button>);})}
                  <div style={{flex:1}}/>
                  <button className="press" onClick={()=>{if(libFilter==="recipe")setFoodEditor(makeRecipeDraft());else setFoodCreateMenu({meal});}} style={{display:"flex",alignItems:"center",gap:5,padding:"7px 12px",borderRadius:20,border:"none",background:C.accentSoft,color:C.accent,fontSize:11,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>{libFilter==="recipe"?"Recipe":"New"}</button>
                </div>}
                {/* body */}
                <div className="hide-scroll" style={{flex:1,overflowY:"auto",padding:"0 18px 16px"}}>
                  {libBottom==="drinks"&&<div style={{marginBottom:16}}>
                    <div style={{fontSize:11,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",margin:"6px 0 10px"}}>Quick Water</div>
                    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{waters.map(w=>(<button key={w.ml} className="press" onClick={()=>{dietLogWater(w.ml,meal);setLibModal(null);}} style={{flex:"1 0 40%",padding:"13px 0",borderRadius:12,border:`1px solid ${C.hairline}`,background:C.surface,color:C.text,fontSize:13,fontWeight:700,fontFamily:FN.b,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:3}}><span style={{color:NUT_BY_ID.water.color,fontSize:15,fontWeight:800}}>{w.l}</span><span style={{fontSize:9.5,color:C.textDim}}>{w.ml} ml</span></button>))}</div>
                    <div style={{fontSize:11,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",margin:"18px 0 10px"}}>Beverages</div>
                  </div>}
                  {meal&&!libSearch&&libBottom!=="drinks"&&mealFav.length>0&&<div style={{marginBottom:18}}>
                    <div style={{fontSize:11,fontWeight:800,color:C.accent,textTransform:"uppercase",letterSpacing:"0.08em",margin:"6px 0 10px",display:"flex",alignItems:"center",gap:6}}><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.3 6.9.7-5.1 4.6 1.4 6.8L12 17.3 5.9 20.4l1.4-6.8L2.2 9l6.9-.7Z"/></svg>Your {mealL}</div>
                    <div className="hide-scroll" style={{display:"flex",gap:9,overflowX:"auto",paddingBottom:2}}>{mealFav.map(f=>(<button key={f.id} className="press" onClick={()=>openLog(f)} style={{flex:"0 0 auto",width:92,padding:"11px 8px",borderRadius:14,border:`1px solid ${C.hairline}`,background:C.surface,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:7,position:"relative"}}><span style={{position:"absolute",top:6,right:6,fontSize:8.5,fontWeight:800,color:C.accent,background:C.accentSoft,borderRadius:7,padding:"1px 5px"}}>×{f._count}</span>{illoEl(illoForFood(f),40)}<span style={{fontSize:10,fontWeight:600,color:C.text,fontFamily:FN.b,textAlign:"center",lineHeight:1.2,maxHeight:24,overflow:"hidden"}}>{f.name.length>18?f.name.slice(0,17)+"…":f.name}</span></button>))}</div>
                  </div>}
                  {libBottom!=="drinks"&&!libSearch&&dietRecentFoods.length>0&&<div style={{marginBottom:18}}>
                    <div style={{fontSize:11,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",margin:"6px 0 10px"}}>Recent</div>
                    <div className="hide-scroll" style={{display:"flex",gap:9,overflowX:"auto",paddingBottom:2}}>{dietRecentFoods.map(f=>(<button key={f.id} className="press" onClick={()=>openLog(f)} style={{flex:"0 0 auto",width:84,padding:"12px 8px",borderRadius:13,border:`1px solid ${C.hairline}`,background:C.surface,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:7}}>{illoEl(illoForFood(f),38)}<span style={{fontSize:10,fontWeight:600,color:C.text,fontFamily:FN.b,textAlign:"center",lineHeight:1.2,maxHeight:24,overflow:"hidden"}}>{f.name.length>16?f.name.slice(0,15)+"…":f.name}</span></button>))}</div>
                  </div>}
                  <div style={{fontSize:11,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",margin:"6px 0 10px"}}>{libSearch?"Results":libBottom==="library"?"All Foods & Recipes":libBottom==="drinks"?"":"Suggestions"}</div>
                  {dietLibMatches.length===0&&<div style={{textAlign:"center",color:C.textDim,fontSize:12.5,padding:"26px 10px"}}>{libSearch?`No matches for “${libSearch}”.`:libFilter==="recipe"?"No recipes yet.":libFilter==="food"?"No foods yet.":"Nothing here yet."}<div style={{marginTop:14,display:"flex",gap:8,justifyContent:"center"}}><button className="press" onClick={()=>setFoodEditor(makeFoodDraft())} style={{...btnG,fontSize:12,padding:"10px 16px"}}>+ New food</button><button className="press" onClick={()=>setFoodEditor(makeRecipeDraft())} style={{...btnB,fontSize:12,padding:"10px 16px"}}>+ New recipe</button></div></div>}
                  {dietLibMatches.map(f=>{const r=resolveFood(f,foodLib);const cal=Math.round((r.nutr.calories||0));return(
                    <div key={f.id} style={{display:"flex",alignItems:"center",gap:11,padding:"11px 2px",borderBottom:`1px solid ${C.hairline}`}}>
                      <div onClick={()=>openLog(f)} className="press" style={{flex:1,minWidth:0,cursor:"pointer",display:"flex",alignItems:"center",gap:11}}>
                        {illoEl(illoForFood(f),42)}
                        <div style={{flex:1,minWidth:0}}>
                        <div style={{display:"flex",alignItems:"center",gap:7}}><span style={{fontSize:13.5,fontWeight:600,color:C.text,fontFamily:FN.b,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{f.name}</span>{f.kind==="recipe"&&<span style={{fontSize:8.5,fontWeight:800,color:C.purple,background:C.purpleSoft,borderRadius:5,padding:"2px 5px",textTransform:"uppercase"}}>Recipe</span>}</div>
                        <div style={{fontSize:10.5,color:C.textDim,fontWeight:600,fontFamily:FN.m,marginTop:2}}>{r.servingLabel}{r.servingGrams?` · ${Math.round(r.servingGrams)} g`:""}{f.brand?` · ${f.brand}`:""}</div>
                        <div style={{display:"flex",gap:10,marginTop:5}}>{["calories","carbs","fat","protein"].map(k=>{const v=r.nutr[k];if(v===null||v===undefined)return null;return(<span key={k} style={{display:"inline-flex",alignItems:"center",gap:3,fontSize:10,fontWeight:700,color:C.textSec,fontFamily:FN.m}}><span style={{width:6,height:6,borderRadius:"50%",background:NUT_BY_ID[k].color}}/>{nutFmt(k,v)}{k==="calories"?"":"g"}</span>);})}</div>
                        </div>
                      </div>
                      <div style={{display:"flex",alignItems:"center",gap:1,flexShrink:0}}>
                        <button className="press" onClick={()=>setFoodEditor(f.kind==="recipe"?makeRecipeDraft(f):makeFoodDraft(f))} title="Edit" style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",padding:6,display:"flex"}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
                        <button className="press" onClick={()=>{const c=dietDuplicateFood(f.id);if(c)setFoodEditor(c.kind==="recipe"?makeRecipeDraft(c):makeFoodDraft(c));}} title="Duplicate" style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",padding:6,display:"flex"}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
                        <button className="press" onClick={()=>setDietConfirm({msg:`Delete “${f.name}”${f.kind==="recipe"?" recipe":""} from your library? Past log entries keep their data.`,label:"Delete",onYes:()=>dietDeleteFood(f.id)})} title="Delete" style={{background:"transparent",border:"none",color:C.red,cursor:"pointer",padding:6,opacity:0.85,display:"flex"}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button>
                      </div>
                    </div>);})}
                </div>
                {/* bottom bar */}
                <div style={{display:"flex",borderTop:`1px solid ${C.hairline}`,background:C.surface}}>
                  {[{k:"create",l:"Create",ic:<path d="M12 5v14M5 12h14"/>},{k:"library",l:"Library",ic:<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></>},{k:"drinks",l:"Drinks",ic:<><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4Z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></>}].map(b=>{const active=b.k!=="create"&&libBottom===b.k;return(
                    <button key={b.k} className="press" onClick={()=>{if(b.k==="create")setFoodCreateMenu({meal});else setLibBottom(active?"add":b.k);}} style={{flex:1,padding:"13px 0 15px",background:"transparent",border:"none",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:5,color:active?C.accent:C.textDim}}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{b.ic}</svg>
                      <span style={{fontSize:10,fontWeight:700,fontFamily:FN.b}}>{b.l}</span>
                    </button>);})}
                </div>
              </div>
            </div>);})()}

          {/* ═══════════ LOG DETAIL (serving / quantity chooser) ═══════════ */}
          {logDetail&&(()=>{const r=logDetail.resolved;const sg=r.servingGrams||0;const canG=sg>0;const mode=(logDetail.mode==="grams"&&canG)?"grams":"serving";
            const qty=+logDetail.qty||0;const grams=Math.round(sg*qty);
            const gStr=logDetail.g!==undefined?logDetail.g:(grams>0?String(grams):"");
            const curG=gStr===""?0:+gStr;
            const setServ=q=>setLogDetail(d=>({...d,qty:q===""?"":Math.max(0,Math.round((+q)*100)/100),g:undefined}));
            const setGrm=g=>setLogDetail(d=>({...d,g:g===""?"":g,qty:(g===""||sg<=0)?"":Math.max(0,Math.round(((+g)/sg)*1000)/1000)}));
            const toMode=m=>setLogDetail(d=>({...d,mode:m,g:m==="grams"?(Math.round(sg*(+d.qty||0))>0?String(Math.round(sg*(+d.qty||0))):""):undefined}));
            const seg=(m,l)=>{const on=mode===m;return(<button key={m} className="d-tap" onClick={()=>toMode(m)} style={{flex:1,padding:"8px 0",borderRadius:8,border:"none",background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:12,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{l}</button>);};
            return(<div style={{position:"fixed",inset:0,zIndex:560,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={()=>setLogDetail(null)}>
              <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(5,8,16,0.75)",backdropFilter:"blur(8px)"}}/>
              <div onClick={e=>e.stopPropagation()} className="d-sheet" style={{position:"relative",background:C.bg,width:"100%",maxWidth:460,borderTopLeftRadius:22,borderTopRightRadius:22,border:`1px solid ${C.hairline}`,padding:"20px 20px 24px"}}>
                <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:5}}>{illoEl(r.illo||illoKey(r.name),46)}<div style={{fontSize:17,fontWeight:800,color:C.text,fontFamily:FN.h,flex:1,minWidth:0,lineHeight:1.15}}>{r.name}</div></div>
                <div style={{fontSize:11.5,color:C.textDim,fontWeight:600,marginBottom:16}}>{r.servingLabel}{sg?` · ${Math.round(sg)} g per serving`:""}{r.brand?` · ${r.brand}`:""}</div>
                {/* serving / grams toggle */}
                {canG&&<div style={{display:"flex",gap:6,marginBottom:14,background:C.surfaceDim,borderRadius:11,padding:4,border:`1px solid ${C.hairline}`}}>{seg("serving","Servings")}{seg("grams","Grams")}</div>}
                {/* stepper */}
                <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:16}}>
                  <button className="press" onClick={()=>mode==="grams"?setGrm(String(Math.max(0,curG-10))):setServ(Math.max(0,qty-0.5))} style={{width:44,height:44,borderRadius:12,border:`1px solid ${C.hairline}`,background:C.surface,color:C.text,fontSize:22,cursor:"pointer"}}>−</button>
                  <div style={{flex:1,textAlign:"center"}}>
                    {mode==="grams"
                      ? <input type="number" inputMode="decimal" value={gStr} onChange={e=>setGrm(e.target.value)} style={{width:"100%",textAlign:"center",background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:12,padding:"10px 0",color:C.text,fontSize:22,fontWeight:800,fontFamily:FN.h,outline:"none"}}/>
                      : <input type="number" inputMode="decimal" value={logDetail.qty} onChange={e=>setServ(e.target.value)} style={{width:"100%",textAlign:"center",background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:12,padding:"10px 0",color:C.text,fontSize:22,fontWeight:800,fontFamily:FN.h,outline:"none"}}/>}
                    <div style={{fontSize:10,color:C.textDim,fontWeight:600,marginTop:4}}>{mode==="grams"?`grams · ${qty?Math.round(qty*100)/100:0} ${qty===1?"serving":"servings"}`:`servings${grams>0?` · ${grams} g total`:""}`}</div>
                  </div>
                  <button className="press" onClick={()=>mode==="grams"?setGrm(String(curG+10)):setServ(qty+0.5)} style={{width:44,height:44,borderRadius:12,border:`1px solid ${C.hairline}`,background:C.surface,color:C.text,fontSize:22,cursor:"pointer"}}>+</button>
                </div>
                {/* macro preview */}
                <div style={{display:"flex",gap:8,marginBottom:18}}>{["calories","protein","carbs","fat"].map(k=>{const v=r.nutr[k];const tot=(v===null||v===undefined?0:v)*qty;return(<div key={k} style={{flex:1,textAlign:"center",background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:11,padding:"10px 4px"}}><div style={{fontSize:16,fontWeight:800,color:NUT_BY_ID[k].color,fontFamily:FN.h}}>{v===null||v===undefined?"—":nutFmt(k,tot)}</div><div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",marginTop:2}}>{NUT_BY_ID[k].short}</div></div>);})}</div>
                <button className="press" onClick={()=>{const q=+logDetail.qty||0;if(q<=0){setLogDetail(null);return;}if(logDetail.editId)dietUpdEntry(logDetail.editId,{qty:q});else dietLogFood(r,logDetail.meal,q);setLogDetail(null);setLibModal(null);}} style={{...btnB,width:"100%"}}>{logDetail.editId?"Save changes":`Add to ${(DIET_MEALS.find(x=>x.k===logDetail.meal)||{}).l||"log"}`}</button>
                {logDetail.editId&&<button className="press" onClick={()=>{dietDelEntry(logDetail.editId);setLogDetail(null);}} style={{...btnG,width:"100%",marginTop:8,color:C.red,borderColor:C.red+"55"}}>Remove from log</button>}
              </div>
            </div>);})()}

          {/* ═══════════ FOOD / RECIPE EDITOR ═══════════ */}
          {foodEditor&&(()=>{const d=foodEditor;const set=patch=>setFoodEditor(f=>({...f,...patch}));
            const isRecipe=d.mode==="recipe";
            const toggleGroup=gi=>setFoodEditor(f=>({...f,expand:{...f.expand,[gi]:!(f.expand||{})[gi]}}));
            const setNutr=(id,val)=>setFoodEditor(f=>({...f,nutr:{...f.nutr,[id]:val}}));
            // recipe live preview
            const recipePrev=isRecipe?resolveFood({kind:"recipe",ingredients:d.ingredients,servings:d.servings,cookedWeight:d.cookedWeight,servingLabel:d.servingLabel,name:d.name},foodLib):null;
            const canSave=d.name.trim()&&(isRecipe?(d.ingredients||[]).some(i=>i.foodId&&+i.grams>0)&&+d.servings>0:+((d.serving||{}).grams)>0);
            const saveFood=()=>{
              let saved=null;
              if(isRecipe){const item={id:d.id||uid(),kind:"recipe",name:d.name.trim(),brand:d.brand.trim(),ingredients:(d.ingredients||[]).filter(i=>i.foodId&&+i.grams>0).map(i=>({foodId:i.foodId,grams:+i.grams})),servings:Math.max(1,+d.servings||1),cookedWeight:+d.cookedWeight>0?+d.cookedWeight:null,servingLabel:d.servingLabel||"serving",illo:illoKey(d.name,(d.ingredients||[]).map(i=>{const g=foodLib.find(x=>x.id===i.foodId);return g?g.name:"";}).join(" ")),createdAt:d.createdAt||Date.now()};dietSaveFood(item);saved=item;}
              else{const nutr={};Object.keys(d.nutr||{}).forEach(k=>{const raw=d.nutr[k];if(raw===""||raw===null||raw===undefined)return;const v=+raw;if(isNaN(v)||v<0)return;nutr[k]=v;});const item={id:d.id||uid(),kind:"food",name:d.name.trim(),brand:d.brand.trim(),category:d.category||"food",serving:{label:(d.serving.label||"").trim()||"serving",grams:+d.serving.grams},nutr,illo:illoKey(d.name),createdAt:d.createdAt||Date.now()};dietSaveFood(item);saved=item;}
              // Came from "Add Food" under a meal (scan or new) → jump straight to logging it there.
              if(saved&&d._meal){const r=resolveFood(saved,[...foodLib.filter(f=>f.id!==saved.id),saved]);setFoodEditor(null);setLogDetail({resolved:r,meal:d._meal,qty:1});return;}
              setFoodEditor(null);
            };
            return(<div style={{position:"fixed",inset:0,zIndex:580,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={()=>setFoodEditor(null)}>
              <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(5,8,16,0.75)",backdropFilter:"blur(8px)"}}/>
              <div onClick={e=>e.stopPropagation()} className="d-sheet" style={{position:"relative",background:C.bg,width:"100%",maxWidth:560,height:"92vh",borderTopLeftRadius:22,borderTopRightRadius:22,border:`1px solid ${C.hairline}`,display:"flex",flexDirection:"column",overflow:"hidden"}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 18px 12px",borderBottom:`1px solid ${C.hairline}`}}>
                  <button className="press" onClick={()=>setFoodEditor(null)} style={{background:"transparent",border:"none",color:C.textDim,fontSize:14,fontWeight:600,fontFamily:FN.b,cursor:"pointer"}}>Cancel</button>
                  <span style={{fontSize:14.5,fontWeight:800,color:C.text,fontFamily:FN.h}}>{d.id?"Edit":"Create"} {isRecipe?"Recipe":"Food"}</span>
                  <button className="press" onClick={saveFood} disabled={!canSave} style={{background:"transparent",border:"none",color:canSave?C.accent:C.textDim,fontSize:14,fontWeight:800,fontFamily:FN.b,cursor:canSave?"pointer":"default",opacity:canSave?1:0.5}}>Save</button>
                </div>
                <div className="hide-scroll" style={{flex:1,overflowY:"auto",padding:"16px 18px 24px"}}>
                  {!d.id&&<div style={{display:"flex",gap:8,marginBottom:18,background:C.surfaceDim,borderRadius:11,padding:4,border:`1px solid ${C.hairline}`}}>{[{k:"food",l:"Single Food"},{k:"recipe",l:"Recipe"}].map(t=>{const on=d.mode===t.k;return(<button key={t.k} className="press" onClick={()=>setFoodEditor(t.k==="recipe"?makeRecipeDraft():makeFoodDraft())} style={{flex:1,padding:"9px 0",borderRadius:8,border:"none",background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:12,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{t.l}</button>);})}</div>}
                  {d.scanImage&&<div style={{marginBottom:16,background:C.surface,border:`1px solid ${C.accentMed||C.hairline}`,borderRadius:12,padding:10}}>
                    <div style={{display:"flex",alignItems:"center",gap:11}}>
                      <img src={d.scanImage} alt="Scanned label" style={{width:54,height:54,borderRadius:9,objectFit:"cover",border:`1px solid ${C.hairline}`}}/>
                      <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:800,color:C.accent,fontFamily:FN.b,display:"flex",alignItems:"center",gap:5}}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z"/><circle cx="12" cy="13" r="3"/></svg>Scanned label</div><div style={{fontSize:10.5,color:C.textDim,fontWeight:500,marginTop:2,lineHeight:1.4}}>Recognized values are filled in below — review and correct anything before saving.</div></div>
                    </div>
                    {d.scanText?<details style={{marginTop:9}}><summary style={{fontSize:10.5,color:C.textDim,fontWeight:700,cursor:"pointer",outline:"none"}}>What the scan read</summary><pre style={{marginTop:7,maxHeight:120,overflow:"auto",fontSize:10,color:C.textSec,fontFamily:"ui-monospace,Menlo,monospace",whiteSpace:"pre-wrap",background:C.surfaceDim,borderRadius:8,padding:"8px 10px",lineHeight:1.4}}>{d.scanText}</pre></details>:null}
                  </div>}
                  {/* name + brand */}
                  <label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",display:"block",marginBottom:6}}>Name</label>
                  <input value={d.name} onChange={e=>set({name:e.target.value})} placeholder={isRecipe?"e.g. Chicken & Rice Bowl":"e.g. Grilled Chicken"} style={{...dietInp,marginBottom:12}}/>
                  <label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",display:"block",marginBottom:6}}>Brand <span style={{textTransform:"none",fontWeight:500}}>(optional)</span></label>
                  <input value={d.brand} onChange={e=>set({brand:e.target.value})} placeholder="Brand" style={{...dietInp,marginBottom:16}}/>

                  {isRecipe?<>
                    {/* ingredients */}
                    <div style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:8}}>Ingredients</div>
                    {(d.ingredients||[]).map((ing,i)=>{const f=foodLib.find(x=>x.id===ing.foodId);return(
                      <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                        <select value={ing.foodId} onChange={e=>{const v=e.target.value;setFoodEditor(ff=>({...ff,ingredients:ff.ingredients.map((x,xi)=>xi===i?{...x,foodId:v}:x)}));}} style={{...dietInp,flex:1,padding:"10px 10px"}}>
                          <option value="">Select food…</option>
                          {foodLib.filter(x=>x.kind!=="recipe").map(x=>(<option key={x.id} value={x.id}>{x.name}</option>))}
                        </select>
                        <input type="number" inputMode="decimal" value={ing.grams} onChange={e=>{const v=e.target.value;setFoodEditor(ff=>({...ff,ingredients:ff.ingredients.map((x,xi)=>xi===i?{...x,grams:v}:x)}));}} placeholder="g" style={{...dietInp,width:68,textAlign:"center",padding:"10px 6px"}}/>
                        <button className="press" onClick={()=>setFoodEditor(ff=>({...ff,ingredients:ff.ingredients.filter((_,xi)=>xi!==i)}))} style={{background:"transparent",border:"none",color:C.textDim,fontSize:18,cursor:"pointer"}}>×</button>
                      </div>);})}
                    <div style={{display:"flex",gap:8,marginBottom:16}}>
                      <button className="press" onClick={()=>setFoodEditor(ff=>({...ff,ingredients:[...(ff.ingredients||[]),{foodId:"",grams:""}]}))} style={{...btnG,flex:1,fontSize:12}}>+ Existing food</button>
                      <button className="press" onClick={()=>setIngEditor(makeIngDraft())} style={{...btnB,flex:1,fontSize:12}}>+ New ingredient</button>
                    </div>
                    <div style={{display:"flex",gap:10,marginBottom:8}}>
                      <div style={{flex:1}}><label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",display:"block",marginBottom:6}}>Servings</label><input type="number" inputMode="decimal" value={d.servings} onChange={e=>set({servings:e.target.value})} style={dietInp}/></div>
                      <div style={{flex:1}}><label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",display:"block",marginBottom:6}}>Cooked wt (g)</label><input type="number" inputMode="decimal" value={d.cookedWeight} onChange={e=>set({cookedWeight:e.target.value})} placeholder="optional" style={dietInp}/></div>
                    </div>
                    <div style={{fontSize:10,color:C.textDim,fontWeight:500,marginBottom:16,lineHeight:1.5}}>Nutrition is summed from the raw ingredients. Cooked weight (optional) sets the per-serving portion size — it never changes the totals.</div>
                    {recipePrev&&<div style={{background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:13,padding:"13px 15px"}}>
                      <div style={{fontSize:11,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:10}}>Per serving · {Math.round(recipePrev.servingGrams||0)} g</div>
                      <div style={{display:"flex",gap:8}}>{["calories","protein","carbs","fat"].map(k=>(<div key={k} style={{flex:1,textAlign:"center"}}><div style={{fontSize:17,fontWeight:800,color:NUT_BY_ID[k].color,fontFamily:FN.h}}>{nutFmt(k,recipePrev.nutr[k]||0)||"0"}</div><div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",marginTop:2}}>{NUT_BY_ID[k].short}</div></div>))}</div>
                    </div>}
                  </>:<>
                    {/* serving */}
                    <div style={{display:"flex",gap:10,marginBottom:18}}>
                      <div style={{flex:1.4}}><label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",display:"block",marginBottom:6}}>Serving name</label><input value={d.serving.label} onChange={e=>set({serving:{...d.serving,label:e.target.value}})} placeholder="1 cup, 2 pieces…" style={dietInp}/></div>
                      <div style={{flex:1}}><label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",display:"block",marginBottom:6}}>Weight (g)</label><input type="number" inputMode="decimal" value={d.serving.grams} onChange={e=>set({serving:{...d.serving,grams:e.target.value}})} placeholder="grams" style={{...dietInp,borderColor:(+d.serving.grams>0||d.serving.grams==="")?C.hairline:C.red}}/></div>
                    </div>
                    {/* nutrient groups (expandable) */}
                    {NUT_GROUPS.map((gname,gi)=>{const nuts=NUTRIENTS.filter(n=>n.group===gi);const open=(d.expand||{})[gi];const filled=nuts.filter(n=>{const v=(d.nutr||{})[n.id];return v!==""&&v!==null&&v!==undefined;}).length;return(
                      <div key={gi} style={{border:`1px solid ${C.hairline}`,borderRadius:12,marginBottom:10,overflow:"hidden"}}>
                        <button className="press" onClick={()=>toggleGroup(gi)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 14px",background:C.surface,border:"none",cursor:"pointer"}}>
                          <span style={{fontSize:12.5,fontWeight:800,color:C.text,fontFamily:FN.b}}>{gname}</span>
                          <span style={{display:"flex",alignItems:"center",gap:8}}>{filled>0&&<span style={{fontSize:9.5,fontWeight:800,color:C.accent,background:C.accentSoft,borderRadius:6,padding:"2px 7px"}}>{filled}</span>}<span style={{color:C.textDim,fontSize:12,transform:open?"rotate(180deg)":"none",transition:"transform 0.2s"}}>▾</span></span>
                        </button>
                        {open&&<div style={{padding:"4px 14px 14px",display:"grid",gridTemplateColumns:"1fr 1fr",gap:9}}>{nuts.map(n=>(
                          <div key={n.id}>
                            <label style={{display:"flex",alignItems:"center",gap:6,marginBottom:5}}>{nutBadge(n.id,20)}<span style={{fontSize:10.5,fontWeight:600,color:C.textSec,fontFamily:FN.b,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{n.name}</span></label>
                            <div style={{display:"flex",alignItems:"center",gap:5}}>
                              <input type="number" inputMode="decimal" value={(d.nutr||{})[n.id]??""} onChange={e=>setNutr(n.id,e.target.value)} placeholder="—" style={{...dietInp,padding:"9px 10px",fontSize:13}}/>
                              <span style={{fontSize:9.5,color:C.textDim,fontWeight:700,minWidth:26}}>{n.unit}</span>
                            </div>
                          </div>))}</div>}
                      </div>);})}
                    <div style={{fontSize:10,color:C.textDim,fontWeight:500,marginTop:6,lineHeight:1.5}}>Leave a field blank if unknown — blanks are treated as “not provided”, not zero. Enter 0 only when a value is genuinely zero.</div>
                  </>}
                  {d.id&&<div style={{display:"flex",gap:10,marginTop:22,paddingTop:18,borderTop:`1px solid ${C.hairline}`}}>
                    <button className="press" onClick={()=>{const c=dietDuplicateFood(d.id);if(c)setFoodEditor(c.kind==="recipe"?makeRecipeDraft(c):makeFoodDraft(c));}} style={{...btnG,flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:7}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Duplicate</button>
                    <button className="press" onClick={()=>setDietConfirm({msg:`Delete “${d.name||"this item"}”${isRecipe?" recipe":""}? This can't be undone. Past log entries keep their data.`,label:"Delete",onYes:()=>{dietDeleteFood(d.id);setFoodEditor(null);}})} style={{...btnG,flex:1,color:C.red,borderColor:C.red+"55",display:"flex",alignItems:"center",justifyContent:"center",gap:7}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>Delete</button>
                  </div>}
                </div>
              </div>
            </div>);})()}

          {/* ═══════════ CREATE CHOOSER: New Food / New Recipe → Manual / Scan ═══════════ */}
          {foodCreateMenu&&(()=>{const menu=foodCreateMenu;const step=menu.step||"root";
            const Opt=({onClick,icon,title,sub,accent})=>(<button className="press" onClick={onClick} style={{display:"flex",alignItems:"center",gap:14,width:"100%",textAlign:"left",padding:"16px 16px",borderRadius:15,border:`1px solid ${C.hairline}`,background:C.surface,cursor:"pointer",marginBottom:11}}><span style={{width:46,height:46,borderRadius:12,flexShrink:0,background:accent?C.accentSoft:C.surfaceDim,color:accent?C.accent:C.textSec,display:"flex",alignItems:"center",justifyContent:"center"}}>{icon}</span><span style={{flex:1,minWidth:0}}><span style={{display:"block",fontSize:14.5,fontWeight:800,color:C.text,fontFamily:FN.h}}>{title}</span><span style={{display:"block",fontSize:11.5,color:C.textDim,fontWeight:500,marginTop:2,lineHeight:1.35}}>{sub}</span></span><span style={{color:C.textDim,fontSize:18}}>›</span></button>);
            return(<div style={{position:"fixed",inset:0,zIndex:610,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={()=>setFoodCreateMenu(null)}>
              <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(5,8,16,0.75)",backdropFilter:"blur(8px)"}}/>
              <div onClick={e=>e.stopPropagation()} className="d-sheet" style={{position:"relative",background:C.bg,width:"100%",maxWidth:460,borderTopLeftRadius:22,borderTopRightRadius:22,border:`1px solid ${C.hairline}`,padding:"20px 20px 26px"}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
                  {step!=="root"&&<button className="press" onClick={()=>setFoodCreateMenu(m=>({...m,step:"root"}))} style={{background:"transparent",border:"none",color:C.accent,fontSize:20,cursor:"pointer",padding:0,lineHeight:1}}>‹</button>}
                  <span style={{fontSize:17,fontWeight:800,color:C.text,fontFamily:FN.h,flex:1}}>{step==="root"?"Add to library":"New Food"}</span>
                  <button className="press" onClick={()=>setFoodCreateMenu(null)} style={{background:"transparent",border:"none",color:C.textDim,fontSize:14,fontWeight:600,cursor:"pointer"}}>Cancel</button>
                </div>
                {step==="root"?<>
                  <Opt accent onClick={()=>setFoodCreateMenu(m=>({...m,step:"food"}))} title="New Food" sub="A single food or packaged item" icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2a2 2 0 0 0 2-2V2M5 2v20M19 2v20M13 11V2a4 4 0 0 1 4 4v5a4 4 0 0 1-4 0Z"/></svg>}/>
                  <Opt onClick={()=>{setFoodEditor({...makeRecipeDraft(),_meal:menu.meal});setFoodCreateMenu(null);}} title="New Recipe" sub="Combine several ingredients into one dish" icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0-6 6c0 2 1 3 1 4h10c0-1 1-2 1-4a6 6 0 0 0-6-6Z"/><path d="M7 17h10M8 21h8"/></svg>}/>
                </>:<>
                  <Opt accent onClick={()=>{setScanner({phase:"camera",meal:menu.meal,frame:{l:9,t:26,w:82,h:48},progress:0});setFoodCreateMenu(null);}} title="Scan Nutrition Label" sub="Point your camera at the Nutrition Facts panel and we'll fill in the values" icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg>}/>
                  <Opt onClick={()=>{setFoodEditor({...makeFoodDraft(),_meal:menu.meal});setFoodCreateMenu(null);}} title="Manual Input" sub="Type in the nutrition yourself" icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>}/>
                </>}
              </div>
            </div>);})()}

          {/* ═══════════ NUTRITION LABEL SCANNER ═══════════ */}
          {scanner&&(()=>{const ph=scanner.phase;const fr=scanner.frame||{l:9,t:26,w:82,h:48};
            const onFile=e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>scanRunOcr(String(rd.result),scanner.meal);rd.readAsDataURL(f);};
            const startDrag=(e,modeR)=>{e.preventDefault();e.stopPropagation();const box=scanBoxRef.current;if(!box)return;const rect=box.getBoundingClientRect();const sf={...fr};const sx=e.clientX,sy=e.clientY;
              const move=ev=>{const dx=(ev.clientX-sx)/rect.width*100,dy=(ev.clientY-sy)/rect.height*100;setScanner(s=>{if(!s)return s;const f={...sf};if(modeR){f.w=Math.min(100-sf.l,Math.max(28,sf.w+dx));f.h=Math.min(100-sf.t,Math.max(16,sf.h+dy));}else{f.l=Math.min(100-sf.w,Math.max(0,sf.l+dx));f.t=Math.min(100-sf.h,Math.max(0,sf.t+dy));}return{...s,frame:f};});};
              const up=()=>{window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);};window.addEventListener("pointermove",move);window.addEventListener("pointerup",up);};
            const capture=()=>{const v=scanVideoRef.current,box=scanBoxRef.current;if(!v||!box||!v.videoWidth){return;}const vw=v.videoWidth,vh=v.videoHeight,cw=box.clientWidth,ch=box.clientHeight;const scale=Math.max(cw/vw,ch/vh);const offX=(vw*scale-cw)/2,offY=(vh*scale-ch)/2;let sx=(cw*fr.l/100+offX)/scale,sy=(ch*fr.t/100+offY)/scale,sw=(cw*fr.w/100)/scale,sh=(ch*fr.h/100)/scale;sx=Math.max(0,Math.min(vw-1,sx));sy=Math.max(0,Math.min(vh-1,sy));sw=Math.min(vw-sx,sw);sh=Math.min(vh-sy,sh);const MAXW=2400,os=sw>MAXW?MAXW/sw:1;const cv=document.createElement("canvas");cv.width=Math.max(1,Math.round(sw*os));cv.height=Math.max(1,Math.round(sh*os));const cx=cv.getContext("2d");cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality="high";cx.drawImage(v,sx,sy,sw,sh,0,0,cv.width,cv.height);scanRunOcr(cv.toDataURL("image/jpeg",0.95),scanner.meal);};
            return(<div style={{position:"fixed",inset:0,zIndex:700,background:"#05070C",display:"flex",flexDirection:"column"}}>
              {ph==="camera"&&<>
                <div ref={scanBoxRef} style={{position:"relative",flex:1,overflow:"hidden",touchAction:"none"}}>
                  <video ref={scanVideoRef} autoPlay playsInline muted style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover"}}/>
                  {/* scan frame */}
                  <div onPointerDown={e=>startDrag(e,false)} style={{position:"absolute",left:`${fr.l}%`,top:`${fr.t}%`,width:`${fr.w}%`,height:`${fr.h}%`,border:`2px solid ${C.accent}`,borderRadius:12,boxShadow:"0 0 0 9999px rgba(0,0,0,0.58)",cursor:"move",touchAction:"none"}}>
                    <div style={{position:"absolute",top:-1,left:-1,width:18,height:18,borderTop:`3px solid ${C.accentBright||C.accent}`,borderLeft:`3px solid ${C.accentBright||C.accent}`,borderTopLeftRadius:12}}/>
                    <div style={{position:"absolute",top:-1,right:-1,width:18,height:18,borderTop:`3px solid ${C.accentBright||C.accent}`,borderRight:`3px solid ${C.accentBright||C.accent}`,borderTopRightRadius:12}}/>
                    <div style={{position:"absolute",bottom:-1,left:-1,width:18,height:18,borderBottom:`3px solid ${C.accentBright||C.accent}`,borderLeft:`3px solid ${C.accentBright||C.accent}`,borderBottomLeftRadius:12}}/>
                    <div onPointerDown={e=>startDrag(e,true)} style={{position:"absolute",bottom:-11,right:-11,width:28,height:28,borderRadius:"50%",background:C.accent,border:"3px solid #05070C",cursor:"nwse-resize",touchAction:"none",display:"flex",alignItems:"center",justifyContent:"center"}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#05140D" strokeWidth="3" strokeLinecap="round"><path d="M8 20h12M20 8v12"/></svg></div>
                  </div>
                  <div style={{position:"absolute",top:14,left:0,right:0,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 16px"}}>
                    <button className="press" onClick={()=>setScanner(null)} style={{background:"rgba(0,0,0,0.5)",border:"none",borderRadius:20,padding:"9px 15px",color:"#fff",fontSize:13,fontWeight:700,fontFamily:FN.b,cursor:"pointer"}}>Cancel</button>
                  </div>
                  <div style={{position:"absolute",top:60,left:0,right:0,textAlign:"center",padding:"0 24px"}}><span style={{background:"rgba(0,0,0,0.5)",color:"#fff",fontSize:12,fontWeight:600,padding:"7px 13px",borderRadius:20,fontFamily:FN.b}}>Fill the frame with the Nutrition Facts panel · hold steady, good light, avoid glare · drag to move, pull the corner to resize</span></div>
                </div>
                <div style={{padding:"18px 20px 26px",background:"#05070C",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                  <label className="press" style={{cursor:"pointer",color:"#9AA6B6",fontSize:11.5,fontWeight:700,fontFamily:FN.b,width:72,textAlign:"center"}}>Photo<input type="file" accept="image/*" onChange={onFile} style={{display:"none"}}/></label>
                  <button className="press" onClick={capture} style={{width:72,height:72,borderRadius:"50%",background:"#fff",border:`5px solid ${C.accent}`,cursor:"pointer",boxShadow:`0 0 20px ${C.accent}66`}}/>
                  <button className="press" onClick={()=>{setFoodEditor({...makeFoodDraft(),_meal:scanner.meal});setScanner(null);}} style={{background:"transparent",border:"none",color:"#9AA6B6",fontSize:11.5,fontWeight:700,fontFamily:FN.b,cursor:"pointer",width:72,textAlign:"center"}}>Type it</button>
                </div>
              </>}
              {ph==="nocam"&&<div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"30px 26px",textAlign:"center"}}>
                <div style={{width:64,height:64,borderRadius:18,background:C.surfaceDim,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:18,color:C.textDim}}><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z"/><circle cx="12" cy="13" r="3"/><path d="M2 2l20 20"/></svg></div>
                <div style={{fontSize:16,fontWeight:800,color:"#fff",fontFamily:FN.h,marginBottom:8}}>Camera unavailable</div>
                <div style={{fontSize:12.5,color:"#9AA6B6",fontWeight:500,marginBottom:24,maxWidth:300,lineHeight:1.5}}>{scanner.error?"We couldn't open the camera. You can upload a photo of the label instead, or enter it manually.":"You can upload a photo of the label instead, or enter it manually."}</div>
                <label className="press" style={{...btnB,cursor:"pointer",marginBottom:10,width:240,textAlign:"center"}}>Upload a photo<input type="file" accept="image/*" onChange={onFile} style={{display:"none"}}/></label>
                <button className="press" onClick={()=>{setFoodEditor({...makeFoodDraft(),_meal:scanner.meal});setScanner(null);}} style={{...btnG,width:240}}>Enter manually</button>
                <button className="press" onClick={()=>setScanner(null)} style={{background:"transparent",border:"none",color:"#6B7585",fontSize:12.5,fontWeight:600,marginTop:16,cursor:"pointer"}}>Cancel</button>
              </div>}
              {ph==="processing"&&<div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"30px 26px"}}>
                <div style={{position:"relative",width:"82%",maxWidth:320,borderRadius:16,overflow:"hidden",border:`1px solid rgba(255,255,255,0.12)`,marginBottom:26}}>
                  <img src={scanner.image} alt="" style={{width:"100%",display:"block",opacity:0.85}}/>
                  <div className="scan-line" style={{position:"absolute",left:"5%",right:"5%",height:3,background:`linear-gradient(90deg,transparent,${C.accent},transparent)`,boxShadow:`0 0 14px ${C.accent}`,borderRadius:2}}/>
                  <div style={{position:"absolute",inset:0,background:`linear-gradient(180deg,rgba(5,7,12,0.1),rgba(5,7,12,0.45))`}}/>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>{[0,1,2].map(i=>(<span key={i} className="scan-dot" style={{width:9,height:9,borderRadius:"50%",background:C.accent,animationDelay:`${i*0.18}s`}}/>))}</div>
                <div style={{fontSize:15,fontWeight:800,color:"#fff",fontFamily:FN.h}}>{scanner.statusMsg||"Reading the label…"}</div>
                <div style={{fontSize:12,color:"#9AA6B6",fontWeight:600,marginTop:6,fontFamily:FN.m,textAlign:"center",padding:"0 30px"}}>{scanner.progress?`${scanner.progress}%`:"Starting…"}</div>
                <div style={{width:"72%",maxWidth:260,height:5,borderRadius:3,background:"rgba(255,255,255,0.12)",overflow:"hidden",marginTop:12}}><div style={{height:"100%",width:`${scanner.progress||6}%`,background:C.accent,borderRadius:3,transition:"width 0.3s ease"}}/></div>
              </div>}
              {ph==="error"&&<div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"30px 26px",textAlign:"center"}}>
                {scanner.image&&<img src={scanner.image} alt="" style={{width:120,borderRadius:12,marginBottom:18,border:`1px solid rgba(255,255,255,0.12)`}}/>}
                <div style={{fontSize:16,fontWeight:800,color:"#fff",fontFamily:FN.h,marginBottom:8}}>Couldn't read the label</div>
                <div style={{fontSize:12.5,color:"#9AA6B6",fontWeight:500,marginBottom:24,maxWidth:300,lineHeight:1.5}}>{scanner.error||"The text wasn't clear enough."} You can try again or enter the values manually — your photo is kept either way.</div>
                <button className="press" onClick={()=>setScanner(s=>({...s,phase:"camera",error:""}))} style={{...btnB,width:240,marginBottom:10}}>Try again</button>
                <button className="press" onClick={()=>{setFoodEditor({...makeFoodDraft(),_meal:scanner.meal,scanImage:scanner.image,scanText:scanner.scanText||""});setScanner(null);}} style={{...btnG,width:240}}>Enter manually (keep photo)</button>
                <button className="press" onClick={()=>setScanner(null)} style={{background:"transparent",border:"none",color:"#6B7585",fontSize:12.5,fontWeight:600,marginTop:16,cursor:"pointer"}}>Cancel</button>
              </div>}
            </div>);})()}

          {/* ═══════════ INLINE NEW-INGREDIENT CREATOR (saves to global library, adds to recipe) ═══════════ */}
          {ingEditor&&(()=>{const d=ingEditor;const set=patch=>setIngEditor(f=>({...f,...patch}));
            const setNutr=(id,val)=>setIngEditor(f=>({...f,nutr:{...f.nutr,[id]:val}}));
            const toggleGroup=gi=>setIngEditor(f=>({...f,expand:{...f.expand,[gi]:!(f.expand||{})[gi]}}));
            const sg=+d.serving.grams;const dup=d.name.trim()?findFoodByIdentity(d.name,d.brand):null;
            const canAdd=d.name.trim()&&sg>0;
            const addIng=()=>{if(!canAdd)return;let foodId;
              if(dup){foodId=dup.id;}
              else{const nutr={};Object.keys(d.nutr||{}).forEach(k=>{const raw=d.nutr[k];if(raw===""||raw===null||raw===undefined)return;const v=+raw;if(isNaN(v)||v<0)return;nutr[k]=v;});const item={id:uid(),kind:"food",name:d.name.trim(),brand:d.brand.trim(),category:"food",serving:{label:(d.serving.label||"").trim()||"serving",grams:sg},nutr,illo:illoKey(d.name),createdAt:Date.now()};dietSaveFood(item);foodId=item.id;}
              const amt=+d.amount>0?+d.amount:sg;
              setFoodEditor(ff=>({...ff,ingredients:[...(ff.ingredients||[]),{foodId,grams:String(amt)}]}));
              setIngEditor(null);
            };
            return(<div style={{position:"fixed",inset:0,zIndex:600,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={()=>setIngEditor(null)}>
              <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(5,8,16,0.78)",backdropFilter:"blur(8px)"}}/>
              <div onClick={e=>e.stopPropagation()} className="d-sheet" style={{position:"relative",background:C.bg,width:"100%",maxWidth:560,height:"90vh",borderTopLeftRadius:22,borderTopRightRadius:22,border:`1px solid ${C.hairline}`,display:"flex",flexDirection:"column",overflow:"hidden"}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 18px 12px",borderBottom:`1px solid ${C.hairline}`}}>
                  <button className="press" onClick={()=>setIngEditor(null)} style={{background:"transparent",border:"none",color:C.textDim,fontSize:14,fontWeight:600,fontFamily:FN.b,cursor:"pointer"}}>Cancel</button>
                  <span style={{fontSize:14.5,fontWeight:800,color:C.text,fontFamily:FN.h}}>New Ingredient</span>
                  <button className="press" onClick={addIng} disabled={!canAdd} style={{background:"transparent",border:"none",color:canAdd?C.accent:C.textDim,fontSize:14,fontWeight:800,fontFamily:FN.b,cursor:canAdd?"pointer":"default",opacity:canAdd?1:0.5}}>Add</button>
                </div>
                <div className="hide-scroll" style={{flex:1,overflowY:"auto",padding:"16px 18px 24px"}}>
                  <div style={{fontSize:11,color:C.textDim,fontWeight:500,marginBottom:16,lineHeight:1.5}}>Create an ingredient on the fly — it's saved to your global food library and becomes searchable everywhere, not locked to this recipe.</div>
                  <label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",display:"block",marginBottom:6}}>Name</label>
                  <input value={d.name} onChange={e=>set({name:e.target.value})} placeholder="e.g. Feta Cheese" style={{...dietInp,marginBottom:dup?6:12}}/>
                  {dup&&<div style={{fontSize:10.5,color:C.gold||C.accent,fontWeight:600,marginBottom:12,display:"flex",alignItems:"center",gap:6}}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></svg>“{dup.name}” already exists — it'll be reused instead of duplicated.</div>}
                  <label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",display:"block",marginBottom:6}}>Brand <span style={{textTransform:"none",fontWeight:500}}>(optional)</span></label>
                  <input value={d.brand} onChange={e=>set({brand:e.target.value})} placeholder="Brand" style={{...dietInp,marginBottom:16}}/>
                  <div style={{display:"flex",gap:10,marginBottom:12}}>
                    <div style={{flex:1.4}}><label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",display:"block",marginBottom:6}}>Serving name</label><input value={d.serving.label} onChange={e=>set({serving:{...d.serving,label:e.target.value}})} placeholder="1 oz, 1 cup…" style={dietInp}/></div>
                    <div style={{flex:1}}><label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",display:"block",marginBottom:6}}>Weight (g)</label><input type="number" inputMode="decimal" value={d.serving.grams} onChange={e=>set({serving:{...d.serving,grams:e.target.value}})} placeholder="grams" style={{...dietInp,borderColor:(sg>0||d.serving.grams==="")?C.hairline:C.red}}/></div>
                  </div>
                  <div style={{marginBottom:18}}><label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",display:"block",marginBottom:6}}>Amount used in recipe (g) <span style={{textTransform:"none",fontWeight:500}}>— defaults to one serving</span></label><input type="number" inputMode="decimal" value={d.amount} onChange={e=>set({amount:e.target.value})} placeholder={sg>0?String(sg):"grams"} style={dietInp}/></div>
                  {dup?<div style={{background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:12,padding:"14px 15px",fontSize:12,color:C.textSec,fontFamily:FN.b,lineHeight:1.5}}>This matches a food already in your library, so its saved nutrition will be used. Clear the name or rename it to create a brand-new ingredient.</div>:<>
                  {NUT_GROUPS.map((gname,gi)=>{const nuts=NUTRIENTS.filter(n=>n.group===gi);const open=(d.expand||{})[gi];const filled=nuts.filter(n=>{const v=(d.nutr||{})[n.id];return v!==""&&v!==null&&v!==undefined;}).length;return(
                    <div key={gi} style={{border:`1px solid ${C.hairline}`,borderRadius:12,marginBottom:10,overflow:"hidden"}}>
                      <button className="press" onClick={()=>toggleGroup(gi)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 14px",background:C.surface,border:"none",cursor:"pointer"}}>
                        <span style={{fontSize:12.5,fontWeight:800,color:C.text,fontFamily:FN.b}}>{gname}</span>
                        <span style={{display:"flex",alignItems:"center",gap:8}}>{filled>0&&<span style={{fontSize:9.5,fontWeight:800,color:C.accent,background:C.accentSoft,borderRadius:6,padding:"2px 7px"}}>{filled}</span>}<span style={{color:C.textDim,fontSize:12,transform:open?"rotate(180deg)":"none",transition:"transform 0.2s"}}>▾</span></span>
                      </button>
                      {open&&<div style={{padding:"4px 14px 14px",display:"grid",gridTemplateColumns:"1fr 1fr",gap:9}}>{nuts.map(n=>(
                        <div key={n.id}>
                          <label style={{display:"flex",alignItems:"center",gap:6,marginBottom:5}}>{nutBadge(n.id,20)}<span style={{fontSize:10.5,fontWeight:600,color:C.textSec,fontFamily:FN.b,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{n.name}</span></label>
                          <div style={{display:"flex",alignItems:"center",gap:5}}>
                            <input type="number" inputMode="decimal" value={(d.nutr||{})[n.id]??""} onChange={e=>setNutr(n.id,e.target.value)} placeholder="—" style={{...dietInp,padding:"9px 10px",fontSize:13}}/>
                            <span style={{fontSize:9.5,color:C.textDim,fontWeight:700,minWidth:26}}>{n.unit}</span>
                          </div>
                        </div>))}</div>}
                    </div>);})}
                  </>}
                </div>
              </div>
            </div>);})()}

          {/* ═══════════ DASHBOARD VARIABLE PICKER ═══════════ */}
          <Overlay open={dietVarPicker} onClose={()=>setDietVarPicker(false)} title="Customize Dashboard" wide>
            <div style={{display:"flex",gap:9,marginBottom:14}}>
              <input value={dietVarSearch} onChange={e=>setDietVarSearch(e.target.value)} placeholder="Search nutrients…" style={{...dietInp,flex:1}}/>
              <button className="press" onClick={()=>setDietDashVars(NUTRIENTS.map(n=>n.id))} style={{...btnG,fontSize:11,whiteSpace:"nowrap"}}>All</button>
              <button className="press" onClick={()=>setDietDashVars([])} style={{...btnG,fontSize:11,whiteSpace:"nowrap"}}>None</button>
            </div>
            <div style={{maxHeight:"52vh",overflowY:"auto"}} className="hide-scroll">
              {NUT_GROUPS.map((gname,gi)=>{const q=dietVarSearch.trim().toLowerCase();const nuts=NUTRIENTS.filter(n=>n.group===gi&&(!q||n.name.toLowerCase().includes(q)));if(!nuts.length)return null;return(
                <div key={gi} style={{marginBottom:14}}>
                  <div style={{fontSize:10.5,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>{gname}</div>
                  {nuts.map(n=>{const on=dietDashVars.includes(n.id);return(
                    <div key={n.id} onClick={()=>setDietDashVars(prev=>on?prev.filter(x=>x!==n.id):[...prev,n.id])} className="press" style={{display:"flex",alignItems:"center",gap:11,padding:"9px 4px",cursor:"pointer",borderBottom:`1px solid ${C.hairline}`}}>
                      {nutBadge(n.id,26)}
                      <div style={{flex:1}}><div style={{fontSize:13,fontWeight:600,color:C.text,fontFamily:FN.b}}>{n.name}</div><div style={{fontSize:10,color:C.textDim,fontWeight:600}}>{n.unit}</div></div>
                      <div style={{width:22,height:22,borderRadius:6,border:on?"none":`2px solid ${C.textDim}`,background:on?C.accent:"transparent",display:"flex",alignItems:"center",justifyContent:"center"}}>{on&&<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.btnText} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>}</div>
                    </div>);})}
                </div>);})}
            </div>
          </Overlay>

          {/* ═══════════ ANALYTICS METRIC CONFIG ═══════════ */}
          <Overlay open={anCardCfg!==null} onClose={()=>setAnCardCfg(null)} title={anCardCfg==="new"?"Add Metric":"Change Metric"} wide>
            <div style={{maxHeight:"58vh",overflowY:"auto"}} className="hide-scroll">
              {NUT_GROUPS.map((gname,gi)=>{const nuts=NUTRIENTS.filter(n=>n.group===gi);return(
                <div key={gi} style={{marginBottom:12}}>
                  <div style={{fontSize:10.5,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>{gname}</div>
                  {nuts.map(n=>{const chosen=anCardCfg!=="new"&&dietAnalyticsVars[anCardCfg]===n.id;const used=dietAnalyticsVars.includes(n.id);return(
                    <div key={n.id} onClick={()=>{setDietAnalyticsVars(prev=>{if(anCardCfg==="new"){if(prev.length>=4||prev.includes(n.id))return prev;return[...prev,n.id];}const c=[...prev];c[anCardCfg]=n.id;return c;});setAnCardCfg(null);}} className="press" style={{display:"flex",alignItems:"center",gap:11,padding:"9px 4px",cursor:"pointer",borderBottom:`1px solid ${C.hairline}`,opacity:(anCardCfg==="new"&&used)?0.4:1}}>
                      {nutBadge(n.id,26)}<div style={{flex:1,fontSize:13,fontWeight:600,color:C.text,fontFamily:FN.b}}>{n.name}</div>{chosen&&<span style={{fontSize:10,color:C.accent,fontWeight:800}}>Current</span>}{anCardCfg==="new"&&used&&<span style={{fontSize:10,color:C.textDim,fontWeight:700}}>Added</span>}
                    </div>);})}
                </div>);})}
            </div>
            {anCardCfg!=="new"&&<button className="press" onClick={()=>{setDietAnalyticsVars(prev=>prev.filter((_,i)=>i!==anCardCfg));setAnCardCfg(null);}} style={{...btnG,width:"100%",marginTop:8,color:C.red,borderColor:C.red+"55"}}>Remove this metric</button>}
          </Overlay>

          {/* ═══════════ TREND VARIABLE PICKER ═══════════ */}
          <Overlay open={dietTrendPick} onClose={()=>setDietTrendPick(false)} title="Trend Variable" wide>
            <div style={{maxHeight:"62vh",overflowY:"auto"}} className="hide-scroll">
              {NUT_GROUPS.map((gname,gi)=>{const nuts=NUTRIENTS.filter(n=>n.group===gi);return(
                <div key={gi} style={{marginBottom:12}}>
                  <div style={{fontSize:10.5,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>{gname}</div>
                  {nuts.map(n=>{const on=dietTrendVar===n.id;return(<div key={n.id} onClick={()=>{setDietTrendVar(n.id);setDietTrendPick(false);}} className="press" style={{display:"flex",alignItems:"center",gap:11,padding:"9px 4px",cursor:"pointer",borderBottom:`1px solid ${C.hairline}`}}>{nutBadge(n.id,26)}<div style={{flex:1,fontSize:13,fontWeight:600,color:C.text,fontFamily:FN.b}}>{n.name}</div>{on&&<span style={{fontSize:10,color:C.accent,fontWeight:800}}>Shown</span>}</div>);})}
                </div>);})}
            </div>
          </Overlay>

          {/* ═══════════ DAILY TARGETS ═══════════ */}
          <Overlay open={showDietTargets} onClose={()=>setShowDietTargets(false)} title="Daily Targets" wide>
            <div style={{fontSize:11.5,color:C.textDim,fontWeight:500,marginBottom:16,lineHeight:1.5}}>Set the daily goals you want to track against. Blank = no target (the metric still logs, it just won't show progress). Changing a target never alters past entries.</div>
            <div style={{maxHeight:"56vh",overflowY:"auto"}} className="hide-scroll">
              {(()=>{const ids=Array.from(new Set([...dietDashVars,...Object.keys(dietTargets)]));ids.sort((a,b)=>NUTRIENTS.findIndex(n=>n.id===a)-NUTRIENTS.findIndex(n=>n.id===b));return ids.map(id=>{const n=NUT_BY_ID[id];if(!n)return null;return(
                <div key={id} style={{display:"flex",alignItems:"center",gap:11,padding:"8px 2px",borderBottom:`1px solid ${C.hairline}`}}>
                  {nutBadge(id,26)}<div style={{flex:1,fontSize:13,fontWeight:600,color:C.text,fontFamily:FN.b}}>{n.name}</div>
                  <input type="number" inputMode="decimal" value={dietTargets[id]??""} onChange={e=>{const v=e.target.value;setDietTargets(prev=>{const c={...prev};if(v==="")delete c[id];else c[id]=Math.max(0,+v||0);return c;});}} placeholder="—" style={{...dietInp,width:92,textAlign:"center",padding:"9px 8px"}}/>
                  <span style={{fontSize:10,color:C.textDim,fontWeight:700,minWidth:30}}>{n.unit}</span>
                </div>);});})()}
            </div>
            <div style={{marginTop:14}}>
              <label style={{fontSize:10.5,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",display:"block",marginBottom:7}}>Add another target</label>
              <select value="" onChange={e=>{const id=e.target.value;if(id)setDietTargets(prev=>({...prev,[id]:defDietTargets[id]||0}));}} style={dietInp}>
                <option value="">Choose a nutrient…</option>
                {NUTRIENTS.filter(n=>dietTargets[n.id]===undefined&&!dietDashVars.includes(n.id)).map(n=>(<option key={n.id} value={n.id}>{n.name}</option>))}
              </select>
            </div>
          </Overlay>

          {/* ═══════════ CONFIRM ═══════════ */}
          {dietConfirm&&<div style={{position:"fixed",inset:0,zIndex:620,display:"flex",alignItems:"center",justifyContent:"center",padding:24}} onClick={()=>setDietConfirm(null)}>
            <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(5,8,16,0.75)",backdropFilter:"blur(8px)"}}/>
            <div onClick={e=>e.stopPropagation()} style={{position:"relative",background:C.surface,borderRadius:18,padding:24,maxWidth:360,border:`1px solid ${C.hairline}`}}>
              <div style={{fontSize:14,fontWeight:600,color:C.text,fontFamily:FN.b,lineHeight:1.5,marginBottom:20}}>{dietConfirm.msg}</div>
              <div style={{display:"flex",gap:10}}>
                <button className="press" onClick={()=>setDietConfirm(null)} style={{...btnG,flex:1}}>Cancel</button>
                <button className="press" onClick={()=>{dietConfirm.onYes&&dietConfirm.onYes();setDietConfirm(null);}} style={{...btnB,flex:1,background:C.red,color:"#fff"}}>{dietConfirm.label||"Confirm"}</button>
              </div>
            </div>
          </div>}

        </div>}

        {menuTab==="workout"&&<div className="tab-content">
          {/* ═══ HEALTH SUB-NAV ═══ */}
          {/* Health nav — two primary tabs (Sleep folded into Progress), large, centered, evenly spread */}
          <div style={{display:"flex",gap:10,marginBottom:20}}>{[{k:"workouts",l:"My Workouts"},...(dietEnabled?[{k:"diet",l:"Diet"}]:[]),{k:"progress",l:"Progress"}].map(v=>{const on=gView===v.k;return(<button key={v.k} onClick={()=>{setGView(v.k);if(v.k!=="workouts")setGSplit(null);}} style={{flex:1,padding:"14px 0",borderRadius:14,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:13.5,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.05em",transition:"all 0.2s ease"}}>{v.l}</button>);})}</div>

          {/* ═══════════ MY WORKOUTS ═══════════ */}
          {gView==="workouts"&&!gSplit&&<div>
            {/* ═══ TODAY summary — what you did today (history-first emphasis) ═══ */}
            {(()=>{
              const todayW=wHist.filter(w=>w.date===dk(now));
              if(todayW.length===0)return(
                <div style={{...card,marginBottom:14,padding:"18px 16px",textAlign:"center"}}>
                  <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:5}}>Today</div>
                  <div style={{fontSize:13,color:C.textDim,fontFamily:FN.h,fontStyle:"italic"}}>No workout logged yet — pick a split below to log one.</div>
                </div>
              );
              const strengthW=todayW.filter(w=>w.type!=="cardio");
              const cardioW=todayW.filter(w=>w.type==="cardio");
              const exCount=strengthW.reduce((a,w)=>a+(w.exercises||[]).length,0);
              const setCount=strengthW.reduce((a,w)=>a+(w.exercises||[]).reduce((x,e)=>x+e.sets.length,0),0);
              const vol=strengthW.reduce((a,w)=>a+(w.exercises||[]).reduce((x,e)=>x+e.sets.reduce((y,s)=>y+(s.w||0)*(s.r||0),0),0),0);
              const durMs=todayW.reduce((a,w)=>a+(w.duration||0),0);
              const splitNames=todayW.map(w=>w.split);
              const clr=spClr(todayW[0].split)||C.accent;
              const stats=[];
              if(strengthW.length){stats.push({l:"Exercises",v:exCount});stats.push({l:"Sets",v:setCount});stats.push({l:"Volume",v:vol>=1000?`${(vol/1000).toFixed(1)}k`:vol});}
              if(cardioW.length){const totDist=cardioW.reduce((a,w)=>a+(w.distance||0),0);stats.push({l:"Distance",v:`${Math.round(totDist*10)/10} ${cardioW[0].distUnit||"mi"}`});}
              if(durMs>0)stats.push({l:"Time",v:fmtTime(Math.floor(durMs/1000))});
              return(
                <div style={{...card,marginBottom:14,borderLeft:`3px solid ${clr}`}}>
                  <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:12}}>
                    <div>
                      <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:3}}>Today</div>
                      <div style={{fontSize:17,fontWeight:800,color:clr,textTransform:"uppercase",letterSpacing:"0.03em"}}>{[...new Set(splitNames)].join(" + ")}</div>
                    </div>
                  </div>
                  <div style={{display:"flex",gap:8}}>
                    {stats.map(s=>(
                      <div key={s.l} style={{flex:1,textAlign:"center",padding:"8px 4px",borderRadius:9,background:C.surfaceDim}}>
                        <div style={{fontSize:16,fontWeight:800,color:C.text,fontFamily:FN.m,lineHeight:1.1}}>{s.v}</div>
                        <div style={{fontSize:8,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:3}}>{s.l}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
            {orderedSplitKeys.length>1&&<div style={{display:"flex",justifyContent:"flex-end",marginBottom:10}}><button onClick={()=>setSplitReorder(m=>!m)} style={{background:splitReorder?C.accent:"transparent",border:`1px solid ${splitReorder?C.accent:C.hairline}`,color:splitReorder?C.btnText:C.textDim,borderRadius:8,padding:"6px 13px",fontSize:10,fontWeight:700,fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.06em",cursor:"pointer"}}>{splitReorder?"Done":"⇅ Reorder"}</button></div>}
            {splitReorder
              ?<DragReorderList items={orderedSplitKeys.map(k=>({id:k}))} onReorder={ids=>setSplitOrder(ids)} renderContent={it=>{const clr=spClr(it.id)||C.accent;const mset=musclesForSplit(splits[it.id]||[]);return(<><div style={{flexShrink:0}}><MuscleBody muscles={mset} accent={clr} base={C.surfaceHi} skin={C.textDim} size={34} gap={3}/></div><div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:800,color:clr,textTransform:"uppercase",letterSpacing:"0.04em"}}>{it.id}</div><div style={{fontSize:10,color:C.textDim}}>{isCardioSplit(it.id)?"Distance & time":`${(splits[it.id]||[]).length} exercises`}</div></div></>);}} />
              :<div style={{display:"flex",flexDirection:"column",gap:8}}>{orderedSplitKeys.map(key=>{const exL=splits[key]||[];const clr=spClr(key)||C.accent;const mset=musclesForSplit(exL);return(
              <div key={key} style={{...card,padding:"14px 16px"}}>
                <div style={{display:"flex",alignItems:"flex-start",gap:12,marginBottom:11}}>
                  <button className="press" onClick={()=>setGSplit(key)} style={{background:"transparent",border:"none",cursor:"pointer",padding:0,flexShrink:0}}><MuscleBody muscles={mset} accent={clr} base={C.surfaceHi} skin={C.textDim} size={62} gap={5}/></button>
                  <button className="press" onClick={()=>setGSplit(key)} style={{flex:1,minWidth:0,background:"transparent",border:"none",cursor:"pointer",textAlign:"left",padding:0}}>
                    <div style={{fontSize:15,fontWeight:800,color:clr,textTransform:"uppercase",letterSpacing:"0.04em"}}>{key}</div>
                    <div style={{fontSize:11,color:C.textDim,marginTop:2}}>{isCardioSplit(key)?"Distance & time":`${exL.length} exercises`}</div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:7}}>{[...mset].slice(0,6).map(m=><span key={m} style={{fontSize:8,fontWeight:700,color:clr,background:`${clr}1A`,borderRadius:4,padding:"2px 6px",textTransform:"uppercase",letterSpacing:"0.03em"}}>{MUSCLE_LABELS[m]}</span>)}{mset.size===0&&<span style={{fontSize:9,color:C.textDim,fontStyle:"italic"}}>Add exercises to map muscles</span>}</div>
                  </button>
                  <button className="press" onClick={()=>setSplits(p=>{const n={...p};delete n[key];return n;})} style={{background:"transparent",border:"none",color:C.red,cursor:"pointer",fontSize:15,opacity:0.3,flexShrink:0}}>×</button>
                </div>
                <div style={{display:"flex",gap:8}}>
                  <button className="press" onClick={()=>setGSplit(key)} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:6,background:C.accent,border:"none",borderRadius:10,padding:"10px 0",color:C.btnText,fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.06em"}}>Log Workout</button>
                </div>
              </div>);})}</div>}
            {!addSplit?<button onClick={()=>setAddSplit(true)} style={{...btnB,width:"100%",marginTop:12,fontSize:12}}>+ Add Split</button>:<div style={{...card,marginTop:12}}><input value={nSpName} onChange={e=>setNSpName(e.target.value)} placeholder="Split name (e.g. push)" style={{...inp,marginBottom:8}} /><input value={nSpEx} onChange={e=>setNSpEx(e.target.value)} placeholder="Exercises (comma separated)" style={{...inp,marginBottom:10}} /><div style={{display:"flex",gap:8}}><button onClick={()=>{if(!nSpName.trim())return;const nk=nSpName.trim().toLowerCase();setSplits(p=>({...p,[nk]:nSpEx.split(",").map(e=>e.trim()).filter(Boolean)}));setSplitOrder(o=>o.includes(nk)?o:[...o,nk]);setNSpName("");setNSpEx("");setAddSplit(false);}} style={{...btnB,flex:1}}>Add</button><button onClick={()=>setAddSplit(false)} style={btnG}>Cancel</button></div></div>}
          </div>}
          {gView==="workouts"&&gSplit&&isCardioSplit(gSplit)&&(()=>{const clr=spClr(gSplit)||"#3B82F6";
            const dist=parseFloat(cardioLog.distance)||0;const totalMin=(parseInt(cardioLog.timeMin)||0)+(parseInt(cardioLog.timeSec)||0)/60;
            const recent=wHist.filter(w=>w.type==="cardio").slice().reverse().slice(0,6);
            const canSave=dist>0||totalMin>0;
            return(<div>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:16}}>
              <button onClick={()=>setGSplit(null)} style={btnG}>←</button>
              <div style={{flex:1,fontSize:15,fontWeight:800,color:clr,textTransform:"uppercase",letterSpacing:"0.04em"}}>{gSplit}</div>
            </div>
            <div style={{...card,marginBottom:14}}>
              <div style={{...lbl,marginBottom:14}}>Log Run</div>
              {/* Distance */}
              <div style={{marginBottom:16}}>
                <div style={{fontSize:10,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:6}}>Distance</div>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <input type="number" inputMode="decimal" value={cardioLog.distance} onChange={e=>setCardioLog(p=>({...p,distance:e.target.value}))} placeholder="0.0" style={{...inp,flex:1,fontFamily:FN.m,fontSize:20,textAlign:"center"}}/>
                  <div style={{display:"flex",gap:4}}>
                    {["mi","km"].map(u=>(<button key={u} onClick={()=>setCardioLog(p=>({...p,distUnit:u}))} style={{padding:"10px 14px",borderRadius:9,border:`1px solid ${cardioLog.distUnit===u?clr:C.hairline}`,background:cardioLog.distUnit===u?clr:"transparent",color:cardioLog.distUnit===u?"#fff":C.textDim,fontSize:12,fontWeight:800,fontFamily:FN.m,cursor:"pointer"}}>{u}</button>))}
                  </div>
                </div>
              </div>
              {/* Time */}
              <div style={{marginBottom:16}}>
                <div style={{fontSize:10,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:6}}>Time</div>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center"}}>
                    <input type="number" inputMode="numeric" value={cardioLog.timeMin} onChange={e=>setCardioLog(p=>({...p,timeMin:e.target.value}))} placeholder="0" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:20,textAlign:"center"}}/>
                    <span style={{fontSize:9,color:C.textDim,marginTop:3,textTransform:"uppercase",letterSpacing:"0.05em"}}>min</span>
                  </div>
                  <span style={{fontSize:22,color:C.textDim,fontWeight:700,marginTop:-14}}>:</span>
                  <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center"}}>
                    <input type="number" inputMode="numeric" value={cardioLog.timeSec} onChange={e=>setCardioLog(p=>({...p,timeSec:e.target.value}))} placeholder="00" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:20,textAlign:"center"}}/>
                    <span style={{fontSize:9,color:C.textDim,marginTop:3,textTransform:"uppercase",letterSpacing:"0.05em"}}>sec</span>
                  </div>
                </div>
              </div>
              {/* Pace readout */}
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 14px",borderRadius:10,background:C.surfaceDim,marginBottom:16}}>
                <span style={{fontSize:11,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.05em"}}>Pace</span>
                <span style={{fontSize:16,fontWeight:800,color:canSave?clr:C.textDim,fontFamily:FN.m}}>{paceStr(dist,totalMin,cardioLog.distUnit)}</span>
              </div>
              {/* Date */}
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
                <span style={{fontSize:11,color:C.textDim,fontWeight:600}}>Date</span>
                <input type="date" value={manualDate} onChange={e=>setManualDate(e.target.value)} style={{...inp,flex:1,fontFamily:FN.m,fontSize:12}}/>
              </div>
              <button onClick={saveCardio} disabled={!canSave} style={{...btnB,width:"100%",opacity:canSave?1:0.4}}>Save Run</button>
            </div>
            {/* Recent runs */}
            {recent.length>0&&<div>
              <div style={{...lbl,marginBottom:10}}>Recent Runs</div>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {recent.map(w=>(
                  <div key={w.id} style={{...card,padding:"12px 14px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                    <div>
                      <div style={{fontSize:13,fontWeight:700,color:C.text,fontFamily:FN.m}}>{w.distance} {w.distUnit||"mi"} · {w.timeMin>=60?`${Math.floor(w.timeMin/60)}h ${Math.round(w.timeMin%60)}m`:`${Math.round(w.timeMin)}m`}</div>
                      <div style={{fontSize:10,color:C.textDim,marginTop:2}}>{fd(w.date)} · {paceStr(w.distance,w.timeMin,w.distUnit||"mi")}</div>
                    </div>
                    <button onClick={()=>setWHist(p=>p.filter(x=>x.id!==w.id))} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:16,padding:6}}>×</button>
                  </div>
                ))}
              </div>
            </div>}
          </div>);})()}

          {gView==="workouts"&&gSplit&&!isCardioSplit(gSplit)&&curWkState&&(()=>{const clr=spClr(gSplit)||C.blue;const splitMuscles=musclesForSplit(curWkState.exercises.map(e=>e.name));return(<div>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
              <button onClick={()=>{setGSplit(null);setRenameSplitVal(null);}} style={btnG}>←</button>
              {renameSplitVal!==null
                ?<input autoFocus value={renameSplitVal} onChange={e=>setRenameSplitVal(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")renameSplit(gSplit,renameSplitVal);if(e.key==="Escape")setRenameSplitVal(null);}} onBlur={()=>renameSplit(gSplit,renameSplitVal)} style={{...inp,flex:1,fontWeight:800,textTransform:"uppercase",fontSize:15}}/>
                :<button className="press" onClick={()=>setRenameSplitVal(gSplit)} style={{flex:1,display:"flex",alignItems:"center",gap:7,background:"transparent",border:"none",cursor:"pointer",textAlign:"left",padding:0}}><span style={{fontSize:16,fontWeight:800,color:clr,textTransform:"uppercase"}}>{gSplit}</span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.textDim} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg></button>}
              {wkActive
                ?<span title="Your workout is saved as you go — you can leave the app or get interrupted and it'll reopen right here until you save." style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:8.5,fontWeight:800,color:C.green,background:C.greenSoft,borderRadius:7,padding:"4px 8px",textTransform:"uppercase",letterSpacing:"0.04em",whiteSpace:"nowrap"}}><span className="scan-dot" style={{width:5,height:5,borderRadius:"50%",background:C.green}}/>Logging · saved</span>
                :<span style={{fontSize:9,color:C.textDim,whiteSpace:"nowrap"}}>● auto-saving</span>}
            </div>

            {/* Muscle map for the whole workout */}
            <div style={{...card,marginBottom:12,display:"flex",flexDirection:"column",alignItems:"center",gap:10}}>
              <MuscleBody muscles={splitMuscles} accent={clr} base={C.surfaceHi} skin={C.textDim} size={134} showLabels gap={16}/>
              {splitMuscles.size>0?<div style={{display:"flex",flexWrap:"wrap",gap:5,justifyContent:"center"}}>{[...splitMuscles].map(m=><span key={m} style={{fontSize:9,fontWeight:700,color:clr,background:`${clr}1A`,borderRadius:5,padding:"3px 8px",textTransform:"uppercase",letterSpacing:"0.03em"}}>{MUSCLE_LABELS[m]}</span>)}</div>:<div style={{fontSize:11,color:C.textDim,fontStyle:"italic"}}>Add exercises to map trained muscles</div>}
            </div>

            <div style={{display:"flex",gap:8,marginBottom:8}}>
              {wHist.some(h=>h.split===gSplit&&h.type!=="cardio"&&h.exercises)&&<button className="press" onClick={duplicateLastWorkout} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:6,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:9,padding:"9px 0",color:C.text,fontSize:10.5,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.04em"}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>Duplicate last</button>}
              <button className="press" onClick={()=>setAddExModal({kind:"strength",name:""})} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:6,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:9,padding:"9px 0",color:C.text,fontSize:10.5,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.04em"}}>+ Exercise</button>
              <button className="press" onClick={()=>setAddExModal({kind:"cardio",name:""})} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:6,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:9,padding:"9px 0",color:C.text,fontSize:10.5,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.04em"}}>+ Cardio</button>
            </div>
            {curWkState.exercises.length>1&&<div style={{display:"flex",justifyContent:"flex-end",marginBottom:8}}><button onClick={()=>setExReorder(m=>!m)} style={{background:exReorder?C.accent:"transparent",border:`1px solid ${exReorder?C.accent:C.hairline}`,color:exReorder?C.btnText:C.textDim,borderRadius:8,padding:"5px 12px",fontSize:10,fontWeight:700,fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.06em",cursor:"pointer"}}>{exReorder?"Done":"⇅ Reorder"}</button></div>}
            {exReorder&&<DragReorderList items={curWkState.exercises.map(e=>({id:e.name,text:e.name}))} onReorder={reorderExercises} />}
            {!exReorder&&<></>}

            {!exReorder&&curWkState.exercises.map((ex,ei)=>{const lE=lastSess&&lastSess.exercises?lastSess.exercises.find(e=>e.name===ex.name):null;const dn=doneEx[ei];const exM=musclesForExercise(ex.name);const meta=getMeta(ex.name);return(<div key={ei} style={{...card,marginBottom:10,background:dn?C.greenSoft:C.surface}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:10,marginBottom:10}}>
                <div style={{flexShrink:0,marginTop:2}}><MuscleBody muscles={exM} accent={dn?C.green:clr} base={C.surfaceHi} skin={C.textDim} size={46} gap={3}/></div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{display:"flex",alignItems:"center",gap:5}}>{dn&&<span style={{color:C.green,fontSize:13,fontWeight:700,flexShrink:0}}>✓</span>}<input value={ex.name} onChange={e=>renameExercise(ei,e.target.value)} placeholder="Exercise name…" style={{fontSize:13,fontWeight:700,color:dn?C.green:C.text,background:"transparent",border:"none",borderBottom:`1px dashed ${C.hairline}`,padding:"2px 0",width:"100%",fontFamily:FN.b,outline:"none",minWidth:0}}/></div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:3,marginTop:5}}>{exM.length>0?exM.map(m=><span key={m} style={{fontSize:7,fontWeight:700,color:C.textDim,background:C.surfaceDim,borderRadius:3,padding:"1px 5px",textTransform:"uppercase",letterSpacing:"0.03em"}}>{MUSCLE_LABELS[m]}</span>):<span style={{fontSize:7,color:C.textDim,fontStyle:"italic"}}>unmapped — try a clearer name</span>}</div>
                </div>
                <div style={{display:"flex",gap:3,flexShrink:0}}><button onClick={()=>{setDoneEx(p=>({...p,[ei]:!p[ei]}));setWkActive(Date.now());}} style={{...pill(dn,C.green),padding:"3px 8px",fontSize:10}}>Done</button><button onClick={()=>rSet(ei)} style={{...btnG,padding:"3px 6px",fontSize:14}}>−</button><button onClick={()=>aSet(ei)} style={{...btnG,padding:"3px 6px",fontSize:14}}>+</button><button onClick={()=>{setSplits(p=>({...p,[gSplit]:(p[gSplit]||[]).filter((_,i)=>i!==ei)}));setCurWkState(p=>({...p,exercises:p.exercises.filter((_,i)=>i!==ei)}));}} style={{...btnG,padding:"3px 6px",fontSize:11,color:C.red}}>✕</button></div>
              </div>
              {/* Exercise type selectors */}
              {ex.kind==="cardio"?(()=>{const c=ex;const pace=(c.distance&&c.timeMin)?(()=>{const p=c.timeMin/c.distance;const m=Math.floor(p);const s=Math.round((p-m)*60);return `${m}:${String(s).padStart(2,"0")} /${c.distUnit||"mi"}`;})():"—";return(
                <div style={{marginBottom:4}}>
                  <div style={{display:"flex",gap:8,marginBottom:8}}>
                    <div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Distance</div><div style={{display:"flex",gap:4,alignItems:"center"}}><input type="number" inputMode="decimal" value={c.distance||""} onChange={e=>{setCurWkState(p=>{const n=JSON.parse(JSON.stringify(p));n.exercises[ei].distance=parseFloat(e.target.value)||0;return n;});setWkActive(Date.now());}} placeholder="0.0" style={{...numI,flex:1}}/><button onClick={()=>setCurWkState(p=>{const n=JSON.parse(JSON.stringify(p));n.exercises[ei].distUnit=(n.exercises[ei].distUnit==="km"?"mi":"km");return n;})} style={{padding:"8px 10px",borderRadius:8,border:`1px solid ${C.hairline}`,background:C.surfaceDim,color:C.text,fontSize:11,fontWeight:700,fontFamily:FN.m,cursor:"pointer"}}>{c.distUnit||"mi"}</button></div></div>
                    <div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Time (min)</div><input type="number" inputMode="decimal" value={c.timeMin||""} onChange={e=>{setCurWkState(p=>{const n=JSON.parse(JSON.stringify(p));n.exercises[ei].timeMin=parseFloat(e.target.value)||0;return n;});setWkActive(Date.now());}} placeholder="0" style={{...numI,width:"100%",boxSizing:"border-box"}}/></div>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",padding:"7px 10px",borderRadius:8,background:C.surfaceDim}}><span style={{fontSize:10,color:C.textDim,fontWeight:600,textTransform:"uppercase"}}>Pace</span><span style={{fontSize:13,fontWeight:800,color:clr,fontFamily:FN.m}}>{pace}</span></div>
                </div>
              );})():<>
              <div style={{display:"flex",gap:6,marginBottom:9,flexWrap:"wrap"}}>
                <select value={meta.mode} onChange={e=>setMetaFor(ex.name,{mode:e.target.value})} style={{fontSize:9,fontWeight:700,color:C.text,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:7,padding:"5px 7px",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em",cursor:"pointer",outline:"none"}}>
                  <option value="weight">Weight × Reps</option><option value="time">Time</option>
                </select>
                {meta.mode==="weight"?<select value={meta.wtype} onChange={e=>setMetaFor(ex.name,{wtype:e.target.value})} style={{fontSize:9,fontWeight:700,color:C.text,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:7,padding:"5px 7px",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em",cursor:"pointer",outline:"none"}}>
                  <option value="ext">External</option><option value="bw">Bodyweight</option><option value="bwplus">BW + Added</option><option value="bwminus">BW − Assist</option>
                </select>:<select value={meta.timeFmt} onChange={e=>setMetaFor(ex.name,{timeFmt:e.target.value})} style={{fontSize:9,fontWeight:700,color:C.text,background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:7,padding:"5px 7px",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em",cursor:"pointer",outline:"none"}}>
                  <option value="ms">Min : Sec</option><option value="s">Seconds</option>
                </select>}
              </div>
              {ex.sets.map((s,si)=>{const ls=lE&&lE.sets?lE.sets[si]:null;
                if(meta.mode==="time"){return(<div key={si} style={{display:"grid",gridTemplateColumns:"36px 1fr 56px",gap:5,marginBottom:3,alignItems:"center"}}><span style={{fontSize:10,color:clr,fontWeight:700}}>S{si+1}</span><div style={{display:"flex",alignItems:"center",gap:5}}><input type="number" value={s.sec||""} onChange={e=>uSet(ei,si,"sec",e.target.value)} placeholder="seconds" style={{...numI,flex:1}} /><span style={{fontSize:10,color:C.textDim,fontFamily:FN.m,minWidth:34}}>{s.sec?fmtDur(s.sec,meta.timeFmt):""}</span></div><span style={{fontSize:9,textAlign:"center",fontWeight:600,color:C.textDim}}>{ls?fmtSet(ls,meta):"—"}</span></div>);}
                const isBw=meta.wtype==="bw";const wPlaceholder=meta.wtype==="bwplus"?"+lbs":meta.wtype==="bwminus"?"−lbs":"lbs";const wd=ls&&!isBw?(s.w||0)-(ls.w||0):null;
                return(<div key={si} style={{display:"grid",gridTemplateColumns:"36px 1fr 1fr 56px",gap:5,marginBottom:3,alignItems:"center"}}><span style={{fontSize:10,color:clr,fontWeight:700}}>S{si+1}</span>{isBw?<div style={{...numI,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,color:C.accent}}>BW</div>:<input type="number" value={s.w||""} onChange={e=>uSet(ei,si,"w",e.target.value)} placeholder={wPlaceholder} style={numI} />}<input type="number" value={s.r||""} onChange={e=>uSet(ei,si,"r",e.target.value)} placeholder="reps" style={numI} /><span style={{fontSize:9,textAlign:"center",fontWeight:600,color:ls?(wd>0?C.greenBright:wd<0?C.red:C.textDim):C.textDim}}>{ls?fmtSet(ls,meta):"—"}</span></div>);})}
              <button className="press" onClick={()=>aSet(ei)} style={{width:"100%",marginTop:5,background:"transparent",border:`1px dashed ${C.hairline}`,borderRadius:8,padding:"7px 0",color:C.textDim,fontSize:10,fontWeight:700,cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.05em"}}>+ Add Set</button>
              </>}
            </div>);})}

            {/* Manual entry — date + optional duration, then save */}
            <div style={{...card,marginBottom:12}}>
              <div style={{fontSize:11,fontWeight:800,color:C.text,textTransform:"uppercase",letterSpacing:"0.05em"}}>Manual Entry</div>
              <div style={{fontSize:10,color:C.textDim,marginTop:2,marginBottom:14}}>Logging a completed workout after the fact</div>
              <div style={{display:"flex",gap:10}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:5}}>Date</div>
                  <input type="date" value={manualDate} onChange={e=>setManualDate(e.target.value)} max={dk(new Date())} style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:13,padding:"11px 12px",colorScheme:theme}}/>
                </div>
                <div style={{width:110}}>
                  <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:5}}>Duration</div>
                  <div style={{display:"flex",alignItems:"center",gap:4}}>
                    <input type="number" inputMode="numeric" value={manualDuration} onChange={e=>setManualDuration(e.target.value)} placeholder="—" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:13,padding:"11px 12px",textAlign:"center"}}/>
                    <span style={{fontSize:11,color:C.textDim,fontWeight:600}}>min</span>
                  </div>
                </div>
              </div>
            </div>

            <button className="press" onClick={saveWk} disabled={savingWk} style={{width:"100%",background:savingWk?C.green:clr,border:"none",borderRadius:12,padding:"15px 0",color:"#fff",fontSize:14.5,fontWeight:800,letterSpacing:"0.03em",cursor:savingWk?"default":"pointer",marginTop:2,transition:"background 0.2s ease",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>{savingWk?<><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"><path d="M20 6 9 17l-5-5"/></svg>Saved!</>:"Save Workout"}</button>
          </div>);})()}

          {/* ═══════════ DIET ═══════════ */}
          {gView==="diet"&&dietEnabled&&(()=>{
            const g=dietGoals,d=dietDay;
            const isToday=dietDate===dk(now);
            const isFuture=pd(dietDate)>new Date(dk(now));
            const calLeft=Math.max(0,(g.calories||0)-(d.calories||0));
            const calClr=progressColor((d.calories||0)/(g.calories||1)*100);
            const carbClr=progressColor((d.carbs||0)/(g.carbs||1)*100);
            const macroCards=[{k:"protein"},{k:"carbs"},{k:"fat"}];
            const totalMacroG=(d.protein||0)+(d.carbs||0)+(d.fat||0);
            // Scrolling date strip centered on the selected day — go back to backfill, forward to plan ahead.
            const dietCalDays=[];
            for(let i=-14;i<=14;i++){const dt=pd(dietDate);dt.setDate(dt.getDate()+i);const k=dk(dt);const cal=(diet[k]||{}).calories||0;dietCalDays.push({key:k,cal,isToday:k===dk(now),isFuture:pd(k)>new Date(dk(now)),dayNum:dt.getDate(),dayName:dt.toLocaleDateString("en-US",{weekday:"short"}).slice(0,2)});}
            return(<div>
              {/* Scrolling calendar — tap any day to log; past = backfill, future = plan ahead */}
              <div ref={dietCalRef} className="hide-scroll" style={{display:"flex",gap:4,overflowX:"auto",padding:"4px 0",marginBottom:8}}>
                {dietCalDays.map((dy,i)=>{const sel=dietDate===dy.key;return(
                  <div key={i} onClick={()=>setDietDate(dy.key)} style={{flex:"0 0 48px",textAlign:"center",padding:"6px 2px",borderRadius:8,cursor:"pointer",background:sel?C.accent:dy.cal>0?C.accentSoft:"transparent",border:sel?"1px solid transparent":dy.isToday?`1px solid ${C.accent}`:`1px solid ${C.hairline}`,transition:"all 0.2s ease",opacity:dy.isFuture&&!sel?0.65:1}}>
                    <div style={{fontSize:9,fontWeight:600,color:sel?"#0B1120":C.textDim,textTransform:"uppercase",letterSpacing:"0.04em"}}>{dy.dayName}</div>
                    <div className="hero-num" style={{fontSize:16,color:sel?"#0B1120":dy.isToday?C.accent:C.text}}>{dy.dayNum}</div>
                    <div style={{fontFamily:FN.m,fontSize:8,fontWeight:600,color:sel?"rgba(11,17,32,0.7)":dy.cal>0?C.accent:C.textDim,marginTop:1}}>{dy.cal>0?Math.round(dy.cal):"·"}</div>
                  </div>
                );})}
              </div>
              {/* Selected-day label + quick jump to Today */}
              <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginBottom:16}}>
                <span style={{fontSize:14,fontWeight:700,color:C.text}}>{isToday?"Today":pd(dietDate).toLocaleDateString("en-US",{weekday:"long"})}</span>
                <span style={{fontSize:11,color:C.textDim,fontFamily:FN.m}}>{pd(dietDate).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>
                {isFuture&&<span style={{fontSize:8,fontWeight:700,color:C.accent,background:C.accentSoft,borderRadius:4,padding:"2px 6px",textTransform:"uppercase",letterSpacing:"0.04em"}}>Planned</span>}
                {!isToday&&<button onClick={()=>setDietDate(dk(now))} style={{fontSize:9,fontWeight:700,color:C.textDim,background:"transparent",border:`1px solid ${C.hairline}`,borderRadius:6,padding:"3px 8px",cursor:"pointer",fontFamily:FN.b}}>Today</button>}
              </div>

              {/* Sub-tabs: Today (log) vs Trends (analytics) — calm, grouped, à la Focus */}
              <div style={{display:"flex",gap:6,marginBottom:16}}>
                {[{k:"today",l:"Today"},{k:"trends",l:"Trends"}].map(t=>{const on=dietSub===t.k;return(
                  <button key={t.k} onClick={()=>setDietSub(t.k)} style={{flex:1,padding:"9px 0",borderRadius:10,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:12,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.06em",transition:"all 0.2s ease"}}>{t.l}</button>
                );})}
              </div>

              {dietSub==="today"&&<>
              {/* Calories + Water side by side — each with its own completion ring */}
              {(()=>{
                const cupOz=Math.max(1,g.cupOz||8);
                const goalOz=Math.max(cupOz,g.water||64);
                const consumed=d.water||0;
                const numCups=Math.max(1,Math.ceil(goalOz/cupOz));
                const cap=numCups*cupOz;
                const colCard={...card,marginBottom:0,display:"flex",flexDirection:"column",alignItems:"center",padding:"14px 10px"};
                return(
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14,alignItems:"stretch"}}>
                  {/* Calories */}
                  <div style={colCard}>
                    <div style={{...lbl,margin:"0 0 10px"}}>Calories</div>
                    <Ring value={d.calories||0} goal={g.calories||1} size={84} stroke={9} color={calClr}>
                      <div style={{fontSize:17,fontWeight:800,color:C.text,fontFamily:FN.m,lineHeight:1}}>{Math.round(d.calories||0)}</div>
                      <div style={{fontSize:7,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.06em"}}>of {g.calories}</div>
                    </Ring>
                    <div style={{marginTop:"auto",paddingTop:10,textAlign:"center"}}>
                      <div style={{fontSize:24,fontWeight:800,color:calClr,fontFamily:FN.m,lineHeight:1}}>{calLeft}</div>
                      <div style={{fontSize:9,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.05em",marginTop:3}}>left</div>
                    </div>
                  </div>
                  {/* Water — same ring, cups kept because that visual works */}
                  <div style={colCard}>
                    <div style={{...lbl,margin:"0 0 10px"}}>Water</div>
                    <Ring value={consumed} goal={goalOz} size={84} stroke={9} color={MACRO.water.color}>
                      <div style={{fontSize:17,fontWeight:800,color:C.text,fontFamily:FN.m,lineHeight:1}}>{Math.round(consumed)}</div>
                      <div style={{fontSize:7,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.06em"}}>of {goalOz} oz</div>
                    </Ring>
                    <div style={{display:"flex",flexWrap:"wrap",gap:4,justifyContent:"center",marginTop:10}}>
                      {Array.from({length:numCups}).map((_,i)=>{
                        const lvl=Math.max(0,Math.min(1,(consumed-i*cupOz)/cupOz));
                        const filled=lvl>=1;
                        return(<button key={i} onClick={()=>setDietMetric("water",Math.min(cap,(i+1)*cupOz===consumed?i*cupOz:(i+1)*cupOz))} title={`${cupOz} oz`} style={{width:14,height:19,padding:1.5,borderRadius:4,border:`1px solid ${filled?MACRO.water.color:C.hairline}`,background:"transparent",cursor:"pointer",display:"flex",alignItems:"flex-end"}}>
                          <div style={{width:"100%",height:`${lvl*100}%`,background:filled?MACRO.water.color:`${MACRO.water.color}88`,borderRadius:2,transition:"height 0.3s ease"}}/>
                        </button>);
                      })}
                    </div>
                    <div style={{display:"flex",gap:6,marginTop:"auto",paddingTop:10,width:"100%"}}>
                      <button onClick={()=>setDietMetric("water",Math.max(0,consumed-cupOz))} style={{...btnG,flex:1,padding:"7px 0",fontSize:11}}>−</button>
                      <button onClick={()=>setDietMetric("water",Math.min(cap,consumed+cupOz))} style={{...btnB,flex:1,padding:"7px 0",fontSize:11}}>+{cupOz}oz</button>
                    </div>
                  </div>
                </div>);
              })()}

              {/* Macro bars */}
              <div style={{...card,marginBottom:14}}>
                {[["Calories",d.calories||0,g.calories||1,calClr,""],["Protein",d.protein||0,g.protein||1,MACRO.protein.color,"g"],["Carbs",d.carbs||0,g.carbs||1,carbClr,"g"],["Fat",d.fat||0,g.fat||1,MACRO.fat.color,"g"]].map(([label,val,goal,color,unit])=>{const pct=Math.min(100,val/goal*100);return(
                  <div key={label} style={{marginBottom:11}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:5}}><span style={{fontSize:11,fontWeight:700,color,textTransform:"uppercase",letterSpacing:"0.04em"}}>{label}</span><span style={{fontSize:12,fontFamily:FN.m,color:C.text}}><b style={{fontWeight:800}}>{Math.round(val)}</b><span style={{color:C.textDim}}> / {goal}{unit}</span></span></div>
                    <div style={{height:9,background:C.surfaceDim,borderRadius:5,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:color,borderRadius:5,transition:"width 0.5s ease, background 0.4s ease"}}/></div>
                  </div>
                );})}
              </div>

              {/* ── FOOD LOG lives at the bottom of Today; analytics move to Trends ── */}
              {/* Open the full Food Database as a drawer (it used to be its own tab) */}
              <button onClick={()=>setShowFoodDB(true)} className="press" style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,width:"100%",padding:"13px 0",marginBottom:12,borderRadius:12,border:`1px solid ${C.hairline}`,background:C.surfaceDim,color:C.text,fontSize:12.5,fontWeight:700,fontFamily:FN.b,cursor:"pointer"}}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth="2.2" strokeLinecap="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                Browse Food Database
                <span style={{fontSize:10,color:C.textDim,fontFamily:FN.m}}>{foodDB.length}</span>
              </button>


              {/* Add a new food — collapsed by default (search + quick-add are primary) */}
              {(()=>{const match=foodDB.find(x=>x.name.toLowerCase()===(dietAdd.name||"").trim().toLowerCase());return(
              <div style={{...card,marginBottom:12,padding:showAddFood?"16px":"0"}}>
                <button onClick={()=>setShowAddFood(s=>!s)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",background:"transparent",border:"none",cursor:"pointer",padding:showAddFood?"0 0 12px":"14px 16px",textAlign:"left"}}><span style={{...lbl,margin:0}}>Add a New Food</span><span style={{fontSize:13,color:C.textDim,transform:showAddFood?"rotate(180deg)":"none",transition:"transform 0.2s ease"}}>▾</span></button>
                {showAddFood&&<>
                <input list="fooddb-names" value={dietAdd.name} onChange={e=>onDietField("name",e.target.value)} placeholder="What did you eat? (e.g. Chicken & rice)" style={{...inp,width:"100%",marginBottom:8}} onKeyDown={e=>{if(e.key==="Enter")commitDietAdd();}}/>
                <datalist id="fooddb-names">{foodDB.map(f=><option key={f.id} value={f.name}/>)}</datalist>
                {/* Amount — log by weight OR by servings (cups, slices, pieces…) */}
                <div style={{marginBottom:10}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:5}}>
                    <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.04em"}}>Amount</div>
                    <div style={{display:"flex",gap:3,background:C.surfaceDim,borderRadius:7,padding:2}}>
                      {[{k:"g",l:"Grams"},{k:"srv",l:"Servings"}].map(u=>{const on=(dietAdd.unit||"g")===u.k;return(
                        <button key={u.k} onClick={()=>onDietField("unit",u.k)} style={{padding:"4px 10px",borderRadius:5,border:"none",background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:9.5,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.04em"}}>{u.l}</button>
                      );})}
                    </div>
                  </div>
                  {(dietAdd.unit||"g")==="g"
                    ?<input type="number" inputMode="decimal" value={dietAdd.grams} onChange={e=>onDietField("grams",e.target.value)} placeholder="e.g. 150" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m}} onKeyDown={e=>{if(e.key==="Enter")commitDietAdd();}}/>
                    :<>
                      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                        <div>
                          <div style={{fontSize:8,color:C.textDim,marginBottom:3,textTransform:"uppercase",letterSpacing:"0.04em"}}>How many</div>
                          <input type="number" inputMode="decimal" step="0.5" value={dietAdd.servings} onChange={e=>onDietField("servings",e.target.value)} placeholder="e.g. 2" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m}} onKeyDown={e=>{if(e.key==="Enter")commitDietAdd();}}/>
                        </div>
                        <div>
                          <div style={{fontSize:8,color:C.textDim,marginBottom:3,textTransform:"uppercase",letterSpacing:"0.04em"}}>Unit name</div>
                          <input value={dietAdd.servingLabel} onChange={e=>onDietField("servingLabel",e.target.value)} placeholder="cup / slice" style={{...inp,width:"100%",boxSizing:"border-box"}}/>
                        </div>
                      </div>
                      <div style={{marginTop:8}}>
                        <div style={{fontSize:8,color:C.textDim,marginBottom:3,textTransform:"uppercase",letterSpacing:"0.04em"}}>Grams in one {(dietAdd.servingLabel||"serving").trim()||"serving"}</div>
                        <input type="number" inputMode="decimal" value={dietAdd.servingSize} onChange={e=>onDietField("servingSize",e.target.value)} placeholder="e.g. 240" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m}} onKeyDown={e=>{if(e.key==="Enter")commitDietAdd();}}/>
                      </div>
                      {dietAddGrams(dietAdd)>0&&<div style={{fontSize:10,color:C.accent,fontFamily:FN.m,marginTop:6}}>= {dietAddGrams(dietAdd)}g total</div>}
                    </>}
                </div>
                {match&&<div style={{fontSize:10,color:C.accent,marginBottom:8,fontFamily:FN.m,display:"flex",alignItems:"center",gap:5}}><span>✓</span><span>Saved food — macros auto-scale from {match.grams}g. Enter grams above.</span></div>}
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
                  {["calories","protein","carbs","fat"].map(k=>(<div key={k}><div style={{fontSize:9,color:MACRO[k].color,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.04em",marginBottom:3}}>{MACRO[k].label} ({MACRO[k].unit})</div><input type="number" value={dietAdd[k]} onChange={e=>setDietAdd(p=>({...p,[k]:e.target.value}))} placeholder="0" style={{...inp,textAlign:"center",fontFamily:FN.m}} onKeyDown={e=>{if(e.key==="Enter")commitDietAdd();}}/></div>))}
                </div>
                <button onClick={commitDietAdd} style={{...btnB,width:"100%"}}>Log to {isToday?"Today":"Day"}</button>
                <div style={{fontSize:9,color:C.textDim,textAlign:"center",marginTop:8,fontFamily:FN.m}}>New foods with a serving weight are saved to your Food Database.</div>
                </>}
              </div>
              );})()}

              {/* Today's Timeline — chronological, grouped into meals (inferred by time), collapsible */}
              {(()=>{const entries=(diet[dietDate]&&diet[dietDate].entries)||[];if(entries.length===0)return null;
                const MEALS={Breakfast:{icon:"🍳",clr:"#F5B301"},Lunch:{icon:"🥗",clr:"#34C759"},Dinner:{icon:"🍽️",clr:"#5AA9FF"},Snack:{icon:"🍎",clr:"#FF6B6B"}};
                const mealOf=t=>{const h=new Date(t||Date.now()).getHours();return h<11?"Breakfast":h<16?"Lunch":h<21?"Dinner":"Snack";};
                const order=["Breakfast","Lunch","Dinner","Snack"];
                const groups={};entries.forEach(e=>{const m=mealOf(e.t);(groups[m]=groups[m]||[]).push(e);});
                return(<div style={{marginBottom:14}}>
                  <div style={{...lbl,marginBottom:10}}>Today's Timeline</div>
                  {order.filter(m=>groups[m]).map(meal=>{const items=groups[meal].slice().sort((a,b)=>(a.t||0)-(b.t||0));const cal=items.reduce((s,e)=>s+(e.calories||0),0);const mp=items.reduce((s,e)=>s+(e.protein||0),0);const open=timelineOpen[meal]!==false;const M=MEALS[meal];const firstT=items[0].t;return(
                    <div key={meal} style={{...card,marginBottom:8,padding:0,overflow:"hidden"}}>
                      <button onClick={()=>setTimelineOpen(p=>({...p,[meal]:open?false:true}))} style={{width:"100%",display:"flex",alignItems:"center",gap:11,padding:"13px 15px",background:"transparent",border:"none",cursor:"pointer",textAlign:"left",borderLeft:`3px solid ${M.clr}`}}>
                        <span style={{fontSize:18,flexShrink:0}}>{M.icon}</span>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{fontSize:13,fontWeight:700,color:C.text}}>{meal} <span style={{fontSize:9,color:C.textDim,fontWeight:500,marginLeft:4}}>{items.length} item{items.length>1?"s":""}</span></div>
                          <div style={{fontSize:9,color:C.textDim,fontFamily:FN.m,marginTop:2}}>{firstT?new Date(firstT).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}):""} · P{Math.round(mp)}g</div>
                        </div>
                        <span style={{fontSize:15,fontWeight:800,color:MACRO.calories.color,fontFamily:FN.m,flexShrink:0}}>{Math.round(cal)}<span style={{fontSize:8,color:C.textDim,marginLeft:2}}>cal</span></span>
                        <span style={{fontSize:12,color:C.textDim,transform:open?"rotate(180deg)":"none",transition:"transform 0.2s ease",flexShrink:0}}>▾</span>
                      </button>
                      {open&&<div style={{padding:"0 15px 6px"}}>{items.map(e=>(
                        <div key={e.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 0",borderTop:`1px solid ${C.hairline}`}}>
                          <div style={{fontSize:8,color:C.textDim,fontFamily:FN.m,width:52,flexShrink:0}}>{e.t?new Date(e.t).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}):""}</div>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{fontSize:12,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{e.name}{e.grams?<span style={{fontSize:9,color:C.textDim,fontWeight:500,marginLeft:5}}>{e.grams}g</span>:""}</div>
                            <div style={{display:"flex",gap:7,marginTop:2}}>{e.protein>0&&<span style={{fontSize:8,fontFamily:FN.m,color:MACRO.protein.color}}>P{Math.round(e.protein)}</span>}{e.carbs>0&&<span style={{fontSize:8,fontFamily:FN.m,color:MACRO.carbs.color}}>C{Math.round(e.carbs)}</span>}{e.fat>0&&<span style={{fontSize:8,fontFamily:FN.m,color:MACRO.fat.color}}>F{Math.round(e.fat)}</span>}</div>
                          </div>
                          <span style={{fontSize:13,fontWeight:700,color:MACRO.calories.color,fontFamily:FN.m,flexShrink:0}}>{Math.round(e.calories)}</span>
                          <button onClick={()=>deleteDietEntry(e.id)} title="Remove" style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:16,lineHeight:1,padding:"2px 2px",flexShrink:0}}>×</button>
                        </div>
                      ))}</div>}
                    </div>
                  );})}
                </div>);
              })()}

              {/* Goals editor */}
              <div style={{...card,padding:0,overflow:"hidden"}}>
                <button onClick={()=>setShowDietGoals(s=>!s)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",background:"transparent",border:"none",cursor:"pointer",padding:"14px 16px",textAlign:"left"}}><span style={{fontSize:11,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em"}}>Daily Goals</span><span style={{fontSize:13,color:C.textDim,transform:showDietGoals?"rotate(180deg)":"none",transition:"transform 0.2s ease"}}>▾</span></button>
                {showDietGoals&&<div style={{padding:"0 16px 16px"}}><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>{["calories","protein","carbs","fat","water"].map(k=>(<div key={k}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>{MACRO[k].label} ({MACRO[k].unit}{k==="water"?" goal":""})</div><input type="number" value={dietGoals[k]} onChange={e=>setDietGoals(p=>({...p,[k]:parseFloat(e.target.value)||0}))} style={{...inp,textAlign:"center",fontFamily:FN.m,fontSize:12}}/></div>))}<div><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Cup Size (oz)</div><input type="number" value={dietGoals.cupOz} onChange={e=>setDietGoals(p=>({...p,cupOz:Math.max(1,parseFloat(e.target.value)||1)}))} style={{...inp,textAlign:"center",fontFamily:FN.m,fontSize:12}}/></div></div></div>}
              </div>

              {/* Meal builder / editor modal */}
              {mealBuilder&&(()=>{const t=mealBuilder.items.reduce((s,it)=>({cal:s.cal+(it.calories||0),p:s.p+(it.protein||0),c:s.c+(it.carbs||0),f:s.f+(it.fat||0)}),{cal:0,p:0,c:0,f:0});const q=mealSearch.trim().toLowerCase();const results=q?foodDB.filter(f=>f.name.toLowerCase().includes(q)||(f.tags||[]).some(x=>x.toLowerCase().includes(q))).slice(0,6):[];return(
                <div onClick={()=>setMealBuilder(null)} style={{position:"fixed",inset:0,zIndex:300,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
                  <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:460,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px",maxHeight:"90vh",overflowY:"auto"}}>
                    <div style={{...lbl,marginBottom:14}}>{mealBuilder.id?"Edit Meal":"Build a Meal"}</div>
                    <input value={mealBuilder.name} onChange={e=>setMealBuilder(p=>({...p,name:e.target.value}))} placeholder="Meal name (e.g. Chicken Rice Bowl)" style={{...inp,width:"100%",marginBottom:14}}/>
                    <div style={{position:"relative",marginBottom:8}}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.textDim} strokeWidth="2" strokeLinecap="round" style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)"}}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                      <input value={mealSearch} onChange={e=>setMealSearch(e.target.value)} placeholder="Add a food…" style={{...inp,width:"100%",paddingLeft:34}}/>
                    </div>
                    {results.length>0&&<div style={{marginBottom:12}}>{results.map(f=>(<button key={f.id} onClick={()=>{addFoodToMeal(f);setMealSearch("");}} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",background:C.surfaceDim,border:"none",borderRadius:8,padding:"9px 11px",marginBottom:5,cursor:"pointer",textAlign:"left"}}><span style={{fontSize:12,fontWeight:600,color:C.text}}>{f.name}</span><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{typicalServing(f)}g · {Math.round(f.calories)} cal</span></button>))}</div>}
                    {mealBuilder.items.length>0?<div style={{marginBottom:14}}>{mealBuilder.items.map((it,idx)=>(
                      <div key={idx} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderTop:`1px solid ${C.hairline}`}}>
                        <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:600,color:C.text}}>{it.name}</div><div style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{Math.round(it.calories)} cal · P{Math.round(it.protein)}</div></div>
                        <input type="number" value={it.grams} onChange={e=>setMealItemGrams(idx,e.target.value)} style={{...inp,width:62,textAlign:"center",fontFamily:FN.m,fontSize:12,padding:"6px 4px"}}/>
                        <span style={{fontSize:9,color:C.textDim}}>g</span>
                        <button onClick={()=>removeMealItem(idx)} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:15,padding:"0 2px"}}>×</button>
                      </div>
                    ))}<div style={{fontSize:11,fontFamily:FN.m,color:C.text,textAlign:"right",marginTop:8,fontWeight:700}}>Total: {Math.round(t.cal)} cal · P{Math.round(t.p)} C{Math.round(t.c)} F{Math.round(t.f)}</div></div>:<div style={{fontSize:11,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,textAlign:"center",padding:"14px 0"}}>Search above to add foods to this meal.</div>}
                    <div style={{display:"flex",gap:8}}><button onClick={()=>setMealBuilder(null)} style={{...btnG,flex:1}}>Cancel</button><button onClick={saveMeal} disabled={!mealBuilder.name.trim()||mealBuilder.items.length===0} style={{...btnB,flex:2,opacity:(!mealBuilder.name.trim()||mealBuilder.items.length===0)?0.4:1}}>Save Meal</button></div>
                  </div>
                </div>);
              })()}
              </>}

              {dietSub==="trends"&&<>
              {/* Section 3 — Nutrition Distribution (% of goal) */}
              {totalMacroG>0&&<div style={{...card,marginBottom:14}}>
                <div style={{...lbl,marginBottom:12}}>Nutrition Distribution</div>
                {[{k:"protein",clr:MACRO.protein.color},{k:"carbs",clr:carbClr},{k:"fat",clr:MACRO.fat.color}].map(({k,clr})=>{const val=d[k]||0,goal=g[k]||1;const pct=Math.round(val/goal*100);return(
                  <div key={k} style={{marginBottom:12}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:5}}><span style={{fontSize:12,fontWeight:700,color:clr}}>{MACRO[k].label}</span><span style={{fontSize:11,fontFamily:FN.m,color:C.textDim}}>{Math.round(val)} / {goal}g <b style={{color:clr,fontWeight:800,marginLeft:4}}>{pct}%</b></span></div>
                    <div style={{height:7,background:C.surfaceDim,borderRadius:4,overflow:"hidden"}}><div style={{height:"100%",width:`${Math.min(100,pct)}%`,background:clr,borderRadius:4,transition:"width 0.5s ease"}}/></div>
                  </div>
                );})}
              </div>}

              {/* Goal projection — where today is trending based on current pace */}
              {isToday&&(()=>{const curCal=d.calories||0;if(curCal<=0)return null;const h=now.getHours()+now.getMinutes()/60;const frac=Math.max(0.15,Math.min(1,(h-7)/14));if(frac>=0.98)return null;const pj=k=>Math.round((d[k]||0)/frac);const over=pj("calories")>(g.calories||0);return(
                <div style={{...card,marginBottom:14}}>
                  <div style={{...lbl,marginBottom:3}}>Projected Finish</div>
                  <div style={{fontSize:10,color:C.textDim,marginBottom:13}}>If you keep today's pace{over?" · trending over your goal":""}</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:8}}>
                    {[["calories","Cal"],["protein","P"],["carbs","C"],["fat","F"]].map(([k,l2])=>(<div key={k} style={{textAlign:"center"}}><div style={{fontSize:20,fontWeight:800,color:k==="calories"&&over?C.red:MACRO[k].color,fontFamily:FN.m,lineHeight:1}}>{pj(k)}</div><div style={{fontSize:8,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:4}}>{l2}</div></div>))}
                  </div>
                </div>);
              })()}

              {/* This Week — averages, consistency, most-logged */}
              {dietInsights.loggedCount>0&&<div style={{...card,marginBottom:14}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}><span style={{...lbl,margin:0}}>This Week</span><span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>{dietInsights.loggedCount} days logged</span></div>
                <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:16}}>
                  <Ring value={dietInsights.consistency} goal={100} size={72} stroke={7} color={dietInsights.consistency>=80?C.greenBright:dietInsights.consistency>=50?(C.amber||"#E8A33D"):C.red}><div style={{fontSize:17,fontWeight:800,color:C.text,fontFamily:FN.m,lineHeight:1}}>{dietInsights.consistency}<span style={{fontSize:9}}>%</span></div></Ring>
                  <div style={{flex:1}}>
                    <div style={{fontSize:11,fontWeight:700,color:C.text,marginBottom:8}}>Consistency</div>
                    {[["Protein goal",dietInsights.proteinHit,MACRO.protein.color],["Calories in range",dietInsights.calWithin,MACRO.calories.color],["Water goal",dietInsights.waterHit,MACRO.water.color]].map(([l2,v,clr])=>(<div key={l2} style={{display:"flex",justifyContent:"space-between",fontSize:10,marginBottom:4}}><span style={{color:C.textDim}}>{l2}</span><span style={{fontFamily:FN.m,fontWeight:700,color:clr}}>{v}/{dietInsights.loggedCount} days</span></div>))}
                  </div>
                </div>
                <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:8}}>Daily Average</div>
                <div style={{display:"flex",gap:6,marginBottom:12}}>{[["calories","Cal"],["protein","P"],["carbs","C"],["fat","F"],["water","Water"]].map(([k,l2])=>(<div key={k} style={{flex:1,background:C.surfaceDim,borderRadius:8,padding:"9px 2px",textAlign:"center"}}><div style={{fontSize:14,fontWeight:800,color:MACRO[k].color,fontFamily:FN.m,lineHeight:1}}>{dietInsights.avg[k]}</div><div style={{fontSize:7,color:C.textDim,textTransform:"uppercase",marginTop:3}}>{l2}</div></div>))}</div>
                {dietInsights.mostLogged.length>0&&<div style={{fontSize:10,color:C.textDim,lineHeight:1.5}}>Most logged: {dietInsights.mostLogged.map(([nm,c])=>`${nm} (${c}×)`).join(" · ")}</div>}
              </div>}

              {/* Food trends — this month vs last */}
              {foodTrends.length>0&&<div style={{...card,marginBottom:14}}>
                <div style={{...lbl,marginBottom:12}}>Food Trends <span style={{fontSize:8,color:C.textDim,fontWeight:500,textTransform:"none",letterSpacing:0}}>vs last month</span></div>
                {foodTrends.map(t=>(<div key={t.name} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 0"}}><span style={{fontSize:12,color:C.text,fontWeight:600}}>{t.name}</span><span style={{fontSize:12,fontFamily:FN.m,fontWeight:800,color:t.pct>0?C.greenBright:C.red}}>{t.pct>0?"↑":"↓"} {Math.abs(t.pct)}%</span></div>))}
              </div>}

              {/* Smart suggestions — data-driven, non-judgmental */}
              {isToday&&(()=>{const tips=[];const h=now.getHours();if(dietInsights.avg.protein>0&&h>=14&&(d.protein||0)<dietInsights.avg.protein*0.55)tips.push("You're a bit behind your usual protein for this time of day.");if((dietGoals.water||0)>0&&h>=15&&(d.water||0)<(dietGoals.water||64)*0.5)tips.push("You typically drink more water by now — a couple more cups keeps you on pace.");if(dietInsights.avg.calories>0&&h>=19&&(d.calories||0)<dietInsights.avg.calories*0.6)tips.push("You've eaten lighter than your weekly average today.");if(!tips.length)return null;return(
                <div style={{...card,marginBottom:14,borderLeft:`3px solid ${C.accent}`}}>
                  <div style={{...lbl,marginBottom:10}}>Suggestions</div>
                  {tips.map((t,i)=>(<div key={i} style={{display:"flex",gap:8,marginBottom:i<tips.length-1?9:0,alignItems:"flex-start"}}><span style={{color:C.accent,fontSize:13,lineHeight:1.4}}>·</span><span style={{fontSize:12,color:C.textSec||C.text,lineHeight:1.5}}>{t}</span></div>))}
                </div>);
              })()}


              </>}
            </div>);
          })()}
          {/* ═══════════ SLEEP ═══════════ */}
          {gView==="sleep"&&(()=>{
            const sel=sleepFor(vDate);
            const b=SLEEP_BANDS.find(x=>sel!=null&&sel>=x.min&&sel<=x.max);
            const strip=[];for(let i=29;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=dk(d);
              strip.push({key:k,date:d,dayNum:d.getDate(),dayName:d.toLocaleDateString("en-US",{weekday:"short"}).slice(0,2),
                score:typeof sleepLog[k]==="number"?sleepLog[k]:null,isSel:k===vk,isToday:k===dk(now)});}
            const all=Object.values(sleepLog).filter(v=>typeof v==="number");
            const avgAll=all.length?Math.round(all.reduce((a,c)=>a+c,0)/all.length):null;
            const last7=strip.slice(-7).filter(x=>x.score!=null).map(x=>x.score);
            const avg7=last7.length?Math.round(last7.reduce((a,c)=>a+c,0)/last7.length):null;
            const best=all.length?Math.max(...all):null;
            const dist=SLEEP_BANDS.map(bd=>({...bd,n:all.filter(v=>v>=bd.min&&v<=bd.max).length}));
            return(<div>
              {/* Scrolling day calendar — same as Diet / Workouts. Tap a day to view or edit it. */}
              <div ref={sleepCalRef} className="hide-scroll" style={{display:"flex",gap:4,overflowX:"auto",padding:"4px 0",marginBottom:14}}>
                {strip.map(d=>(
                  <div key={d.key} onClick={()=>setVDate(d.date)} style={{flex:"0 0 48px",textAlign:"center",padding:"6px 2px",borderRadius:8,cursor:"pointer",
                    background:d.isSel?C.accent:d.score!=null?`${sleepColor(d.score)}26`:"transparent",
                    border:d.isSel?"1px solid transparent":d.isToday?`1px solid ${C.accent}`:`1px solid ${C.hairline}`,transition:"all 0.2s ease"}}>
                    <div style={{fontSize:9,fontWeight:600,color:d.isSel?"#0B1120":C.textDim,textTransform:"uppercase"}}>{d.dayName}</div>
                    <div className="hero-num" style={{fontSize:15,color:d.isSel?"#0B1120":d.isToday?C.accent:C.text}}>{d.dayNum}</div>
                    <div style={{fontFamily:FN.m,fontSize:9,fontWeight:700,color:d.isSel?"rgba(11,17,32,0.75)":d.score!=null?sleepColor(d.score):C.textDim,marginTop:1}}>{d.score!=null?d.score:"·"}</div>
                  </div>
                ))}
              </div>

              {/* Day entry — ring on the left, everything else in its own column (no overlap) */}
              <div style={{...card,marginBottom:12}}>
                <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:14}}>
                  <span style={{...lbl,margin:0}}>{vk===dk(now)?"Last night":fd(vDate)}</span>
                  <span style={{fontSize:9,color:C.textDim,fontFamily:FN.m}}>Garmin Sleep Score</span>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:18}}>
                  <div style={{flexShrink:0}}>
                    <Ring value={sel||0} goal={100} size={92} stroke={9} color={sleepColor(sel)}>
                      <div style={{fontSize:24,fontWeight:800,color:sel==null?C.textDim:C.text,fontFamily:FN.m,lineHeight:1}}>{sel==null?"—":sel}</div>
                    </Ring>
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    {b&&<div style={{display:"inline-block",fontSize:9,fontWeight:800,color:b.color,background:`${b.color}22`,border:`1px solid ${b.color}55`,borderRadius:6,padding:"3px 8px",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:8}}>{b.name} · {b.min}–{b.max}</div>}
                    <input type="number" inputMode="numeric" min="0" max="100" value={sel==null?"":sel} onChange={e=>setSleepFor(vDate,e.target.value)} placeholder="Enter 0–100" style={{...inp,width:"100%",boxSizing:"border-box",fontFamily:FN.m,fontSize:16,textAlign:"center"}}/>
                  </div>
                </div>
                {b&&<div style={{fontSize:11,color:C.textSec||C.text,lineHeight:1.55,marginTop:12,paddingTop:12,borderTop:`1px solid ${C.hairline}`}}>{b.meaning}</div>}
                {sel==null&&<div style={{fontSize:11,color:C.textDim,lineHeight:1.55,marginTop:12,paddingTop:12,borderTop:`1px solid ${C.hairline}`,fontStyle:"italic",fontFamily:FN.h}}>Open Garmin Connect → Sleep, and enter the score for this night.</div>}
              </div>

              {/* Averages */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:12}}>
                {[["7-day",avg7],["All-time",avgAll],["Best",best]].map(([l2,v])=>(
                  <div key={l2} style={{...card,padding:"12px 6px",textAlign:"center",marginBottom:0}}>
                    <div style={{fontSize:20,fontWeight:800,color:v==null?C.textDim:sleepColor(v),fontFamily:FN.m,lineHeight:1}}>{v??"—"}</div>
                    <div style={{fontSize:8,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.05em",marginTop:5}}>{l2}</div>
                  </div>
                ))}
              </div>

              {/* What the numbers mean (Garmin's official bands) */}
              <div style={{...card}}>
                <div style={{...lbl,marginBottom:4}}>What the score means</div>
                <div style={{fontSize:10,color:C.textDim,lineHeight:1.5,marginBottom:12}}>Garmin blends sleep duration, stage balance (deep / REM / light), restlessness and overnight recovery into one 0–100 score. The global average is <b style={{color:C.text}}>72</b>.</div>
                {dist.map(bd=>(
                  <div key={bd.name} style={{display:"flex",alignItems:"flex-start",gap:10,padding:"9px 0",borderTop:`1px solid ${C.hairline}`}}>
                    <div style={{flexShrink:0,width:52,textAlign:"center"}}>
                      <div style={{fontSize:9,fontWeight:800,color:bd.color,fontFamily:FN.m}}>{bd.min}–{bd.max}</div>
                      <div style={{height:3,background:bd.color,borderRadius:2,marginTop:4}}/>
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8}}>
                        <span style={{fontSize:11,fontWeight:800,color:bd.color,textTransform:"uppercase",letterSpacing:"0.05em"}}>{bd.name}</span>
                        <span style={{fontSize:9,color:C.textDim,fontFamily:FN.m,flexShrink:0}}>{bd.n} {bd.n===1?"night":"nights"}</span>
                      </div>
                      <div style={{fontSize:10.5,color:C.textSec||C.text,lineHeight:1.5,marginTop:3}}>{bd.meaning}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>);
          })()}

          {/* ═══════════ FOOD DATABASE ═══════════ */}
          {showFoodDB&&(()=>{
            const FOOD_ICONS={protein:"🥩",meat:"🥩",beef:"🥩",steak:"🥩",chicken:"🍗",turkey:"🍗",poultry:"🍗",fish:"🐟",salmon:"🐟",egg:"🥚",eggs:"🥚",dairy:"🥛",milk:"🥛",yogurt:"🥛",cheese:"🧀",fruit:"🍎",apple:"🍎",banana:"🍌",berry:"🫐",vegetable:"🥦",veggie:"🥦",broccoli:"🥦",salad:"🥗",carbs:"🍚",rice:"🍚",bread:"🍞",bagel:"🥯",pasta:"🍝",noodle:"🍝",potato:"🥔",oats:"🥣",oatmeal:"🥣",snack:"🍪",dessert:"🍰",sweet:"🍰",drink:"🥤","fast food":"🍔",burger:"🍔",supplement:"💊",shake:"🥤",coffee:"☕",nut:"🥜"};
            const foodIcon=(f)=>{const hay=[...(f.tags||[]),f.name].join(" ").toLowerCase();for(const k in FOOD_ICONS){if(hay.includes(k))return FOOD_ICONS[k];}return null;};
            const relDay=(ts)=>{if(!ts)return "—";const d=Math.floor((Date.now()-new Date(new Date(ts).toDateString()).getTime())/86400000);if(d<=0)return "Today";if(d===1)return "Yesterday";if(d<7)return `${d}d ago`;return fd(ts);};
            const q=dbSearch.trim().toLowerCase();
            let list=foodDB.filter(f=>!q||f.name.toLowerCase().includes(q)||(f.tags||[]).some(t=>t.toLowerCase().includes(q)));
            if(dbSort==="favorites")list=list.filter(f=>favFoods.includes(f.id));
            if(dbSort==="most")list=[...list].sort((a,b)=>(statFor(b.name)?.count||0)-(statFor(a.name)?.count||0));
            else if(dbSort==="newest")list=[...list].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
            else list=[...list].sort((a,b)=>(statFor(b.name)?.last||0)-(statFor(a.name)?.last||0));
            if(dbSort!=="favorites")list=[...list].sort((a,b)=>{const fa=favFoods.includes(a.id),fb=favFoods.includes(b.id);return fa===fb?0:fa?-1:1;});
            return(<div onClick={e=>e.stopPropagation()} data-drawer style={{position:"fixed",inset:0,zIndex:500,background:C.bg,display:"flex",flexDirection:"column"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 18px",borderBottom:`1px solid ${C.hairline}`,flexShrink:0}}>
                <span style={{fontSize:16,fontWeight:800,fontFamily:FN.h,fontStyle:"italic",color:C.text}}>Food Database</span>
                <button onClick={()=>setShowFoodDB(false)} style={{background:C.surfaceDim,border:`1px solid ${C.hairline}`,color:C.text,borderRadius:9,width:34,height:34,fontSize:18,cursor:"pointer",lineHeight:1}}>×</button>
              </div>
              <div style={{flex:1,overflowY:"auto",padding:"14px 16px 90px"}}><div>
              <div style={{position:"relative",marginBottom:12}}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.textDim} strokeWidth="2" strokeLinecap="round" style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)"}}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <input value={dbSearch} onChange={e=>setDbSearch(e.target.value)} placeholder="Search foods or tags…" style={{...inp,width:"100%",paddingLeft:36}}/>
              </div>
              <div style={{display:"flex",gap:5,marginBottom:14,overflowX:"auto"}} className="hide-scroll">{[{k:"recent",l:"Recent"},{k:"most",l:"Most Used"},{k:"newest",l:"Newest"},{k:"favorites",l:"Favorites"}].map(t=>{const on=dbSort===t.k;return(<button key={t.k} onClick={()=>setDbSort(t.k)} style={{flexShrink:0,padding:"7px 14px",borderRadius:20,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:11,fontWeight:700,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.04em"}}>{t.l}</button>);})}</div>
              {list.length===0
                ?<div style={{textAlign:"center",padding:30,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",fontSize:13}}>{foodDB.length===0?"No saved foods yet. Log a food with a serving weight and it'll appear here.":q?`No foods match "${dbSearch}".`:"No favorites yet — tap the star on a food."}</div>
                :list.map(f=>{const st=statFor(f.name);const fav=favFoods.includes(f.id);const icon=foodIcon(f);const pg=k=>f.grams>0?f[k]/f.grams:0;const histOpen=foodHistOpen===f.id;const pgOpen=perGramOpen===f.id;return(
                  <div key={f.id} className="press" style={{...card,marginBottom:10,padding:"15px 16px"}}>
                    {/* Header */}
                    <div style={{display:"flex",alignItems:"flex-start",gap:11,marginBottom:12}}>
                      <div style={{width:38,height:38,borderRadius:11,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,background:icon?C.surfaceDim:`${C.accent}22`}}>{icon||<span style={{fontSize:14,fontWeight:800,color:C.accent}}>{f.name[0]?.toUpperCase()}</span>}</div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:16,fontWeight:700,color:C.text,lineHeight:1.2}}>{f.name}</div>
                        {(f.tags||[]).length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:5}}>{f.tags.map(t=><span key={t} style={{fontSize:8,fontWeight:700,color:C.accent,background:`${C.accent}18`,borderRadius:4,padding:"2px 6px",textTransform:"uppercase",letterSpacing:"0.03em"}}>{t}</span>)}</div>}
                      </div>
                      <button onClick={()=>toggleFav(f.id)} style={{background:"transparent",border:"none",cursor:"pointer",padding:2,flexShrink:0,lineHeight:1}}><svg width="17" height="17" viewBox="0 0 24 24" fill={fav?(C.gold||"#F5B301"):"none"} stroke={fav?(C.gold||"#F5B301"):C.textDim} strokeWidth="2" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></button>
                    </div>
                    {/* Dominant macros for the reference serving */}
                    <div style={{display:"flex",gap:6,marginBottom:6}}>{[["calories","Cal"],["protein","Protein"],["carbs","Carbs"],["fat","Fat"]].map(([k,l2])=>(<div key={k} style={{flex:1,background:C.surfaceDim,borderRadius:9,padding:"10px 4px",textAlign:"center"}}><div style={{fontSize:17,fontWeight:800,color:MACRO[k].color,fontFamily:FN.m,lineHeight:1}}>{Math.round(f[k])}</div><div style={{fontSize:8,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:3}}>{l2}</div></div>))}</div>
                    <div style={{fontSize:9,color:C.textDim,fontFamily:FN.m,textAlign:"center",marginBottom:12}}>per {f.grams}g reference serving</div>
                    {/* Statistics (light) */}
                    <div style={{display:"flex",flexWrap:"wrap",gap:"6px 14px",fontSize:10,color:C.textDim,paddingTop:10,borderTop:`1px solid ${C.hairline}`,marginBottom:2}}>
                      <span>Last used <b style={{color:C.textFaint||C.textDim,fontWeight:600}}>{relDay(st?.last)}</b></span>
                      <span>Logged <b style={{color:C.textFaint||C.textDim,fontWeight:600}}>{st?.count||0}×</b></span>
                      <span>Avg <b style={{color:C.textFaint||C.textDim,fontWeight:600}}>{st?.avgServing||f.grams}g</b></span>
                      <span>Largest <b style={{color:C.textFaint||C.textDim,fontWeight:600}}>{st?.gramsMax||f.grams}g</b></span>
                      <span>Added <b style={{color:C.textFaint||C.textDim,fontWeight:600}}>{f.createdAt?fd(f.createdAt):"—"}</b></span>
                    </div>
                    {/* Collapsible: per-gram + history */}
                    <div style={{display:"flex",gap:8,marginTop:10,marginBottom:pgOpen||histOpen?10:0}}>
                      <button onClick={()=>setPerGramOpen(pgOpen?null:f.id)} style={{fontSize:9,fontWeight:700,color:C.textDim,background:"transparent",border:"none",cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.05em",padding:0}}>{pgOpen?"▾":"▸"} Per-gram</button>
                      <button onClick={()=>setFoodHistOpen(histOpen?null:f.id)} style={{fontSize:9,fontWeight:700,color:C.textDim,background:"transparent",border:"none",cursor:"pointer",textTransform:"uppercase",letterSpacing:"0.05em",padding:0}}>{histOpen?"▾":"▸"} History{st?` (${st.count})`:""}</button>
                    </div>
                    {pgOpen&&<div style={{display:"flex",gap:6,marginBottom:8}}>{[["calories","cal"],["protein","P"],["carbs","C"],["fat","F"]].map(([k,l2])=>(<div key={k} style={{flex:1,background:C.surfaceDim,borderRadius:8,padding:"7px 4px",textAlign:"center"}}><div style={{fontSize:12,fontWeight:700,color:MACRO[k].color,fontFamily:FN.m}}>{pg(k).toFixed(2)}</div><div style={{fontSize:7,color:C.textDim,textTransform:"uppercase",marginTop:1}}>{l2}/g</div></div>))}</div>}
                    {histOpen&&<div style={{marginBottom:8}}>{st&&st.logs.length>0?st.logs.slice(0,8).map((lg,i)=>(<div key={i} style={{display:"flex",justifyContent:"space-between",fontSize:10,padding:"5px 0",borderBottom:i<Math.min(7,st.logs.length-1)?`1px solid ${C.hairline}`:"none"}}><span style={{color:C.textDim}}>{relDay(lg.t)}</span><span style={{fontFamily:FN.m,color:C.text}}>{lg.grams}g · {Math.round(lg.calories)} cal</span></div>)):<div style={{fontSize:10,color:C.textDim,fontStyle:"italic",padding:"4px 0"}}>No logs yet.</div>}</div>}
                    {/* Buttons */}
                    <div style={{display:"flex",gap:6,marginTop:10,paddingTop:10,borderTop:`1px solid ${C.hairline}`}}>
                      <button onClick={()=>openEditFood(f)} style={{flex:1,fontSize:10,fontWeight:700,color:C.text,background:C.surfaceDim,border:"none",borderRadius:8,padding:"8px 0",cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em"}}>Edit</button>
                      <button onClick={()=>duplicateFood(f)} style={{flex:1,fontSize:10,fontWeight:700,color:C.text,background:C.surfaceDim,border:"none",borderRadius:8,padding:"8px 0",cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em"}}>Duplicate</button>
                      <button onClick={()=>deleteFood(f.id)} style={{flex:1,fontSize:10,fontWeight:700,color:C.red,background:"transparent",border:`1px solid ${C.hairline}`,borderRadius:8,padding:"8px 0",cursor:"pointer",fontFamily:FN.b,textTransform:"uppercase",letterSpacing:"0.03em"}}>Delete</button>
                    </div>
                  </div>
                );})}

              {/* Edit / Duplicate food modal */}
              {editFood&&<div onClick={()=>setEditFood(null)} style={{position:"fixed",inset:0,zIndex:300,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
                <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxWidth:440,background:C.surface,borderRadius:"20px 20px 0 0",padding:"22px 20px 28px",maxHeight:"86vh",overflowY:"auto"}}>
                  <div style={{...lbl,marginBottom:14}}>Edit Food</div>
                  <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",marginBottom:3}}>Name</div>
                  <input value={editFood.name} onChange={e=>setEditFood(p=>({...p,name:e.target.value}))} style={{...inp,width:"100%",marginBottom:12}}/>
                  <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",marginBottom:3}}>Reference serving (g)</div>
                  <input type="number" value={editFood.grams} onChange={e=>setEditFood(p=>({...p,grams:e.target.value}))} style={{...inp,width:"100%",fontFamily:FN.m,marginBottom:12}}/>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>{["calories","protein","carbs","fat"].map(k=>(<div key={k}><div style={{fontSize:9,color:MACRO[k].color,fontWeight:700,textTransform:"uppercase",marginBottom:3}}>{MACRO[k].label}</div><input type="number" value={editFood[k]} onChange={e=>setEditFood(p=>({...p,[k]:e.target.value}))} style={{...inp,width:"100%",textAlign:"center",fontFamily:FN.m}}/></div>))}</div>
                  <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",marginBottom:3}}>Tags (comma-separated)</div>
                  <input value={editFood.tagsStr} onChange={e=>setEditFood(p=>({...p,tagsStr:e.target.value}))} placeholder="protein, dinner, high protein" style={{...inp,width:"100%",marginBottom:18}}/>
                  <div style={{display:"flex",gap:8}}><button onClick={()=>setEditFood(null)} style={{...btnG,flex:1}}>Cancel</button><button onClick={()=>saveEditFood(editFood)} style={{...btnB,flex:2}}>Save</button></div>
                </div>
              </div>}
            </div></div></div>);
          })()}

          {gView==="progress"&&(()=>{
            const sp=strengthProgress;
            // ---- card metrics ----
            const bw=bwLog.slice().sort((a,b)=>pd(a.date)-pd(b.date));
            const curW=bw.length?bw[bw.length-1].weight:null;
            const cut30=Date.now()-30*864e5;
            const past=bw.filter(e=>pd(e.date).getTime()<=cut30).slice(-1)[0]||bw[0];
            const wChange=curW!=null&&past?Math.round((curW-past.weight)*10)/10:0;
            const monthStart=new Date();monthStart.setDate(1);monthStart.setHours(0,0,0,0);
            const woThisMonth=wHist.filter(w=>pd(w.date)>=monthStart);
            const exThisMonth=woThisMonth.reduce((a,w)=>a+(w.exercises||[]).length,0);
            const weekKey=(d)=>{const dt=pd(d);const day=(dt.getDay()+6)%7;dt.setDate(dt.getDate()-day);return dk(dt);};
            const weeksWithWo=new Set(wHist.map(w=>weekKey(w.date)));
            let streak=0;let probe=new Date();
            for(let i=0;i<104;i++){if(weeksWithWo.has(weekKey(probe)))streak++;else if(i>0)break;probe.setDate(probe.getDate()-7);}
            const sleepToday=sleepFor(now);
            const scoreClr=sp.score>=70?C.green:sp.score>=45?C.accent:C.red;
            const sleepClr=sleepToday==null?C.textDim:sleepToday>=80?C.green:sleepToday>=60?C.accent:C.red;
            // NOTE: these are plain style objects, NOT components. Defining a component inside this
            // render IIFE gives it a new identity on every keystroke, which remounts the card and makes
            // the weight/sleep inputs lose focus after one character. Host <div>s reconcile instead.
            const sqStyle={...card,padding:"13px 14px 14px",display:"flex",flexDirection:"column",overflow:"hidden"};
            const lblStyle={fontSize:12.5,color:C.textDim,fontWeight:800,textTransform:"uppercase",letterSpacing:"0.04em",textAlign:"center",marginBottom:9,lineHeight:1.2};
            return(<div>
              {/* ═══ FOUR SQUARE METRIC CARDS (2×2) ═══ */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16}}>
                {/* Card 1 — Am I Getting Stronger? */}
                <div style={sqStyle}>
                  <div style={lblStyle}>Am I Getting Stronger?</div>
                  {!sp.hasData
                    ?<div style={{display:"flex",flexDirection:"column",justifyContent:"center",flex:1,fontSize:12,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,lineHeight:1.4}}>Log a few workouts to see your strength trend.</div>
                    :<div style={{display:"flex",flexDirection:"column",justifyContent:"center",flex:1,alignItems:"center",textAlign:"center"}}>
                      <div style={{fontSize:40,fontWeight:800,color:scoreClr,fontFamily:FN.m,lineHeight:1}}>{sp.score}</div>
                      <div style={{fontSize:11,fontWeight:700,color:scoreClr,marginTop:6}}>{sp.score>=70?"Progressing":sp.score>=45?"Holding steady":"Stalling"}</div>
                      {sp.scoreParts&&<div style={{fontSize:9,color:C.textDim,fontFamily:FN.m,marginTop:6}}>1RM {sp.scoreParts.avgE1rmPct>=0?"+":""}{Math.round(sp.scoreParts.avgE1rmPct)}% · Vol {sp.scoreParts.avgVolPct>=0?"+":""}{Math.round(sp.scoreParts.avgVolPct)}%</div>}
                    </div>}
                </div>
                {/* Card 2 — Streak + Exercises this month */}
                <div style={sqStyle}>
                  <div style={lblStyle}>Streak · This Month</div>
                  <div style={{display:"flex",flexDirection:"column",justifyContent:"center",flex:1,gap:12}}>
                    <div style={{textAlign:"center"}}>
                      <div style={{fontSize:34,fontWeight:800,color:streak>0?C.accent:C.textDim,fontFamily:FN.m,lineHeight:1}}>{streak}<span style={{fontSize:14}}>🔥</span></div>
                      <div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:3}}>Week Streak</div>
                    </div>
                    <div style={{borderTop:`1px solid ${C.hairline}`,paddingTop:10,textAlign:"center"}}>
                      <div style={{fontSize:20,fontWeight:800,color:C.text,fontFamily:FN.m,lineHeight:1}}>{exThisMonth}<span style={{fontSize:11,color:C.textDim}}> ex</span></div>
                      <div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.04em",marginTop:3}}>{woThisMonth.length} workout{woThisMonth.length!==1?"s":""}</div>
                    </div>
                  </div>
                </div>
                {/* Card 3 — Sleep Score */}
                <div id="sleep-card" style={{display:"contents"}}><div style={sqStyle}>
                  <div style={lblStyle}>Sleep Score</div>
                  <div style={{display:"flex",flexDirection:"column",justifyContent:"center",flex:1,alignItems:"center"}}>
                    <div style={{fontSize:40,fontWeight:800,color:sleepClr,fontFamily:FN.m,lineHeight:1}}>{sleepToday==null?"—":sleepToday}</div>
                    <div style={{fontSize:9,color:C.textDim,marginTop:4,fontFamily:FN.m}}>{sleepStats.avg!=null?`7-day avg ${sleepStats.avg}`:"today"}</div>
                    <div style={{display:"flex",gap:5,marginTop:10,width:"100%"}}>
                      <input type="number" inputMode="numeric" value={sleepDraft} onChange={e=>setSleepDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&sleepDraft!==""){setSleepFor(now,sleepDraft);setSleepDraft("");}}} placeholder="Enter" style={{...inp,flex:1,fontFamily:FN.m,fontSize:12,padding:"7px 8px",textAlign:"center"}}/>
                      <button onClick={()=>{if(sleepDraft!==""){setSleepFor(now,sleepDraft);setSleepDraft("");}}} style={{...btnB,padding:"7px 12px",fontSize:11}}>Log</button>
                    </div>
                  </div>
                </div></div>
                {/* Card 4 — My Weight */}
                <div style={sqStyle}>
                  <div style={lblStyle}>My Weight</div>
                  <div style={{display:"flex",flexDirection:"column",justifyContent:"center",flex:1,alignItems:"center"}}>
                    <div style={{fontSize:34,fontWeight:800,color:C.text,fontFamily:FN.m,lineHeight:1}}>{curW==null?"—":curW}<span style={{fontSize:13,color:C.textDim}}> lb</span></div>
                    {curW!=null&&wChange!==0&&<div style={{fontSize:10,fontWeight:700,color:wChange<0?C.green:C.accent,marginTop:4,fontFamily:FN.m}}>{wChange>0?"↑":"↓"} {Math.abs(wChange)} · 30d</div>}
                    <div style={{display:"flex",gap:5,marginTop:10,width:"100%"}}>
                      <input type="number" step="0.1" inputMode="decimal" value={nBW} onChange={e=>setNBW(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){const w=parseFloat(nBW);if(w){setBwLog(p=>[...p,{date:dk(now),weight:w}]);setNBW("");}}}} placeholder="Enter" style={{...inp,flex:1,fontFamily:FN.m,fontSize:12,padding:"7px 8px",textAlign:"center"}}/>
                      <button onClick={()=>{const w=parseFloat(nBW);if(w){setBwLog(p=>[...p,{date:dk(now),weight:w}]);setNBW("");}}} style={{...btnB,padding:"7px 12px",fontSize:11}}>Log</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* ═══ SEVEN WORKOUT SPLITS (sourced from My Workouts) — horizontal, scrollable ═══ */}
              <div style={{...lbl,marginBottom:10}}>Progress by Split</div>
              <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:4,marginBottom:progSplit?16:20}} className="hide-scroll">
                {orderedSplitKeys.map(key=>{const clr=spClr(key)||C.accent;const on=progSplit===key;const exCount=(splits[key]||[]).length;return(
                  <button key={key} onClick={()=>{setProgSplit(on?null:key);setSplitGraphEx([]);}} style={{flexShrink:0,minWidth:96,padding:"12px 14px",borderRadius:12,border:`1.5px solid ${on?clr:C.hairline}`,background:on?`${clr}1A`:"transparent",cursor:"pointer",textAlign:"left",transition:"all 0.15s ease"}}>
                    <div style={{fontSize:12.5,fontWeight:800,color:clr,textTransform:"uppercase",letterSpacing:"0.03em"}}>{key}</div>
                    <div style={{fontSize:9,color:C.textDim,marginTop:3,fontFamily:FN.m}}>{isCardioSplit(key)?"cardio":`${exCount} ex`}</div>
                  </button>
                );})}
              </div>

              {/* ═══ PER-SPLIT ANALYTICS ═══ */}
              {progSplit&&!isCardioSplit(progSplit)&&(()=>{
                const exNames=splits[progSplit]||[];
                const clr=spClr(progSplit)||C.accent;
                const shown=splitGraphEx.length?splitGraphEx:exNames.filter(n=>(splitExerciseSeries[n]||[]).length>0).slice(0,2);
                const rangeDays=splitGraphRange==="all"?99999:parseInt(splitGraphRange);
                const cutT=Date.now()-rangeDays*864e5;
                // build chart rows: union of dates across shown exercises
                const dateSet=new Set();
                shown.forEach(n=>(splitExerciseSeries[n]||[]).forEach(p=>{if(pd(p.date).getTime()>=cutT)dateSet.add(p.date);}));
                const dates=[...dateSet].sort((a,b)=>pd(a)-pd(b));
                const chartRows=dates.map(d=>{const row={date:d,label:fd(d)};shown.forEach(n=>{const pt=(splitExerciseSeries[n]||[]).find(p=>p.date===d);if(pt){row[n+"__w"]=pt.weight;row[n+"__r"]=pt.reps;}});return row;});
                const palette=["#E8A33D","#3B82F6","#22C55E","#A78BFA","#EC4899","#14B8A6","#F59E0B"];
                const colorFor=n=>palette[exNames.indexOf(n)%palette.length];
                const hasChartData=chartRows.length>0&&shown.length>0;
                return(
                <div style={{...card,marginBottom:16}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
                    <span style={{fontSize:13,fontWeight:800,color:clr,textTransform:"uppercase",letterSpacing:"0.04em"}}>{progSplit} progression</span>
                  </div>
                  {/* graph controls: range + metric */}
                  <div style={{display:"flex",gap:6,marginBottom:8,flexWrap:"wrap"}}>
                    {[["7","1W"],["30","1M"],["90","3M"],["180","6M"],["365","1Y"],["all","All"]].map(([k,l])=>{const on=splitGraphRange===k;return(
                      <button key={k} onClick={()=>setSplitGraphRange(k)} style={{padding:"5px 10px",borderRadius:7,border:`1px solid ${on?clr:C.hairline}`,background:on?clr:"transparent",color:on?"#fff":C.textDim,fontSize:10,fontWeight:700,fontFamily:FN.m,cursor:"pointer"}}>{l}</button>
                    );})}
                  </div>
                  <div style={{display:"flex",gap:6,marginBottom:12}}>
                    {[["weight","Weight"],["reps","Reps"],["both","Both"]].map(([k,l])=>{const on=splitGraphMetric===k;return(
                      <button key={k} onClick={()=>setSplitGraphMetric(k)} style={{flex:1,padding:"7px 0",borderRadius:8,border:`1px solid ${on?clr:C.hairline}`,background:on?`${clr}22`:"transparent",color:on?clr:C.textDim,fontSize:11,fontWeight:800,fontFamily:FN.b,cursor:"pointer",textTransform:"uppercase"}}>{l}</button>
                    );})}
                  </div>
                  {/* the chart */}
                  {hasChartData?
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={chartRows} margin={{top:5,right:8,left:-18,bottom:0}}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.hairline} vertical={false}/>
                      <XAxis dataKey="label" tick={{fontSize:9,fill:C.textDim}} tickLine={false} axisLine={{stroke:C.hairline}}/>
                      <YAxis yAxisId="w" tick={{fontSize:9,fill:C.textDim}} tickLine={false} axisLine={false} width={34} hide={splitGraphMetric==="reps"}/>
                      <YAxis yAxisId="r" orientation="right" tick={{fontSize:9,fill:C.textDim}} tickLine={false} axisLine={false} width={28} hide={splitGraphMetric==="weight"}/>
                      <Tooltip content={<Tip/>}/>
                      {shown.map(n=>[
                        (splitGraphMetric==="weight"||splitGraphMetric==="both")&&<Line key={n+"w"} yAxisId="w" type="monotone" dataKey={n+"__w"} name={splitGraphMetric==="both"?`${n} (lb)`:n} stroke={colorFor(n)} strokeWidth={2} dot={{r:2.5}} connectNulls/>,
                        (splitGraphMetric==="reps"||splitGraphMetric==="both")&&<Line key={n+"r"} yAxisId="r" type="monotone" dataKey={n+"__r"} name={splitGraphMetric==="both"?`${n} (reps)`:n} stroke={colorFor(n)} strokeWidth={2} strokeDasharray={splitGraphMetric==="both"?"4 3":undefined} dot={{r:2.5}} connectNulls/>
                      ])}
                    </LineChart>
                  </ResponsiveContainer>
                  :<div style={{padding:"28px 0",textAlign:"center",fontSize:12,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>Not enough logged data to plot yet.</div>}
                  {splitGraphMetric==="both"&&<div style={{fontSize:9,color:C.textDim,textAlign:"center",marginTop:6,fontFamily:FN.m}}>Solid = weight (left axis) · Dashed = reps (right axis)</div>}
                  {/* exercise checkboxes */}
                  <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:12,paddingTop:12,borderTop:`1px solid ${C.hairline}`}}>
                    {exNames.map(n=>{const sel=shown.includes(n);const has=(splitExerciseSeries[n]||[]).length>0;return(
                      <button key={n} onClick={()=>setSplitGraphEx(cur=>{const base=cur.length?cur:shown;return base.includes(n)?base.filter(x=>x!==n):[...base,n];})} style={{display:"flex",alignItems:"center",gap:5,padding:"5px 9px",borderRadius:16,border:`1px solid ${sel?colorFor(n):C.hairline}`,background:sel?`${colorFor(n)}22`:"transparent",cursor:has?"pointer":"default",opacity:has?1:0.4,fontSize:10.5,fontWeight:600,color:sel?colorFor(n):C.textDim}}><span style={{width:7,height:7,borderRadius:"50%",background:sel?colorFor(n):C.hairline}}/>{n}</button>
                    );})}
                  </div>
                </div>);
              })()}

              {/* per-split exercise list with status */}
              {progSplit&&!isCardioSplit(progSplit)&&(()=>{
                const exNames=splits[progSplit]||[];
                return(
                <div style={{...card,marginBottom:16}}>
                  <div style={{...lbl,marginBottom:10}}>Exercises</div>
                  <div style={{display:"flex",flexDirection:"column",gap:2}}>
                    {exNames.map(n=>{const s=splitExerciseSeries[n]||[];const last=s[s.length-1];const st=exerciseStatus(n);return(
                      <div key={n} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 0",borderTop:`1px solid ${C.hairline}`}}>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{fontSize:13,fontWeight:600,color:C.text}}>{n}</div>
                          <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginTop:2}}>{last?`${last.weight} lb × ${last.reps}${s.length>1?` · from ${s[0].weight}×${s[0].reps}`:""}`:"not logged yet"}</div>
                        </div>
                        <span style={{fontSize:10,fontWeight:800,color:st.clr,fontFamily:FN.m,textTransform:"uppercase",letterSpacing:"0.03em",whiteSpace:"nowrap"}}>{st.dir>0?"↑ ":st.dir<0?"↓ ":""}{st.label}</span>
                      </div>
                    );})}
                  </div>
                </div>);
              })()}
              {progSplit&&isCardioSplit(progSplit)&&<div style={{...card,marginBottom:16,padding:"24px 16px",textAlign:"center",fontSize:12,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>Cardio splits track distance & time — see them in your workout timeline below.</div>}

              {/* ═══ WORKOUT CALENDAR (moved & expanded from My Workouts) ═══ */}
              <div style={{...lbl,marginBottom:10}}>Workout Calendar</div>
              {wHist.length===0
                ?<div style={{...card,padding:"24px 16px",textAlign:"center",fontSize:12.5,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>No workouts logged yet.</div>
                :(()=>{
                  const wByDate={};wHist.forEach(w=>{(wByDate[w.date]=wByDate[w.date]||[]).push(w);});
                  const latestDay=[...wHist].sort((a,b)=>pd(b.date)-pd(a.date))[0].date;
                  const selDay=progCalDay||latestDay;
                  const selWos=wByDate[selDay]||[];
                  const todayMid=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
                  const hAtCurrent=healthCalView==="month"?(healthAnchor.getFullYear()===now.getFullYear()&&healthAnchor.getMonth()===now.getMonth()):(weekStartOf(healthAnchor).getTime()===weekStartOf(now).getTime());
                  const hWeek=weekOf(healthAnchor);
                  const hLabel=healthCalView==="month"?healthAnchor.toLocaleDateString("en-US",{month:"long",year:"numeric"}):`${fd(hWeek[0])} – ${fd(hWeek[6])}`;
                  const navBtn=(dis)=>({background:C.surfaceDim,border:`1px solid ${C.hairline}`,borderRadius:8,width:28,height:28,color:dis?C.hairline:C.textSec,fontSize:15,lineHeight:1,cursor:dis?"default":"pointer",padding:0,flexShrink:0});
                  const dayBox=(cd,variant)=>{const k=dk(cd);const wos=wByDate[k]||[];const has=wos.length>0;const clr=has?(spClr(wos[0].split)||C.accent):null;const isToday=k===dk(now);const isSel=selDay===k;const future=cd.getTime()>todayMid;const label=has?(wos.length>1?`${wos.length}×`:String(wos[0].split).slice(0,3).toUpperCase()):"";
                    if(variant==="month")return(<button key={k} onClick={()=>{if(has&&!future)setProgCalDay(k);}} className={has?"press":""} style={{aspectRatio:"1",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",borderRadius:8,opacity:future?0.35:1,background:isSel?(clr||C.accent):has?`${clr}22`:"transparent",border:isSel?"1px solid transparent":has?`1px solid ${clr}`:isToday?`1px solid ${C.accent}`:`1px solid ${C.hairline}`,cursor:(has&&!future)?"pointer":"default",padding:0}}>
                      <span style={{fontFamily:FN.m,fontSize:12,fontWeight:isToday||isSel?800:600,color:isSel?C.btnText:isToday?C.accent:C.text,lineHeight:1}}>{cd.getDate()}</span>
                      {has&&<span style={{width:4,height:4,borderRadius:"50%",background:isSel?C.btnText:clr,marginTop:3}}/>}
                    </button>);
                    return(<button key={k} onClick={()=>{if(has&&!future)setProgCalDay(k);}} className={has?"press":""} style={{flex:1,minWidth:0,textAlign:"center",padding:"8px 0",borderRadius:10,opacity:future?0.4:1,background:isSel?(clr||C.accent):C.surfaceDim,border:isSel?"1px solid transparent":has?`1px solid ${clr}`:isToday?`1px solid ${C.accent}`:`1px solid ${C.hairline}`,cursor:(has&&!future)?"pointer":"default"}}>
                      <div style={{fontSize:9,fontWeight:700,color:isSel?C.btnText:C.textSec,textTransform:"uppercase",letterSpacing:"0.04em"}}>{DOW2[cd.getDay()]}</div>
                      <div style={{fontFamily:FN.m,fontSize:18,fontWeight:800,color:isSel?C.btnText:isToday?C.accent:C.text,lineHeight:1.1,marginTop:2}}>{cd.getDate()}</div>
                      <div style={{fontFamily:FN.m,fontSize:8,fontWeight:700,color:isSel?C.btnText:has?clr:"transparent",marginTop:3,whiteSpace:"nowrap",overflow:"hidden",minHeight:10}}>{label||"·"}</div>
                    </button>);};
                  return(<div>
                    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8,gap:8}}>
                      <span style={{fontSize:12,fontFamily:FN.m,fontWeight:700,color:C.textSec,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{hLabel}</span>
                      <div style={{display:"flex",alignItems:"center",gap:5,flexShrink:0}}>
                        <button className="press" onClick={healthPrev} title={healthCalView==="month"?"Previous month":"Previous week"} style={navBtn(false)}>‹</button>
                        <button className="press" onClick={healthNext} disabled={hAtCurrent} title={healthCalView==="month"?"Next month":"Next week"} style={navBtn(hAtCurrent)}>›</button>
                        <button className="press" onClick={()=>setHealthCalView(v=>v==="week"?"month":"week")} style={{...btnG,fontSize:10,padding:"6px 10px"}}>{healthCalView==="week"?"Month":"Week"}</button>
                      </div>
                    </div>
                    {healthCalView==="week"
                      ?<div ref={progCalRef} data-swiperow {...makeSwipe(healthCalTouch,healthPrev,healthNext)} style={{display:"flex",gap:4,padding:"4px 0 12px",touchAction:"pan-y"}}>
                        {hWeek.map(cd=>dayBox(cd,"week"))}
                      </div>
                      :<div ref={progCalRef} data-swiperow {...makeSwipe(healthCalTouch,healthPrev,healthNext)} style={{padding:"4px 0 12px",touchAction:"pan-y"}}>
                        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:3}}>
                          {["S","M","T","W","T","F","S"].map((d,i)=><div key={"h"+i} style={{textAlign:"center",fontSize:9,fontWeight:700,color:C.textSec,padding:"2px 0"}}>{d}</div>)}
                          {monthGridCells(healthAnchor.getFullYear(),healthAnchor.getMonth()).map((cd,i)=>cd?dayBox(cd,"month"):<div key={"e"+i}/>)}
                        </div>
                      </div>}
                    <div style={{...card,padding:"14px 16px"}}>
                      <div style={{fontSize:11,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:selWos.length?12:0}}>{pd(selDay).toLocaleDateString("en-US",{weekday:"long"})}, {fd(selDay)}</div>
                      {selWos.length===0
                        ?<div style={{fontSize:12.5,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>No workout this day.</div>
                        :selWos.map((w,wi)=>{const clr=spClr(w.split)||C.accent;const exCount=(w.exercises||[]).length;const setCount=(w.exercises||[]).reduce((a,e)=>a+(e.sets||[]).length,0);const vol=(w.exercises||[]).reduce((a,e)=>a+(e.sets||[]).reduce((x,s)=>x+(s.w||0)*(s.r||0),0),0);return(
                          <div key={wi} style={{marginTop:wi?16:0,paddingTop:wi?14:0,borderTop:wi?`1px solid ${C.hairline}`:"none"}}>
                            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:(w.type!=="cardio"&&(w.exercises||[]).length)?8:0}}>
                              <div style={{width:34,height:34,borderRadius:9,background:`${clr}1A`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{w.type==="cardio"?<span style={{fontSize:16}}>🏃</span>:<DumbbellIcon size={16} color={clr}/>}</div>
                              <div style={{flex:1,minWidth:0}}>
                                <div style={{fontSize:14,fontWeight:800,color:clr,textTransform:"uppercase",letterSpacing:"0.04em"}}>{w.split}</div>
                                <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginTop:2}}>{w.type==="cardio"?`${w.distance} ${w.distUnit||"mi"}${w.timeMin?` · ${Math.round(w.timeMin)}m`:""}`:`${exCount} ex · ${setCount} sets${vol>0?` · ${vol>=1000?(vol/1000).toFixed(1)+"k":vol} vol`:""}`}</div>
                              </div>
                            </div>
                            {w.type!=="cardio"&&(w.exercises||[]).map((ex,ei)=>(
                              <div key={ei} style={{marginTop:8,paddingLeft:44}}>
                                <div style={{fontSize:11.5,fontWeight:700,color:C.text,marginBottom:4}}>{ex.name}</div>
                                <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                                  {ex.kind==="cardio"?<span style={{fontSize:10,color:C.textDim,fontFamily:FN.m}}>{ex.distance} {ex.distUnit||"mi"} · {Math.round(ex.timeMin||0)}m</span>
                                  :(ex.sets||[]).map((s,si)=>(<span key={si} style={{fontSize:10,fontFamily:FN.m,color:C.textDim,background:C.surfaceDim,borderRadius:5,padding:"2px 7px"}}>{s.w||0}×{s.r||0}</span>))}
                                </div>
                              </div>
                            ))}
                          </div>
                        );})}
                    </div>
                  </div>);
                })()}
            </div>);
          })()}
        </div>}

        {/* ═══ MY FINANCES ═══ */}
        {menuTab==="budget"&&<div className="tab-content">
          {(()=>{
            const GRN=C.green,RED=C.red;
            const RANGES=["1W","1M","3M","6M","1Y","All"];
            const rngBtn=on=>({flex:1,padding:"6px 0",borderRadius:8,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:10,fontWeight:800,fontFamily:FN.b,cursor:"pointer"});
            const rangeBar=(cur,set)=>(<div style={{display:"flex",gap:4,marginTop:8}}>{RANGES.map(r=>(<button key={r} onClick={()=>set(r)} style={rngBtn(cur===r)}>{r}</button>))}</div>);
            const curMonthKey=`${bY}-${String(bM+1).padStart(2,"0")}`;
            const rangeCutoff=code=>{if(code==="all"||code==="All")return null;const map={"1W":7,"1M":30,"3M":90,"6M":180,"1Y":365};const d=new Date();d.setDate(d.getDate()-(map[code]||90));return dk(d);};
            const graphData=code=>{const cut=rangeCutoff(code);if(!cut)return worthHistory;const idx=worthHistory.findIndex(pt=>pt.date>=cut);if(idx<=0)return worthHistory;return worthHistory.slice(Math.max(0,idx-1));};
            const nwData=graphData(nwRange),debtData=graphData(debtRange);
            const nwTrendR=nwData.length?nwData[nwData.length-1].worth-nwData[0].worth:0;
            const debtTrendR=debtData.length?debtData[debtData.length-1].debt-debtData[0].debt:0;
            const effFilter=f=>({mode:f.mode,monthKey:f.monthKey||curMonthKey,startKey:f.startKey||curMonthKey,endKey:f.endKey||curMonthKey});
            const periodPred=f=>{const e=effFilter(f);return s=>{if(e.mode==="all")return true;const k=s.slice(0,7);if(e.mode==="month")return k===e.monthKey;return k>=e.startKey&&k<=e.endKey;};};
            const filterControls=(f,set)=>{const e=effFilter(f);return(<div style={{marginBottom:8}}>
              <div style={{display:"flex",gap:3,marginBottom:5}}>{[["month","Month"],["range","Range"],["all","All"]].map(([k,l])=>{const on=f.mode===k;return(<button key={k} onClick={()=>set(p=>({...p,mode:k,monthKey:p.monthKey||curMonthKey,startKey:p.startKey||curMonthKey,endKey:p.endKey||curMonthKey}))} style={{flex:1,padding:"4px 0",borderRadius:6,border:`1px solid ${on?C.accent:C.hairline}`,background:on?C.accent:"transparent",color:on?C.btnText:C.textDim,fontSize:9,fontWeight:800,fontFamily:FN.b,cursor:"pointer"}}>{l}</button>);})}</div>
              {f.mode==="month"&&<input type="month" value={e.monthKey} onChange={ev=>set(p=>({...p,monthKey:ev.target.value}))} style={{...inp,padding:"5px 8px",fontSize:10,width:"100%",boxSizing:"border-box"}}/>}
              {f.mode==="range"&&<div style={{display:"flex",gap:4,alignItems:"center"}}><input type="month" value={e.startKey} onChange={ev=>set(p=>({...p,startKey:ev.target.value}))} style={{...inp,padding:"5px 5px",fontSize:9,flex:1,boxSizing:"border-box"}}/><span style={{fontSize:9,color:C.textDim}}>→</span><input type="month" value={e.endKey} onChange={ev=>set(p=>({...p,endKey:ev.target.value}))} style={{...inp,padding:"5px 5px",fontSize:9,flex:1,boxSizing:"border-box"}}/></div>}
            </div>);};
            // Income vs Expenses
            const iePred=periodPred(ieFilter);let ieInc=0,ieExp=0;allTx.forEach(t=>{if(t.type==="transfer"||!iePred(t.date))return;if(t.type==="in")ieInc+=t.amount;else ieExp+=t.amount;});
            const ieData=[{name:"Income",value:Math.round(ieInc*100)/100,color:GRN},{name:"Expenses",value:Math.round(ieExp*100)/100,color:RED}].filter(d=>d.value>0);
            // Spending by Category
            const scPred=periodPred(scFilter);const scm={};allTx.forEach(t=>{if(t.type!=="out"||!scPred(t.date))return;const c=t.category||"Other";scm[c]=(scm[c]||0)+t.amount;});
            const scAll=Object.entries(scm).map(([name,value])=>({name,value:Math.round(value*100)/100,color:CAT_COLORS[name]||CAT_COLORS.Other})).sort((a,b)=>b.value-a.value);
            const scData=scCats?scAll.filter(c=>scCats.has(c.name)):scAll;
            const toggleCat=name=>setScCats(prev=>{const base=prev?new Set(prev):new Set(scAll.map(c=>c.name));if(base.has(name))base.delete(name);else base.add(name);return base.size===scAll.length?null:base;});
            const scTot=scData.reduce((a,x)=>a+x.value,0);
            // Cash Flow Trend (daily net over range)
            const cfCut=rangeCutoff(cfRange);const cfByDay={};allTx.forEach(t=>{if(t.type==="transfer")return;if(cfCut&&t.date<cfCut)return;cfByDay[t.date]=(cfByDay[t.date]||0)+(t.type==="in"?t.amount:-t.amount);});
            const cfData=Object.keys(cfByDay).sort().map(d=>({date:d,label:fd(d),net:Math.round(cfByDay[d]*100)/100}));
            return(<>
              {/* ═══ NET WORTH graph (stock-chart style, time-range selectable) ═══ */}
              <div style={{...card,padding:"14px 16px",marginBottom:10,background:`linear-gradient(160deg, ${netWorthColor}14, ${netWorthColor}03)`,border:`1px solid ${netWorthColor}44`}}>
                <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:3}}>
                  <span style={{fontSize:10,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.07em"}}>Net Worth</span>
                  <span style={{fontSize:9.5,fontFamily:FN.m,color:nwTrendR>=0?GRN:RED}}>{nwTrendR>=0?"▲":"▼"} ${Math.abs(nwTrendR).toFixed(0)} · {nwRange}</span>
                </div>
                <div style={{fontSize:24,fontWeight:800,color:netWorthColor,fontFamily:FN.m,lineHeight:1.1,marginBottom:8}}>${netWorth.toFixed(2)}</div>
                {nwData.length>=2?<ResponsiveContainer width="100%" height={130}><LineChart data={nwData} margin={{top:6,right:6,left:-12,bottom:0}}>
                  <CartesianGrid stroke={C.hairline} strokeDasharray="2 4" vertical={false}/>
                  <XAxis dataKey="date" tickFormatter={fd} tick={{fontSize:8,fill:C.textDim}} axisLine={false} tickLine={false} minTickGap={28}/>
                  <YAxis tick={{fontSize:8,fill:C.textDim}} axisLine={false} tickLine={false} width={40}/>
                  <Tooltip content={<Tip />} cursor={{stroke:netWorthColor,strokeDasharray:"3 3"}}/>
                  <Line type="monotone" dataKey="worth" stroke={netWorthColor} strokeWidth={2.5} dot={false} isAnimationActive={false}/>
                </LineChart></ResponsiveContainer>:<div style={{height:130,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>Not enough history in this range yet.</div>}
                {rangeBar(nwRange,setNwRange)}
              </div>
              {/* ═══ DEBT graph ═══ */}
              <div style={{...card,padding:"14px 16px",marginBottom:12,background:`linear-gradient(160deg, ${debtColor}14, ${debtColor}03)`,border:`1px solid ${debtColor}44`}}>
                <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:3}}>
                  <span style={{fontSize:10,fontWeight:800,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.07em"}}>Debt</span>
                  <span style={{fontSize:9.5,fontFamily:FN.m,color:debtTrendR<=0?GRN:RED}}>{debtTrendR<=0?"▼":"▲"} ${Math.abs(debtTrendR).toFixed(0)} · {debtRange}</span>
                </div>
                <div style={{fontSize:24,fontWeight:800,color:debtColor,fontFamily:FN.m,lineHeight:1.1,marginBottom:8}}>${debt.toFixed(2)}</div>
                {debtData.length>=2?<ResponsiveContainer width="100%" height={130}><LineChart data={debtData} margin={{top:6,right:6,left:-12,bottom:0}}>
                  <CartesianGrid stroke={C.hairline} strokeDasharray="2 4" vertical={false}/>
                  <XAxis dataKey="date" tickFormatter={fd} tick={{fontSize:8,fill:C.textDim}} axisLine={false} tickLine={false} minTickGap={28}/>
                  <YAxis tick={{fontSize:8,fill:C.textDim}} axisLine={false} tickLine={false} width={40}/>
                  <Tooltip content={<Tip />} cursor={{stroke:debtColor,strokeDasharray:"3 3"}}/>
                  <Line type="monotone" dataKey="debt" stroke={debtColor} strokeWidth={2.5} dot={false} isAnimationActive={false}/>
                </LineChart></ResponsiveContainer>:<div style={{height:130,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>Not enough history in this range yet.</div>}
                {rangeBar(debtRange,setDebtRange)}
              </div>

              {/* ═══ ACCOUNT GRID (2×2 — every balance is derived from the ledger below, never typed in directly) ═══ */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
            {ACCT_META.map(a=>{
              const bal=acctNow[a.key],trend=bal-acct30Ago[a.key],trendGood=a.key==="credit"?trend<=0:trend>=0;
              return(<div key={a.key} style={{...card,padding:"12px 14px"}}>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}><span style={{fontSize:15}}>{a.icon}</span><span style={{fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.04em"}}>{a.label}</span></div>
                <div style={{fontSize:16,fontWeight:700,color:a.key==="credit"&&bal>0?C.red:C.text,fontFamily:FN.m}}>${bal.toFixed(2)}</div>
                {Math.abs(trend)>=0.01&&<div style={{fontSize:9,fontWeight:600,color:trendGood?C.green:C.red,fontFamily:FN.m,marginTop:2}}>{trend>=0?"↑":"↓"}${Math.abs(trend).toFixed(2)}<span style={{color:C.textDim,fontWeight:500}}> /30d</span></div>}
              </div>);
            })}
          </div>

              {/* ═══ TWO PIES — Income vs Expenses · Spending by Category ═══ */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
                <div style={{...card,padding:"12px 12px"}}>
                  <div style={{...lbl,marginBottom:8,fontSize:10}}>Income vs Expenses</div>
                  {filterControls(ieFilter,setIeFilter)}
                  {ieData.length?<><ResponsiveContainer width="100%" height={118}><PieChart><Pie data={ieData} cx="50%" cy="50%" innerRadius={30} outerRadius={50} paddingAngle={2} dataKey="value" stroke="none">{ieData.map((e,i)=><Cell key={i} fill={e.color}/>)}</Pie><Tooltip content={<Tip />}/></PieChart></ResponsiveContainer>
                  <div style={{marginTop:4}}>
                    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:3}}><span style={{display:"flex",alignItems:"center",gap:5,fontSize:10,color:C.text}}><span style={{width:8,height:8,borderRadius:2,background:GRN}}/>Income</span><span style={{fontSize:10,fontWeight:700,fontFamily:FN.m,color:GRN}}>${ieInc.toFixed(0)}</span></div>
                    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:3}}><span style={{display:"flex",alignItems:"center",gap:5,fontSize:10,color:C.text}}><span style={{width:8,height:8,borderRadius:2,background:RED}}/>Expenses</span><span style={{fontSize:10,fontWeight:700,fontFamily:FN.m,color:RED}}>${ieExp.toFixed(0)}</span></div>
                    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",paddingTop:4,borderTop:`1px solid ${C.hairline}`}}><span style={{fontSize:10,fontWeight:700,color:C.textDim}}>Net</span><span style={{fontSize:11,fontWeight:800,fontFamily:FN.m,color:(ieInc-ieExp)>=0?GRN:RED}}>{(ieInc-ieExp)>=0?"+":"−"}${Math.abs(ieInc-ieExp).toFixed(0)}</span></div>
                  </div></>:<div style={{height:118,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,textAlign:"center"}}>No income or expenses in this period.</div>}
                </div>
                <div style={{...card,padding:"12px 12px"}}>
                  <div style={{...lbl,marginBottom:8,fontSize:10}}>Spending by Category</div>
                  {filterControls(scFilter,setScFilter)}
                  {scData.length?<ResponsiveContainer width="100%" height={118}><PieChart><Pie data={scData} cx="50%" cy="50%" innerRadius={30} outerRadius={50} paddingAngle={2} dataKey="value" stroke="none">{scData.map((e,i)=><Cell key={i} fill={e.color}/>)}</Pie><Tooltip content={<Tip />}/></PieChart></ResponsiveContainer>:<div style={{height:118,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,textAlign:"center"}}>No spending in this period.</div>}
                  {scData.length>0&&<div style={{marginTop:4}}>{scData.slice(0,5).map(c=>{const pct=scTot>0?Math.round(c.value/scTot*100):0;return(<div key={c.name} style={{display:"flex",alignItems:"center",gap:5,marginBottom:3}}><span style={{width:7,height:7,borderRadius:2,background:c.color,flexShrink:0}}/><span style={{fontSize:9.5,color:C.text,flex:1,minWidth:0,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{c.name}</span><span style={{fontSize:9.5,fontWeight:700,fontFamily:FN.m,color:C.text}}>${c.value.toFixed(0)}</span><span style={{fontSize:8,color:C.textDim,fontFamily:FN.m,width:24,textAlign:"right"}}>{pct}%</span></div>);})}</div>}
                  {scAll.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:8,paddingTop:8,borderTop:`1px solid ${C.hairline}`}}>{scAll.map(c=>{const active=!scCats||scCats.has(c.name);return(<button key={c.name} onClick={()=>toggleCat(c.name)} style={{display:"flex",alignItems:"center",gap:4,padding:"3px 7px",borderRadius:12,border:`1px solid ${active?c.color:C.hairline}`,background:active?`${c.color}22`:"transparent",color:active?C.text:C.textDim,fontSize:9,fontWeight:700,fontFamily:FN.b,cursor:"pointer",opacity:active?1:0.55}}><span style={{width:6,height:6,borderRadius:2,background:c.color}}/>{c.name}</button>);})}</div>}
                </div>
              </div>

              {/* ═══ Cash In / Cash Out / Transfer ledger calendar ═══ */}
          <div style={card}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}><button onClick={()=>setBMonth(new Date(bY,bM-1,1))} style={btnG}>‹</button><span style={{fontSize:14,fontWeight:700}}>{bMonth.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</span><button onClick={()=>setBMonth(new Date(bY,bM+1,1))} style={btnG}>›</button></div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2,marginBottom:4}}>{["S","M","T","W","T","F","S"].map((d,i)=><div key={i} style={{textAlign:"center",fontSize:10,color:C.textDim,fontWeight:600}}>{d}</div>)}</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:3}}>{Array.from({length:bFD}).map((_,i)=><div key={`e${i}`} />)}{Array.from({length:bDIM}).map((_,i)=>{const d=i+1;const isT=bCM&&d===now.getDate();const dayTxs=bGT(d);const hasFlow=dayTxs.some(t=>t.type!=="transfer");const hasXfer=dayTxs.some(t=>t.type==="transfer");const net=bGN(d);const sel=selDay===d;return(<div key={d} onClick={()=>setSelDay(sel?null:d)} style={{aspectRatio:"1",borderRadius:8,cursor:"pointer",padding:3,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:sel?C.blueMed:hasFlow?(net>=0?C.greenSoft:C.redSoft):hasXfer?C.accentSoft:C.surfaceDim,border:isT?`2px solid ${C.blue}`:"1.5px solid transparent"}}><span style={{fontSize:12,fontWeight:isT?800:500,color:isT?C.blue:C.text}}>{d}</span>{hasFlow&&<span style={{fontSize:7,fontWeight:700,color:net>=0?C.green:C.red}}>{net>=0?"+":""}{net.toFixed(0)}</span>}{!hasFlow&&hasXfer&&<span style={{fontSize:7,fontWeight:700,color:C.accent}}>⇄</span>}</div>);})}</div>

            {selDay&&<div style={{marginTop:14,borderTop:`1px solid ${C.surfaceDim}`,paddingTop:14}}>
              <div style={{fontSize:14,fontWeight:700,marginBottom:10}}>{new Date(bY,bM,selDay).toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"})}</div>
              {bGT(selDay).length===0&&<div style={{fontSize:11,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",padding:"2px 0 10px"}}>No transactions yet.</div>}
              {bGT(selDay).map(tx=>{
                const isXfer=tx.type==="transfer";
                const fromLbl=ACCT_META.find(a=>a.key===tx.account)?.label||"—";
                const toLbl=isXfer?(ACCT_META.find(a=>a.key===tx.toAccount)?.label||"—"):null;
                const clr=isXfer?C.accent:tx.type==="in"?C.greenBright:C.red;
                const bg=editingTx?.id===tx.id?C.blueMed:isXfer?C.accentSoft:tx.type==="in"?C.greenSoft:C.redSoft;
                return(<div key={tx.id} onClick={()=>startEditTx(selDay,tx)} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 10px",marginBottom:3,borderRadius:8,background:bg,cursor:"pointer"}}>
                  <span style={{fontSize:11,fontWeight:700,color:clr,width:14,flexShrink:0}}>{isXfer?"⇄":tx.type==="in"?"+":"−"}</span>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:12}}>{tx.desc||(isXfer?"Transfer":"Transaction")}</div>
                    <div style={{fontSize:9,color:C.textDim,fontFamily:FN.m,marginTop:1}}>{isXfer?`${fromLbl} → ${toLbl}`:fromLbl}</div>
                    {!isXfer&&<div onClick={e=>e.stopPropagation()} style={{marginTop:4,display:"inline-flex",alignItems:"center",gap:5,position:"relative"}}>
                      <span style={{width:7,height:7,borderRadius:2,background:CAT_COLORS[tx.category||"Other"],flexShrink:0}}/>
                      <select value={tx.category||"Other"} onChange={e=>setTxCategory(bDK(selDay),tx.id,e.target.value)} style={{appearance:"none",background:"transparent",border:"none",color:C.textDim,fontSize:9.5,fontWeight:700,fontFamily:FN.b,cursor:"pointer",padding:"1px 14px 1px 0",textTransform:"uppercase",letterSpacing:"0.03em"}}>
                        {TX_CATEGORIES.map(cat=><option key={cat} value={cat} style={{color:"#000"}}>{cat}</option>)}
                      </select>
                      <span style={{position:"absolute",right:2,fontSize:7,color:C.textDim,pointerEvents:"none"}}>▼</span>
                    </div>}
                    {!isXfer&&finGoals.length>0&&<div onClick={e=>e.stopPropagation()} style={{marginTop:3,display:"inline-flex",alignItems:"center",gap:4,marginLeft:8,position:"relative"}}>
                      <span style={{fontSize:9}}>{tx.goalId?(finGoals.find(g=>g.id===tx.goalId)?.icon||"🎯"):"🎯"}</span>
                      <select value={tx.goalId||""} onChange={e=>{const gid=e.target.value;setTxns(p=>({...p,[bDK(selDay)]:(p[bDK(selDay)]||[]).map(t=>t.id===tx.id?{...t,goalId:gid||undefined}:t)}));}} style={{appearance:"none",background:"transparent",border:"none",color:tx.goalId?C.accent:C.textDim,fontSize:9.5,fontWeight:700,fontFamily:FN.b,cursor:"pointer",padding:"1px 14px 1px 0"}}>
                        <option value="" style={{color:"#000"}}>no goal</option>
                        {finGoals.map(g=><option key={g.id} value={g.id} style={{color:"#000"}}>{g.name}</option>)}
                      </select>
                      <span style={{position:"absolute",right:2,fontSize:7,color:C.textDim,pointerEvents:"none"}}>▼</span>
                    </div>}
                  </div>
                  <span style={{fontSize:12,fontWeight:700,color:clr,flexShrink:0}}>${tx.amount.toFixed(2)}</span>
                  <button onClick={e=>{e.stopPropagation();rTx(selDay,tx.id);}} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:13,flexShrink:0}}>×</button>
                </div>);
              })}

              <div style={{marginTop:10,background:C.surfaceDim,borderRadius:10,padding:10}}>
                {editingTx&&<div style={{fontSize:10,color:C.accent,fontWeight:700,marginBottom:8,display:"flex",justifyContent:"space-between",alignItems:"center"}}><span>Editing transaction</span><button onClick={cancelEditTx} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:10,fontWeight:600}}>Cancel</button></div>}
                <div style={{display:"flex",borderRadius:8,overflow:"hidden",border:`1px solid ${C.hairline}`,marginBottom:8}}>
                  {["in","out","transfer"].map(tp=>(<button key={tp} onClick={()=>setTxF(p=>({...p,type:tp,toAccount:tp==="transfer"?p.toAccount:""}))} style={{flex:1,padding:"7px 0",border:"none",cursor:"pointer",fontSize:10,fontWeight:700,textTransform:"uppercase",background:txF.type===tp?(tp==="in"?C.greenBright:tp==="out"?C.red:C.accent):"transparent",color:txF.type===tp?"#fff":C.textDim}}>{tp==="in"?"In":tp==="out"?"Out":"Transfer"}</button>))}
                </div>
                {txF.type!=="transfer"?
                  <select value={txF.account} onChange={e=>setTxF(p=>({...p,account:e.target.value}))} style={{...inp,marginBottom:8,padding:"9px 12px",fontSize:12}}>
                    <option value="">Select account…</option>
                    {ACCT_META.map(a=>(<option key={a.key} value={a.key}>{a.label}</option>))}
                  </select>
                :<div style={{display:"flex",gap:6,marginBottom:8,alignItems:"center"}}>
                    <select value={txF.account} onChange={e=>setTxF(p=>({...p,account:e.target.value}))} style={{...inp,flex:1,padding:"9px 8px",fontSize:11}}>
                      <option value="">From…</option>
                      {ACCT_META.map(a=>(<option key={a.key} value={a.key}>{a.label}</option>))}
                    </select>
                    <span style={{color:C.textDim,fontSize:12,flexShrink:0}}>→</span>
                    <select value={txF.toAccount} onChange={e=>setTxF(p=>({...p,toAccount:e.target.value}))} style={{...inp,flex:1,padding:"9px 8px",fontSize:11}}>
                      <option value="">To…</option>
                      {ACCT_META.filter(a=>a.key!==txF.account).map(a=>(<option key={a.key} value={a.key}>{a.label}</option>))}
                    </select>
                  </div>}
                <div style={{display:"flex",gap:6,alignItems:"center"}}>
                  <input type="number" step="0.01" value={txF.amount} onChange={e=>setTxF(p=>({...p,amount:e.target.value}))} placeholder="$" style={{...inp,width:68,padding:"9px 6px",textAlign:"center"}} />
                  <input value={txF.desc} onChange={e=>setTxF(p=>({...p,desc:e.target.value}))} placeholder="Desc (optional)" style={{...inp,flex:1,padding:"9px 10px"}} onKeyDown={e=>{if(e.key==="Enter"&&txValid)aTx();}} />
                  <button onClick={aTx} disabled={!txValid} style={{...btnB,padding:"9px 14px",fontSize:11,opacity:txValid?1:0.4,cursor:txValid?"pointer":"default",flexShrink:0}}>{editingTx?"Save":"Add"}</button>
                </div>
                {!txValid&&(txF.amount||txF.account||txF.toAccount)&&<div style={{fontSize:9,color:C.red,marginTop:6}}>{!txF.account?"Select an account to continue.":txF.type==="transfer"&&(!txF.toAccount||txF.toAccount===txF.account)?"Choose a different destination account.":"Enter an amount greater than 0."}</div>}
              </div>
            </div>}
          </div>

              {/* ═══ CASH FLOW TREND (daily net, time-range selectable) ═══ */}
              <div style={{...card,marginBottom:14,marginTop:12}}>
                <div style={{...lbl,marginBottom:10}}>Cash Flow Trend</div>
                {cfData.length>=2?<ResponsiveContainer width="100%" height={130}><LineChart data={cfData} margin={{top:6,right:6,left:-12,bottom:0}}>
                  <CartesianGrid stroke={C.hairline} strokeDasharray="2 4" vertical={false}/>
                  <XAxis dataKey="label" tick={{fontSize:8,fill:C.textDim}} axisLine={false} tickLine={false} minTickGap={28}/>
                  <YAxis tick={{fontSize:8,fill:C.textDim}} axisLine={false} tickLine={false} width={40}/>
                  <ReferenceLine y={0} stroke={C.textDim} strokeDasharray="3 3"/>
                  <Tooltip content={<Tip />}/>
                  <Line type="monotone" dataKey="net" stroke={C.accent} strokeWidth={2.5} dot={false} isAnimationActive={false}/>
                </LineChart></ResponsiveContainer>:<div style={{height:130,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:C.textDim,fontStyle:"italic",fontFamily:FN.h}}>Not enough activity in this range yet.</div>}
                {rangeBar(cfRange,setCfRange)}
              </div>

              {/* ═══ FINANCIAL GOALS — progress auto-tracked from tagged transactions ═══ */}
          <div style={{...card,marginBottom:14}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:finGoalProgress.length?12:0}}>
              <span style={{...lbl,margin:0}}>Financial Goals</span>
              <button onClick={()=>setShowFinGoal(true)} className="press" style={{background:C.accent,color:C.btnText,border:"none",borderRadius:8,padding:"5px 11px",fontSize:11,fontWeight:800,cursor:"pointer"}}>+ Goal</button>
            </div>
            {finGoalProgress.length===0?<div style={{fontSize:11,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,padding:"6px 0"}}>Add a goal — emergency fund, house, car — then tag transactions to it to watch it fill.</div>:
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              {finGoalProgress.map(g=>{
                const clr=g.done?"#22C55E":g.pace?(g.pace.onTrack?"#22C55E":"#E8A33D"):C.accent;
                return(
                <SwipeRow key={g.id} onDelete={()=>removeFinGoal(g.id)} bg={C.surface} padY={0}>
                  <div>
                    <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:7}}>
                      <span style={{fontSize:18}}>{g.icon}</span>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:13,fontWeight:700,color:C.text}}>{g.name}</div>
                        <div style={{fontSize:9.5,color:C.textDim,fontFamily:FN.m}}>${g.saved.toLocaleString()} of ${g.target.toLocaleString()}{g.eta&&!g.done?` · ~${g.eta}`:""}{g.done?" · reached 🎉":""}</div>
                      </div>
                      <span style={{fontSize:15,fontWeight:800,color:clr,fontFamily:FN.m}}>{g.pct}%</span>
                    </div>
                    <div style={{height:7,background:C.surfaceDim,borderRadius:4,overflow:"hidden"}}><div style={{height:"100%",width:`${g.pct}%`,background:clr,borderRadius:4,transition:"width 0.5s ease"}}/></div>
                    {g.pace&&!g.done&&<div style={{fontSize:9,color:g.pace.onTrack?"#22C55E":"#E8A33D",fontFamily:FN.m,marginTop:5}}>{g.pace.onTrack?`On track — saving $${g.monthlyRate}/mo`:`Need $${g.pace.need}/mo to hit deadline${g.monthlyRate>0?` (now $${g.monthlyRate}/mo)`:""}`}</div>}
                  </div>
                </SwipeRow>);
              })}
            </div>}
          </div>
              {/* ═══ BUDGET VS ACTUAL — per-category limits ═══ */}
          <div style={{...card,marginBottom:14}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:budgetVsActual.length?12:0}}>
              <span style={{...lbl,margin:0}}>Budget vs Actual</span>
              <button onClick={()=>setShowBudgetEdit(true)} className="press" style={{background:C.surfaceDim,color:C.text,border:`1px solid ${C.hairline}`,borderRadius:8,padding:"5px 11px",fontSize:11,fontWeight:700,cursor:"pointer"}}>Set limits</button>
            </div>
            {budgetVsActual.length===0?<div style={{fontSize:11,color:C.textDim,fontStyle:"italic",fontFamily:FN.h,padding:"6px 0"}}>Set a monthly limit per category to track spending against your plan.</div>:
            <div style={{display:"flex",flexDirection:"column",gap:11}}>
              {budgetVsActual.map(b=>{const clr=b.over?"#E85B5B":b.pct>=80?"#E8A33D":"#22C55E";return(
                <div key={b.cat}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:4}}>
                    <span style={{fontSize:11,fontWeight:700,color:C.text}}>{b.cat}</span>
                    <span style={{fontSize:10,fontFamily:FN.m,color:clr,fontWeight:700}}>${b.actual.toFixed(0)} / ${b.budget.toFixed(0)}{b.over?` · $${(b.actual-b.budget).toFixed(0)} over`:` · ${100-b.pct}% left`}</span>
                  </div>
                  <div style={{height:6,background:C.surfaceDim,borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",width:`${Math.min(100,b.pct)}%`,background:clr,borderRadius:3,transition:"width 0.4s ease"}}/></div>
                </div>
              );})}
            </div>}
          </div>
              {/* ═══ Subscriptions ═══ */}
          <div style={{...card,marginBottom:14}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
              <div style={{fontSize:11,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em"}}>Subscriptions</div>
              {!addSub&&<button onClick={()=>setAddSub(true)} style={{...btnG,padding:"4px 10px",fontSize:10}}>+ Add</button>}
            </div>
            {subscriptions.length===0&&!addSub&&<div style={{fontSize:11,color:C.textDim,fontFamily:FN.h,fontStyle:"italic",padding:"6px 0 10px"}}>No subscriptions tracked yet.</div>}
            {subscriptions.map(s=>(
              <div key={s.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 12px",marginBottom:5,borderRadius:10,background:C.surfaceDim}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:600,color:C.text}}>{s.name}{s.category&&<span style={{fontSize:9,color:C.textDim,background:C.surfaceHi,borderRadius:4,padding:"1px 6px",marginLeft:6,fontWeight:600}}>{s.category}</span>}</div>
                  <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginTop:1}}>Bills on the {s.billDay}{["th","st","nd","rd"][(parseInt(s.billDay)%10>3||[11,12,13].includes(parseInt(s.billDay)%100))?0:parseInt(s.billDay)%10]}</div>
                </div>
                <span style={{fontSize:13,fontWeight:700,color:C.text,fontFamily:FN.m}}>${(parseFloat(s.cost)||0).toFixed(2)}</span>
                <button onClick={()=>removeSubscription(s.id)} style={{background:"transparent",border:"none",color:C.textDim,cursor:"pointer",fontSize:15}}>×</button>
              </div>
            ))}
            {addSub&&<div style={{background:C.surfaceDim,borderRadius:12,padding:12,marginTop:6,border:`1px solid ${C.hairline}`}}>
              <input value={subForm.name} onChange={e=>setSubForm(p=>({...p,name:e.target.value}))} placeholder="Name (e.g. Netflix)" style={{...inp,marginBottom:8}} autoFocus />
              <div style={{display:"flex",gap:8,marginBottom:8}}>
                <div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,marginBottom:3,textTransform:"uppercase"}}>Monthly $</div><input type="number" step="0.01" value={subForm.cost} onChange={e=>setSubForm(p=>({...p,cost:e.target.value}))} placeholder="0.00" style={{...inp,textAlign:"center",fontFamily:FN.m}} /></div>
                <div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,marginBottom:3,textTransform:"uppercase"}}>Billing Date</div><button onClick={()=>setSubDayOpen(o=>!o)} style={{...inp,width:"100%",textAlign:"center",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6,color:subForm.billDay?C.text:C.textDim}}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={subForm.billDay?C.accent:C.textDim} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>{subForm.billDay?(()=>{const n=parseInt(subForm.billDay);const s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);})():"Pick day"}</button></div>
              </div>
              {subDayOpen&&<div style={{background:C.surfaceHi,borderRadius:10,padding:10,marginBottom:8}}>
                <div style={{fontSize:9,color:C.textDim,marginBottom:7,textTransform:"uppercase",letterSpacing:"0.06em",fontWeight:700}}>Bills on this day each month</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4}}>{Array.from({length:31}).map((_,i)=>{const d=i+1;const sel=String(subForm.billDay)===String(d);return(<button key={d} onClick={()=>{setSubForm(p=>({...p,billDay:String(d)}));setSubDayOpen(false);}} style={{aspectRatio:"1",borderRadius:7,border:`1px solid ${sel?C.accent:C.hairline}`,background:sel?C.accent:"transparent",color:sel?C.btnText:C.text,fontSize:12,fontWeight:sel?800:500,cursor:"pointer",fontFamily:FN.m,transition:"all 0.15s ease"}}>{d}</button>);})}</div>
              </div>}
              <input value={subForm.category} onChange={e=>setSubForm(p=>({...p,category:e.target.value}))} placeholder="Category (optional)" style={{...inp,marginBottom:10}} />
              <div style={{display:"flex",gap:8}}><button onClick={addSubscription} style={{...btnB,flex:1}}>Add</button><button onClick={()=>{setAddSub(false);setSubForm({name:"",cost:"",billDay:"",category:""});}} style={btnG}>Cancel</button></div>
            </div>}
            {upcomingBills.length>0&&<div style={{marginTop:18}}>
              <div style={{fontSize:10,fontWeight:700,color:C.textDim,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>Upcoming Bills</div>
              {upcomingBills.slice(0,4).map(b=>(
                <div key={b.id} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0"}}>
                  <div style={{width:34,textAlign:"center"}}><div style={{fontSize:9,color:C.accent,fontWeight:700,fontFamily:FN.m}}>{b.daysUntil===0?"NOW":`${b.daysUntil}d`}</div></div>
                  <span style={{flex:1,fontSize:12,fontWeight:600,color:C.text}}>{b.name}</span>
                  <span style={{fontSize:12,fontWeight:700,color:C.text,fontFamily:FN.m}}>${(parseFloat(b.cost)||0).toFixed(2)}</span>
                </div>
              ))}
            </div>}
          </div>
            </>);
          })()}
        </div>}

      </div>
      </div>


      {/* ═══ QUICK ADD — floating + button for the fastest common actions ═══ */}
      {showQuickAdd&&<div onClick={()=>setShowQuickAdd(false)} style={{position:"fixed",inset:0,zIndex:150,background:"rgba(0,0,0,0.4)"}}/>}
      <div style={{position:"fixed",right:18,bottom:74,zIndex:160,display:"flex",flexDirection:"column",alignItems:"flex-end",gap:10}}>
        {showQuickAdd&&(()=>{
          const ids=(settings.quickActions&&settings.quickActions.length?settings.quickActions:QA_DEFAULT).filter(id=>QUICK_REG[id]);
          return ids.map((id,i)=>{const it=QUICK_REG[id];return(
            <button key={id} onClick={()=>{runQuickAction(id);setShowQuickAdd(false);}} className="press" aria-label={it.l} style={{display:"flex",alignItems:"center",gap:10,background:C.surface,border:`1px solid ${C.hairline}`,borderRadius:24,padding:"10px 18px 10px 12px",cursor:"pointer",boxShadow:C.modalShadow,animation:`fabIn 0.18s ease ${i*0.03}s both`}}>
              <span style={{width:30,height:30,borderRadius:"50%",background:C.accentGrad||C.accent,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15}}>{it.ic}</span>
              <span style={{fontSize:14,fontWeight:600,color:C.text,fontFamily:FN.b,whiteSpace:"nowrap"}}>{it.l}</span>
            </button>
          );})
        })()}
        <button onClick={()=>setShowQuickAdd(v=>!v)} className="press" aria-label="Quick add" style={{width:56,height:56,borderRadius:"50%",background:C.accent,border:"none",cursor:"pointer",boxShadow:`0 6px 20px ${C.accent}55, 0 2px 8px rgba(0,0,0,0.3)`,display:"flex",alignItems:"center",justifyContent:"center",transition:"transform 0.2s ease",transform:showQuickAdd?"rotate(45deg)":"rotate(0)"}}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={C.btnText} strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>

      <div className="footer-nav hide-scroll" style={{position:"sticky",bottom:0,zIndex:100,background:C.surface,borderTop:`1px solid ${C.hairline}`,display:"flex",padding:"10px 6px",gap:2,overflowX:"auto"}}>
        {mainTabs.map(t=>{const on=curPage===t.k;return(
          <button key={t.k} onClick={()=>goPage(t.k)} className="press" style={{flex:"1 0 auto",minWidth:62,border:"none",borderRadius:12,padding:"7px 2px 6px",cursor:"pointer",textAlign:"center",background:on?C.accentSoft:"transparent",color:on?C.accent:C.textDim,fontSize:9.5,fontFamily:FN.b,fontWeight:on?800:600,textTransform:"uppercase",letterSpacing:"0.03em",transition:"all 0.2s cubic-bezier(0.25,0.46,0.45,0.94)",display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
            <span style={{display:"flex",alignItems:"center",justifyContent:"center",transform:on?"translateY(-1px)":"none",transition:"transform 0.2s ease"}}>{t.i}</span>
            <span style={{whiteSpace:"nowrap"}}>{t.l}</span>
          </button>
        );})}
      </div>

      {/* ═══ SETTINGS ═══ */}
      <Overlay open={showSettings} onClose={()=>setShowSettings(false)} title="Settings">
        {/* ─── THEME TOGGLE ─── */}
        <div style={{marginBottom:22,padding:"14px 16px",background:C.surfaceDim,borderRadius:12,border:`1px solid ${C.hairline}`}}>
          <div style={{fontSize:11,fontWeight:700,color:C.textDim,marginBottom:10,textTransform:"uppercase",letterSpacing:"0.04em"}}>Appearance</div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>setTheme("dark")} style={{flex:1,background:theme==="dark"?C.accent:"transparent",border:`1px solid ${theme==="dark"?"transparent":C.hairline}`,borderRadius:10,padding:"14px 10px",color:theme==="dark"?C.btnText:C.text,cursor:"pointer",fontFamily:FN.b,fontSize:12,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",transition:"all 0.3s ease",display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              <span>Dark</span>
            </button>
            <button onClick={()=>setTheme("light")} style={{flex:1,background:theme==="light"?C.accent:"transparent",border:`1px solid ${theme==="light"?"transparent":C.hairline}`,borderRadius:10,padding:"14px 10px",color:theme==="light"?C.btnText:C.text,cursor:"pointer",fontFamily:FN.b,fontSize:12,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",transition:"all 0.3s ease",display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
              <span>Light</span>
            </button>
          </div>
          <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginTop:8,textAlign:"center"}}>{theme==="dark"?"Graphite. Built for night.":"Soft cream. Built for day."}</div>
        </div>

        {/* ─── QUICK ACTIONS (+ bar) ─── */}
        {(()=>{const list=(settings.quickActions||QA_DEFAULT).filter(id=>QUICK_REG[id]);const avail=QA_ALL.filter(a=>!list.includes(a.id));const ibtn={width:30,height:30,borderRadius:8,border:`1px solid ${C.hairline}`,background:C.surface,color:C.text,fontSize:13,cursor:"pointer",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"};
        const move=(id,dir)=>setSettings(p=>{const a=[...(p.quickActions||QA_DEFAULT)];const j=a.indexOf(id);const k=j+dir;if(j<0||k<0||k>=a.length)return p;[a[j],a[k]]=[a[k],a[j]];return{...p,quickActions:a};});
        return(<div style={{marginBottom:22}}>
          <div style={{fontSize:11,fontWeight:700,color:C.textDim,marginBottom:6,textTransform:"uppercase",letterSpacing:"0.04em"}}>Quick Actions · + Bar</div>
          <div style={{fontSize:11.5,color:C.textDim,marginBottom:11,lineHeight:1.45}}>Shortcuts shown when you tap the + button. Reorder or remove below, then add more.</div>
          {list.map((id,i)=>(
            <div key={id} style={{display:"flex",alignItems:"center",gap:9,padding:"9px 12px",marginBottom:6,borderRadius:10,background:C.surfaceDim,border:`1px solid ${C.hairline}`}}>
              <span style={{width:26,height:26,borderRadius:"50%",background:C.accentSoft,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13}}>{QUICK_REG[id].ic}</span>
              <span style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{QUICK_REG[id].l}</span>
              <button aria-label={`Move ${QUICK_REG[id].l} up`} disabled={i===0} onClick={()=>move(id,-1)} style={{...ibtn,opacity:i===0?0.3:1}}>↑</button>
              <button aria-label={`Move ${QUICK_REG[id].l} down`} disabled={i===list.length-1} onClick={()=>move(id,1)} style={{...ibtn,opacity:i===list.length-1?0.3:1}}>↓</button>
              <button aria-label={`Remove ${QUICK_REG[id].l}`} onClick={()=>setSettings(p=>({...p,quickActions:(p.quickActions||QA_DEFAULT).filter(x=>x!==id)}))} style={{...ibtn,color:C.red}}>✕</button>
            </div>
          ))}
          {list.length===0&&<div style={{fontSize:12,color:C.textDim,fontStyle:"italic",padding:"4px 0 10px"}}>No shortcuts — add some below.</div>}
          {avail.length>0&&<>
            <div style={{fontSize:10,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",margin:"11px 0 7px"}}>Add shortcut</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>{avail.map(a=>(
              <button key={a.id} aria-label={`Add ${a.l}`} onClick={()=>setSettings(p=>({...p,quickActions:[...((p.quickActions||QA_DEFAULT).filter(id=>QUICK_REG[id])),a.id]}))} style={{display:"flex",alignItems:"center",gap:6,padding:"8px 13px",borderRadius:10,border:`1px dashed ${C.hairline}`,background:"transparent",color:C.text,fontSize:12.5,fontWeight:600,cursor:"pointer"}}><span style={{fontSize:13}}>{a.ic}</span>{a.l}</button>
            ))}</div>
          </>}
        </div>);})()}

        <div style={{fontSize:11,fontWeight:700,color:C.textDim,marginBottom:8,textTransform:"uppercase",letterSpacing:"0.04em"}}>Time Ranges</div>
        <div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Morning Range</div><div style={{display:"flex",gap:8,alignItems:"center"}}><input type="number" value={settings.morningStart} onChange={e=>setSettings(p=>({...p,morningStart:parseInt(e.target.value)||5}))} style={{...numI,width:60}} /><span style={{color:C.textDim}}>to</span><input type="number" value={settings.morningEnd} onChange={e=>setSettings(p=>({...p,morningEnd:parseInt(e.target.value)||12}))} style={{...numI,width:60}} /></div></div>
        <div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Night Range</div><div style={{display:"flex",gap:8,alignItems:"center"}}><input type="number" value={settings.nightStart} onChange={e=>setSettings(p=>({...p,nightStart:parseInt(e.target.value)||18}))} style={{...numI,width:60}} /><span style={{color:C.textDim}}>to</span><input type="number" value={settings.nightEnd} onChange={e=>setSettings(p=>({...p,nightEnd:parseInt(e.target.value)||23}))} style={{...numI,width:60}} /></div></div>
        <div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Weekly Planning Day</div><div style={{display:"flex",gap:4}}>{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d,i)=>(<button key={d} onClick={()=>setSettings(p=>({...p,planDay:i}))} style={{...pill((settings.planDay??0)===i),flex:1,fontSize:10,padding:"6px 0"}}>{d}</button>))}</div></div>


        {/* Journal handwriting font */}
        <div style={{marginBottom:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
          <div style={{minWidth:0}}>
            <div style={{fontSize:12,fontWeight:600,color:C.textDim}}>Handwriting journal font</div>
            <div style={{fontSize:10,color:C.textDim,opacity:0.7,marginTop:2,lineHeight:1.4}}>Render journal entries in a handwritten-style font.</div>
          </div>
          <button onClick={()=>setHandwriting(v=>!v)} style={{flexShrink:0,width:46,height:26,borderRadius:13,border:"none",background:handwriting?C.accent:C.hairline,position:"relative",cursor:"pointer",transition:"background 0.2s ease"}}>
            <span style={{position:"absolute",top:3,left:handwriting?23:3,width:20,height:20,borderRadius:"50%",background:"#fff",transition:"left 0.2s ease",boxShadow:"0 1px 3px rgba(0,0,0,0.3)"}}/>
          </button>
        </div>

        {/* Diet feature — off by default. Data is preserved; this only shows/hides the tab. */}
        <div style={{marginBottom:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
          <div style={{minWidth:0}}>
            <div style={{fontSize:12,fontWeight:600,color:C.textDim}}>Diet & nutrition tracking</div>
            <div style={{fontSize:10,color:C.textDim,opacity:0.7,marginTop:2,lineHeight:1.4}}>Adds the Diet tab back. Your logged food is kept whether this is on or off.</div>
          </div>
          <button onClick={()=>setDietEnabled(v=>!v)} style={{flexShrink:0,width:46,height:26,borderRadius:13,border:"none",background:dietEnabled?C.accent:C.hairline,position:"relative",cursor:"pointer",transition:"background 0.2s ease"}}>
            <span style={{position:"absolute",top:3,left:dietEnabled?23:3,width:20,height:20,borderRadius:"50%",background:"#fff",transition:"left 0.2s ease",boxShadow:"0 1px 3px rgba(0,0,0,0.3)"}}/>
          </button>
        </div>

        {/* Sync status badge — off by default; flip on to watch the little sync indicator */}
        <div style={{marginBottom:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
          <div style={{minWidth:0}}>
            <div style={{fontSize:12,fontWeight:600,color:C.textDim}}>Show sync status badge</div>
            <div style={{fontSize:10,color:C.textDim,opacity:0.7,marginTop:2,lineHeight:1.4}}>A small indicator showing cloud sync activity. Off by default.</div>
          </div>
          <button onClick={toggleSyncBadge} style={{flexShrink:0,width:46,height:26,borderRadius:13,border:"none",background:syncBadge?C.accent:C.hairline,position:"relative",cursor:"pointer",transition:"background 0.2s ease"}}>
            <span style={{position:"absolute",top:3,left:syncBadge?23:3,width:20,height:20,borderRadius:"50%",background:"#fff",transition:"left 0.2s ease",boxShadow:"0 1px 3px rgba(0,0,0,0.3)"}}/>
          </button>
        </div>
        <div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Weekly Review Day</div><div style={{display:"flex",gap:4}}>{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d,i)=>(<button key={d} onClick={()=>setSettings(p=>({...p,reviewDay:i}))} style={{...pill(settings.reviewDay===i),flex:1,fontSize:10,padding:"6px 0"}}>{d}</button>))}</div></div>

        <div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Carry unfinished focus to next day at</div>
          <select value={settings.focusTransferHour??22} onChange={e=>setSettings(p=>({...p,focusTransferHour:parseInt(e.target.value)}))} style={{...inp,width:"100%",cursor:"pointer"}}>
            {Array.from({length:24},(_,h)=>{const ampm=h<12?"AM":"PM";const h12=h%12===0?12:h%12;return(<option key={h} value={h}>{h12}:00 {ampm}</option>);})}
          </select>
          <div style={{fontSize:10,color:C.textDim,marginTop:5,lineHeight:1.45}}>Before this time, unfinished focus tasks stay on the day. After it, anything still open rolls over to the next day.</div>
        </div>

        <div style={{fontSize:11,fontWeight:700,color:C.textDim,marginBottom:8,textTransform:"uppercase",letterSpacing:"0.04em"}}>Budget Thresholds</div>
        <div style={{fontSize:10,color:C.textDim,marginBottom:10,lineHeight:1.5}}>Controls where the Net Worth and Debt cards shift between red, yellow, and green.</div>
        {/* ─── STARTING BALANCES — set once, then every transaction rolls off these ─── */}
        <div style={{marginBottom:20,padding:"14px 16px",background:C.surfaceDim,borderRadius:12}}>
          <div style={{fontSize:12,fontWeight:700,color:C.text,marginBottom:4}}>Starting Balances</div>
          <div style={{fontSize:10,color:C.textDim,marginBottom:12,lineHeight:1.5}}>What each account held before you started tracking. Enter these once — every transaction after adjusts them automatically.</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {ACCT_META.map(a=>(
              <div key={a.key} style={{background:C.surface,borderRadius:10,padding:"8px 10px"}}>
                <div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.04em",marginBottom:3}}>{a.label}</div>
                <div style={{display:"flex",alignItems:"center",gap:2}}><span style={{fontSize:13,color:C.textDim,fontFamily:FN.m}}>$</span><input type="number" inputMode="decimal" value={accounts[a.key]} onChange={e=>setAccounts(p=>({...p,[a.key]:e.target.value}))} placeholder="0" style={{...numI,width:"100%",fontFamily:FN.m}} /></div>
              </div>
            ))}
          </div>
        </div>

        {/* ─── FINANCIAL RANGES — define what red / amber / green mean for you ─── */}
        <div style={{marginBottom:20,padding:"14px 16px",background:C.surfaceDim,borderRadius:12}}>
          <div style={{fontSize:12,fontWeight:700,color:C.text,marginBottom:4}}>Net Worth range</div>
          <div style={{fontSize:10,color:C.textDim,marginBottom:10,lineHeight:1.5}}>Red at the low end, green when you hit target.</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <div><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Low (red)</div><div style={{display:"flex",alignItems:"center",gap:3}}><span style={{color:C.textDim,fontSize:12}}>$</span><input type="number" inputMode="decimal" value={settings.nwMin} onChange={e=>setSettings(p=>({...p,nwMin:e.target.value}))} style={{...numI,width:"100%",fontFamily:FN.m}}/></div></div>
            <div><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Target (green)</div><div style={{display:"flex",alignItems:"center",gap:3}}><span style={{color:C.textDim,fontSize:12}}>$</span><input type="number" inputMode="decimal" value={settings.nwTarget} onChange={e=>setSettings(p=>({...p,nwTarget:e.target.value,netWorthGoal:e.target.value}))} style={{...numI,width:"100%",fontFamily:FN.m}}/></div></div>
          </div>
          <div style={{fontSize:12,fontWeight:700,color:C.text,margin:"16px 0 4px"}}>Debt range</div>
          <div style={{fontSize:10,color:C.textDim,marginBottom:10,lineHeight:1.5}}>Red at the high end, green as you pay it down to target.</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <div><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>High (red)</div><div style={{display:"flex",alignItems:"center",gap:3}}><span style={{color:C.textDim,fontSize:12}}>$</span><input type="number" inputMode="decimal" value={settings.debtMax} onChange={e=>setSettings(p=>({...p,debtMax:e.target.value,debtWarningThreshold:e.target.value}))} style={{...numI,width:"100%",fontFamily:FN.m}}/></div></div>
            <div><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",marginBottom:3}}>Target (green)</div><div style={{display:"flex",alignItems:"center",gap:3}}><span style={{color:C.textDim,fontSize:12}}>$</span><input type="number" inputMode="decimal" value={settings.debtTarget} onChange={e=>setSettings(p=>({...p,debtTarget:e.target.value}))} style={{...numI,width:"100%",fontFamily:FN.m}}/></div></div>
          </div>
        </div>

        {/* Full Monthly View */}
        <div style={{marginTop:16,padding:"14px",background:C.surfaceDim,borderRadius:12,border:`1px solid ${C.hairline}`}}>
          <button onClick={()=>{setShowSettings(false);setShowFullView(true);}} style={{...btnB,width:"100%",background:C.accent,color:C.btnText}}>📊 Full Monthly View</button>
          <div style={{fontSize:10,color:C.textDim,textAlign:"center",marginTop:6}}>Spreadsheet-style overview of all habits this month</div>
        </div>

        {/* Storage Health Diagnostic */}
        <div style={{marginTop:18,paddingTop:16,borderTop:`1px solid ${C.surfaceDim}`}}>
          <div style={{fontSize:11,fontWeight:700,color:C.textDim,marginBottom:10,textTransform:"uppercase",letterSpacing:"0.04em"}}>Storage Health</div>
          {(()=>{
            let mainSize=0,photoSize=0;
            try{mainSize=new Blob([localStorage.getItem("dash-v18")||""]).size;}catch(e){}
            try{photoSize=new Blob([localStorage.getItem("dash-v18-photos")||""]).size;}catch(e){}
            const totalKB=Math.round((mainSize+photoSize)/1024);
            const mainKB=Math.round(mainSize/1024);
            const photoKB=Math.round(photoSize/1024);
            const pct=Math.round(totalKB/5120*100);
            const barColor=pct>80?C.red:pct>50?C.accent:C.green;
            return(<div>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:12,fontWeight:600,marginBottom:8}}>
                <span>{totalKB} KB / 5,120 KB</span>
                <span style={{color:barColor}}>{pct}% used</span>
              </div>
              <div style={{height:6,background:C.surfaceDim,borderRadius:3,overflow:"hidden",marginBottom:10}}>
                <div style={{height:"100%",width:`${Math.min(pct,100)}%`,background:barColor,borderRadius:3,transition:"width 0.4s ease"}}/>
              </div>
              <div style={{fontSize:10,color:C.textDim,fontFamily:FN.m,marginBottom:4}}>App data: {mainKB} KB · Photos: {photoKB} KB ({photoLog.length} photos)</div>
              {photoKB>500&&<div style={{fontSize:10,color:C.orange,fontFamily:FN.m,marginBottom:8}}>⚠ Photos are using {photoKB} KB. Consider clearing old ones to free space.</div>}
              {photoLog.length>0&&<button onClick={()=>{setPhotoLog([]);try{localStorage.removeItem("dash-v18-photos");}catch(e){}}} style={{...btnG,width:"100%",fontSize:10,color:C.red,borderColor:C.red+"40"}}>Clear All Photos ({photoLog.length})</button>}
            </div>);
          })()}
        </div>
      </Overlay>

      {/* Edit Task */}
      <Overlay open={!!editTask} onClose={()=>setEditTask(null)} title={`Edit ${editTask?.source==="focus"?"Focus":"Task"}`}>
        {editTask?.source==="focus"&&<div style={{fontSize:11,color:C.textDim,marginBottom:12,padding:"8px 12px",background:C.orangeSoft,borderRadius:8}}>⚠️ Editing only affects {fd(vDate)} — other days are independent.</div>}
        <div style={{marginBottom:12}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Name</div><input value={editText} onChange={e=>setEditText(e.target.value)} style={{...inp,fontSize:15}} /></div>
        <div style={{marginBottom:12}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Difficulty</div><div style={{display:"flex",gap:4}}>{["easy","medium","hard"].map(d=>(<button key={d} onClick={()=>setEditDiff(d)} style={{...pill(editDiff===d,DIFF[d].color),flex:1}}>{DIFF[d].label}</button>))}</div></div>
        {editTask?.source!=="focus"&&<div style={{marginBottom:12}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Group</div><div style={{display:"flex",gap:4}}>{["morning","night","general"].map(g=>(<button key={g} onClick={()=>setEditGrp(g)} style={{...pill(editGrp===g),flex:1,textTransform:"capitalize"}}>{g}</button>))}</div></div>}
        <div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Photo Proof</div><div style={{display:"flex",gap:4}}><button onClick={()=>setEditProof(false)} style={{...pill(!editProof),flex:1}}>📷 No</button><button onClick={()=>setEditProof(true)} style={{...pill(editProof,C.blue),flex:1}}>📸 Yes</button></div></div>
        <div style={{display:"flex",gap:8}}><button className="press" onClick={saveEdit} style={{...btnB,flex:1,background:C.green}}>Save</button><button onClick={deleteEditTask} style={{...btnG,color:C.red}}>Delete</button></div>
      </Overlay>

      {/* Goal edit (monthly aspirations + manual weekly) */}
      <Overlay open={!!editGoal} onClose={()=>setEditGoal(null)} title={editGoal?.kind==="weekly"?"Edit Weekly Goal":"Edit Goal"}>
        <div style={{marginBottom:12}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Name</div><input value={egText} onChange={e=>setEgText(e.target.value)} style={{...inp,fontSize:15}} /></div>
        {editGoal?.kind==="weekly"&&<div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Weekly Target</div><input type="number" min="1" value={egNum} onChange={e=>setEgNum(e.target.value)} style={numI} /></div>}
        {editGoal?.kind==="monthly"&&editGoal?.goal?.goalType==="habit"&&<div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Target Days / Month</div><input type="number" min="1" max="31" value={egNum} onChange={e=>setEgNum(e.target.value)} style={numI} /></div>}
        {editGoal?.kind==="monthly"&&editGoal?.goal?.goalType==="measurable"&&<><div style={{marginBottom:12}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Total Hours</div><input type="number" min="1" value={egNum} onChange={e=>setEgNum(e.target.value)} style={numI} /></div><div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Deadline</div><input type="date" value={egDeadline} onChange={e=>setEgDeadline(e.target.value)} style={{...inp,fontFamily:FN.m}} /></div></>}
        {editGoal?.kind==="monthly"&&editGoal?.goal?.goalType==="outcome"&&<div style={{marginBottom:16}}><div style={{fontSize:12,fontWeight:600,color:C.textDim,marginBottom:6}}>Steps</div>{egSteps.map((s,si)=>(<div key={s.id||si} style={{display:"flex",gap:6,marginBottom:6,alignItems:"center"}}><input value={s.text||""} onChange={e=>setEgSteps(p=>p.map((x,i)=>i===si?{...x,text:e.target.value}:x))} placeholder={`Step ${si+1}`} style={{...inp,flex:1,padding:"9px 12px"}} /><button onClick={()=>setEgSteps(p=>p.filter((_,i)=>i!==si))} style={{...btnG,color:C.red,padding:"6px 10px"}}>×</button></div>))}{egSteps.length<20&&<button onClick={()=>setEgSteps(p=>[...p,{id:uid(),text:"",done:false}])} style={{width:"100%",background:"transparent",border:`1px dashed ${C.hairline}`,borderRadius:8,padding:9,color:C.textDim,fontSize:11,fontWeight:600,cursor:"pointer",marginTop:2,textTransform:"uppercase",letterSpacing:"0.06em"}}>+ Add step</button>}{egSteps.length>=20&&<div style={{fontSize:10,color:C.textDim,textAlign:"center",fontStyle:"italic",marginTop:4}}>Maximum 20 steps</div>}</div>}
        <div style={{display:"flex",gap:8}}><button className="press" onClick={saveGoalEdit} style={{...btnB,flex:1,background:C.green}}>Save</button><button onClick={deleteGoalEdit} style={{...btnG,color:C.red}}>Delete</button></div>
      </Overlay>

      {/* Weekly Recap — with chart */}
      <Overlay open={showRecap} onClose={()=>setShowRecap(false)} title="Full Report" wide>
        <div style={{textAlign:"center",marginBottom:20}}><div style={{fontSize:40,marginBottom:8}}>📊</div><div style={{fontSize:26,fontWeight:800,color:pC(weekRecap.avg)}}>{weekRecap.avg}%</div><div style={{fontSize:12,color:C.textDim}}>avg completion this week</div></div>
        <div style={{marginBottom:20}}>
          <div style={{fontSize:12,fontWeight:700,color:C.textDim,marginBottom:8}}>Last 7 Days</div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={weekRecap.daily}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.surfaceDim} vertical={false} />
              <XAxis dataKey="day" tick={{fill:C.textDim,fontSize:10}} axisLine={false} tickLine={false} />
              <YAxis tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} domain={[0,100]} width={30} />
              <Tooltip content={<Tip />} />
              <Bar dataKey="pct" name="Completion %" radius={[6,6,0,0]}>{weekRecap.daily.map((d,i)=>(<Cell key={i} fill={pC(d.pct)} />))}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div style={{marginBottom:16}}>
          <div style={{fontSize:12,fontWeight:700,color:C.textDim,marginBottom:8}}>30-Day Trend</div>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={fullReportData}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.surfaceDim} vertical={false} />
              <XAxis dataKey="date" tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} />
              <YAxis tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} domain={[0,100]} width={30} />
              <Tooltip content={<Tip />} />
              <Line type="monotone" dataKey="completion" name="Completion" stroke={C.green} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="focus" name="Focus" stroke={C.orange} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <div style={{...card,padding:14,textAlign:"center"}}><div style={{fontSize:22,fontWeight:800,color:C.blue}}>{weekRecap.days}</div><div style={{fontSize:11,color:C.textDim}}>Days Active</div></div>
          <div style={{...card,padding:14,textAlign:"center"}}><div style={{fontSize:22,fontWeight:800,color:C.green}}>{weekRecap.perf}</div><div style={{fontSize:11,color:C.textDim}}>Perfect Days</div></div>
          <div style={{...card,padding:14,textAlign:"center"}}><div style={{fontSize:22,fontWeight:800,color:C.orange}}>{weekRecap.best}%</div><div style={{fontSize:11,color:C.textDim}}>Best Day</div></div>
          <div style={{...card,padding:14,textAlign:"center"}}><div style={{fontSize:22,fontWeight:800,color:weekLabelColor}}>{weekLabel}</div><div style={{fontSize:11,color:C.textDim}}>Overall</div></div>
        </div>
      </Overlay>

      {/* ═══ EXPORT WIZARD ═══ */}
      <Overlay open={showExport} onClose={()=>setShowExport(false)} title="Export Report">
        {exportStep===1&&<div>
          <div style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:4}}>Which sections?</div>
          <div style={{fontSize:11,color:C.textDim,marginBottom:14}}>Select one or more to include.</div>
          {[{k:"analytics",l:"Analytics",d:"Habit consistency, streaks, focus productivity"},{k:"goals",l:"Goals",d:"Weekly, monthly & measurable goal progress"},{k:"workouts",l:"Health · Workouts",d:"Sessions, volume, strength PRs, bodyweight"},{k:"nutrition",l:"Health · Nutrition",d:"Calorie & macro averages vs. goals"},{k:"budget",l:"Budget",d:"Net worth, cash flow, accounts, subscriptions"},{k:"journal",l:"Journal",d:"All written journal entries — date, title & body"}].map(s=>{const on=exportSections[s.k];return(
            <div key={s.k} onClick={()=>setExportSections(p=>({...p,[s.k]:!p[s.k]}))} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",marginBottom:6,borderRadius:10,cursor:"pointer",background:on?C.accentSoft:C.surfaceDim,border:`1px solid ${on?C.accentMed:C.hairline}`}}>
              <div style={{width:20,height:20,borderRadius:5,border:`1.5px solid ${on?C.accent:C.textDim}`,background:on?C.accent:"transparent",display:"flex",alignItems:"center",justifyContent:"center",color:C.btnText,fontSize:11,fontWeight:800,flexShrink:0}}>{on&&"✓"}</div>
              <div style={{flex:1}}><div style={{fontSize:13,fontWeight:600,color:C.text}}>{s.l}</div><div style={{fontSize:10,color:C.textDim,marginTop:1}}>{s.d}</div></div>
            </div>);})}
          <button onClick={()=>setExportStep(2)} disabled={!Object.values(exportSections).some(Boolean)} style={{...btnB,width:"100%",marginTop:10,opacity:Object.values(exportSections).some(Boolean)?1:0.4}}>Next</button>
        </div>}
        {exportStep===2&&<div>
          <div style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:14}}>Timeframe</div>
          {[{k:"7",l:"Last 7 Days"},{k:"30",l:"Last 30 Days"},{k:"month",l:"This Month"},{k:"custom",l:"Custom Range"}].map(r=>{const on=exportRange===r.k;return(
            <div key={r.k} onClick={()=>setExportRange(r.k)} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",marginBottom:6,borderRadius:10,cursor:"pointer",background:on?C.accentSoft:C.surfaceDim,border:`1px solid ${on?C.accentMed:C.hairline}`}}>
              <div style={{width:18,height:18,borderRadius:"50%",border:`1.5px solid ${on?C.accent:C.textDim}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{on&&<div style={{width:9,height:9,borderRadius:"50%",background:C.accent}}/>}</div>
              <span style={{fontSize:13,fontWeight:600,color:C.text}}>{r.l}</span>
            </div>);})}
          {exportRange==="custom"&&<div style={{display:"flex",gap:8,marginTop:8,marginBottom:4}}>
            <div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,marginBottom:4,textTransform:"uppercase"}}>From</div><input type="date" value={exportCustomStart} onChange={e=>setExportCustomStart(e.target.value)} style={{...inp,fontFamily:FN.m,fontSize:12}}/></div>
            <div style={{flex:1}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,marginBottom:4,textTransform:"uppercase"}}>To</div><input type="date" value={exportCustomEnd} onChange={e=>setExportCustomEnd(e.target.value)} style={{...inp,fontFamily:FN.m,fontSize:12}}/></div>
          </div>}
          <div style={{display:"flex",gap:8,marginTop:12}}>
            <button onClick={()=>setExportStep(1)} style={btnG}>Back</button>
            <button onClick={generateExport} style={{...btnB,flex:1}}>Generate PDF</button>
          </div>
          <div style={{fontSize:10,color:C.textDim,marginTop:10,lineHeight:1.5,textAlign:"center"}}>A print dialog opens — choose "Save as PDF". If your device can't print, the report downloads as a file you can open and save as PDF.</div>
        </div>}
      </Overlay>

      {/* ═══ ACTIVE WORKOUT SESSION — fullscreen focus mode (hidden when minimized) ═══ */}

      {/* ═══ WORKOUT DETAIL MODAL — view a saved workout's full set/weight/rep summary ═══ */}
      <Overlay open={!!viewWorkout} onClose={()=>setViewWorkout(null)} title={viewWorkout?`${viewWorkout.split.toUpperCase()} · ${fd(viewWorkout.date)}`:""} wide>
        {viewWorkout&&viewWorkout.type==="cardio"&&<div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:8}}>
            {[{l:"Distance",v:`${viewWorkout.distance} ${viewWorkout.distUnit||"mi"}`},{l:"Time",v:viewWorkout.timeMin>=60?`${Math.floor(viewWorkout.timeMin/60)}h ${Math.round(viewWorkout.timeMin%60)}m`:`${Math.round(viewWorkout.timeMin)}m`},{l:"Pace",v:paceStr(viewWorkout.distance,viewWorkout.timeMin,viewWorkout.distUnit||"mi")}].map(t=>(
              <div key={t.l} style={{...card,padding:"16px 10px",textAlign:"center",background:C.surfaceDim}}>
                <div style={{fontSize:9,color:C.textDim,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:6}}>{t.l}</div>
                <div style={{fontSize:16,fontWeight:800,color:C.text,fontFamily:FN.m}}>{t.v}</div>
              </div>
            ))}
          </div>
        </div>}
        {viewWorkout&&viewWorkout.type!=="cardio"&&<div>
          {viewWorkout.duration&&<div style={{fontSize:11,color:C.textDim,fontFamily:FN.m,marginBottom:18,letterSpacing:"0.04em"}}>Duration: {fmtTime(Math.floor(viewWorkout.duration/1000))} · {(viewWorkout.exercises||[]).length} exercises · {(viewWorkout.exercises||[]).reduce((a,e)=>a+e.sets.length,0)} sets total</div>}
          {(viewWorkout.exercises||[]).map((ex,ei)=>{const meta=getMeta(ex.name);const totalVol=meta.mode==="time"?0:ex.sets.reduce((a,s)=>a+effLoad(s,meta)*(s.r||0),0);const totalSec=meta.mode==="time"?ex.sets.reduce((a,s)=>a+(s.sec||0),0):0;return(
            <div key={ei} style={{...card,padding:16,marginBottom:10,background:C.surfaceDim,border:`1px solid ${C.hairline}`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:12}}>
                <span style={{fontSize:14,fontWeight:600,color:C.text,fontFamily:FN.h,fontStyle:"italic"}}>{ex.name}</span>
                <span style={{fontSize:10,fontFamily:FN.m,color:C.textDim,letterSpacing:"0.04em"}}>{meta.mode==="time"?`${fmtDur(totalSec,meta.timeFmt)} total`:`${Math.round(totalVol).toLocaleString()} lb vol`}</span>
              </div>
              {ex.sets.map((s,si)=>(
                <div key={si} style={{display:"grid",gridTemplateColumns:meta.mode==="time"?"36px 1fr":"36px 1fr 1fr",gap:10,padding:"6px 0",borderTop:si>0?`1px solid ${C.hairline}`:"none",alignItems:"center"}}>
                  <span style={{fontSize:10,fontFamily:FN.m,color:C.accent,fontWeight:700}}>S{si+1}</span>
                  {meta.mode==="time"
                    ?<span style={{fontFamily:FN.m,fontSize:14,color:C.text}}>{fmtDur(s.sec||0,meta.timeFmt)}</span>
                    :<><span style={{fontFamily:FN.m,fontSize:14,color:C.text}}>{meta.wtype==="bw"?"BW":`${meta.wtype==="bwplus"?"BW+":meta.wtype==="bwminus"?"BW−":""}${s.w||0}`}<span style={{fontSize:10,color:C.textDim,marginLeft:4}}>{meta.wtype==="ext"?"lb":meta.wtype==="bw"?"":"lb"}</span></span>
                    <span style={{fontFamily:FN.m,fontSize:14,color:C.text}}>{s.r||0}<span style={{fontSize:10,color:C.textDim,marginLeft:4}}>reps</span></span></>}
                </div>
              ))}
            </div>
          );})}
        </div>}
      </Overlay>

      {/* ═══ FLOATING QUICK CAPTURE BUTTON ═══ */}
      {/* ═══ QUICK CAPTURE MODAL ═══ */}
      {showQuick&&<div onClick={()=>setShowQuick(false)} style={{position:"fixed",inset:0,zIndex:200,display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
        <div className="overlay-bg" style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.6)",backdropFilter:"blur(8px)"}}/>
        <div onClick={e=>e.stopPropagation()} className="modal-box" style={{position:"relative",background:C.surface,borderTopLeftRadius:24,borderTopRightRadius:24,padding:"24px 22px 32px",width:"100%",maxWidth:560,border:`1px solid ${C.hairline}`,borderBottom:"none"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
            <span style={{fontSize:11,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.08em"}}>Quick Capture</span>
            <button onClick={()=>setShowQuick(false)} style={{background:"transparent",border:"none",color:C.textDim,fontSize:20,cursor:"pointer"}}>×</button>
          </div>
          <input autoFocus value={quickText} onChange={e=>setQuickText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")submitQuick();}} placeholder="What needs doing?" style={{...inp,fontSize:16,padding:"14px 16px",fontFamily:FN.h,fontStyle:"italic"}}/>
          {quickPreview&&quickPreview.text&&<div style={{marginTop:14,padding:"12px 14px",background:C.surfaceDim,borderRadius:10,border:`1px solid ${C.hairline}`}}>
            <div style={{fontSize:10,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:6}}>Preview</div>
            <div style={{fontSize:14,color:C.text,marginBottom:8}}>{quickPreview.text}</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              <span style={{fontSize:10,fontFamily:FN.m,color:C.accent,background:C.accentSoft,padding:"3px 8px",borderRadius:4}}>{quickPreview.recurring?"recurring":quickPreview.when}</span>
              <span style={{fontSize:10,fontFamily:FN.m,color:DIFF[quickPreview.diff].color,background:DIFF[quickPreview.diff].bg,padding:"3px 8px",borderRadius:4}}>{quickPreview.diff}</span>
              {quickPreview.proof&&<span style={{fontSize:10,fontFamily:FN.m,color:C.textSec,background:C.surfaceHi,padding:"3px 8px",borderRadius:4}}>📷 proof</span>}
              {quickPreview.group&&<span style={{fontSize:10,fontFamily:FN.m,color:C.textSec,background:C.surfaceHi,padding:"3px 8px",borderRadius:4}}>{quickPreview.group}</span>}
            </div>
          </div>}
          <div style={{fontSize:10,color:C.textDim,marginTop:10,fontFamily:FN.m,lineHeight:1.6}}>Try: "gym tomorrow", "spanish daily", "!hard read 30 min", "📷 workout monday"</div>
          <button onClick={submitQuick} style={{...btnB,width:"100%",marginTop:14,padding:"14px"}}>Add Task</button>
        </div>
      </div>}

      {/* ═══ REFLECT MODAL ═══ */}
      <Overlay open={showReflect} onClose={()=>setShowReflect(false)} title="End of Day · Reflect">
        <div style={{fontSize:11,color:C.textDim,marginBottom:18,fontFamily:FN.m}}>Two questions. One sentence each. Thirty seconds.</div>
        {pickPrompts(todayCompletion.pct).map((prompt,i)=>(
          <div key={i} style={{marginBottom:18}}>
            <div className="display" style={{fontSize:16,fontStyle:"italic",color:C.text,marginBottom:8}}>{prompt}</div>
            <textarea autoFocus={i===0} value={reflectAnswers[i]||""} onChange={e=>setReflectAnswers(p=>{const n=[...p];n[i]=e.target.value;return n;})} placeholder="…" rows={2} style={{...inp,fontFamily:FN.b,fontSize:13,resize:"none",lineHeight:1.5}}/>
          </div>
        ))}
        <button onClick={saveReflect} style={{...btnB,width:"100%",marginTop:8}}>Save Reflection</button>
      </Overlay>

      {/* ═══ SUNDAY REVIEW MODAL ═══ */}
      <Overlay open={showReview} onClose={()=>setShowReview(false)} title={`Weekly Review · Step ${reviewStep+1}/5`} wide>
        {reviewStep===0&&<div>
          <div className="display" style={{fontSize:24,fontStyle:"italic",color:C.text,marginBottom:6}}>Here's your week.</div>
          <div style={{fontSize:12,color:C.textDim,marginBottom:20,fontFamily:FN.m}}>Five minutes. We'll go step by step.</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:18}}>
            <div style={{...card,padding:18}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:8}}>Avg Completion</div><div className="hero-num" style={{fontSize:42,color:C.text,lineHeight:1}}>{weekRecap.avg}<span style={{fontSize:18,color:C.textDim}}>%</span></div></div>
            <div style={{...card,padding:18}}><div style={{fontSize:9,color:C.textDim,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:8}}>Perfect Days</div><div className="hero-num" style={{fontSize:42,color:C.accent,lineHeight:1}}>{weekRecap.perf}<span style={{fontSize:18,color:C.textDim}}>/7</span></div></div>
          </div>
          <ResponsiveContainer width="100%" height={140}><BarChart data={weekRecap.daily}><CartesianGrid strokeDasharray="3 3" stroke={C.hairline} vertical={false}/><XAxis dataKey="day" tick={{fill:C.textDim,fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:C.textDim,fontSize:9}} axisLine={false} tickLine={false} domain={[0,100]} width={30}/><Tooltip content={<Tip/>}/><Bar dataKey="pct" radius={[6,6,0,0]}>{weekRecap.daily.map((d,i)=>(<Cell key={i} fill={pC(d.pct)}/>))}</Bar></BarChart></ResponsiveContainer>
        </div>}
        {reviewStep===1&&<div>
          <div className="display" style={{fontSize:22,fontStyle:"italic",color:C.text,marginBottom:6}}>What worked.</div>
          <div style={{fontSize:12,color:C.textDim,marginBottom:18,fontFamily:FN.m}}>Habits you crushed this week (≥80%).</div>
          {strongHabitsForReview.length===0&&<div style={{padding:20,textAlign:"center",color:C.textDim,fontFamily:FN.h,fontStyle:"italic"}}>No standouts this week. That's data too.</div>}
          {strongHabitsForReview.map((h,i)=>(<div key={i} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",marginBottom:6,borderRadius:10,background:C.greenSoft,border:`1px solid ${C.greenMed}`}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.green} strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg><span style={{fontSize:14,flex:1,color:C.text}}>{h.name}</span><span style={{fontFamily:FN.m,fontSize:13,color:C.green,fontWeight:700}}>{h.rate}%</span></div>))}
        </div>}
        {reviewStep===2&&<div>
          <div className="display" style={{fontSize:22,fontStyle:"italic",color:C.text,marginBottom:6}}>What didn't.</div>
          <div style={{fontSize:12,color:C.textDim,marginBottom:18,fontFamily:FN.m}}>For each, decide: keep going, modify, or drop.</div>
          {weakHabitsForReview.length===0&&<div style={{padding:20,textAlign:"center",color:C.textDim,fontFamily:FN.h,fontStyle:"italic"}}>Nothing fell through the cracks.</div>}
          {weakHabitsForReview.map((h,i)=>{const choice=reviewKept[h.name];return(<div key={i} style={{padding:"14px",marginBottom:8,borderRadius:10,background:C.surfaceDim,border:`1px solid ${C.hairline}`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}><span style={{fontSize:14,color:C.text}}>{h.name}</span><span style={{fontFamily:FN.m,fontSize:12,color:C.red}}>{h.rate}%</span></div>
            <div style={{display:"flex",gap:6}}>{["Keep","Modify","Drop"].map(opt=>(<button key={opt} onClick={()=>setReviewKept(p=>({...p,[h.name]:opt}))} style={{...pill(choice===opt,opt==="Keep"?C.green:opt==="Drop"?C.red:C.accent),flex:1,fontSize:10}}>{opt}</button>))}</div>
          </div>);})}
        </div>}
        {reviewStep===3&&<div>
          <div className="display" style={{fontSize:22,fontStyle:"italic",color:C.text,marginBottom:6}}>What you wrote.</div>
          <div style={{fontSize:12,color:C.textDim,marginBottom:18,fontFamily:FN.m}}>Reflections from this week.</div>
          {weekReflections.length===0&&<div style={{padding:20,textAlign:"center",color:C.textDim,fontFamily:FN.h,fontStyle:"italic"}}>No reflections logged this week.</div>}
          {weekReflections.map(({date,entries})=>(<div key={date} style={{marginBottom:14}}>
            <div style={{fontSize:10,fontFamily:FN.m,color:C.textDim,marginBottom:6,textTransform:"uppercase",letterSpacing:"0.06em"}}>{fd(date)}</div>
            {entries.map((e,i)=>(<div key={i} style={{padding:"10px 14px",marginBottom:4,borderRadius:8,background:C.surfaceDim,borderLeft:`2px solid ${C.accent}`}}><div style={{fontSize:11,fontStyle:"italic",color:C.textDim,fontFamily:FN.h,marginBottom:3}}>{e.prompt}</div><div style={{fontSize:13,color:C.text}}>{e.answer}</div></div>))}
          </div>))}
        </div>}
        {reviewStep===4&&<div>
          <div className="display" style={{fontSize:22,fontStyle:"italic",color:C.text,marginBottom:6}}>Three priorities.</div>
          <div style={{fontSize:12,color:C.textDim,marginBottom:18,fontFamily:FN.m}}>What matters most this coming week. Be specific.</div>
          {[0,1,2].map(i=>(<div key={i} style={{display:"flex",alignItems:"center",gap:12,marginBottom:10}}>
            <div className="hero-num" style={{fontSize:24,color:C.accent,width:24,textAlign:"center"}}>{i+1}</div>
            <input value={reviewPriorities[i]||""} onChange={e=>setReviewPriorities(p=>{const n=[...p];n[i]=e.target.value;return n;})} placeholder="…" style={{...inp,fontFamily:FN.h,fontStyle:"italic",fontSize:15}}/>
          </div>))}
        </div>}
        <div style={{display:"flex",gap:8,marginTop:24,paddingTop:18,borderTop:`1px solid ${C.hairline}`}}>
          {reviewStep>0&&<button onClick={()=>setReviewStep(s=>s-1)} style={btnG}>Back</button>}
          <div style={{flex:1}}/>
          {reviewStep<4?<button onClick={()=>setReviewStep(s=>s+1)} style={btnB}>Next →</button>:<button onClick={saveReview} style={{...btnB,background:C.green,color:C.btnText}}>Save Review</button>}
        </div>
      </Overlay>
    </div>
  );
}


