import { useState, useEffect, useRef } from "react";
import catalog from "./catalog.json";
import "./Papers.css";

const files = new Map();
const offline = location.protocol === "file:";
function Library({ refresh }) {
  const [count, setCount] = useState(files.size);
  if (offline) return null;
  return <div className="source-load">
    <label>Open local page library
      <input type="file" webkitdirectory="" multiple onChange={event => {
        for (const file of event.target.files) {
          if (/^s3-\d+-\d+\.jpg$/.test(file.name)) files.set(file.name,file);
        }
        setCount(files.size);
        refresh?.();
      }}/>
    </label>
    {count ? count + " pages connected" : "Choose the pages folder in Semester 3 Study. Files stay in this tab."}
  </div>;
}

export function PaperIndex() {
  return <><Library/><p>Open a paper to work through the original pages. Graded drills use adapted questions.</p></>;
}

export function SourceLinks({subject}) {
  return <details className="paper-links">
    <summary>Course files and solutions</summary>
    {Object.entries(catalog).filter(([,doc]) => doc.subject === subject).map(([id,doc]) =>
      <a key={id} href={"#study/paper/"+id+"/1"}>{doc.title} · {doc.pages} pp.</a>)}
  </details>;
}

export default function Papers({route, papers, startQuiz}) {
  const [, , id, raw] = route.split("/");
  const doc = catalog[id];
  const page = Number(raw);
  if (!doc || !Number.isInteger(page) || page<1 || page>doc.pages) return <a href="#semester3">Return to Semester 3</a>;
  return <Sheet key={route} id={id} page={page} doc={doc} quiz={papers.find(q=>q.id==="s3-paper-"+id)} startQuiz={startQuiz}/>;
}

function Markup({storageKey, ink, setInk, drawing, save}) {
  const active = useRef(null);
  const [line,setLine] = useState([]);
  function point(event) {
    const box = event.currentTarget.getBoundingClientRect();
    return [Math.round(1000*(event.clientX-box.left)/box.width),
      Math.round(1000*(event.clientY-box.top)/box.height)];
  }
  function finish(event) {
    if (active.current !== event.pointerId) return;
    active.current = null;
    const result = [...ink, [...line,point(event)]];
    setInk(result);
    save(storageKey,JSON.stringify(result));
    setLine([]);
  }
  return <svg className="paper-ink" viewBox="0 0 1000 1000" preserveAspectRatio="none"
    style={{pointerEvents:drawing ? "auto" : "none"}}
    onPointerDown={event=>{
      if (active.current !== null || event.button!==0) return;
      active.current=event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      setLine([point(event)]);
    }}
    onPointerMove={event=>{
      if(active.current!==event.pointerId) return;
      const next = point(event);
      setLine(previous=>[...previous,next]);
    }}
    onPointerCancel={()=>{active.current=null;setLine([]);}}
    onPointerUp={finish}>
    {[...ink,line].map((points,i)=><polyline key={i} points={points.join(" ")}
      fill="none" stroke="#dc1758" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>)}
  </svg>;
}

function Sheet({id,page,doc,quiz,startQuiz}) {
  const filename = "s3-"+id+"-"+page+".jpg";
  const [file,setFile] = useState(files.get(filename));
  const [url,setUrl] = useState("");
  useEffect(()=>{
    if (!file) return;
    const blob = URL.createObjectURL(file);
    setUrl(blob);
    return ()=>URL.revokeObjectURL(blob);
  },[file]);
  const key = "paper-v1-"+id+"-"+page;
  const [notes,setNotes] = useState(()=>localStorage.getItem(key)||"");
  const [saved,setSaved] = useState(true);
  const [zoom,setZoom] = useState(100);
  const [visible,setVisible] = useState(()=>Number(sessionStorage.getItem("reveal-"+id)??100));
  const [drawing,setDrawing] = useState(false);
  const inkKey=key+"-ink";
  const [ink,setInk]=useState(()=>JSON.parse(localStorage.getItem(inkKey)||"[]"));
  function save(field,value) {
    try { localStorage.setItem(field,value); } catch {setSaved(false);}
  }
  const [mark,setMark] = useState(()=>localStorage.getItem(key+"-status")||"Unmarked");
  const link = n=>"#study/paper/"+id+"/"+n;
  const source = offline ? "./pages/"+filename : url;
  return <section className="paper">
    <a href="#semester3">← Semester 3</a>
    <h2>{doc.title}</h2>
    <div className="paperbar">
      {page>1 && <a href={link(page-1)}>← Previous</a>}
      <select aria-label="Page" value={page} onChange={e=>location.hash=link(e.target.value)}>
        {Array.from({length:doc.pages},(_,i)=><option value={i+1} key={i}>
          Page {i+1} / {doc.pages} {doc.labels[i]} {localStorage.getItem("paper-v1-"+id+"-"+(i+1)+"-status")}
        </option>)}
      </select>
      {page<doc.pages && <a href={link(page+1)}>Next →</a>}
      <label>Zoom <input type="range" min="75" max="300" step="25" value={zoom} onChange={e=>setZoom(e.target.value)}/></label>
      <label>Reveal <input type="range" min="0" max="100" value={visible} onChange={e=>{
        sessionStorage.setItem("reveal-"+id,e.target.value);
        setVisible(e.target.value);
      }}/></label>
      <button className="btn btn-secondary" aria-pressed={drawing} onClick={()=>setDrawing(!drawing)}>{drawing ? "Finish drawing" : "Draw on page"}</button>
      <button className="btn btn-secondary" disabled={!ink.length} onClick={()=>{
        const remaining=ink.slice(0,-1);
        setInk(remaining);
        save(inkKey,JSON.stringify(remaining));
      }}>Undo stroke</button>
    </div>
    {!source && <Library refresh={()=>setFile(files.get(filename))}/>}
    <div className="papergrid">
      <div className="sheet">
        {source && <div style={{position:"relative",width:zoom+"%",clipPath:"inset(0 0 "+(100-visible)+"% 0)"}}>
          <img style={{width:"100%"}} src={source} alt={doc.title+" page "+page}/>
          <Markup storageKey={inkKey} ink={ink} setInk={setInk} drawing={drawing} save={save}/>
        </div>}
      </div>
      <aside>
        <strong>Page {page} {doc.labels[page-1]}</strong>
        {offline && window.sourceFiles?.[id] && <a target="_blank" rel="noreferrer" href={window.sourceFiles[id]+"#page="+page}>Original PDF ↗</a>}
        <textarea value={notes} placeholder="Write answers by question number, including subparts…" aria-label="Your answers" onChange={e=>{
          setNotes(e.target.value);
          save(key,e.target.value);
        }}/>
        <small>{saved ? "Answers saved in this browser" : "Storage full. Copy your answers before leaving."}</small>
        <select aria-label="Self assessment" value={mark} onChange={e=>{
          save(key+"-status",e.target.value);
          setMark(e.target.value);
        }}>
          {["Unmarked","Review","Correct","Partial","Incorrect"].map(s=><option key={s}>{s}</option>)}
        </select>
        {id==="23" && <a href="#study/paper/24/1">Sample solutions →</a>}
        {quiz && <button className="btn btn-secondary" onClick={()=>startQuiz(quiz.id)}>Graded drills ({quiz.questions.length})</button>}
        <SourceLinks subject={doc.subject}/>
      </aside>
    </div>
  </section>;
}
