// Total yang ditampilkan di kartu pesanan: pakai total server bila ada isinya,
// kalau tidak hitung dari rincian (pesanan lama bisa punya total 0).
export const displayOrderTotal = (order, lines = []) => {
  const stored = Number(order?.total);
  if (Number.isFinite(stored) && stored > 0) return stored;
  const fromLines = lines.reduce((sum, line) => sum + Number(line?.price || 0) * Number(line?.qty || 0), 0);
  return Number.isFinite(fromLines) ? fromLines : 0;
};
