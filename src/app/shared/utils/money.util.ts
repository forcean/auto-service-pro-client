const MINOR_UNITS_PER_MAJOR_UNIT = 100;

export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount)) throw new RangeError('Money amount must be finite');
  const minorUnits = Math.round(
    (amount + Math.sign(amount) * Number.EPSILON) * MINOR_UNITS_PER_MAJOR_UNIT,
  );
  if (!Number.isSafeInteger(minorUnits)) {
    throw new RangeError('Money amount exceeds the supported precision');
  }
  return minorUnits;
}

export function fromMinorUnits(amount: number): number {
  if (!Number.isSafeInteger(amount)) throw new RangeError('Minor-unit amount must be a safe integer');
  return amount / MINOR_UNITS_PER_MAJOR_UNIT;
}

export function roundMoney(amount: number): number {
  return fromMinorUnits(toMinorUnits(amount));
}

export function sumMoney(amounts: readonly number[]): number {
  return fromMinorUnits(amounts.reduce((sum, amount) => sum + toMinorUnits(amount), 0));
}

export function multiplyMoney(unitAmount: number, quantity: number): number {
  if (!Number.isFinite(quantity)) throw new RangeError('Money quantity must be finite');
  return roundMoney(unitAmount * quantity);
}
