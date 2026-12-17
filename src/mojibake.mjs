// Mojibake: UTF-8 text read as Windows-1252 (or Latin-1) and saved again, so ’ becomes â€™, é becomes Ã©, a box-
// drawing line becomes â•â•â• and 🚀 becomes ðŸš€. Each UTF-8 byte turns into one character: a lead (Â-ß, à-ï, ð-ô)
// and one to three continuation bytes, which Windows-1252 shows as Latin-1 symbols or as its own € ‚ … ‘ ’ “ ” • – —
// and so on. Bytes 0x81, 0x8D, 0x8F, 0x90 and 0x9D have no Windows-1252 character and come out as C1 controls.
// PowerShell 5's Set-Content and Out-File, and tools that read files in the system code page on Windows, do this.
const CONT = String.raw`[\u0080-\u00bf\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178]`;
export const MOJIBAKE = new RegExp(String.raw`[\u00c2-\u00df]${CONT}|[\u00e0-\u00ef]${CONT}{2}|[\u00f0-\u00f4]${CONT}{3}`, 'g');
// a C1 control that a mojibake sequence ends in or runs through: debris, not a hidden character
export const inMojibake = (text, at, length) => {
  const around = text.slice(Math.max(0, at - 3), at + length + 3);
  return [...around.matchAll(MOJIBAKE)].some((m) => m.index <= at - Math.max(0, at - 3) && m.index + m[0].length >= at - Math.max(0, at - 3) + length);
};
