import { useEffect, useRef, useState } from "react";
import indexes from "./recordingIndex.json";
import { decks } from "./courseLibrary.json";

export const hasIndex = course => Object.hasOwn(indexes, course);

function RecordingLink({recording, number}) {
  return <a target="_blank" rel="noreferrer" href={recording.url}>Recording {number} ↗</a>;
}

function Extract({text}) {
  return text && <details>
    <summary>Opencast text excerpt</summary>
    <p>{text}</p>
    <small>Recognized on screen. Symbols and words may be missing.</small>
  </details>;
}

export default function RecordingIndex({id,page,onPage}) {
  const {course}=decks[id];
  const {pages,recordings}=indexes[course];
  const [mode,setMode]=useState("Page");
  const [query,setQuery]=useState("");
  const [number,setNumber]=useState(0);
  const body=useRef(null);
  const text=pages[id][page-1];
  const search=query.trim().toLowerCase();
  const matches=recordings.flatMap((recording,i)=>recording.markers
    .filter(([,deck,n])=>deck===id && n===page)
    .map(([time,,,excerpt])=>({recording,num:i+1,time,excerpt})));
  const results=mode==="Search" ? pages[id].flatMap((t,i)=>{
    const at=t.toLowerCase().indexOf(search);
    return at<0 ? [] : [{n:i+1,preview:t.slice(Math.max(0,at-46),at+search.length+115)}];
  }) : [];
  function jump(n) {onPage(n);setMode("Page");}
  useEffect(()=>{body.current.scrollTop=0;},[id,page,mode,query,number]);
  return <aside className="companion recording-index" aria-label="Slide text and recordings">
    <div className="speech-tabs">
      {["Page","Search","Recordings"].map(tab=>
        <button key={tab} aria-pressed={mode===tab} onClick={()=>setMode(tab)}>{tab==="Page"?"Page "+page:tab}</button>)}
    </div>
    {mode==="Search" && <input type="search" aria-label="Search this PDF" placeholder="Search this PDF…" value={query} onChange={e=>setQuery(e.target.value)}/>}
    {mode==="Recordings" && <select aria-label="Choose recording" value={number} onChange={e=>setNumber(Number(e.target.value))}>
      <option value="0">All recordings ({recordings.length})</option>
      {recordings.map((r,i)=><option key={i} value={i+1}>Recording {i+1}</option>)}
    </select>}
    <small>Slide text from the PDF. Opencast indexes the screen, not the lecturer’s speech. Check formulas on the slide.</small>
    <div ref={body} className="speech-body">
      {mode==="Page" && <>
        {matches.map(({recording,num,time,excerpt})=><section key={num+"-"+time}>
          <div className="speech-time"><RecordingLink recording={recording} number={num}/><strong>{time}</strong></div>
          <Extract text={excerpt}/>
        </section>)}
        {!matches.length && <small>No reliable recording match for this page. <button onClick={()=>{setNumber(0);setMode("Recordings");}}>Browse recordings</button></small>}
        <section><h3>Slide text</h3><p>{text.replace(/[\d\s]/g,"")?text:"No readable text layer. See the page image."}</p></section>
      </>}
      {mode==="Search" && <>
        <small>{results.length} matching pages</small>
        {results.map(({n,preview})=><section key={n}>
          <button onClick={()=>jump(n)}>Page {n} →</button>
          <p>{preview}</p>
        </section>)}
      </>}
      {mode==="Recordings" && <>
        <small>Open a recording in Moodle and seek to the time shown. Page matches are estimates. Some recordings span multiple PDFs.</small>
        {recordings.map((r,i)=>number && number!==i+1 ? null :
          <section key={i}>
            <RecordingLink recording={r} number={i+1}/>
            {!r.markers.length ? <p>No usable text markers.</p> :
              <details key={number} open={number===i+1}>
                <summary>{r.markers.length} timestamps</summary>
                {r.markers.map(([time,deck,n,excerpt])=><div className="recording-entry" key={time}>
                  <strong>{time}</strong>{" "}
                  {deck===id ? <button onClick={()=>jump(n)}>Page {n} →</button> :
                   deck!=null ? <a href={"#study/slides/"+course+"/"+deck+"/"+n}>{decks[deck].name} · p. {n} →</a> :
                   <small>No page match</small>}
                  <Extract text={excerpt}/>
                </div>)}
              </details>}
          </section>)}
      </>}
    </div>
  </aside>;
}
