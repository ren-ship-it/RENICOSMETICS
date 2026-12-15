import StorefrontAnalytics from "@/components/StorefrontAnalytics";
import { lazy, Suspense, useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import BackToTop from "./components/BackToTop";
import PageTransition from "./components/PageTransition";
import { ThemeProvider } from "./contexts/ThemeContext";
import { CartProvider } from "./contexts/CartContext";
// Route chunks are served with immutable asset caching and explicit missing-asset errors.
import NotFound from "./pages/NotFound";
import Home from "./pages/Home";
const ShopPage = lazy(() => import("./pages/ShopPage"));
const ProductPage = lazy(() => import("./pages/ProductPage"));
const SystemPage = lazy(() => import("./pages/SystemPage"));
const SciencePage = lazy(() => import("./pages/SciencePage"));
const JournalPage = lazy(() => import("./pages/JournalPage"));
const JournalArticlePage = lazy(() => import("./pages/JournalArticlePage"));
const CartPage = lazy(() => import("./pages/CartPage"));
const BundlePage = lazy(() => import("./pages/BundlePage"));
const QuizPage = lazy(() => import("./pages/QuizPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const HelpPage = lazy(() => import("./pages/HelpPage"));
const ShippingPage = lazy(() => import("./pages/ShippingPage"));
const FAQPage = lazy(() => import("./pages/FAQPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const StockistsPage = lazy(() => import("./pages/StockistsPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const TermsOfUsePage = lazy(() => import("./pages/TermsOfUsePage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const OrderConfirmationPage = lazy(() => import("./pages/OrderConfirmationPage"));
const LayeringGuidePage = lazy(() => import("./pages/LayeringGuidePage"));
const IngredientGlossaryPage = lazy(() => import("./pages/IngredientGlossaryPage"));
const SubscriptionsPage = lazy(() => import("./pages/SubscriptionsPage"));
const ReferralPage = lazy(() => import("./pages/ReferralPage"));
const AccountPage = lazy(() => import("./pages/AccountPage"));
const ReturnsPolicyPage = lazy(() => import("./pages/ReturnsPolicyPage"));
const AdvisoryBoardPage = lazy(() => import("./pages/AdvisoryBoardPage"));
const BatchTransparencyPage = lazy(() => import("./pages/BatchTransparencyPage"));
const ProtocolTrackerPage = lazy(() => import("./pages/ProtocolTrackerPage"));
const TheProtocolPage = lazy(() => import("./pages/TheProtocolPage"));
const NurePage = lazy(() => import("./pages/NurePage"));
const WholesalePage = lazy(() => import("./pages/WholesalePage"));
const AdminLaunch = lazy(() => import("./pages/admin/AdminLaunch"));
const AdminHeartbeat = lazy(() => import("./pages/admin/AdminHeartbeat"));
const WishlistPage = lazy(() => import("./pages/WishlistPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage"));
const TrackOrderPage = lazy(() => import("./pages/TrackOrderPage"));
const ReturnsPortalPage = lazy(() => import("./pages/ReturnsPortalPage"));
const LoyaltyPage = lazy(() => import("./pages/LoyaltyPage"));
const ProtocolMembershipPage = lazy(() => import("./pages/ProtocolMembershipPage"));
const GiftCardsPage = lazy(() => import("./pages/GiftCardsPage"));
const CompareProductsPage = lazy(() => import("./pages/CompareProductsPage"));
const ExitIntentModal = lazy(() => import("./components/ExitIntentModal"));
import MobileBottomNav from "./components/MobileBottomNav";
import CookieConsentBanner from "./components/CookieConsentBanner";
import CartDrawer from "./components/CartDrawer";
import ScrollToTop from "./components/ScrollToTop";
import { useAuth } from "./_core/hooks/useAuth";
import { useLocation } from "wouter";
const UnsubscribePage = lazy(() => import("./pages/UnsubscribePage"));

// Shared Suspense fallback for admin routes
function AdminSuspense({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen bg-[#FAFAF7] flex items-center justify-center"
          role="status"
          aria-label="Loading admin panel"
        >
          <div className="w-8 h-8 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

function StorefrontLoading() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] flex flex-col items-center justify-center gap-4" role="status" aria-live="polite" aria-label="Loading Reni Cosmetics">
      <div className="w-7 h-7 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin" aria-hidden="true" />
      <div className="text-center">
        <p className="font-display text-xl font-light" style={{ color: "#2D2C2C" }}>Loading Reni Cosmetics</p>
        <p className="mt-1 text-xs" style={{ color: "rgba(45,44,44,0.60)" }}>Preparing your page</p>
      </div>
    </div>
  );
}

function StorefrontSuspense({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<StorefrontLoading />}>{children}</Suspense>;
}

function StorefrontSkipTarget() {
  useEffect(() => {
    const skipLink = document.querySelector<HTMLAnchorElement>("a.skip-to-content");
    const handleSkip = (event: MouseEvent) => {
      const target = document.getElementById("main-content") ?? document.querySelector<HTMLElement>(".reni-storefront main");
      if (!target) return;

      event.preventDefault();
      if (!target.id) target.id = "main-content";
      if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start" });
      window.history.replaceState(null, "", "#main-content");
    };

    skipLink?.addEventListener("click", handleSkip);
    return () => skipLink?.removeEventListener("click", handleSkip);
  }, []);

  return null;
}

/** Load the non-essential email capture feature after the page can be used. */
function DeferredExitIntentModal() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const activate = () => setReady(true);
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (idleWindow.requestIdleCallback) {
      const id = idleWindow.requestIdleCallback(activate, { timeout: 2_500 });
      return () => idleWindow.cancelIdleCallback?.(id);
    }

    const id = window.setTimeout(activate, 1_500);
    return () => window.clearTimeout(id);
  }, []);

  if (!ready) return null;
  return <Suspense fallback={null}><ExitIntentModal /></Suspense>;
}
// Admin pages - lazy loaded so they don't bloat the storefront bundle
const AdminOverview = lazy(() => import("./pages/admin/AdminOverview"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminCustomers = lazy(() => import("./pages/admin/AdminCustomers"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminIntelligence = lazy(() => import("./pages/admin/AdminIntelligence"));
const AdminContent = lazy(() => import("./pages/admin/AdminContent"));
const AdminDiscounts = lazy(() => import("./pages/admin/AdminDiscounts"));
const AdminSecurity = lazy(() => import("./pages/admin/AdminSecurity"));
const AdminMedia = lazy(() => import("./pages/admin/AdminMedia"));
const AdminAiProposals = lazy(() => import("./pages/admin/AdminAiProposals"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminForgotPassword = lazy(() => import("./pages/admin/AdminForgotPassword"));
const AdminResetPassword = lazy(() => import("./pages/admin/AdminResetPassword"));
const AdminMessages = lazy(() => import("./pages/admin/AdminMessages"));
const AdminSubscribers = lazy(() => import("./pages/admin/AdminSubscribers"));
const AdminChatLogs = lazy(() => import("./pages/admin/AdminChatLogs"));
const AdminStressTest = lazy(() => import("./pages/admin/AdminStressTest"));
const AdminExperiments = lazy(() => import("./pages/admin/AdminExperiments"));
const AdminPriceHistory = lazy(() => import("./pages/admin/AdminPriceHistory"));
const AdminReviews = lazy(() => import("./pages/admin/AdminReviews"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminWaitlist = lazy(() => import("./pages/admin/AdminWaitlist"));
const AdminFAQ = lazy(() => import("./pages/admin/AdminFAQ"));
const AdminSubscriptions = lazy(() => import("./pages/admin/AdminSubscriptions"));
const AdminMerchandising = lazy(() => import("./pages/AdminMerchandisingPage"));
const AdminCoPilot = lazy(() => import("./pages/admin/AdminCoPilot"));
const AdminReturns = lazy(() => import("./pages/admin/AdminReturns"));
const AdminQA = lazy(() => import("./pages/admin/AdminQA"));
const AdminGiftCards = lazy(() => import("./pages/admin/AdminGiftCards"));
const AdminCampaigns = lazy(() => import("./pages/admin/AdminCampaigns"));
const AdminMemberships = lazy(() => import("./pages/admin/AdminMemberships"));
const AdminAiSettings = lazy(() => import("./pages/admin/AdminAiSettings"));
const AdminBrandContext = lazy(() => import("./pages/admin/AdminBrandContext"));
const AdminBatches = lazy(() => import("./pages/admin/AdminBatches"));
const AdminOperations = lazy(() => import("./pages/admin/AdminOperations"));
const AdminTeam = lazy(() => import("./pages/admin/AdminTeam"));

function AdminGuard({ component: Component }: { component: React.ComponentType }) {
  const { user, loading, error, refresh } = useAuth();
  const [location, navigate] = useLocation();
  // P0-01: Move navigation out of render phase to avoid React rules violation
  useEffect(() => {
    if (!loading && !error && (!user || user.role !== "admin")) {
      navigate("/admin/login");
    }
  }, [loading, user, error, navigate]);
  if (loading) return (
    <div
      className="min-h-screen bg-[#FAFAF7] flex items-center justify-center"
      role="status"
      aria-label="Checking permissions"
    >
      <div className="w-8 h-8 border-2 border-[#6B7A3E] border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (error) return <div className="min-h-screen bg-[#FAFAF7] flex flex-col gap-4 items-center justify-center"><p role="alert">Unable to check your admin session.</p><button className="underline" onClick={()=>refresh()}>Try again</button></div>;
  if (!user || user.role !== "admin") return null;
  const canonicalPath = location === "/admin/sidekick" ? "/admin/copilot" : location;
  const canOpenRoute = user.staffRole === "owner" || user.allowedAdminPages?.includes(canonicalPath);
  if (!canOpenRoute) {
    return <main className="min-h-screen bg-[#FAFAF7] flex flex-col gap-4 items-center justify-center px-6 text-center"><p className="text-xs uppercase tracking-[0.16em] text-[#586633]">Admin workspace</p><h1 className="text-2xl font-semibold text-[#2D2C2C]">This area is not available for your role.</h1><p className="max-w-md text-sm text-gray-600">Your navigation only shows the approved areas for your staff role.</p><button className="rounded-sm bg-[#2D2C2C] px-4 py-2 text-sm font-medium text-[#FAFAF7]" onClick={() => navigate(user.allowedAdminPages?.[0] ?? "/admin")}>Open my workspace</button></main>;
  }
  return <Component />;
}

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <PageTransition>
      <ScrollToTop />
      <StorefrontSuspense>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/shop" component={ShopPage} />
        <Route path="/products/:slug" component={ProductPage} />
        <Route path="/system" component={SystemPage} />
        <Route path="/science" component={SciencePage} />
        <Route path="/journal" component={JournalPage} />
        <Route path="/journal/:slug" component={JournalArticlePage} />
        <Route path="/cart" component={CartPage} />
        <Route path="/bundle" component={BundlePage} />
        <Route path="/quiz" component={QuizPage} />
        <Route path="/about" component={AboutPage} />
        {/* Support pages */}
        <Route path="/help" component={HelpPage} />
        <Route path="/shipping" component={ShippingPage} />
        <Route path="/faq" component={FAQPage} />
        <Route path="/contact" component={ContactPage} />
        <Route path="/track-order" component={TrackOrderPage} />
        <Route path="/returns" component={ReturnsPortalPage} />
        <Route path="/loyalty" component={LoyaltyPage} />
        <Route path="/membership" component={ProtocolMembershipPage} />
        <Route path="/gift-cards" component={GiftCardsPage} />
        <Route path="/stockists" component={StockistsPage} />
        <Route path="/unsubscribe" component={UnsubscribePage} />
        <Route path="/privacy" component={PrivacyPage} />
        <Route path="/terms" component={TermsPage} />
        <Route path="/terms-of-use" component={TermsOfUsePage} />
        <Route path="/checkout" component={CheckoutPage} />
        <Route path="/order-confirmation" component={OrderConfirmationPage} />
        <Route path="/layering-guide" component={LayeringGuidePage} />
        <Route path="/ingredients" component={IngredientGlossaryPage} />
        <Route path="/referral" component={ReferralPage} />
        {/* BUG-06 fix: lazy-loaded pages need Suspense wrapper */}
        <Route path="/returns-policy"><Suspense fallback={<StorefrontLoading />}><ReturnsPolicyPage /></Suspense></Route>
        <Route path="/advisory-board"><Suspense fallback={<StorefrontLoading />}><AdvisoryBoardPage /></Suspense></Route>
        <Route path="/batch/:batchNumber"><Suspense fallback={<StorefrontLoading />}><BatchTransparencyPage /></Suspense></Route>
        <Route path="/my-protocol"><Suspense fallback={<StorefrontLoading />}><ProtocolTrackerPage /></Suspense></Route>
        <Route path="/the-protocol"><Suspense fallback={<StorefrontLoading />}><TheProtocolPage /></Suspense></Route>
        <Route path="/nure"><Suspense fallback={<StorefrontLoading />}><NurePage /></Suspense></Route>
        <Route path="/wholesale"><Suspense fallback={<StorefrontLoading />}><WholesalePage /></Suspense></Route>
        <Route path="/account" component={AccountPage} />
        <Route path="/account/subscriptions" component={SubscriptionsPage} />
        <Route path="/wishlist" component={WishlistPage} />
        <Route path="/compare" component={CompareProductsPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />
        <Route path="/verify-email" component={VerifyEmailPage} />
        {/* Admin login - brand-owned, not behind the guard */}
        <Route path="/admin/login">
          <AdminSuspense><AdminLogin /></AdminSuspense>
        </Route>
        <Route path="/admin/forgot-password">
          <AdminSuspense><AdminForgotPassword /></AdminSuspense>
        </Route>
        <Route path="/admin/reset-password">
          <AdminSuspense><AdminResetPassword /></AdminSuspense>
        </Route>
        {/* Admin routes - protected, lazy-loaded */}
        <Route path="/admin"><AdminSuspense><AdminGuard component={AdminOverview} /></AdminSuspense></Route>
        <Route path="/admin/operations"><AdminSuspense><AdminGuard component={AdminOperations} /></AdminSuspense></Route>
        <Route path="/admin/team"><AdminSuspense><AdminGuard component={AdminTeam} /></AdminSuspense></Route>
        <Route path="/admin/products"><AdminSuspense><AdminGuard component={AdminProducts} /></AdminSuspense></Route>
        <Route path="/admin/orders"><AdminSuspense><AdminGuard component={AdminOrders} /></AdminSuspense></Route>
        <Route path="/admin/customers"><AdminSuspense><AdminGuard component={AdminCustomers} /></AdminSuspense></Route>
        <Route path="/admin/analytics"><AdminSuspense><AdminGuard component={AdminAnalytics} /></AdminSuspense></Route>
        <Route path="/admin/intelligence"><AdminSuspense><AdminGuard component={AdminIntelligence} /></AdminSuspense></Route>
        <Route path="/admin/content"><AdminSuspense><AdminGuard component={AdminContent} /></AdminSuspense></Route>
        <Route path="/admin/discounts"><AdminSuspense><AdminGuard component={AdminDiscounts} /></AdminSuspense></Route>
        <Route path="/admin/security"><AdminSuspense><AdminGuard component={AdminSecurity} /></AdminSuspense></Route>
        <Route path="/admin/media"><AdminSuspense><AdminGuard component={AdminMedia} /></AdminSuspense></Route>
        <Route path="/admin/launch"><AdminSuspense><AdminGuard component={AdminLaunch} /></AdminSuspense></Route>
        <Route path="/admin/ai-proposals"><AdminSuspense><AdminGuard component={AdminAiProposals} /></AdminSuspense></Route>
        <Route path="/admin/messages"><AdminSuspense><AdminGuard component={AdminMessages} /></AdminSuspense></Route>
        <Route path="/admin/subscribers"><AdminSuspense><AdminGuard component={AdminSubscribers} /></AdminSuspense></Route>
        <Route path="/admin/chat-logs"><AdminSuspense><AdminGuard component={AdminChatLogs} /></AdminSuspense></Route>
        <Route path="/admin/stress-test"><AdminSuspense><AdminGuard component={AdminStressTest} /></AdminSuspense></Route>
        <Route path="/admin/experiments"><AdminSuspense><AdminGuard component={AdminExperiments} /></AdminSuspense></Route>
        <Route path="/admin/price-history"><AdminSuspense><AdminGuard component={AdminPriceHistory} /></AdminSuspense></Route>
        <Route path="/admin/reviews"><AdminSuspense><AdminGuard component={AdminReviews} /></AdminSuspense></Route>
        <Route path="/admin/settings"><AdminSuspense><AdminGuard component={AdminSettings} /></AdminSuspense></Route>
        <Route path="/admin/waitlist"><AdminSuspense><AdminGuard component={AdminWaitlist} /></AdminSuspense></Route>
        <Route path="/admin/faq"><AdminSuspense><AdminGuard component={AdminFAQ} /></AdminSuspense></Route>
        <Route path="/admin/subscriptions"><AdminSuspense><AdminGuard component={AdminSubscriptions} /></AdminSuspense></Route>
        <Route path="/admin/merchandising"><AdminSuspense><AdminGuard component={AdminMerchandising} /></AdminSuspense></Route>
        <Route path="/admin/copilot"><AdminSuspense><AdminGuard component={AdminCoPilot} /></AdminSuspense></Route>
        <Route path="/admin/returns"><AdminSuspense><AdminGuard component={AdminReturns} /></AdminSuspense></Route>
        <Route path="/admin/qa"><AdminSuspense><AdminGuard component={AdminQA} /></AdminSuspense></Route>
        <Route path="/admin/gift-cards"><AdminSuspense><AdminGuard component={AdminGiftCards} /></AdminSuspense></Route>
        <Route path="/admin/campaigns"><AdminSuspense><AdminGuard component={AdminCampaigns} /></AdminSuspense></Route>
        <Route path="/admin/memberships"><AdminSuspense><AdminGuard component={AdminMemberships} /></AdminSuspense></Route>
        <Route path="/admin/ai-settings"><AdminSuspense><AdminGuard component={AdminAiSettings} /></AdminSuspense></Route>
        <Route path="/admin/brand-context"><AdminSuspense><AdminGuard component={AdminBrandContext} /></AdminSuspense></Route>
        <Route path="/admin/batches"><AdminSuspense><AdminGuard component={AdminBatches} /></AdminSuspense></Route>
        <Route path="/admin/heartbeat"><AdminSuspense><AdminGuard component={AdminHeartbeat} /></AdminSuspense></Route>
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
      </StorefrontSuspense>
    </PageTransition>
  );
}

function StorefrontArea() { return <CartProvider><TooltipProvider><div className="reni-storefront"><Toaster className="toaster group customer-toast-root"/><StorefrontAnalytics/><StorefrontSkipTarget/><Router/><CartDrawer /><BackToTop/><DeferredExitIntentModal/><CookieConsentBanner/><MobileBottomNav/></div></TooltipProvider></CartProvider>; }

export default function App() {
  const [location] = useLocation();
  const isAdmin = location === "/admin" || location.startsWith("/admin/");
  return <ErrorBoundary><ThemeProvider defaultTheme="light">{isAdmin ? <TooltipProvider><Toaster/><Router/></TooltipProvider> : <StorefrontArea/>}</ThemeProvider></ErrorBoundary>;
}
