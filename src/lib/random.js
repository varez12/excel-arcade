// Utilitas pengacakan – semua game memakai ini agar data selalu baru.
export const rand = (n) => Math.floor(Math.random() * n);
export const randInt = (a, b) => a + rand(b - a + 1);
export const pick = (arr) => arr[rand(arr.length)];
export const chance = (p) => Math.random() < p;

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const sample = (arr, n) => shuffle(arr).slice(0, n);

/** Ambil n angka unik di rentang [a,b] */
export function uniqueInts(n, a, b) {
  const s = new Set();
  while (s.size < n) s.add(randInt(a, b));
  return [...s];
}

let _id = 0;
export const uid = () => `u${Date.now().toString(36)}${(_id++).toString(36)}${rand(1e6).toString(36)}`;
