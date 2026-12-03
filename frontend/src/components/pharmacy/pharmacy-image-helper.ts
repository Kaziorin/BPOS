const PHARMA_HIGH_RES_IMAGES: [string[], string][] = [
  [["syrup", "suspension", "liquid", "tonic", "cough"], "https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&h=400&fit=crop&auto=format&q=80"],
  [["capsule", "amox", "omeprazole", "esomeprazole", "azithro", "antibiotic"], "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&h=400&fit=crop&auto=format&q=80"],
  [["tablet", "paracetamol", "napa", "ace", "aspirin", "pain", "fever", "metformin", "losartan"], "https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600&h=400&fit=crop&auto=format&q=80"],
  [["injection", "syringe", "vaccine", "insulin", "iv", "saline"], "https://images.unsplash.com/photo-1579154204601-01588f351e67?w=600&h=400&fit=crop&auto=format&q=80"],
  [["bandage", "gauze", "first aid", "antiseptic", "dettol", "savlon", "cotton", "mask", "glove"], "https://images.unsplash.com/photo-1603398938378-e54eab446dde?w=600&h=400&fit=crop&auto=format&q=80"],
  [["ointment", "cream", "gel", "lotion", "derma"], "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&h=400&fit=crop&auto=format&q=80"],
  [["vitamin", "calcium", "zinc", "supplement", "omega", "multivitamin"], "https://images.unsplash.com/photo-1550572017-edd951b55104?w=600&h=400&fit=crop&auto=format&q=80"],
  [["drop", "eye", "ear", "nasal", "spray", "inhaler"], "https://images.unsplash.com/photo-1585435557343-3b092031a831?w=600&h=400&fit=crop&auto=format&q=80"],
];

const PHARMA_FALLBACK_GALLERY = [
  "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&h=400&fit=crop&auto=format&q=80",
  "https://images.unsplash.com/photo-1550572017-edd951b55104?w=600&h=400&fit=crop&auto=format&q=80",
];

export function resolvePharmacyProductImage(name: string, rawUrl?: string | null): string {
  const raw = (rawUrl || "").trim();
  const isLowQualityLocal = !raw || raw.startsWith("/pos-items/");
  if (!isLowQualityLocal) {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/api\/?$/, "");
    return raw.startsWith("/image_storage/") || raw.startsWith("/uploads/") ? `${apiBase}${raw}` : raw;
  }

  const lower = (name || "").toLowerCase();
  for (const [keywords, url] of PHARMA_HIGH_RES_IMAGES) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return url;
    }
  }
  const hash = lower.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return PHARMA_FALLBACK_GALLERY[hash % PHARMA_FALLBACK_GALLERY.length];
}
