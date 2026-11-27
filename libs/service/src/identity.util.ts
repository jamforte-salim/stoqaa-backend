/** Letters only, uppercased, padded/truncated to `len`. */
export function letterPrefix(input: string, len: number): string {
  const letters = (input ?? '').replace(/[^a-zA-Z]/g, '').toUpperCase();
  if (!letters) return 'X'.repeat(len);
  return letters.slice(0, len).padEnd(len, 'X');
}

/**
<<<<<<< HEAD
 * Store organization id: first 3 letters of business name + first 3 of location + 4 random digits.
 * Example: `BLELAG4821`
 */
export function generateOrganizationId(
  businessName: string,
  location: string,
): string {
  const prefix = letterPrefix(businessName, 3) + letterPrefix(location, 3);
=======
 * Store organization id: first 3 letters of business name + (optional) first 3
 * of location + 4 random digits. Example: `BLELAG4821` / `BLE4821`.
 */
export function generateOrganizationId(
  businessName: string,
  location?: string,
): string {
  const prefix =
    letterPrefix(businessName, 3) +
    (location ? letterPrefix(location, 3) : '');
>>>>>>> feature-x
  const digits = Math.floor(1000 + Math.random() * 9000).toString();
  return `${prefix}${digits}`;
}

/**
 * Staff username: first 3 letters of full name + first 3 of location + 4 random digits (lowercase).
 * Example: `johvi4821`
 */
export function generateStaffUsername(
  fullName: string,
  location: string,
): string {
  const prefix = letterPrefix(fullName, 3) + letterPrefix(location, 3);
  const digits = Math.floor(1000 + Math.random() * 9000).toString();
  return `${prefix}${digits}`.toLowerCase();
}

/** Six digits, all unique (e.g. 482917). */
export function generateUniqueSixDigitPin(): string {
  const digits: number[] = [];
  while (digits.length < 6) {
    const d = Math.floor(Math.random() * 10);
    if (!digits.includes(d)) digits.push(d);
  }
  return digits.join('');
}

export function isValidUniqueSixDigitPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return false;
  return new Set(pin).size === 6;
}
