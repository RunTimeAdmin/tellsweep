// Constants
const TAX_RATE = 0.0825;

// Helper functions
function round(n) {
  return Math.round(n * 100) / 100;
}

export function total(lines) {
  const sub = lines.reduce((s, l) => s + l.qty * l.price, 0);
  return round(sub * (1 + TAX_RATE));
}
