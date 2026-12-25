import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasSkill, splitBySkills } from './highlight.js';

const found = (text, skills) => splitBySkills(text, skills).filter((p) => p.found).map((p) => p.text);

test('matches whole skills only, in any case and across line breaks', () => {
  assert.deepEqual(found('JavaScript and java', ['Java']), ['java']);
  assert.deepEqual(found('Machine\nlearning', ['Machine Learning']), ['Machine\nlearning']);
  assert.deepEqual(found('C, C++ and Node.js', ['C++', 'C', 'Node.js']), ['C', 'C++', 'Node.js']);
});

test('keeps every character of the text', () => {
  const text = 'React, TypeScript (4 years). [Django]';
  assert.equal(splitBySkills(text, ['React', 'Django', '(', '']).map((p) => p.text).join(''), text);
  assert.deepEqual(splitBySkills(text, []), [{ text, found: false }]);
  assert.equal(hasSkill(text, 'GraphQL'), false);
});
