export interface LicensePlateParts {
  front: string;
  back: string;
}

export function splitLicensePlate(value: unknown): LicensePlateParts {
  const plate = String(value ?? '').trim().replace(/\s+/g, '');
  const separatorIndex = plate.indexOf('-');

  if (separatorIndex >= 0) {
    return {
      front: plate.slice(0, separatorIndex).replace(/-/g, ''),
      back: plate.slice(separatorIndex + 1).replace(/-/g, ''),
    };
  }

  const match = plate.match(/^(.+?)(\d+)$/u);
  if (match) {
    return { front: match[1], back: match[2] };
  }

  return { front: plate, back: '' };
}

export function joinLicensePlateParts(front: unknown, back: unknown): string {
  const frontPart = String(front ?? '').trim().replace(/[\s-]+/g, '');
  const backPart = String(back ?? '').trim().replace(/[\s-]+/g, '');

  if (frontPart && backPart) return `${frontPart}-${backPart}`;
  if (frontPart) return `${frontPart}-`;
  if (backPart) return `-${backPart}`;
  return '';
}

export function normalizeLicensePlate(value: unknown): string {
  const parts = splitLicensePlate(value);
  if (parts.front && parts.back) return `${parts.front}-${parts.back}`;
  return parts.front || parts.back;
}

export function normalizeLicensePlatePayload<T>(payload: T): T {
  if (
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    !('licensePlate' in payload)
  ) {
    return payload;
  }

  const licensePlate = (payload as { licensePlate?: unknown }).licensePlate;
  if (typeof licensePlate !== 'string') return payload;

  return { ...payload, licensePlate: normalizeLicensePlate(licensePlate) } as T;
}
