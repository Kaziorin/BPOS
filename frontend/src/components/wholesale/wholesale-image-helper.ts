const HIGH_RES_PRODUCT_IMAGES: [string[], string][] = [
  [["mouse", "mousepad"], "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&h=400&fit=crop&auto=format&q=80"],
  [["keyboard"], "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&h=400&fit=crop&auto=format&q=80"],
  [["usb", "hub", "stand", "label", "printer", "scanner"], "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=600&h=400&fit=crop&auto=format&q=80"],
  [["speaker", "audio"], "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=400&fit=crop&auto=format&q=80"],
  [["power bank", "charger", "charging", "battery"], "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=600&h=400&fit=crop&auto=format&q=80"],
  [["headphone", "headset"], "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=400&fit=crop&auto=format&q=80"],
  [["earbud", "airpod"], "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&h=400&fit=crop&auto=format&q=80"],
  [["smartwatch", "watch"], "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=400&fit=crop&auto=format&q=80"],
  [["cable", "wire", "adapter"], "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=600&h=400&fit=crop&auto=format&q=80"],
  [["t-shirt", "shirt", "socks", "apron", "uniform", "cap"], "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&h=400&fit=crop&auto=format&q=80"],
  [["jeans", "denim", "pant"], "https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&h=400&fit=crop&auto=format&q=80"],
  [["sneaker", "shoe"], "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=400&fit=crop&auto=format&q=80"],
  [["wallet", "passport", "card", "loyalty"], "https://images.unsplash.com/photo-1627123424574-724758594e93?w=600&h=400&fit=crop&auto=format&q=80"],
  [["sunglass"], "https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=600&h=400&fit=crop&auto=format&q=80"],
  [["backpack", "tote", "bag", "carry-on"], "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&h=400&fit=crop&auto=format&q=80"],
  [["bottle", "flask", "mug", "water", "syrup", "oil", "sanitizer"], "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&h=400&fit=crop&auto=format&q=80"],
  [["monitor", "macbook", "laptop", "screen", "display"], "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&h=400&fit=crop&auto=format&q=80"],
  [["lamp", "diffuser", "scale"], "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&h=400&fit=crop&auto=format&q=80"],
  [["camera", "tripod", "lens"], "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&h=400&fit=crop&auto=format&q=80"],
  [["coffee", "espresso", "bean"], "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&h=400&fit=crop&auto=format&q=80"],
  [["fries", "chicken", "meat", "burger", "spice", "sauce", "cheese", "cheddar"], "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&h=400&fit=crop&auto=format&q=80"],
  [["cake", "bread", "croissant", "biscuit", "bun", "bakery"], "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&h=400&fit=crop&auto=format&q=80"],
  [["hair", "salon", "parfum", "lipstick", "mascara", "serum", "foundation", "eyeshadow", "polish"], "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&h=400&fit=crop&auto=format&q=80"],
  [["tablet", "capsule", "medicine", "pharma", "dettol", "paracetamol"], "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&h=400&fit=crop&auto=format&q=80"],
  [["carton", "box", "pallet", "bulk", "wholesale", "sack", "pack"], "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&h=400&fit=crop&auto=format&q=80"],
];

const FALLBACK_GALLERY = [
  "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=400&fit=crop&auto=format&q=80",
];

export function resolveWholesaleProductImage(name: string, rawUrl?: string | null): string {
  const raw = (rawUrl || "").trim();
  const isLowQualityLocal = !raw || raw.startsWith("/pos-items/");
  if (!isLowQualityLocal) {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/api\/?$/, "");
    return raw.startsWith("/image_storage/") || raw.startsWith("/uploads/") ? `${apiBase}${raw}` : raw;
  }

  const lower = (name || "").toLowerCase();
  for (const [keywords, url] of HIGH_RES_PRODUCT_IMAGES) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return url;
    }
  }
  const hash = lower.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return FALLBACK_GALLERY[hash % FALLBACK_GALLERY.length];
}
