const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];

/** [kind, position]: letters come first, then numbers and ages, then words such as "One size". */
const rank = (size: string): [number, number] => {
  const s = size.trim().toUpperCase();
  const letter = LETTERS.indexOf(s === '2XL' ? 'XXL' : s === 'XXXL' ? '3XL' : s);
  if (letter >= 0) return [0, letter];
  const n = parseFloat(s);
  if (isNaN(n)) return [2, 0];
  return [1, /\d\s*M(ONTHS?)?$/.test(s) ? n / 12 : n]; // "6-12M" is worn before "2Y"
};

/** Letters in wearing order, numbers by value, anything else by name. */
export const sortSizes = (a: string, b: string) => {
  const [ka, na] = rank(a);
  const [kb, nb] = rank(b);
  return ka - kb || na - nb || a.localeCompare(b);
};
