// 'YYYY-MM-DD' se weekday nikalta hai (0 = Sunday). UTC use karte hain, taaki server ke timezone ka asar na pade.
export function weekdayOf(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}