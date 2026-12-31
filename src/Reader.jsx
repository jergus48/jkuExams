import Slides, { SlideIndex, Figures } from "./Slides";
import { SourceLinks } from "./Papers";
import katex from "katex";
import notes from "./semester3Notes.json";
import "./Reader.css";

const subjects = Object.keys(notes);
const link = (course, chapter) => "#study/" + course + "/" + chapter;

export function StudyIndex() {
  return <section className="study">
    <h2>Study guides</h2>
    <div className="guides">
      {subjects.map((name, i) => <a key={name} href={link(i, 0)}>
        <strong>{name}</strong><span>{notes[name].length} chapters →</span>
      </a>)}
    </div>
    <a href="./Semester%203/">Exam dates and extra recall practice ↗</a>
    <SlideIndex />
    <h2>Exam quizzes</h2>
  </section>;
}

export default function Reader({ route, papers, startQuiz }) {
  if (route.startsWith("#study/slides/")) return <Slides route={route}/>;
  const [, course, chapter] = route.split("/").map(Number);
  const subject = subjects[course];
  const chapters = notes[subject];
  if (!chapters?.[chapter]) return <a href="#semester3">Return to Semester 3</a>;
  const [title, body, formula, example, check, extension, references] = chapters[chapter];
  const firstLecture = chapters.findIndex(([, , , , , , refs]) => refs?.some(ref => ref.lecture));
  return <div className="study reader">
    <aside>
      <a href="#semester3">← Semester 3</a>
      <h2>{subject}</h2>
      <a className="lecture-shortcut" href={"#study/slides/"+course}>Slides and PDFs →</a>
      {firstLecture > 0 && chapter < firstLecture &&
        <a className="lecture-shortcut" href={link(course, firstLecture)}>
          {subject === "Math III" ? "Exercise sheets" : "Lecture notes"} · {chapters.length - firstLecture} chapters →
        </a>}
      {location.protocol === "file:" && <SourceLinks subject={subject}/>}
      <select className="chapter-picker" aria-label="Jump to chapter" value={chapter}
        onChange={event => { window.location.hash = link(course, Number(event.target.value)); }}>
        {chapters.map(([name], i) => <option key={name} value={i}>{name}</option>)}
      </select>
      <nav>{chapters.map(([name], i) =>
        <a key={name} aria-current={i === chapter ? "page" : undefined} href={link(course, i)}>{name}</a>
      )}</nav>
    </aside>
    <article key={route}>
      <small>{subject} / Chapter {chapter + 1} of {chapters.length}</small>
      <h1>{title}</h1>
      <p>{body}</p>
      <div className="formula" dangerouslySetInnerHTML={{__html: katex.renderToString(formula, {displayMode:true})}} />
      <Figures subject={subject} title={title}/>
      <h3>Worked example</h3>
      <p>{example}</p>
      <div className="checkpoint"><strong>Check your reasoning</strong><br/>{check}</div>
      {extension && <><h3>{extension[0]}</h3>
        {extension.slice(1,-2).map(text => <p key={text}>{text}</p>)}
        <details className="checkpoint"><summary>{extension.at(-2)}</summary>{extension.at(-1)}</details></>}
      {references && <section className="reading-list">
        <h3>Course references</h3>
        {references.map(({file, pages}) => {
          const label = file.split("/").pop() + " · PDF pp. " + pages;
          const path = file.split("/").map(encodeURIComponent).join("/");
          return location.protocol === "file:"
            ? <a key={file + pages} href={"../" + path + "#page=" + parseInt(pages, 10)} target="_blank" rel="noreferrer">{label} ↗</a>
            : <span key={file + pages}>{label}</span>;
        })}
      </section>}
      <footer>
        {chapter > 0 && <a href={link(course, chapter-1)}>← Previous</a>}
        {chapter+1 < chapters.length && <a href={link(course, chapter+1)}>Next · {chapters[chapter+1][0]} →</a>}
      </footer>
      <h3>Practice {subject}</h3>
      {papers.filter(p => p.title.startsWith(subject + " — ")).map(p =>
        <button key={p.id} onClick={() => startQuiz(p.id)}>{p.title.split(" — ")[1]} · {p.questions.length} questions →</button>
      )}
    </article>
  </div>;
}
