export function scoreAnswer(answer, question, parseReference, compareReferences) {
  const parsed = parseReference(answer);
  const primary = question.mv.ref;
  return (question.alt_refs || []).reduce((best, reference) => {
    const points = compareReferences(parsed, parseReference(reference));
    return points > best.points ? { points, alternate: reference } : best;
  }, { points: compareReferences(parsed, parseReference(primary)), alternate: null });
}

export function nextGrade(grade, score) {
  return Math.ceil(grade * 0.90 + score);
}
