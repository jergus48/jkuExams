import { useEffect, useRef, useState } from "react";

function highlight(text,query) {
  if (!query) return text;
  const needle = query.replace(/[.*+?^$()|[\]\\]/g,"\\$&");
  return text.split(new RegExp("("+needle+")","gi")).map((s,i)=>i%2?<mark key={i}>{s}</mark>:s);
}

export default function Companion({id,page,onPage}) {
  const [data,setData] = useState(null);
  const [error,setError] = useState(false);
  const [retry,setRetry] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    const local = window.cvSpeech?.[id] ?? window.cs329zSpeech?.[id];
    if (local) { setData(local); return; }
    fetch("./transcripts/"+id+".json",{signal:controller.signal})
      .then(response => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(()=>{if (!controller.signal.aborted) setError(true);});
    return ()=>controller.abort();
  },[id,retry]);
  if (!data) return <aside className="companion" role="status">{error ?
    <button onClick={()=>{setError(false);setRetry(n=>n+1);}}>Retry loading transcript</button> : "Loading transcript…"}</aside>;
  const entries = Object.entries(data).flatMap(([n,blocks])=>blocks.map(block=>({...block,n:Number(n)}))).sort((a,b)=>a.start-b.start);
  return <TranscriptPanel entries={entries} page={page} onPage={onPage}/>;
}

export function TranscriptPanel({entries,fullEntries=entries,page,onPage,sourcePicker,onReturn,emptySource,
  description="English transcript · Slide boundaries are approximate.",fullDescription=description}) {
  const [full,setFull] = useState(false);
  const [search,setSearch] = useState("");
  const body = useRef(null);
  const query = search.trim();
  useEffect(()=>{
    if (!body.current) return;
    const target = full && !query && body.current.querySelector('[aria-current="true"]');
    body.current.scrollTop = target ? target.offsetTop : 0;
  },[full,query,page,fullEntries]);
  const includesPage = ({n,endPage=n}) => n <= page && page <= endPage;
  const direct = entries.filter(includesPage);
  const nearby = !direct.length && !full;
  const previous = entries.filter(t=>t.n<page).at(-1);
  const following = entries.find(t=>t.n>page);
  const shown = full ? fullEntries.filter(t=>t.text.toLowerCase().includes(query.toLowerCase())) :
    nearby ? [previous,following].filter(Boolean) : direct;
  function select(n) {onPage(n);onReturn?.();setSearch("");setFull(false);}
  return <aside className="companion" aria-label="Lecture transcript">
    <div className="speech-tabs">
      <button aria-pressed={!full} onClick={()=>select(page)}>Slide {page}</button>
      <button aria-pressed={full} onClick={()=>setFull(true)}>Full lecture</button>
    </div>
    {full && sourcePicker}
    {full && <input type="search" value={search} aria-label="Search this lecture" placeholder="Search transcript…" onChange={e=>setSearch(e.target.value)}/>}
    <small>{nearby ? (sourcePicker ? "No direct match. Showing nearby Opencast passages." :
      "No separate passage was identified for this slide. Showing nearby speech.") :
      full ? fullDescription : description}</small>
    <div className="speech-body" ref={body}>
      {!shown.length && ((full && emptySource) || <p>No matching passages.</p>)}
      {shown.map(({n,start,stamp,text,visible,demo,endPage,note,other,url,lecture})=>
        <section key={start} aria-current={includesPage({n,endPage})}>
          <div className="speech-time">
            {other && <a href={other.href}>{other.name} · p. {other.page} →</a>}
            {(nearby||full) && n!=null && <button onClick={()=>select(n)}>Slide {n} →</button>}
            <strong>{stamp}</strong>
            {url && <a href={url} target="_blank" rel="noreferrer">Lecture {lecture} ↗</a>}
          </div>
          {!visible && <small>{note || (endPage ? "Slides "+n+"–"+endPage+" · Shared explanation" : demo ? "Live demo · Related backup slide" : "Estimated from speech and slide order")}</small>}
          <p>{highlight(text,query)}</p>
        </section>)}
    </div>
  </aside>;
}
