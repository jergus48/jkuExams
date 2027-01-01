import { useMemo, useState } from "react";
import indexes from "./recordingIndex.json";
import { decks } from "./courseLibrary.json";
import { TranscriptPanel } from "./Companion";

export const hasIndex = course => Object.hasOwn(indexes, course);

function passages(recordings,id) {
  return recordings.map(({markers,url},index)=>markers.flatMap(([time,deck,n,text],i)=>{
    if (!text) return [];
    const end=markers[i+1]?.[0];
    const other=deck!=null && deck!==id;
    return [{
      n: other ? null : n, text, start:index+"-"+time, visible:true,
      stamp:end ? time+" – "+end : time, url, lecture:index+1,
      other:other ? {name:decks[deck].name,page:n,href:"#study/slides/"+decks[deck].course+"/"+deck+"/"+n} : null
    }];
  }));
}

export default function RecordingIndex({id,page,onPage}) {
  const {pages,recordings}=indexes[decks[id].course];
  const [picked,setPicked]=useState(null);
  const lectures=useMemo(()=>passages(recordings,id),[recordings,id]);
  const local=useMemo(()=>lectures.flat().filter(t=>t.n!=null).sort((a,b)=>a.n-b.n),[lectures]);
  const pdf=useMemo(()=>(pages[id] ?? []).map((text,i)=>({
    n:i+1,text:text.replace(/[\d\s]/g,"")?text:"See the diagram on this slide.",
    start:i,stamp:"PDF · Page "+(i+1),visible:true
  })),[pages,id]);
  const closest=local.reduce((best,t)=>!best || Math.abs(t.n-page)<Math.abs(best.n-page) ? t : best,null);
  const selected=picked ?? closest?.lecture ?? 0;
  const fullEntries=selected ? lectures[selected-1] : pdf;
  const label=selected ? "Opencast · Approximate slide match. Check symbols on the slide." : "PDF text · No speech captions";
  return <TranscriptPanel page={page} onPage={onPage}
    entries={local.length ? local : pdf}
    fullEntries={fullEntries}
    onReturn={()=>setPicked(null)}
    description={local.length ? "Opencast · Approximate slide match. Check symbols on the slide." : "No matched Opencast text. Showing the PDF text."}
    fullDescription={label}
    sourcePicker={<select aria-label="Lecture source" value={selected} onChange={e=>setPicked(Number(e.target.value))}>
      {lectures.map((list,i)=><option key={i} value={i+1}>Lecture {i+1}{list.length ? "" : " · No readable text"}</option>)}
      <option value={0}>PDF text</option>
    </select>}
    emptySource={selected>0 && !fullEntries.length ?
      <p>No readable transcription in this recording. <a href={recordings[selected-1].url} target="_blank" rel="noreferrer">Open lecture {selected} ↗</a></p> : null}
  />;
}
