// Antrean async per kunci untuk operasi baca-lalu-tulis yang tidak atomik
// (mis. cek kantin kosong lalu hubungkan penjual). Satu proses Express cukup.
const chains = new Map();

export const withLock = async (key, task) => {
  const previous = chains.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  const next = previous.then(() => current);
  chains.set(key, next);
  await previous;
  try {
    return await task();
  } finally {
    release();
    if (chains.get(key) === next) chains.delete(key);
  }
};
