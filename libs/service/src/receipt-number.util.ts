export function generateReceiptNumber(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0');
  return `${y}${m}${day}-${rand}`;
}

// Generates a short store public ID in the format SQAA-XXXX (e.g. SQAA-0123)
export function generateStorePublicId(): string {
  const digits = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');
  return `SQAA-${digits}`;
}
