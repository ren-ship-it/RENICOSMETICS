/**
 * useWishlist
 *
 * Persists wishlist items to localStorage for anonymous users.
 * When a user is authenticated, syncs to the server via trpc.wishlist.sync
 * on mount (fire-and-forget, non-blocking).
 *
 * Exposes toggle, isWishlisted, and the full items list.
 */
import { useState, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";

const KEY = "reni_wishlist";

export interface WishlistItem {
  productSlug: string;
  productName: string;
  productPrice?: number;
  productImage?: string;
}

function loadFromStorage(): WishlistItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveToStorage(items: WishlistItem[]) {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* quota */ }
}

export function useWishlist() {
  const [items, setItems] = useState<WishlistItem[]>(loadFromStorage);
  const { isAuthenticated } = useAuth();
  const syncMutation = trpc.wishlist.sync.useMutation();

  // Sync to server when user logs in
  useEffect(() => {
    if (isAuthenticated && items.length > 0) {
      syncMutation.mutate(items);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const toggle = useCallback((item: WishlistItem) => {
    setItems(prev => {
      const exists = prev.some(i => i.productSlug === item.productSlug);
      const next = exists
        ? prev.filter(i => i.productSlug !== item.productSlug)
        : [...prev, item];
      saveToStorage(next);
      if (exists) {
        toast("Removed from wishlist", { description: item.productName });
      } else {
        toast.success("Added to wishlist", { description: item.productName });
      }
      return next;
    });
  }, []);

  const isWishlisted = useCallback(
    (slug: string) => items.some(i => i.productSlug === slug),
    [items]
  );

  const clear = useCallback(() => {
    setItems([]);
    try { localStorage.removeItem(KEY); } catch { /* noop */ }
  }, []);

  return { items, toggle, isWishlisted, clear, count: items.length };
}
