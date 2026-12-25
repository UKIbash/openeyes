// Compare the complete response, including punctuation and uncertainty.
export function matchesAnswer(actual, expected) {
  return typeof expected === 'string' && expected.length > 0 && actual === expected;
}
