/** Validate only fields a seller changed; unchanged legacy rows remain editable. */
export function validateEditedRow(edits: Record<string, string>): Record<string, string> {
  const errors: Record<string, string> = {};
  if (edits.Title !== undefined && (!edits.Title.trim() || edits.Title.length > 80)) errors.Title = "Title is required and must be at most 80 characters.";
  if (edits.StartPrice !== undefined && (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(edits.StartPrice.trim()) || !Number.isFinite(Number(edits.StartPrice)) || Number(edits.StartPrice) <= 0)) errors.StartPrice = "Enter a price greater than zero.";
  if (edits.Quantity !== undefined && (!/^\d+$/.test(edits.Quantity.trim()) || Number(edits.Quantity) < 1 || !Number.isSafeInteger(Number(edits.Quantity)))) errors.Quantity = "Enter a whole quantity of at least 1.";
  return errors;
}
