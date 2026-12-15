import { useState } from "react";
import { ArrowUpRight, Instagram, Facebook } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

const NAVIGATION = [
  { label: "Shop all", href: "/shop" },
  { label: "The bundle", href: "/bundle" },
  { label: "Layering guide", href: "/layering-guide" },
  { label: "Our science", href: "/science" },
  { label: "About Reni", href: "/about" },
];

const PRODUCT_LINKS = [
  { label: "NEUROVÉCTRIX Core", href: "/products/neurovectrix-core" },
  { label: "RECEPTORLIFT", href: "/products/receptorlift" },
  { label: "STRESSDEFENSE", href: "/products/stressdefense" },
  { label: "DERMASHIELD", href: "/products/dermashield" },
  { label: "Find your protocol", href: "/quiz" },
];

const SUPPORT_LINKS = [
  { label: "Help centre", href: "/help" },
  { label: "Shipping and returns", href: "/shipping" },
  { label: "Returns and refunds", href: "/returns-policy" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact", href: "/contact" },
  { label: "Stockists", href: "/stockists" },
];

export default function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const subscribe = trpc.subscribers.add.useMutation();
  const { data: settings } = trpc.siteSettings.getAll.useQuery(undefined, { staleTime: 5 * 60 * 1000 });

  const instagram = settings?.social_instagram ?? "https://instagram.com/renicosmetics";
  const facebook = settings?.social_facebook ?? "https://facebook.com/renicosmetics";
  const tiktok = settings?.social_tiktok ?? "https://tiktok.com/@renicosmetics";
  const youtube = settings?.social_youtube ?? "";
  const abn = settings?.business_abn ?? "92 692 713 821";
  const licenceNumbers = settings?.licence_numbers ?? "";
  const footerTagline = settings?.footer_tagline ?? "Considered cosmetic skincare with clear formula information and practical routine guidance.";

  const handleSubscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email) return;
    try {
      await subscribe.mutateAsync({ email, source: "footer" });
      setSubscribed(true);
      setEmail("");
      toast.success("You are on the list", { description: "Thank you for subscribing." });
    } catch (error: unknown) {
      toast.error("Subscription could not be completed", { description: error instanceof Error ? error.message : "Please try again." });
    }
  };

  return (
    <footer className="atelier-footer" data-site-footer>
      <div className="container">
        <div className="atelier-footer-top">
          <div>
            <Link href="/" className="atelier-wordmark atelier-wordmark-light">RENI<small>COSMETICS</small></Link>
            <p className="atelier-footer-intro">{footerTagline}</p>
            <div className="atelier-social-links" aria-label="Reni Cosmetics social media">
              {instagram && <a href={instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Instagram size={15} /></a>}
              {facebook && <a href={facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={15} /></a>}
              {tiktok && <a href={tiktok} target="_blank" rel="noopener noreferrer">TikTok</a>}
              {youtube && <a href={youtube} target="_blank" rel="noopener noreferrer">YouTube</a>}
            </div>
          </div>

          <FooterLinks title="Explore" links={NAVIGATION} />
          <FooterLinks title="The collection" links={PRODUCT_LINKS} />

          <div className="atelier-footer-newsletter">
            <p className="atelier-label">Stay informed</p>
            <p>Receive Reni updates and formula notes. You can unsubscribe at any time.</p>
            {subscribed ? (
              <p className="atelier-newsletter-confirmation" role="status">You are on the list.</p>
            ) : (
              <form onSubmit={handleSubscribe}>
                <label className="sr-only" htmlFor="atelier-footer-email">Email address</label>
                <div className="atelier-footer-email-row">
                  <input id="atelier-footer-email" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Email address" autoComplete="email" required />
                  <button type="submit" aria-label="Subscribe to Reni emails" disabled={subscribe.isPending}><ArrowUpRight size={16} /></button>
                </div>
              </form>
            )}
            <nav className="atelier-footer-support" aria-label="Support">
              {SUPPORT_LINKS.map(link => <Link key={link.href} href={link.href}>{link.label}</Link>)}
            </nav>
          </div>
        </div>

        <div className="atelier-footer-bottom">
          <p>© {new Date().getFullYear()} Reni Cosmetics.{abn ? ` ABN ${abn}.` : ""} Melbourne, Australia.</p>
          {licenceNumbers && <p data-licence-numbers>{licenceNumbers}</p>}
          <div>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms of Use</Link>
            <Link href="/returns-policy">Returns &amp; refunds</Link>
            <button type="button" onClick={() => { localStorage.removeItem("reni_consent_v3"); window.dispatchEvent(new CustomEvent("reni:consent")); window.location.reload(); }}>Cookie preferences</button>
          </div>
          <p>Topical cosmetic use only. No TGA-registered claims.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterLinks({ title, links }: { title: string; links: Array<{ label: string; href: string }> }) {
  return (
    <nav aria-label={title}>
      <p className="atelier-label">{title}</p>
      <ul>
        {links.map(link => <li key={link.href}><Link href={link.href}>{link.label}</Link></li>)}
      </ul>
    </nav>
  );
}
