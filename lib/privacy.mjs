export function formatPrivateValue(value, hidden = true) {
  if (hidden) return "••••••";
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}
