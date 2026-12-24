// Server ka time India (IST, UTC+5:30) mein. Server kahin bhi ho, attendance ki date sahi rahegi.
export function istNow() {
  const stamp = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString();
  // stamp example: "2026-12-23T12:11:00.000Z" -> ye IST ka wall clock time hai
  return {
    date: stamp.slice(0, 10),
    stamp: stamp.slice(0, 19).replace('T', ' '),
    minutes: Number(stamp.slice(11, 13)) * 60 + Number(stamp.slice(14, 16)),
  };
}

// "09:30" -> 570
export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}