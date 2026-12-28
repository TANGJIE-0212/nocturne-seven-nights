import assert from 'node:assert/strict';

// Synthetic local device records. Only minute-aligned timestamps are used.
const nights = [
  ['watch', '2026-10-31T23:30-04:00', '2026-11-01T01:30-04:00'],
  ['phone', '2026-11-01T01:00-04:00', '2026-11-01T01:15-05:00'],
  ['watch', '2026-11-01T01:45-05:00', '2026-11-01T06:00-05:00'],
];

function summary(rows) {
  const events = new Map();
  for (const [, start, end] of rows) {
    const left = Date.parse(start) / 60000;
    const right = Date.parse(end) / 60000;
    if (!(left < right)) throw new Error('Invalid interval');
    events.set(left, (events.get(left) ?? 0) + 1);
    events.set(right, (events.get(right) ?? 0) - 1);
  }
  let active = 0;
  let covered = 0;
  let overlap = 0;
  let gap = 0;
  let previous;
  for (const minute of [...events.keys()].sort((a, b) => a - b)) {
    const delta = previous === undefined ? 0 : minute - previous;
    if (active > 0) covered += delta;
    else gap += delta;
    if (active > 1) overlap += delta;
    active += events.get(minute);
    previous = minute;
  }
  return {covered, overlap, gap};
}

const union = summary(nights);
assert.deepEqual(union, {covered: 420, overlap: 30, gap: 30});
assert.deepEqual(summary([...nights].reverse()), union);
assert.deepEqual(summary(nights.filter(row => row[0] === 'watch')), {covered: 375, overlap: 0, gap: 75});
assert.equal(summary(nights.slice(1, 2)).covered, 75);
assert.equal(summary([...nights, nights[0]]).covered, 420);
assert.deepEqual(summary([]), {covered: 0, overlap: 0, gap: 0});
assert.throws(() => summary([['bad', nights[0][2], nights[0][1]]]), /Invalid/);
console.log({union, watchOnly: summary(nights.filter(row => row[0] === 'watch'))});

// A second implementation counts occupied minutes without using sorted events.
function countMinutes(rows) {
  const counts = new Map();
  for (const [, start, end] of rows) {
    for (let ms = Date.parse(start); ms < Date.parse(end); ms += 60000) {
      counts.set(ms, (counts.get(ms) ?? 0) + 1);
    }
  }
  const times = [...counts.keys()];
  const span = times.length ? (Math.max(...times) - Math.min(...times)) / 60000 + 1 : 0;
  return {
    covered: counts.size,
    overlap: [...counts.values()].filter(n => n > 1).length,
    gap: span - counts.size,
  };
}

const segments = [...nights, nights[0]];
for (let mask = 0; mask < 16; mask++) {
  const rows = segments.filter((row, index) => mask & (1 << index));
  assert.deepEqual(summary(rows), countMinutes(rows));
}
const flattened = nights.map(([source, start, end]) =>
  [source, start.slice(0, 16) + 'Z', end.slice(0, 16) + 'Z']);
assert.equal(summary(flattened).covered, 375);
console.log('16 subsets agree. Ignoring the offset yields', summary(flattened).covered);
