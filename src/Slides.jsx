import { useState, useEffect, useRef } from "react";
import { decks, figures } from "./courseLibrary.json";
import notes from "./semester3Notes.json";
import "./Slides.css";

import agents from "./agentic.json";
import Companion from "./Companion";
import RecordingIndex, { hasIndex } from "./RecordingIndex";

const subjects = Object.keys(notes);
const offline = location.protocol === "file:";
const library = course => course === "agents" ? "#agentic" : "#study/slides/" + course;
const deckFor = id => Object.hasOwn(agents,id) ? agents[id] : decks[id];
const pageKey = id => "jku:s3:pdf:" + deckFor(id).path;
function saved(id) {
  try {
    const n = Number(localStorage.getItem(pageKey(id)));
    if (Number.isInteger(n) && n > 0 && n <= deckFor(id).pages) return n;
  } catch { /* Storage can be disabled. */ }
  return 0;
}
const file = id => Object.hasOwn(agents,id)
  ? (offline ? "../../../../Downloads/" : "./") + agents[id].path.split("/").map(encodeURIComponent).join("/")
  : offline ? "../" + deckFor(id).path.split("/").map(encodeURIComponent).join("/") : "./course-pdfs/" + id + ".pdf";
const image = key => "./lecture-figures/" + key + ".webp";

export function Figures({ subject, title }) {
  const [name, guide, keys] = figures[subject][title];
  const [index, select] = useState(0);
  const key = keys[index];
  const [id, page] = key.split(".");
  return <figure className="course-figure">
    <h3>{name}</h3>
    <p>{guide}</p>
    <a target="_blank" rel="noreferrer" href={image(key)} title="Enlarge in a new tab">
      <img key={key} alt={name + " · " + deckFor(id).name + ", page " + page} src={image(key)} />
    </a>
    <figcaption>
      <div className="slide-controls">
        <button disabled={!index} onClick={() => select(index - 1)}>← Back</button>
        <span aria-live="polite">{index + 1} of {keys.length}</span>
        <button disabled={index === keys.length - 1} onClick={() => select(index + 1)}>Next →</button>
        <a href={image(key)} target="_blank" rel="noreferrer">Enlarge ↗</a>
      </div>
      <a href={library(deckFor(id).course) + "/" + id + "/" + page}>{deckFor(id).name} · Open page {page} →</a>
    </figcaption>
  </figure>;
}

export function SlideIndex() {
  return <><h2>Slides and worksheets</h2><div className="guides">
    {subjects.map((s, i) => <a key={s} href={library(i)}><strong>{s}</strong>
      <span>{decks.filter(d => d.course === i).length} PDFs · Open library →</span></a>)}
  </div></>;
}

export default function Slides({route}) {
  if (route.split("/")[0] === "#agentic") {
    const key = route.split("/")[1];
    if (Object.hasOwn(agents,key)) return <DocumentReader key={key} id={key}/>;
    return <section className="study slide-list">
      <a href="#">← All sections</a>
      <h2>standford agentic development</h2>
      <p><a href="https://cs329z.stanford.edu/" target="_blank" rel="noreferrer">Stanford CS329Z ↗</a> · Slides and searchable English transcripts. Each deck saves your last page in this browser.</p>
      {Object.entries(agents).map(([id,d]) => {
        const n = saved(id);
        return <a className="deck-row" key={id} href={"#agentic/"+id}>
          <strong>{d.name}</strong><span>{n ? "Resume · "+n+" / "+d.pages : d.pages+" pages"} →</span>
          <progress value={n} max={d.pages} aria-label={d.name}/>
        </a>;
      })}
    </section>;
  }
  const [, , course, id, start] = route.split("/").map(Number);
  const subject = subjects[course];
  if (!subject) return <a href="#semester3">← Semester 3</a>;
  if (deckFor(id)?.course === course) return <DocumentReader key={route} id={id} start={start}/>;
  return <section className="study slide-list">
    <a href="#semester3">← Semester 3</a>
    <h2>{subject} · {course === 4 ? "Worksheets and solutions" : "Slides"}</h2>
    <p>Each PDF remembers your page in this browser. Use the reader controls to save your place.</p>
    {decks.map((deck,i) => ({deck,i})).filter(({deck}) => deck.course === course)
      .sort((a,b) => (a.deck.lecture ?? a.i) - (b.deck.lecture ?? b.i))
      .map(({deck,i}) => {
      const n = saved(i);
      return <a className="deck-row" key={i} href={library(course) + "/" + i}>
        <strong>{deck.name}</strong><span>{deck.transcript ? "Transcript · " : hasIndex(course) ? "Slide text & recordings · " : ""}{n ? "Resume · " + n + " / " + deck.pages : deck.pages + " pages"} →</span>
        <progress value={n} max={deck.pages} aria-label={deck.name}/>
      </a>;
    })}
    <a href={"#study/" + course + "/0"}>Study notes →</a>
  </section>;
}

function PdfCanvas({id, page}) {
  const canvas = useRef(null);
  const [doc, ready] = useState(null);
  const [status, report] = useState("Loading PDF…");
  useEffect(() => {
    let closed = false, task;
    Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")])
      .then(([pdf, worker]) => {
        if (closed) return;
        pdf.GlobalWorkerOptions.workerSrc = worker.default;
        task = pdf.getDocument({ url: file(id), isEvalSupported: false });
        return task.promise.then(value => { if (!closed) ready(value); });
      }).catch(() => { if (!closed) report("Cannot load this document. Open the original PDF above."); });
    return () => { closed = true; task?.destroy(); };
  }, [id]);
  useEffect(() => {
    if (!doc) return;
    let closed = false, render;
    const target = canvas.current;
    // Keep the displayed canvas in the layout until the replacement is complete.
    const buffer = document.createElement("canvas");
    doc.getPage(page).then(async sheet => {
      if (closed) return;
      report("Rendering page…");
      const viewport = sheet.getViewport({ scale: 1900 / sheet.getViewport({scale:1}).width });
      buffer.width = viewport.width;
      buffer.height = viewport.height;
      render = sheet.render({canvasContext:buffer.getContext("2d"), viewport});
      await render.promise;
      if (closed) return;
      target.width = buffer.width;
      target.height = buffer.height;
      target.getContext("2d").drawImage(buffer, 0, 0);
      report("");
    }).catch(() => { if (!closed) report("Page unavailable. Open the original PDF above."); });
    return () => { closed = true; render?.cancel(); };
  }, [doc, page]);
  return <div className="pdf-frame">
    {status && <span role="status">{status}</span>}
    <canvas aria-label={"PDF page " + page} ref={canvas}/>
  </div>;
}

function LecturePage({id, page, deck}) {
  const [status, setStatus] = useState("loading");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (status !== "loading") return;
    const timeout = setTimeout(() => setStatus("slow"), 10000);
    return () => clearTimeout(timeout);
  }, [status, attempt]);
  useEffect(() => {
    if (status !== "ready" || page >= deck.pages) return;
    const next = new Image();
    next.fetchPriority = "low";
    next.src = image(id+"."+(page+1));
  }, [status, page, id, deck.pages]);
  return <div className="lecture-page" aria-busy={status === "loading"}>
    {status === "loading" && <span role="status">Loading slide {page}…</span>}
    {(status === "slow" || status === "error") && <div role="alert">
      <p>{status === "slow" ? "This slide is taking longer than usual." : "Couldn’t load this slide."}</p>
      <button onClick={() => {retry(n => n+1); setStatus("loading");}}>Retry slide</button>
      <a href={file(id)+"#page="+page} target="_blank" rel="noreferrer">Open PDF at page {page} ↗</a>
    </div>}
    <img key={attempt} hidden={status !== "ready"} alt={deck.name+" page "+page}
      src={image(id+"."+page)+(attempt ? "?retry="+attempt : "")}
      onLoad={() => setStatus("ready")} onError={() => setStatus("error")}/>
  </div>;
}

const splitKey = "cs329z:slideWidth";
function SlideDivider() {
  const grip = useRef(null);
  const [width, setWidth] = useState(0);
  const [preferred, setPreferred] = useState(() => {
    try { return Number(localStorage.getItem(splitKey)) || null; }
    catch { return null; }
  });
  const min = 30;
  const max = width ? Math.max(min, Math.floor(100 * (width - 270) / width)) : 85;
  const initial = width ? Math.round(100 * (1 - Math.min(440, Math.max(285, width * .27)) / width)) : 73;
  const clamp = value => Math.min(max, Math.max(min, Math.round(value)));
  const current = clamp(preferred ?? initial);
  useEffect(() => {
    const layout = grip.current.parentElement;
    const measure = () => setWidth(Math.max(1, layout.clientWidth - grip.current.offsetWidth));
    const observer = new ResizeObserver(measure);
    observer.observe(layout);
    measure();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const layout = grip.current.parentElement;
    layout.style.setProperty("--slide-share", current+"fr");
    layout.style.setProperty("--speech-share", (100-current)+"fr");
    return () => {
      layout.style.removeProperty("--slide-share");
      layout.style.removeProperty("--speech-share");
    };
  }, [current]);
  useEffect(() => {
    try {
      if (preferred === null) localStorage.removeItem(splitKey);
      else localStorage.setItem(splitKey, String(preferred));
    } catch { /* The split still works with storage disabled. */ }
  }, [preferred]);
  function drag(event) {
    const el = event.currentTarget;
    if (!el.hasPointerCapture(event.pointerId)) return;
    const bounds = el.parentElement.getBoundingClientRect();
    setPreferred(clamp(100 * (event.clientX - bounds.left - el.offsetWidth/2) / width));
  }
  function resize(event) {
    const step = event.shiftKey ? 5 : 1;
    const sizes = {ArrowLeft:current-step, ArrowRight:current+step, Home:min, End:max};
    if (event.key === "Enter") setPreferred(null);
    else if (Object.hasOwn(sizes,event.key)) setPreferred(clamp(sizes[event.key]));
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
  return <div ref={grip} className="slide-divider" role="separator" tabIndex={0}
    aria-label="Slide width" aria-orientation="vertical" aria-controls="lecture-slide"
    aria-valuemin={min} aria-valuemax={max} aria-valuenow={current} aria-valuetext={current+"%"}
    title="Drag or use the arrow keys to resize. Double-click to reset."
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.focus({preventScroll:true});
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={drag} onKeyDown={resize} onDoubleClick={()=>setPreferred(null)}>
    <span aria-hidden="true">{current}%</span>
  </div>;
}

function DocumentReader({id, start}) {
  const deck = deckFor(id);
  const transcriptId = deck.course === "agents" ? id : deck.transcript;
  const indexed = hasIndex(deck.course);
  const sidePanel = transcriptId || indexed;
  const [page, setPage] = useState(() => start >= 1 && start <= deck.pages && Number.isInteger(start) ? start : saved(id) || 1);
  const [wide, setWide] = useState(false);
  const [zoom, setZoom] = useState(100);
  const warning = useRef(null);
  useEffect(() => {
    try { localStorage.setItem(pageKey(id), String(page)); }
    catch { warning.current.hidden = false; }
    function arrow(e) {
      if (e.target.tagName === "INPUT" || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        setPage(n => Math.min(deck.pages, Math.max(1, n + (e.key === "ArrowRight" ? 1 : -1))));
      }
    }
    window.addEventListener("keydown", arrow);
    return () => window.removeEventListener("keydown", arrow);
  }, [id,page,deck.pages]);
  useEffect(() => {
    if (start) history.replaceState(null, "", library(deck.course) + "/" + id);
  }, [start,id,deck.course]);
  return <section className="study slide-view">
    <a href={library(deck.course)}>← {subjects[deck.course] || "CS329Z"} library</a>
    <h2>{deck.name}</h2>
    {deck.lecture === 1 && <p>Moodle does not list a transcript for this lecture.</p>}
    <div className="slide-controls">
      <form onSubmit={event => {event.preventDefault(); setPage(Number(event.currentTarget.elements.num.value));}}>
        <input key={page} name="num" aria-label="Page number" type="number" required min="1" max={deck.pages} defaultValue={page}/>
        <span> / {deck.pages}</span> <button>Go</button>
      </form>
      <div className="page-arrows" role="group" aria-label="Page navigation">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>← Previous</button>
        <button disabled={page === deck.pages} onClick={() => setPage(page + 1)}>Next →</button>
      </div>
      <label>Zoom <input type="range" min="60" max="220" step="10" value={zoom} onChange={e => setZoom(+e.target.value)}/></label>
      {sidePanel && <button className="slide-width" aria-pressed={wide}
        onClick={() => setWide(value => !value)}>
        {wide ? "Side by side" : "Full width"}
      </button>}
      {deck.transcript && <a download href={offline
        ? "../computer%20vision/transcripts/Lec"+String(deck.lecture).padStart(2,"0")+".vtt"
        : "./transcripts/"+deck.transcript+".vtt"}>Download VTT</a>}
      <a href={file(id) + "#page=" + page} target="_blank" rel="noreferrer">Original PDF ↗</a>
    </div>
    <p ref={warning} hidden role="alert">Browser storage is disabled. Your page won’t be saved.</p>
    <div className={sidePanel ? "lecture-layout" : undefined} data-wide={wide} data-zoomed={zoom > 100}>
    <div id="lecture-slide" className="slide-pane" tabIndex={0}>
      <div style={{width:zoom+"%",margin:"auto"}}>
        {(transcriptId || deck.course === 3) ? <LecturePage key={page} id={id} deck={deck} page={page}/> :
          offline ? <img src={image(id+"."+page)} alt={deck.name+" page "+page}/> : <PdfCanvas id={id} page={page}/>}
      </div>
    </div>
    {sidePanel && <SlideDivider/>}
    {indexed && <RecordingIndex id={id} page={page} onPage={setPage}/>}
    {transcriptId && <Companion id={transcriptId} page={page} onPage={setPage}/>}
    </div>
  </section>;
}
