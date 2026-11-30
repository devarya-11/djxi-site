const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** Read live, so a change in system settings applies without a reload. */
export const reduceMotion = () => query?.matches ?? false;

export const saveData = () =>
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
