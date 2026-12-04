export function scoreAnswer(answer, question, parseReference, compareReferences) {
  const parsed = parseReference(answer);
  return [question.mv.ref, ...(question.alt_refs || [])].reduce((best, reference) =>
    Math.max(best, compareReferences(parsed, parseReference(reference))), 0);
}

export function nextGrade(grade, score) {
  return Math.ceil(grade * 0.90 + score);
}
