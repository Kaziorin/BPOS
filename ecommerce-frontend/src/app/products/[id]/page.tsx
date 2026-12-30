"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShoppingBag,
  Check,
  AlertCircle,
  Truck,
  ShieldCheck,
  RotateCcw,
  ChevronRight,
  Plus,
  Minus,
  Zap,
  Tag,
  Star,
  Clock,
  MessageSquarePlus,
  MapPin,
  Banknote,
  CheckCircle2,
  Copy,
  Share2,
  FileText,
} from "lucide-react";
import { StorefrontAPI, ProductItem } from "@/lib/api";
import { storeAssetUrl } from "@/lib/assets";
import { useCart } from "@/context/CartContext";
import DynamicProductCard, { resolveProductImage } from "@/components/products/DynamicProductCard";
import toast from "react-hot-toast";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

const RECENT_STORAGE_KEY = "salepay_recently_viewed_v1";

const DISTRICTS = [
  "Dhaka City",
  "Dhaka Savar",
  "Dhaka Keraniganj",
  "Gazipur",
  "Narayanganj",
  "Chattogram",
  "Sylhet",
  "Rajshahi",
  "Khulna",
  "Barishal",
  "Rangpur",
  "Mymensingh",
  "Cumilla",
  "Bogura",
  "Jashore",
  "Cox's Bazar",
];

interface ProductReview {
  id: string;
  author: string;
  rating: number;
  date: string;
  comment: string;
}

const DEFAULT_REVIEWS: ProductReview[] = [
  {
    id: "rev-1",
    author: "Tanzim Ahmed",
    rating: 5,
    date: "Verified Purchase",
    comment: "Great quality and arrived well-packaged. Matches the store listing accurately.",
  },
  {
    id: "rev-2",
    author: "Sabrina Rahman",
    rating: 5,
    date: "Verified Purchase",
    comment: "Fresh stock and quick delivery within the city. Will definitely reorder.",
  },
];

export default function ProductDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params?.id as string;

  const { addToCart } = useCart();

  const [product, setProduct] = useState<(ProductItem & { relatedProducts?: ProductItem[] }) | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<ProductItem[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [qty, setQty] = useState(1);
  const [district, setDistrict] = useState("Dhaka City");
  const [selectedVariant, setSelectedVariant] = useState<string>("");
  const [activeImage, setActiveImage] = useState<string>("");
  const [imgFailed, setImgFailed] = useState(false);

  const [activeTab, setActiveTab] = useState<"description" | "reviews">("description");
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewAuthor, setReviewAuthor] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    setImgFailed(false);
    setActiveImage("");
    setQty(1);

    StorefrontAPI.getReviews(productId)
      .then((list) => {
        if (!Array.isArray(list)) return;
        setReviews(
          list.map((r: any) => ({
            id: r.id || `rev-${Math.random()}`,
            author: r.name || "Verified Customer",
            rating: Number(r.rating) || 5,
            date: r.createdAt
              ? new Date(r.createdAt).toLocaleDateString(getActiveIntlLocale(), {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "Verified Purchase",
            comment: r.comment || "",
          }))
        );
      })
      .catch(() => setReviews([]));

    StorefrontAPI.getProductById(productId)
      .then(async (data) => {
        setProduct(data);
        if (data.attributes && typeof data.attributes === "object") {
          const firstKey = Object.keys(data.attributes)[0];
          if (firstKey && Array.isArray(data.attributes[firstKey])) {
            setSelectedVariant(data.attributes[firstKey][0]);
          }
        }

        // Load related products (fallback to active store catalog if category has fewer)
        const initialRelated = Array.isArray(data.relatedProducts) ? data.relatedProducts : [];
        if (initialRelated.length > 0) {
          setRelatedProducts(initialRelated.filter((p) => p.id !== data.id).slice(0, 5));
        } else {
          try {
            const fallbackRes = await StorefrontAPI.getProducts({ limit: 6 });
            setRelatedProducts((fallbackRes.items || []).filter((p) => p.id !== data.id).slice(0, 5));
          } catch {
            setRelatedProducts([]);
          }
        }

        // Persist & load Recently Viewed products in localStorage
        try {
          const raw = localStorage.getItem(RECENT_STORAGE_KEY);
          const parsed: ProductItem[] = raw ? JSON.parse(raw) : [];
          const others = parsed.filter((p) => p && p.id && p.id !== data.id);
          setRecentlyViewed(others.slice(0, 5));
          const compactItem: ProductItem = {
            id: data.id,
            name: data.name,
            sku: data.sku,
            sellingPrice: data.sellingPrice,
            imageUrl: data.imageUrl,
            categoryId: data.categoryId,
            categoryName: data.categoryName,
            brandName: data.brandName,
            unitName: data.unitName,
            totalStock: data.totalStock,
            inStock: data.inStock,
          };
          localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([compactItem, ...others].slice(0, 8)));
        } catch {
          setRecentlyViewed([]);
        }
      })
      .catch((e) => {
        console.error(e);
        toast.error("Product not found");
      })
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5]">
        <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 animate-pulse">
            <div className="lg:col-span-5 aspect-square bg-orange-100/50 rounded-2xl" />
            <div className="lg:col-span-4 h-[420px] bg-orange-100/50 rounded-2xl" />
            <div className="lg:col-span-3 h-[420px] bg-orange-100/50 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-[#FAF8F5]">
        <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-20 text-center space-y-4">
          <ShoppingBag className="w-12 h-12 text-orange-300 mx-auto" />
          <h2 className="text-xl font-bold !text-stone-900">Product Not Found</h2>
          <p className="text-sm !text-stone-500 max-w-md mx-auto">
            The product you are looking for might have been sold out or removed from the catalog.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 !text-white rounded-xl text-xs font-semibold transition-colors"
          >
            Browse All Products
          </Link>
        </div>
      </div>
    );
  }

  const inStock = (product.totalStock ?? 0) > 0 || Boolean(product.inStock);
  const stockCount = product.totalStock ?? (inStock ? 20 : 0);
  const maxQty = Math.max(1, Math.min(stockCount || 99, 99));
  const isDhaka = district.startsWith("Dhaka");

  const resolvedPrimaryImage = resolveProductImage(product, imgFailed);
  const extraImages = Array.isArray((product as unknown as { images?: string[] }).images)
    ? ((product as unknown as { images?: string[] }).images ?? []).filter(Boolean).map((u) => storeAssetUrl(u))
    : [];
  const galleryImages = Array.from(new Set([resolvedPrimaryImage, ...extraImages]));
  const displayImage = activeImage || resolvedPrimaryImage;

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;
  const roundedStars = Math.round(avgRating);

  const specRows: Array<[string, string]> = [
    ["Category", product.categoryName || "General"],
    ...(product.brandName ? [["Brand", product.brandName] as [string, string]] : []),
    ["Unit", product.unitName || "Pc"],
    ...(product.sku ? [["SKU", product.sku] as [string, string]] : []),
    ...(product.attributes && typeof product.attributes === "object"
      ? Object.entries(product.attributes).map(([k, v]) => [
          k,
          Array.isArray(v) ? v.join(", ") : String(v),
        ] as [string, string])
      : []),
  ];

  const tags = Array.from(
    new Set([product.categoryName, product.brandName, product.unitName].filter((t): t is string => Boolean(t)))
  );

  const handleAddToCart = () => {
    if (!inStock) return;
    addToCart({
      productId: product.id,
      name: product.name,
      price: product.sellingPrice,
      qty,
      imageUrl: displayImage,
      sku: product.sku,
      variant: selectedVariant || undefined,
      unitName: product.unitName,
      maxStock: product.totalStock,
    });
  };

  const handleBuyNow = () => {
    if (!inStock) return;
    handleAddToCart();
    router.push("/checkout");
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Product link copied");
    } catch {
      toast.error("Unable to copy link");
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewAuthor.trim() || !reviewComment.trim()) {
      toast.error("Please enter your name and review.");
      return;
    }
    try {
      await StorefrontAPI.submitReview({
        name: reviewAuthor.trim(),
        rating: reviewRating,
        comment: reviewComment.trim(),
        productId,
        productName: product?.name,
      });
      setReviewAuthor("");
      setReviewComment("");
      setReviewRating(5);
      toast.success("Thank you! Your review will appear once approved by Admin.");
    } catch {
      toast.error("Failed to submit review");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-14">
      <main className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 pt-5 md:pt-7 space-y-6">
        {/* 3-Column Product Hero Grid (4 + 5 + 3) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
          {/* Left Column (4): Flush Gallery + Variant Pills */}
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
              <div className="relative aspect-square max-h-[400px] w-full bg-[#FAF8F5] overflow-hidden flex items-center justify-center">
                <img
                  src={displayImage}
                  alt={product.name}
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />

                <div className="absolute top-3 left-3">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs ${
                      inStock ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
                    }`}
                  >
                    {inStock ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    {inStock ? "In Stock" : "Out of Stock"}
                  </span>
                </div>
              </div>

              {(galleryImages.length > 1 ||
                (product.attributes &&
                  typeof product.attributes === "object" &&
                  Object.keys(product.attributes).length > 0)) && (
                <div className="p-3.5 sm:p-4 space-y-3 border-t border-orange-100">
                  {galleryImages.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {galleryImages.map((imgUrl, idx) => (
                        <button
                          key={`${imgUrl}-${idx}`}
                          type="button"
                          onClick={() => setActiveImage(imgUrl)}
                          className={`w-14 h-14 rounded-xl border bg-[#FAF8F5] shrink-0 overflow-hidden transition-all cursor-pointer ${
                            displayImage === imgUrl
                              ? "border-orange-600 ring-2 ring-orange-200"
                              : "border-orange-200/70 hover:border-orange-400"
                          }`}
                        >
                          <img src={imgUrl} alt="" className="w-full h-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Variant Selector inside Gallery Card */}
                  {product.attributes &&
                    typeof product.attributes === "object" &&
                    Object.keys(product.attributes).length > 0 && (
                      <div className="space-y-2.5">
                        {Object.entries(product.attributes).map(([attrKey, attrVal]) =>
                          Array.isArray(attrVal) ? (
                            <div key={attrKey} className="space-y-1.5">
                              <span className="text-xs font-bold !text-stone-800 uppercase tracking-wider block">
                                {attrKey}
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {attrVal.map((opt: string) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => setSelectedVariant(opt)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                      selectedVariant === opt
                                        ? "bg-orange-600 border-orange-600 !text-white"
                                        : "bg-[#FAF5EE] border-orange-200/80 !text-stone-700 hover:border-orange-400"
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : null
                        )}
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>

          {/* Middle Column (5): Unified Product Info Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs divide-y divide-orange-100 overflow-hidden">
              {/* Title, SKU & Rating */}
              <div className="p-4 md:p-5">
                <h1 className="text-xl md:text-2xl font-bold !text-orange-600 leading-snug tracking-tight">
                  {product.name}
                </h1>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {product.sku ? (
                    <span className="inline-flex items-center gap-1.5 !text-stone-500">
                      <span>SKU:</span>
                      <span className="font-mono !text-stone-900 font-semibold bg-[#FAF5EE] border border-orange-200/70 rounded-md px-2 py-0.5">
                        {product.sku}
                      </span>
                    </span>
                  ) : (
                    <span className="!text-stone-500 font-medium">{product.categoryName || "Catalog Item"}</span>
                  )}

                  <a
                    href="#reviews"
                    onClick={() => setActiveTab("reviews")}
                    className="inline-flex items-center gap-1.5 font-semibold hover:text-orange-600 transition-colors"
                  >
                    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < roundedStars ? "text-orange-500 fill-orange-500" : "text-orange-200 fill-orange-100"
                          }`}
                        />
                      ))}
                    </span>
                    <span className="tabular-nums !text-stone-900">
                      {reviews.length ? avgRating.toFixed(1) : "0.0"}
                    </span>
                    <span className="!text-stone-500 font-normal">({reviews.length} reviews)</span>
                  </a>
                </div>
              </div>

              {/* Price */}
              <div className="p-4 md:p-5">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <strong className="text-2xl md:text-3xl font-extrabold text-orange-600 tracking-tight tabular-nums">
                    {getCurrencySymbol()}{product.sellingPrice?.toLocaleString()}
                    <span className="text-sm font-bold !text-stone-500 ml-1">
                      / {product.unitName || "Pc"}
                    </span>
                  </strong>
                  <span className="ml-auto inline-flex items-center text-[11px] font-semibold !text-orange-700 bg-[#FFF1E0] border border-orange-200 rounded-full px-2.5 py-0.5">
                    VAT Included
                  </span>
                </div>
              </div>

              {/* Key Specifications */}
              <div className="p-4 md:p-5">
                <h2 className="text-sm font-bold !text-orange-700 mb-2.5">Product Specifications</h2>
                <ul className="space-y-2 text-xs sm:text-sm">
                  {specRows.map(([label, detail]) => (
                    <li key={label} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-600 shrink-0 mt-2" aria-hidden="true" />
                      <span className="!text-stone-600">
                        <strong className="font-semibold !text-stone-700">{label}:</strong> {detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Tags */}
              {tags.length > 0 && (
                <div className="p-4 md:p-5 flex flex-wrap items-center gap-1.5" aria-label="Product tags">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold !text-stone-800 mr-1">
                    <Tag className="w-3 h-3 text-orange-600" /> Tags:
                  </span>
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-full bg-[#FAF5EE] border border-orange-200/70 text-[11px] font-medium !text-stone-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Share Row */}
              <div className="p-4 md:p-5 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold !text-stone-800">
                  <Share2 className="w-3.5 h-3.5 text-orange-600" /> Share Product
                </span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF5EE] hover:bg-[#FFF1E0] border border-orange-200/80 text-xs font-semibold !text-stone-700 hover:!text-orange-700 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column (3): Sticky Buy Box */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs divide-y divide-orange-100 overflow-hidden lg:sticky lg:top-24">
              {/* Section 1: Delivery Estimator & Guarantees */}
              <div className="p-4 md:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold !text-stone-900">
                    <span className="w-6 h-6 rounded-lg bg-[#FFF1E0] text-orange-600 inline-flex items-center justify-center shrink-0">
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                    Deliver to
                  </span>
                  <select
                    aria-label="Select delivery district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="text-xs font-semibold !text-stone-900 bg-[#FAF5EE] border border-orange-200/80 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-orange-500 cursor-pointer"
                  >
                    {DISTRICTS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200/70 px-2.5 py-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{isDhaka ? "1-2 days Dhaka" : "2-4 days BD"}</span>
                  </div>
                  <div className="rounded-xl bg-[#FFF1E0] border border-orange-200 px-2.5 py-2 flex items-center gap-1.5 text-[11px] font-semibold text-orange-700">
                    <Banknote className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Cash on Delivery</span>
                  </div>
                </div>

                <ul className="rounded-xl bg-[#FAF8F5] border border-orange-100 p-3 space-y-2 text-xs !text-stone-600">
                  <li className="flex items-center gap-2">
                    <RotateCcw className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span>3-day easy return policy</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span>100% Authentic Store Quality</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span>Inspect before paying on delivery</span>
                  </li>
                </ul>
              </div>

              {/* Section 2: Quantity, Add to Cart & Buy Now */}
              <div className="p-4 md:p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold !text-stone-900">
                    Quantity ({product.unitName || "Pc"})
                  </span>
                  {inStock ? (
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                      In Stock · {stockCount}
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-full px-2.5 py-0.5">
                      Out of Stock
                    </span>
                  )}
                </div>

                <div className="flex items-stretch h-11 border border-orange-200/80 rounded-xl overflow-hidden bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={!inStock || qty <= 1}
                    aria-label="Decrease quantity"
                    className="w-12 flex items-center justify-center bg-orange-600 hover:bg-orange-700 !text-white transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="flex-1 flex items-center justify-center text-sm font-bold !text-stone-900 tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    disabled={!inStock || qty >= maxQty}
                    aria-label="Increase quantity"
                    className="w-12 flex items-center justify-center bg-orange-600 hover:bg-orange-700 !text-white transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!inStock}
                  onClick={handleAddToCart}
                  className="w-full h-11 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm shadow-orange-600/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Cart</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Below the Fold Sections */}
        <div className="space-y-6">
          {/* Description & Reviews Tabs */}
          <section
            id="reviews"
            className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 border-b border-orange-100 px-4 sm:px-6 pt-3 bg-[#FAF5EE]/60">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("description")}
                  className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
                    activeTab === "description"
                      ? "border-orange-600 !text-orange-700"
                      : "border-transparent !text-stone-500 hover:!text-stone-800"
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>Description</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("reviews")}
                  className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
                    activeTab === "reviews"
                      ? "border-orange-600 !text-orange-700"
                      : "border-transparent !text-stone-500 hover:!text-stone-800"
                  }`}
                >
                  <Star className="w-4 h-4" />
                  <span>Reviews</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FFF1E0] text-orange-700 text-[11px] font-bold">
                    {reviews.length}
                  </span>
                </button>
              </div>
              {activeTab === "reviews" && (
                <span className="text-xs font-bold !text-stone-900 tabular-nums pb-2 hidden sm:inline">
                  {avgRating.toFixed(1)} / 5.0
                </span>
              )}
            </div>

            {activeTab === "description" ? (
              <div className="p-5 sm:p-7 space-y-5 text-xs sm:text-sm !text-stone-600 leading-relaxed">
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold !text-orange-700">
                    About {product.name}
                  </h2>
                  <p>
                    {product.description ||
                      `${product.name} is carefully sourced from trusted suppliers and maintained under strict quality and hygiene standards so you receive fresh, authentic products with every order.`}
                  </p>
                  <p>
                    Packed cleanly for safe transit and ready for immediate dispatch from our store inventory. Suitable for everyday household use as well as bulk pantry restocking.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-orange-100">
                  <div className="rounded-xl bg-[#FAF8F5] border border-orange-100 p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider !text-stone-900">
                      Key Highlights
                    </h3>
                    <ul className="space-y-1.5 text-xs !text-stone-600">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span>100% authentic stock with verified batch quality</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span>Hygienic sealed packaging to preserve freshness</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span>Real-time store inventory sync before dispatch</span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl bg-[#FAF8F5] border border-orange-100 p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider !text-stone-900">
                      Delivery &amp; Returns
                    </h3>
                    <ul className="space-y-1.5 text-xs !text-stone-600">
                      <li className="flex items-center gap-2">
                        <Truck className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span>1–2 days inside Dhaka, 2–4 days nationwide</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Banknote className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span>Cash on Delivery &amp; digital payment supported</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <RotateCcw className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                        <span>3-day easy return &amp; inspect before paying</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-5 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-[#FAF8F5] border border-orange-100 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold !text-stone-900">{rev.author}</span>
                        <span className="text-[11px] !text-stone-400">{rev.date}</span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }, (_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < rev.rating ? "text-orange-500 fill-orange-500" : "text-stone-300"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs !text-stone-600 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleSubmitReview}
                  className="lg:col-span-5 bg-[#FAF5EE] rounded-xl border border-orange-200/70 p-4 sm:p-5 space-y-3.5 self-start"
                >
                  <h3 className="text-sm font-bold !text-stone-900 flex items-center gap-2">
                    <MessageSquarePlus className="w-4 h-4 text-orange-600" />
                    <span>Write a Review</span>
                  </h3>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-0.5 cursor-pointer"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= reviewRating ? "text-orange-500 fill-orange-500" : "text-stone-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Your name"
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-orange-200/80 text-xs !text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:border-orange-500"
                  />
                  <textarea
                    rows={3}
                    placeholder="Share your experience with this product..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    className="w-full p-3 rounded-lg bg-white border border-orange-200/80 text-xs !text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:border-orange-500 resize-none"
                  />
                  <button
                    type="submit"
                    className="w-full h-10 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Submit Review
                  </button>
                </form>
              </div>
            )}
          </section>

          {/* Related Products */}
          {relatedProducts.length > 0 && (
            <section className="pt-2 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight !text-stone-800">
                  Related <span className="text-orange-600">Products</span>
                </h2>
                <Link
                  href={product.categoryId ? `/products?categoryId=${product.categoryId}` : "/products"}
                  className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1"
                >
                  <span>View all</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                {relatedProducts.map((rp) => (
                  <DynamicProductCard key={rp.id} product={rp} />
                ))}
              </div>
            </section>
          )}

          {/* Recently Viewed Products */}
          {recentlyViewed.length > 0 && (
            <section className="pt-4 border-t border-orange-200/70 space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-orange-600" />
                <h2 className="text-lg sm:text-xl font-bold tracking-tight !text-stone-800">
                  Recently <span className="text-orange-600">Viewed</span>
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                {recentlyViewed.map((rv) => (
                  <DynamicProductCard key={rv.id} product={rv} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
