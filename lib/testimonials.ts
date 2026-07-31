/*
 * Customer testimonials.
 *
 * Empty on purpose. ListJet has not shipped to paying customers yet, and
 * a landing page carrying invented quotes from invented people is fraud
 * — the kind that is trivially caught and permanently expensive to a
 * one-person brand.
 *
 * The rendering component (components/Testimonials.tsx) returns null
 * while this array is empty, so the section simply doesn't exist until
 * there's something real to put in it. Add entries as customers actually
 * say these things, with their permission, and the section appears.
 *
 * Guidance for what's worth adding: a specific number ("1,400 listings
 * in a weekend") beats an adjective ("amazing tool"). Role and store
 * type matter more than a full name — a prospect wants to recognise
 * themselves in the quote.
 */

export type Testimonial = {
  /** The quote, in the customer's own words. Don't polish it. */
  quote: string;
  /** Name or handle, as they agreed to be credited. */
  name: string;
  /** e.g. "Auto parts, eBay Motors" — helps a prospect self-identify. */
  context: string;
};

export const TESTIMONIALS: Testimonial[] = [];
