/** Quote CSV fields and prevent user-entered cells being interpreted as formulas. */
export function csvCell(value: unknown): string {
  const text=String(value??"");
  const safe=/^[\s]*[=+\-@]/.test(text)?"'"+text:text;
  return `"${safe.replace(/"/g,'""')}"`;
}
