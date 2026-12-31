import { useState } from "react";

const seconds = s => s.replace(",", ".").split(":").reduce((v,x)=>v*60+Number(x),0);
function captions(text) {
  const cues = [];
  for (const block of text.replace(/\r/g,"").split(/\n\s*\n/)) {
    const lines = block.split("\n");
    const i = lines.findIndex(l=>l.includes("-->"));
    if(i<0) continue;
    const time = seconds(lines[i].trim().split(/\s+/)[0]);
    const words = lines.slice(i+1).join(" ").replace(/<[^>]*>/g,"").trim();
    if (Number.isFinite(time) && words && words!==cues.at(-1)?.words) cues.push({time,words});
  }
  if (!cues.length) throw Error("Choose a timed VTT or SRT file.");
  return cues.sort((a,b)=>a.time-b.time);
}
function get(key,def) {
  try {return JSON.parse(localStorage.getItem(key)) || def;} catch {return def;}
}
export default function Companion({deck,page}) {
  const key = "cs329z:"+deck.video;
  const [lines,load] = useState(()=>get(key+":lines",[]));
  const [marks,mark] = useState(()=>get(key+":marks",{}));
  const [error,report] = useState("");
  const [play,seek] = useState(null);
  const [query,search] = useState("");
  const [all,showAll] = useState(false);
  const begin = marks[page];
  const end = Object.entries(marks).filter(([p])=>Number(p)>page).sort(([a],[b])=>a-b)[0]?.[1] ?? Infinity;
  function save(field,value) {
    try { localStorage.setItem(key+":"+field,JSON.stringify(value));report(""); }
    catch {report("Storage full. Changes are available until you close this lecture.");}
  }
  function bind(time) {
    if (Object.entries(marks).some(([p,t])=>p<page && t>=time || p>page && t<=time)) {
      report("Choose a time between the earlier and later slide markers.");
      return;
    }
    const next={...marks,[page]:time};
    if (time==null) delete next[page];
    mark(next);save("marks",next);showAll(false);search("");
  }
  return <aside className="companion">
    <h3>Lecture recording</h3>
    {play===null ? <button onClick={()=>seek(begin??0)}>▶ Watch with captions</button> :
      <iframe title={deck.name} allowFullScreen allow="autoplay; encrypted-media; picture-in-picture"
        src={"https://www.youtube-nocookie.com/embed/"+deck.video+"?cc_load_policy=1&cc_lang_pref=en&autoplay=1&start="+Math.floor(play)}/>}
    <a target="_blank" rel="noreferrer" href={"https://youtu.be/"+deck.video+"?t="+Math.floor(begin??0)}>Open on YouTube ↗</a>
    <h3>Transcript · Slide {page}</h3>
    <p>{lines.length ? "Mark the first line of each slide. The next marker ends its passage." : "Import your timed captions to read alongside the slides. They stay in this browser."}</p>
    <label>Load .vtt or .srt<input type="file" accept=".vtt,.srt" onChange={async event=>{
      const file=event.target.files?.[0];
      if (!file) return;
      try {const value=captions(await file.text()); load(value);save("lines",value);}
      catch(e){report(e.message);}
    }}/></label>
    {error && <p role="alert">{error}</p>}
    {lines.length>0 && <>
      <input type="search" aria-label="Search lecture transcript" placeholder="Search transcript" value={query} onChange={e=>search(e.target.value)}/>
      {begin!=null && <><button onClick={()=>showAll(!all)}>{all?"Slide passage":"All captions"}</button>
        <button onClick={()=>bind(undefined)}>Remove marker</button></>}
      <div className="captions" key={page}>
        {lines.filter(({time,words})=>query?words.toLowerCase().includes(query.toLowerCase()):all||begin==null||time>=begin&&time<end).map(({time,words},i)=>
          <div key={i}><button onClick={()=>seek(time)}>{Math.floor(time/60)}:{String(Math.floor(time%60)).padStart(2,"0")}</button>
          <button onClick={()=>bind(time)}>{begin===time?"✓ Slide starts here":"Start slide here"}</button><p>{words}</p></div>)}
      </div>
    </>}
  </aside>;
}
