import { AppError } from '../../lib/errors.js';

/** Computed valuations may exceed the input limit. Reject values JSON cannot represent exactly. */
export function valuationNumber(value: bigint): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result)) {
    throw new AppError('VALIDATION_FAILED', 'Calculated value exceeds the supported output range', {
      reason: 'VALUE_OUT_OF_RANGE',
    });
  }
  return result;
}

export function addValuations(left: number, right: number): number {
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right)) {
    throw new AppError('VALIDATION_FAILED', 'Calculated value exceeds the supported output range', {
      reason: 'VALUE_OUT_OF_RANGE',
    });
  }
  return valuationNumber(BigInt(left) + BigInt(right));
}
