"use client";

import React, { useEffect, useState } from "react";
import { Star, Quote, CheckCircle, MessageSquarePlus, X } from "lucide-react";
import { SectionItem } from "@/lib/builderTypes";
import { useI18n } from "@/context/I18nContext";
import { StorefrontAPI } from "@/lib/api";
import { storeAssetUrl } from "@/lib/assets";
import toast from "react-hot-toast";

interface TestimonialsSectionProps {
  section: SectionItem;
  isDarkMode?: boolean;
}

interface ReviewItem {
  id?: string;
  name: string;
  role?: string;
  comment: string;
  rating?: number;
  avatar?: string;
}

export default function TestimonialsSection({ section, isDarkMode = false }: TestimonialsSectionProps) {
  const {
    title = "What Our Happy Customers Say",
    subtitle = "Trusted by satisfied customers across the country",
    badge = "VERIFIED REVIEWS",
    settings = {},
  } = section;

  const [avatarErrors, setAvatarErrors] = useState<Record<number, boolean>>({});
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [showWriteModal, setShowWriteModal] = useState(false);
  const [formName, setFormName] = useState("");
  const [formRole, setFormRole] = useState("Verified Customer");
  const [formRating, setFormRating] = useState(5);
  const [formComment, setFormComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    StorefrontAPI.getReviews()
      .then((data) => {
        if (!active) return;
        setReviews(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setReviews([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formComment.trim()) {
      toast.error("Please enter your name and review.");
      return;
    }
    setSubmitting(true);
    try {
      await StorefrontAPI.submitReview({
        name: formName.trim(),
        role: formRole.trim() || "Verified Customer",
        rating: formRating,
        comment: formComment.trim(),
      });
      toast.success("Thank you! Your review will appear once approved by Admin.");
      setShowWriteModal(false);
      setFormName("");
      setFormComment("");
      setFormRating(5);
    } catch {
      toast.error("Failed to submit review");
    } finally {
      setSubmitting(false);
    }
  };

  const limit = Number(settings?.limit) || 6;
  const columns = Number(settings?.columns) || 3;
  const visibleReviews = reviews.slice(0, limit);
  const gridClass =
    columns === 2
      ? "grid-cols-1 md:grid-cols-2"
      : columns === 4
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      : "grid-cols-1 md:grid-cols-3";

  const headerAlign = settings?.headerAlign || "center";
  const alignClass =
    headerAlign === "left"
      ? "text-left mr-auto"
      : headerAlign === "right"
      ? "text-right ml-auto"
      : "text-center mx-auto";

  const { tPhrase } = useI18n();
  const heading = tPhrase((title || "Loved by Happy Customers").trim());
  const words = heading.split(/\s+/);
  const splitCount = words.length > 2 ? 2 : 1;
  const headingHead = words.length > 1 ? words.slice(0, -splitCount).join(" ") : "";
  const headingTail = words.length > 1 ? words.slice(-splitCount).join(" ") : heading;

  const getInitials = (name: string) =>
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join("") || "C";

  return (
    <section
      className={`py-10 sm:py-14 border-y transition-colors ${
        isDarkMode
          ? "bg-zinc-900 border-zinc-800"
          : "bg-white border-orange-100"
      }`}
    >
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12">
        {/* Header */}
        {(settings?.showBadge !== false || settings?.showTitle !== false || settings?.showSubtitle !== false) && (
          <div className={`max-w-2xl mb-8 sm:mb-10 ${alignClass}`}>
            {settings?.showBadge !== false && badge && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold tracking-wider uppercase mb-3 ${
                  isDarkMode
                    ? "bg-orange-500/15 border-orange-500/30 !text-orange-300"
                    : "bg-[#FFF1E0] border-orange-200/80 !text-orange-700"
                }`}
              >
                <Star className="w-3 h-3 fill-orange-500 text-orange-500" />
                <span>{badge}</span>
              </span>
            )}

            {settings?.showTitle !== false && (
              <h2
                className={`text-xl sm:text-2xl lg:text-[28px] font-semibold tracking-tight leading-snug ${
                  isDarkMode ? "!text-white" : "!text-stone-900"
                }`}
              >
                {headingHead ? (
                  <>
                    {headingHead}{" "}
                    <span className="text-orange-600">{headingTail}</span>
                  </>
                ) : (
                  headingTail
                )}
              </h2>
            )}

            {settings?.showSubtitle !== false && subtitle && (
              <p className={`text-xs sm:text-sm mt-2 ${isDarkMode ? "!text-zinc-400" : "!text-stone-600"}`}>
                {subtitle}
              </p>
            )}

            {settings?.showWriteReview !== false && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setShowWriteModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Write a Review</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Review Cards */}
        {loading ? (
          <div className={`grid ${gridClass} gap-4 lg:gap-5`}>
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`h-44 rounded-2xl border animate-pulse ${
                  isDarkMode ? "bg-zinc-950 border-zinc-800" : "bg-[#FAF5EE] border-orange-100"
                }`}
              />
            ))}
          </div>
        ) : visibleReviews.length === 0 ? (
          <div
            className={`rounded-2xl border p-8 text-center text-xs sm:text-sm ${
              isDarkMode
                ? "bg-zinc-950 border-zinc-800 text-zinc-400"
                : "bg-[#FAF5EE] border-orange-200/70 text-stone-600"
            }`}
          >
            No approved customer reviews yet. Be the first to share your experience!
          </div>
        ) : (
        <div className={`grid ${gridClass} gap-4 lg:gap-5`}>
          {visibleReviews.map((rev, idx) => {
            const showFallback = !rev.avatar || avatarErrors[idx];
            return (
              <article
                key={`${rev.name}-${idx}`}
                className={`rounded-2xl p-6 border flex flex-col justify-between transition-colors ${
                  isDarkMode
                    ? "bg-zinc-950 border-zinc-800 hover:border-orange-500/50"
                    : "bg-[#FAF5EE] border-orange-200/80 shadow-[0_2px_10px_-4px_rgba(234,88,12,0.06)] hover:bg-[#FFF7ED] hover:border-orange-300"
                }`}
              >
                <div>
                  {/* Top Rating & Quote Mark */}
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-4 h-4 ${
                            i < (rev.rating || 5)
                              ? "text-amber-500 fill-amber-500"
                              : isDarkMode
                              ? "text-zinc-700"
                              : "text-stone-300"
                          }`}
                        />
                      ))}
                    </div>

                    <Quote
                      aria-hidden="true"
                      className={`w-6 h-6 ${isDarkMode ? "text-orange-500/25" : "text-orange-300/80"}`}
                    />
                  </div>

                  {/* Quote Comment */}
                  <p
                    className={`text-sm leading-relaxed mb-6 ${
                      isDarkMode ? "!text-zinc-300" : "!text-stone-700"
                    }`}
                  >
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>

                {/* Author Footer */}
                <div
                  className={`flex items-center justify-between gap-3 pt-4 border-t ${
                    isDarkMode ? "border-zinc-800" : "border-orange-200/70"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {showFallback ? (
                      <div
                        aria-hidden="true"
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border ${
                          isDarkMode
                            ? "bg-zinc-800 border-zinc-700 !text-orange-400"
                            : "bg-[#FFF1E0] border-orange-200 !text-orange-700"
                        }`}
                      >
                        {getInitials(rev.name)}
                      </div>
                    ) : (
                      <img
                        src={storeAssetUrl(rev.avatar)}
                        alt=""
                        onError={() => setAvatarErrors((prev) => ({ ...prev, [idx]: true }))}
                        className={`w-10 h-10 rounded-full object-cover shrink-0 ring-2 ${
                          isDarkMode ? "ring-zinc-700" : "ring-orange-200"
                        }`}
                        loading="lazy"
                      />
                    )}

                    <div className="min-w-0">
                      <h4
                        className={`text-sm font-semibold truncate ${
                          isDarkMode ? "!text-white" : "!text-stone-900"
                        }`}
                      >
                        {rev.name}
                      </h4>
                      <span className={`text-xs block truncate ${isDarkMode ? "!text-zinc-400" : "!text-stone-500"}`}>
                        {rev.role || "Verified Buyer"}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 ${
                      isDarkMode
                        ? "bg-zinc-900 border-zinc-700 !text-orange-300"
                        : "bg-white border-orange-200/80 !text-orange-700"
                    }`}
                  >
                    <CheckCircle className="w-3 h-3 text-orange-600" />
                    <span>Verified</span>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </div>

      {showWriteModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-orange-200 max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl text-left">
            <div className="flex items-center justify-between border-b border-orange-100 pb-3">
              <h3 className="text-base font-bold !text-stone-800">Write a Review</h3>
              <button
                type="button"
                onClick={() => setShowWriteModal(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitReview} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold !text-stone-700 mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full h-10 px-3 rounded-xl border border-orange-200 text-xs !text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold !text-stone-700 mb-1">Role / City</label>
                  <input
                    type="text"
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value)}
                    placeholder="Verified Customer"
                    className="w-full h-10 px-3 rounded-xl border border-orange-200 text-xs !text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold !text-stone-700 mb-1">Rating</label>
                  <select
                    value={formRating}
                    onChange={(e) => setFormRating(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-orange-200 text-xs !text-stone-800 bg-white focus:outline-none"
                  >
                    <option value={5}>5 Stars</option>
                    <option value={4}>4 Stars</option>
                    <option value={3}>3 Stars</option>
                    <option value={2}>2 Stars</option>
                    <option value={1}>1 Star</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold !text-stone-700 mb-1">Review *</label>
                <textarea
                  required
                  rows={3}
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                  placeholder="Share your experience..."
                  className="w-full px-3 py-2 rounded-xl border border-orange-200 text-xs !text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowWriteModal(false)}
                  className="h-9 px-4 rounded-xl border border-stone-200 text-xs font-semibold !text-stone-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
