"use client";

import React from "react";
import { ProductItem, CategoryItem } from "@/lib/api";
import { SectionItem } from "@/lib/builderTypes";
import HeroSliderSection from "@/components/sections/HeroSliderSection";
import FeatureBadgesSection from "@/components/sections/FeatureBadgesSection";
import CategoryShowcaseSection from "@/components/sections/CategoryShowcaseSection";
import FeaturedCollectionsSection from "@/components/sections/FeaturedCollectionsSection";
import ProductGridSection from "@/components/sections/ProductGridSection";
import PromoSplitBannerSection from "@/components/sections/PromoSplitBannerSection";
import PromotionsSection from "@/components/sections/PromotionsSection";
import BrandsCarouselSection from "@/components/sections/BrandsCarouselSection";
import CuratedRecommendationsSection from "@/components/sections/CuratedRecommendationsSection";
import BlogStoriesSection from "@/components/sections/BlogStoriesSection";
import TestimonialsSection from "@/components/sections/TestimonialsSection";
import PharmacyUploadSection from "@/components/sections/PharmacyUploadSection";
import RestaurantMenuSection from "@/components/sections/RestaurantMenuSection";
import RichTextSection from "@/components/sections/RichTextSection";

interface StoreSectionRendererProps {
  sec: SectionItem;
  products: ProductItem[];
  popularProducts?: ProductItem[];
  categories: CategoryItem[];
  isDarkMode: boolean;
  noticeSection?: SectionItem;
  flashSaleSection?: SectionItem;
}

export default function StoreSectionRenderer({
  sec,
  products,
  popularProducts = [],
  categories,
  isDarkMode,
  noticeSection,
  flashSaleSection,
}: StoreSectionRendererProps) {
  switch (sec.type) {
    case "hero_slider":
      return (
        <HeroSliderSection
          section={sec}
          noticeSection={noticeSection}
          flashSaleSection={flashSaleSection}
          isDarkMode={isDarkMode}
        />
      );
    case "feature_badges":
      return <FeatureBadgesSection section={sec} isDarkMode={isDarkMode} />;
    case "category_showcase":
      return <CategoryShowcaseSection section={sec} categories={categories} isDarkMode={isDarkMode} />;
    case "flash_sale":
    case "faq_section":
    case "special_notice":
    case "app_download":
    case "newsletter":
      return null;
    case "featured_collections":
      return <FeaturedCollectionsSection section={sec} products={products} isDarkMode={isDarkMode} />;
    case "product_grid":
      return (
        <ProductGridSection
          section={{
            ...sec,
            settings: {
              ...sec.settings,
              limit: sec.settings?.limit || 12,
              columns: sec.settings?.columns || 6,
            },
          }}
          products={popularProducts.length > 0 ? popularProducts : products}
          isDarkMode={isDarkMode}
          hideCategoryTabs={sec.settings?.showCategoryTabs !== true}
          surfaceClass={isDarkMode ? "bg-zinc-900 border-y border-zinc-800" : "bg-white border-y border-orange-100"}
        />
      );
    case "promo_split_banner":
      return <PromoSplitBannerSection section={sec} isDarkMode={isDarkMode} />;
    case "promotions_section":
      return <PromotionsSection section={sec} isDarkMode={isDarkMode} />;
    case "brands_carousel":
      return <BrandsCarouselSection section={sec} isDarkMode={isDarkMode} />;
    case "curated_recommendations":
      return <CuratedRecommendationsSection section={sec} products={products} isDarkMode={isDarkMode} />;
    case "blog_stories":
      return <BlogStoriesSection section={sec} isDarkMode={isDarkMode} />;
    case "testimonials":
      return <TestimonialsSection section={sec} isDarkMode={isDarkMode} />;
    case "pharmacy_upload":
      return <PharmacyUploadSection section={sec} isDarkMode={isDarkMode} />;
    case "restaurant_menu":
      return <RestaurantMenuSection section={sec} isDarkMode={isDarkMode} />;
    case "rich_text":
      return <RichTextSection section={sec} isDarkMode={isDarkMode} />;
    default:
      return null;
  }
}
