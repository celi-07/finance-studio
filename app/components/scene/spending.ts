/** Each coin in the landing scene stands for Rp 50.000 of the demo month's spending. */
export const COIN_MINOR = 5_000_000;

const rows = [
  { name: "Health", minor: 28_500_000, color: "#d98493" },
  { name: "Food & drink", minor: 50_450_000, color: "#4b9970" },
  { name: "Home & bills", minor: 215_000_000, color: "#c99a57" },
  { name: "Transport", minor: 21_000_000, color: "#6e9dcc" },
  { name: "Shopping", minor: 18_900_000, color: "#9883c2" },
];

export const spending = rows.map(row => ({ ...row, coins: Math.round(row.minor / COIN_MINOR) }));
