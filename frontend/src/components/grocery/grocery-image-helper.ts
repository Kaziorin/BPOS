const GROCERY_HIGH_RES_IMAGES: [string[], string][] = [
  [["banana"], "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=600&h=400&fit=crop&auto=format&q=80"],
  [["apple"], "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=600&h=400&fit=crop&auto=format&q=80"],
  [["mango", "orange", "lemon", "fruit"], "https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=600&h=400&fit=crop&auto=format&q=80"],
  [["potato", "onion", "tomato", "carrot", "cucumber", "veg"], "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&h=400&fit=crop&auto=format&q=80"],
  [["rice", "atta", "flour", "grain", "dal", "lentil"], "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&h=400&fit=crop&auto=format&q=80"],
  [["oil", "ghee", "mustard", "soybean"], "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=600&h=400&fit=crop&auto=format&q=80"],
  [["milk", "yogurt", "dairy", "butter", "cheese"], "https://images.unsplash.com/photo-1550583724-b2692b85b150?w=600&h=400&fit=crop&auto=format&q=80"],
  [["egg"], "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=600&h=400&fit=crop&auto=format&q=80"],
  [["bread", "croissant", "cake", "bun", "bakery"], "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&h=400&fit=crop&auto=format&q=80"],
  [["coffee", "nescafe", "tea"], "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&h=400&fit=crop&auto=format&q=80"],
  [["cola", "coca", "pepsi", "juice", "drink", "water", "soda"], "https://images.unsplash.com/photo-1581006852262-e4307cf6283a?w=600&h=400&fit=crop&auto=format&q=80"],
  [["chips", "lays", "snack", "biscuit", "cookie", "chocolate"], "https://images.unsplash.com/photo-1599490659213-e2b9527bd087?w=600&h=400&fit=crop&auto=format&q=80"],
  [["chicken", "meat", "steak", "beef", "nugget"], "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=600&h=400&fit=crop&auto=format&q=80"],
  [["fish", "salmon", "shrimp"], "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=600&h=400&fit=crop&auto=format&q=80"],
  [["soap", "detergent", "wash", "shampoo", "tissue", "cleaner", "sanitizer"], "https://images.unsplash.com/photo-1585421514738-01798e348b17?w=600&h=400&fit=crop&auto=format&q=80"],
  [["sugar", "salt", "spice", "pepper", "masala"], "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&h=400&fit=crop&auto=format&q=80"],
  [["tablet", "capsule", "medicine", "syrup", "pharma", "paracetamol"], "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&h=400&fit=crop&auto=format&q=80"],
  [["mouse", "keyboard", "usb", "cable", "charger", "headphone", "watch"], "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=400&fit=crop&auto=format&q=80"],
];

const GROCERY_FALLBACK_GALLERY = [
  "https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1550583724-b2692b85b150?w=600&h=400&fit=crop&auto=format&q=80",
];

export function resolveGroceryProductImage(name: string, rawUrl?: string | null): string {
  const raw = (rawUrl || "").trim();
  const isLowQualityLocal = !raw || raw.startsWith("/pos-items/");
  if (!isLowQualityLocal) {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/api\/?$/, "");
    return raw.startsWith("/image_storage/") || raw.startsWith("/uploads/") ? `${apiBase}${raw}` : raw;
  }

  const lower = (name || "").toLowerCase();
  for (const [keywords, url] of GROCERY_HIGH_RES_IMAGES) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return url;
    }
  }
  const hash = lower.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return GROCERY_FALLBACK_GALLERY[hash % GROCERY_FALLBACK_GALLERY.length];
}
