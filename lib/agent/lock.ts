/** Per-phone async mutex so concurrent webhooks don't race cart/orders */
const chains = new Map<string, Promise<void>>();

export async function withPhoneLock<T>(phone: string, fn: () => Promise<T>): Promise<T> {
  const prev = chains.get(phone) ?? Promise.resolve();

  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });

  chains.set(
    phone,
    prev.then(
      () => next,
      () => next
    )
  );

  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}
