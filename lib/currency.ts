export function formatStoreCurrency(amount: number, currency = "USD", options: Intl.NumberFormatOptions = {}): string {
  const code = currency === "UK" ? "GBP" : currency === "US" ? "USD" : currency;
  try {
    return new Intl.NumberFormat(code === "GBP" ? "en-GB" : "en-US", { style: "currency", currency: code, ...options }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}

export function getStoreCurrencySymbol(currency = "USD"): string {
  const code = currency === "UK" ? "GBP" : currency === "US" ? "USD" : currency;
  try {
    return new Intl.NumberFormat(code === "GBP" ? "en-GB" : "en-US", { style: "currency", currency: code }).formatToParts(0).find((part) => part.type === "currency")?.value ?? code;
  } catch {
    return code;
  }
}
