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
    <h2>Exam quizzes</h2>
  </section>;
}

export default function Reader({ route, papers, startQuiz }) {
  const [, course, chapter] = route.split("/").map(Number);
  const subject = subjects[course];
  const chapters = notes[subject];
  if (!chapters?.[chapter]) return <a href="#semester3">Return to Semester 3</a>;
  const [title, body, formula, example, check, extension] = chapters[chapter];
  return <div className="study reader">
    <aside>
      <a href="#semester3">← Semester 3</a>
      <h2>{subject}</h2>
      {location.protocol === "file:" && <SourceLinks subject={subject}/>}
      <nav>{chapters.map(([name], i) =>
        <a key={name} aria-current={i === chapter ? "page" : undefined} href={link(course, i)}>{name}</a>
      )}</nav>
    </aside>
    <article key={route}>
      <small>{subject} / Chapter {chapter + 1} of {chapters.length}</small>
      <h1>{title}</h1>
      <p>{body}</p>
      <div className="formula" dangerouslySetInnerHTML={{__html: katex.renderToString(formula, {displayMode:true})}} />
      <h3>Worked example</h3>
      <p>{example}</p>
      <div className="checkpoint"><strong>Check your reasoning</strong><br/>{check}</div>
      {extension && <><h3>{extension[0]}</h3>
        {extension.slice(1,-2).map(text => <p key={text}>{text}</p>)}
        <details className="checkpoint"><summary>{extension.at(-2)}</summary>{extension.at(-1)}</details></>}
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
