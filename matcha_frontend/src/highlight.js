const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Splits text into [{ text, found }], where found parts are whole-word matches of a skill. */
export function splitBySkills(text, skills) {
  const patterns = skills
    .map((skill) => skill.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((skill) => skill.split(/\s+/).map(escapeRegex).join('\\s+'));
  if (!patterns.length) return [{ text, found: false }];

  // Not \b, because skills such as C++ and .NET start or end with a symbol.
  const regex = new RegExp(`(?<![\\p{L}\\p{N}])(${patterns.join('|')})(?![\\p{L}\\p{N}+#])`, 'giu');
  return text.split(regex).map((part, i) => ({ text: part, found: i % 2 === 1 })).filter((part) => part.text);
}

export function hasSkill(text, skill) {
  return splitBySkills(text, [skill]).some((part) => part.found);
}
