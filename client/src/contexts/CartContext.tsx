import { journeySignal } from "@/lib/journey";
import { trpc } from "@/lib/trpc";
import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { analytics, track } from "@/lib/track";
import { COMPLIMENTARY_GIFT_SLUG, getBundlePricing, isComplimentaryGift, isConfiguredComplimentaryGift, type BundlePricing } from "@shared/bundle";
import { reconcileComplimentaryGiftLines } from "@shared/deliveryConfiguration";
import { resolveProductImage } from "@/data/productMedia";

export interface CartItem {
  id: string;
  name: string;
  price: string;
  priceNum: number;
  image: string;
  size: string;
  slug: string;
  quantity: number;
}

export interface AddItemOptions {
  /**
   * Opens the global mini-cart after an explicit customer add action. System
   * additions, such as the complimentary gift, can opt out.
   */
  openDrawer?: boolean;
  /** Controls the polite confirmation displayed at the top of the mini-cart. */
  announceItem?: boolean;
}

interface CartContextType {
  items: CartItem[];
  count: number;
  total: string;
  pricing: BundlePricing;
  /** Increments every time addItem is called — use to trigger cart pulse animation */
  addCount: number;
  /** Controlled global cart drawer state. */
  isDrawerOpen: boolean;
  lastAddedItem: Omit<CartItem, "quantity"> | null;
  setDrawerOpen: (open: boolean) => void;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number, options?: AddItemOptions) => void;
  removeItem: (id: string) => void;
  updateQty: (id: string, qty: number) => void;
  clearCart: () => void;
  settlePurchased: (session:string, lines:Array<{slug:string;quantity:number}>) => void;
  isInCart: (id: string) => boolean;
}

const CartContext = createContext<CartContextType | null>(null);

const STORAGE_KEY = "reni_cart_v1";

function parsePriceNum(price: string): number {
  return parseFloat(price.replace(/[^0-9.]/g, "")) || 0;
}

function withCanonicalCartImage(item: CartItem): CartItem {
  if (isComplimentaryGift(item)) return item;
  const image = resolveProductImage(item.slug, item.image);
  return image === item.image ? item : { ...item, image };
}

function readPersistedCart(): { items: CartItem[]; settledSessions: string[] } {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(stored)) {
      return { items: stored.map(withCanonicalCartImage), settledSessions: [] };
    }
    if (stored && Array.isArray(stored.items) && Array.isArray(stored.settledSessions)) {
      return { ...stored, items: stored.items.map(withCanonicalCartImage) };
    }
  } catch {
    // An unreadable persisted cart is treated as empty rather than blocking shopping.
  }
  return { items: [], settledSessions: [] };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart,setCart] = useState<{items:CartItem[];settledSessions:string[]}>(readPersistedCart);
  const deliveryConfiguration = trpc.deliveryConfiguration.publicConfig.useQuery(undefined,{staleTime:60_000,retry:1});
  const giftSlug = deliveryConfiguration.data?.gift.productSlug ?? COMPLIMENTARY_GIFT_SLUG;
  // Mirrors the server-authoritative protocol rule; until loaded the released default applies.
  const bundlePolicyQuery = trpc.bundlePolicy.get.useQuery(undefined,{staleTime:60_000,retry:1});
  const bundlePolicy = bundlePolicyQuery.data?.policy;
  const items = deliveryConfiguration.data
    ? reconcileComplimentaryGiftLines(cart.items, deliveryConfiguration.data.gift, bundlePolicy)
    : cart.items.filter(item => item.priceNum > 0);
  useEffect(() => {
    if (!deliveryConfiguration.data) return;
    setCart(previous => {
      const items = reconcileComplimentaryGiftLines(previous.items, deliveryConfiguration.data!.gift, bundlePolicy);
      return items.length === previous.items.length ? previous : { ...previous, items };
    });
  }, [deliveryConfiguration.data, bundlePolicy]);
  const catalogue=trpc.products.listPublic.useQuery(undefined,{enabled:items.length>0,staleTime:0,refetchOnWindowFocus:true});
  // Refresh persisted prices from the successful server catalogue. A failed
  // request must never substitute static prices or remove a customer's items.
  useEffect(()=>{
    if(!catalogue.data)return;
    const bySlug=new Map(catalogue.data.map(product=>[product.slug,product]));
    setCart(previous=>{
      let changed=false;
      const refreshed=previous.items.map(item=>{
        const product=bySlug.get(item.slug);
        if(!product||isComplimentaryGift(item,giftSlug)||product.price==null)return item;
        const priceNum=Number(product.price);
        if(!Number.isFinite(priceNum)||priceNum<0)return item;
        const price=`$${priceNum.toFixed(2)} AUD`;
        const image = resolveProductImage(item.slug, product.image || item.image);
        if(item.priceNum===priceNum&&item.price===price&&item.name===product.name&&item.image===image)return item;
        changed=true;return {...item,priceNum,price,name:product.name,image};
      });
      return changed?{...previous,items:refreshed}:previous;
    });
  },[catalogue.data,items,giftSlug]);
  const setItems=useCallback((update:CartItem[]|((previous:CartItem[])=>CartItem[]))=>setCart(previous=>({...previous,items:typeof update==="function"?update(previous.items):update})),[]);
  const settlePurchased=useCallback((session:string,lines:Array<{slug:string;quantity:number}>)=>setCart(previous=>{
    if(previous.settledSessions.includes(session))return previous;
    const purchased=new Map(lines.map(line=>[line.slug,line.quantity]));
    return {items:previous.items.map(item=>({...item,quantity:Math.max(0,item.quantity-(purchased.get(item.slug||item.id)||0))})).filter(item=>item.quantity>0),settledSessions:[...previous.settledSessions,session]};
  }),[]);

  // Increments each time addItem is called — consumers can watch this to trigger animations
  const [addCount, setAddCount] = useState(0);
  const [isDrawerOpen, setDrawerOpenState] = useState(false);
  const [lastAddedItem, setLastAddedItem] = useState<Omit<CartItem, "quantity"> | null>(null);

  // Persist to localStorage on every change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Storage quota exceeded - fail silently
    }
  }, [cart]);

  const addItem = useCallback((item: Omit<CartItem, "quantity">, quantity = 1, options: AddItemOptions = {}) => {
    const safeQuantity = Math.max(1, Math.min(10, Math.floor(quantity) || 1));
    const canonicalQuantity = isConfiguredComplimentaryGift({ ...item, quantity: safeQuantity }, giftSlug) ? 1 : safeQuantity;
    setItems(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        if (isConfiguredComplimentaryGift(existing, giftSlug)) {
          return prev.map(i => i.id === item.id ? { ...i, quantity: 1 } : i);
        }
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + safeQuantity } : i);
      }
      return [...prev, withCanonicalCartImage({ ...item, image: resolveProductImage(item.slug, item.image), priceNum: parsePriceNum(item.price), quantity: canonicalQuantity })];
    });
    if (!isConfiguredComplimentaryGift({...item,quantity:canonicalQuantity},giftSlug)) journeySignal("add_to_cart","cart",{productSlug:item.slug,quantity:canonicalQuantity});
    if (!isConfiguredComplimentaryGift({...item,quantity:canonicalQuantity},giftSlug)) analytics.addToCart({slug:item.slug,name:item.name,price:item.priceNum,quantity:canonicalQuantity});
    setAddCount(n => n + 1);
    if (options.announceItem !== false) setLastAddedItem(item);
    if (options.openDrawer !== false) setDrawerOpenState(true);
  }, [giftSlug]);

  const removeItem = useCallback((id: string) => {
    const item=items.find(i=>i.id===id);
    if(item && !isComplimentaryGift(item,giftSlug)) journeySignal("remove_from_cart","cart",{productSlug:item.slug,quantity:item.quantity});
    if(item && !isComplimentaryGift(item,giftSlug)) void track("remove_from_cart", {productSlug:item.slug, quantity:item.quantity});
    setItems(prev => prev.filter(i => i.id !== id));
  }, [items,giftSlug]);

  const updateQty = useCallback((id: string, qty: number) => {
    const existing = items.find(item => item.id === id);
    if (existing && isConfiguredComplimentaryGift(existing, giftSlug)) {
      setItems(prev => prev.map(item => item.id === id ? { ...item, quantity: 1 } : item));
      return;
    }
    if (qty < 1) {
      removeItem(id);
    } else {
      setItems(prev => prev.map(i => i.id === id ? { ...i, quantity: qty } : i));
    }
  }, [items, giftSlug, removeItem, setItems]);

  const clearCart = useCallback(() => setItems([]), []);

  const isInCart = useCallback((id: string) => items.some(i => i.id === id), [items]);
  const setDrawerOpen = useCallback((open: boolean) => {
    setDrawerOpenState(open);
    if (!open) setLastAddedItem(null);
  }, []);
  const openCartDrawer = useCallback(() => setDrawerOpenState(true), []);
  const closeCartDrawer = useCallback(() => {
    setDrawerOpenState(false);
    setLastAddedItem(null);
  }, []);

  const pricing = getBundlePricing(items,giftSlug,bundlePolicy);
  const count = items
    .filter(item => !isConfiguredComplimentaryGift(item,giftSlug))
    .reduce((sum, item) => sum + item.quantity, 0);
  const total = `$${pricing.discountedMerchandiseTotal.toFixed(2)} AUD`;

  return (
    <CartContext.Provider value={{
      items,
      count,
      total,
      pricing,
      addCount,
      isDrawerOpen,
      lastAddedItem,
      setDrawerOpen,
      openCartDrawer,
      closeCartDrawer,
      addItem,
      removeItem,
      updateQty,
      clearCart,
      settlePurchased,
      isInCart,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
