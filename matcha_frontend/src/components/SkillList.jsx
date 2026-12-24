/** Found skills are highlighted; missing ones are a dashed gap, so the two never rely on colour alone. */
export default function SkillList({ skills, missing = false, empty }) {
  if (!skills.length) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2">
      {skills.map((skill) => (
        <li key={skill}>
          {missing ? <span className="border-b-2 border-dashed border-muted/60 pb-px">{skill}</span> : <mark>{skill}</mark>}
        </li>
      ))}
    </ul>
  );
}
