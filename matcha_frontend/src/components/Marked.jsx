import { splitBySkills } from '../highlight';

/** Text with every found skill run over by the highlighter. */
export default function Marked({ text, skills }) {
  return splitBySkills(text, skills).map((part, i) => (
    part.found ? <mark key={i} style={{ animationDelay: `${Math.min(i * 45, 700)}ms` }}>{part.text}</mark> : part.text
  ));
}
