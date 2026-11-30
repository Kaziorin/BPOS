"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";

export interface WishlistItem {
  id: string;
  name: string;
  sellingPrice: number;
  imageUrl?: string;
  unitName?: string;
  totalStock?: number;
}

interface WishlistContextType {
  wishlistItems: WishlistItem[];
  wishlistCount: number;
  isWishlisted: (id: string) => boolean;
  toggleWishlist: (item: WishlistItem) => void;
  removeFromWishlist: (id: string) => void;
  isWishlistOpen: boolean;
  setIsWishlistOpen: (open: boolean) => void;
}

const STORAGE_KEY = "wishlist";
const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setWishlistItems(parsed);
    } catch {
      setWishlistItems([]);
    }
  }, []);

  const persist = (next: WishlistItem[]) => {
    setWishlistItems(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const isWishlisted = (id: string) => wishlistItems.some((item) => item.id === id);

  const toggleWishlist = (item: WishlistItem) => {
    const exists = wishlistItems.some((x) => x.id === item.id);
    if (exists) {
      persist(wishlistItems.filter((x) => x.id !== item.id));
      toast.success(`${item.name} removed from wishlist.`);
    } else {
      persist([item, ...wishlistItems]);
      toast.success(`${item.name} saved to wishlist!`);
    }
  };

  const removeFromWishlist = (id: string) => {
    persist(wishlistItems.filter((x) => x.id !== id));
  };

  return (
    <WishlistContext.Provider
      value={{
        wishlistItems,
        wishlistCount: wishlistItems.length,
        isWishlisted,
        toggleWishlist,
        removeFromWishlist,
        isWishlistOpen,
        setIsWishlistOpen,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within a WishlistProvider");
  return ctx;
}
