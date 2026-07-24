import type { FaqEntry } from "@/components/Faq";

// Ordered by how a worried seller actually evaluates the product:
// account safety first, control second, setup third, then the plan mechanics.
export const faqs: FaqEntry[] = [
  {
    q: "Is this safe for my eBay account?",
    a: "Yes. ListJet only reads public listings through eBay's official Browse API — it never lists, edits, or accesses your eBay account. You download a CSV and choose whether and when to upload it yourself.",
  },
  {
    q: "Does it list items automatically on my account?",
    a: "No — it generates a bulk-upload CSV that you review and upload through eBay Seller Hub yourself. You stay in full control of what goes live.",
  },
  {
    q: "Do I need my own eBay API keys?",
    a: "No — ListJet uses its own eBay API connection. Nothing to configure on your end.",
  },
  {
    q: "Which suppliers does it work with?",
    a: "Any seller on eBay. ListJet searches their public listings via eBay's official Browse API — no scraping, no gray areas.",
  },
  {
    q: "Is there a free plan?",
    a: "Yes — every account starts on the Free plan with 25 listings a month (your daily cap matches your full monthly allowance), no card required. Upgrade whenever you need more volume.",
  },
  {
    q: "How is a plan measured?",
    a: "By listings generated — every row in a CSV you export counts once. Each plan has a monthly allowance and a daily cap.",
  },
  {
    q: "What happens if I hit my limit?",
    a: "Generation pauses at your daily cap and resumes the next day (midnight UTC), and stops for the month once you use your monthly allowance. Upgrade any time and the new limits apply immediately.",
  },
  {
    q: "Can I change plans later?",
    a: "Yes, upgrade or downgrade any time from your dashboard. Changes take effect on your next billing cycle.",
  },
  {
    q: "Can I run more than one eBay store?",
    a: "Yes — add as many stores as you need from your dashboard. Each store is fully isolated (its own supplier, pricing, and dedupe history), and each additional store costs the same as your plan's base price, multiplied by how many you add.",
  },
  {
    q: "Does ListJet support eBay UK?",
    a: "Yes — choose UK when you create a store and ListJet generates listings with UK categories, GBP pricing, and postcode validation, alongside any US stores on the same account.",
  },
];
