import { useState, useEffect, useRef } from "react";
import { decks, figures } from "./courseLibrary.json";
import notes from "./semester3Notes.json";
import "./Slides.css";

const subjects = Object.keys(notes);
const offline = location.protocol === "file:";
const library = course => "#study/slides/" + course;
const pageKey = id => "jku:s3:pdf:" + decks[id].path;
function saved(id) {
  try {
    const n = Number(localStorage.getItem(pageKey(id)));
    if (Number.isInteger(n) && n > 0 && n <= decks[id].pages) return n;
  } catch { /* Storage can be disabled. */ }
  return 0;
}
const file = id => offline ? "../" + decks[id].path.split("/").map(encodeURIComponent).join("/") : "./course-pdfs/" + id + ".pdf";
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
      <img key={key} alt={name + " · " + decks[id].name + ", page " + page} src={image(key)} />
    </a>
    <figcaption>
      <div className="slide-controls">
        <button disabled={!index} onClick={() => select(index - 1)}>← Back</button>
        <span aria-live="polite">{index + 1} of {keys.length}</span>
        <button disabled={index === keys.length - 1} onClick={() => select(index + 1)}>Next →</button>
        <a href={image(key)} target="_blank" rel="noreferrer">Enlarge ↗</a>
      </div>
      <a href={library(decks[id].course) + "/" + id + "/" + page}>{decks[id].name} · Open page {page} →</a>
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
  const [, , course, id, start] = route.split("/").map(Number);
  const subject = subjects[course];
  if (!subject) return <a href="#semester3">← Semester 3</a>;
  if (decks[id]?.course === course) return <DocumentReader key={route} id={id} start={start}/>;
  return <section className="study slide-list">
    <a href="#semester3">← Semester 3</a>
    <h2>{subject} · {course === 4 ? "Worksheets and solutions" : "Slides"}</h2>
    <p>Each PDF remembers your page in this browser. Use the reader controls to save your place.</p>
    {decks.map((deck,i) => {
      if (deck.course !== course) return null;
      const n = saved(i);
      return <a className="deck-row" key={i} href={library(course) + "/" + i}>
        <strong>{deck.name}</strong><span>{n ? "Resume · " + n + " / " + deck.pages : deck.pages + " pages"} →</span>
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
    target.hidden = true;
    doc.getPage(page).then(async sheet => {
      if (closed) return;
      report("Rendering page…");
      const viewport = sheet.getViewport({ scale: 1900 / sheet.getViewport({scale:1}).width });
      target.width = viewport.width;
      target.height = viewport.height;
      render = sheet.render({canvasContext:target.getContext("2d"), viewport});
      await render.promise;
      if (!closed) { target.hidden = false; report(""); }
    }).catch(() => { if (!closed) report("Page unavailable. Open the original PDF above."); });
    return () => { closed = true; render?.cancel(); };
  }, [doc, page]);
  return <>{status && <p role="status">{status}</p>}<canvas aria-label={"PDF page " + page} ref={canvas}/></>;
}

function DocumentReader({id, start}) {
  const deck = decks[id];
  const [page, setPage] = useState(() => start >= 1 && start <= deck.pages && Number.isInteger(start) ? start : saved(id) || 1);
  const [zoom, setZoom] = useState(100);
  const warning = useRef(null);
  const pane = useRef(null);
  useEffect(() => {
    pane.current.scrollTop = 0;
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
    <a href={library(deck.course)}>← {subjects[deck.course]} library</a>
    <h2>{deck.name}</h2>
    <div className="slide-controls">
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>← Previous</button>
      <form onSubmit={event => {event.preventDefault(); setPage(Number(event.currentTarget.elements.num.value));}}>
        <input key={page} name="num" aria-label="Page number" type="number" required min="1" max={deck.pages} defaultValue={page}/>
        <span> / {deck.pages}</span> <button>Go</button>
      </form>
      <button disabled={page === deck.pages} onClick={() => setPage(page + 1)}>Next →</button>
      <label>Zoom <input type="range" min="60" max="220" step="10" value={zoom} onChange={e => setZoom(+e.target.value)}/></label>
      <a href={file(id) + "#page=" + page} target="_blank" rel="noreferrer">Original PDF ↗</a>
    </div>
    <p ref={warning} hidden role="alert">Browser storage is disabled. Your page won’t be saved.</p>
    <div ref={pane} className="slide-pane" tabIndex={0}>
      <div style={{width:zoom+"%",margin:"auto"}}>
        {offline ? <img src={image(id+"."+page)} alt={deck.name+" page "+page}/> : <PdfCanvas id={id} page={page}/>}
      </div>
    </div>
  </section>;
}
