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
// Saved segments are keyed by deck and one-based page. A slide may recur.
const transcripts = import.meta.glob("./transcripts/lecture*.json", {eager:true,import:"default"});
export default function Companion({id,deck,page}) {
  const segments = transcripts["./transcripts/"+id+".json"]?.[page];
  const key = "cs329z:"+deck.video;
  const [lines,load] = useState(()=>get(key+":lines",[]));
  const [marks,mark] = useState(()=>get(key+":marks",{}));
  const [error,report] = useState("");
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
  if (segments?.length) return <aside className="companion" key={page}>
    <h3>Transcript · Slide {page}</h3>
    {segments.map(({stamp,text},i)=><section key={i}><strong>{stamp}</strong><p>{text}</p></section>)}
  </aside>;
  return <aside className={"companion"+(lines.length ? "" : " empty-transcript")}>
    <h3>Transcript · Slide {page}</h3>
    {begin == null && <p>No speech has been matched to this slide yet.</p>}
    {begin != null && !all && !query && <div className="captions" key={page}>
      {lines.filter(({time})=>time>=begin && time<end).map(({time,words},i)=>
        <p key={i}>{words}</p>)}
    </div>}
    <details>
    <summary>Manage saved captions</summary>
    <p>Mark the first line of each slide. The next marker ends its passage. Captions stay in this browser.</p>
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
          <div key={i}><span>{Math.floor(time/60)}:{String(Math.floor(time%60)).padStart(2,"0")}</span>{" "}
          <button onClick={()=>bind(time)}>{begin===time?"✓ Slide starts here":"Start slide here"}</button><p>{words}</p></div>)}
      </div>
    </>}
    </details>
  </aside>;
}
