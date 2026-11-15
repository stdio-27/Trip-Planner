// Heuristics, not a guarantee against arbitrary or unknown credential formats.
const patterns = [
  /AIza[0-9A-Za-z_-]{30,}/,
  /sk-(?:proj-|or-v1-)?[A-Za-z0-9_-]{20,}/,
  /gsk_[A-Za-z0-9]{20,}/,
  /gh[pousr]_[A-Za-z0-9]{30,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
export const keyLike = text => patterns.some(pattern => pattern.test(text));
