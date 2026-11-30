"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Filter,
  Search,
  SlidersHorizontal,
  ChevronDown,
  X,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowUpDown,
  Check,
} from "lucide-react";
import { StorefrontAPI, ProductItem, CategoryItem } from "@/lib/api";
import DynamicProductCard from "@/components/products/DynamicProductCard";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useTheme } from "@/context/ThemeContext";

const PAGE_LIMIT = 15;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Popular" },
  { value: "price_asc", label: "Price: Low → High" },
  { value: "price_desc", label: "Price: High → Low" },
  { value: "name_asc", label: "Name: A–Z" },
] as const;

type FilterGroupKey = "categories" | "price" | "brands" | "availability";

function buildPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { storeName } = useStoreConfig();
  const { theme } = useTheme();

  const shopCfg = theme.shopPage || {};
  const pageLimit = Number(shopCfg.perPage) || PAGE_LIMIT;
  const gridCols = Number(shopCfg.columns) || 5;
  const showTitle = shopCfg.showTitle !== false;
  const showSubtitle = shopCfg.showSubtitle !== false;
  const headerAlign = shopCfg.headerAlign || "left";
  const sidebarPosition = shopCfg.sidebarPosition || "left";
  const showSidebar = shopCfg.showSidebar !== false;
  const showCategoryFilter = shopCfg.showCategoryFilter !== false;
  const showPriceFilter = shopCfg.showPriceFilter !== false;
  const showBrandFilter = shopCfg.showBrandFilter !== false;
  const showAvailabilityFilter = shopCfg.showAvailabilityFilter !== false;
  const showSort = shopCfg.showSort !== false;
  const showProductCount = shopCfg.showProductCount !== false;
  const gridColsClass =
    gridCols === 2
      ? "grid-cols-1 sm:grid-cols-2"
      : gridCols === 3
      ? "grid-cols-2 sm:grid-cols-3"
      : gridCols === 4
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
      : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get("categoryId") || "");
  const [selectedBrand, setSelectedBrand] = useState(searchParams.get("brandId") || "");
  const [minPriceInput, setMinPriceInput] = useState("");
  const [maxPriceInput, setMaxPriceInput] = useState("");
  const [appliedMinPrice, setAppliedMinPrice] = useState<number | undefined>(undefined);
  const [appliedMaxPrice, setAppliedMaxPrice] = useState<number | undefined>(undefined);
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [isSortOpen, setIsSortOpen] = useState(false);

  const [openGroups, setOpenGroups] = useState<Record<FilterGroupKey, boolean>>({
    categories: true,
    price: true,
    brands: true,
    availability: true,
  });

  const toggleGroup = (key: FilterGroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    StorefrontAPI.getCategories().then(setCategories).catch(console.error);
    StorefrontAPI.getBrands().then(setBrands).catch(console.error);
  }, []);

  useEffect(() => {
    const qSearch = searchParams.get("search") || "";
    const qCat = searchParams.get("categoryId") || "";
    const qBrand = searchParams.get("brandId") || "";
    const qSort = searchParams.get("sort") || "newest";

    setSearch(qSearch);
    setSelectedCategory(qCat);
    setSelectedBrand(qBrand);
    setSort(qSort);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    async function fetchProducts() {
      setLoading(true);
      try {
        const res = await StorefrontAPI.getProducts({
          search: search || undefined,
          categoryId: selectedCategory || undefined,
          brandId: selectedBrand || undefined,
          minPrice: appliedMinPrice,
          maxPrice: appliedMaxPrice,
          inStock: inStockOnly || undefined,
          sort,
          page,
          limit: pageLimit,
        });

        setProducts(res.items || []);
        setTotalCount(res.total || 0);
        setTotalPages(Math.max(1, res.totalPages || 1));
      } catch (err) {
        console.error("Failed to load products", err);
      } finally {
        setLoading(false);
      }
    }

    fetchProducts();
  }, [search, selectedCategory, selectedBrand, appliedMinPrice, appliedMaxPrice, sort, inStockOnly, page, pageLimit]);

  const applyPriceRange = (e: React.FormEvent) => {
    e.preventDefault();
    const min = minPriceInput !== "" ? Number(minPriceInput) : undefined;
    const max = maxPriceInput !== "" ? Number(maxPriceInput) : undefined;
    setAppliedMinPrice(min !== undefined && Number.isFinite(min) && min > 0 ? min : undefined);
    setAppliedMaxPrice(max !== undefined && Number.isFinite(max) && max > 0 ? max : undefined);
    setPage(1);
    setIsMobileFilterOpen(false);
  };

  const clearAllFilters = () => {
    setSearch("");
    setSelectedCategory("");
    setSelectedBrand("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setAppliedMinPrice(undefined);
    setAppliedMaxPrice(undefined);
    setSort("newest");
    setInStockOnly(false);
    setPage(1);
    setIsMobileFilterOpen(false);
    router.push("/products");
  };

  const goToPage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    setPage(nextPage);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const hasActiveFilters = Boolean(
    search || selectedCategory || selectedBrand || appliedMinPrice || appliedMaxPrice || inStockOnly
  );

  const selectedCategoryName = categories.find((c) => c.id === selectedCategory)?.name;
  const selectedBrandName = brands.find((b) => b.id === selectedBrand)?.name;

  const headingTitle = selectedCategoryName
    ? selectedCategoryName
    : sort === "popular" && searchParams.get("sort") === "popular"
    ? "Popular Picks"
    : sort === "newest" && searchParams.get("sort") === "newest"
    ? "New Arrivals"
    : "All Products";

  const startItem = totalCount === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endItem = Math.min(totalCount, (page - 1) * PAGE_LIMIT + products.length);
  const pageNumbers = buildPageNumbers(page, totalPages);

  const renderFiltersPanel = () => (
    <div className="space-y-4">
      {/* Search Box */}
      <div className="relative">
        <input
          type="text"
          placeholder="Search products..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="w-full pl-8 pr-7 py-2 bg-[#FAF5EE] border border-orange-200/80 rounded-xl text-xs !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors"
        />
        <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
        {search && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setPage(1);
            }}
            aria-label="Clear search input"
            className="absolute right-2 top-2 p-0.5 rounded text-stone-400 hover:text-orange-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Categories Group */}
      {showCategoryFilter && (
      <div className="border-t border-orange-100 pt-3.5">
        <button
          type="button"
          onClick={() => toggleGroup("categories")}
          className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider !text-stone-800 mb-2.5 cursor-pointer"
        >
          <span>Categories</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-stone-500 transition-transform ${
              openGroups.categories ? "rotate-180" : ""
            }`}
          />
        </button>

        {openGroups.categories && (
          <div className="space-y-0.5 max-h-52 overflow-y-auto pr-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("");
                setPage(1);
                setIsMobileFilterOpen(false);
              }}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                !selectedCategory
                  ? "bg-[#FFF1E0] !text-orange-700 font-semibold"
                  : "!text-stone-700 hover:bg-[#FAF5EE]"
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                type="button"
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setPage(1);
                  setIsMobileFilterOpen(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? "bg-[#FFF1E0] !text-orange-700 font-semibold"
                    : "!text-stone-700 hover:bg-[#FAF5EE]"
                }`}
              >
                <span className="truncate block">{cat.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Price Range Group */}
      {showPriceFilter && (
      <div className="border-t border-orange-100 pt-3.5">
        <button
          type="button"
          onClick={() => toggleGroup("price")}
          className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider !text-stone-800 mb-2.5 cursor-pointer"
        >
          <span>Price Range</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-stone-500 transition-transform ${
              openGroups.price ? "rotate-180" : ""
            }`}
          />
        </button>

        {openGroups.price && (
          <form onSubmit={applyPriceRange} className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                placeholder="Min"
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF5EE] border border-orange-200/80 text-xs !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500"
              />
              <input
                type="number"
                min={0}
                placeholder="Max"
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF5EE] border border-orange-200/80 text-xs !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-1.5 rounded-lg bg-[#FFF1E0] hover:bg-orange-600 border border-orange-200 hover:border-orange-600 !text-orange-700 hover:!text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Apply Price
            </button>
          </form>
        )}
      </div>
      )}

      {/* Brands Group */}
      {showBrandFilter && brands.length > 0 && (
        <div className="border-t border-orange-100 pt-3.5">
          <button
            type="button"
            onClick={() => toggleGroup("brands")}
            className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider !text-stone-800 mb-2.5 cursor-pointer"
          >
            <span>Brands</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-stone-500 transition-transform ${
                openGroups.brands ? "rotate-180" : ""
              }`}
            />
          </button>

          {openGroups.brands && (
            <div className="space-y-0.5 max-h-40 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand("");
                  setPage(1);
                  setIsMobileFilterOpen(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  !selectedBrand
                    ? "bg-[#FFF1E0] !text-orange-700 font-semibold"
                    : "!text-stone-700 hover:bg-[#FAF5EE]"
                }`}
              >
                All Brands
              </button>
              {brands.map((b) => (
                <button
                  type="button"
                  key={b.id}
                  onClick={() => {
                    setSelectedBrand(b.id);
                    setPage(1);
                    setIsMobileFilterOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    selectedBrand === b.id
                      ? "bg-[#FFF1E0] !text-orange-700 font-semibold"
                      : "!text-stone-700 hover:bg-[#FAF5EE]"
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Availability Group */}
      {showAvailabilityFilter && (
      <div className="border-t border-orange-100 pt-3.5">
        <label className="flex items-center justify-between cursor-pointer select-none">
          <span className="text-xs font-semibold !text-stone-800">In Stock Only</span>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
            className="w-4 h-4 accent-orange-600 rounded border-orange-300 cursor-pointer"
          />
        </label>
      </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-6 sm:py-8">
        <div className={`flex flex-col ${sidebarPosition === "right" ? "lg:flex-row-reverse" : "lg:flex-row"} gap-6 items-start`}>
          {/* Mobile Filter Trigger */}
          <div className="lg:hidden w-full">
            <button
              type="button"
              onClick={() => setIsMobileFilterOpen(true)}
              className="w-full h-11 rounded-xl bg-white border border-orange-200/80 shadow-xs px-4 flex items-center justify-between text-xs font-semibold !text-stone-800 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-orange-600" />
                <span>Filters{hasActiveFilters ? " (Active)" : ""}</span>
              </span>
              <span className="text-orange-600">Open</span>
            </button>
          </div>

          {/* Slim Desktop Filter Sidebar (~255px) */}
          {showSidebar && (
          <aside className="hidden lg:block w-[255px] xl:w-[265px] shrink-0">
            <div className="bg-white rounded-2xl border border-orange-200/80 shadow-[0_2px_10px_-4px_rgba(234,88,12,0.06)] p-4 sticky top-24">
              <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-orange-100">
                <h2 className="text-sm font-semibold !text-stone-900 flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-orange-600" />
                  <span>Filters</span>
                </h2>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {renderFiltersPanel()}
            </div>
          </aside>
          )}

          {/* Right Main Catalog Area */}
          <div className="flex-1 min-w-0 w-full space-y-5">
            {/* Top Bar: Clean Header + Sort Dropdown */}
            <div className="pb-4 border-b border-orange-200/70 space-y-3">
              <div
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  headerAlign === "center"
                    ? "sm:flex-col sm:items-center text-center"
                    : headerAlign === "right"
                    ? "sm:flex-row-reverse text-right"
                    : ""
                }`}
              >
                <div>
                  {showTitle && (
                    <h1 className="text-lg sm:text-xl font-bold tracking-tight !text-orange-600">
                      {!selectedCategory && !selectedBrand && !search && shopCfg.title
                        ? shopCfg.title
                        : headingTitle}
                    </h1>
                  )}
                  {showSubtitle && shopCfg.subtitle && (
                    <p className="text-xs !text-stone-500 mt-0.5">{shopCfg.subtitle}</p>
                  )}
                  {showProductCount && (
                    <p className="text-[11px] !text-stone-400 mt-0.5 tabular-nums">
                      {totalCount} products found
                    </p>
                  )}
                </div>

                {/* Custom Sort Dropdown */}
                {showSort && (
                <div className="relative self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setIsSortOpen((v) => !v)}
                    className="h-10 px-3.5 rounded-lg bg-white border border-stone-200 hover:border-orange-300 text-xs sm:text-sm font-medium !text-stone-800 inline-flex items-center gap-2.5 shadow-2xs transition-colors cursor-pointer"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    <span className="text-stone-500 font-normal">Sort:</span>
                    <span className="font-semibold !text-stone-900">
                      {SORT_OPTIONS.find((o) => o.value === sort)?.label || "Newest"}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-stone-400 transition-transform ${
                        isSortOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isSortOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setIsSortOpen(false)}
                      />
                      <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white border border-stone-200 shadow-lg py-1.5 z-30">
                        {SORT_OPTIONS.map((opt) => {
                          const active = sort === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setSort(opt.value);
                                setPage(1);
                                setIsSortOpen(false);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer ${
                                active
                                  ? "bg-[#FFF1E0] !text-orange-700 font-semibold"
                                  : "!text-stone-700 hover:bg-stone-50"
                              }`}
                            >
                              <span>{opt.label}</span>
                              {active && <Check className="w-3.5 h-3.5 text-orange-600" />}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
                )}
              </div>

              {/* Active Filter Chips */}
              {hasActiveFilters && (
                <div className="pt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium !text-stone-500">Active:</span>

                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF1E0] border border-orange-200 !text-orange-700 font-semibold cursor-pointer"
                    >
                      <span>Search: &ldquo;{search}&rdquo;</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  {selectedCategoryName && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory("");
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF1E0] border border-orange-200 !text-orange-700 font-semibold cursor-pointer"
                    >
                      <span>{selectedCategoryName}</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  {selectedBrandName && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBrand("");
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF1E0] border border-orange-200 !text-orange-700 font-semibold cursor-pointer"
                    >
                      <span>{selectedBrandName}</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  {(appliedMinPrice || appliedMaxPrice) && (
                    <button
                      type="button"
                      onClick={() => {
                        setMinPriceInput("");
                        setMaxPriceInput("");
                        setAppliedMinPrice(undefined);
                        setAppliedMaxPrice(undefined);
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF1E0] border border-orange-200 !text-orange-700 font-semibold cursor-pointer"
                    >
                      <span>
                        {appliedMinPrice ?? 0} – {appliedMaxPrice ?? "Max"}
                      </span>
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  {inStockOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setInStockOnly(false);
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF1E0] border border-orange-200 !text-orange-700 font-semibold cursor-pointer"
                    >
                      <span>In Stock Only</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs font-semibold text-orange-600 hover:underline ml-1 cursor-pointer"
                  >
                    Reset all
                  </button>
                </div>
              )}
            </div>

            {/* Product Grid */}
            {loading ? (
              <div className={`grid ${gridColsClass} gap-3.5`}>
                {Array.from({ length: 10 }, (_, i) => (
                  <div key={i} className="h-[310px] bg-orange-100/50 animate-pulse rounded-xl" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-orange-200/80 p-8 space-y-4">
                <ShoppingBag className="w-11 h-11 text-orange-300 mx-auto" />
                <div>
                  <h3 className="text-base font-semibold !text-stone-900">No products match your filters</h3>
                  <p className="text-xs !text-stone-500 mt-1 max-w-sm mx-auto">
                    Try adjusting your filters, selecting another category, or clearing search.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 !text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                <div className={`grid ${gridColsClass} gap-3.5`}>
                  {products.map((product) => (
                    <DynamicProductCard key={product.id} product={product} />
                  ))}
                </div>

                {/* Clean Minimal Numbered Pagination */}
                {totalCount > 0 && (
                  <div className="pt-6 mt-4 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs !text-stone-500 tabular-nums">
                      Showing <span className="font-semibold !text-stone-800">{startItem}–{endItem}</span> of{" "}
                      <span className="font-semibold !text-stone-800">{totalCount}</span> products
                    </p>

                    {totalPages > 1 && (
                      <nav aria-label="Pagination" className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={page <= 1}
                          onClick={() => goToPage(page - 1)}
                          className="h-9 px-3 rounded-lg bg-white border border-stone-200 text-xs font-medium !text-stone-700 hover:border-orange-400 hover:!text-orange-600 inline-flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>Prev</span>
                        </button>

                        {pageNumbers.map((item, idx) =>
                          item === "ellipsis" ? (
                            <span
                              key={`dots-${idx}`}
                              className="w-8 h-9 inline-flex items-center justify-center text-xs !text-stone-400 select-none"
                            >
                              &hellip;
                            </span>
                          ) : (
                            <button
                              key={item}
                              type="button"
                              onClick={() => goToPage(item)}
                              aria-current={item === page ? "page" : undefined}
                              className={`w-9 h-9 rounded-lg text-xs font-semibold tabular-nums border transition-colors cursor-pointer ${
                                item === page
                                  ? "bg-orange-600 border-orange-600 !text-white"
                                  : "bg-white border-stone-200 !text-stone-700 hover:border-orange-400 hover:!text-orange-600"
                              }`}
                            >
                              {item}
                            </button>
                          )
                        )}

                        <button
                          type="button"
                          disabled={page >= totalPages}
                          onClick={() => goToPage(page + 1)}
                          className="h-9 px-3 rounded-lg bg-white border border-stone-200 text-xs font-medium !text-stone-700 hover:border-orange-400 hover:!text-orange-600 inline-flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </nav>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {isMobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-xs"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full p-5 overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-orange-100">
              <span className="text-sm font-semibold !text-stone-900 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-orange-600" />
                <span>Filters</span>
              </span>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
                aria-label="Close filters"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderFiltersPanel()}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F5] max-w-[1720px] 2xl:max-w-[1800px] mx-auto p-12 text-center text-sm text-stone-500">
          Loading catalog...
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
